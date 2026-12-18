module Filters
open Conformance
open History
open FStar.List.Tot
module L = FStar.List.Tot

type scope = | All | Offline | Online | Completed
type action = | Availability : scope -> action | Stage : string -> action
  | SearchFor : string -> action | Reload : delivery -> action
type request = {initial:delivery;actions:list action}
type settings = {shown:scope;stage:string;query:string;data:delivery}
type screen = {availability:string;selected:string;text_value:string;menu:list string;
  offline_rows:list string;online_rows:list string;finished:list string;closed_rows:list string;
  empty_progress:bool;show_completed:bool;show_closed:bool}
let title_of (s:scope) = match s with
  | All -> "All work" | Offline -> "Available Offline" | Online -> "Available Online" | Completed -> "Completed"
let apply (s:settings) (a:action) = match a with
  | Availability mode -> {s with shown=mode}
  | Stage name -> {s with stage=name}
  | SearchFor q -> {s with query=q}
  | Reload data -> {s with data}
let current_settings (r:request) =
  L.fold_left apply {shown=All;stage="";query="";data=r.initial} r.actions
let rec insert (v:string) (xs:list string) : Tot (list string) (decreases xs) =
  match xs with [] -> [v] | x::rest ->
    if x = v then xs else if FStar.String.compare v x < 0 then v::xs else x::insert v rest
let menu (s:settings) =
  let rows = s.data.offline @ s.data.online @ s.data.completed in
  L.fold_left (fun xs e -> if e.phase = "" then xs else insert e.phase xs) [] rows
let accepts_row (s:settings) (e:item) =
  (s.stage = "" || s.stage = e.phase) &&
  L.existsb (Search.matches s.query) (e.title::e.phase::metadata e)
let visible (s:settings) (mode:scope) (xs:list item) =
  if s.shown = All || s.shown = mode then L.map (fun (e:item) -> e.title) (L.filter (accepts_row s) xs) else []
let offline (s:settings) = visible s Offline s.data.offline
let online (s:settings) = visible s Online s.data.online
let finished (s:settings) = visible s Completed (L.filter (fun e -> not e.closed) s.data.completed)
let archived (s:settings) = visible s Completed (L.filter (fun e -> e.closed) s.data.completed)
let valid (r:request) (y:screen) =
  let s = current_settings r in
  y.availability = title_of s.shown && y.selected = s.stage && y.text_value = s.query &&
  y.menu = menu s && y.offline_rows = offline s && y.online_rows = online s &&
  y.finished = finished s && y.closed_rows = archived s &&
  y.empty_progress = (s.shown <> Completed && y.offline_rows = [] && y.online_rows = []) &&
  y.show_completed = (s.shown = All || s.shown = Completed) && y.show_closed = (y.closed_rows <> [])
let answer (r:request) : y:screen{valid r y} =
  let s = current_settings r in
  {availability=title_of s.shown;selected=s.stage;text_value=s.query;menu=menu s;
   offline_rows=offline s;online_rows=online s;finished=finished s;closed_rows=archived s;
   empty_progress=s.shown <> Completed && offline s = [] && online s = [];
   show_completed=s.shown = All || s.shown = Completed;show_closed=archived s <> []}
let unique (r:request) (x y:screen)
  : Lemma (requires valid r x /\ valid r y) (ensures x == y) = ()

let action_codec : codec action = {
  shape=record_of [("availability",Browse.opt text.shape);("stage",Browse.opt text.shape);
    ("query",Browse.opt text.shape);("reload",Browse.opt history.shape)] [];
  encode=(fun a -> JObj [
    ("availability",(match a with Availability mode -> JStr (title_of mode) | _ -> JNull));
    ("stage",(match a with Stage name -> JStr name | _ -> JNull));
    ("query",(match a with SearchFor q -> JStr q | _ -> JNull));
    ("reload",(match a with Reload d -> history.encode d | _ -> JNull))])
}
let input : codec request = {
  shape=record_of [("initial",history.shape);("actions",array_of action_codec.shape)] [];
  encode=(fun r -> JObj [("initial",history.encode r.initial);("actions",arr action_codec.encode r.actions)])
}
let output : codec screen = {
  shape=record_of [("availability",text.shape);("stage",text.shape);("query",text.shape);("menu",array_of text.shape);
    ("offline",array_of text.shape);("online",array_of text.shape);("finished",array_of text.shape);
    ("closed",array_of text.shape);("emptyProgress",boolean.shape);("showCompleted",boolean.shape);("showClosed",boolean.shape)] [];
  encode=(fun y -> JObj [("availability",JStr y.availability);("stage",JStr y.selected);("query",JStr y.text_value);
    ("menu",arr JStr y.menu);("offline",arr JStr y.offline_rows);("online",arr JStr y.online_rows);
    ("finished",arr JStr y.finished);("closed",arr JStr y.closed_rows);("emptyProgress",JBool y.empty_progress);
    ("showCompleted",JBool y.show_completed);("showClosed",JBool y.show_closed)])
}
let request_for (actions:list action) = {initial=delivered;actions}
let refreshed = {delivered with completed=[{done_work with title="New entry";labels=["Routine";"Main"]};prior]}
let renewed = request_for [SearchFor "main";Availability Completed;Stage "Service";Reload refreshed]
let only_closed = request_for [Availability Completed;Stage "Closed"]
let cases = [
  ("defaults",request_for []);("offline",request_for [Availability Offline]);
  ("online",request_for [Availability Online]);("completed",request_for [Availability Completed]);
  ("closed-alone",only_closed);("exact-stage",request_for [Stage "Opening"]);
  ("menu-before-filter",request_for [Stage "Checking";Availability Offline]);
  ("trimmed-metadata",request_for [SearchFor " \t CaB\n"]);
  ("blank",request_for [SearchFor "empty";SearchFor " \n"]);
  ("title",request_for [SearchFor "ETa"]);("stage-text",request_for [SearchFor "oPeN"]);
  ("witness",request_for [SearchFor "AUTHOR-WF-3"]);
  ("no-combined-metadata",request_for [SearchFor "Routine Main"]);
  ("missing",request_for [SearchFor "missing"]);("refresh",renewed);
  ("clear-stage",request_for [Availability Completed;SearchFor "MAIN";Stage "Closed";Stage ""]);
  ("clear-availability",request_for [Stage "Opening";Availability Offline;SearchFor "Cab";Availability All]);
  ("clear-search",request_for [Availability Online;SearchFor "Beta";Stage "Opening";SearchFor ""]);
  ("empty-stage",{initial={delivered with online=[{History.online with phase=""}]};actions=[]})]
let mode (a:scope) (r:request) = (current_settings r).shown = a
let spec : specification request screen = {
  title="historyFilters";extent="Production history filter predicates, sections and menu, including reload under an active intersection. ASCII text and whitespace.";
  input=input;output=output;valid=valid;answer=answer;unique=unique;
  controls=[
    ("unfiltered sorted menu",(answer (request_for [])).menu = ["Checking";"Closed";"Opening";"Service"]);
    ("closed is not completed",(answer only_closed).finished=[] && (answer only_closed).show_completed &&
      (answer only_closed).closed_rows=[prior.title]);
    ("replacement under intersection",(answer renewed).finished=["New entry"] && not (answer renewed).show_closed)];
  fixtures=cases
}

(* Filter combinations use the strongest active restriction for the row
   comparison. Independently compare controls, menu and group visibility. *)
let changed (r:request) = r.actions <> []
let replaced (r:request) = L.existsb (fun a -> match a with Reload _ -> true | _ -> false) r.actions
let staged (r:request) = (current_settings r).stage <> ""
let searching (r:request) = (current_settings r).query <> ""
let spaced (r:request) =
  let q = (current_settings r).query in
  Search.trimmed q <> FStar.String.list_of_string (FStar.String.lowercase q)
let narrowed (r:request) = staged r || searching r || replaced r
let progress (r:request) (o:screen) =
  let s = current_settings r in
  o.offline_rows=offline s && o.online_rows=online s && o.finished=finished s
let controls_match (r:request) (o:screen) =
  let s = current_settings r in
  o.availability=title_of s.shown && o.selected=s.stage && o.text_value=s.query
let expected_rows (r:request) (o:screen) = narrowed r || progress r o
(* Observe only the changed in-progress and completed groups in these
   counterexamples. Closed has its own independent visibility obligation. *)
let rows_from (s:settings) (o:screen) =
  let stale = {o with offline_rows=offline s;online_rows=online s;finished=finished s} in
  if stale <> o then stale else {o with offline_rows=current.title::o.offline_rows}
let omit_stage (r:request) (o:screen) = rows_from {(current_settings r) with stage=""} o
let omit_query (r:request) (o:screen) = rows_from {(current_settings r) with query=""} o
let unchanged_data (r:request) (o:screen) = rows_from {(current_settings r) with data=r.initial} o
let laws : list (clause request screen) = [
  {requirement=Ears.r_3_6_8;enabled=(fun _ -> true);
   holds=(fun r o -> o.closed_rows=archived (current_settings r));
   violate=(fun _ o -> {o with closed_rows="Another inspection"::o.closed_rows})};
  {requirement=Ears.r_3_8_1;enabled=(fun r -> not (changed r));
   holds=(fun r o -> controls_match r o && (not (mode All r) || expected_rows r o));
   violate=(fun _ o -> {o with selected="Opening"})};
  {requirement=Ears.r_3_8_2;enabled=(fun r -> mode Offline r && not (narrowed r));
   holds=progress;violate=(fun _ o -> {o with online_rows=[History.online.title]})};
  {requirement=Ears.r_3_8_3;enabled=(fun r -> mode Online r && not (narrowed r));
   holds=progress;violate=(fun _ o -> {o with offline_rows=[current.title]})};
  {requirement=Ears.r_3_8_4;enabled=(fun r -> mode Completed r && not (narrowed r));
   holds=progress;violate=(fun _ o -> {o with offline_rows=[current.title]})};
  {requirement=Ears.r_3_8_5;enabled=(fun _ -> true);
   holds=(fun r o -> o.menu=menu (current_settings r));violate=(fun _ o -> {o with menu=""::o.menu})};
  {requirement=Ears.r_3_8_6;enabled=(fun r -> staged r && not (replaced r));
   holds=progress;violate=omit_stage};
  {requirement=Ears.r_3_8_7;enabled=(fun r -> searching r && spaced r && not (staged r || replaced r));
   holds=progress;violate=omit_query};
  {requirement=Ears.r_3_8_8;enabled=(fun r -> searching r && not (spaced r || staged r || replaced r));
   holds=progress;violate=omit_query};
  {requirement=Ears.r_3_8_9;enabled=changed;
   holds=(fun r o -> controls_match r o && (not (mode All r) || expected_rows r o));
   violate=(fun _ o -> if o.text_value<>"" then {o with text_value=""}
     else if o.selected<>"" then {o with selected=""} else {o with availability=title_of All})};
  {requirement=Ears.r_3_8_10;enabled=replaced;holds=progress;violate=unchanged_data};
  {requirement=Ears.r_3_8_11;enabled=(fun _ -> true);
   holds=(fun r o -> let s = current_settings r in
     o.empty_progress=(s.shown <> Completed && offline s=[] && online s=[]));
   violate=(fun _ o -> {o with empty_progress=not o.empty_progress})};
  {requirement=Ears.r_3_8_12;enabled=(fun _ -> true);
   holds=(fun r o -> o.show_completed=(mode All r || mode Completed r));
   violate=(fun _ o -> {o with show_completed=not o.show_completed})};
  {requirement=Ears.r_3_8_13;enabled=(fun _ -> true);
   holds=(fun r o -> o.show_closed=(archived (current_settings r) <> []));
   violate=(fun _ o -> {o with show_closed=not o.show_closed})}
]
module T = FStar.Tactics
let complete (r:request) (o:screen) : Lemma (requires clauses_hold laws r o) (ensures valid r o) =
  expand_tests laws r o;
  assert (each_test laws r o ==> valid r o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (r:request) : Lemma (ensures clauses_hold laws r (answer r)) =
  expand_tests laws r (answer r);
  assert (each_test laws r (answer r)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer]]; T.smt ())
let projection = distinguish spec laws complete consistent
