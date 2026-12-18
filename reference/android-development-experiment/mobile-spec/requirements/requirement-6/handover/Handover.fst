module Handover
open Conformance
module L = FStar.List.Tot

type vote = | Repair | Pass | Fail | New
type evidence = { identity:string; author:string; created_at:string; witness:string; photos:list string;
                  verdict:vote; note:string;
                  holdings:hs:list string{hs <> []} }
type entry = { original:evidence; effective:Packet.decision_delta }
let weight (v:vote) : Packet.decision_delta =
  match v with Repair -> 0 | Pass | New -> 1 | Fail -> -1
let effect_of (e:evidence) = if e.verdict = Fail then -1 else 1
let join (x y:int) = if x < 0 || y < 0 then -1 else if x > 0 || y > 0 then 1 else 0
let commutative (x y:int) : Lemma (join x y == join y x) = ()
let associative (x y z:int) : Lemma (join x (join y z) == join (join x y) z) = ()
let rec fold (ps:list evidence) : Tot int =
  match ps with [] -> 0 | p::rest -> join (effect_of p) (fold rest)
let swap (x y:evidence) (rest:list evidence) : Lemma
  (fold (x::y::rest) == fold (y::x::rest)) =
  let a = effect_of x in let b = effect_of y in let c = fold rest in
  associative a b c; commutative a b; associative b a c
let duplicate (x:evidence) (rest:list evidence) : Lemma
  (fold (x::x::rest) == fold (x::rest)) =
  let a = effect_of x in associative a a (fold rest)

(* Admission produces the original immutable evidence, plus a separate
   effective credit. Only the first failure, or first advance absent a
   failure, has credit. Replays retain identity at every placement. *)
let reconcile (x y:evidence) : list entry =
  let late = x.verdict <> Fail && y.verdict = Fail in
  [{original=x;effective=if late then 0 else effect_of x};
   {original=y;effective=if late then -1 else 0}]
(* An arbitrary withdrawal has at most one credited identity at a given
   holding. The first failure takes priority over all earlier advances.
   The consumer checks attribution to this node and rejects identity reuse. *)
let rec first_failure (es:list entry) : Tot (option string) =
  match es with [] -> None | h::t ->
    if h.original.verdict = Fail then Some h.original.identity else first_failure t
let winner (es:list entry) =
  match first_failure es,es with
  | Some id,_ -> Some id
  | None,h::_ -> Some h.original.identity
  | _ -> None
let rec allocated (node:string) (selected:option string) (es:list entry) : Tot bool =
  match es with
  | [] -> true
  | h::t -> L.mem node h.original.holdings &&
      not (L.mem h.original.identity (L.map (fun e -> e.original.identity) t)) &&
      h.effective = (if selected = Some h.original.identity then effect_of h.original else 0) &&
      allocated node selected t
let accepted (node:string) (es:list entry) = allocated node (winner es) es
let produced (x y:evidence) (es:list entry) =
  es = reconcile x y && x.identity <> y.identity && x.holdings = y.holdings
let admission_to_settlement (x y:evidence) (es:list entry) (node:string) :
  Lemma (requires (produced x y es /\ L.mem node x.holdings))
    (ensures (accepted node es)) =
  let a = {original=x;effective=if x.verdict <> Fail && y.verdict = Fail then 0 else effect_of x} in
  let b = {original=y;effective=if x.verdict <> Fail && y.verdict = Fail then -1 else 0} in
  assert (es == [a;b]);
  assert (first_failure [b] == (if y.verdict = Fail then Some y.identity else None));
  assert (winner es == (if x.verdict <> Fail && y.verdict = Fail then Some y.identity else Some x.identity));
  assert (allocated node (winner es) [b])

type pair = | Repairs | Passes | Failures | PositiveFirst | NegativeFirst
type schedule = { votes:pair; reversed:bool; replay:bool; leave_b_first:bool; linked:bool }
let decisions = function
  | Repairs -> Repair,Repair | Passes -> Pass,Pass | Failures -> Fail,Fail
  | PositiveFirst -> Pass,Fail | NegativeFirst -> Fail,Pass
let make (node:string) (hs:list string{hs <> []}) (a:string) (v:vote) : evidence =
  {identity=if node = "left" then a else node ^ "-" ^ a; author=a; witness=a ^ "@example.invalid";photos=[];
   created_at=(if a="a" then "2026-01-01T12:01:00.000Z" else "2026-01-01T12:02:00.000Z");
   verdict=v; note="Evidence " ^ node ^ " by " ^ a; holdings=hs}
let stage_of (b:schedule) = if b.votes = Repairs then 1 else 2
let placements (b:schedule) = if b.linked then ["left";"right"] else ["left"]
let order (b:schedule) =
  let p,q = decisions b.votes in
  let a = make "left" (placements b) "a" p in
  let c = make "left" (placements b) "b" q in
  if b.reversed then c,a else a,c
let sent (b:schedule) =
  let x,y = order b in if b.replay then [x;x;y;x;y] else [x;y]
let witnessed (b:schedule) = let x,y = order b in reconcile x y
let rec prefixes (prior:int) (ps:list evidence) : Tot (list int) (decreases ps) =
  match ps with
  | [] -> []
  | p::rest -> let now = join prior (effect_of p) in now :: prefixes now rest
let firsts (b:schedule) = L.map (fun _ -> effect_of (fst (order b))) (placements b)
let credits (b:schedule) = L.map (fun _ -> match prefixes 0 (sent b) with [] -> [] | _::t -> t) (placements b)
let remaining (b:schedule) = if b.leave_b_first then ["a"] else ["b"]
let mixed (b:schedule) = b.votes = PositiveFirst || b.votes = NegativeFirst
let overtaken (b:schedule) = mixed b && (fst (order b)).verdict = Pass

type step_holding = string * list string
let add_step_holding (acc:list step_holding) (p:evidence) : list step_holding =
  if L.existsb (fun (id, _) -> id = p.identity) acc then acc
  else L.append acc [(p.identity, p.holdings)]
let rec seen_steps (acc:list step_holding) (ps:list evidence) : Tot (list (list step_holding)) (decreases ps) =
  match ps with
  | [] -> []
  | p::rest ->
    let next_acc = add_step_holding acc p in
    next_acc :: seen_steps next_acc rest
let step_holdings (b:schedule) : list (list step_holding) = seen_steps [] (sent b)

let rec steps_match (want_replay:bool) (seen:list string) (ps:list evidence)
    (expected actual:list (list step_holding)) : Tot bool (decreases ps) =
  match ps, expected, actual with
  | [], [], [] -> true
  | p::pt, e::et, a::at ->
    let is_rep = L.mem p.identity seen in
    (if is_rep = want_replay then a = e else true) &&
    steps_match want_replay (if is_rep then seen else p.identity :: seen) pt et at
  | _, _, _ -> false

let rec steps_split (seen:list string) (ps:list evidence)
    (expected actual:list (list step_holding)) : Lemma
  (requires (steps_match false seen ps expected actual /\ steps_match true seen ps expected actual))
  (ensures (actual == expected)) (decreases ps) =
  match ps, expected, actual with
  | [], [], [] -> ()
  | p::pt, e::et, a::at ->
    let is_rep = L.mem p.identity seen in
    steps_split (if is_rep then seen else p.identity :: seen) pt et at
  | _, _, _ -> ()

let rec steps_self (want_replay:bool) (seen:list string) (ps:list evidence)
    (expected:list (list step_holding)) : Lemma
  (requires (L.length ps == L.length expected))
  (ensures (steps_match want_replay seen ps expected expected)) (decreases ps) =
  match ps, expected with
  | [], [] -> ()
  | p::pt, _::et ->
    let is_rep = L.mem p.identity seen in
    steps_self want_replay (if is_rep then seen else p.identity :: seen) pt et
  | _, _ -> ()

let rec seen_steps_length (acc:list step_holding) (ps:list evidence) : Lemma
  (ensures (L.length (seen_steps acc ps) == L.length ps)) (decreases ps) =
  match ps with
  | [] -> ()
  | p::rest -> seen_steps_length (add_step_holding acc p) rest

let rec steps_no_replay (seen:list string) (ps:list evidence)
    (expected actual:list (list step_holding)) : Lemma
  (requires (L.length ps == L.length expected /\ L.length expected == L.length actual /\
             L.for_all (fun (p:evidence) -> not (L.mem p.identity seen)) ps /\
             L.noRepeats (L.map (fun (p:evidence) -> p.identity) ps)))
  (ensures (steps_match true seen ps expected actual)) (decreases ps) =
  match ps, expected, actual with
  | [], [], [] -> ()
  | p::pt, _::et, _::at ->
    let rec no_mem_not_in (id:string) (xs:list evidence) : Lemma
      (requires (not (L.mem id (L.map (fun (q:evidence) -> q.identity) xs))))
      (ensures (L.for_all (fun (q:evidence) -> q.identity <> id) xs)) (decreases xs) =
      match xs with [] -> () | _::t -> no_mem_not_in id t in
    no_mem_not_in p.identity pt;
    let rec combine_for_all (xs:list evidence) : Lemma
      (requires (L.for_all (fun (q:evidence) -> not (L.mem q.identity seen)) xs /\
                 L.for_all (fun (q:evidence) -> q.identity <> p.identity) xs))
      (ensures (L.for_all (fun (q:evidence) -> not (L.mem q.identity (p.identity :: seen))) xs))
      (decreases xs) =
      match xs with [] -> () | _::t -> combine_for_all t in
    combine_for_all pt;
    steps_no_replay (p.identity :: seen) pt et at
  | _, _, _ -> ()

(* Raw structured observations for admission: no adapter-folded booleans. *)
type admission = {
  members:int;
  remaining_accounts:list string;
  withdrew:bool;
  root_stage:int;
  opening_id:string;
  opening_delta:int;
  opening_holdings:list string;
  initial:list int;
  totals:list (list int);
  records:list entry;
  steps:list (list step_holding)
}
let membership (b:schedule) (o:admission) =
  o.members = 2 && o.remaining_accounts = remaining b &&
  not o.withdrew && o.root_stage = stage_of b &&
  o.opening_id = "opening" && o.opening_delta = 0 && o.opening_holdings = ["class"]
let evidence_law (b:schedule) (o:admission) =
  o.initial = firsts b && o.totals = credits b &&
  o.records = witnessed b && o.steps = step_holdings b
let obeys (b:schedule) (o:admission) = membership b o && evidence_law b o
let expect (b:schedule) : o:admission{obeys b o} = {
  members=2; remaining_accounts=remaining b;
  withdrew=false; root_stage=stage_of b;
  opening_id="opening"; opening_delta=0; opening_holdings=["class"];
  initial=firsts b; totals=credits b; records=witnessed b; steps=step_holdings b
}
let compatible (b:schedule) (o:admission) (node:string) :
  Lemma (requires (obeys b o /\ L.mem node (placements b))) (ensures (accepted node o.records)) =
  let x,y = order b in assert (x.identity <> y.identity); admission_to_settlement x y o.records node
let unique (b:schedule) (x y:admission) :
  Lemma (requires (obeys b x /\ obeys b y)) (ensures (x == y)) = ()

type lifecycle = | Published : runtime_pin:string -> owner:string -> limit:pos -> lifecycle | Missing
type item = {node:string; prior:list int; records_at_node:es:list entry{accepted node es}}

let entry_agrees (e1 e2:entry) : bool =
  e1.original.identity <> e2.original.identity || e1 = e2
let entry_agrees_item (e1:entry) (i2:item) : bool =
  L.for_all (entry_agrees e1) i2.records_at_node
let entry_agrees_all (xs:list item) (e1:entry) : bool =
  L.for_all (entry_agrees_item e1) xs
let item_agrees_all (xs:list item) (i1:item) : bool =
  L.for_all (entry_agrees_all xs) i1.records_at_node
let entries_consistent (xs:list item) : bool =
  L.for_all (item_agrees_all xs) xs

let joint_admissible (xs:list item) : bool =
  L.noRepeats (L.map (fun (i:item) -> i.node) xs) && entries_consistent xs

let rec not_mem_id_agrees (e1:entry) (es:list entry) : Lemma
  (requires (not (L.mem e1.original.identity (L.map (fun (e:entry) -> e.original.identity) es))))
  (ensures (L.for_all (entry_agrees e1) es /\ L.for_all (fun e2 -> entry_agrees e2 e1) es))
  (decreases es) =
  match es with
  | [] -> ()
  | _::t -> not_mem_id_agrees e1 t

let entry_agrees_list (es:list entry) (e1:entry) : bool = L.for_all (entry_agrees e1) es

let rec allocated_self_consistent (node:string) (sel:option string) (es:list entry) : Lemma
  (requires (allocated node sel es))
  (ensures (L.for_all (entry_agrees_list es) es))
  (decreases es) =
  match es with
  | [] -> ()
  | h::t ->
    not_mem_id_agrees h t;
    allocated_self_consistent node sel t;
    let rec add_head (xs:list entry) : Lemma
      (requires (L.for_all (entry_agrees_list t) xs /\
                 L.for_all (fun e1 -> entry_agrees e1 h) xs))
      (ensures (L.for_all (entry_agrees_list (h::t)) xs))
      (decreases xs) =
      match xs with [] -> () | _::tl -> add_head tl in
    add_head t

let rec for_all_ext (#a:eqtype) (p q:a -> Tot bool) (xs:list a)
    (pf:(x:a -> Lemma (requires (p x)) (ensures (q x)))) : Lemma
  (requires (L.for_all p xs)) (ensures (L.for_all q xs)) (decreases xs) =
  match xs with
  | [] -> ()
  | h::t -> pf h; for_all_ext p q t pf

let joint_admissible_single (a:item) : Lemma (ensures (joint_admissible [a])) =
  allocated_self_consistent a.node (winner a.records_at_node) a.records_at_node;
  for_all_ext (entry_agrees_list a.records_at_node) (entry_agrees_all [a]) a.records_at_node (fun _ -> ())

let joint_admissible_shared (a b:item) : Lemma
  (requires (a.node <> b.node /\ a.records_at_node == b.records_at_node))
  (ensures (joint_admissible [a; b])) =
  allocated_self_consistent a.node (winner a.records_at_node) a.records_at_node;
  for_all_ext (entry_agrees_list a.records_at_node) (entry_agrees_all [a; b]) a.records_at_node (fun _ -> ())

type batch = {
  worker:q:Policy.query{Policy.active q};
  findings:xs:list item{joint_admissible xs};
  publication:string;
  policy:lifecycle
}
let consume (b:schedule) (o:admission{obeys b o}) (node:string{L.mem node (placements b)}) (prior:list int)
  : i:item{i.node == node /\ i.prior == prior /\ i.records_at_node == o.records} =
  compatible b o node; {node;prior;records_at_node=o.records}

let stage (b:batch) = b.worker.position
let terminal_slot (b:batch) = L.length b.worker.pin.stages
let rec sum (xs:list int) : Tot int = match xs with [] -> 0 | h::t -> h + sum t

let holds_id (id:string) (i:item) : bool =
  L.existsb (fun (e:entry) -> e.original.identity = id) i.records_at_node

let rec max_prior_for (id:string) (xs:list item) : Tot (option int) (decreases xs) =
  match xs with
  | [] -> None
  | i::rest ->
    let tail = max_prior_for id rest in
    if not (holds_id id i) then tail
    else let s = sum i.prior in
         match tail with None -> Some s | Some m -> Some (if s > m then s else m)

let max_prior_swap (id:string) (a b:item) (rest:list item) : Lemma
  (ensures (max_prior_for id (a::b::rest) == max_prior_for id (b::a::rest))) = ()

(* Reconcile effective credit ONCE per contributed identity across ALL its
   holdings in the joint history. Every holding of the same datum receives
   the identical settled delta, preserving Phase.coherent. *)
let global_adjustment (p:int) (xs:list item) (e:entry) : int =
  if e.effective = 0 then 0
  else match max_prior_for e.original.identity xs with
  | None -> e.effective
  | Some highest ->
    if highest <= p then e.effective
    else if e.effective < 0 then p - 1 - highest else 0

let adjustment_swap (p:int) (a b:item) (rest:list item) (e:entry) : Lemma
  (ensures (global_adjustment p (a::b::rest) e == global_adjustment p (b::a::rest) e)) =
  max_prior_swap e.original.identity a b rest

let reconciled_identity (p:int) (xs:list item) (e:entry) =
  e.original.identity, global_adjustment p xs e
let reconciled (p:int) (xs:list item) (i:item) =
  L.map (reconciled_identity p xs) i.records_at_node
let item_after (p:int) (xs:list item) (i:item) =
  sum i.prior + sum (L.map snd (reconciled p xs i))

(* Prove Phase.coherent over all reconciled placements across all findings
   before computing the minimum phase and settlement outcome. *)
let placement_of (p:int) (xs:list item) (i:item) (e:entry) : Phase.placement =
  {Phase.node=i.node; datum=e.original.identity; change=Phase.Amount (global_adjustment p xs e)}
let item_placements (p:int) (xs:list item) (i:item) : Phase.rows =
  L.map (placement_of p xs i) i.records_at_node
let reconciled_placements (p:int) (xs:list item) : Phase.rows =
  L.concatMap (item_placements p xs) xs

let rec mem_map_elim (#a #b:eqtype) (f:a -> Tot b) (xs:list a) (y:b) : Lemma
  (requires (L.mem y (L.map f xs)))
  (ensures (exists (x:a). L.mem x xs /\ f x == y)) (decreases xs) =
  match xs with
  | h::t -> if f h = y then () else mem_map_elim f t y

let rec mem_concatMap_elim (#a #b:eqtype) (f:a -> Tot (list b)) (xs:list a) (y:b) : Lemma
  (requires (L.mem y (L.concatMap f xs)))
  (ensures (exists (x:a). L.mem x xs /\ L.mem y (f x))) (decreases xs) =
  match xs with
  | h::t ->
    FStar.List.Tot.Properties.append_mem (f h) (L.concatMap f t) y;
    if L.mem y (f h) then () else mem_concatMap_elim f t y

let rec for_all_mem_elim (#a:eqtype) (p:a -> Tot bool) (xs:list a) (x:a) : Lemma
  (requires (L.for_all p xs /\ L.mem x xs)) (ensures (p x)) (decreases xs) =
  match xs with h::t -> if h = x then () else for_all_mem_elim p t x

let rec for_all_intro (#a:eqtype) (p:a -> Tot bool) (xs:list a)
    (pf:(x:a -> Lemma (requires (L.mem x xs)) (ensures (p x)))) : Lemma
  (ensures (L.for_all p xs)) (decreases xs) =
  match xs with
  | [] -> ()
  | h::t -> pf h; for_all_intro p t (fun x -> pf x)

let rec coherent_of_pairwise (rs:Phase.rows)
    (pf:(r:Phase.placement -> s:Phase.placement ->
      Lemma (requires (L.mem r rs /\ L.mem s rs)) (ensures (Phase.agree r s)))) : Lemma
  (ensures (Phase.coherent rs)) (decreases rs) =
  match rs with
  | [] -> ()
  | r::tail ->
    for_all_intro (Phase.agree r) tail (fun s -> pf r s);
    coherent_of_pairwise tail (fun x y -> pf x y)

let reconciled_coherent (p:int) (xs:list item{joint_admissible xs}) : Lemma
  (ensures (Phase.coherent (reconciled_placements p xs))) =
  let rs = reconciled_placements p xs in
  let pair (r s:Phase.placement) : Lemma
    (requires (L.mem r rs /\ L.mem s rs)) (ensures (Phase.agree r s)) =
    mem_concatMap_elim (item_placements p xs) xs r;
    mem_concatMap_elim (item_placements p xs) xs s;
    let aux (i1 i2:item) : Lemma
      (requires (L.mem i1 xs /\ L.mem r (item_placements p xs i1) /\
                 L.mem i2 xs /\ L.mem s (item_placements p xs i2)))
      (ensures (Phase.agree r s)) =
      mem_map_elim (placement_of p xs i1) i1.records_at_node r;
      mem_map_elim (placement_of p xs i2) i2.records_at_node s;
      let inner (e1 e2:entry) : Lemma
        (requires (L.mem e1 i1.records_at_node /\ placement_of p xs i1 e1 == r /\
                   L.mem e2 i2.records_at_node /\ placement_of p xs i2 e2 == s))
        (ensures (Phase.agree r s)) =
        for_all_mem_elim (item_agrees_all xs) xs i1;
        for_all_mem_elim (entry_agrees_all xs) i1.records_at_node e1;
        for_all_mem_elim (entry_agrees_item e1) xs i2;
        for_all_mem_elim (entry_agrees e1) i2.records_at_node e2
      in
      FStar.Classical.forall_intro_2 (FStar.Classical.move_requires_2 inner)
    in
    FStar.Classical.forall_intro_2 (FStar.Classical.move_requires_2 aux)
  in
  coherent_of_pairwise rs pair

let numeric (i:item) = i.prior <> [] || i.records_at_node <> []
let rec selected (p:int) (all xs:list item) : Tot (list int) (decreases xs) =
  match xs with
  | [] -> []
  | i::rest -> let tail = selected p all rest in
    if numeric i then item_after p all i :: tail else tail
let phases (b:batch) = selected (stage b) b.findings b.findings

let rec prior_only_phases (xs:list item) : Tot (list int) =
  match xs with
  | [] -> []
  | i::rest -> let tail = prior_only_phases rest in
    if i.prior <> [] then sum i.prior :: tail else tail

(* Membership is witnessed by a nonempty history, even when all its
   deltas sum to zero. Every such item supplies one candidate before min. *)
let rec scope_complete (p:int) (all xs:list item) (i:item) : Lemma
  (requires (L.mem i xs /\ (i.prior <> [] \/ i.records_at_node <> [])))
  (ensures (L.mem (item_after p all i) (selected p all xs))) (decreases xs) =
  match xs with
  | h::t -> if h = i then () else scope_complete p all t i
let rec scope_sound (p:int) (all xs:list item) (n:int) : Lemma
  (requires (L.mem n (selected p all xs)))
  (ensures (exists (i:item). L.mem i xs /\ (i.prior <> [] \/ i.records_at_node <> []) /\ item_after p all i == n))
  (decreases xs) =
  match xs with
  | h::t -> if numeric h && item_after p all h = n
      then assert (L.mem h xs /\ (h.prior <> [] \/ h.records_at_node <> []) /\ item_after p all h == n)
      else scope_sound p all t n

let rec minimum (root:int) (xs:list int) : Tot int =
  match xs with
  | [] -> root
  | h::t -> let rest = minimum root t in if h < rest then h else rest
let rec lower (p:int) (xs:list int) : Tot bool =
  match xs with [] -> true | h::t -> p <= h && lower p t
let rec least_member (r:int) (xs:list int) :
  Lemma (ensures (let m = minimum r xs in m <= r /\ lower m xs /\ (m == r \/ L.mem m xs)))
  (decreases xs) =
  match xs with
  | [] -> ()
  | h::t -> least_member r t; weaken (minimum r xs) (minimum r t) t
and weaken (p q:int) (xs:list int) :
  Lemma (requires (p <= q /\ lower q xs)) (ensures (lower p xs)) (decreases xs) =
  match xs with [] -> () | _::t -> weaken p q t
let before_limit (b:batch) = minimum (stage b + 1) (phases b)
let complete_scope (b:batch) : Lemma
  (Phase.coherent (reconciled_placements (stage b) b.findings) /\
   (let m = before_limit b in lower m ((stage b + 1) :: phases b) /\
     L.mem m ((stage b + 1) :: phases b))) =
  reconciled_coherent (stage b) b.findings;
  least_member (stage b + 1) (phases b)

let resolved_limit (b:batch) : option pos =
  match b.policy with
  | Missing -> None
  | Published rp _ limit -> if rp = b.worker.pin.identity then Some limit else None
let rejected_batch (b:batch) = None? (resolved_limit b)
let closes (b:batch) = match resolved_limit b with
  | None -> false
  | Some limit -> before_limit b >= limit || before_limit b >= terminal_slot b
let next (b:batch) =
  if rejected_batch b then stage b
  else if closes b then terminal_slot b else before_limit b

let observed_credits (b:batch) : list (list (string * int)) =
  if rejected_batch b then L.map (fun _ -> []) b.findings
  else L.map (reconciled (stage b) b.findings) b.findings

let expected_items (b:batch) : list int =
  if rejected_batch b then prior_only_phases b.findings else phases b

(* Distinct newly submitted records in arrival order across b.findings, with
   each entry's effective credit replaced by its globally reconciled delta. *)
type stored_entry = {
  s_identity:string; s_author:string; s_verdict:string; s_created_at:string;
  s_witness:string; s_photos:list string; s_note:string; s_holdings:list string;
  s_delta:int
}
let stored_verdict = function Pass -> "pass" | Fail -> "fail" | Repair | New -> ""
let rec collect_distinct (seen:list string) (es:list entry) : Tot (list entry) (decreases es) =
  match es with
  | [] -> []
  | e::t ->
    if L.mem e.original.identity seen then collect_distinct seen t
    else e :: collect_distinct (e.original.identity :: seen) t
let distinct_entries (b:batch) : list entry =
  collect_distinct [] (L.concatMap (fun i -> i.records_at_node) b.findings)
let to_stored (p:int) (xs:list item) (e:entry) : stored_entry =
  let d = e.original in
  { s_identity=d.identity; s_author=d.author; s_verdict=stored_verdict d.verdict;
    s_created_at=d.created_at; s_witness=d.witness; s_photos=d.photos; s_note=d.note;
    s_holdings=d.holdings; s_delta=global_adjustment p xs e }
let expected_stored_records (b:batch) : list stored_entry =
  if rejected_batch b then []
  else L.map (to_stored (stage b) b.findings) (distinct_entries b)
let expected_published_records (b:batch) : option (list (string * option int)) =
  if rejected_batch b then None
  else Some (L.map (fun (s:stored_entry) ->
    (s.s_identity, (if closes b then None else Some s.s_delta))) (expected_stored_records b))
let expected_prior_deltas (b:batch) : list (list (option int)) =
  L.map (fun (i:item) -> L.map (fun (d:int) -> Some d) i.prior) b.findings
let expected_published_prior (b:batch) : option (list (list (option int))) =
  if rejected_batch b then None
  else Some (L.map (fun (i:item) ->
    L.map (fun (d:int) -> if closes b then None else Some d) i.prior) b.findings)
let recorded_location = "[0.625,0.375,0]"
let expected_locations (b:batch) : list (string * string) =
  L.map (fun (i:item) -> (i.node, recorded_location)) b.findings
let expected_published_locations (b:batch) : option (list (string * string)) =
  if rejected_batch b then None else Some (expected_locations b)

type opening_obs = {
  new_identity:bool;
  matches_token:bool;
  succ_delta:option int;
  succ_witness:string
}
let expected_successor (b:batch) : option opening_obs =
  if closes b then None
  else Some {
    new_identity=not (rejected_batch b);
    matches_token=not (rejected_batch b);
    succ_delta=Some 0;
    succ_witness="workflow@visaris.system"
  }

type archive_obs = {
  latest_present:bool;
  latest_matches_token:bool;
  found_matches_token:bool;
  found_prior_deltas:list (list (option int));
  found_credits:list (list (string * int));
  found_holdings:list (string * list string);
  old_matches_token:bool;
  old_credits:list (list (string * int));
  new_matches_later:bool;
  new_datum_count:int
}
let empty_archive : archive_obs = {
  latest_present=false; latest_matches_token=false; found_matches_token=false;
  found_prior_deltas=[]; found_credits=[]; found_holdings=[];
  old_matches_token=false; old_credits=[]; new_matches_later=false; new_datum_count=0
}
let expected_archive (b:batch) : archive_obs =
  if not (closes b) then empty_archive
  else {
    latest_present=true; latest_matches_token=true; found_matches_token=true;
    found_prior_deltas=expected_prior_deltas b;
    found_credits=observed_credits b;
    found_holdings=L.map (fun (s:stored_entry) -> (s.s_identity, s.s_holdings)) (expected_stored_records b);
    old_matches_token=true;
    old_credits=observed_credits b;
    new_matches_later=true;
    new_datum_count=1
  }

(* Raw structured settlement observation: zero adapter-folded booleans. *)
type settled = {
  outcome:string;
  published_terminal:option bool;
  hot_members:option (list string);
  live_members:option (list string);
  successor:option opening_obs;
  stage_after:int;
  items:list int;
  credit_by_id:list (list (string * int));
  stored_records:list stored_entry;
  published_records:option (list (string * option int));
  stored_prior_deltas:list (list (option int));
  published_prior_deltas:option (list (list (option int)));
  stored_locations:list (string * string);
  published_locations:option (list (string * string));
  archive:archive_obs
}

let expected_outcome (b:batch) =
  if rejected_batch b then "rejected" else if closes b then "closed" else "retained"
let expected_published_terminal (b:batch) : option bool =
  if rejected_batch b then None else Some (closes b)
let expected_hot_members (b:batch) : option (list string) =
  if closes b then None else Some []
let expected_live_members (b:batch) : option (list string) =
  if rejected_batch b || closes b then None else Some []

let retention_ok (b:batch) (o:settled) =
  o.stored_records = expected_stored_records b &&
  o.published_records = expected_published_records b &&
  o.stored_prior_deltas = expected_prior_deltas b &&
  o.published_prior_deltas = expected_published_prior b &&
  o.stored_locations = expected_locations b &&
  o.published_locations = expected_published_locations b

let lifecycle_ok (b:batch) (o:settled) =
  o.outcome = expected_outcome b &&
  o.published_terminal = expected_published_terminal b &&
  o.hot_members = expected_hot_members b &&
  o.live_members = expected_live_members b &&
  o.successor = expected_successor b

let archive_recorded (b:batch) (a:archive_obs) =
  let e = expected_archive b in
  a.latest_present = e.latest_present &&
  a.latest_matches_token = e.latest_matches_token &&
  a.found_matches_token = e.found_matches_token &&
  a.found_prior_deltas = e.found_prior_deltas &&
  a.found_credits = e.found_credits &&
  a.found_holdings = e.found_holdings

let archive_separate (b:batch) (a:archive_obs) =
  let e = expected_archive b in
  a.old_matches_token = e.old_matches_token &&
  a.old_credits = e.old_credits &&
  a.new_matches_later = e.new_matches_later &&
  a.new_datum_count = e.new_datum_count

let settlement (b:batch) (o:settled) =
  lifecycle_ok b o &&
  o.stage_after = next b &&
  o.items = expected_items b &&
  o.credit_by_id = observed_credits b &&
  retention_ok b o &&
  o.archive = expected_archive b

let conclude (b:batch) : o:settled{settlement b o} = {
  outcome=expected_outcome b;
  published_terminal=expected_published_terminal b;
  hot_members=expected_hot_members b;
  live_members=expected_live_members b;
  successor=expected_successor b;
  stage_after=next b;
  items=expected_items b;
  credit_by_id=observed_credits b;
  stored_records=expected_stored_records b;
  published_records=expected_published_records b;
  stored_prior_deltas=expected_prior_deltas b;
  published_prior_deltas=expected_published_prior b;
  stored_locations=expected_locations b;
  published_locations=expected_published_locations b;
  archive=expected_archive b
}
let only (b:batch) (x y:settled) :
  Lemma (requires (settlement b x /\ settlement b y)) (ensures (x == y)) = ()
let successor_active (b:batch) : Lemma
  (requires (not (rejected_batch b) /\ not (closes b) /\ before_limit b >= 0))
  (ensures (Policy.active {b.worker with position=next b})) =
  match b.policy with Missing -> () | Published _ _ _ -> ()

let label = function Repair -> "repair" | Pass -> "pass" | Fail -> "fail" | New -> "creation"
let nullable (s:json) = one_of [s; JStr "null"]
let opt (#a:Type0) (f:a -> Tot json) (x:option a) = match x with None -> JNull | Some v -> f v

let record : codec entry = {
  shape=record_of [("identity",text.shape);("author",text.shape);("verdict",text.shape);
    ("createdAt",text.shape);("witness",text.shape);("photos",array_of text.shape);
    ("note",text.shape);("holdings",array_of text.shape);("effective",integer.shape)] [];
  encode=(fun e -> let p = e.original in JObj [
    ("identity",JStr p.identity);("author",JStr p.author);("verdict",JStr (label p.verdict));
    ("createdAt",JStr p.created_at);("witness",JStr p.witness);("photos",arr JStr p.photos);
    ("note",JStr p.note);("holdings",arr JStr p.holdings);("effective",JInt e.effective)])
}
let input_codec : codec schedule = {
  shape=record_of [("stage",integer.shape);("submissions",array_of record.shape);("departure",text.shape)] [];
  encode=(fun b -> JObj [("stage",JInt (stage_of b));
    ("submissions",arr (fun x -> record.encode {original=x;effective=weight x.verdict}) (sent b));
    ("departure",JStr (if b.leave_b_first then "b" else "a"))])
}
let step_holding_shape = record_of [("identity",text.shape);("holdings",array_of text.shape)] []
let encode_step_holding (id, hs) = JObj [("identity",JStr id);("holdings",arr JStr hs)]
let output_codec : codec admission = {
  shape=record_of [
    ("members",integer.shape);("remaining",array_of text.shape);
    ("withdrew",boolean.shape);("rootStage",integer.shape);
    ("openingId",text.shape);("openingDelta",integer.shape);("openingHoldings",array_of text.shape);
    ("initial",array_of integer.shape);("totals",array_of (array_of integer.shape));
    ("records",array_of record.shape);
    ("steps",array_of (array_of step_holding_shape))] [];
  encode=(fun o -> JObj [
    ("members",JInt o.members);("remaining",arr JStr o.remaining_accounts);
    ("withdrew",JBool o.withdrew);("rootStage",JInt o.root_stage);
    ("openingId",JStr o.opening_id);("openingDelta",JInt o.opening_delta);
    ("openingHoldings",arr JStr o.opening_holdings);
    ("initial",arr JInt o.initial);("totals",arr (arr JInt) o.totals);
    ("records",arr record.encode o.records);
    ("steps",arr (arr encode_step_holding) o.steps)])
}

let finding : codec item = {
  shape=record_of [("node",text.shape);("prior",array_of integer.shape);("records",array_of record.shape)] [];
  encode=(fun i -> JObj [("node",JStr i.node);("prior",arr JInt i.prior);("records",arr record.encode i.records_at_node)])
}
let withdrawal : codec batch = {
  shape=record_of [("stage",integer.shape);("findings",array_of finding.shape);
    ("pin",Pin.policy.shape);("publication",text.shape);
    ("publishedPin",nullable text.shape);("lifecycles",dictionary_of integer.shape)] [];
  encode=(fun b -> JObj [("stage",JInt (stage b));("findings",arr finding.encode b.findings);
    ("pin",Pin.policy.encode b.worker.pin);("publication",JStr b.publication);
    ("publishedPin",(match b.policy with Missing -> JNull | Published rp _ _ -> JStr rp));
    ("lifecycles",JObj (match b.policy with Missing -> [] | Published _ owner n -> [(owner,JInt n)]))])
}
let credit_shape = record_of [("id",text.shape);("delta",integer.shape)] []
let encode_credit (id,d) = JObj [("id",JStr id);("delta",JInt d)]
let opt_credit_shape = record_of [("id",text.shape);("delta",nullable integer.shape)] []
let encode_opt_credit (id,d) = JObj [("id",JStr id);("delta",opt JInt d)]
let location_shape = record_of [("node",text.shape);("location",text.shape)] []
let encode_location (n,loc) = JObj [("node",JStr n);("location",JStr loc)]
let stored_entry_shape = record_of [
  ("identity",text.shape);("author",text.shape);("verdict",text.shape);
  ("createdAt",text.shape);("witness",text.shape);("photos",array_of text.shape);
  ("note",text.shape);("holdings",array_of text.shape);("delta",integer.shape)] []
let encode_stored_entry (s:stored_entry) = JObj [
  ("identity",JStr s.s_identity);("author",JStr s.s_author);("verdict",JStr s.s_verdict);
  ("createdAt",JStr s.s_created_at);("witness",JStr s.s_witness);("photos",arr JStr s.s_photos);
  ("note",JStr s.s_note);("holdings",arr JStr s.s_holdings);("delta",JInt s.s_delta)]
let opening_obs_shape = record_of [
  ("newIdentity",boolean.shape);("matchesToken",boolean.shape);
  ("delta",nullable integer.shape);("witness",text.shape)] []
let encode_opening_obs (o:opening_obs) = JObj [
  ("newIdentity",JBool o.new_identity);("matchesToken",JBool o.matches_token);
  ("delta",opt JInt o.succ_delta);("witness",JStr o.succ_witness)]
let opt_int_matrix = array_of (array_of (nullable integer.shape))
let encode_opt_int_matrix (xs:list (list (option int))) = arr (arr (opt JInt)) xs
let archive_obs_shape = record_of [
  ("latestPresent",boolean.shape);("latestMatchesToken",boolean.shape);
  ("foundMatchesToken",boolean.shape);("foundPriorDeltas",opt_int_matrix);
  ("foundCredits",array_of (array_of credit_shape));
  ("foundHoldings",array_of step_holding_shape);
  ("oldMatchesToken",boolean.shape);("oldCredits",array_of (array_of credit_shape));
  ("newMatchesLater",boolean.shape);("newDatumCount",integer.shape)] []
let encode_archive_obs (a:archive_obs) = JObj [
  ("latestPresent",JBool a.latest_present);("latestMatchesToken",JBool a.latest_matches_token);
  ("foundMatchesToken",JBool a.found_matches_token);
  ("foundPriorDeltas",encode_opt_int_matrix a.found_prior_deltas);
  ("foundCredits",arr (arr encode_credit) a.found_credits);
  ("foundHoldings",arr encode_step_holding a.found_holdings);
  ("oldMatchesToken",JBool a.old_matches_token);
  ("oldCredits",arr (arr encode_credit) a.old_credits);
  ("newMatchesLater",JBool a.new_matches_later);
  ("newDatumCount",JInt a.new_datum_count)]
let completion : codec settled = {
  shape=record_of [
    ("outcome",text.shape);
    ("publishedTerminal",nullable boolean.shape);
    ("hotMembers",nullable (array_of text.shape));
    ("liveMembers",nullable (array_of text.shape));
    ("successor",nullable opening_obs_shape);
    ("stage",integer.shape);
    ("items",array_of integer.shape);
    ("credits",array_of (array_of credit_shape));
    ("storedRecords",array_of stored_entry_shape);
    ("publishedRecords",nullable (array_of opt_credit_shape));
    ("storedPriorDeltas",opt_int_matrix);
    ("publishedPriorDeltas",nullable opt_int_matrix);
    ("storedLocations",array_of location_shape);
    ("publishedLocations",nullable (array_of location_shape));
    ("archive",archive_obs_shape)] [];
  encode=(fun o -> JObj [
    ("outcome",JStr o.outcome);
    ("publishedTerminal",opt JBool o.published_terminal);
    ("hotMembers",opt (arr JStr) o.hot_members);
    ("liveMembers",opt (arr JStr) o.live_members);
    ("successor",opt encode_opening_obs o.successor);
    ("stage",JInt o.stage_after);
    ("items",arr JInt o.items);
    ("credits",arr (arr encode_credit) o.credit_by_id);
    ("storedRecords",arr encode_stored_entry o.stored_records);
    ("publishedRecords",opt (arr encode_opt_credit) o.published_records);
    ("storedPriorDeltas",encode_opt_int_matrix o.stored_prior_deltas);
    ("publishedPriorDeltas",opt encode_opt_int_matrix o.published_prior_deltas);
    ("storedLocations",arr encode_location o.stored_locations);
    ("publishedLocations",opt (arr encode_location) o.published_locations);
    ("archive",encode_archive_obs o.archive)])
}
