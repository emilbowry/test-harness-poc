module Suite
open Conformance
module T = FStar.Tactics
open Handover
open FStar.List.Tot
module L = FStar.List.Tot

let base votes = {votes;reversed=false;replay=false;leave_b_first=false;linked=false}
let windows = [("repair",Repairs);("agree-pass",Passes);("agree-fail",Failures);
               ("pass-fail",PositiveFirst);("fail-pass",NegativeFirst)]
let legal_pairs = [Repairs;Passes;Failures;PositiveFirst;NegativeFirst]
let complete_pairs (v:pair) : Lemma (L.mem v legal_pairs) =
  match v with Repairs | Passes | Failures | PositiveFirst | NegativeFirst -> assert_norm (L.mem v legal_pairs)
let both = [false;true]
let boolean_member (flag:bool) : Lemma (L.mem flag both) = ()
let legal (s:schedule) = L.mem s.votes legal_pairs && L.mem s.reversed both &&
  L.mem s.replay both && L.mem s.leave_b_first both && L.mem s.linked both
let complete_domain (s:schedule) : Lemma (legal s) =
  complete_pairs s.votes;boolean_member s.reversed;boolean_member s.replay;
  boolean_member s.leave_b_first;boolean_member s.linked
let departures (key:string) (b:schedule) =
  [(key ^ "/leave-a",b);(key ^ "/leave-b",{b with leave_b_first=true})]
let histories = L.concatMap (fun (key,v) ->
  L.concatMap (fun linked ->
    let b = {(base v) with linked} in let key = if linked then key ^ "/linked" else key in
    departures (key ^ "/ab") b @ departures (key ^ "/ba") {b with reversed=true} @
    departures (key ^ "/aabab") {b with replay=true} @
    departures (key ^ "/bbaba") {b with reversed=true;replay=true}) both) windows
let projected = L.map snd histories
let covers = L.for_all (fun votes ->
  L.for_all (fun reversed -> L.for_all (fun replay ->
    L.for_all (fun leave_b_first -> L.for_all (fun linked ->
      L.mem {votes;reversed;replay;leave_b_first;linked} projected) both) both) both) both) legal_pairs
let rec distinct (#a:eqtype) (xs:list a) : Tot bool =
  match xs with [] -> true | h::t -> not (L.mem h t) && distinct t
let spec : specification schedule admission = {
  title="admitContributions";
  extent="Two authors, both arrival and departure orders, single and repeated delivery, one or two placements";
  input=input_codec; output=output_codec;
  valid=obeys; answer=expect; unique=unique;
  controls=[
    ("legal product contained in projection",covers);
    ("no duplicate or extraneous schedule",distinct projected && L.for_all legal projected);
    ("all holdings count zero once",credits {(base Repairs) with linked=true;replay=true} = [[1;1;1;1];[1;1;1;1]]);
    ("failure neutralises previous pass",credits (base PositiveFirst) = [[(-1)]] &&
      L.map (fun (e:entry) -> e.effective) (witnessed (base PositiveFirst)) = [0;(-1)]);
    ("pass after failure remains evidence",credits (base NegativeFirst) = [[(-1)]] &&
      L.map (fun (e:entry) -> e.effective) (witnessed (base NegativeFirst)) = [(-1);0]);
    ("concrete admission witness anchor",
      (let o = expect (base Repairs) in
       o.members = 2 && not o.withdrew && o.root_stage = 1 && o.opening_id = "opening" &&
       o.initial = [1] && o.totals = [[1]] && L.length o.steps = 2))
  ]; fixtures=histories
}

let entry_originals (es:list entry) = L.map (fun (e:entry) -> e.original) es
let entry_effectives (es:list entry) = L.map (fun (e:entry) -> e.effective) es
let rec entries_eq_by_parts (xs ys:list entry) : Lemma
  (requires (entry_originals xs == entry_originals ys /\ entry_effectives xs == entry_effectives ys))
  (ensures (xs == ys)) (decreases xs) =
  match xs, ys with
  | [], [] -> ()
  | x::xt, y::yt -> entries_eq_by_parts xt yt
  | _, _ -> ()

let final_credit (b:schedule) (o:admission) =
  o.totals = credits b && entry_effectives o.records = entry_effectives (witnessed b)
let first_positive (b:schedule) = (fst (order b)).verdict <> Fail
let bad_total (_:schedule) (o:admission) = {o with totals=[]}
let corrupt_replay_step (_:schedule) (o:admission) =
  match o.steps with
  | a::b::rest -> {o with steps=a::[]::rest}
  | _ -> {o with steps=[]}
let admission_laws : list (clause schedule admission) = [
  {requirement=Ears.r_6_8_1;enabled=(fun _ -> true);holds=(fun _ o -> o.members = 2);
   violate=(fun _ o -> {o with members=3})};
  {requirement=Ears.r_6_8_2;enabled=(fun _ -> true);
   holds=(fun b o -> not o.withdrew && o.remaining_accounts = remaining b &&
     o.root_stage = stage_of b && o.opening_id = "opening" &&
     o.opening_delta = 0 && o.opening_holdings = ["class"]);
   violate=(fun _ o -> {o with withdrew=true})};
  {requirement=Ears.r_6_8_3;enabled=(fun b -> b.replay);
   holds=(fun b o -> steps_match true [] (sent b) (step_holdings b) o.steps);
   violate=corrupt_replay_step};
  {requirement=Ears.r_6_8_4;enabled=(fun b -> b.votes = Repairs);holds=final_credit;violate=bad_total};
  {requirement=Ears.r_6_8_5;enabled=(fun b -> b.votes = Passes);holds=final_credit;violate=bad_total};
  {requirement=Ears.r_6_8_6;enabled=mixed;
   holds=(fun b o -> o.totals = credits b &&
     (overtaken b || (entry_effectives o.records = entry_effectives (witnessed b) && o.initial = firsts b)));
   violate=bad_total};
  {requirement=Ears.r_6_8_7;enabled=(fun _ -> true);
   holds=(fun b o -> entry_originals o.records = entry_originals (witnessed b) &&
     steps_match false [] (sent b) (step_holdings b) o.steps &&
     (b.votes <> Failures || (final_credit b o && o.initial = firsts b)));
   violate=(fun _ o -> {o with records=L.map (fun e -> {e with original={e.original with author="unknown"}}) o.records})};
  {requirement=Ears.r_6_8_8;enabled=first_positive;holds=(fun b o -> o.initial = firsts b);
   violate=(fun _ o -> {o with initial=[]})};
  {requirement=Ears.r_6_8_9;enabled=overtaken;
   holds=(fun b o -> entry_effectives o.records = entry_effectives (witnessed b));
   violate=(fun _ o -> {o with records=(match o.records with [] -> [] | h::t -> {h with effective=1}::t)})}
]
let non_replay_steps_ok (b:schedule) (o:admission) : Lemma
  (requires (not b.replay /\ steps_match false [] (sent b) (step_holdings b) o.steps))
  (ensures (steps_match true [] (sent b) (step_holdings b) o.steps)) =
  let x, y = order b in
  assert (sent b == [x; y]);
  assert (x.identity <> y.identity);
  seen_steps_length [] [x; y];
  let rec len_from_match (seen:list string) (ps:list evidence) (e a:list (list step_holding)) : Lemma
    (requires (steps_match false seen ps e a))
    (ensures (L.length ps == L.length e /\ L.length e == L.length a)) (decreases ps) =
    match ps, e, a with
    | [], [], [] -> ()
    | p::pt, _::et, _::at -> len_from_match (if L.mem p.identity seen then seen else p.identity :: seen) pt et at
    | _, _, _ -> () in
  len_from_match [] [x; y] (step_holdings b) o.steps;
  steps_no_replay [] [x; y] (step_holdings b) o.steps

let all_admitted (x:schedule) (o:admission) : Lemma
  (requires (clauses_hold admission_laws x o)) (ensures (obeys x o)) =
  expand_tests admission_laws x o;
  assert (each_test admission_laws x o ==>
    (membership x o /\ o.initial == firsts x /\ o.totals == credits x /\
     entry_originals o.records == entry_originals (witnessed x) /\
     entry_effectives o.records == entry_effectives (witnessed x) /\
     steps_match false [] (sent x) (step_holdings x) o.steps /\
     (x.replay ==> steps_match true [] (sent x) (step_holdings x) o.steps))) by
    (T.norm [iota;zeta;delta_only [`%admission_laws;`%each_test;`%enabled_test]];
     T.smt ());
  if not x.replay then non_replay_steps_ok x o;
  steps_split [] (sent x) (step_holdings x) o.steps;
  entries_eq_by_parts o.records (witnessed x)

let admitted_consistent (x:schedule) : Lemma (ensures (clauses_hold admission_laws x (expect x))) =
  seen_steps_length [] (sent x);
  steps_self false [] (sent x) (step_holdings x);
  steps_self true [] (sent x) (step_holdings x);
  expand_tests admission_laws x (expect x);
  assert (each_test admission_laws x (expect x)) by
    (T.norm [iota;zeta;delta_only [`%admission_laws;`%each_test;`%enabled_test]];
     T.smt ())

let role (key:string) : Policy.stage = {key;grants={commit=true;propagate=key <> "service"}}
let roles : Policy.pinned = {identity="standard";stages=[role "entry";role "service";role "review"]}
let extended : Policy.pinned = {identity="long";stages=[role "entry";role "service";role "review";role "audit";role "release"]}
let short : Policy.pinned = {identity="short";stages=[role "entry";role "service"]}
let entry_at (node:string) (prior:list int) (v:vote) : item =
  let original = make node [node] "a" v in
  {node;prior;records_at_node=[{original;effective=effect_of original}]}
let reviewed (xs:list item{joint_admissible xs}) : batch = {
  worker={pin=roles;position=2};findings=xs;
  publication="published-blue";policy=Published "standard" "class" 3
}
let mk_reviewed (xs:list item) : Pure batch (requires (norm [delta;iota;zeta;primops] (joint_admissible xs == true))) (ensures (fun _ -> True)) =
  norm_spec [delta;iota;zeta;primops] (joint_admissible xs == true);
  reviewed xs
let passed = entry_at "left" [1;1] Pass
let failed = entry_at "right" [1;1] Fail
let strong = entry_at "left" [1;1;1] Pass
let first = mk_reviewed [passed;failed]
let second = mk_reviewed [failed;passed]
let repair : batch = {(mk_reviewed [entry_at "left" [1] Repair]) with worker={pin=roles;position=1}}
let fixture (v:pair) (linked:bool) : batch =
  let b = if v = Repairs then repair else reviewed [] in
  let s = {(base v) with linked} in
  let prior = if v = Repairs then [1] else [1;1] in
  let r = expect s in
  let left = consume s r "left" prior in
  if linked then (
    let right = consume s r "right" prior in
    joint_admissible_shared left right;
    {b with findings=[left;right]}
  ) else (
    joint_admissible_single left;
    {b with findings=[left]}
  )
let linked_priors (v:pair) (left_prior right_prior:list int) (swap_order:bool) : batch =
  let s = {(base v) with linked=true} in
  let r = expect s in
  let left = consume s r "left" left_prior in
  let right = consume s r "right" right_prior in
  let xs : (ys:list item{joint_admissible ys}) =
    if swap_order then (joint_admissible_shared right left; [right;left])
    else (joint_admissible_shared left right; [left;right]) in
  {(reviewed xs) with worker={pin=roles;position=2};policy=Published "standard" "class" 3}
let history (prior:list int) : item = {node="unoccupied";prior;records_at_node=[]}
let empty_node = history []
let numeric_zero = history [0]
let cancel = history [1;(-1)]
let unequal_pass = linked_priors Passes [1;1] [1;1;1] false
let unequal_pass_rev = linked_priors Passes [1;1] [1;1;1] true
let unequal_fail = linked_priors Failures [1;1;1] [1;1] false
let unequal_fail_rev = linked_priors Failures [1;1;1] [1;1] true
let incompatible_pin = {repair with policy=Published "other-pin" "class" 3}
let edges : list (string * batch) = [
  ("no-findings/repair",{repair with findings=[]});("no-findings/review",mk_reviewed []);
  ("published/lower-limit",{repair with policy=Published "standard" "class" 2});
  ("published/subproject",{repair with policy=Published "standard" "unit" 2});
  ("published/no-owner",{repair with policy=Missing});
  ("published/incompatible-pin",incompatible_pin);
  ("just-pass",mk_reviewed [passed]);("pass-then-fail",first);("fail-then-pass",second);
  ("new-at-review",mk_reviewed [passed;entry_at "new" [] New]);
  ("prior-only",mk_reviewed [passed;history [1;1]]);
  ("no-numeric-evidence",mk_reviewed [passed;empty_node]);
  ("empty-history",mk_reviewed [empty_node]);
  ("numeric-zero",mk_reviewed [passed;numeric_zero]);
  ("zero-first",mk_reviewed [numeric_zero;passed]);
  ("cancel-to-zero",mk_reviewed [passed;cancel;failed]);
  ("cancel-reordered",mk_reviewed [failed;passed;cancel]);
  ("ahead-positive",{(mk_reviewed [strong]) with worker={pin=extended;position=2};policy=Published "long" "class" 5});
  ("ahead-negative",{(mk_reviewed [entry_at "left" [1;1;1] Fail]) with worker={pin=extended;position=2};policy=Published "long" "class" 5});
  ("fourth-stage",{(mk_reviewed [strong;entry_at "right" [1;1;1] Fail]) with worker={pin=extended;position=3};policy=Published "long" "class" 5});
  ("two-roles",{repair with worker={pin=short;position=1};policy=Published "short" "class" 2});
  ("three-items",mk_reviewed [passed;entry_at "third" [1;1] Pass;failed]);
  ("unequal-prior/pass-left-behind",unequal_pass);
  ("unequal-prior/pass-reordered",unequal_pass_rev);
  ("unequal-prior/fail-left-ahead",unequal_fail);
  ("unequal-prior/fail-reordered",unequal_fail_rev)]
let settle_cases = edges @ L.concatMap (fun (key,v) ->
  [(key,fixture v false);(key ^ "/linked",fixture v true)]) windows
let direct : specification batch settled = {
  title="settle";extent="Last departure over all numeric nodes, separately supplied decisions, global identity reconciliation, pin validation, retained archive and active successors";
  input=withdrawal;output=completion;valid=settlement;answer=conclude;unique=only;
  fixtures=settle_cases;
  controls=[
    ("a pass on its own closes",(conclude (mk_reviewed [passed])).outcome = "closed" &&
      (conclude (mk_reviewed [passed])).published_terminal = Some true);
    ("return to one with both retained",phases first = [3;1] && phases second = [1;3] &&
      next first = 1 && next second = 1 && not (closes first || closes second));
    ("a new item starts at one",next (mk_reviewed [entry_at "new" [] New]) = 1);
    ("absence does not constrain stage",next (mk_reviewed [passed;empty_node]) = 3);
    ("zero constrains stage",next (mk_reviewed [passed;numeric_zero]) = 0 &&
      next (mk_reviewed [cancel;passed]) = 0 && next (mk_reviewed [passed;cancel]) = 0);
    ("same identity on both placements",phases (fixture PositiveFirst true) = [1;1]);
    ("global identity reconciliation on unequal priors for pass in both orders",
      observed_credits unequal_pass = [[("a",0);("b",0)];[("a",0);("b",0)]] &&
      phases unequal_pass = [2;3] && next unequal_pass = 2 && not (closes unequal_pass) &&
      phases unequal_pass_rev = [3;2] && next unequal_pass_rev = 2 && not (closes unequal_pass_rev));
    ("global identity reconciliation on unequal priors for fail in both orders",
      observed_credits unequal_fail = [[("a",(-2));("b",0)];[("a",(-2));("b",0)]] &&
      phases unequal_fail = [1;0] && next unequal_fail = 0 &&
      phases unequal_fail_rev = [0;1] && next unequal_fail_rev = 0);
    ("incompatible pin rejects settlement without changing cold state",
      rejected_batch incompatible_pin && (conclude incompatible_pin).outcome = "rejected" &&
      (conclude incompatible_pin).published_terminal = None &&
      (conclude incompatible_pin).stage_after = 1 &&
      (conclude incompatible_pin).stored_records = []);
    ("distinct original decisions",withdrawal.encode (fixture Failures false) <> withdrawal.encode (fixture NegativeFirst false));
    ("distinct snapshots",distinct (L.map (fun (_,b) -> withdrawal.encode b) settle_cases))]
}

let ordinary (b:batch) = not (rejected_batch b)
let has_items (b:batch) = ordinary b && b.findings <> []
let datum_is_ahead (positive:bool) (b:batch) (e:entry) : bool =
  (if positive then e.effective > 0 else e.effective < 0) &&
  (match max_prior_for e.original.identity b.findings with Some h -> h > stage b | None -> false)
let ordinary_pred (b:batch) (e:entry) : bool =
  not (datum_is_ahead true b e) && not (datum_is_ahead false b e)
let item_has_pred (pred:entry -> Tot bool) (i:item) : bool =
  L.existsb pred i.records_at_node
let ahead (positive:bool) (b:batch) = has_items b &&
  L.existsb (item_has_pred (datum_is_ahead positive b)) b.findings
let early (b:batch) = closes b && before_limit b < terminal_slot b
let new_finding (b:batch) = has_items b && L.existsb (fun i ->
    i.prior = [] && i.records_at_node <> []) b.findings
let newly_least (b:batch) = new_finding b && before_limit b = 1 && not (closes b)

let rec credits_match_where (pred:entry -> Tot bool) (p:int) (all:list item)
    (es:list entry) (actual:list (string * int)) : Tot bool (decreases es) =
  match es, actual with
  | [], [] -> true
  | e::et, a::at ->
    (if pred e then a = reconciled_identity p all e else true) &&
    credits_match_where pred p all et at
  | _, _ -> false

let rec all_credits_match_where (pred:entry -> Tot bool) (p:int) (all xs:list item)
    (actual:list (list (string * int))) : Tot bool (decreases xs) =
  match xs, actual with
  | [], [] -> true
  | i::it, a::at ->
    credits_match_where pred p all i.records_at_node a &&
    all_credits_match_where pred p all it at
  | _, _ -> false

let rec credits_split_item (b:batch) (es:list entry) (actual:list (string * int)) : Lemma
  (requires (credits_match_where (datum_is_ahead true b) (stage b) b.findings es actual /\
             credits_match_where (datum_is_ahead false b) (stage b) b.findings es actual /\
             credits_match_where (ordinary_pred b) (stage b) b.findings es actual))
  (ensures (actual == L.map (reconciled_identity (stage b) b.findings) es)) (decreases es) =
  match es, actual with
  | [], [] -> ()
  | _::et, _::at -> credits_split_item b et at
  | _, _ -> ()

let rec credits_split_all (b:batch) (xs:list item) (actual:list (list (string * int))) : Lemma
  (requires (all_credits_match_where (datum_is_ahead true b) (stage b) b.findings xs actual /\
             all_credits_match_where (datum_is_ahead false b) (stage b) b.findings xs actual /\
             all_credits_match_where (ordinary_pred b) (stage b) b.findings xs actual))
  (ensures (actual == L.map (reconciled (stage b) b.findings) xs)) (decreases xs) =
  match xs, actual with
  | [], [] -> ()
  | i::it, a::at -> credits_split_item b i.records_at_node a; credits_split_all b it at
  | _, _ -> ()

let rec credits_self_item (pred:entry -> Tot bool) (p:int) (all:list item) (es:list entry) : Lemma
  (ensures (credits_match_where pred p all es (L.map (reconciled_identity p all) es))) (decreases es) =
  match es with [] -> () | _::t -> credits_self_item pred p all t

let rec credits_self_all (pred:entry -> Tot bool) (p:int) (all xs:list item) : Lemma
  (ensures (all_credits_match_where pred p all xs (L.map (reconciled p all) xs))) (decreases xs) =
  match xs with
  | [] -> ()
  | i::it -> credits_self_item pred p all i.records_at_node; credits_self_all pred p all it

let rec credits_vacuous_item (pred:entry -> Tot bool) (p:int) (all:list item)
    (es:list entry) (actual:list (string * int)) : Lemma
  (requires (not (L.existsb pred es) /\ L.length es == L.length actual))
  (ensures (credits_match_where pred p all es actual)) (decreases es) =
  match es, actual with
  | [], [] -> ()
  | _::et, _::at -> credits_vacuous_item pred p all et at
  | _, _ -> ()

let rec credits_len_item (pred:entry -> Tot bool) (p:int) (all:list item)
    (es:list entry) (actual:list (string * int)) : Lemma
  (requires (credits_match_where pred p all es actual))
  (ensures (L.length es == L.length actual)) (decreases es) =
  match es, actual with
  | [], [] -> ()
  | _::et, _::at -> credits_len_item pred p all et at
  | _, _ -> ()

let rec credits_vacuous_all (pred other:entry -> Tot bool) (p:int) (all xs:list item)
    (actual:list (list (string * int))) : Lemma
  (requires (not (L.existsb (item_has_pred pred) xs) /\
             all_credits_match_where other p all xs actual))
  (ensures (all_credits_match_where pred p all xs actual)) (decreases xs) =
  match xs, actual with
  | [], [] -> ()
  | i::it, a::at ->
    credits_len_item other p all i.records_at_node a;
    credits_vacuous_item pred p all i.records_at_node a;
    credits_vacuous_all pred other p all it at
  | _, _ -> ()

let rec bump_where_item (pred:entry -> Tot bool) (es:list entry) (cs:list (string * int))
    : Tot (list (string * int)) (decreases es) =
  match es, cs with
  | e::et, (id, d)::ct ->
    (if pred e then (id, d + 1) else (id, d)) :: bump_where_item pred et ct
  | _, _ -> cs

let rec bump_where_all (pred:entry -> Tot bool) (xs:list item) (cs:list (list (string * int)))
    : Tot (list (list (string * int))) (decreases xs) =
  match xs, cs with
  | i::it, c::ct -> bump_where_item pred i.records_at_node c :: bump_where_all pred it ct
  | _, _ -> cs

let settlement_laws : list (clause batch settled) = [
  {requirement=Ears.r_6_9_1;enabled=ahead true;
   holds=(fun b o -> all_credits_match_where (datum_is_ahead true b) (stage b) b.findings b.findings o.credit_by_id);
   violate=(fun b o -> {o with credit_by_id=bump_where_all (datum_is_ahead true b) b.findings o.credit_by_id})};
  {requirement=Ears.r_6_9_2;enabled=ahead false;
   holds=(fun b o -> all_credits_match_where (datum_is_ahead false b) (stage b) b.findings b.findings o.credit_by_id);
   violate=(fun b o -> {o with credit_by_id=bump_where_all (datum_is_ahead false b) b.findings o.credit_by_id})};
  {requirement=Ears.r_6_9_3;enabled=has_items;
   holds=(fun b o ->
     all_credits_match_where (ordinary_pred b) (stage b) b.findings b.findings o.credit_by_id &&
     o.items = expected_items b && (newly_least b || o.stage_after = next b));
   violate=(fun _ o -> {o with items=99::o.items})};
  {requirement=Ears.r_6_9_4;enabled=(fun b -> ordinary b && b.findings = []);
   holds=(fun b o -> o.items = expected_items b && o.credit_by_id = observed_credits b &&
     o.stage_after = next b && retention_ok b o);
   violate=(fun _ o -> {o with items=[1]})};
  {requirement=Ears.r_6_9_5;enabled=(fun b -> closes b && not (early b));
   holds=lifecycle_ok;violate=(fun _ o -> {o with outcome="retained"})};
  {requirement=Ears.r_6_9_6;enabled=early;
   holds=lifecycle_ok;violate=(fun _ o -> {o with outcome="retained"})};
  {requirement=Ears.r_6_9_7;enabled=(fun b -> ordinary b && not (closes b));
   holds=(fun b o -> lifecycle_ok b o && o.archive = empty_archive);
   violate=(fun _ o -> {o with successor=None})};
  {requirement=Ears.r_6_9_11;enabled=newly_least;
   holds=(fun _ o -> o.stage_after = 1);
   violate=(fun _ o -> {o with stage_after=2})};
  {requirement=Ears.r_6_9_12;enabled=closes;
   holds=(fun b o -> archive_recorded b o.archive);
   violate=(fun _ o -> {o with archive={o.archive with found_matches_token=false}})};
  {requirement=Ears.r_6_9_15;enabled=closes;
   holds=(fun b o -> archive_separate b o.archive);
   violate=(fun _ o -> {o with archive={o.archive with old_matches_token=false}})};
  {requirement=Ears.r_6_9_17;enabled=has_items;
   holds=retention_ok;violate=(fun _ o -> {o with stored_locations=[]})};
  {requirement=Ears.r_6_9_19;enabled=rejected_batch;
   holds=settlement;violate=(fun _ o -> {o with outcome="retained"})}
]
let all_settled (x:batch) (o:settled) : Lemma
  (requires (clauses_hold settlement_laws x o)) (ensures (settlement x o)) =
  expand_tests settlement_laws x o;
  assert (each_test settlement_laws x o ==>
    (if rejected_batch x then settlement x o
     else if x.findings = [] then
       lifecycle_ok x o /\ o.stage_after == next x /\ o.items == expected_items x /\
       o.credit_by_id == observed_credits x /\ retention_ok x o /\
       archive_recorded x o.archive /\ archive_separate x o.archive
     else
       lifecycle_ok x o /\ o.stage_after == next x /\ o.items == expected_items x /\
       retention_ok x o /\ archive_recorded x o.archive /\ archive_separate x o.archive /\
       all_credits_match_where (ordinary_pred x) (stage x) x.findings x.findings o.credit_by_id /\
       (ahead true x ==> all_credits_match_where (datum_is_ahead true x) (stage x) x.findings x.findings o.credit_by_id) /\
       (ahead false x ==> all_credits_match_where (datum_is_ahead false x) (stage x) x.findings x.findings o.credit_by_id))) by
    (T.norm [iota;zeta;delta_only [`%settlement_laws;`%each_test;`%enabled_test]];
     T.smt ());
  if has_items x then (
    if not (ahead true x) then
      credits_vacuous_all (datum_is_ahead true x) (ordinary_pred x) (stage x) x.findings x.findings o.credit_by_id;
    if not (ahead false x) then
      credits_vacuous_all (datum_is_ahead false x) (ordinary_pred x) (stage x) x.findings x.findings o.credit_by_id;
    credits_split_all x x.findings o.credit_by_id
  );
  if not (rejected_batch x) then assert (o.archive == expected_archive x)
let settled_consistent (x:batch) : Lemma (ensures (clauses_hold settlement_laws x (conclude x))) =
  credits_self_all (datum_is_ahead true x) (stage x) x.findings x.findings;
  credits_self_all (datum_is_ahead false x) (stage x) x.findings x.findings;
  credits_self_all (ordinary_pred x) (stage x) x.findings x.findings;
  expand_tests settlement_laws x (conclude x);
  assert (each_test settlement_laws x (conclude x)) by
    (T.norm [iota;zeta;delta_only [`%settlement_laws;`%each_test;`%enabled_test]];
     T.smt ())

let operations = [
  distinguish spec admission_laws all_admitted admitted_consistent;
  distinguish direct settlement_laws all_settled settled_consistent
]
