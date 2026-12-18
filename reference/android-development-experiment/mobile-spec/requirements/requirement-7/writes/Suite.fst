module Suite
open Conformance
open Writes
open Visits
module L = FStar.List.Tot

let step (v:visit) (a:action) : interaction = {stage=v;joined=true;last=a}
let examples : list (string * history) = [
  ("save-private",step fresh Save);
  ("save-before-join",{stage=repair;joined=false;last=Save});
  ("edit-private",step fresh Edit);
  ("edit-linked",step repair Edit);
  ("complete-new",step fresh (Submit Single Complete));
  ("complete-two",step fresh (Submit Pair Complete));
  ("complete-edited",step fresh (Submit Revised Complete));
  ("complete-existing-zero",step neutral (Submit Single Complete));
  ("repair-no-draft",step repair (Submit NoneSaved Complete));
  ("repair-draft",step repair (Submit Single Complete));
  ("repair-two",step repair (Submit Pair Complete));
  ("repair-edited",step repair (Submit Revised Complete));
  ("pass-no-draft",step review (Submit NoneSaved Pass));
  ("fail-no-draft",step review (Submit NoneSaved Fail));
  ("pass-draft",step review (Submit Single Pass));
  ("fail-draft",step review (Submit Single Fail));
  ("pass-two",step review (Submit Pair Pass));
  ("fail-two",step review (Submit Pair Fail));
  ("pass-edited",step review (Submit Revised Pass));
  ("fail-edited",step review (Submit Revised Fail));
  ("fourth-role-propagates",step later_review (Submit Single Pass));
  ("fifth-role-completes",step later_repair (Submit Pair Complete))
]

let choose = function Complete -> "complete" | Pass -> "pass" | Fail -> "fail"
let input (h:history) =
  let op = match h.last with Save -> "save" | Edit -> "edit" | Submit _ c -> choose c in
  let revises = match h.last with Edit | Submit Revised _ -> true | _ -> false in
  JObj [("role",JInt h.stage.index); ("neutral",JBool h.stage.neutral);
        ("stages",stages.encode h.stage.policy);("history",arr event.encode (preceding h.stage));
        ("member",JBool h.joined); ("drafts",JInt (L.length (drafts_before h.last)));
        ("revise",JBool revises); ("command",JStr op)]

let nullable (s:json) = one_of [s;JStr "null"]
let mark = function None -> JNull | Some Positive -> JStr "pass" | Some Negative -> JStr "fail"
let weight = function None -> JNull | Some i -> JInt i
let content = function
  | First -> ("Scratch", "2026-11-18T09:01:00.000Z", [65], 0)
  | Second -> ("Scuff", "2026-11-18T09:02:00.000Z", [66], 1)
  | Revision -> ("Revised scratch", "2026-11-18T09:03:00.000Z", [67], 0)
  | AtDecision -> ("", "2026-11-18T09:04:00.000Z", [], 0)
let row_shape = record_of [
  ("prior",integer.shape); ("createdBy",text.shape); ("createdAt",text.shape);
  ("text",text.shape); ("photos",array_of (array_of integer.shape));
  ("verdict",nullable text.shape); ("delta",nullable integer.shape);
  ("witnessed",boolean.shape); ("readOnly",boolean.shape); ("saved",boolean.shape)] []
let row (r:result) (e:evidence) =
  let (note,time,photo,index) = content e in
  JObj [
    ("prior",JInt (if r.saved_ids then index else -1));
    ("createdBy",JStr "worker-a"); ("createdAt",JStr time); ("text",JStr note);
    ("photos",JArr (if photo = [] then [] else [arr JInt photo]));
    ("verdict",mark r.mark); ("delta",weight r.delta); ("witnessed",JBool false);
    ("readOnly",JBool (not r.private_draft)); ("saved",JBool r.private_draft)]
let output (r:result) =
  JObj [
    ("evidence",arr (row r) r.items);
    ("label",JStr r.caption);
    ("placements",JInt (if r.linked then 2 else 1));
    ("copiesAgree",JBool r.copies_agree); ("independentUnchanged",JBool r.unchanged);
    ("deliveries",JInt r.count); ("uploadDeltas",arr JInt r.upload_deltas); ("currentTimes",JBool r.current_times);
    ("matchesEditor",JBool r.matches_editor)]

let decide (c:decision) (x:history) = match x.last with Submit _ choice -> choice = c | _ -> false
let saved (x:history) = drafts_before x.last <> []
let promotes (x:history) = decide Complete x && saved x
let verdict_on_draft (x:history) = submitted x && not (decide Complete x) && saved x
let fresh_decision (x:history) = submitted x && not (saved x)
let spec : specification history result = {
  title="writeContribution";
  extent="Save, edit and offered decisions on a first visit, a retained zero and linked repair and review findings";
  input={shape=record_of [("role",integer.shape);("neutral",boolean.shape);("member",boolean.shape);
      ("stages",stages.shape);("history",array_of event.shape);
      ("drafts",integer.shape);("revise",boolean.shape);("command",text.shape)] []; encode=input};
  output={shape=record_of [("evidence",array_of row_shape); ("label",text.shape);
      ("placements",integer.shape); ("copiesAgree",boolean.shape); ("independentUnchanged",boolean.shape);
      ("deliveries",integer.shape);("uploadDeltas",array_of integer.shape);("currentTimes",boolean.shape); ("matchesEditor",boolean.shape)] []; encode=output};
  valid=valid; answer=answer; unique=unique; fixtures=examples;
  controls=[
    ("new completion has weight one", (outcome (step fresh (Submit Single Complete))).delta = Some 1);
    ("zero is distinct from absence", (outcome (step neutral (Submit Single Complete))).delta = Some 0 &&
      (outcome (step neutral Save)).delta = None);
    ("linked failure replaces both saved identities", valid (step review (Submit Pair Fail))
      {items=[First;Second];saved_ids=false;mark=Some Negative;delta=Some (-1);
       private_draft=false;linked=true;copies_agree=true; matches_editor=true; unchanged=true;
       current_times=true;caption="Pending Sync";count=2;upload_deltas=[(-1);(-1)]});
    ("private drafts carry no zero", not (valid (step fresh Save)
      {(outcome (step fresh Save)) with delta=Some 0}));
    ("an edit cannot leave the original behind", not (valid (step repair Edit)
      {(outcome (step repair Edit)) with items=[First;Revision]}));
    ("Complete cannot drop either draft", not (valid (step repair (Submit Pair Complete))
      {(outcome (step repair (Submit Pair Complete))) with items=[First]}));
    ("missing quantity copy rejected",not (valid (step repair Save) {(outcome (step repair Save)) with copies_agree=false}));
    ("changed outgoing evidence rejected",not (valid (step repair (Submit Single Complete))
      {(outcome (step repair (Submit Single Complete))) with matches_editor=false}));
    ("waiting worker cannot submit", not (offered {stage=repair;joined=false;last=Submit Single Complete}));
    ("inherited review has no complete action", not (offered (step review (Submit Single Complete))))
  ]
}

let access_spec : specification access offer = {
  title="availableWrites"; extent="Editor saving and decision authority before the worker acts";
  input={shape=record_of [("opening",boolean.shape);("role",integer.shape);("member",boolean.shape);
    ("stages",stages.shape);("history",array_of event.shape)] [];
    encode=(fun a -> JObj [("opening",JBool (a <> NoOpening));
        ("stages",stages.encode default_policy);("history",arr event.encode (if a = NoOpening then [] else preceding repair));
        ("role",JInt (if a = WrongStage || a = NoOpening then 0 else 1));
        ("member",JBool (a = Joined || a = WrongStage))])};
  output={shape=record_of [("save",boolean.shape);("complete",boolean.shape);("pass",boolean.shape);("fail",boolean.shape)] [];
          encode=(fun o -> JObj [("save",JBool o.save);("complete",JBool o.complete);
                                 ("pass",JBool o.pass);("fail",JBool o.fail)])};
  fixtures=[("no-witness",NoOpening); ("earlier-role",WrongStage); ("awaiting-membership",Waiting); ("member",Joined)];
  controls=[
    ("joining only changes decision authority",(controls Waiting).save &&
      not (controls Waiting).complete && (controls Joined).complete);
    ("no opening or wrong stage withholds save",
      controls NoOpening = {save=false;complete=false;pass=false;fail=false} &&
      controls WrongStage = {save=false;complete=false;pass=false;fail=false})];
  valid=permissions; answer=controls; unique=controls_unique
}
module T = FStar.Tactics
let authority_laws : list (clause access offer) = [
  {requirement=Ears.r_7_3_1;enabled=(fun a -> a = NoOpening);
   holds=(fun _ o -> not o.complete && not o.pass && not o.fail);
   violate=(fun _ o -> {o with complete=true})};
  {requirement=Ears.r_7_3_2;enabled=(fun a -> a = WrongStage);
   holds=(fun _ o -> not o.complete && not o.pass && not o.fail);
   violate=(fun _ o -> {o with pass=true})};
  {requirement=Ears.r_7_3_3;enabled=(fun a -> a = Waiting);
   holds=(fun _ o -> not o.complete && not o.pass && not o.fail);
   violate=(fun _ o -> {o with complete=true})};
  {requirement=Ears.r_4_2_2;enabled=(fun a -> a <> Waiting);
   holds=(fun a o -> if a = Joined then permissions a o else not o.save);
   violate=(fun _ o -> {o with save=not o.save})};
  {requirement=Ears.r_4_2_3;enabled=(fun a -> a = Waiting);
   holds=(fun _ o -> o.save);violate=(fun _ o -> {o with save=false})}
]
let all_authority (x:access) (r:offer) : Lemma
  (requires (clauses_hold authority_laws x r)) (ensures (permissions x r)) =
  expand_tests authority_laws x r;
  assert (each_test authority_laws x r ==> permissions x r) by
    (T.norm [iota;zeta;delta_only [`%authority_laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent_authority (x:access) : Lemma (ensures (clauses_hold authority_laws x (controls x))) =
  expand_tests authority_laws x (controls x);
  assert (each_test authority_laws x (controls x)) by
    (T.norm [iota;zeta;delta_only [`%authority_laws;`%each_test;`%enabled_test]]; T.smt ())

let wrong_weight (_:history) (o:result) = {o with delta=None}
let attachments (x:history) (o:result) = o.linked = established x.stage && o.copies_agree
let mark_result (m:verdict) (d:int) (x:history) (o:result) =
  o.mark = Some m && o.delta = Some d && o.upload_deltas = credits x.last d &&
  o.matches_editor && o.current_times
let wrong_mark (_:history) (o:result) = {o with mark=None}
let laws : list (clause history result) = [
  {requirement=Ears.r_6_4_1;enabled=(fun (x:history) -> submitted x && saved x);
   holds=(fun (x:history) o -> o.count = sent x.last && (not (decide Complete x) ||
      (o.items = drafts_before x.last && attachments x o)));
   violate=(fun _ o -> {o with count=0})};
  {requirement=Ears.r_6_4_2;enabled=fresh_decision;
   holds=(fun _ o -> o.items = [AtDecision] && not o.saved_ids && o.count = 1 && o.matches_editor);
   violate=(fun _ o -> {o with items=[]})};
  {requirement=Ears.r_6_4_3;enabled=decide Complete;holds=(fun _ o -> o.mark = None);
   violate=(fun _ o -> {o with mark=Some Positive})};
  {requirement=Ears.r_6_4_4;enabled=(fun (x:history) -> decide Complete x && not (established x.stage));
   holds=(fun _ o -> o.delta = Some 1);violate=wrong_weight};
  {requirement=Ears.r_6_4_5;enabled=(fun (x:history) -> decide Complete x && established x.stage);
   holds=(fun (x:history) o -> o.delta = Some 0 && (saved x || o.upload_deltas = [0]));violate=wrong_weight};
  {requirement=Ears.r_6_4_6;enabled=promotes;holds=(fun _ o -> o.saved_ids);
   violate=(fun _ o -> {o with saved_ids=false})};
  {requirement=Ears.r_6_4_7;enabled=decide Pass;holds=mark_result Positive 1;violate=wrong_mark};
  {requirement=Ears.r_6_4_8;enabled=decide Fail;holds=mark_result Negative (-1);violate=wrong_mark};
  {requirement=Ears.r_6_4_9;enabled=verdict_on_draft;
   holds=(fun (x:history) o -> not o.saved_ids && attachments x o);
   violate=(fun _ o -> {o with saved_ids=true})};
  {requirement=Ears.r_6_4_10;enabled=verdict_on_draft;
   holds=(fun (x:history) o -> o.items = drafts_before x.last);violate=(fun _ o -> {o with items=[AtDecision]})};
  {requirement=Ears.r_6_4_11;enabled=fresh_decision;holds=attachments;
   violate=(fun _ o -> {o with copies_agree=false})};
  {requirement=Ears.r_6_4_12;enabled=(fun (x:history) -> submitted x);holds=(fun _ o -> o.unchanged);
   violate=(fun _ o -> {o with unchanged=false})};
  {requirement=Ears.r_7_3_5;enabled=(fun (x:history) -> not (submitted x));
   holds=(fun (x:history) o -> o.private_draft && o.caption = "Saved" && o.mark = None && o.delta = None &&
     not o.saved_ids && attachments x o && o.unchanged && o.matches_editor && o.current_times &&
     o.count = 0 && o.upload_deltas = [] && (x.last = Edit || o.items = [First]));
   violate=(fun _ o -> {o with caption="Pending Sync"})};
  {requirement=Ears.r_7_3_7;enabled=(fun (x:history) -> x.last = Edit);
   holds=(fun _ o -> o.items = [Revision]);violate=(fun _ o -> {o with items=[First]})};
  {requirement=Ears.r_7_3_8;enabled=promotes;holds=(fun _ o -> o.matches_editor);
   violate=(fun _ o -> {o with matches_editor=false})};
  {requirement=Ears.r_7_3_9;enabled=(fun (x:history) -> promotes x && not (established x.stage));
   holds=(fun (x:history) o -> o.upload_deltas = credits x.last 1);
   violate=(fun _ o -> {o with upload_deltas=[]})};
  {requirement=Ears.r_7_3_10;enabled=(fun (x:history) -> promotes x && established x.stage);
   holds=(fun (x:history) o -> o.upload_deltas = credits x.last 0);
   violate=(fun _ o -> {o with upload_deltas=[]})};
  {requirement=Ears.r_7_3_11;enabled=(fun (x:history) -> submitted x);holds=(fun _ o -> o.caption = "Pending Sync");
   violate=(fun _ o -> {o with caption="Saved"})};
  {requirement=Ears.r_7_3_12;enabled=(fun (x:history) -> submitted x);holds=(fun _ o -> not o.private_draft);
   violate=(fun _ o -> {o with private_draft=true})};
  {requirement=Ears.r_7_3_15;enabled=decide Complete;holds=(fun _ o -> o.current_times);
   violate=(fun _ o -> {o with current_times=false})}
]
let all_writes (x:history) (o:result) : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent_writes (x:history) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let operations = [
  distinguish spec laws all_writes consistent_writes;
  distinguish access_spec authority_laws all_authority consistent_authority;
  Durability.storage; Durability.times; Precision.projection
]
