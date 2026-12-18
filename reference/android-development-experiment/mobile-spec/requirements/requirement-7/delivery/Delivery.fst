module Delivery
open Conformance
open Packet
open FStar.List.Tot
module L = FStar.List.Tot

(* The worker is authorised for a new or inherited item. A decision has
   an identity independent of the witness, retry epoch and visit. *)
type prior = | NoneHeld | Closed | Previous
type witness = | Missing | Other | Matched
type roster = | Present | Departed | Reopened
type history = {
  visit:Visits.visit; prior:prior; complete:bool; signed:bool; photo:bool;
  path_confirmed:bool; first:witness; second:option bool; roster:roster;
  restart:bool; elapsed:int; reset:bool
}
let waiting (h:history) =
  h.prior = NoneHeld && h.complete &&
  (match h.second with None -> h.first <> Matched | Some seen -> not seen)
let due (h:history) = h.elapsed = 0 || h.elapsed >= 1000 || h.reset
let stale (h:history) = h.roster = Reopened
let release (h:history) = h.signed && h.roster = Present && not (waiting h)
let sending (h:history) = h.prior = NoneHeld && h.complete && due h &&
  (waiting h || not h.path_confirmed)
let recovering (h:history) = h.visit.index = 0 && h.roster = Present && waiting h && sending h
let delta (h:history) : decision_delta =
  if waiting h && (Visits.established h.visit || h.second <> None) then 0 else 1
let required_nodes (h:history) =
  if recovering h then path else if sending h && not h.path_confirmed then [defect_id] else []
let required_edges (h:history) =
  if recovering h then route else if sending h && not h.path_confirmed then [last_edge] else []
let identity (h:history) = if h.second = None then "first" else "second"
let evidence (h:history) : datum = {
  identity=identity h; author="worker-a";
  created_at=(if h.second = None then "2026-11-18T08:05:00.000Z" else "2026-11-18T08:06:01.000Z");
  note=Some (if h.second = None then "Corner abrasion 52" else "Further evidence");
  photos=[digest]; credit=delta h;
  witness=(if waiting h then None else Some "worker-a@example.invalid")
}
let placement (h:history) : holding = {node=defect_id;datum_id=identity h}
let conforms (h:history) (p:packet) =
  p.workflow = workflow_id && p.datums = [evidence h] && p.holdings = [placement h] &&
  p.nodes = required_nodes h && p.edges = required_edges h &&
  p.recovery = (if recovering h then Some original else None)

let obeys (h:history) (o:observation) =
  (match o.packets with
   | [] -> not (sending h)
   | [p] -> sending h && conforms h p
   | _ -> false) &&
  o.uploads = (if sending h && waiting h && h.photo then [(workflow_id,digest)] else []) &&
  o.departures = (if release h then [departure] else [])

let submitted_decision (h:history) (p:packet)
  : Lemma (requires (conforms h p))
          (ensures (produced p /\ p.datums == [evidence h] /\ p.holdings == [placement h])) =
  assert (admissible (evidence h));
  assert ((placement h).datum_id == (evidence h).identity)

let bundle (h:history) : p:packet{conforms h p} = {
    workflow=workflow_id;datums=[evidence h];holdings=[placement h];
    nodes=required_nodes h; edges=required_edges h;
    recovery=if recovering h then Some original else None
}
let deliver (h:history) : o:observation{obeys h o} = {
    packets=if sending h then [bundle h] else [];
    uploads=if not (sending h) || not (waiting h) || not h.photo then [] else [(workflow_id,digest)];
    departures=if release h then [departure] else []
}
let produced_at_delivery (h:history) (o:observation)
    : Lemma (requires (obeys h o)) (ensures (L.for_all produced o.packets)) =
  match o.packets with [p] -> submitted_decision h p | _ -> ()
let unique (h:history) (v w:observation)
  : Lemma (requires (obeys h v /\ obeys h w)) (ensures (v == w)) =
  match v.packets,w.packets with [a],[b] -> assert (a == b) | _ -> ()

let prior_rows (h:history) =
  let start = Visits.preceding h.visit in
  match h.prior with
  | NoneHeld -> start
  | Previous ->
    let rows = Visits.returned (Visits.opening_ms+60000) in
    start @ (match rows with
      | a::rest -> {a with Visits.actor="worker-a"}::rest
      | [] -> [])
  | Closed ->
    [{(Visits.boundary (Visits.opening_ms-7200000) 0) with Visits.credit=None};
     {(Visits.prior (Visits.opening_ms-7100000) 0) with Visits.actor="worker-a";Visits.credit=None}] @ start

let stimulus : codec history = {
  shape=record_of [("roleIndex",integer.shape);("stages",Visits.stages.shape);
    ("history",array_of Visits.event.shape);("later",array_of Visits.event.shape);("save",boolean.shape);
    ("complete",boolean.shape);("sign",boolean.shape);("photo",boolean.shape);("pathConfirmed",boolean.shape);
    ("witness",text.shape);("second",boolean.shape);("secondWitness",boolean.shape);
    ("member",boolean.shape);("restart",boolean.shape);
    ("elapsed",integer.shape);("reset",boolean.shape)] [];
  encode=(fun h -> JObj [("roleIndex",JInt h.visit.index);("stages",Visits.stages.encode h.visit.policy);
    ("history",arr Visits.event.encode (prior_rows h));("save",JBool (h.prior = NoneHeld));
    ("later",arr Visits.event.encode (if stale h then Visits.returned (Visits.opening_ms+420000) else []));
    ("complete",JBool h.complete);("sign",JBool h.signed);("photo",JBool h.photo);
    ("pathConfirmed",JBool h.path_confirmed);("witness",JStr (match h.first with
       Missing -> "" | Matched -> "self" | Other -> "peer"));
    ("second",JBool (h.second <> None));("secondWitness",JBool (h.second = Some true));
    ("member",JBool (h.roster <> Departed));
    ("restart",JBool h.restart);("elapsed",JInt h.elapsed);("reset",JBool h.reset)])
}

let signed = {visit=Visits.fresh;prior=NoneHeld;complete=true;signed=true;photo=true;
  path_confirmed=true;first=Missing;second=None;roster=Present;restart=false;elapsed=0;reset=false}
let confirmed = {signed with first=Matched;elapsed=120000;reset=true}
let draft = {signed with signed=false;complete=false}
let early = {signed with elapsed=1}
let peer = {early with first=Other;reset=true;path_confirmed=false}
let partial = {confirmed with path_confirmed=false}
let fresh = {confirmed with second=Some false}
let cases (inherited:bool) =
  let shared = [
    ("save",draft);("complete",{signed with signed=false});("sign-off",signed);("before-due",early);
    ("retry",{signed with elapsed=600000});("reconnect",{early with reset=true});
    ("unavailable-photo",{signed with photo=false});("other-witness",peer);
    ("witness",confirmed);("witness-without-leaf",partial);
    ("second-submission",fresh);("second-witness",{fresh with second=Some true});
    ("membership-ended",{confirmed with roster=Departed});("restart",{signed with restart=true});
    ("restart-witness",{confirmed with restart=true;reset=false})] in
  let extra = if not inherited then [] else [
    ("closed-history",{draft with prior=Closed;path_confirmed=false});
    ("prior-visit",{draft with prior=Previous;path_confirmed=false});
    ("next-visit",{confirmed with roster=Reopened});
    ("restart-visit",{confirmed with roster=Reopened;restart=true;reset=false})] in
  L.map (fun (name,h) -> ((if inherited then "inherited/" else "new/") ^ name,{h with visit=(if inherited then Visits.repair else Visits.fresh)})) (shared @ extra)
module T = FStar.Tactics
(* The same marker can be withheld for several reasons. Record the
   decisive obligation in order, so a stale marker is never classified as
   a pending submission or a retry. Session restart and the second
   submission are independent histories, not alternative expected values. *)
type gate = | Unsigned | OldRestart | OldVisit | Absent | Restore | Additional
          | InFlight | HeldBetween | Released | ReleasedAgain
let gate_of (h:history) =
  if not h.signed then Unsigned
  else if stale h then (if h.restart then OldRestart else OldVisit)
  else if h.roster = Departed then Absent
  else if h.restart then Restore
  else if waiting h then
    (if h.second <> None then Additional else if h.elapsed = 0 then InFlight else HeldBetween)
  else if h.second = None then Released else ReleasedAgain
let departure_ok (h:history) (o:observation) = o.departures = (if release h then [departure] else [])
let marker (r:rule) (reason:gate) : clause history observation = {
  requirement=r;enabled=(fun h -> gate_of h = reason);holds=departure_ok;
  violate=(fun _ o -> {o with departures=(if o.departures=[] then [departure] else [])})
}
let markers = [
  marker Ears.r_6_7_1 InFlight;marker Ears.r_6_7_2 OldRestart;marker Ears.r_6_7_3 Released;
  marker Ears.r_7_6_12 Restore;marker Ears.r_7_6_13 HeldBetween;marker Ears.r_7_6_14 OldVisit;
  marker Ears.r_7_6_15 Absent;marker Ears.r_7_6_16 ReleasedAgain;marker Ears.r_7_6_25 Additional
]
let marker_complete (h:history) (o:observation) : Lemma
  (requires (each_test markers h o /\ gate_of h <> Unsigned)) (ensures (departure_ok h o)) =
  assert (each_test markers h o ==> departure_ok h o) by
    (T.norm [iota;zeta;delta_only [`%markers;`%marker;`%each_test;`%enabled_test]]; T.smt ())

(* Each nonempty offer has exactly one contribution in this domain. A
   missing, extra or differently attributed datum violates its delivery
   obligation even when the placement and recovery prefix are correct. *)
type reason = | Private | Archived | Earlier | NotDue | AlreadySeen
            | AtRestart | OtherAuthor | LaterDecision | Reset | Deadline | Initial
let reason_of (h:history) =
  if not (sending h) then
    (match h.prior with Closed -> Archived | Previous -> Earlier | NoneHeld ->
      if not h.complete then Private else if not (due h) then NotDue else AlreadySeen)
  else if h.restart then AtRestart
  else if h.first = Other then OtherAuthor
  else if h.second <> None then LaterDecision
  else if h.reset && h.elapsed > 0 && h.elapsed < 1000 then Reset
  else if h.elapsed >= 1000 then Deadline
  else Initial
let missing_bytes (h:history) = sending h && waiting h && not h.photo
let exactly_one (h:history) (o:observation) =
  match o.packets with [p] -> p.datums = [evidence h] | _ -> false
let remaining_fields (h:history) (o:observation) =
  match o.packets with
  | [p] -> (match p.datums with
    | [d] -> {d with photos=[digest]} = evidence h
    | _ -> false)
  | _ -> false
let retains_digest (o:observation) =
  match o.packets with [p] -> (match p.datums with [d] -> d.photos = [digest] | _ -> true) | _ -> true
let fields_complete (h:history) (o:observation) : Lemma
  (requires (remaining_fields h o /\ retains_digest o)) (ensures (exactly_one h o)) =
  match o.packets with [p] -> (match p.datums with [d] -> () | _ -> ()) | _ -> ()
let exact_payload (h:history) (o:observation) =
  (gate_of h <> Unsigned || departure_ok h o) &&
  (if sending h then
     (waiting h || o.uploads=[]) && (if missing_bytes h then remaining_fields h o else exactly_one h o)
   else o.packets = [] && (reason_of h = Private || o.uploads=[]))
let payload (r:rule) (why:reason) : clause history observation = {
  requirement=r;enabled=(fun h -> reason_of h = why);holds=exact_payload;
  violate=(fun h o -> match why with
    | AlreadySeen -> {o with uploads=[(workflow_id,digest)]}
    | OtherAuthor -> {o with packets=[{(bundle h) with datums=[{(evidence h) with author="peer"}]}]}
    | _ -> {o with packets=[{(bundle h) with datums=[]}]})
}
let contents = [
  payload Ears.r_6_7_4 LaterDecision;payload Ears.r_7_6_1 AtRestart;
  payload Ears.r_7_6_2 Private;payload Ears.r_7_6_4 OtherAuthor;
  payload Ears.r_7_6_6 Archived;payload Ears.r_7_6_7 Earlier;
  payload Ears.r_7_6_11 Deadline;payload Ears.r_7_6_26 AlreadySeen;
  payload Ears.r_7_7_10 Initial;payload Ears.r_7_7_13 Reset;payload Ears.r_7_7_14 NotDue
]
let contents_complete (h:history) (o:observation) : Lemma
  (requires (each_test contents h o)) (ensures (exact_payload h o)) =
  assert (each_test contents h o ==> exact_payload h o) by
    (T.norm [iota;zeta;delta_only [`%contents;`%payload;`%each_test;`%enabled_test]]; T.smt ())

let path_ok (h:history) (p:packet) =
  p.nodes = required_nodes h && p.edges = required_edges h
let packet_law (r:rule) (enabled:history -> Tot bool)
    (condition:history -> packet -> Tot bool) (modify:packet -> Tot packet)
    : clause history observation = {
  requirement=r;enabled=enabled;
  holds=(fun h o -> match o.packets with [p] -> condition h p | _ -> false);
  violate=(fun _ o -> {o with packets=L.map modify o.packets})
}
let no_recovery (_:history) (p:packet) = p.recovery = None
let spurious (p:packet) = {p with recovery=Some original}
let no_edge (p:packet) = {p with edges=[]}
let graph = [
  packet_law Ears.r_7_6_8 sending (fun h p ->
      p.workflow = workflow_id && p.holdings=[placement h] &&
      (recovering h || not (waiting h) || path_ok h p))
    (fun p -> {p with holdings=[]});
  packet_law Ears.r_7_6_19 (fun h -> sending h && not (waiting h)) path_ok no_edge;
  packet_law Ears.r_7_6_23 recovering
    (fun _ p -> match p.recovery with Some o -> o.boundaries=original.boundaries | _ -> false)
    (fun p -> {p with recovery=Some {original with boundaries=[]}});
  packet_law Ears.r_7_6_24 recovering path_ok no_edge;
  packet_law Ears.r_7_6_27 recovering
    (fun _ p -> match p.recovery with
     | None -> false
     | Some o -> o.cut=original.cut && o.pin=original.pin &&
       o.placements=original.placements && o.prefix_nodes=original.prefix_nodes &&
       o.prefix_edges=original.prefix_edges)
    (fun p -> {p with recovery=Some {original with placements=[]}});
  packet_law Ears.r_7_6_28 (fun h -> sending h && waiting h && not (recovering h)) no_recovery spurious;
  packet_law Ears.r_7_6_29 (fun h -> sending h && not (waiting h)) no_recovery spurious
]
let graph_complete (h:history) (o:observation) (p:packet) : Lemma
  (requires (each_test graph h o /\ sending h /\ o.packets == [p] /\ p.datums == [evidence h]))
  (ensures (conforms h p)) =
  assert (each_test graph h o ==> conforms h p) by
    (T.norm [iota;zeta;delta_only [`%graph;`%packet_law;`%each_test;`%enabled_test]]; T.smt ())

let photo_ok (h:history) (o:observation) =
  o.uploads = (if sending h && waiting h && h.photo then [(workflow_id,digest)] else [])
let photo (r:rule) (enabled:history -> Tot bool) : clause history observation = {
  requirement=r;enabled=enabled;holds=photo_ok;
  violate=(fun _ o -> {o with uploads=(workflow_id,digest)::o.uploads})
}
let photos = [
  photo Ears.r_7_6_3 (fun h -> reason_of h = Private);
  photo Ears.r_7_6_9 (fun h -> sending h && waiting h && h.photo);
  {requirement=Ears.r_7_6_10;enabled=missing_bytes;
   holds=(fun h o -> photo_ok h o && retains_digest o);
   violate=(fun h o -> {o with packets=[{(bundle h) with datums=[{(evidence h) with photos=[]}]}]})}
]
let laws = markers @ contents @ graph @ photos
let rec each_append (#a #b:Type0) (xs ys:list (clause a b)) (x:a) (o:b) :
    Lemma (ensures (each_test (xs @ ys) x o == (each_test xs x o && each_test ys x o)))
      (decreases xs) =
  match xs with [] -> () | _::t -> each_append t ys x o
let complete (h:history) (o:observation) : Lemma
  (requires (clauses_hold laws h o)) (ensures (obeys h o)) =
  expand_tests laws h o;
  each_append markers (contents @ graph @ photos) h o;
  each_append contents (graph @ photos) h o;
  each_append graph photos h o;
  contents_complete h o;
  if gate_of h <> Unsigned then marker_complete h o;
  assert (each_test photos h o ==> (photo_ok h o && (not (missing_bytes h) || retains_digest o))) by
    (T.norm [iota;zeta;delta_only [`%photos;`%photo;`%each_test;`%enabled_test]]; T.smt ());
  (if missing_bytes h then fields_complete h o else ());
  match o.packets with [p] -> graph_complete h o p | _ -> ()
let consistent (h:history) : Lemma (ensures (clauses_hold laws h (deliver h))) =
  expand_tests laws h (deliver h);
  each_append markers (contents @ graph @ photos) h (deliver h);
  each_append contents (graph @ photos) h (deliver h);
  each_append graph photos h (deliver h);
  assert (each_test markers h (deliver h)) by
    (T.norm [iota;zeta;delta_only [`%markers;`%marker;`%each_test;`%enabled_test]]; T.smt ());
  assert (each_test contents h (deliver h)) by
    (T.norm [iota;zeta;delta_only [`%contents;`%payload;`%each_test;`%enabled_test]]; T.smt ());
  assert (each_test graph h (deliver h)) by
    (T.norm [iota;zeta;delta_only [`%graph;`%packet_law;`%each_test;`%enabled_test]]; T.smt ());
  assert (each_test photos h (deliver h)) by
    (T.norm [iota;zeta;delta_only [`%photos;`%photo;`%each_test;`%enabled_test]]; T.smt ())
let neutral_complete = {signed with visit=Visits.neutral;signed=false}
let spec : specification history observation = {
  title="outbound";
  extent="One placement and photo, separately varying decision, evidence, neutral zero, member, path, restart and retry clock";
  input=stimulus; output=result;
  valid=obeys;answer=deliver;unique=unique;
  controls=[
    ("zero is a submission",(evidence {signed with visit=Visits.repair}).credit = 0 && (deliver draft).packets = []);
    ("established neutral finding at stage zero emits credit zero",
      (evidence neutral_complete).credit = 0 && recovering neutral_complete &&
      (bundle neutral_complete).recovery = Some original);
    ("no early release between retries",(deliver early).departures = [] && (deliver early).packets = []);
    ("missing path alone does not hold sign-off",(deliver partial).departures = [departure] &&
      (deliver partial).uploads = [] && (bundle partial).nodes = [defect_id]);
    ("only a matched witness releases",(deliver peer).departures = [] && (deliver confirmed).departures = [departure]);
    ("later evidence needs its own witness",(deliver fresh).departures = [] &&
      (deliver {fresh with second=Some true}).departures = [departure]);
    ("initial recovery restores edges",(bundle signed).edges = route && (bundle {signed with visit=Visits.repair}).edges = []);
    ("an unrelated edge is observable",not (conforms signed {(bundle signed) with edges=("foreign","unrelated")::route}));
    ("a witnessed repair has no recovery",not (conforms partial {(bundle partial) with recovery=Some original}));
    ("a holding names its own datum",not (produced {(bundle signed) with holdings=[placement fresh]}));
    ("concrete signed and confirmed outbound answers",
      (deliver signed).uploads = [(workflow_id,digest)] && (deliver signed).departures = [] &&
      (deliver confirmed).packets = [] && (deliver confirmed).departures = [departure])
  ];
  fixtures=cases false @ [("new/neutral-complete",neutral_complete)] @ cases true @
    [("later-role",{signed with visit=Visits.later_repair;signed=false})]
}

let projection = distinguish spec laws complete consistent
