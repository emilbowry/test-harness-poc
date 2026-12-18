module Suite
open FStar.List.Tot
open Conformance
open Feedback
open Client
module L = FStar.List.Tot

(* Concrete field values, complete picker results and raw response bodies
   cross the boundary. A second queued tap or racing import is probed at the
   first suspension. *)
let encode_import (p:image) =
  let pad = match p with JpegData _ n -> n | _ -> 0 in
  JObj [("octets",arr (fun (n:nat) -> JInt n) (octets p));("padding",JInt pad);("loadError",JBool (p = LoadError))]
let import_shape = record_of [("octets",array_of integer.shape);("padding",integer.shape);("loadError",boolean.shape)] []
let response_text (p:response) = match p with
  | Ref r -> r | Numeric -> "{\"reference\":20}"
  | Malformed -> "{" | Missing -> "{}"
let encode_action (a:action) =
  let action,value,index,photos = match a with
  | Appear -> "appear","",0,[]
  | Choose k -> "kind",kind_name k,0,[]
  | Edit f e ->
    let key = match f with Name -> "name" | Title -> "title" | Description -> "details"
      | Steps -> "steps" | Expected -> "expected" | Actual -> "actual" in
    key,original e,0,[]
  | Import batch -> "pick","",0,batch
  | Remove n -> "remove","",n,[]
  | Send r -> (match r.payload with Ref _ -> "submitReference" | _ -> "submitRaw"),response_text r.payload,r.status,[]
  | Another -> "another","",0,[] in
  JObj [("action",JStr action);("text",JStr value);("index",JInt index);("photos",arr encode_import photos)]
let trace : codec history = {
  shape=record_of [("events",array_of (record_of [("action",text.shape);("text",text.shape);
          ("index",integer.shape);("photos",array_of import_shape)] []));
          ("subject",text.shape);("email",text.shape);("release",text.shape);("build",text.shape);("os",text.shape)] [];
  encode=(fun xs -> JObj [("events",arr encode_action xs);("subject",JStr "active");("email",JStr email);
                      ("release",JStr "2.0");("build",JStr "17");("os",JStr "SampleOS")])}
let strings = array_of text.shape
let texts = arr JStr
let shown = array_of (record_of [("leading",array_of integer.shape);("length",integer.shape)] [])
let show_photos (ps:list photo) =
  arr (fun p -> JObj [("leading",arr (fun (n:nat) -> JInt n) p.leading);("length",JInt p.length)]) ps
let journeys (xs:list (string * history)) =
  [("every action is offered by its preceding state",L.for_all (fun (_,h) -> legal h) xs)]
let always (#a:Type0) (_:a) = true
let current (h:history) = (after h).form
let last (h:history) = match L.rev h with a::_ -> Some a | _ -> None
let before (h:history) = match L.rev h with _::t -> after (L.rev t) | _ -> start
let fill = [Appear;Edit Title (Repeat Letter 2 true);Edit Description Paragraph;
            Edit Steps (Repeat Letter 3 false);Edit Expected (Repeat Letter 4 false);Edit Actual (Repeat Letter 5 false)]
let red = JpegData 1 0
let blue = JpegData 2 0
let green = JpegData 3 0
let full = [red;blue;red;green;blue]
let attached = fill @ [Import [blue;red;blue]]
let success = Send {status=200;payload=Ref "R47"}
let failure = Send {status=503;payload=Ref "not-accepted"}
let revised = attached @ [failure;Edit Title (Repeat Letter 7 false)]
let sent = attached @ [Choose Feature;success]
let require_all (#b:Type0) (title:string) (extent:string) (output:codec b)
  (fixtures:list (string * history)) (controls:list (string * bool))
  (valid:history -> b -> Tot bool) (answer:(x:history -> Tot (v:b{valid x v})))
  (unique:(x:history -> y:b -> z:b -> Lemma (requires (valid x y /\ valid x z)) (ensures y == z)))
  : specification history b =
  {title;extent;output;fixtures;controls=journeys fixtures @ controls;valid;answer;unique;input=trace}

(* The typed state machine is evaluated once per history. Each independent
   property below constrains a distinct observed field or input partition,
   using platform-neutral semantic outcomes mapped in each host adapter. *)
type form_view = { kind:string; values:list string; photos:list photo; choices:list string;
                   common:list string; extra:list string; multiline:list string; notice_topics:list string }
let bug (x:history) = (current x).kind = Bug
let visible (x:history) = if bug x then ["steps";"expected";"actual"] else []
let multiline_fields (x:history) = if bug x then ["details";"steps";"expected";"actual"] else ["details"]
let expected_topics = ["resizing";"destination";"connection"]
let retained (x:history) (o:form_view) =
  o.kind = kind_name (current x).kind && o.values = contents (current x) && o.photos = projected (after x)
let form_valid (x:history) (o:form_view) =
  retained x o && o.choices = ["bug";"feature";"general"] && o.common = ["name";"title";"details"] &&
  o.extra = visible x && o.multiline = multiline_fields x && o.notice_topics = expected_topics
let form_view_of (x:history) : o:form_view{form_valid x o} =
  {kind=kind_name (current x).kind;values=contents (current x);photos=projected (after x);
   choices=["bug";"feature";"general"];common=["name";"title";"details"];extra=visible x;
   multiline=multiline_fields x;notice_topics=expected_topics}
let form_cases = [
  ("new",[]);("appear",[Appear]);("refill",[Appear;Edit Name empty;Appear]);
  ("spaces",[Appear;Edit Name (Repeat Whitespace 1 false);Appear]);("existing",fill @ [Edit Name (Repeat Letter 3 true);Appear]);
  ("multiline",fill @ [Edit Steps Paragraph;Edit Expected Paragraph;Edit Actual Paragraph]);
  ("general",attached @ [Choose General]);("feature",attached @ [Choose Feature]);
  ("back-to-bug",attached @ [Choose General;Choose Bug])]
let form_spec = require_all "feedbackForm" "Appearance, offered inputs, multiline controls, disclosures and retained values through changes of type."
  {shape=record_of [("kind",text.shape);("values",strings);("photos",shown);("choices",strings);
                    ("common",strings);("extra",strings);("multiline",strings);("noticeTopics",strings)] [];
   encode=(fun (o:form_view) -> JObj [("kind",JStr o.kind);("values",texts o.values);("photos",show_photos o.photos);
                ("choices",texts o.choices);("common",texts o.common);("extra",texts o.extra);
                ("multiline",texts o.multiline);("noticeTopics",texts o.notice_topics)])}
  form_cases [] form_valid form_view_of (fun _ _ _ -> ())
let form_trigger (x:history) : n:nat{n = 1 \/ n = 2 \/ n = 3 \/ n = 8 \/ n = 11} = match last x with
  | None -> 1 | Some Appear -> if units (before x).form.name = 0 then 2 else 3
  | Some (Choose _) -> 8 | _ -> 11
let omit_fields (_:history) (o:form_view) = {o with values=[]}
let form_laws : list (clause history form_view) = [
  {requirement=Ears.r_8_2_1;enabled=(fun x -> form_trigger x = 1);holds=retained;violate=omit_fields};
  {requirement=Ears.r_8_2_2;enabled=(fun x -> form_trigger x = 2);holds=retained;violate=omit_fields};
  {requirement=Ears.r_8_2_3;enabled=(fun x -> form_trigger x = 3);holds=retained;violate=omit_fields};
  {requirement=Ears.r_8_2_8;enabled=(fun x -> form_trigger x = 8);holds=retained;violate=omit_fields};
  {requirement=Ears.r_8_2_11;enabled=always;
   holds=(fun x o -> o.multiline = multiline_fields x && (form_trigger x <> 11 || retained x o));
   violate=(fun _ o -> {o with multiline=[]})};
  {requirement=Ears.r_8_2_4;enabled=always;holds=(fun _ o -> o.choices = ["bug";"feature";"general"]);violate=(fun _ o -> {o with choices=[]})};
  {requirement=Ears.r_8_2_5;enabled=always;holds=(fun _ o -> o.common = ["name";"title";"details"]);violate=(fun _ o -> {o with common=[]})};
  {requirement=Ears.r_8_2_6;enabled=bug;holds=(fun _ o -> o.extra = ["steps";"expected";"actual"]);violate=(fun _ o -> {o with extra=[]})};
  {requirement=Ears.r_8_2_7;enabled=(fun x -> not (bug x));holds=(fun _ o -> o.extra = []);violate=(fun _ o -> {o with extra=["steps"]})};
  {requirement=Ears.r_8_2_10;enabled=always;holds=(fun _ o -> o.notice_topics = expected_topics);violate=(fun _ o -> {o with notice_topics=[]})}]

let gate_cases = [
  ("fresh",[Appear]);("whitespace-name",fill @ [Edit Name (Repeat Whitespace 1 false)]);
  ("empty-title",fill @ [Edit Title empty]);("empty-description",fill @ [Edit Description empty]);
  ("empty-steps",fill @ [Edit Steps empty]);("empty-expected",fill @ [Edit Expected empty]);
  ("blank-actual",fill @ [Edit Actual (Repeat Whitespace 1 false)]);
  ("bug",fill);("feature",[Appear;Choose Feature;Edit Title Paragraph;Edit Description Paragraph]);
  ("general",attached @ [Edit Actual empty;Choose General]);("reveal-blank",fill @ [Edit Actual empty;Choose General;Choose Bug])]
let gate_valid (x:history) (disabled:bool) = disabled = (missing_common (current x) || missing_bug (current x))
let gate_spec = require_all "feedbackReady" "Read the idle Send gate after real field edits." boolean gate_cases
  [("returning to Bug exposes missing content",not (ready (current (fill @ [Edit Actual empty;Choose Feature;Choose Bug]))))]
  gate_valid (fun x -> not (ready (current x))) (fun _ _ _ -> ())
let flip (_:history) (v:bool) = not v
let gate_laws : list (clause history bool) = [
  {requirement=Ears.r_8_3_1;enabled=(fun x -> missing_common (current x));holds=(fun _ o -> o);violate=flip};
  {requirement=Ears.r_8_3_2;enabled=(fun x -> not (missing_common (current x)) && missing_bug (current x));holds=(fun _ o -> o);violate=flip};
  {requirement=Ears.r_8_3_3;enabled=(fun x -> ready (current x));holds=(fun _ o -> not o);violate=flip}]

type gate_result = { calls:int; issue:string }
let length_valid (x:history) (o:gate_result) =
  o.calls = L.length (after x).posts && o.issue = issue_code (after x).error
type editable = f:field{f <> Client}
let length_cases_for ((name,f,n):string * editable * nat) =
  let sample (label:string) (e:entry) = (name ^ "/" ^ label,
    fill @ [Edit f e] @ (if f = Steps || f = Actual || f = Expected then [Choose General] else []) @ [success]) in
  [sample "inclusive" (Repeat Letter n false);sample "trailing" (Repeat Letter n true);
   sample "supplementary-inclusive" (Repeat Astral (n/2) false);sample "supplementary-over" (Repeat Astral (n/2+1) false);
   sample "combining-over" (Repeat Combining (n/2+1) false)]
let length_cases =
  ("blank-common",[Appear;Edit Title empty;success]) ::
  ("blank-bug",fill @ [Edit Actual (Repeat Whitespace 1 false);success]) ::
  L.concatMap length_cases_for [("name",Name,200);("title",Title,200);("description",Description,10000);
   ("steps",Steps,10000);("expected",Expected,10000);("actual",Actual,10000)]
let length_spec = require_all "feedbackLength" "Blank-field submit guard and UTF-16 length checks before trim, including hidden fields."
  {shape=record_of [("calls",integer.shape);("issue",text.shape)] [];
   encode=(fun (o:gate_result) -> JObj [("calls",JInt o.calls);("issue",JStr o.issue)])}
  length_cases [("supplementary overflow",units (Repeat Astral 101 false) = 202);
                ("blank submit emits no transport call",(after [Appear;Edit Title empty;success]).posts = [])]
  length_valid (fun x -> {calls=L.length (after x).posts;issue=issue_code (after x).error}) (fun _ _ _ -> ())
let one_extra (_:history) (o:gate_result) = {o with calls=o.calls+1}
let prior_ready (x:history) = ready (before x).form
let short_over (x:history) = exceeds_short (before x).form
let long_over (x:history) = exceeds_long (before x).form
let length_laws : list (clause history gate_result) = [
  {requirement=Ears.r_8_3_5;enabled=(fun x -> not (prior_ready x));holds=length_valid;violate=one_extra};
  {requirement=Ears.r_8_3_6;enabled=(fun x -> prior_ready x && short_over x);holds=length_valid;violate=one_extra};
  {requirement=Ears.r_8_3_7;enabled=(fun x -> prior_ready x && not (short_over x) && long_over x);holds=length_valid;violate=one_extra};
  {requirement=Ears.r_8_5_1;enabled=(fun x -> prior_ready x && not (short_over x || long_over x));holds=length_valid;violate=one_extra}]

(* Probe concurrent actions arriving while an import or transport operation is
   suspended: either a queued Send tap or a competing picker import must leave
   editing disabled, progress visible and extra submissions prevented. *)
type suspension_probe = { trace:history; concurrent_import:bool }
type busy_result = { editing_disabled:bool; progress:bool; extra_calls:int }
let busy_valid (_:suspension_probe) (o:busy_result) = o.editing_disabled && o.progress && o.extra_calls = 0
let busy_fixtures : list (string * suspension_probe) = [
  ("import",{trace=fill @ [Import [red]];concurrent_import=false});
  ("submit",{trace=fill @ [success];concurrent_import=false});
  ("offline",{trace=fill @ [Send {status=0;payload=Missing}];concurrent_import=false});
  ("submit-concurrent-import",{trace=fill @ [success];concurrent_import=true})]
let busy_spec : specification suspension_probe busy_result = {
  title="feedbackSuspension";
  extent="Disabled form, visible progress and queued submit or racing import during actual import or transport suspension.";
  input={shape=record_of [("trace",trace.shape);("concurrentImport",boolean.shape)] [];
         encode=(fun (p:suspension_probe) -> JObj [("trace",trace.encode p.trace);("concurrentImport",JBool p.concurrent_import)])};
  output={shape=record_of [("editingDisabled",boolean.shape);("progress",boolean.shape);("extraCalls",integer.shape)] [];
          encode=(fun (o:busy_result) -> JObj [("editingDisabled",JBool o.editing_disabled);("progress",JBool o.progress);("extraCalls",JInt o.extra_calls)])};
  fixtures=busy_fixtures;
  controls=[("every suspension trace is legal",L.for_all (fun (_,p) -> legal p.trace) busy_fixtures)];
  valid=busy_valid;
  answer=(fun _ -> {editing_disabled=true;progress=true;extra_calls=0});
  unique=(fun _ _ _ -> ())
}
let busy_laws : list (clause suspension_probe busy_result) = [
  {requirement=Ears.r_8_3_4;enabled=always;holds=(fun _ o -> o.editing_disabled);violate=(fun _ o -> {o with editing_disabled=false})};
  {requirement=Ears.r_8_3_8;enabled=always;holds=(fun _ o -> o.progress);violate=(fun _ o -> {o with progress=false})};
  {requirement=Ears.r_8_3_5;enabled=always;holds=(fun _ o -> o.extra_calls = 0);violate=(fun _ o -> {o with extra_calls=1})}]

type picker_result = { photos:list photo; limits:list int; issue:string; selected:int }
let picker_cases = [
  ("cancel",attached @ [Import []]);("cancel-after-failure",attached @ [Import [LoadError];Import []]);
  ("at-byte-limit",[Appear;Import [JpegData 7 599996]]);
  ("batch-order",attached @ [Import [green;red]]);
  ("unreadable",attached @ [Import [green;Unreadable]]);
  ("load-failed",attached @ [Import [green;LoadError]]);
  ("over-budget",attached @ [Import [green;JpegData 7 599997]]);
  ("retry-identical",attached @ [Import [LoadError];Import [blue]]);
  ("same-photo",attached @ [Import [blue];Import [blue]]);
  ("remove-middle",[Appear;Import full;Remove 1])]
let picker_valid (x:history) (o:picker_result) =
  o.photos = projected (after x) && o.limits = (after x).compression &&
  o.issue = issue_code (after x).error && o.selected = 0
let picker_spec = require_all "feedbackPicker" "Atomic import, cancellation, error recovery, byte threshold and removal."
  {shape=record_of [("photos",shown);("limits",array_of integer.shape);("issue",text.shape);("selected",integer.shape)] [];
   encode=(fun (o:picker_result) -> JObj [("photos",show_photos o.photos);("limits",arr JInt o.limits);
     ("issue",JStr o.issue);("selected",JInt o.selected)])}
  picker_cases [("failure after a good image rolls back the batch",
    (after (attached @ [Import [green;Unreadable]])).photos = (after attached).photos)]
  picker_valid (fun x -> {photos=projected (after x);limits=(after x).compression;issue=issue_code (after x).error;selected=0}) (fun _ _ _ -> ())
type transfer = | Cancelled | Appended | FailedRead | FailedLoad | Removed
let transfer_of (x:history) = match last x with
  | Some (Import []) -> Cancelled
  | Some (Import batch) -> (match import_result batch with
      | ReadError -> FailedRead | LoadingError -> FailedLoad | _ -> Appended)
  | _ -> Removed
let batch_saved (x:history) (o:picker_result) = o.photos = projected (after x)
let batch_issue (x:history) (o:picker_result) = o.issue = issue_code (after x).error
let changed_images (_:history) (o:picker_result) = {o with photos={leading=[];length=0}::o.photos}
let changed_issue (_:history) (o:picker_result) = {o with issue="other"}
let picker_laws : list (clause history picker_result) = [
  {requirement=Ears.r_8_4_3;enabled=(fun x -> transfer_of x = Cancelled);holds=(fun x o -> batch_saved x o && batch_issue x o);violate=changed_images};
  {requirement=Ears.r_8_4_4;enabled=always;holds=(fun x o -> o.limits = (after x).compression);violate=(fun _ o -> {o with limits=600001::o.limits})};
  {requirement=Ears.r_8_4_5;enabled=(fun x -> transfer_of x = Appended);holds=batch_saved;violate=changed_images};
  {requirement=Ears.r_8_4_6;enabled=(fun x -> transfer_of x = Appended);holds=batch_issue;violate=changed_issue};
  {requirement=Ears.r_8_4_7;enabled=(fun x -> transfer_of x = FailedRead || transfer_of x = FailedLoad);holds=batch_saved;violate=changed_images};
  {requirement=Ears.r_8_4_8;enabled=(fun x -> transfer_of x = FailedRead);holds=batch_issue;violate=changed_issue};
  {requirement=Ears.r_8_4_9;enabled=(fun x -> transfer_of x = FailedLoad);holds=batch_issue;violate=changed_issue};
  {requirement=Ears.r_8_4_10;enabled=always;holds=(fun _ o -> o.selected = 0);violate=(fun _ o -> {o with selected=1})};
  {requirement=Ears.r_8_4_12;enabled=(fun x -> transfer_of x = Removed);holds=(fun x o -> batch_saved x o && batch_issue x o);violate=changed_images}]

(* Platform-neutral remaining attachment capacity: 0 when full (5 attached).
   Host-specific picker quirks (such as SwiftUI PhotosPicker's max(1, ...))
   are normalized strictly in the platform adapter. *)
type capacity_result = { remaining:int; disabled:bool; shown_count:int; shown_limit:int;
                         remove_numbers:list int; removable_without_preview:bool }
let photo_count (x:history) = L.length (after x).photos
let slots (x:history) = if photo_count x >= 5 then 0 else 5 - photo_count x
let numbers (x:history) = attachment_numbers 1 (after x).photos
let capacity_valid (x:history) (o:capacity_result) =
  o.disabled = (photo_count x >= 5) && o.remaining = slots x &&
  o.shown_count = photo_count x && o.shown_limit = 5 &&
  o.remove_numbers = numbers x && o.removable_without_preview
let capacity_spec = require_all "feedbackCapacity" "Platform-neutral remaining slots, count against limit, 1-based removal numbers and unreadable-preview removal."
  {shape=record_of [("remaining",integer.shape);("disabled",boolean.shape);
                    ("shownCount",integer.shape);("shownLimit",integer.shape);
                    ("removeNumbers",array_of integer.shape);("removableWithoutPreview",boolean.shape)] [];
   encode=(fun (o:capacity_result) -> JObj [("remaining",JInt o.remaining);("disabled",JBool o.disabled);
                            ("shownCount",JInt o.shown_count);("shownLimit",JInt o.shown_limit);
                            ("removeNumbers",arr JInt o.remove_numbers);
                            ("removableWithoutPreview",JBool o.removable_without_preview)])}
  [("empty",[Appear]);("three",attached);("full",[Appear;Import full]);
   ("release",[Appear;Import full;Remove 2]);("refill",[Appear;Import full;Remove 2;Import [blue]])]
  [("full form has zero remaining capacity",slots [Appear;Import full] = 0)]
  capacity_valid (fun x -> {remaining=slots x;disabled=photo_count x >= 5;shown_count=photo_count x;
                            shown_limit=5;remove_numbers=numbers x;removable_without_preview=true}) (fun _ _ _ -> ())
let availability (x:history) (o:capacity_result) = o.disabled = (photo_count x >= 5) && o.remaining = slots x
let toggle (_:history) (o:capacity_result) = {o with disabled=not o.disabled}
let removed (x:history) = match last x with Some (Remove _) -> true | _ -> false
let capacity_laws : list (clause history capacity_result) = [
  {requirement=Ears.r_8_4_1;enabled=(fun x -> photo_count x < 5 && not (removed x));holds=availability;violate=toggle};
  {requirement=Ears.r_8_4_2;enabled=(fun x -> photo_count x >= 5);holds=availability;violate=toggle};
  {requirement=Ears.r_8_4_11;enabled=always;
   holds=(fun x o -> o.removable_without_preview && (not (removed x) || availability x o));
   violate=(fun _ o -> {o with removable_without_preview=false})};
  {requirement=Ears.r_8_4_13;enabled=always;holds=(fun x o -> o.shown_count = photo_count x && o.shown_limit = 5);
   violate=(fun _ o -> {o with shown_count=(-1)})};
  {requirement=Ears.r_8_4_14;enabled=always;holds=(fun x o -> o.remove_numbers = numbers x);
   violate=(fun _ o -> {o with remove_numbers=(-1)::o.remove_numbers})}]

(* Observe each attempted transmission, including the revision after a failed
   attempt. Client identity is checked semantically (release, build, OS and
   1,000-unit bound) rather than matching a single host OS prefix, and JSON
   keys are collected recursively across nested photo objects. *)
type client_identity = { has_release:bool; has_build:bool; has_os:bool; within_client_limit:bool }
let valid_identity : client_identity = {has_release=true;has_build=true;has_os=true;within_client_limit=true}
let identity_shape = record_of [("hasRelease",boolean.shape);("hasBuild",boolean.shape);
                                ("hasOs",boolean.shape);("withinClientLimit",boolean.shape)] []
let encode_identity (c:client_identity) =
  JObj [("hasRelease",JBool c.has_release);("hasBuild",JBool c.has_build);
        ("hasOs",JBool c.has_os);("withinClientLimit",JBool c.within_client_limit)]
type wire_result = {
  routes:list string; methods:list string; authorization:list string;
  fields:list (list string); metadata:list client_identity; keys:list (list string);
  images:list (list photo); names:list (list string); formats:list (list string)
}
let sent_reports (x:history) = (after x).posts
let route (x:history) = L.map (fun _ -> "https://feedback.invalid/feedback") (sent_reports x)
let methods (x:history) = L.map (fun _ -> "POST") (sent_reports x)
let authorization (x:history) = L.map (fun _ -> "Bearer active") (sent_reports x)
let fields (x:history) = L.map (fun p -> kind_name p.submitted.kind::contents p.submitted) (sent_reports x)
let metadata (x:history) = L.map (fun _ -> valid_identity) (sent_reports x)
let keys (x:history) = L.map (fun p ->
  if p.attached = []
  then ["actual";"client";"description";"expected";"kind";"name";"photos";"steps";"title"]
  else ["actual";"client";"description";"expected";"kind";"name";"photos";
        "photos[].base64";"photos[].contentType";"photos[].name";"steps";"title"]) (sent_reports x)
let images (x:history) = L.map (fun p -> L.map projection p.attached) (sent_reports x)
let filenames (x:history) = L.map (fun p -> names 1 p.attached) (sent_reports x)
let formats (x:history) = L.map (fun p -> L.map (fun _ -> "image/jpeg") p.attached) (sent_reports x)
let addressed (x:history) (o:wire_result) =
  o.routes = route x && o.methods = methods x && o.authorization = authorization x
let evidence (x:history) (o:wire_result) =
  o.images = images x && o.names = filenames x && o.formats = formats x
let wire_valid (x:history) (o:wire_result) =
  addressed x o && o.fields = fields x && o.metadata = metadata x && o.keys = keys x && evidence x o
let wire_answer (x:history) : o:wire_result{wire_valid x o} =
  {routes=route x;methods=methods x;authorization=authorization x;fields=fields x;metadata=metadata x;
   keys=keys x;images=images x;names=filenames x;formats=formats x}
let matrix = array_of strings
let wire_cases = [
  ("bug",attached @ [success]);("hidden",attached @ [Remove 1;Import [green];Choose General;success]);
  ("blank-hidden",[Appear;Choose Feature;Edit Title Paragraph;Edit Description Paragraph;success]);
  ("edited-retry",revised @ [success]);("invalid-retry",revised @ [Edit Title (Repeat Letter 201 false);success]);
  ("corrected-retry",revised @ [Edit Title (Repeat Letter 201 false);success;Edit Title Paragraph;success])]
let wire_spec = require_all "feedbackRequests" "All attempted requests, including hidden fields, platform-neutral client identity, recursive privacy keys, ordered images and deliberate retries."
  {shape=record_of [("routes",strings);("methods",strings);("authorization",strings);("fields",matrix);
                    ("metadata",array_of identity_shape);("keys",matrix);("images",array_of shown);("names",matrix);("formats",matrix)] [];
   encode=(fun (o:wire_result) -> JObj [("routes",texts o.routes);("methods",texts o.methods);
       ("authorization",texts o.authorization);("fields",arr texts o.fields);("metadata",arr encode_identity o.metadata);
       ("keys",arr texts o.keys);("images",arr show_photos o.images);("names",arr texts o.names);("formats",arr texts o.formats)])}
  wire_cases [("invalid resubmission emits no second request",
    L.length (sent_reports (revised @ [Edit Title (Repeat Letter 201 false);success])) = 1)]
  wire_valid wire_answer (fun _ _ _ -> ())
let retrying (x:history) = (before x).posts <> []
let extra_request (_:history) (o:wire_result) = {o with routes="another"::o.routes}
let wire_laws : list (clause history wire_result) = [
  {requirement=Ears.r_8_5_1;enabled=(fun x -> not (retrying x));holds=addressed;violate=extra_request};
  {requirement=Ears.r_8_5_2;enabled=always;holds=(fun x o -> o.fields = fields x);violate=(fun _ o -> {o with fields=[]::o.fields})};
  {requirement=Ears.r_8_5_3;enabled=always;holds=(fun x o -> o.metadata = metadata x);violate=(fun _ o -> {o with metadata=[]})};
  {requirement=Ears.r_8_5_4;enabled=always;holds=(fun x o -> o.keys = keys x);violate=(fun _ o -> {o with keys=L.map (fun k -> "photos[].projectId"::k) o.keys})};
  {requirement=Ears.r_8_5_5;enabled=always;holds=evidence;violate=(fun _ o -> {o with names=[]})};
  {requirement=Ears.r_8_5_9;enabled=retrying;holds=addressed;violate=extra_request}]

type reply_result = {kind:string;values:list string;photos:list photo;issue:string;
                     accepted:bool;explains_delivery:bool;selectable:bool;reference:string}
let ref_value (x:history) = match (after x).receipt with Some s -> s | _ -> ""
let receipt_shown (x:history) = (after x).receipt <> None
let again (x:history) = last x = Some Another
let draft_preserved (x:history) (o:reply_result) =
  o.values = contents (current x) && o.kind = kind_name (current x).kind && o.photos = projected (after x)
let reply_valid (x:history) (o:reply_result) =
  draft_preserved x o && o.issue = issue_code (after x).error && o.accepted = receipt_shown x &&
  o.explains_delivery = receipt_shown x && o.selectable = receipt_shown x && o.reference = ref_value x
let reply_answer (x:history) : o:reply_result{reply_valid x o} =
  {kind=kind_name (current x).kind;values=contents (current x);photos=projected (after x);issue=issue_code (after x).error;
   accepted=receipt_shown x;explains_delivery=receipt_shown x;selectable=receipt_shown x;reference=ref_value x}
let reply_cases = [
  ("accepted",sent);("another",sent @ [Another]);("revised",revised @ [success]);
  ("offline",attached @ [Send {status=0;payload=Missing}]);("503",attached @ [failure]);
  ("wrong-success-status",attached @ [Send {status=201;payload=Ref "R47"}]);
  ("malformed",attached @ [Send {status=200;payload=Malformed}]);
  ("missing",attached @ [Send {status=200;payload=Missing}]);
  ("number",attached @ [Send {status=200;payload=Numeric}]);
  ("next-report",sent @ [Another;Edit Title Paragraph;Edit Description Paragraph;Send {status=200;payload=Ref "second"}])]
let reply_spec = require_all "feedbackReply" "Actual response decoding, error recovery, typed receipt outcomes and deliberate next report."
  {shape=record_of [("kind",text.shape);("values",strings);("photos",shown);("issue",text.shape);
                    ("accepted",boolean.shape);("explainsDelivery",boolean.shape);("selectable",boolean.shape);("reference",text.shape)] [];
   encode=(fun (o:reply_result) -> JObj [("kind",JStr o.kind);("values",texts o.values);("photos",show_photos o.photos);
            ("issue",JStr o.issue);("accepted",JBool o.accepted);("explainsDelivery",JBool o.explains_delivery);
            ("selectable",JBool o.selectable);("reference",JStr o.reference)])}
  reply_cases [("failed service preserves original content",(current (attached @ [failure])) = current attached)]
  reply_valid reply_answer (fun _ _ _ -> ())
let lost (_:history) (o:reply_result) = {o with values=[]}
let wrong_accepted (_:history) (o:reply_result) = {o with accepted=not o.accepted}
let failed (x:history) = not (again x || receipt_shown x)
let receipt_evidence (x:history) (o:reply_result) =
  o.accepted = receipt_shown x && o.explains_delivery = receipt_shown x &&
  o.selectable = receipt_shown x && o.reference = ref_value x
let reply_laws : list (clause history reply_result) = [
  {requirement=Ears.r_8_5_6;enabled=failed;holds=draft_preserved;violate=lost};
  {requirement=Ears.r_8_5_7;enabled=failed;holds=(fun x o -> o.issue = issue_code (after x).error);violate=(fun _ o -> {o with issue="none"})};
  {requirement=Ears.r_8_6_1;enabled=receipt_shown;holds=(fun x o -> o.accepted = receipt_shown x);violate=wrong_accepted};
  {requirement=Ears.r_8_6_2;enabled=again;holds=(fun x o -> draft_preserved x o && o.issue = issue_code (after x).error);violate=lost};
  {requirement=Ears.r_8_6_3;enabled=(fun x -> receipt_shown x && not (again x));holds=(fun x o -> draft_preserved x o && o.issue = issue_code (after x).error);violate=lost};
  {requirement=Ears.r_8_6_4;enabled=(fun x -> again x && not (receipt_shown x));holds=receipt_evidence;violate=wrong_accepted};
  {requirement=Ears.r_8_6_5;enabled=failed;holds=receipt_evidence;violate=wrong_accepted};
  {requirement=Ears.r_8_6_6;enabled=receipt_shown;holds=(fun x o -> o.explains_delivery = receipt_shown x);violate=(fun _ o -> {o with explains_delivery=false})};
  {requirement=Ears.r_8_6_7;enabled=receipt_shown;holds=(fun x o -> o.selectable = receipt_shown x && o.reference = ref_value x);
   violate=(fun _ o -> {o with selectable=false})}]

(* The two host call sites supply a link destination. The native open-URL
   event and preservation of sign-in state require a separate UI observation. *)
let policy_url = "https://www.visaris-inspect.com/privacy-policy/"
let destination (_:bool) (url:string) = url = policy_url
let privacy_spec : specification bool string = {
  title="feedbackPolicy";extent="Privacy link destination at sign-in and in the Settings support section.";
  input=boolean;output=text;valid=destination;answer=(fun _ -> policy_url);unique=(fun _ _ _ -> ());
  fixtures=[("signed-out",false);("settings",true)];
  controls=[("preserve the trailing slash",not (destination false "https://www.visaris-inspect.com/privacy-policy"))]}
let no_url (_:bool) (_:string) = ""
let privacy_laws : list (clause bool string) = [
  {requirement=Ears.r_8_1_1;enabled=(fun signed_in -> not signed_in);holds=destination;violate=no_url};
  {requirement=Ears.r_8_1_2;enabled=(fun signed_in -> signed_in);holds=destination;violate=no_url}]

module T = FStar.Tactics
let form_complete (x:history) (o:form_view) : Lemma (requires (clauses_hold form_laws x o)) (ensures (form_valid x o)) =
  expand_tests form_laws x o;
  assert (each_test form_laws x o ==> form_valid x o) by
    (T.norm [iota;zeta;delta_only [`%form_laws;`%each_test;`%enabled_test]]; T.smt ())
let form_consistent (x:history) : Lemma (ensures (clauses_hold form_laws x (form_view_of x))) =
  expand_tests form_laws x (form_view_of x);
  assert (each_test form_laws x (form_view_of x)) by
    (T.norm [iota;zeta;delta_only [`%form_laws;`%each_test;`%enabled_test]]; T.smt ())

let gate_complete (x:history) (o:bool) : Lemma (requires (clauses_hold gate_laws x o)) (ensures (gate_valid x o)) =
  expand_tests gate_laws x o;
  assert (each_test gate_laws x o ==> gate_valid x o) by
    (T.norm [iota;zeta;delta_only [`%gate_laws;`%each_test;`%enabled_test]]; T.smt ())
let gate_consistent (x:history) : Lemma (ensures (clauses_hold gate_laws x (not (ready (current x))))) =
  expand_tests gate_laws x (not (ready (current x)));
  assert (each_test gate_laws x (not (ready (current x)))) by
    (T.norm [iota;zeta;delta_only [`%gate_laws;`%each_test;`%enabled_test]]; T.smt ())

let length_complete (x:history) (o:gate_result) : Lemma (requires (clauses_hold length_laws x o)) (ensures (length_valid x o)) =
  expand_tests length_laws x o;
  assert (each_test length_laws x o ==> length_valid x o) by
    (T.norm [iota;zeta;delta_only [`%length_laws;`%each_test;`%enabled_test]]; T.smt ())
let length_answer (x:history) : o:gate_result{length_valid x o} =
  {calls=L.length (after x).posts;issue=issue_code (after x).error}
let length_consistent (x:history) : Lemma (ensures (clauses_hold length_laws x (length_answer x))) =
  let o : gate_result = length_answer x in
  expand_tests length_laws x o;
  assert (each_test length_laws x o) by
    (T.norm [iota;zeta;delta_only [`%length_laws;`%each_test;`%enabled_test]]; T.smt ())

let busy_complete (x:suspension_probe) (o:busy_result) : Lemma (requires (clauses_hold busy_laws x o)) (ensures (busy_valid x o)) =
  expand_tests busy_laws x o;
  assert (each_test busy_laws x o ==> busy_valid x o) by
    (T.norm [iota;zeta;delta_only [`%busy_laws;`%each_test;`%enabled_test]]; T.smt ())
let busy_answer (x:suspension_probe) : o:busy_result{busy_valid x o} =
  {editing_disabled=true;progress=true;extra_calls=0}
let busy_consistent (x:suspension_probe) : Lemma (ensures (clauses_hold busy_laws x (busy_answer x))) =
  let o : busy_result = busy_answer x in
  expand_tests busy_laws x o;
  assert (each_test busy_laws x o) by
    (T.norm [iota;zeta;delta_only [`%busy_laws;`%each_test;`%enabled_test]]; T.smt ())

let picker_complete (x:history) (o:picker_result) : Lemma (requires (clauses_hold picker_laws x o)) (ensures (picker_valid x o)) =
  expand_tests picker_laws x o;
  assert (each_test picker_laws x o ==> picker_valid x o) by
    (T.norm [iota;zeta;delta_only [`%picker_laws;`%each_test;`%enabled_test]]; T.smt ())
let picker_answer (x:history) : o:picker_result{picker_valid x o} =
  {photos=projected (after x);limits=(after x).compression;issue=issue_code (after x).error;selected=0}
let picker_consistent (x:history) : Lemma (ensures (clauses_hold picker_laws x (picker_answer x))) =
  let o : picker_result = picker_answer x in
  expand_tests picker_laws x o;
  assert (each_test picker_laws x o) by
    (T.norm [iota;zeta;delta_only [`%picker_laws;`%each_test;`%enabled_test]]; T.smt ())

let capacity_complete (x:history) (o:capacity_result) : Lemma (requires (clauses_hold capacity_laws x o)) (ensures (capacity_valid x o)) =
  expand_tests capacity_laws x o;
  assert (each_test capacity_laws x o ==> capacity_valid x o) by
    (T.norm [iota;zeta;delta_only [`%capacity_laws;`%each_test;`%enabled_test]]; T.smt ())
let capacity_answer (x:history) : o:capacity_result{capacity_valid x o} =
  {remaining=slots x;disabled=photo_count x >= 5;shown_count=photo_count x;shown_limit=5;remove_numbers=numbers x;removable_without_preview=true}
let capacity_consistent (x:history) : Lemma (ensures (clauses_hold capacity_laws x (capacity_answer x))) =
  let o : capacity_result = capacity_answer x in
  expand_tests capacity_laws x o;
  assert (each_test capacity_laws x o) by
    (T.norm [iota;zeta;delta_only [`%capacity_laws;`%each_test;`%enabled_test]]; T.smt ())

let wire_complete (x:history) (o:wire_result) : Lemma (requires (clauses_hold wire_laws x o)) (ensures (wire_valid x o)) =
  expand_tests wire_laws x o;
  assert (each_test wire_laws x o ==> wire_valid x o) by
    (T.norm [iota;zeta;delta_only [`%wire_laws;`%each_test;`%enabled_test]]; T.smt ())
let wire_consistent (x:history) : Lemma (ensures (clauses_hold wire_laws x (wire_answer x))) =
  expand_tests wire_laws x (wire_answer x);
  assert (each_test wire_laws x (wire_answer x)) by
    (T.norm [iota;zeta;delta_only [`%wire_laws;`%each_test;`%enabled_test]]; T.smt ())

let reply_complete (x:history) (o:reply_result) : Lemma (requires (clauses_hold reply_laws x o)) (ensures (reply_valid x o)) =
  expand_tests reply_laws x o;
  assert (each_test reply_laws x o ==> reply_valid x o) by
    (T.norm [iota;zeta;delta_only [`%reply_laws;`%each_test;`%enabled_test]]; T.smt ())
let reply_consistent (x:history) : Lemma (ensures (clauses_hold reply_laws x (reply_answer x))) =
  expand_tests reply_laws x (reply_answer x);
  assert (each_test reply_laws x (reply_answer x)) by
    (T.norm [iota;zeta;delta_only [`%reply_laws;`%each_test;`%enabled_test]]; T.smt ())

let privacy_consistent (x:bool) : Lemma (ensures (clauses_hold privacy_laws x policy_url)) =
  expand_tests privacy_laws x policy_url;
  assert (each_test privacy_laws x policy_url) by
    (T.norm [iota;zeta;delta_only [`%privacy_laws;`%each_test;`%enabled_test;`%destination]]; T.smt ())

let operations = [
  distinguish form_spec form_laws form_complete form_consistent;
  distinguish gate_spec gate_laws gate_complete gate_consistent;
  distinguish length_spec length_laws length_complete length_consistent;
  distinguish busy_spec busy_laws busy_complete busy_consistent;
  distinguish picker_spec picker_laws picker_complete picker_consistent;
  distinguish capacity_spec capacity_laws capacity_complete capacity_consistent;
  distinguish wire_spec wire_laws wire_complete wire_consistent;
  distinguish reply_spec reply_laws reply_complete reply_consistent;
  distinguish privacy_spec privacy_laws (fun x o -> expand_tests privacy_laws x o) privacy_consistent]
