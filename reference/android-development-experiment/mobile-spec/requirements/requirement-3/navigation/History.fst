module History
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

(* Delivered records have independent list titles, full paths, selection
   coordinates and captions. A loading header must use the captured shell. *)
type item = {workflow:string;title:string;phase:string;local:bool;closed:bool;
  labels:list string;path:list Browse.choice;coordinates:list Browse.step;
  navigator:string;witness:string;created_at:option string;request:string;requires_fork:bool}
type delivery = {offline:list item;online:list item;completed:list item}
type query_state = {show_remote:bool;history:delivery;taps:list item;withdraw_last:bool;load_error:bool;action_error:bool}
type destination = {id:string;closed_view:bool;heading:string;subtitle:string;navigator_id:string;join:bool}
type result = {labels:list string;phases:list string;archived:list bool;details:list (list string);
  current_header:list destination;opened:list destination;load_issue:bool;action_issue:bool}

let route (workflow unit vehicle area phase:string) (local closed:bool) : item =
  let path : list Browse.choice =
    [{Browse.key="root";label="Depot"};{Browse.key="family";label="Group"};{Browse.key=unit;label=unit};{Browse.key=vehicle;label=vehicle}] in
  let labels = ["Routine";area] in
  let coordinates = [
    Browse.filled "Regime" "routine" "Routine" true;Browse.filled "Area" area area false;
    Browse.filled "Project" "root" "Depot" true;Browse.filled "Family" "family" "Group" true;
    Browse.filled "Unit" unit unit false;Browse.filled "Vehicle" vehicle vehicle false] in
  {workflow;title="Group · " ^ unit ^ " · " ^ vehicle;phase;local;closed;labels;path;coordinates;
   navigator=vehicle;witness="author-" ^ workflow;created_at=Some "2026-01-01T12:00:00Z";
   request="request-" ^ workflow;requires_fork=not (local || closed)}
let current = route "wf-1" "Alpha" "Left" "Main" "Opening" true false
let online = route "wf-2" "Alpha" "Left" "Cab" "Opening" false false
let done_work = route "wf-3" "Beta" "Right" "Cab" "Service" true false
let prior = route "wf-1" "Alpha" "Left" "Main" "Closed" true true
let contributed = route "wf-4" "Beta" "Right" "Main" "Checking" false false
let delivered = {offline=[current];online=[online];completed=[done_work;contributed;prior]}

let target (e:item) : destination =
  {id=e.workflow;closed_view=e.closed;
   heading=String.concat " · " (L.map (fun (c:Browse.choice) -> c.label) e.path);
   subtitle=String.concat " · " e.labels;navigator_id=e.navigator;join=e.requires_fork}
let metadata (e:item) =
  let moment = match e.created_at with Some t -> "instant " ^ t | None -> "initialising..." in
  e.labels @ [moment] @ (if e.witness = "" then [] else [e.witness])
let offered (s:query_state) =
  s.history.offline @ s.history.online @ L.filter (fun e -> e.local || (s.show_remote && not e.closed)) s.history.completed
let displayed (s:query_state) =
  match L.rev s.taps with
  | h::_ -> if s.withdraw_last then L.filter (fun e -> e <> h) (offered s) else offered s
  | _ -> offered s
let chosen (s:query_state) =
  if not s.withdraw_last then s.taps else
  match L.rev s.taps with [] -> [] | _::rest -> L.rev rest
let header (s:query_state) = match L.rev (chosen s) with
  | [] -> []
  | h::_ -> [target h]
let valid (s:query_state) (r:result) =
  let visible = displayed s in
  r.labels = L.map (fun e -> e.title) visible &&
  r.phases = L.map (fun e -> e.phase) visible &&
  r.archived = L.map (fun e -> e.closed) visible &&
  r.details = L.map metadata visible &&
  r.load_issue = (s.load_error && not s.withdraw_last) &&
  r.action_issue = (s.action_error && chosen s = []) &&
  r.current_header = header s && r.opened = L.map target (chosen s)
let answer (s:query_state) : r:result{valid s r} =
  let visible = displayed s in
  {labels=L.map (fun e -> e.title) visible;phases=L.map (fun e -> e.phase) visible;
   archived=L.map (fun e -> e.closed) visible;details=L.map metadata visible;
   current_header=header s;opened=L.map target (chosen s);load_issue=s.load_error && not s.withdraw_last;
   action_issue=s.action_error && chosen s = []}
let unique (s:query_state) (a b:result) :
  Lemma (requires valid s a /\ valid s b) (ensures a == b) = ()

let source : codec item = {
  shape=record_of [("workflow",text.shape);("title",text.shape);("phase",text.shape);
    ("local",boolean.shape);("closed",boolean.shape);("labels",array_of text.shape);
    ("path",array_of Browse.item.shape);("coordinates",array_of Browse.coordinate.shape);
    ("navigator",text.shape);("witness",text.shape);("createdAt",Browse.opt text.shape);
    ("request",text.shape);("requiresFork",boolean.shape)] [];
  encode=(fun (i:item) -> JObj [("workflow",JStr i.workflow);("title",JStr i.title);
    ("phase",JStr i.phase);("local",JBool i.local);("closed",JBool i.closed);
    ("labels",arr JStr i.labels);("path",arr Browse.item.encode i.path);("coordinates",arr Browse.coordinate.encode i.coordinates);
    ("navigator",JStr i.navigator);("witness",JStr i.witness);("createdAt",(match i.created_at with Some t -> JStr t | None -> JNull));
    ("request",JStr i.request);("requiresFork",JBool i.requires_fork)])
}
let history : codec delivery = {
  shape=record_of [("offline",array_of source.shape);("online",array_of source.shape);("completed",array_of source.shape)] [];
  encode=(fun (d:delivery) -> JObj [("offline",arr source.encode d.offline);("online",arr source.encode d.online);
    ("completed",arr source.encode d.completed)])
}
let rec index_of (needle:item) (xs:list item) : Tot nat (decreases xs) =
  match xs with [] -> 0 | h::rest -> if h = needle then 0 else 1 + index_of needle rest
let input : codec query_state = {
  shape=record_of [("showRemote",boolean.shape);("history",history.shape);("taps",array_of integer.shape);
    ("withdrawLast",boolean.shape);("loadError",boolean.shape);("actionError",boolean.shape)] [];
  encode=(fun s -> JObj [("showRemote",JBool s.show_remote);("history",history.encode s.history);
    ("taps",arr (fun e -> JInt (index_of e (offered s))) s.taps);
    ("withdrawLast",JBool s.withdraw_last);("loadError",JBool s.load_error);("actionError",JBool s.action_error)])
}
let arrival : codec destination = {
  shape=record_of [("workflow",text.shape);("closed",boolean.shape);("title",text.shape);("subtitle",text.shape);
    ("navigator",text.shape);("requiresFork",boolean.shape)] [];
  encode=(fun d -> JObj [("workflow",JStr d.id);("closed",JBool d.closed_view);
    ("title",JStr d.heading);("subtitle",JStr d.subtitle);("navigator",JStr d.navigator_id);("requiresFork",JBool d.join)])
}
let output : codec result = {
  shape=record_of [("labels",array_of text.shape);("phases",array_of text.shape);
    ("archived",array_of boolean.shape);("details",array_of (array_of text.shape));
    ("currentHeader",array_of arrival.shape);("opened",array_of arrival.shape);("loadIssue",boolean.shape);("actionIssue",boolean.shape)] [];
  encode=(fun r -> JObj [("labels",arr JStr r.labels);("phases",arr JStr r.phases);
    ("archived",arr JBool r.archived);("details",arr (arr JStr) r.details);
    ("currentHeader",arr arrival.encode r.current_header);("opened",arr arrival.encode r.opened);("loadIssue",JBool r.load_issue);("actionIssue",JBool r.action_issue)])
}
let ordinary (taps:list item) : query_state =
  {history=delivered;show_remote=true;taps;withdraw_last=false;load_error=false;action_error=false}
let both = {(ordinary []) with load_error=true;action_error=true}
let histories = [
  ("rows",ordinary []);("offline",ordinary [current]);("online",ordinary [online]);
  ("local-completed",ordinary [done_work]);("closed",ordinary [prior]);
  ("current-to-closed",ordinary [current;prior]);("closed-to-current",ordinary [prior;current]);
  ("same-vehicle-other-view",ordinary [current;online]);
  ("vanished-closed",{(ordinary [current;prior]) with withdraw_last=true});
  ("vanished-current",{(ordinary [prior;current]) with withdraw_last=true});
  ("separate-errors",both);("select-after-errors",{both with taps=[done_work]})]
let cases = ("remote-completed",ordinary [contributed]) ::
  L.concatMap (fun (id,s) -> [(id ^ "-include",s);(id ^ "-exclude",{s with show_remote=false})]) histories
let tap (s:query_state) = chosen s <> []

let spec : specification query_state result = {
  title="historyNavigation";
  extent="Delivered history, per-view metadata, stale row actions and captured target shells through the workspace owner's loading state.";
  input=input;output=output;valid=valid;answer=answer;unique=unique;
  controls=[
    ("same workflow, two evidence views",current.workflow = prior.workflow && not current.closed && prior.closed);
    ("hidden remote leaves all local evidence",displayed {(ordinary []) with show_remote=false} = [current;online;done_work;prior]);
    ("a captured shell has a longer path than the row",current.title <> (target current).heading);
    ("every tap was once available",L.for_all (fun (_,s) -> L.for_all (fun e -> L.mem e (offered s)) s.taps) cases)];
  fixtures=cases
}

(* Requests and retained route are different observations. Failed stale taps
   may change neither. A second accepted tap must replace the visible route. *)
let multiple (s:query_state) = L.length (chosen s) > 1
let opened (s:query_state) (r:result) = r.opened = L.map target (chosen s)
let wrong_destination (_:query_state) (r:result) =
  {r with opened=(match r.opened with [] -> [target online] | _::rest -> rest)}
let laws : list (clause query_state result) = [
  {requirement=Ears.r_3_6_4;enabled=(fun _ -> true);
   holds=(fun s r -> r.archived=L.map (fun e -> e.closed) (displayed s) &&
                     r.phases=L.map (fun e -> e.phase) (displayed s));
   violate=(fun _ r -> {r with archived=L.map (fun closed -> not closed) r.archived})};
  {requirement=Ears.r_3_6_7;enabled=(fun _ -> true);
   holds=(fun s r -> r.labels=L.map (fun e -> e.title) (displayed s));
   violate=(fun s r -> let other = displayed {s with show_remote=not s.show_remote} in
     {r with labels=L.map (fun e -> e.title) other})};
  {requirement=Ears.r_3_6_11;enabled=(fun _ -> true);
   holds=(fun s r -> r.load_issue=(s.load_error && not s.withdraw_last) &&
     (tap s || r.action_issue=(s.action_error && chosen s=[])));
   violate=(fun _ r -> {r with load_issue=not r.load_issue})};
  {requirement=Ears.r_3_7_2;enabled=(fun _ -> true);
   holds=(fun s r -> r.details=L.map metadata (displayed s));
   violate=(fun s r -> {r with details=L.map (fun e -> metadata {e with labels=[]}) (displayed s)})};
  {requirement=Ears.r_3_10_1;enabled=(fun s -> s.withdraw_last);
   holds=(fun s r -> opened s r && r.current_header=header s);
   violate=(fun s r -> {r with opened=L.map target s.taps})};
  {requirement=Ears.r_3_10_3;enabled=(fun s -> not s.withdraw_last);
   holds=opened;violate=wrong_destination};
  {requirement=Ears.r_3_10_6;enabled=tap;
   holds=(fun _ r -> not r.action_issue);
   violate=(fun _ r -> {r with action_issue=true})};
  {requirement=Ears.r_3_11_1;enabled=(fun s -> not (s.withdraw_last || multiple s));
   holds=(fun s r -> r.current_header=header s);
   violate=(fun _ r -> {r with current_header=(match r.current_header with [] -> [target current] | d::_ -> [{d with heading="Unknown inspection"}])})};
  {requirement=Ears.r_4_1_3;enabled=(fun s -> multiple s && not s.withdraw_last);
   holds=(fun s r -> r.current_header=header s);
   violate=(fun s r -> {r with current_header=(match chosen s with
     | [] -> [] | e::_ -> [target e])})}
]
module T = FStar.Tactics
let complete (r:query_state) (o:result) : Lemma (requires clauses_hold laws r o) (ensures valid r o) =
  expand_tests laws r o;
  assert (each_test laws r o ==> valid r o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (r:query_state) : Lemma (ensures clauses_hold laws r (answer r)) =
  expand_tests laws r (answer r);
  assert (each_test laws r (answer r)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer]]; T.smt ())
let projection = distinguish spec laws complete consistent
