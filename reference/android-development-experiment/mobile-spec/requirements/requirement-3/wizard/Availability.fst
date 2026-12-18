module Availability
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot
module C = Chronology

(* A current opening has a numeric credit, including zero. A historical
   opening has no credit. The same worker may observe both for one ID. *)
type place = | Held | AlsoObserved | Online | Disconnected | Empty
type opening = {author:string;witness:string;at:C.timestamp;credit:option int}
type worker_query = q:Policy.query{Policy.active q}
type query_state = { source:place; visits:list opening; worker:worker_query; catalogue:bool;
                     show:bool; contributions:list bool; area_name:option string }
type choice = { id:int; vehicle:string; existing:bool }
type snapshots (a:Type0) = list (list a)
type result = {
  identities:snapshots int; groups:snapshots string; local_flags:snapshots bool;
  closed_flags:snapshots bool; titles:snapshots string; views:snapshots (list string);
  phases:snapshots string; remediation:snapshots bool; witnesses:snapshots string; times:snapshots string;
  options:list string; badges:list Policy.presentation; early:bool; selected:list string; targets:list choice
}

let two (n:nat) = (if n < 10 then "0" else "") ^ string_of_int n
let rec decimal (ds:list C.digit) : Tot string (decreases ds) =
  match ds with [] -> "" | d::t -> string_of_int d ^ decimal t
let wire (s:C.timestamp) =
  string_of_int s.year ^ "-" ^ two s.month ^ "-" ^ two s.day ^ "T" ^
  two s.hour ^ ":" ^ two s.minute ^ ":" ^ two s.second ^
  (if s.fraction = [] then "" else "." ^ decimal s.fraction) ^ (if s.zulu then "Z" else "")

let identity : int = 0
let local (s:query_state) = s.source = Held || s.source = AlsoObserved
let remote (s:query_state) = s.source = Online || s.source = AlsoObserved || s.source = Disconnected
let occurrence (s:query_state) (closed:bool) =
  L.filter (fun r -> None? r.credit = closed) s.visits
let current (s:query_state) = occurrence s false <> [] && (local s || s.source = Online)
let position (s:query_state) : int =
  L.fold_left (fun n r -> match r.credit with None -> n | Some v -> n+v) 0 (occurrence s false)
let assigned (s:query_state) = s.worker.position = position s
let presentation (s:query_state) (closed:bool) =
  Policy.present {pin=s.worker.pin;position=if closed then L.length s.worker.pin.stages else position s}
let archive (s:query_state) = local s && occurrence s true <> []
let configured (s:query_state) = s.catalogue && s.worker.position = 0
let existing (s:query_state) = not (configured s)
let contribution (s:query_state) = s.contributions <> []

let rec first_opening (rows:list opening) : Tot (option opening) (decreases rows) =
  match rows with
  | [] -> None
  | h::tl -> (match first_opening tl with
    | None -> Some h | Some t -> Some (if C.key h.at < C.key t.at then h else t))

let group (s:query_state) (closed:bool) =
  if closed || not (assigned s) then "completed"
  else if local s then "availableOffline" else "availableOnline"
let details (s:query_state) =
  ["routine";(match s.area_name with Some n -> n | None -> "interior")]
let witness_of (s:query_state) (closed:bool) = match first_opening (occurrence s closed) with
  | None -> "" | Some r -> r.witness
let instant_of (s:query_state) (closed:bool) = match first_opening (occurrence s closed) with
  | None -> "" | Some r -> wire r.at
let visible (s:query_state) (contributed:bool) : list bool =
  let work = current s && (assigned s || local s || contributed) in
  (if work then [false] else []) @ (if archive s then [true] else [])
let listed (s:query_state) =
  visible s false <> [] || (visible s true <> [] && L.mem true s.contributions)

(* Both dimensions of every column preserve the chronology of reads and the
   row order of the public history response. No row is discarded. *)
let column (#a:Type0) (s:query_state) (f:bool -> Tot a) : snapshots a =
  L.map (fun c -> L.map f (visible s c)) (false::s.contributions)

let eligible (s:query_state) =
  configured s || (current s && (assigned s || (local s && s.show)))
let several (s:query_state) = local s && L.length (occurrence s false) > 1
let permitted (s:query_state) =
  eligible s && (not (configured s) || not (current s) || position s = 0 || several s)
let offered (s:query_state) = if eligible s then ["vehicle-a"] else []
let badges (s:query_state) = if eligible s && current s then [presentation s false] else []
let chosen (s:query_state) = if eligible s then ["routine";"interior";"Group Alpha";"Set A";"vehicle-a"] else []
let destination (s:query_state) : list choice =
  if permitted s then [{id=identity;vehicle="vehicle-a";existing=current s}] else []

let id_column (s:query_state) (r:result) = r.identities=column s (fun _ -> identity)
let group_column (s:query_state) (r:result) = r.groups=column s (group s)
let origin_column (s:query_state) (r:result) = r.local_flags=column s (fun _ -> local s)
let evidence_column (s:query_state) (r:result) = r.closed_flags=column s (fun closed -> closed)
let title_column (s:query_state) (r:result) = r.titles=column s (fun _ -> "Group Alpha · Set A · vehicle-a")
let view_column (s:query_state) (r:result) = r.views=column s (fun _ -> details s)
let phase_column (s:query_state) (r:result) =
  r.phases=column s (fun closed -> (presentation s closed).label) &&
  r.remediation=column s (fun closed -> (presentation s closed).remediation)
let metadata_columns (s:query_state) (r:result) =
  r.witnesses=column s (witness_of s) && r.times=column s (instant_of s)
let all_rows (s:query_state) (r:result) =
  id_column s r && origin_column s r && evidence_column s r && group_column s r &&
  title_column s r && view_column s r && phase_column s r && metadata_columns s r
let valid (s:query_state) (r:result) =
  all_rows s r && r.options = offered s && r.badges = badges s && not r.early &&
  r.selected = chosen s && r.targets = destination s
let answer (s:query_state) : r:result{valid s r} =
  {identities=column s (fun _ -> identity);groups=column s (group s);
   local_flags=column s (fun _ -> local s);closed_flags=column s (fun c -> c);
   titles=column s (fun _ -> "Group Alpha · Set A · vehicle-a");views=column s (fun _ -> details s);
   phases=column s (fun c -> (presentation s c).label);remediation=column s (fun c -> (presentation s c).remediation);
   witnesses=column s (witness_of s);times=column s (instant_of s);
   options=offered s;badges=badges s;early=false;selected=chosen s;targets=destination s}
let unique (s:query_state) (a b:result) :
  Lemma (requires valid s a /\ valid s b) (ensures a == b) = ()

let opening_codec : codec opening = {
  shape=record_of [("createdAt",text.shape);("createdBy",text.shape);("witness",text.shape);
    ("credit",Catalogue.nullable integer.shape)] [];
  encode=(fun r -> JObj [("createdAt",JStr (wire r.at));("createdBy",JStr r.author);
    ("witness",JStr r.witness);("credit",Catalogue.maybe JInt r.credit)])
}
let input : codec query_state = {
  shape=record_of [("pin",Pin.policy.shape);("role",integer.shape);("catalogue",boolean.shape);("online",boolean.shape);
    ("local",boolean.shape);("remote",boolean.shape);("records",array_of opening_codec.shape);
    ("areaName",Catalogue.nullable text.shape);("completed",boolean.shape);("contributions",array_of boolean.shape)] [];
  encode=(fun s -> JObj [("pin",Pin.policy.encode s.worker.pin);("role",JInt s.worker.position);
    ("catalogue",JBool s.catalogue);("online",JBool (s.source = Online || s.source = AlsoObserved));
    ("local",JBool (local s));("remote",JBool (remote s));("records",arr opening_codec.encode s.visits);
    ("areaName",Catalogue.maybe JStr s.area_name);("completed",JBool s.show);
    ("contributions",arr JBool s.contributions)])
}
let opened : codec choice = {
  shape=record_of [("id",integer.shape);("vehicle",text.shape);("existing",boolean.shape)] [];
  encode=(fun c -> JObj [("id",JInt c.id);("vehicle",JStr c.vehicle);("existing",JBool c.existing)])
}
let badge : codec Policy.presentation = {
  shape=record_of [("label",text.shape);("remediation",boolean.shape)] [];
  encode=(fun (b:Policy.presentation) -> JObj [("label",JStr b.label);("remediation",JBool b.remediation)])
}
let col x = array_of (array_of x)
let output : codec result = {
  shape=record_of [("identities",col integer.shape);("groups",col text.shape);
    ("local",col boolean.shape);("closed",col boolean.shape);("titles",col text.shape);
    ("views",col (array_of text.shape));("phases",col text.shape);("remediation",col boolean.shape);
    ("witnesses",col text.shape);("times",col text.shape);
    ("options",array_of text.shape);("badges",array_of badge.shape);("early",boolean.shape);
    ("selected",array_of text.shape);("targets",array_of opened.shape)] [];
  encode=(fun r -> JObj [("identities",arr (arr JInt) r.identities);("groups",arr (arr JStr) r.groups);
    ("local",arr (arr JBool) r.local_flags);("closed",arr (arr JBool) r.closed_flags);
    ("titles",arr (arr JStr) r.titles);("views",arr (arr (arr JStr)) r.views);
    ("phases",arr (arr JStr) r.phases);("remediation",arr (arr JBool) r.remediation);
    ("witnesses",arr (arr JStr) r.witnesses);("times",arr (arr JStr) r.times);
    ("options",arr JStr r.options);("badges",arr badge.encode r.badges);("early",JBool r.early);
    ("selected",arr JStr r.selected);("targets",arr opened.encode r.targets)])
}

let epoch : C.timestamp = {year=2026;month=11;day=18;hour=8;minute=0;second=0;fraction=[];zulu=true}
let at_ms = {epoch with fraction=[0;0;0]}
let prior = {at_ms with day=17;hour=9}
let half = {epoch with fraction=[5;0;0]}
let nano =
  let digits:list C.digit = [0;0;0;0;0;0;0;0;1] in
  assert_norm (L.length digits == 9); {epoch with fraction=digits}
let record author at credit = {author;at;credit;witness=author ^ "@example.invalid"}
let initial_record = record "worker-a" at_ms (Some 0)
let phase_one = [{initial_record with credit=Some 1}]
let archived = [{initial_record with credit=None}]
let reopened = [initial_record;record "previous" prior None]
let concurrent = [initial_record;record "previous" prior (Some 0)]
let held (visits:list opening) : query_state =
  {source=Held;visits;worker={pin=Pins.sample;position=0};catalogue=true;show=false;contributions=[];area_name=None}
let initial = held [initial_record]
let later = {initial with worker={pin=Pins.sample;position=1}}
let remote_changes = {later with source=Online;contributions=[true;false]}
let local_visits = [
  ("initial",[initial_record]);("repair",phase_one);("closed",archived);("reopened",reopened);("concurrent",concurrent)]
let as_worker (s:query_state) (w:worker_query) = {s with worker=w}
let second = held phase_one
let variants = [
  ("renamed",as_worker second {pin=Pins.renamed;position=1});
  ("reordered-first",as_worker initial {pin=Pins.reordered;position=0});
  ("reordered-second",as_worker second {pin=Pins.reordered;position=1});
  ("reordered-other",as_worker second {pin=Pins.reordered;position=2});
  ("changed-grants",as_worker second {pin=Pins.grants_changed;position=1});
  ("fourth",as_worker (held [{initial_record with credit=Some 3}]) {pin=Pins.longer;position=3});
  ("fourth-other",as_worker (held [{initial_record with credit=Some 3}]) {pin=Pins.longer;position=1});
  ("single",as_worker initial {pin=Pins.singleton;position=0});
  ("single-with-archive",as_worker (held reopened) {pin=Pins.singleton;position=0})]
let mixed = [record "later" half (Some 0);record "first" epoch (Some 0);record "middle" nano (Some 0)]
let cases = variants @ L.concatMap (fun (id,v) -> [
    (id ^ "-stage0",held v);
    (id ^ "-stage1",{later with visits=v});
    (id ^ "-stage1-all",{later with visits=v;show=true})]) local_visits @
  [("no-default",{initial with catalogue=false;source=Empty});
   ("no-default-held",{initial with catalogue=false});
   ("no-default-completed",{second with catalogue=false});
   ("no-default-all",{second with catalogue=false;show=true});
   ("remote",{initial with source=Online});
   ("remote-stage1",{later with source=Online;visits=phase_one});
   ("remote-offline",{later with source=Disconnected;visits=phase_one});
   ("remote-changes",remote_changes);
   ("remote-changes-all",{remote_changes with show=true});
   ("local-and-remote",{initial with source=AlsoObserved});
   ("multiple-current-boundaries",held (phase_one @ [record "previous" prior (Some 0)]));
   ("named-view",{initial with area_name=Some "Indoors"});
   ("whole-half-nanosecond",held mixed);
   ("nanosecond-half-whole",held (L.rev mixed));
   ("same-instants-remote",{(held mixed) with source=Online})]

let spec : specification query_state result = {
  title="history";
  extent="Observed, held and contributed work through public history and wizard results, before the app applies its display preferences.";
  input=input;output=output;valid=valid;answer=answer;unique=unique;
  controls=[
    ("same position follows reordered keys",
      (presentation (as_worker initial {pin=Pins.reordered;position=0}) false).label = "service" &&
      (presentation initial false).label = "opening");
    ("changed grants affect remediation at the same key",
      (presentation second false).remediation &&
      not (presentation (as_worker second {pin=Pins.grants_changed;position=1}) false).remediation);
    ("the fourth position is active in the extended pin",
      (presentation (as_worker (held [{initial_record with credit=Some 3}]) {pin=Pins.longer;position=3}) false).label = "handover");
    ("one workflow has two evidence views",L.length (visible (held reopened) false) = 2);
    ("a later role can opt into local completed work",offered later = [] &&
      offered {later with show=true} = ["vehicle-a"]);
    ("history can change without granting a wizard path",visible remote_changes false = [] &&
      visible remote_changes true <> [] && not (eligible {remote_changes with show=true}));
    ("the final step waits",eligible initial && not (answer initial).early);
    ("a known incompatible phase cannot open",eligible second && destination second = []);
    ("archived work cannot supply the current visit",not (current (held archived)) &&
      destination (held archived) = [{id=identity;vehicle="vehicle-a";existing=false}]);
    ("whole second precedes either fractional successor in either order",
      instant_of (held mixed) false = "2026-11-18T08:00:00Z" &&
      witness_of (held (L.rev mixed)) false = "first@example.invalid")];
  fixtures=cases
}

let choice_law (r:rule) (guard:query_state -> Tot bool) : clause query_state result =
  {requirement=r;enabled=guard;holds=(fun s v -> v.options = offered s);
   violate=(fun _ v -> {v with options="unexpected"::v.options})}
let origin_law (r:rule) (guard:query_state -> Tot bool) : clause query_state result =
  {requirement=r;enabled=guard;
   holds=(fun s v -> if not (listed s) then all_rows s v else
     origin_column s v && (contribution s || id_column s v) && (archive s || evidence_column s v));
   violate=(fun _ v -> {v with local_flags=[]::v.local_flags})}
let target_law (r:rule) (guard:query_state -> Tot bool) : clause query_state result =
  {requirement=r;enabled=guard;holds=(fun s v -> v.targets=destination s);
   violate=(fun _ v -> {v with targets={id=1;vehicle="other";existing=false}::v.targets})}
let local_completed (s:query_state) = local s && current s && not (assigned s)
let offered_work (s:query_state) = s.catalogue && existing s && current s

let laws : list (clause query_state result) = [
  choice_law Ears.r_3_1_2 (fun s -> not s.catalogue);
  {requirement=Ears.r_3_2_1;enabled=configured;
   holds=(fun s v -> v.options = offered s && v.badges = badges s && v.selected = chosen s);
   violate=(fun _ v -> {v with options="missing"::v.options})};
  {requirement=Ears.r_3_2_2;enabled=existing;
   holds=(fun s v -> v.badges = badges s && v.selected = chosen s &&
      (not s.catalogue || current s || archive s || v.options = offered s));
   violate=(fun _ v -> {v with selected="unexpected"::v.selected})};
  choice_law Ears.r_3_2_3 (fun s -> offered_work s && assigned s);
  choice_law Ears.r_3_2_4 (fun s -> offered_work s && not (assigned s) && local s);
  choice_law Ears.r_3_2_5 (fun s -> offered_work s && not (assigned s || local s));
  choice_law Ears.r_3_2_6 (fun s -> s.catalogue && existing s && not (current s) && archive s);
  {requirement=Ears.r_3_5_5;enabled=eligible;holds=(fun _ v -> not v.early);
   violate=(fun _ v -> {v with early=true})};
  origin_law Ears.r_3_6_1 (fun s -> s.source=Held);
  origin_law Ears.r_3_6_2 (fun s -> s.source=Online || s.source=AlsoObserved);
  origin_law Ears.r_3_6_3 (fun s -> s.source=Disconnected || s.source=Empty);
  {requirement=Ears.r_3_6_4;enabled=(fun s -> listed s && archive s);holds=evidence_column;
   violate=(fun _ v -> {v with closed_flags=[]::v.closed_flags})};
  {requirement=Ears.r_3_6_5;enabled=(fun s -> listed s && not (local_completed s));holds=group_column;
   violate=(fun _ v -> {v with groups=[]::v.groups})};
  {requirement=Ears.r_3_6_6;enabled=(fun s -> listed s && local_completed s);holds=group_column;
   violate=(fun _ v -> {v with groups=[]::v.groups})};
  {requirement=Ears.r_3_6_14;enabled=(fun s -> listed s && contribution s);holds=id_column;
   violate=(fun _ v -> {v with identities=[]::v.identities})};
  {requirement=Ears.r_3_7_1;enabled=listed;holds=title_column;
   violate=(fun _ v -> {v with titles=[]::v.titles})};
  {requirement=Ears.r_3_7_2;enabled=listed;holds=view_column;
   violate=(fun _ v -> {v with views=[]::v.views})};
  {requirement=Ears.r_3_7_3;enabled=listed;holds=metadata_columns;
   violate=(fun _ v -> {v with times=[]::v.times})};
  {requirement=Ears.r_3_7_4;enabled=(fun s -> listed s && not (archive s));holds=phase_column;
   violate=(fun _ v -> {v with phases=[]::v.phases})};
  {requirement=Ears.r_3_7_5;enabled=(fun s -> listed s && archive s);holds=phase_column;
   violate=(fun _ v -> {v with phases=[]::v.phases})};
  {requirement=Ears.r_3_9_1;enabled=(fun s -> not (eligible s));
   holds=(fun s v -> not v.early && v.targets=destination s);
   violate=(fun _ v -> {v with early=true})};
  target_law Ears.r_3_9_2 (fun s -> eligible s && configured s && not (current s));
  target_law Ears.r_3_9_3 (fun s -> eligible s && existing s);
  target_law Ears.r_3_9_4 (fun s -> eligible s && configured s && current s && assigned s);
  target_law Ears.r_3_9_5 (fun s -> eligible s && configured s && current s && not (assigned s) && several s);
  target_law Ears.r_3_9_6 (fun s -> eligible s && configured s && current s && not (assigned s || several s))
]

module T = FStar.Tactics
let complete (x:query_state) (v:result)
  : Lemma (requires (clauses_hold laws x v)) (ensures (valid x v)) =
  expand_tests laws x v;
  assert (each_test laws x v ==> valid x v) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%origin_law;`%choice_law;
      `%target_law;`%offered_work;`%existing;`%all_rows;`%valid]];
     T.smt ())
let consistent (x:query_state) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%origin_law;`%choice_law;
      `%target_law;`%offered_work;`%existing;`%all_rows;`%id_column;`%origin_column;`%evidence_column;
      `%group_column;`%title_column;`%view_column;`%phase_column;`%metadata_columns;`%answer]];
     T.smt ())
let operation = distinguish spec laws complete consistent
