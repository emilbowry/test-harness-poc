module Removal
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

(* Each candidate is a concrete delivered current or closed row. The first
   row identifies the worker's choice, independent of the visible sort order.
   A replacement arrives while confirmation is pending. The post-close
   response is a separate delivery at the LocalData boundary. *)
type row = {entry:History.item;saved:list string}
type gesture = | Reveal | Select | Cancel | Confirm
type request = {selected:row;others:list row;replacement:option (list row);
                delivered:list row;gesture:gesture;fault:string;query:string}
type address = {workflow:string;archived:bool}
type visible = {label:string;closed:bool;drafts:bool}
type result = {menu:list string;full_swipe:bool;immediate:bool;prompt:list string;
               chosen:list address;before:nat;calls:list address;reloads:nat;
               remaining:list visible;issue:string;load_issue:string}

let key (r:row) = {workflow=r.entry.workflow;archived=r.entry.closed}
let closed (r:request) = r.selected.entry.closed
let offered (r:request) = if closed r then ["Remove Local Copy"]
                         else if r.selected.saved <> [] then ["Clear Saved"] else []
let prompted (r:request) = r.gesture <> Reveal && offered r <> []
let question (r:request) =
  let title = r.selected.entry.title in
  if not (prompted r) then [] else if closed r then
    ["Remove downloaded work?";"Remove the local copy of " ^ title ^
     " from this device? This does not delete server records.";"Remove Local Copy"]
  else ["Clear all saved drafts?";"Clear saved drafts in " ^ title ^
        "? Submitted contributions and the downloaded workflow remain.";"Clear Saved"]
let focus (r:request) = if prompted r then [key r.selected] else []
let latest (r:request) = match r.replacement with None -> r.selected::r.others | Some rows -> rows
let present (r:request) =
  L.existsb (fun e -> key e = key r.selected && e.entry.local) (latest r)
let committed (r:request) = prompted r && r.gesture=Confirm
let submitted (r:request) = committed r && present r
let success (r:request) = submitted r && r.fault=""
let calls (r:request) = if submitted r then [key r.selected] else []
let reloads (r:request) : nat = if success r then 1 else 0
let issue (r:request) = if submitted r then r.fault else ""
let view (r:request) =
  let all = if success r then r.delivered else latest r in
  let shown = L.filter (fun e -> Search.matches r.query e.entry.title) all in
  L.map (fun e -> {label=e.entry.title;closed=e.entry.closed;drafts=e.saved<>[]})
    (L.filter (fun e -> not e.entry.closed) shown @ L.filter (fun e -> e.entry.closed) shown)
let result_ok (r:request) (o:result) =
  o.calls=calls r && o.reloads=reloads r && o.remaining=view r && o.issue=issue r && o.load_issue=""
let valid (r:request) (o:result) =
  o.menu=offered r && not o.full_swipe && not o.immediate && o.before=0 &&
  o.prompt=question r && o.chosen=focus r && result_ok r o
let answer (r:request) : o:result{valid r o} =
  {menu=offered r;full_swipe=false;immediate=false;prompt=question r;chosen=focus r;
   before=0;calls=calls r;reloads=reloads r;remaining=view r;issue=issue r;load_issue=""}
let unique (r:request) (a b:result) : Lemma (requires valid r a /\ valid r b) (ensures a == b) = ()

let row_codec : codec row = {
  shape=record_of [("entry",History.source.shape);("saved",array_of text.shape)] [];
  encode=(fun e -> JObj [("entry",History.source.encode e.entry);("saved",arr JStr e.saved)])}
let command (v:gesture) = match v with
  | Reveal -> "reveal" | Select -> "select" | Cancel -> "cancel" | Confirm -> "confirm"
let input : codec request = {
  shape=record_of [("initial",array_of row_codec.shape);("replacement",Browse.opt (array_of row_codec.shape));
   ("delivered",array_of row_codec.shape);("gesture",text.shape);("fault",text.shape);("query",text.shape)] [];
  encode=(fun r -> JObj [("initial",arr row_codec.encode (r.selected::r.others));
    ("replacement",(match r.replacement with None -> JNull | Some xs -> arr row_codec.encode xs));
    ("delivered",arr row_codec.encode r.delivered);("gesture",JStr (command r.gesture));
    ("fault",JStr r.fault);("query",JStr r.query)])}
let identity : codec address = {
  shape=record_of [("workflow",text.shape);("closed",boolean.shape)] [];
  encode=(fun e -> JObj [("workflow",JStr e.workflow);("closed",JBool e.archived)])}
let item : codec visible = {
  shape=record_of [("title",text.shape);("closed",boolean.shape);("drafts",boolean.shape)] [];
  encode=(fun e -> JObj [("title",JStr e.label);("closed",JBool e.closed);("drafts",JBool e.drafts)])}
let output : codec result = {
  shape=record_of [("menu",array_of text.shape);("fullSwipe",boolean.shape);("immediate",boolean.shape);
    ("prompt",array_of text.shape);("chosen",array_of identity.shape);("before",integer.shape);
    ("calls",array_of identity.shape);("reloads",integer.shape);("remaining",array_of item.shape);
    ("issue",text.shape);("loadIssue",text.shape)] [];
  encode=(fun o -> JObj [("menu",arr JStr o.menu);("fullSwipe",JBool o.full_swipe);("immediate",JBool o.immediate);
    ("prompt",arr JStr o.prompt);("chosen",arr identity.encode o.chosen);("before",JInt o.before);
    ("calls",arr identity.encode o.calls);("reloads",JInt o.reloads);("remaining",arr item.encode o.remaining);
    ("issue",JStr o.issue);("loadIssue",JStr o.load_issue)])}

let live = {entry=History.current;saved=["outlet";"fitting"]}
let cleared = {live with saved=[]}
let archived = {entry=History.prior;saved=[]}
let other = {entry=History.route "wf-5" "Beta" "Right" "Cab" "Opening" true false;saved=["pipe"]}
let clear = {selected=live;others=[other;archived];replacement=None;delivered=[cleared;other;archived];
             gesture=Confirm;fault="";query=""}
let remove = {clear with selected=archived;others=[live;other];delivered=[live;other]}
let stale = {remove with replacement=Some [live;other]}
let scoped (r:request) = [
  ("offer",{r with gesture=Reveal});("ask",{r with gesture=Select});("cancel",{r with gesture=Cancel});
  ("confirm",r);("filtered",{r with query="Alpha"});
  ("disappeared",{r with replacement=Some [other]});
  ("io-error",{r with fault="Local cleanup unavailable"})]
let fixtures =
  L.map (fun (n,x) -> ("current/" ^ n,x)) (scoped clear) @
  L.map (fun (n,x) -> ("closed/" ^ n,x)) (scoped remove) @
  [("no-drafts",{clear with selected=cleared;gesture=Reveal});
   ("changed-to-closed",{clear with replacement=Some [other;archived]});
   ("reopened",stale);("closed-on-its-own",{remove with others=[];delivered=[]})]
let spec : specification request result = {
  title="historyRemoval";extent="Frozen row actions and confirmation callbacks through the history feature. LocalData records actual close requests and supplies history or a failure. No device or remote deletion.";
  input=input;output=output;valid=valid;answer=answer;unique=unique;
  controls=[
    ("same identifier, independent views",live.entry.workflow=archived.entry.workflow && key live<>key archived);
    ("cancel never reaches close",calls {remove with gesture=Cancel}=[]);
    ("reopening invalidates the original confirmation",calls stale=[] && reloads stale=0);
    ("clear and remove address different evidence",calls clear<>calls remove)];
  fixtures=fixtures}
let mistaken (r:request) (o:result) = {o with calls=[key r.selected]}
let laws : list (clause request result) = [
  {requirement=Ears.r_3_15_1;enabled=(fun r -> not (closed r));
   holds=(fun r o -> o.menu=offered r);violate=(fun _ o -> {o with menu=(if o.menu=[] then ["Clear Saved"] else [])})};
  {requirement=Ears.r_3_15_2;enabled=closed;
   holds=(fun r o -> o.menu=offered r);violate=(fun _ o -> {o with menu=[]})};
  {requirement=Ears.r_3_15_3;enabled=prompted;
   holds=(fun r o -> o.prompt=question r && o.chosen=focus r && o.before=0 &&
     (r.gesture<>Select || result_ok r o));violate=(fun _ o -> {o with prompt=[]})};
  {requirement=Ears.r_3_15_4;enabled=(fun r -> prompted r && r.gesture=Cancel);
   holds=result_ok;violate=mistaken};
  {requirement=Ears.r_3_15_5;enabled=(fun r -> committed r && not (present r));
   holds=result_ok;violate=mistaken};
  {requirement=Ears.r_3_15_10;enabled=success;holds=result_ok;
   violate=(fun _ o -> {o with reloads=0})};
  {requirement=Ears.r_3_15_11;enabled=(fun r -> submitted r && not (success r));holds=result_ok;
   violate=(fun _ o -> {o with issue=""})};
  {requirement=Ears.r_3_15_13;enabled=(fun _ -> true);
   holds=(fun r o -> not o.full_swipe && not o.immediate &&
     (prompted r || (o.prompt=question r && o.chosen=focus r && o.before=0 && result_ok r o)));
   violate=(fun _ o -> {o with full_swipe=true})}
]
module T = FStar.Tactics
let complete (r:request) (o:result) : Lemma (requires clauses_hold laws r o) (ensures valid r o) =
  expand_tests laws r o;
  assert (each_test laws r o ==> valid r o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (r:request) : Lemma (ensures clauses_hold laws r (answer r)) =
  expand_tests laws r (answer r);
  assert (each_test laws r (answer r)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer]]; T.smt ())
let projection = distinguish spec laws complete consistent
