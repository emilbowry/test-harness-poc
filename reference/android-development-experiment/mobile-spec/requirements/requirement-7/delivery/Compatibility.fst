module Compatibility

module L = FStar.List.Tot
module S = FStar.String
module T = FStar.Tactics
module C = Config
module P = Policy
module D = Delivery
module B = Packet
module K = Packing
module W = Workflow
module R = Recovery
module H = Handover
module N = Network

(* =====================================================================
   Boundary 1 & 6: Publication -> Config -> Policy -> Settlement
   Quantify over actual outputs of Network.pub_valid and Config.scope_valid.
   The publication identity is issued by the observed download, and both
   matching-pin acceptance and incompatible-pin rejection are proved.
   ===================================================================== *)

type selection = {
  pub_query:N.pub_query;
  pub_obs:(o:N.pub_outcome{N.pub_valid pub_query o});
  proj:(p:N.proj_def{N.valid_proj_def p /\ N.selected pub_query == Some p});
  request:C.scope_query;
  work:(w:C.work_policy{C.project_policy request.scope_config request.entry_root == Some w /\
    request.entry_root == proj.p_id /\
    proj.p_roles == L.map (fun (r:C.role_spec) -> r.role_key) w.roles /\
    L.noRepeats (L.map (fun (r:C.role_spec) -> r.role_key) w.roles) /\ L.length w.roles > 0});
  index:(i:nat{i < L.length work.roles})
}

let issued_publication (s:selection) : string =
  if N.commits s.pub_query then "candidate" else "previous"

let issued_runtime (s:selection) : string =
  if N.runtime_changed s.pub_query then "candidate" else "previous"

let issued_pin (s:selection) : N.archive_pin =
  {N.publication=issued_publication s; N.runtime=issued_runtime s}

let visit (s:selection) (neutral:bool) : Visits.visit =
  {policy=C.to_policy (issued_pin s).runtime s.work; index=s.index; neutral}
let actor (v:Visits.visit) : P.query = {pin=v.policy; position=v.index}

let rec stage_at (roles:list C.role_spec) (i:nat{i < L.length roles})
  : Lemma (ensures (let stages = L.map C.policy_stage_of roles in
    L.length stages == L.length roles /\ P.locate stages i == P.Active (C.policy_stage_of (L.index roles i))))
    (decreases roles) =
  match roles with _::t -> C.map_stage_length t; if i > 0 then stage_at t (i-1)

let capture (s:selection) (observed:C.scope_outcome) (neutral:bool) : Lemma
  (requires (C.scope_valid s.request observed))
  (ensures (let v = visit s neutral in
    let r = L.index s.work.roles s.index in
    let pin = issued_pin s in
    s.pub_obs.download_result == "downloaded" /\
    s.pub_obs.downloaded_publication == Some pin.publication /\
    s.pub_obs.downloaded_runtime == Some pin.runtime /\
    s.pub_obs.entry == Some s.request.entry_root /\
    s.pub_obs.roles == L.map (fun (rs:C.role_spec) -> rs.role_key) s.work.roles /\
    observed.runtime == C.runtime_graph s.request.scope_config s.request.entry_root (Some s.work) /\
    P.active (actor v) /\ v.policy.identity == pin.runtime /\
    P.lookup (actor v) == Some r.role_key /\
    Visits.authority v == Some {P.commit=r.commit;P.propagate=r.propagate})) =
  stage_at s.work.roles s.index

(* =====================================================================
   Boundary 2: Writes -> Delivery (including Submit Pair, Packing, neutral)
   Derive outgoing datums directly from Writes.result (not external singletons).
   Prove multi-datum packet admissibility, Packing compatibility, and exact
   Writes <-> Delivery credit agreement including established neutral at 0.
   ===================================================================== *)

let decision (x:Writes.history) (r:Writes.result) : Lemma
  (requires (Writes.valid x r))
  (ensures (if r.private_draft then r.delta == None else
      x.joined /\ (match r.delta with Some n -> -1 <= n /\ n <= 1 | None -> False))) =
  match x.last with
  | Writes.Edit | Writes.Save -> ()
  | Writes.Submit _ c -> match c with Writes.Complete | Writes.Pass | Writes.Fail -> ()

let verdict_prefix (m:option Writes.verdict) : string =
  match m with
  | None -> ""
  | Some Writes.Positive -> "[[META {\"verdict\":\"pass\"}]]"
  | Some Writes.Negative -> "[[META {\"verdict\":\"fail\"}]]"

let evidence_datum (r:Writes.result) (d:int) (e:Writes.evidence) : B.datum =
  let id, raw_note, at, photos = match e with
    | Writes.First -> "first", Some "Scratch", "2026-11-18T09:01:00.000Z", ["photo-65"]
    | Writes.Second -> "second", Some "Scuff", "2026-11-18T09:02:00.000Z", ["photo-66"]
    | Writes.Revision -> "revision", Some "Revised scratch", "2026-11-18T09:03:00.000Z", ["photo-67"]
    | Writes.AtDecision -> "decision", None, "2026-11-18T09:04:00.000Z", [] in
  let note = match r.mark with
    | None -> raw_note
    | Some _ -> Some (verdict_prefix r.mark ^ (match raw_note with None -> "" | Some s -> s)) in
  {B.identity=id; author="worker-a"; created_at=at; note; photos; credit=d; witness=None}

let submitted_datums (x:Writes.history) (r:Writes.result{Writes.valid x r}) : list B.datum =
  match r.delta with
  | None -> []
  | Some d -> L.map (evidence_datum r d) r.items

let rec map_admissible (r:Writes.result) (d:int{-1 <= d /\ d <= 1}) (es:list Writes.evidence) : Lemma
  (ensures (L.for_all B.admissible (L.map (evidence_datum r d) es))) (decreases es) =
  match es with [] -> () | _::t -> map_admissible r d t

let rec map_credits (r:Writes.result) (d:int) (es:list Writes.evidence) : Lemma
  (ensures (L.map (fun (x:B.datum) -> x.credit) (L.map (evidence_datum r d) es) ==
            L.map (fun (_:Writes.evidence) -> d) es)) (decreases es) =
  match es with [] -> () | _::t -> map_credits r d t

let written_datums (x:Writes.history) (r:Writes.result{Writes.valid x r}) : Lemma
  (ensures (let ds = submitted_datums x r in
    L.for_all B.admissible ds /\
    L.length ds == r.count /\
    (if r.private_draft then ds == []
     else Cons? ds /\ L.map (fun (d:B.datum) -> d.credit) ds == r.upload_deltas))) =
  decision x r;
  match x.last with
  | Writes.Save | Writes.Edit -> ()
  | Writes.Submit drafts c ->
    let Some d = r.delta in
    map_admissible r d r.items;
    map_credits r d r.items;
    match drafts with Writes.NoneSaved | Writes.Single | Writes.Pair | Writes.Revised -> ()

(* Writes and Delivery agree on Complete credit for EVERY eligible visit,
   specifically including an established neutral finding at stage 0. *)
let writes_delivery_credit_agree
    (v:Visits.visit{Visits.eligible v false})
    (wr:Writes.result) (dh:D.history) (d_obs:B.observation) (p:B.packet) : Lemma
  (requires (Writes.valid {Writes.stage=v; joined=true; last=Writes.Submit Writes.Single Writes.Complete} wr /\
             dh.visit == v /\ dh.prior == D.NoneHeld /\ dh.complete /\ dh.second == None /\
             dh.first <> D.Matched /\ D.obeys dh d_obs /\ L.mem p d_obs.packets))
  (ensures (wr.delta == Some (D.delta dh) /\
            L.for_all (fun (d:B.datum) -> Some d.credit = wr.delta) p.datums /\
            (v == Visits.neutral ==> wr.delta == Some 0 /\ D.delta dh == 0))) =
  match d_obs.packets with [only] -> () | _ -> ()

(* Delivery projects identities of retained nodes. Full node metadata is
   looked up in the same pinned graph. It cannot change the node key. *)
type resolve = id:string -> Tot (v:W.pkt_node{v.pn_id == id})
let row (d:B.datum) : W.sync_datum = {
  sd_id=d.identity; sd_note=d.note; sd_photos=d.photos; sd_created_at=d.created_at;
  sd_created_by=d.author; sd_delta=Some d.credit; sd_witness=d.witness}
let placement (h:B.holding) : W.pkt_holding = {ph_node=h.node;ph_datum=h.datum_id}
let relation ((parent,child):B.edge) : W.pkt_rel = {pr_parent=parent;pr_child=child}
let transfer (lookup:resolve) (p:B.packet) : W.packet = {
  p_nodes=L.map (fun id -> lookup id) p.nodes; p_rels=L.map relation p.edges;
  p_datums=L.map row p.datums; p_holdings=L.map placement p.holdings}

let rec row_compatibility (ds:list B.datum) : Lemma
  (requires (L.for_all B.admissible ds)) (ensures (L.for_all W.admissible (L.map row ds)))
  (decreases ds) =
  match ds with [] -> () | d::t -> row_compatibility t; match d.witness with None | Some _ -> ()
let rec row_keys (ds:list B.datum) : Lemma
  (ensures (L.map W.datum_key (L.map row ds) == L.map (fun (d:B.datum) -> d.identity) ds))
  (decreases ds) = match ds with [] -> () | _::t -> row_keys t
let rec placement_keys (hs:list B.holding) : Lemma
  (ensures (L.map W.holding_key (L.map placement hs) == L.map (fun (h:B.holding) -> h.node,h.datum_id) hs))
  (decreases hs) = match hs with [] -> () | _::t -> placement_keys t
let rec node_keys (lookup:resolve) (ids:list string) : Lemma
  (ensures (L.map W.node_key (L.map (fun id -> lookup id) ids) == ids))
  (decreases ids) = match ids with [] -> () | _::t -> node_keys lookup t

let proposal (lookup:resolve) (p:B.packet{B.produced p}) : W.proposal =
  row_compatibility p.datums; transfer lookup p

let place (d:B.datum) (node:string) : B.holding = {node;datum_id=d.identity}
let place_all (ns:list string) (ds:list B.datum) : list B.holding =
  L.concatMap (fun d -> L.map (place d) ns) ds

let rec bound_at (d:B.datum) (ds:list B.datum) (ns:list string) : Lemma
  (requires (L.mem d ds))
  (ensures (L.for_all (B.bound ds) (L.map (place d) ns))) (decreases ns) =
  match ns with
  | [] -> ()
  | _::t ->
    let rec mem_implies_bound (x:B.datum) (xs:list B.datum) (h:B.holding) : Lemma
      (requires (L.mem x xs /\ x.identity == h.datum_id)) (ensures (B.bound xs h)) (decreases xs) =
      match xs with y::yt -> if y = x then () else mem_implies_bound x yt h in
    mem_implies_bound d ds (place d (L.hd ns));
    bound_at d ds t

let rec for_all_append (#a:Type0) (p:a -> Tot bool) (xs ys:list a) : Lemma
  (ensures (L.for_all p (L.append xs ys) == (L.for_all p xs && L.for_all p ys))) (decreases xs) =
  match xs with [] -> () | _::t -> for_all_append p t ys

let in_list (#a:eqtype) (xs:list a) (y:a) : bool = L.mem y xs

let rec bound_place_all (all ds:list B.datum) (ns:list string) : Lemma
  (requires (L.for_all (in_list all) ds))
  (ensures (L.for_all (B.bound all) (place_all ns ds))) (decreases ds) =
  match ds with
  | [] -> ()
  | d::t ->
    bound_at d all ns;
    bound_place_all all t ns;
    for_all_append (B.bound all) (L.map (place d) ns) (place_all ns t)

let rec placed_append (hs1 hs2:list B.holding) (d:B.datum) : Lemma
  (ensures (B.placed (L.append hs1 hs2) d == (B.placed hs1 d || B.placed hs2 d))) (decreases hs1) =
  match hs1 with [] -> () | _::t -> placed_append t hs2 d

let rec placed_place_all (ns:list string{Cons? ns}) (all ds:list B.datum) : Lemma
  (requires (L.for_all (in_list all) ds))
  (ensures (L.for_all (B.placed (place_all ns all)) ds)) (decreases ds) =
  match ds with
  | [] -> ()
  | d::t ->
    let rec placed_in_all (xs:list B.datum) : Lemma
      (requires (L.mem d xs)) (ensures (B.placed (place_all ns xs) d)) (decreases xs) =
      match xs with
      | h::tl ->
        placed_append (L.map (place h) ns) (place_all ns tl) d;
        if h = d then () else placed_in_all tl in
    placed_in_all all;
    placed_place_all ns all t

let rec lift_in_list (#a:eqtype) (y:a) (zs ws:list a) : Lemma
  (requires (L.for_all (in_list zs) ws))
  (ensures (L.for_all (in_list (y::zs)) ws)) (decreases ws) =
  match ws with [] -> () | _::wt -> lift_in_list y zs wt

let rec mem_subset (#a:eqtype) (x:a) (xs:list a) : Lemma
  (ensures (L.for_all (in_list (x::xs)) xs)) (decreases xs) =
  match xs with
  | [] -> ()
  | h::t ->
    mem_subset h t;
    lift_in_list x (h::t) t

let mem_self (#a:eqtype) (xs:list a) : Lemma
  (ensures (L.for_all (in_list xs) xs)) =
  match xs with [] -> () | h::t -> mem_subset h t

let multi_decision_packet (workflow:string)
    (ds:list B.datum{Cons? ds /\ L.for_all B.admissible ds})
    (ns:list string{Cons? ns})
    : p:B.packet{B.produced p /\ p.workflow == workflow /\ p.datums == ds /\ p.holdings == place_all ns ds} =
  mem_self ds;
  bound_place_all ds ds ns;
  placed_place_all ns ds ds;
  {workflow; datums=ds; nodes=ns; edges=[]; holdings=place_all ns ds; recovery=None}

(* Quantify over ANY valid Writes.history and Writes.result, including
   multi-datum Submit Pair! *)
let submit_writes (s:selection) (x:Writes.history{x.stage == visit s x.stage.neutral})
    (r:Writes.result{Writes.valid x r}) (wf:string)
    (ns:list string{Cons? ns}) (lookup:resolve)
    : Lemma (let ds = submitted_datums x r in
      match ds with
      | [] -> r.private_draft /\ r.count == 0
      | _ ->
        not r.private_draft /\ L.length ds == r.count /\
        L.map (fun (d:B.datum) -> d.credit) ds == r.upload_deltas /\
        (let p = multi_decision_packet wf ds ns in
         let q = transfer lookup p in
         B.produced p /\ W.decoding_valid q (Some q) /\
         q.p_datums == L.map row ds /\
         q.p_holdings == L.map placement (place_all ns ds) /\
         x.stage.policy.identity == (issued_pin s).runtime)) =
  written_datums x r;
  let ds = submitted_datums x r in
  match ds with
  | [] -> ()
  | _ ->
    let p = multi_decision_packet wf ds ns in
    row_compatibility p.datums

(* Packing compatibility for Submit Pair: both combined ([2]) and split ([1;1])
   bundles produce valid packets whose Workflow join preserves every datum. *)
let packing_pair_compatible (x:Writes.history{Writes.Submit? x.last /\ Writes.Pair? (Writes.Submit?._0 x.last)})
    (r:Writes.result{Writes.valid x r}) (px:K.pair) (po:K.result{K.obeys px po})
    (wf:string) (ns:list string{Cons? ns}) (lookup:resolve)
    : Lemma (let ds = submitted_datums x r in
      L.length ds == 2 /\
      (match ds with
       | [d1; d2] ->
         if K.fits px then
           po.bundles == [2] /\
           (let p = multi_decision_packet wf [d1; d2] ns in
            B.produced p /\ W.decoding_valid (transfer lookup p) (Some (transfer lookup p)))
         else
           po.bundles == [1; 1] /\
           (let p1 = multi_decision_packet wf [d1] ns in
            let p2 = multi_decision_packet wf [d2] ns in
            let q1 = transfer lookup p1 in
            let q2 = transfer lookup p2 in
            B.produced p1 /\ B.produced p2 /\
            W.decoding_valid q1 (Some q1) /\ W.decoding_valid q2 (Some q2) /\
            W.packet_lookup (W.Contribution d1.identity) (W.join_packet q1 q2) == Some (W.Evidence (row d1)) /\
            W.packet_lookup (W.Contribution d2.identity) (W.join_packet q1 q2) == Some (W.Evidence (row d2)))
       | _ -> False)) =
  written_datums x r;
  let ds = submitted_datums x r in
  match ds with
  | [d1; d2] ->
    if K.fits px then (
      let p = multi_decision_packet wf [d1; d2] ns in
      row_compatibility p.datums
    ) else (
      let p1 = multi_decision_packet wf [d1] ns in
      let p2 = multi_decision_packet wf [d2] ns in
      row_compatibility p1.datums;
      row_compatibility p2.datums;
      let q1 = transfer lookup p1 in
      let q2 = transfer lookup p2 in
      assert (d1.identity <> d2.identity);
      W.lookup_join (W.Contribution d1.identity) q1 q2;
      W.lookup_join (W.Contribution d2.identity) q1 q2
    )
  | _ -> ()

(* =====================================================================
   Boundary 3: Delivery -> Workflow (retaining workflow ID & recovery prefix)
   Connect Packet.opening directly to Recovery.prefix and Recovery.valid.
   ===================================================================== *)

type workflow_delivery = {
  wf_id:string;
  body:W.packet;
  recovery_prefix:option R.prefix
}

let opening_to_prefix (lookup:resolve) (pub:option string) (o:B.opening) : R.prefix = {
  R.cut_id=o.cut;
  prefix_config=o.pin;
  publication=pub;
  facts={
    W.p_nodes=L.map (fun id -> lookup id) o.prefix_nodes;
    p_rels=L.map relation o.prefix_edges;
    p_datums=L.map row o.boundaries;
    p_holdings=L.map placement o.placements
  }
}

let transfer_envelope (lookup:resolve) (pub:option string) (p:B.packet) : workflow_delivery = {
  wf_id=p.workflow;
  body=transfer lookup p;
  recovery_prefix=(match p.recovery with None -> None | Some o -> Some (opening_to_prefix lookup pub o))
}

let delivered (h:D.history) (observation:B.observation) (p:B.packet) (lookup:resolve) (pub:option string) : Lemma
  (requires (D.obeys h observation /\ L.mem p observation.packets))
  (ensures (let env = transfer_envelope lookup pub p in
    let q = env.body in
    env.wf_id == p.workflow /\ Some? env.recovery_prefix == Some? p.recovery /\
    B.produced p /\ W.decoding_valid q (Some q) /\
    L.map W.node_key q.p_nodes == p.nodes /\
    L.map W.datum_key q.p_datums == L.map (fun (d:B.datum) -> d.identity) p.datums /\
    L.map W.holding_key q.p_holdings == L.map (fun (e:B.holding) -> e.node,e.datum_id) p.holdings)) =
  D.produced_at_delivery h observation;
  match observation.packets with
  | [only] -> row_compatibility p.datums; node_keys lookup p.nodes; row_keys p.datums;
    placement_keys p.holdings
  | _ -> ()

(* When Delivery emits initial-checkout recovery (Packet.original), transferring
   it yields a Recovery.prefix that satisfies Recovery.authorised, Recovery.timely,
   Recovery.matching_cold and Recovery.restores! *)
let delivered_recovery_accepted (h:D.history) (obs:B.observation) (p:B.packet)
    (lookup:resolve) (pub:option string) (ro:R.outcome) : Lemma
  (requires (D.obeys h obs /\ L.mem p obs.packets /\ D.recovering h /\
    W.compare_utc {W.left_ts=(D.evidence h).created_at; right_ts=(L.hd B.original.boundaries).created_at} > 0 /\
    (let env = transfer_envelope lookup pub p in
     let Some pref = env.recovery_prefix in
     let up = proposal lookup p in
     let opening_row = row (L.hd B.original.boundaries) in
     let cold : R.durable = {
       R.tenant="class"; address=R.key_of pref; config=pref.prefix_config;
       original=Some opening_row; publication_id=pub;
       settled={pref.facts with W.p_datums=[]; p_holdings=[]}
     } in
     let req : R.request = {
       R.caller={R.subject="worker-a"; email="worker-a@example.invalid"; role=Some 0};
       project="class"; workflow_id=R.key_of pref; recovery=Some pref; upload=up;
       stored=Some cold; prior_members=[]; departures=[]; clear_terminal=false;
       competing=None; retiring=false; read_fails=false
     } in
     R.valid req ro)))
  (ensures (let env = transfer_envelope lookup pub p in
    let Some pref = env.recovery_prefix in
    R.root_of pref.facts == Some "class" /\
    R.root_opening pref "class" == Some (row (L.hd B.original.boundaries)) /\
    ro.reads == 2 /\ Some? ro.active_work /\ Cons? ro.published)) =
  D.produced_at_delivery h obs;
  let env = transfer_envelope lookup pub p in
  let Some pref = env.recovery_prefix in
  let ev = D.evidence h in
  let up = proposal lookup p in
  let opening_row = row (L.hd B.original.boundaries) in
  assert (p.recovery == Some B.original);
  assert (pref == opening_to_prefix lookup pub B.original);
  assert (R.root_of (opening_to_prefix lookup pub B.original).facts == Some "class") by
    (T.norm [iota;zeta;primops;delta_only [`%R.root_of;`%L.filter;`%L.existsb;`%opening_to_prefix;`%B.original;`%B.prefix_edges;`%L.map;`%relation]]; T.smt ());
  assert (R.root_opening (opening_to_prefix lookup pub B.original) "class" == Some opening_row) by
    (T.norm [iota;zeta;primops;delta_only [`%R.root_opening;`%R.held_at;`%L.filter;`%L.mem;`%opening_to_prefix;`%B.original;`%L.map;`%row;`%placement;`%L.hd]]; T.smt ());
  assert (p.datums == [ev]);
  assert (up.p_datums == [row ev]);
  assert (W.is_proto (row ev))

(* =====================================================================
   Boundary 4: Workflow -> Handover
   Recover submitted verdict and placements directly from raw admitted
   Workflow packets (NOT pre-interpreted Handover.evidence), and support
   arbitrary-length intake sequences over shared placements.
   ===================================================================== *)

let rec keep_first (held push:list W.sync_datum) (email id:string) (d:W.sync_datum)
  : Lemma (requires (W.find_datum id held == Some d))
    (ensures (W.find_datum id (fst (W.apply_push held push email)) == Some d)) (decreases push) =
  match push with
  | [] -> ()
  | h::t ->
    match W.find_datum h.sd_id held with
    | Some _ -> keep_first held t email id d
    | None ->
      let accepted = if W.is_proto h then {h with W.sd_witness=Some email} else h in
      W.find_datum_append id held [accepted];
      keep_first (L.append held [accepted]) t email id d

let rec fresh (held:list W.sync_datum) (d:W.sync_datum)
  : Lemma (requires (W.find_datum d.sd_id held == None))
    (ensures (W.find_datum d.sd_id (L.append held [d]) == Some d)) (decreases held) =
  match held with [] -> () | _::t -> fresh t d

let first_admission (held rest:list W.sync_datum) (d:W.pending) (email:string)
  : Lemma (requires (W.find_datum d.sd_id held == None))
    (ensures (let rows,ids = W.apply_push held (d::rest) email in
      W.find_datum d.sd_id rows == Some {d with W.sd_witness=Some email} /\
      L.mem d.sd_id ids /\ not (L.mem d.sd_id (L.tail ids)))) =
  let stamped = {d with W.sd_witness=Some email} in
  assert (W.is_proto d);
  fresh held stamped;
  keep_first (L.append held [stamped]) rest email d.sd_id stamped;
  W.apply_push_skips_held (L.append held [stamped]) rest email d.sd_id

let pass_tag = "[[META {\"verdict\":\"pass\"}]]"
let fail_tag = "[[META {\"verdict\":\"fail\"}]]"
let rec starts_with (pre cs:list S.char) : Tot bool (decreases pre) =
  match pre, cs with
  | [], _ -> true
  | p::pt, c::ct -> p = c && starts_with pt ct
  | _, [] -> false
let rec drop_chars (n:nat) (cs:list S.char) : Tot (list S.char) (decreases n) =
  if n = 0 then cs else match cs with [] -> [] | _::t -> drop_chars (n - 1) t

let decode_note_verdict (note:option string) (delta:option int) : H.vote * string =
  let raw = match note with None -> "" | Some s -> s in
  let cs = S.list_of_string raw in
  let p_tag = S.list_of_string pass_tag in
  let f_tag = S.list_of_string fail_tag in
  if starts_with p_tag cs then
    (H.Pass, S.string_of_list (drop_chars (L.length p_tag) cs))
  else if starts_with f_tag cs then
    (H.Fail, S.string_of_list (drop_chars (L.length f_tag) cs))
  else
    ((if delta = Some 0 then H.Repair else H.New), raw)

let holding_node (h:W.pkt_holding) : string = h.ph_node
let holding_for (id:string) (h:W.pkt_holding) : bool = h.ph_datum = id
let mk_holding (id:string) (n:string) : W.pkt_holding = {W.ph_node=n; ph_datum=id}

let holdings_of_packet (p:W.packet) (id:string) : list string =
  L.map holding_node (L.filter (holding_for id) p.p_holdings)

(* Decode raw admitted Workflow packet rows directly into Handover.evidence,
   recovering verdict, prose and full placement set without pre-interpretation. *)
let decode_admitted (p:W.packet) (d:W.sync_datum) : option H.evidence =
  match d.sd_witness with
  | None -> None
  | Some w ->
    let hs = holdings_of_packet p d.sd_id in
    match hs with
    | [] -> None
    | _ ->
      let v, body = decode_note_verdict d.sd_note d.sd_delta in
      Some {H.identity=d.sd_id; author=d.sd_created_by; created_at=d.sd_created_at;
            witness=w; photos=d.sd_photos; verdict=v; note=body; holdings=hs}

let encode_for_workflow (e:H.evidence) : W.pending =
  let raw_note = match e.verdict with
    | H.Pass -> Some (pass_tag ^ e.note)
    | H.Fail -> Some (fail_tag ^ e.note)
    | H.Repair | H.New -> Some e.note in
  {W.sd_id=e.identity; sd_note=raw_note; sd_photos=e.photos; sd_created_at=e.created_at;
   sd_created_by=e.author; sd_delta=Some (H.weight e.verdict); sd_witness=None}

let rec starts_with_append (a b:list S.char) : Lemma
  (ensures (starts_with a (L.append a b) /\ drop_chars (L.length a) (L.append a b) == b))
  (decreases a) =
  match a with [] -> () | _::t -> starts_with_append t b

let chars_of_concat_head (a b:string) : Lemma
  (ensures (S.list_of_string (a ^ b) == L.append (S.list_of_string a) (S.list_of_string b))) =
  S.list_of_concat a b

let encode_decode_note (e:H.evidence) : Lemma
  (requires (not (starts_with (S.list_of_string pass_tag) (S.list_of_string e.note)) /\
             not (starts_with (S.list_of_string fail_tag) (S.list_of_string e.note))))
  (ensures (decode_note_verdict (encode_for_workflow e).sd_note (encode_for_workflow e).sd_delta == (e.verdict, e.note))) =
  match e.verdict with
  | H.Pass ->
    chars_of_concat_head pass_tag e.note;
    starts_with_append (S.list_of_string pass_tag) (S.list_of_string e.note);
    S.string_of_list_of_string e.note
  | H.Fail ->
    chars_of_concat_head fail_tag e.note;
    starts_with_append (S.list_of_string fail_tag) (S.list_of_string e.note);
    assert_norm (not (starts_with (S.list_of_string pass_tag) (S.list_of_string fail_tag)) /\
                 L.length (S.list_of_string fail_tag) >= L.length (S.list_of_string pass_tag));
    let rec no_match_prefix (a b c:list S.char) : Lemma
      (requires (not (starts_with a b) /\ L.length b >= L.length a))
      (ensures (not (starts_with a (L.append b c)))) (decreases a) =
      match a, b with
      | [], _ -> ()
      | x::xt, y::yt -> if x = y then no_match_prefix xt yt c else () in
    no_match_prefix (S.list_of_string pass_tag) (S.list_of_string fail_tag) (S.list_of_string e.note);
    S.string_of_list_of_string e.note
  | H.Repair | H.New -> ()

(* Sequential admission of an arbitrary-length sequence of pending pushes! *)
let rec intake_many (held:list W.sync_datum) (pushes:list (W.pending * string))
    : Tot (list W.sync_datum) (decreases pushes) =
  match pushes with
  | [] -> held
  | (d, email)::rest ->
    let next_held, _ = W.apply_push held [d] email in
    intake_many next_held rest

let rec keep_first_many (held:list W.sync_datum) (pushes:list (W.pending * string))
    (id:string) (d:W.sync_datum) : Lemma
  (requires (W.find_datum id held == Some d))
  (ensures (W.find_datum id (intake_many held pushes) == Some d)) (decreases pushes) =
  match pushes with
  | [] -> ()
  | (x, email)::rest ->
    keep_first held [x] email id d;
    keep_first_many (fst (W.apply_push held [x] email)) rest id d

let push_id (x:W.pending * string) : string = (fst x).W.sd_id

let rec admitted_present_many (held:list W.sync_datum) (pushes:list (W.pending * string))
    (d:W.pending) (email:string) : Lemma
  (requires (L.mem (d, email) pushes /\
             W.find_datum d.sd_id held == None /\
             L.noRepeats (L.map push_id pushes)))
  (ensures (W.find_datum d.sd_id (intake_many held pushes) == Some {d with W.sd_witness=Some email}))
  (decreases pushes) =
  match pushes with
  | (h, em)::rest ->
    if h = d && em = email then (
      first_admission held [] d email;
      keep_first_many (fst (W.apply_push held [d] email)) rest d.sd_id {d with W.sd_witness=Some email}
    ) else (
      let next_held, _ = W.apply_push held [h] em in
      let rec mem_push_id (xs:list (W.pending * string)) : Lemma
        (requires (L.mem (d, email) xs)) (ensures (L.mem d.sd_id (L.map push_id xs)))
        (decreases xs) =
        match xs with y::yt -> if y = (d, email) then () else mem_push_id yt in
      mem_push_id rest;
      assert (h.sd_id <> d.sd_id);
      let rec still_none (xs:list W.sync_datum) (y:W.sync_datum) : Lemma
        (requires (W.find_datum d.sd_id xs == None /\ y.sd_id <> d.sd_id))
        (ensures (W.find_datum d.sd_id (L.append xs [y]) == None)) (decreases xs) =
        match xs with [] -> () | _::t -> still_none t y in
      (match W.find_datum h.sd_id held with
       | Some _ -> admitted_present_many held rest d email
       | None ->
         let stamped = {h with W.sd_witness=Some em} in
         still_none held stamped;
         admitted_present_many next_held rest d email)
    )

(* Arbitrary-length admission -> Handover evidence recovery and reconciliation *)
let label (d:H.evidence) = d.identity
let retained (e:H.entry) = e.original
let rec tagged (es:list H.evidence) (winner:option string) : Tot (list H.entry) =
  match es with
  | [] -> []
  | e::t -> {H.original=e;effective=if winner = Some e.identity then H.effect_of e else 0}
            :: tagged t winner
let rec ids (es:list H.evidence) (winner:option string)
  : Lemma (ensures
      (L.map retained (tagged es winner) == es /\
       L.map (fun (e:H.entry) -> e.original.identity) (tagged es winner) == L.map label es))
      (decreases es) =
  match es with [] -> () | _::t -> ids t winner
let rec stable_priority (es:list H.evidence) (selected:option string)
  : Lemma (ensures
      (H.first_failure (tagged es None) == H.first_failure (tagged es selected) /\
       H.winner (tagged es None) == H.winner (tagged es selected))) (decreases es) =
  match es with [] -> () | _::t -> stable_priority t selected
let at_node (node:string) (d:H.evidence) = L.mem node d.holdings
let rec allocate (node:string) (es:list H.evidence) (selected:option string)
  : Lemma (requires (L.noRepeats (L.map label es) /\ L.for_all (at_node node) es))
    (ensures (H.allocated node selected (tagged es selected))) (decreases es) =
  match es with
  | [] -> ()
  | h::t -> ids t selected; allocate node t selected
let finding (node:string) (prior:list int)
    (es:list H.evidence{L.noRepeats (L.map label es) /\ L.for_all (at_node node) es})
    : i:H.item{i.node == node /\ i.prior == prior /\ L.map retained i.records_at_node == es} =
  let selected = H.winner (tagged es None) in
  stable_priority es selected;
  ids es selected;
  allocate node es selected;
  {node;prior;records_at_node=tagged es selected}

(* Round-trip from Workflow.admission_valid directly into decoded Handover.evidence! *)
let admitted_packet_recovers_evidence
    (adm_in:W.admission_input) (adm_out:W.admission_outcome{W.admission_valid adm_in adm_out})
    (e:H.evidence) : Lemma
  (requires (adm_in.held == None /\
             adm_in.author_email == e.witness /\
             adm_in.push.p_datums == [encode_for_workflow e] /\
             adm_in.push.p_holdings == L.map (mk_holding e.identity) e.holdings /\
             not (starts_with (S.list_of_string pass_tag) (S.list_of_string e.note)) /\
             not (starts_with (S.list_of_string fail_tag) (S.list_of_string e.note))))
  (ensures (let stamped = {(encode_for_workflow e) with W.sd_witness=Some e.witness} in
            adm_out.transitioned == [e.identity] /\
            adm_out.rows.p_datums == [stamped] /\
            decode_admitted adm_out.rows stamped == Some e)) =
  encode_decode_note e;
  let rec holdings_roundtrip (id:string) (ns:list string) : Lemma
    (ensures (L.map holding_node (L.filter (holding_for id) (L.map (mk_holding id) ns)) == ns))
    (decreases ns) =
    match ns with [] -> () | _::t -> holdings_roundtrip id t in
  holdings_roundtrip e.identity e.holdings;
  let rec held_ids_single (id:string) (ns:list string{Cons? ns}) : Lemma
    (ensures (W.held_ids_unique (L.map (mk_holding id) ns) [] == [id])) =
    let rec skip_seen (ms:list string) : Lemma
      (ensures (W.held_ids_unique (L.map (mk_holding id) ms) [id] == []))
      (decreases ms) =
      match ms with [] -> () | _::t -> skip_seen t in
    skip_seen (L.tl ns) in
  held_ids_single e.identity e.holdings

(* =====================================================================
   Boundary 6: Publication -> Settlement (matching & incompatible pins)
   ===================================================================== *)

let withdraw (s:selection) (items:list H.item{H.joint_admissible items})
    (owner:string) (count:pos{N.settlement_accepts (N.retain (issued_pin s) s.proj) (issued_pin s) s.proj.p_id owner count})
    : H.batch =
  let pin = issued_pin s in
  C.flattened_policy_active pin.runtime s.work s.index;
  {worker=actor (visit s false); findings=items; publication=pin.publication;
   policy=H.Published pin.runtime owner count}

let accepts_withdrawal (retained_bridge:N.lifecycle_bridge) (root:string) (b:H.batch) =
  match b.policy with
  | H.Missing -> false
  | H.Published rp owner count ->
    rp = b.worker.pin.identity &&
    N.settlement_accepts retained_bridge {N.publication=b.publication; N.runtime=rp} root owner count

let root_withdrawal (s:selection) (items:list H.item{H.joint_admissible items})
    : b:H.batch{accepts_withdrawal (N.retain (issued_pin s) s.proj) s.request.entry_root b /\
       not (H.rejected_batch b) /\
       b.findings == items /\ b.policy == H.Published (issued_pin s).runtime s.request.entry_root (L.length s.proj.p_roles) /\
       b.worker.pin.identity == (issued_pin s).runtime /\ b.publication == (issued_pin s).publication /\
       s.pub_obs.downloaded_publication == Some b.publication /\
       s.pub_obs.downloaded_runtime == Some b.worker.pin.identity} =
  let pin = issued_pin s in
  N.download_establishes_settlement_bridge s.proj pin;
  withdraw s items s.proj.p_id (L.length s.proj.p_roles)

let child_withdrawal (s:selection{Some? s.proj.p_sub_id}) (items:list H.item{H.joint_admissible items})
    : b:H.batch{let Some child = s.proj.p_sub_id in
       accepts_withdrawal (N.retain (issued_pin s) s.proj) s.request.entry_root b /\
       not (H.rejected_batch b) /\
       b.findings == items /\ b.policy == H.Published (issued_pin s).runtime child (L.length s.proj.p_sub_roles) /\
       b.worker.pin.identity == (issued_pin s).runtime /\ b.publication == (issued_pin s).publication /\
       s.pub_obs.downloaded_publication == Some b.publication /\
       s.pub_obs.downloaded_runtime == Some b.worker.pin.identity} =
  let pin = issued_pin s in
  let Some child = s.proj.p_sub_id in
  N.download_establishes_settlement_bridge s.proj pin;
  withdraw s items child (L.length s.proj.p_sub_roles)

(* Negative pin compatibility: an incompatible runtime pin is rejected BOTH
   by Network.settlement_accepts AND by Handover settlement! *)
let incompatible_pin_rejected (s:selection) (items:list H.item{H.joint_admissible items})
    (other_runtime:string{other_runtime <> (issued_pin s).runtime}) : Lemma
  (ensures (let pin = issued_pin s in
    C.flattened_policy_active pin.runtime s.work s.index;
    let b : H.batch = {worker=actor (visit s false); findings=items;
                       publication=pin.publication;
                       policy=H.Published other_runtime s.proj.p_id (L.length s.proj.p_roles)} in
    not (N.settlement_accepts (N.retain pin s.proj) {N.publication=b.publication; N.runtime=other_runtime}
           s.proj.p_id s.proj.p_id (L.length s.proj.p_roles)) /\
    H.rejected_batch b /\
    (H.conclude b).outcome == "rejected" /\
    (H.conclude b).published_terminal == None /\
    (H.conclude b).stored_records == [])) =
  let pin = issued_pin s in
  C.flattened_policy_active pin.runtime s.work s.index;
  N.other_pin_rejected (N.retain pin s.proj) {N.publication=pin.publication; N.runtime=other_runtime}
    s.proj.p_id s.proj.p_id (L.length s.proj.p_roles)

(* =====================================================================
   Boundary 5: Handover -> Archive
   Global identity reconciliation preserves Phase.coherent; archive
   acceptance covers terminal NO-FINDING settlements, multi-finding
   settlements, and NON-SINGLETON multi-step N.legal_steps (active ->
   closed AND closed -> restart -> second closed)!
   ===================================================================== *)

let evidence_at (stage:int) (all:list H.item) (e:H.entry) : N.archived_datum =
  let d = e.original in
  {identity=d.identity; author=d.author; created_at=d.created_at; witness=d.witness;
   note=Some d.note; photos=d.photos; delta=H.global_adjustment stage all e}
let credit_of (d:N.archived_datum) = d.identity, d.delta

let rec credits_at (stage:int) (all:list H.item) (es:list H.entry)
    : Lemma (ensures (L.map credit_of (L.map (evidence_at stage all) es)
      == L.map (H.reconciled_identity stage all) es)) (decreases es) =
  match es with [] -> () | _::t -> credits_at stage all t

let projected (stage:int) (all:list H.item) (i:H.item) =
  L.map credit_of (L.map (evidence_at stage all) i.records_at_node)

let rec all_credits (stage:int) (all items:list H.item)
    : Lemma (ensures (L.map (projected stage all) items == L.map (H.reconciled stage all) items))
      (decreases items) =
  match items with
  | [] -> ()
  | i::t ->
    credits_at stage all i.records_at_node;
    assert (projected stage all i == H.reconciled stage all i);
    all_credits stage all t

let settlement_credit (b:H.batch) (o:H.settled)
    : Lemma (requires (H.settlement b o /\ not (H.rejected_batch b)))
      (ensures (Phase.coherent (H.reconciled_placements (H.stage b) b.findings) /\
                o.credit_by_id == L.map (projected (H.stage b) b.findings) b.findings)) =
  H.reconciled_coherent (H.stage b) b.findings;
  all_credits (H.stage b) b.findings b.findings

let archived_evidence (b:H.batch) : list N.archived_datum =
  L.concatMap (fun (i:H.item) -> L.map (evidence_at (H.stage b) b.findings) i.records_at_node) b.findings

let archived_step (b:H.batch) (g:N.graph) (boundaries:list N.archived_datum{Cons? boundaries})
    (restart_after:option N.archive_pin) (may_restart:bool) : N.archive_step = {
  rows={tree=g; pin={publication=b.publication; runtime=b.worker.pin.identity};
        boundaries; evidence=archived_evidence b};
  restart_after; may_restart
}

(* Covers terminal NO-FINDING settlements (b.findings == [] -> evidence == [])
   as well as arbitrary multi-finding settlements! *)
let archive_accepts_any (b:H.batch) (o:H.settled) (g:N.graph)
    (boundaries:list N.archived_datum{Cons? boundaries})
    (history:list N.completion) (rc:pos) : Lemma
  (requires (H.settlement b o /\ H.closes b /\
             rc == H.terminal_slot b /\ N.root_total boundaries == o.stage_after))
  (ensures (let step = archived_step b g boundaries None false in
    let saved = N.completed rc step history in
    N.is_closed rc step /\
    (b.findings == [] ==> step.rows.evidence == []) /\
    N.archive_at (N.end_time boundaries) saved == Some {N.completed_at=N.end_time boundaries; N.content=step.rows} /\
    step.rows.pin.publication == b.publication /\ step.rows.pin.runtime == b.worker.pin.identity)) =
  match b.policy with H.Missing -> () | H.Published _ _ _ -> ()

(* Non-singleton multi-step legality: an active (non-terminal) settlement
   followed by a terminal settlement under the same pin at a later timestamp. *)
let archive_multi_step_active_to_closed
    (b1 b2:H.batch) (o1 o2:H.settled) (g:N.graph)
    (bs1 bs2:list N.archived_datum{Cons? bs1 /\ Cons? bs2}) (rc:pos) : Lemma
  (requires (H.settlement b1 o1 /\ not (H.rejected_batch b1) /\ not (H.closes b1) /\
             H.settlement b2 o2 /\ H.closes b2 /\
             rc == H.terminal_slot b1 /\ rc == H.terminal_slot b2 /\
             b1.publication == b2.publication /\ b1.worker.pin.identity == b2.worker.pin.identity /\
             N.root_total bs1 == o1.stage_after /\ o1.stage_after < rc /\
             N.root_total bs2 == o2.stage_after /\
             N.end_time bs1 <> N.end_time bs2 /\
             S.compare (N.end_time bs1) (N.end_time bs2) < 0))
  (ensures (let s1 = archived_step b1 g bs1 None false in
            let s2 = archived_step b2 g bs2 None false in
            let _, final_hist = N.sim_archive rc [s1; s2] [] [] in
            not (N.is_closed rc s1) /\ N.is_closed rc s2 /\
            N.legal_steps rc [s1; s2] /\
            N.archive_at (N.end_time bs1) final_hist == None /\
            N.archive_at (N.end_time bs2) final_hist == Some {N.completed_at=N.end_time bs2; N.content=s2.rows})) = ()

(* Non-singleton multi-step legality with restart: a terminal settlement
   followed by an authorised restart under a second pin and a second terminal
   settlement preserves BOTH completions separately in archive history. *)
let archive_multi_step_restart
    (b1 b2:H.batch) (o1 o2:H.settled) (g:N.graph)
    (bs1 bs2:list N.archived_datum{Cons? bs1 /\ Cons? bs2}) (rc:pos) : Lemma
  (requires (H.settlement b1 o1 /\ H.closes b1 /\
             H.settlement b2 o2 /\ H.closes b2 /\
             rc == H.terminal_slot b1 /\ rc == H.terminal_slot b2 /\
             N.root_total bs1 == o1.stage_after /\
             N.root_total bs2 == o2.stage_after /\
             N.end_time bs1 <> N.end_time bs2 /\
             S.compare (N.end_time bs1) (N.end_time bs2) < 0))
  (ensures (let pin2 : N.archive_pin = {N.publication=b2.publication; N.runtime=b2.worker.pin.identity} in
            let s1 = archived_step b1 g bs1 (Some pin2) true in
            let s2 = archived_step b2 g bs2 None false in
            let _, final_hist = N.sim_archive rc [s1; s2] [] [] in
            N.is_closed rc s1 /\ N.is_closed rc s2 /\
            N.legal_steps rc [s1; s2] /\
            N.archive_at (N.end_time bs1) final_hist == Some {N.completed_at=N.end_time bs1; N.content=s1.rows} /\
            N.archive_at (N.end_time bs2) final_hist == Some {N.completed_at=N.end_time bs2; N.content=s2.rows})) =
  let pin2 : N.archive_pin = {N.publication=b2.publication; N.runtime=b2.worker.pin.identity} in
  let s1 = archived_step b1 g bs1 (Some pin2) true in
  let s2 = archived_step b2 g bs2 None false in
  let c1 : N.completion = {N.completed_at=N.end_time bs1; N.content=s1.rows} in
  N.sim_archive_monotone rc [s2] [c1] [N.end_time bs1] c1

let rec extend (prior:list N.archived_datum) (last:N.archived_datum)
  : Lemma (ensures (let finished = L.append prior [last] in
      Cons? finished /\ N.root_total finished == N.root_total prior + last.delta /\
      N.end_time finished == last.created_at)) (decreases prior) =
  match prior with [] -> () | _::tail -> extend tail last

let closing_rows (prior:list N.archived_datum) (marker:N.archived_datum) (o:H.settled)
    : rows:list N.archived_datum{Cons? rows /\ N.root_total rows == o.stage_after /\
       N.end_time rows == marker.created_at} =
  let boundary = {marker with N.delta=o.stage_after - N.root_total prior} in
  extend prior boundary;
  L.append prior [boundary]
