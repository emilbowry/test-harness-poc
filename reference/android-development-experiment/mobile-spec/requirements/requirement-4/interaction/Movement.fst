module Movement
open Conformance
module L = FStar.List.Tot

(* A response belongs to the request that caused it even when a later
   request revisits the very same vehicle. Arrival order is independent. *)
type access = | Writable | JoinNeeded | BrowseOnly | Restricted
type mode = | Create | Edit
type event = | Pick : mode -> event | Request : string -> event
            | Arrive : nat -> string -> access -> event | Failed : nat -> event
type state = { shown:string; rights:access; preference:mode; awaiting:option string;
               ticket:nat; problem:bool }
let initial = {shown="A";rights=Writable;preference=Create;awaiting=None;ticket=0;problem=false}
let selector (s:state) = s.rights = Writable || s.rights = JoinNeeded
let next (s:state) (e:event) = match e with
  | Pick p -> if selector s then {s with preference=p} else s
  | Request id ->
    if s.awaiting = Some id then s else
    {s with awaiting=(if id = s.shown then None else Some id);ticket=s.ticket+1;problem=false}
  | Arrive n id a ->
    if n <> s.ticket || s.awaiting <> Some id then s
    else {s with shown=id;rights=a;awaiting=None;problem=false}
  | Failed n -> if n <> s.ticket then s else {s with awaiting=None;problem=true}
type screen = { title:string; context:string; toggle:bool; mode:mode; error:bool }
let visible (s:state) (o:screen) =
  o.title = "Fleet · Unit · " ^ s.shown && o.context = "Routine · Inside" &&
  o.toggle = selector s && o.mode = (if selector s then s.preference else Edit) && o.error = s.problem
let view (s:state) : o:screen{visible s o} = {
  title="Fleet · Unit · " ^ s.shown;context="Routine · Inside";toggle=(s.rights = Writable || s.rights = JoinNeeded);
  mode=if s.rights = Restricted || s.rights = BrowseOnly then Edit else s.preference;error=s.problem}
let rec matches (s:state) (actions:list event) (screens:list screen) : Tot bool (decreases actions) =
  match actions,screens with
  | [],[o] -> visible s o
  | e::es,o::os -> visible s o && matches (next s e) es os
  | _ -> false
let rec run (s:state) (es:list event) : Tot (os:list screen{matches s es os}) (decreases es) =
  match es with [] -> [view s] | e::rest -> view s :: run (next s e) rest
let rec only (s:state) (es:list event) (x y:list screen) :
  Lemma (requires (matches s es x /\ matches s es y)) (ensures (x == y)) (decreases es) =
  match es,x,y with
  | e::rest,_::xs,_::ys -> only (next s e) rest xs ys
  | _ -> ()
let command : codec event = {
  shape=record_of [("action",text.shape);("vehicle",text.shape);("request",integer.shape);
    ("createEdit",boolean.shape);("browse",boolean.shape);("join",boolean.shape)] [];
  encode=(fun e ->
    let (verb,id,n,a) = match e with
      | Pick Create -> "create","",0,Restricted | Pick Edit -> "edit","",0,Restricted
      | Request id -> "select",id,0,Restricted | Failed i -> "failed","",i,Restricted
      | Arrive i id a -> "arrived",id,i,a in
    JObj [("action",JStr verb);("vehicle",JStr id);("request",JInt n);
      ("createEdit",JBool (a <> Restricted));("browse",JBool (a = BrowseOnly));("join",JBool (a = JoinNeeded))])
}
let display : codec screen = {
  shape=record_of [("title",text.shape);("context",text.shape);("toggle",boolean.shape);
    ("mode",text.shape);("error",boolean.shape)] [];
  encode=(fun v -> JObj [("title",JStr v.title);("context",JStr v.context);("toggle",JBool v.toggle);
    ("mode",JStr (if v.mode = Create then "create" else "edit"));("error",JBool v.error)])
}
let b = Request "B"
let c = Request "C"
let first = Arrive 1 "B" Writable
let again = [b;c;b;first;Failed 2;Arrive 3 "B" JoinNeeded]
let tour (access:access) = [b;Arrive 1 "B" access;c;Arrive 2 "C" Writable]
let spec : specification (list event) (list screen) = {
  title="vehicleSelection";extent="Initial surface, retained mode and visible title after each request and supplied response, including superseded requests";
  input=vector command;output=vector display;
  valid=matches initial;answer=run initial;unique=only initial;
  fixtures=[("select",[b;first]);("duplicate",[b;b;first]);("cancel",[b;Request "A";first]);
    ("return",again);("retry",[b;Failed 1;c;Arrive 2 "C" Writable]);
    ("superseded",[b;c;Arrive 2 "C" Writable;first]);("browse",tour BrowseOnly);
    ("withheld",tour Restricted);
    ("suppressed-browse-pick",[b;Arrive 1 "B" BrowseOnly;Pick Edit;c;Arrive 2 "C" Writable]);
    ("suppressed-restricted-pick",[b;Arrive 1 "B" Restricted;Pick Edit;c;Arrive 2 "C" Writable]);("join",tour JoinNeeded);
    ("edit",Pick Edit::tour BrowseOnly);("restore",Pick Edit::Pick Create::tour Restricted)];
  controls=[("late delivery cannot replace a later request",
      (let s = next (next initial b) c in next s first = s));
    ("a hidden selector cannot erase Create",(let s = next (next initial b) (Arrive 1 "B" BrowseOnly) in
      (view s).mode = Edit && s.preference = Create));
    ("wrong mode rejected",not (matches initial [] [{(view initial) with mode=Edit}]))]
}

(* Each switch class observes the whole title and failure trace following
   the initial frame, so an intermediate replacement cannot pass on recovery. *)
type schedule = | Single | Duplicate | Cancelled | Replaced | Revisited | Issue
let classify (s:state) (e:event) (prior:schedule) =
  match e with
  | Request id -> (match s.awaiting with
      | None -> prior
      | Some pending -> if pending = id then Duplicate else if s.shown = id then Cancelled else Replaced)
  | Arrive n id _ -> if n <> s.ticket && s.awaiting = Some id then Revisited else prior
  | Failed n -> if n = s.ticket then Issue else prior
  | _ -> prior
let rec timing (s:state) (es:list event) (prior:schedule) : Tot schedule (decreases es) =
  match es with [] -> prior | e::rest -> timing (next s e) rest (classify s e prior)
let schedule_of (es:list event) = timing initial es Single

(* The pointwise proof below works for every event list and observation,
   including a trace that stops early or adds spurious frames. *)
type aspect = | Navigation | Context | Selector | Preference
let check (a:aspect) (s:state) (o:screen) =
  match a with
  | Navigation -> o.title = "Fleet · Unit · " ^ s.shown && o.error = s.problem
  | Context -> o.context = "Routine · Inside"
  | Selector -> o.toggle = selector s
  | Preference -> o.mode = (if selector s then s.preference else Edit)
let rec column (a:aspect) (s:state) (es:list event) (os:list screen) : Tot bool (decreases es) =
  match es,os with
  | [],[o] -> check a s o
  | e::rest,o::tail -> check a s o && column a (next s e) rest tail
  | _ -> false
let columns (s:state) (es:list event) (os:list screen) =
  column Navigation s es os && column Context s es os &&
  column Selector s es os && column Preference s es os
let rec columns_exact (s:state) (es:list event) (os:list screen) :
  Lemma (requires (columns s es os)) (ensures (matches s es os)) (decreases es) =
  match es,os with
  | [],[_] -> ()
  | e::rest,_::tail -> columns_exact (next s e) rest tail
  | _ -> ()
let after (a:aspect) (es:list event) (os:list screen) =
  match es,os with
  | [],[_] -> true
  | e::rest,_::tail -> column a (next initial e) rest tail
  | _ -> false
let first_frame (a:aspect) (es:list event) (os:list screen) =
  match os with [] -> false | o::_ -> check a initial o
let stitch (a:aspect) (es:list event) (os:list screen) :
  Lemma (requires (first_frame a es os /\ after a es os)) (ensures (column a initial es os)) =
  match es,os with [],[_] -> () | _::_,_::_ -> () | _ -> ()
let change_first (f:screen -> Tot screen) (_:list event) (os:list screen) =
  match os with [] -> [] | o::rest -> f o::rest
let change_next (f:screen -> Tot screen) (es:list event) (os:list screen) =
  match os with [] -> [] | o::rest -> o::change_first f es rest
let wrong_title (v:screen) = {v with title="elsewhere"}
let wrong_mode (v:screen) = {v with mode=if v.mode=Edit then Create else Edit}
let wrong_toggle (v:screen) = {v with toggle=not v.toggle}
let shows (a:access) (xs:list event) =
  L.existsb (function Arrive _ _ g -> g = a | _ -> false) xs
let rec chose (s:state) (es:list event) : Tot bool (decreases es) =
  match es with [] -> false | Pick _::rest -> selector s || chose s rest | e::rest -> chose (next s e) rest
let prefers (es:list event) = chose initial es
let hidden (es:list event) = shows BrowseOnly es || shows Restricted es
let switch_law (r:rule) (t:schedule) : clause (list event) (list screen) =
  {requirement=r;enabled=(fun es -> es <> [] && schedule_of es = t);
   holds=after Navigation;violate=change_next wrong_title}
let laws : list (clause (list event) (list screen)) = [
  {requirement=Ears.r_4_1_11;enabled=(fun _ -> true);holds=first_frame Navigation;violate=change_first wrong_title};
  {requirement=Ears.r_4_1_12;enabled=(fun _ -> true);holds=column Context initial;
   violate=change_first (fun v -> {v with context=""})};
  {requirement=Ears.r_4_2_5_1;enabled=shows BrowseOnly;holds=column Selector initial;violate=change_next wrong_toggle};
  {requirement=Ears.r_4_2_5_2;enabled=(fun es -> not (shows BrowseOnly es) && shows Restricted es);
   holds=column Selector initial;violate=change_next wrong_toggle};
  {requirement=Ears.r_4_2_5_3;enabled=(fun es -> not (hidden es));holds=column Selector initial;violate=change_first wrong_toggle};
  {requirement=Ears.r_4_2_6;enabled=(fun _ -> true);
   holds=(fun es os -> first_frame Preference es os && (prefers es || hidden es || after Preference es os));
   violate=change_first wrong_mode};
  {requirement=Ears.r_4_2_7;enabled=prefers;holds=after Preference;violate=change_next wrong_mode};
  {requirement=Ears.r_4_2_8;enabled=(fun es -> hidden es && not (prefers es));holds=after Preference;
   violate=change_next wrong_mode};
  switch_law Ears.r_4_3_9 Single;switch_law Ears.r_4_3_10 Duplicate;switch_law Ears.r_4_3_11 Cancelled;
  switch_law Ears.r_4_3_12 Replaced;switch_law Ears.r_4_3_13 Revisited;switch_law Ears.r_4_3_15 Issue]
module T = FStar.Tactics
let joined (es:list event) (os:list screen) =
  first_frame Navigation es os && (es = [] || after Navigation es os) &&
  column Context initial es os && column Selector initial es os &&
  first_frame Preference es os && after Preference es os
let complete (es:list event) (os:list screen) :
  Lemma (requires (clauses_hold laws es os)) (ensures (matches initial es os)) =
  expand_tests laws es os;
  assert (each_test laws es os ==> joined es os) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%joined;`%switch_law;`%hidden]];T.smt ());
  (match es,os with [],[_] -> () | _ -> ());
  stitch Navigation es os; stitch Preference es os; columns_exact initial es os
let rec column_run (a:aspect) (s:state) (es:list event) :
  Lemma (ensures (column a s es (run s es))) (decreases es) =
  match es with
  | [] -> ()
  | e::rest -> column_run a (next s e) rest
let consistent (es:list event) :
  Lemma (ensures (clauses_hold laws es (run initial es))) =
  column_run Navigation initial es;
  column_run Context initial es;
  column_run Selector initial es;
  column_run Preference initial es;
  (match es with
   | [] -> ()
   | e::rest -> column_run Navigation (next initial e) rest; column_run Preference (next initial e) rest);
  expand_tests laws es (run initial es);
  assert (each_test laws es (run initial es)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%switch_law;`%hidden;`%first_frame;`%after]];T.smt ())
let operation = distinguish spec laws complete consistent
