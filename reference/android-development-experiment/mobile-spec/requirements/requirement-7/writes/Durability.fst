module Durability
open Conformance

(* An unavailable photo store or rejected commit is a storage input.
   A failed edit or Complete preserves the previous committed draft.
   Only a write of new bytes can encounter the image port failure. *)
type failure = | NoneExpected | Rollback | ImageUnavailable
type trace = { photo:bool; complete:bool; revise:bool; fault:failure }
type history = h:trace{(h.complete ==> not h.revise /\ h.fault <> ImageUnavailable) /\
                        (h.fault = ImageUnavailable ==> h.photo)}
type visible = { caption:string; drafts:int; pending:int; photos:int; uploads:int; images:int;
                 departures:int; note:string; created_at:string; intact:bool }
type observed = { isolated:bool; failed:bool; immediate:visible; reopened:visible }
let submitted (h:history) = h.complete && h.fault = NoneExpected
let saved (h:history) = h.revise || (if h.complete then h.fault = Rollback else h.fault = NoneExpected)
let revised_ok (h:history) = h.revise && h.fault = NoneExpected
let expected_note (h:history) =
  if revised_ok h then "Revised"
  else if submitted h || saved h then "Corner abrasion 52"
  else ""
let expected_time (h:history) =
  if revised_ok h then "2026-11-18T08:06:00.000Z"
  else if submitted h || saved h then "2026-11-18T08:05:00.000Z"
  else ""
let count (b:bool) = if b then 1 else 0
let visible_law (h:history) (o:visible) =
  o.caption = (if submitted h then "Pending Sync" else if saved h then "Saved" else "") &&
  o.drafts = count (saved h) && o.pending = count (submitted h) &&
  o.photos = count (h.photo && (submitted h || saved h)) &&
  o.uploads = o.pending && o.images = count (submitted h && h.photo) &&
  o.departures = 0 &&
  o.note = expected_note h && o.created_at = expected_time h && o.intact
let preserved (h:history) (o:observed) =
  o.failed = (h.fault <> NoneExpected) && o.isolated &&
  visible_law h o.immediate && o.immediate = o.reopened
let snapshot (h:history) : o:observed{preserved h o} =
  let pending = count (submitted h) in
  let v = {caption=(if submitted h then "Pending Sync" else if saved h then "Saved" else "");
           drafts=count (saved h);pending;photos=count (h.photo && (submitted h || saved h));
           uploads=pending;images=count (submitted h && h.photo);departures=0;
           note=expected_note h;created_at=expected_time h;intact=true} in
  {isolated=true;failed=h.fault <> NoneExpected;immediate=v;reopened=v}
let only (h:history) (x y:observed) :
  Lemma (requires (preserved h x /\ preserved h y)) (ensures (x == y)) = ()
let view : codec visible = {
  shape=record_of [("label",text.shape);("drafts",integer.shape);("pending",integer.shape);("photos",integer.shape);
    ("uploads",integer.shape);("images",integer.shape);("departures",integer.shape);
    ("note",text.shape);("createdAt",text.shape);("intact",boolean.shape)] [];
  encode=(fun o -> JObj [("label",JStr o.caption);("drafts",JInt o.drafts);("pending",JInt o.pending);("photos",JInt o.photos);
    ("uploads",JInt o.uploads);("images",JInt o.images);("departures",JInt o.departures);
    ("note",JStr o.note);("createdAt",JStr o.created_at);("intact",JBool o.intact)])
}
let plain : history = {photo=false;complete=false;revise=false;fault=NoneExpected}
let image : history = {plain with photo=true}
let submit : history = {image with complete=true}
let interrupted : history = {image with revise=true;fault=Rollback}
let revised_text : history = {plain with revise=true}
let revised_photo : history = {image with revise=true}
let failed (h:history) = h.fault <> NoneExpected
let atomic : specification history observed = {
  title="localCommit";
  extent="Two SQLite readers during Save, Edit or Complete, failed media storage, failed batch commit, repeated decisions and a fresh offline process";
  input={shape=record_of [("photo",boolean.shape);("complete",boolean.shape);
    ("revise",boolean.shape);("rejectBatch",boolean.shape);("rejectImage",boolean.shape)] [];
    encode=(fun (h:history) -> JObj [("photo",JBool h.photo);("complete",JBool h.complete);("revise",JBool h.revise);
      ("rejectBatch",JBool (h.fault = Rollback));("rejectImage",JBool (h.fault = ImageUnavailable))])};
  output={shape=record_of [("isolated",boolean.shape);("failed",boolean.shape);
    ("immediate",view.shape);("reopened",view.shape)] [];
    encode=(fun o -> JObj [("isolated",JBool o.isolated);("failed",JBool o.failed);
      ("immediate",view.encode o.immediate);("reopened",view.encode o.reopened)])};
  valid=preserved;answer=snapshot;unique=only;
  fixtures=[("rollback-complete",{submit with fault=Rollback});("rollback-complete-text",{submit with photo=false;fault=Rollback});
    ("text",plain);("photo",image);("revise-text",revised_text);("revise-photo",revised_photo);
    ("complete",submit);("edit-photo-refused",{interrupted with fault=ImageUnavailable});
    ("recover",interrupted);("rollback-save",{image with fault=Rollback});
    ("photo-refused",{image with fault=ImageUnavailable});("recover-text",{interrupted with photo=false})];
  controls=[
    ("failed edit retains private media and original timestamp",
      (snapshot interrupted).reopened.photos = 1 &&
      (snapshot interrupted).reopened.drafts = 1 && (snapshot interrupted).reopened.uploads = 0 &&
      (snapshot interrupted).reopened.note = "Corner abrasion 52" &&
      (snapshot interrupted).reopened.created_at = "2026-11-18T08:05:00.000Z");
    ("successful revision commits revised note and 08:06 timestamp",
      (snapshot revised_text).immediate.note = "Revised" &&
      (snapshot revised_text).immediate.created_at = "2026-11-18T08:06:00.000Z" &&
      (snapshot revised_photo).reopened.note = "Revised" &&
      (snapshot revised_photo).reopened.photos = 1);
    ("retaining only the screen is insufficient",not (preserved submit
      {(snapshot submit) with reopened=(snapshot plain).immediate}));
    ("old state required before commit",not (preserved image {(snapshot image) with isolated=false}))];
}

(* A wall clock can lag a witnessed opening. A client can safely decline
   the decision or date newly submitted work within the visit. No earlier
   evidence may escape, and a pending contribution must be deliverable. *)
type attempt = {offset:int; inherited:bool}
type delivery = { editable:bool; pending:bool; original:bool; after:bool; sent:nat; values:nat }
let kept : delivery = {editable=true;pending=false;original=true;after=false;sent=0;values=1}
let timely (x:attempt) : delivery =
  {editable=false;pending=true;original=x.offset > 0;after=true;sent=1;values=1}
let response (x:attempt) (o:delivery) =
  o.values = 1 &&
  (if o.editable then x.offset <= 0 && o.original && not o.pending && o.sent = 0 && not o.after
   else o.pending && o.sent = 1 && o.after)
let excludes_earlier (x:attempt) (o:delivery) = x.offset > 0 || o.sent = 0 || not o.original
let retains_current (x:attempt) (o:delivery) = x.offset <= 0 || o.original
let belongs (x:attempt) (o:delivery) = response x o && excludes_earlier x o && retains_current x o
let permitted (x:attempt) (o:delivery) :
  Lemma (belongs x o == (o = timely x || (x.offset <= 0 && o = kept))) = ()
let edge (n:int) (prior:bool) = {offset=n;inherited=prior}
let examples = [("before",edge (-1) false);("equal",edge 0 false);("after",edge 1 false);
    ("inherited-before",edge (-1) true);("inherited-equal",edge 0 true);("inherited-after",edge 1 true)]
let time_spec : operation attempt delivery = {
  name="visitTime";coverage="Draft clock one millisecond before, at or after the opening. A stale draft may remain editable or become new current evidence";
  domain={shape=record_of [("offset",integer.shape);("inherited",boolean.shape);
      ("stages",Visits.stages.shape);("history",array_of Visits.event.shape)] [];
    encode=(fun x -> JObj [("offset",JInt x.offset);("stages",Visits.stages.encode Visits.default_policy);
      ("history",arr Visits.event.encode (if x.inherited then Visits.preceding Visits.repair else []));("inherited",JBool x.inherited)])};
  codomain={shape=record_of [("editable",boolean.shape);("pending",boolean.shape);("original",boolean.shape);
    ("after",boolean.shape);("sent",integer.shape);("values",integer.shape)] [];
    encode=(fun o -> JObj [("editable",JBool o.editable);("pending",JBool o.pending);
      ("original",JBool o.original);("after",JBool o.after);("sent",JInt o.sent);("values",JInt o.values)])};
  clauses=[(Ears.r_7_3_15,response);(Ears.r_7_6_7,excludes_earlier);(Ears.r_7_3_8,retains_current)];
  cases=FStar.List.Tot.map (fun (key,x) -> {label=key;stimulus=x;first=timely x;
    also=(if x.offset <= 0 then [kept] else []);
    alternatives=[{(timely x) with original=x.offset <= 0};{(timely x) with after=false};{(timely x) with sent=0}]}) examples;
  checks=[("equal is not later",not (belongs (edge 0 true) {(timely (edge 0 true)) with after=false}));
    ("a pending item cannot disappear",not (belongs (edge (-1) false) {(timely (edge (-1) false)) with sent=0}))];
}
let times = Projected (describe_active time_spec unmeasured "finite" (Some (fun x ->
  Ears.r_7_3_15::(if x.offset <= 0 then [Ears.r_7_6_7] else if x.offset > 0 then [Ears.r_7_3_8] else [])))) []

module T = FStar.Tactics
(* Immediate, concurrent and reopened views are independently observed.
   Separate ownership of draft, pending and failure fields lets a single
   missing observation falsify exactly one obligation. *)
let fresh_view (h:history) (r:observed) =
  let v = r.immediate in
  not r.failed && v.intact && v.departures = 0 &&
  v.caption = (if submitted h then "Pending Sync" else "Saved") &&
  v.drafts = count (saved h) && v.photos = count h.photo &&
  v.note = expected_note h && v.created_at = expected_time h &&
  (submitted h || v.pending = 0) && (saved h || v.uploads = 1) &&
  v.images = count (submitted h && h.photo)
let rollback (h:history) (r:observed) =
  let v = r.immediate in
  r.failed && v.intact && v.caption = (if saved h then "Saved" else "") &&
  v.drafts = count (saved h) && v.photos = count (saved h && h.photo) &&
  v.note = expected_note h && v.created_at = expected_time h &&
  (h.fault = ImageUnavailable || v.images = 0)
let recovery (h:history) (r:observed) =
  let w = r.reopened in
  w.intact && w.departures = 0 && w.photos = count (saved h && h.photo) &&
  w.pending = 0 && w.uploads = 0 && w.images = 0 &&
  w.note = expected_note h && w.created_at = expected_time h &&
  w.caption = (if saved h then "Saved" else "") && (saved h || w.drafts = 0)
let saved_restore (h:history) (r:observed) =
  let w = r.reopened in w.drafts = 1 && (failed h || visible_law h w)
let pending_restore (h:history) (r:observed) =
  let w = r.reopened in w.pending = 1 && w.drafts = 0 && w.photos = count h.photo &&
  w.uploads = 1 && w.images = count h.photo && w.departures = 0 &&
  w.note = expected_note h && w.created_at = expected_time h && w.intact
let storage_laws : list (clause history observed) = [
  {requirement=Ears.r_6_4_14;enabled=submitted;holds=(fun _ o -> o.reopened.caption = "Pending Sync");
   violate=(fun _ r -> {r with reopened={r.reopened with caption="Saved"}})};
  {requirement=Ears.r_7_3_6;enabled=saved;holds=saved_restore;
   violate=(fun _ r -> {r with reopened={r.reopened with drafts=0}})};
  {requirement=Ears.r_7_3_13;enabled=submitted;holds=pending_restore;
   violate=(fun _ r -> {r with reopened={r.reopened with pending=0}})};
  {requirement=Ears.r_7_3_14;enabled=saved;holds=(fun _ r -> r.immediate.uploads = 0);
   violate=(fun _ r -> {r with immediate={r.immediate with uploads=1}})};
  {requirement=Ears.r_7_4_1;enabled=(fun (_:history) -> true);holds=(fun _ r -> r.isolated);
   violate=(fun _ r -> {r with isolated=false})};
  {requirement=Ears.r_7_4_2;enabled=(fun h -> not (failed h));holds=fresh_view;
   violate=(fun _ r -> {r with immediate={r.immediate with intact=false}})};
  {requirement=Ears.r_7_4_3;enabled=failed;
   holds=(fun h r -> r.immediate.pending = 0 && r.immediate.departures = 0 && (saved h || r.immediate.uploads = 0));
   violate=(fun _ r -> {r with immediate={r.immediate with departures=1}})};
  {requirement=Ears.r_7_4_4;enabled=failed;holds=(fun h r -> rollback h r && recovery h r);
   violate=(fun _ r -> {r with reopened={r.reopened with intact=false}})};
  {requirement=Ears.r_7_4_5;enabled=submitted;holds=(fun _ r -> r.immediate.pending = 1);
   violate=(fun _ r -> {r with immediate={r.immediate with pending=0}})};
  {requirement=Ears.r_7_4_6;enabled=(fun (h:history) -> h.fault = ImageUnavailable);
   holds=(fun _ r -> r.immediate.images = 0);
   violate=(fun _ r -> {r with immediate={r.immediate with images=1}})}
]
let complete_storage (x:history) (r:observed) : Lemma
  (requires (clauses_hold storage_laws x r)) (ensures (preserved x r)) =
  expand_tests storage_laws x r;
  assert (each_test storage_laws x r ==> preserved x r) by
    (T.norm [iota;zeta;delta_only [`%storage_laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent_storage (x:history) : Lemma (ensures (clauses_hold storage_laws x (snapshot x))) =
  expand_tests storage_laws x (snapshot x);
  assert (each_test storage_laws x (snapshot x)) by
    (T.norm [iota;zeta;delta_only [`%storage_laws;`%each_test;`%enabled_test]]; T.smt ())
let storage = distinguish atomic storage_laws complete_storage consistent_storage
