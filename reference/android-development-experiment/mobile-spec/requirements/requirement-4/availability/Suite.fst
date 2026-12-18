module Suite
open FStar.List.Tot
open Availability
open Conformance
module L = FStar.List.Tot

(* One acquired workflow, an optional private preparation history and one
   transition. The successor state is derived deterministically from the
   starting state and the encoded command, eliminating wire nondeterminism. *)
let actor (role:int) = "worker-" ^ string_of_int role
type remote_entry = r:entry{is_live r || r.data = Closed}
type event =
  | LocalSignOff
  | ChangeView : archive:bool -> event
  | Save : place:location -> moment:stamp -> event
  | Submit : place:location -> moment:stamp -> submitted_verdict:option string -> event
  | Observe : visit:visit -> role:int -> member:bool -> remote:list remote_entry -> event
type history = { before:sample; event:event; reopen:bool }
type results = observation * observation

let rec promote_drafts (place:location) (credit:int) (rows:list entry) : Tot (list entry) (decreases rows) =
  match rows with
  | [] -> []
  | r::tl ->
    (if r.place = place && r.data = Draft then {r with data=Pending credit} else r) :: promote_drafts place credit tl

let apply_event (b:sample) (e:event) : sample =
  match e with
  | LocalSignOff ->
    {b with marker = if authorised b then Current else b.marker}
  | ChangeView archive ->
    {b with archive}
  | Save place moment ->
    if not (enabled b) then b
    else {b with items = b.items @ [{id="local-draft"; author=actor b.role; place; moment; submitted_verdict=None; data=Draft}]}
  | Submit place moment verdict_opt ->
    if not (authorised b) then b
    else
      let credit = match verdict_opt with
        | Some "fail" -> -1
        | Some "pass" -> 1
        | _ -> if L.existsb (fun r -> r.place = place && is_live r) b.items then 0 else 1 in
      let has_draft = L.existsb (fun r -> r.place = place && r.data = Draft) b.items in
      if has_draft && None? verdict_opt then {b with items = promote_drafts place credit b.items}
      else {b with items = b.items @ [{id="local-submit"; author=actor b.role; place; moment; submitted_verdict=verdict_opt; data=Pending credit}]}
  | Observe v r m remote ->
    let remote_entries : list entry = L.map (fun (x:remote_entry) -> (x <: entry)) remote in
    let surviving_local = L.filter (fun item ->
      item.data = Draft ||
      (is_pending item && not (L.existsb (fun rem -> rem.id = item.id) remote_entries))) b.items in
    let next_marker =
      if b.marker = Current && opening_name v <> opening_name b.visit then Previous
      else b.marker in
    {b with visit=v; role=r; member=m; marker=next_marker; items=remote_entries @ surviving_local}

let after (h:history) : sample = apply_event h.before h.event
let claim (h:history) (r:results) = valid h.before (fst r) && valid (after h) (snd r)
let answer (h:history) : r:results{claim h r} = (witness h.before, witness (after h))
let only (h:history) (a b:results)
  : Lemma (requires claim h a /\ claim h b) (ensures a == b) =
  unique h.before (fst a) (fst b);
  unique (after h) (snd a) (snd b)

let row_by (worker name:string) (time:stamp) (value:contribution) : entry =
  {id=name; author=worker; place=Item; moment=time; submitted_verdict=None; data=value}
(* Publications and visit histories are inputs. The same user and evidence
   are deliberately reused across policies with different capabilities. *)
let stage (key:string) (commit propagate:bool) : Policy.stage =
  {key=key;grants={commit=commit;propagate=propagate}}
let standard : Policy.pinned = {identity="routine"; stages=[
  stage "opening" true true;stage "service" true false;stage "checking" true true]}
let reassigned : Policy.pinned = {identity="reassigned"; stages=[
  stage "opening" true true;stage "service" false true;stage "checking" true false]}
let alternate : Policy.pinned = {identity="alternate"; stages=[
  stage "checking" true true;stage "quality" false false;stage "opening" false true;
  stage "finish" true false]}
let first : boundary = {identity="initial";millisecond=0;delta=1}
let second : boundary = {identity="second";millisecond=200;delta=1}
let third : boundary = {identity="third";millisecond=400;delta=1}
let opening (id:string) : boundary = {identity=id;millisecond=500;delta=0}
let inspection = Witnessed (opening "initial") []
let remediation = Witnessed (opening "second") [first]
let prior = Witnessed {second with delta=0} [first]
let checking = Witnessed (opening "third") [first;second]
let returned = Witnessed (opening "repeat") [first;second;{third with delta= -1}]
let final_visit = Witnessed (opening "fourth") [first;second;third]
let row = row_by "worker-0"
let response = row_by "worker-1"
let review = row_by "worker-2"
let rejected_item (when_:stamp) (value:contribution) =
  {(review "c" when_ value) with submitted_verdict=Some "fail"}
let scene (visit:visit) (role:int) (items:list entry) : sample =
  {visit=visit;pin=standard;role=role;member=true;marker=Unmarked;items=items;archive=false}
let old = row "old" Historic Closed
let stage0 = scene inspection 0 []
let draft = scene inspection 0 [row "a" After Draft]
let submitted = scene inspection 0 [row "a" After (Pending 1)]
let completed = scene inspection 0 [row "a" After (Live 1)]
let mixed (d:contribution) = scene inspection 0
  [row "a" After (Live 1);row "b" Later d;row "c" Latest Draft]
let inspected = row "a" First (Live 1)
let repaired = response "b" Before (Live 1)
let repair = scene remediation 1 [inspected]
let repair_pending = scene remediation 1 [inspected;response "b" After (Pending 0)]
let repair_observed = scene remediation 1 [inspected;response "b" After (Live 1)]
let stage2 = scene checking 2 [inspected;repaired]
let pending_fail = scene checking 2 [inspected;repaired;rejected_item After (Pending (-1))]
let witnessed_fail = scene checking 2 [inspected;repaired;rejected_item After (Live (-1))]
let signed = {completed with marker=Current}
let prior_repair = {repair with visit=prior;marker=Current;
  items=[inspected;response "b" Repaired (Live 1)]}
let second_repair = {repair with visit=returned;marker=Previous;
  items=prior_repair.items @ [rejected_item Before (Live (-1))]}
let mixed_archive = {draft with items=draft.items @ [old]}
let descendant (value:contribution) =
  {stage0 with items=[{(row "a" After value) with place=Child}]}
let changed = {repair with pin=reassigned}
let disabled = {repair with pin=alternate}
let fourth = {(scene final_visit 3 [inspected;{repaired with moment=Repaired};review "c" Before (Live 1)]) with pin=alternate}
let rec remote_only (xs:list entry) : Tot (list remote_entry) (decreases xs) =
  match xs with
  | [] -> []
  | r::tl -> if is_live r || r.data = Closed then r :: remote_only tl else remote_only tl
let obs (s:sample) : event = Observe s.visit s.role s.member (remote_only s.items)
let frames : list (string * sample * event) = [
  ("opening-witness", {(scene Initialising 0 []) with member=false}, obs stage0);
  ("stage0-join", {draft with member=false}, obs draft);
  ("save", stage0, Save Item After);
  ("complete", draft, Submit Item After None);
  ("receive-witness", submitted, obs completed);
  ("descendant", descendant Draft, Submit Child After None);
  ("draft-beats-pending",
    {completed with items=completed.items @ [row "b" Later (Pending 0)]}, Save Item Latest);
  ("witness-with-draft", mixed (Pending 0), obs (mixed (Live 0)));
  ("closed-evidence", mixed_archive, ChangeView true);
  ("empty-new-visit", {stage0 with items=[old];archive=true}, ChangeView false);
  ("stage1-join", {repair with member=false}, obs repair);
  ("zero-repair", repair, Submit Item After None);
  ("repair-admitted", repair_pending, obs repair_observed);
  ("stage0-browses-repair", {repair with role=0;member=false},
    obs {repair_observed with role=0;member=false});
  ("checking-hydrates", {stage2 with items=[inspected];member=false},
    obs {stage2 with member=false});
  ("checking-join", {stage2 with member=false}, obs stage2);
  ("verdict", stage2, Submit Item After (Some "fail"));
  ("verdict-admitted", pending_fail, obs witnessed_fail);
  ("neutralised-verdict", pending_fail, obs (scene checking 2
     [inspected;repaired;rejected_item After (Live 0)]));
  ("local-sign-off", completed, LocalSignOff);
  ("observed-departure", signed, obs {signed with member=false});
  ("return-after-failure", prior_repair, obs second_repair);
  ("same-key-verdict", {changed with member=false}, obs changed);
  ("same-key-commit", {stage2 with pin=reassigned;member=false}, obs {stage2 with pin=reassigned});
  ("without-grants", {disabled with member=false}, obs disabled);
  ("renamed-stage", {disabled with role=0;member=false},
    obs {repair_observed with pin=alternate;role=0;member=false});
  ("fourth-stage-label", {fourth with role=1;member=false}, obs {fourth with role=2;member=false});
  ("fourth-stage-join", {fourth with member=false}, obs fourth)
]

let fixtures : list (string * history) =
  L.concatMap (fun (name,b,e) ->
    let h = {before=b;event=e;reopen=false} in
    [("memory/" ^ name,h); ("reopened/" ^ name,{h with reopen=true})]) frames

let moment (a:stamp) =
  match a with
  | Historic -> "2026-01-01T10:00:00.000Z"
  | First -> "2026-01-02T10:00:00.100Z"
  | Repaired -> "2026-01-02T10:00:00.300Z"
  | Before -> "2026-01-02T10:00:00.499Z"
  | After -> "2026-01-02T10:00:00.501Z"
  | Later -> "2026-01-02T10:00:00.550Z"
  | Latest -> "2026-01-02T10:00:00.999Z"
let value_or_null (v:option string) = match v with None -> JNull | Some l -> JStr l
let nullable = one_of [text.shape;JStr "null"]
let witness_of (author:string) (kind:contribution) = match kind with
  | Live _ | Closed -> Some (author ^ "@example.invalid") | _ -> None
let weight_of (kind:contribution) = match kind with
  | Draft | Closed -> None | Live n | Pending n -> Some n
let authored (author id node time:string) (kind:contribution) (submitted:option string) (ack:bool) =
  let d = match weight_of kind with None -> [] | Some n -> [("delta",JInt n)] in
  let w = match witness_of author kind with None -> [] | Some v -> [("witness",JStr v)] in
  JObj ([("id",JStr id);("node",JStr node);("createdBy",JStr author);("createdAt",JStr time);
         ("verdict",value_or_null submitted);("ack",JBool ack)] @ d @ w)
let datum (id node time:string) (kind:contribution) = authored "workflow" id node time kind None false
let location_of (r:entry) = if r.place = Item then "item" else "child"
let item (pending:list entry) (r:entry) =
  authored r.author r.id (location_of r) (moment r.moment) r.data r.submitted_verdict
    (L.existsb (fun prior -> prior.id = r.id && is_pending prior) pending)
let root (name suffix:string) (d:int) =
  datum name "root" ("2026-01-02T10:00:00." ^ suffix ^ "Z") (Live d)
let encode_boundary (b:boundary) =
  root b.identity (if b.millisecond = 0 then "000" else string_of_int b.millisecond) b.delta
let roots (v:visit) =
  match v with
  | Initialising -> [authored "" "provisional" "root" "" (Pending 0) None false]
  | Witnessed current earlier -> L.map encode_boundary (earlier @ [current])
let row_shape = record_of [("id",text.shape);("node",text.shape);("createdBy",text.shape);
   ("createdAt",text.shape);("verdict",nullable);("ack",boolean.shape);
   ("delta",integer.shape);("witness",text.shape)] ["delta";"witness"]
let command_shape = record_of [
  ("event",text.shape);("roleIndex",integer.shape);("archive",boolean.shape);
  ("entries",array_of row_shape);("members",array_of text.shape);
  ("createdAt",text.shape);("node",text.shape);("control",text.shape)]
  ["entries";"members";"createdAt";"node";"control"]
let arguments_shape = [
  ("pin",Pin.policy.shape);("path",array_of (record_of [
    ("id",text.shape);("kind",text.shape);("term",boolean.shape);("point",array_of integer.shape)] []));
  ("cut",text.shape);("item",text.shape);("cap",integer.shape);
  ("actor",text.shape);("role",integer.shape);("archive",boolean.shape);("members",array_of text.shape);
  ("entries",array_of row_shape);("setup",array_of command_shape);("reopen",boolean.shape)]
let path_element (id kind:string) (term:bool) (point:list int) =
  JObj [("id",JStr id);("kind",JStr kind);("term",JBool term);("point",arr JInt point)]
let path = JArr [
  path_element "root" "unit" true [];path_element "vehicle" "vehicle" true [];
  path_element "item" "component" false [4;5;0];path_element "child" "defect" false [4;5;0]]
let members (s:sample) = arr JStr (if s.member then [actor s.role;"colleague"] else ["colleague"])
let packet (pending:list entry) (s:sample) =
  let extra = if L.mem old s.items
    then [datum "archived" "root" "2026-01-01T11:00:00.000Z" Closed] else [] in
  let remote = L.filter (fun r -> is_live r || r.data = Closed) s.items in
  JArr (extra @ roots s.visit @ L.map (item pending) remote)
let command (s:sample) (event:string) (params:list (string * json)) =
  JObj ([("event",JStr event);("roleIndex",JInt s.role);("archive",JBool s.archive)] @ params)
let local_write (s:sample) (r:entry) (submit:bool) =
  let args = [("node",JStr (location_of r));("createdAt",JStr (moment r.moment))] in
  if submit then
    let action = match r.submitted_verdict with Some v -> v | None -> "complete" in
    command s "submit" (("control",JStr action)::args)
  else command s "save" args
let setup (s:sample) =
  L.concatMap (fun r ->
    if is_pending r then [local_write s r false;local_write s r true]
    else if r.data = Draft then [local_write s r false] else []) s.items @
  (if s.marker = Current then [command s "signOff" []] else [])
let transition (h:history) = match h.event with
  | LocalSignOff -> command h.before "signOff" []
  | ChangeView archive -> command {h.before with archive} "view" []
  | Save place at_ ->
    local_write h.before {id="local-draft";author=actor h.before.role;place;moment=at_;submitted_verdict=None;data=Draft} false
  | Submit place at_ verdict_opt ->
    local_write h.before {id="local-submit";author=actor h.before.role;place;moment=at_;submitted_verdict=verdict_opt;data=Pending 0} true
  | Observe _ _ _ _ ->
    let next = after h in
    command next "observe" [("entries",packet h.before.items next);("members",members next)]
let arguments (s:sample) (reopen:bool) (entries:json) =
  [("pin",Pin.policy.encode s.pin);("path",path);("cut",JStr "vehicle");("item",JStr "item");("cap",JInt 3);
   ("actor",JStr (actor s.role));("role",JInt s.role);("archive",JBool s.archive);("members",members s);
   ("entries",entries);("setup",JArr (setup s));("reopen",JBool reopen)]
let input : codec history = {
  shape=record_of (("command",command_shape)::arguments_shape) [];
  encode=(fun h -> JObj (("command",transition h)::arguments h.before h.reopen (packet [] h.before)))
}
let evidence_shape = record_of [("node",text.shape);("createdAt",text.shape);("author",text.shape);
   ("credit",one_of [integer.shape;JStr "null"]);("verdict",nullable);("witness",nullable)] []
let evidence ((author,place,at_,verdict,data):trace) =
  JObj [("node",JStr (if place = Item then "item" else "child"));("createdAt",JStr (moment at_));
    ("author",JStr author);("credit",(match weight_of data with Some n -> JInt n | None -> JNull));
    ("verdict",value_or_null verdict);("witness",value_or_null (witness_of author data))]
let result_shape = record_of [
  ("evidence",array_of evidence_shape);
  ("boundary",nullable); ("stage",integer.shape); ("openingEvidence",array_of text.shape);
  ("canSave",boolean.shape); ("canComplete",boolean.shape); ("createEdit",boolean.shape);
  ("signedOff",boolean.shape); ("signOffVisible",boolean.shape); ("inherited",boolean.shape);
  ("label",nullable); ("decisions",array_of text.shape); ("total",integer.shape);
  ("pins",integer.shape); ("filtersAvailable",boolean.shape); ("statusFilter",array_of text.shape); ("rows",array_of text.shape)] []
let encode (o:observation) = JObj [
  ("evidence",arr evidence o.evidence);
  ("boundary",value_or_null o.boundary); ("stage",JInt o.workflow_phase);
  ("openingEvidence",arr JStr o.opening_ids); ("canSave",JBool o.can_save);
  ("canComplete",JBool o.can_complete); ("createEdit",JBool o.create_edit);
  ("signedOff",JBool o.signed_off); ("signOffVisible",JBool o.sign_off_visible);
  ("inherited",JBool o.is_inherited); ("label",value_or_null o.label);
  ("decisions",arr JStr o.decisions); ("total",JInt o.item_count);
  ("pins",JInt o.pins); ("filtersAvailable",JBool o.filters_available); ("statusFilter",arr JStr o.status_filter); ("rows",arr JStr o.row_labels)]
let output : codec results = {
  shape=record_of [("before",result_shape);("after",result_shape)] [];
  encode=(fun (a,b) -> JObj [("before",encode a);("after",encode b)])
}

let spec : specification history results = {
  title="itemAvailability";
  extent="One pinned finding before and after a local command or remote observation, projected in memory or from reopened SQLite. Supplied visits include subsecond root changes, a return after failure, partial evidence and a closed history.";
  input=input;output=output;
  valid=claim;answer=answer;unique=only;
  controls=[
    ("policy changes grant at identical key and position", (witness changed).decisions = ["fail";"pass"] &&
        (witness repair).decisions = ["complete"] && (witness disabled).decisions = []);
    ("fourth role is active", (witness fourth).decisions = ["complete"] &&
        (witness {fourth with role=1;member=false}).label = Some "finish");
    ("new role at the same position", (witness {disabled with role=0;member=false}).label = Some "quality");
    ("empty surface", (witness stage0).item_count = 0 && (witness stage0).sign_off_visible);
    ("pre-join", (witness {draft with member=false}).create_edit &&
                  (witness {draft with member=false}).decisions = []);
    ("advanced repair is complete", (witness repair_observed).label = Some "Completed");
    ("earlier stage sees the active role", (witness {repair with role=0;member=false}).label = Some "service");
    ("draft survives witness", (witness (mixed (Pending 0))).label = Some "Saved" &&
                               (witness (mixed (Live 0))).label = Some "Saved");
    ("zero is pending", (witness repair_pending).label = Some "Pending Sync");
    ("checking needs both earlier witnesses", (witness stage2).decisions = ["fail";"pass"] &&
        (witness {stage2 with items=[inspected]}).pins = 0);
    ("previous sign-off cannot hide return", (witness second_repair).sign_off_visible &&
        (witness second_repair).decisions = ["complete"] && (witness second_repair).label = Some "Open");
    ("sign-off is not departure", (witness signed).decisions = ["complete"] &&
        not (witness signed).sign_off_visible && (witness {signed with member=false}).decisions = []);
    ("archived history cannot grant save", not (witness {mixed_archive with archive=true}).can_save)
  ];fixtures=fixtures
}

(* The instant is represented independently from its UTC wire precision.
   A lexical comparison orders bare seconds after their fractions. *)
type instant = | Whole | Bare | Prior | Half | HalfNano | NextNano | Next
let nanos (i:instant) = match i with
  | Whole | Bare -> 0 | Prior -> 499000000 | Half | HalfNano -> 500000000
  | NextNano -> 500000001 | Next -> 501000000
let time (i:instant) = "2026-01-02T10:00:00" ^ (match i with
  | Whole -> ".000Z" | Bare -> "Z" | Prior -> ".499Z"
  | Half -> ".500Z" | HalfNano -> ".500000000Z"
  | NextNano -> ".500000001Z" | Next -> ".501Z")
type cutoff = { opening_time:instant; prior_time:option instant; rows:list (string * instant); stored:bool }
let prior_time (x:cutoff) = match x.prior_time with
  | None -> "2026-01-02T09:59:59.999Z" | Some t -> time t
let cutoff_rows (x:cutoff) =
  let base = [datum "prior" "root" (prior_time x) (Live 1);
              datum "current" "root" (time x.opening_time) (Live 0)] in
  base @ L.map (fun (id,t) -> datum id (if id = "equal" then "child" else "item") (time t) (Live 1)) x.rows @
    [datum "pending" "item" (moment Before) (Pending 0);
     datum "closed" "child" (moment Historic) Closed]
let basic = scene remediation 1 []
let selected (x:cutoff) =
  L.map fst (L.filter (fun (_,t) -> nanos t <= nanos x.opening_time) x.rows)
let rec selection_law (t:instant) (rows:list (string * instant)) (ids:list string)
    : Tot bool (decreases rows) =
  match rows with
  | [] -> ids = []
  | (id,r)::tail ->
    if nanos r > nanos t then selection_law t tail ids
    else (match ids with [] -> false | h::rest -> h = id && selection_law t tail rest)
let rec selection_exact (t:instant) (rows:list (string * instant)) (ids:list string)
    : Lemma (ensures (selection_law t rows ids <==>
       ids == L.map fst (L.filter (fun (_,r) -> nanos r <= nanos t) rows))) (decreases rows) =
  match rows with
  | [] -> ()
  | (_,r)::tail -> if nanos r > nanos t then selection_exact t tail ids
      else (match ids with [] -> () | _::rest -> selection_exact t tail rest)
let cuts = [
  ("0",Whole,None); ("499",Prior,None); ("500",Half,None); ("501",Next,None);
  ("bare",Bare,None); ("mixed-roots",Half,Some Bare);
  ("nanosecond",NextNano,Some Half); ("equal-precision",HalfNano,None)]
let mixed_rows = [("bare",Bare);("earlier",Prior);("equal",Half);("later",Next);
                  ("nano",NextNano);("padded",HalfNano)]
let cutoff_cases =
  L.concatMap (fun (name,t,p) ->
    let rows = if t = Bare || p <> None || t = HalfNano then mixed_rows
               else [("earlier",Prior);("equal",Half);("later",Next)] in
    let x = {opening_time=t;prior_time=p;rows=rows;stored=false} in
    [("memory/" ^ name,x);("reopened/" ^ name,{x with stored=true})]) cuts
let cut_law (x:cutoff) (o:string * list string) =
  fst o = "current" && selection_law x.opening_time x.rows (snd o)
let cutoff_answer (x:cutoff) : o:(string * list string){cut_law x o} =
  selection_exact x.opening_time x.rows (selected x); ("current",selected x)
let cutoff_unique (x:cutoff) (v w:string * list string) :
  Lemma (requires cut_law x v /\ cut_law x w) (ensures v == w) =
  selection_exact x.opening_time x.rows (snd v);
  selection_exact x.opening_time x.rows (snd w)
let cutoff_spec : specification cutoff (string * list string) = {
  title="phaseCutoff";extent="Latest live root, witnessed holdings at or before it and reopened precision parity.";
  input={shape=record_of arguments_shape [];encode=(fun x -> JObj (arguments {basic with items=[response "saved" Before Draft]} x.stored (JArr (cutoff_rows x))))};
  output={shape=record_of [("boundary",text.shape);("selected",array_of text.shape)] [];
    encode=(fun (name,ids) -> JObj [("boundary",JStr name);("selected",arr JStr ids)])};
  valid=cut_law;answer=cutoff_answer;unique=cutoff_unique;
  controls=[("same instant",nanos Half = nanos HalfNano);
            ("bare precedes fraction",nanos Bare < nanos Prior)];
  fixtures=cutoff_cases
}

type reply = { response_at:instant; stored:bool }
let response_input (x:reply) =
  JObj (arguments basic x.stored (JArr [
    datum "prior" "root" "2026-01-02T09:59:59.999Z" (Live 1);
    datum "current" "root" (time Half) (Live 0);
    datum "opening-evidence" "item" (time Prior) (Live 1);
    datum "reply" "item" (time x.response_at) (Live 0)]))
let response_law (x:reply) (ready:bool) =
  if nanos x.response_at <= nanos Half then not ready else ready
let response_spec : specification reply bool = {
  title="responseTime";extent="An inherited item requires a response strictly later than the opening.";
  input={shape=record_of arguments_shape [];encode=response_input};output=boolean;
  valid=response_law;answer=(fun x -> nanos x.response_at > nanos Half);unique=(fun _ _ _ -> ());
  controls=[("equal not later",not (response_law {response_at=HalfNano;stored=true} true))];
  fixtures=L.concatMap (fun t ->
    [("memory/" ^ time t,{response_at=t;stored=false});
     ("reopened/" ^ time t,{response_at=t;stored=true})]) [Bare;Half;HalfNano;NextNano;Next]
}


module T = FStar.Tactics
let cutoff_laws : list (clause cutoff (string * list string)) = [
  {requirement=Ears.r_6_1_1;enabled=(fun _ -> true);
   holds=(fun _ v -> fst v = "current");violate=(fun _ v -> ("prior",snd v))};
  {requirement=Ears.r_6_1_12;enabled=(fun _ -> true);
   holds=(fun x v -> selection_law x.opening_time x.rows (snd v));
   violate=(fun _ v -> (fst v,"pending"::snd v))}]
let response_laws : list (clause reply bool) = [
  {requirement=Ears.r_6_1_13;enabled=(fun _ -> true);holds=response_law;violate=(fun _ v -> not v)}]

(* Apply the same local invariant to each side where its condition holds.
   A deletion witness changes exactly one observation in that history. *)
let both (r:rule) (active:option history -> bool -> sample -> Tot bool)
    (law:sample -> observation -> Tot bool) (change:observation -> Tot observation)
    : clause history results = {
  requirement=r;
  enabled=(fun h -> active None h.reopen h.before || active (Some h) h.reopen (after h));
  holds=(fun h o ->
    (not (active None h.reopen h.before) || law h.before (fst o)) &&
    (not (active (Some h) h.reopen (after h)) || law (after h) (snd o)));
  violate=(fun h o -> if active None h.reopen h.before then (change (fst o),snd o)
                       else (fst o,change (snd o)))
}
let every (_:option history) (_:bool) (_:sample) = true
let applicable (p:sample -> Tot bool) (_:option history) (_:bool) (s:sample) = p s
let save_rule (r:rule) (p:sample -> Tot bool) =
  both r (applicable p) (fun s o -> o.can_save = enabled s)
    (fun o -> {o with can_save=not o.can_save})
let edit_rule (r:rule) (p:sample -> Tot bool) =
  both r (applicable p) (fun s o -> o.create_edit = (enabled s && propagates s))
    (fun o -> {o with create_edit=not o.create_edit})
let authority_rule (r:rule) (p:option history -> sample -> Tot bool) =
  both r (fun e _ s -> p e s) (fun s o -> o.can_complete = authorised s)
    (fun o -> {o with can_complete=not o.can_complete})
let sign_rule (r:rule) (p:option history -> sample -> Tot bool) =
  both r (fun e _ s -> p e s) (fun s o -> o.sign_off_visible = (authorised s && not (marked s)))
    (fun o -> {o with sign_off_visible=not o.sign_off_visible})
let identity_rule (r:rule) (disk:bool) =
  both r (fun _ d _ -> d = disk)
    (fun s o -> o.boundary = (if s.archive then Some "archived" else
       if live_opening s then Some (opening_name s.visit) else None))
    (fun o -> {o with boundary=if o.boundary=None then Some "spurious" else None})
let evidence_rule (r:rule) (p:option history -> Tot bool) =
  both r (fun e _ _ -> p e) (fun s o -> o.evidence = traces s)
    (fun o -> {o with evidence=details old::o.evidence})
let status_rule (r:rule) (p:option history -> cause -> Tot bool) =
  both r (fun e _ s -> p e (precedence s))
    (fun s o -> label_law (precedence s) (workflow_role s) o.label && presentation_law o)
    (fun o -> {o with label=if o.label = None then Some "unexpected" else None})
let decisions_rule (r:rule) (p:option history -> sample -> Tot bool) =
  both r (fun e _ s -> p e s) decision_law
    (fun o -> {o with decisions=if o.decisions = [] then ["complete"] else []})
let is_save (eh:option history) = match eh with Some h -> Save? h.event | None -> false
let is_submit (eh:option history) = match eh with Some h -> Submit? h.event | None -> false
let is_sign_off (eh:option history) = match eh with Some h -> LocalSignOff? h.event | None -> false
let is_departure (eh:option history) = match eh with
  | Some h -> Observe? h.event && h.before.member && not (after h).member
  | None -> false
let is_revisit (eh:option history) = match eh with
  | Some h -> Observe? h.event && h.before.marker = Current && (after h).marker = Previous
  | None -> false
let is_observe_keeping_draft (eh:option history) = match eh with
  | Some h -> Observe? h.event && L.existsb (fun r -> r.data = Draft) h.before.items &&
              L.existsb is_pending h.before.items
  | None -> false
let ordinary (e:option history) = not (is_sign_off e) && not (is_departure e)
let normal_decision (e:option history) = not (is_revisit e) && not (is_submit e)
let saved_elsewhere (e:option history) = not (is_observe_keeping_draft e)
let before_join (s:sample) = enabled s && not s.member
let completion (s:sample) = authorised s && has_status s && not (verdict s) && commits s
let laws : list (clause history results) = [
  evidence_rule Ears.r_4_2_1 (fun e -> not (is_save e) && not (is_submit e));
  evidence_rule Ears.r_5_9_2 is_save;
  evidence_rule Ears.r_6_4_14 is_submit;
  save_rule Ears.r_4_2_2 (fun s -> not (before_join s));
  save_rule Ears.r_4_2_3 before_join;
  edit_rule Ears.r_4_9_7 (fun s -> s.archive);
  edit_rule Ears.r_4_2_4_1 (fun s -> not s.archive && not (enabled s));
  edit_rule Ears.r_4_2_4_2 (fun s -> not s.archive && enabled s && not (propagates s));
  edit_rule Ears.r_4_2_4_3 (fun s -> not s.archive && enabled s && propagates s);
  identity_rule Ears.r_6_1_1 false;identity_rule Ears.r_6_1_17 true;
  both Ears.r_6_1_2 every (fun s o -> o.workflow_phase = phase s)
    (fun o -> {o with workflow_phase=o.workflow_phase + 1});
  both Ears.r_6_1_12 every (fun s o ->
    o.opening_ids = (if live_opening s then L.map (fun r -> r.id) (at_opening s) else []))
    (fun o -> {o with opening_ids="extra"::o.opening_ids});
  authority_rule Ears.r_6_1_4 (fun e s -> ordinary e && not (enabled s));
  authority_rule Ears.r_6_1_5 (fun e s -> ordinary e && before_join s);
  authority_rule Ears.r_6_1_6 (fun e s -> ordinary e && authorised s);
  authority_rule Ears.r_6_7_4 (fun e _ -> is_sign_off e);
  authority_rule Ears.r_6_7_5 (fun e _ -> is_departure e);
  sign_rule Ears.r_6_1_7 (fun _ s -> not (authorised s));

  status_rule Ears.r_6_2_1 (fun _ c -> c = Empty);
  status_rule Ears.r_6_2_2 (fun _ c -> c = History);
  status_rule Ears.r_6_2_3 (fun e c -> c = Saved && saved_elsewhere e);
  status_rule Ears.r_6_2_4 (fun _ c -> c = Waiting);
  status_rule Ears.r_6_2_5_1 (fun _ c -> c = Different);
  status_rule Ears.r_6_2_6 (fun _ c -> c = Behind);
  status_rule Ears.r_6_2_7 (fun _ c -> c = Open);
  status_rule Ears.r_6_2_8 (fun _ c -> c = Completed);
  status_rule Ears.r_6_2_9 (fun e c -> c = Saved && not (saved_elsewhere e));
  both Ears.r_6_3_1 every (fun s o -> o.is_inherited = inherited s)
    (fun o -> {o with is_inherited=not o.is_inherited});
  both Ears.r_6_1_8 (fun e _ _ -> not (is_revisit e))
    (fun s o -> o.signed_off = marked s && (not (authorised s) || o.sign_off_visible = (not (marked s))))
    (fun o -> {o with signed_off=not o.signed_off});
  both Ears.r_6_1_9 (fun e _ _ -> is_revisit e)
    (fun s o -> o.signed_off = marked s && (not (authorised s) || o.sign_off_visible = (not (marked s))))
    (fun o -> {o with signed_off=not o.signed_off});
  decisions_rule Ears.r_6_3_2 (fun e s -> normal_decision e && not (has_status s));
  decisions_rule Ears.r_6_3_3 (fun e s -> normal_decision e && verdict s);
  decisions_rule Ears.r_6_3_4 (fun e s -> normal_decision e && completion s);
  decisions_rule Ears.r_6_3_5 (fun e s -> normal_decision e && has_status s &&
      not (verdict s || completion s));
  decisions_rule Ears.r_6_3_9 (fun e _ -> is_revisit e);
  decisions_rule Ears.r_4_8_10 (fun e _ -> is_submit e)
]
let complete (h:history) (o:results)
  : Lemma (requires (clauses_hold laws h o)) (ensures (claim h o)) =
  expand_tests laws h o;
  assert (each_test laws h o ==> claim h o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%both;`%every;`%applicable;`%identity_rule;
       `%evidence_rule;`%save_rule;`%edit_rule;`%authority_rule;`%sign_rule;`%status_rule;
       `%decisions_rule;`%ordinary;`%normal_decision;`%saved_elsewhere;`%before_join;
       `%completion;`%each_test;`%enabled_test;`%claim;`%valid;`%authority_law;`%authorised]];
     T.smt ())
let consistent (h:history) : Lemma (ensures (clauses_hold laws h (answer h))) =
  expand_tests laws h (answer h);
  assert (each_test laws h (answer h)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%both;`%every;`%applicable;`%identity_rule;
       `%evidence_rule;`%save_rule;`%edit_rule;`%authority_rule;`%sign_rule;`%status_rule;
       `%decisions_rule;`%ordinary;`%normal_decision;`%saved_elsewhere;`%before_join;
       `%completion;`%each_test;`%enabled_test;`%claim;`%valid;`%authority_law;`%authorised;`%answer]];
     T.smt ())
let cut_complete (x:cutoff) (v:string * list string)
  : Lemma (requires (clauses_hold cutoff_laws x v)) (ensures (cut_law x v)) =
  expand_tests cutoff_laws x v;
  assert (each_test cutoff_laws x v ==> cut_law x v) by
    (T.norm [iota;zeta;delta_only [`%cutoff_laws;`%each_test;`%enabled_test;`%cut_law]];T.smt ())
let cut_consistent (x:cutoff) : Lemma (ensures (clauses_hold cutoff_laws x (cutoff_answer x))) =
  expand_tests cutoff_laws x (cutoff_answer x);
  assert (each_test cutoff_laws x (cutoff_answer x)) by
    (T.norm [iota;zeta;delta_only [`%cutoff_laws;`%each_test;`%enabled_test;`%cut_law;`%cutoff_answer]];T.smt ())
let reply_complete (x:reply) (v:bool)
  : Lemma (requires (clauses_hold response_laws x v)) (ensures (response_law x v)) =
  expand_tests response_laws x v;
  assert (each_test response_laws x v ==> response_law x v) by
    (T.norm [iota;zeta;delta_only [`%response_laws;`%each_test;`%enabled_test]];T.smt ())
let reply_consistent (x:reply) : Lemma (ensures (clauses_hold response_laws x (response_spec.answer x))) =
  expand_tests response_laws x (response_spec.answer x);
  assert (each_test response_laws x (response_spec.answer x)) by
    (T.norm [iota;zeta;delta_only [`%response_laws;`%each_test;`%enabled_test;`%response_spec;`%response_law]];T.smt ())
let operations = [distinguish spec laws complete consistent;
  distinguish cutoff_spec cutoff_laws cut_complete cut_consistent;
  distinguish response_spec response_laws reply_complete reply_consistent]
