module Availability

module L = FStar.List.Tot
module P = Policy

(* The unit of selection is a visit, not a role. A return can have the same
   root phase as a previous visit and a different opening. *)
type boundary = {identity:string; millisecond:nat; delta:int}
type visit = | Initialising | Witnessed : latest:boundary -> previous:list boundary -> visit
type marker = | Unmarked | Current | Previous
type stamp = | Historic | First | Repaired | Before | After | Later | Latest
type location = | Item | Child
type contribution = | Draft | Pending : int -> contribution | Live : int -> contribution | Closed
type entry = { id:string; author:string; place:location; moment:stamp; submitted_verdict:option string; data:contribution }

type sample = {
  visit:visit;
  pin:P.pinned;
  role:int;
  member:bool;
  marker:marker;
  archive:bool;
  items:list entry
}

let root_phase (v:visit) =
  match v with
  | Initialising -> 0
  | Witnessed current prior ->
    Phase.phase (L.map (fun (b:boundary) ->
      {Phase.node="root";datum=b.identity;change=Phase.Amount b.delta}) (current::prior))

let worker (x:sample) : P.query = {pin=x.pin;position=x.role}
let grants (x:sample) : P.capability =
  let q = worker x in
  if P.active q then (P.current q).grants else {commit=false;propagate=false}
let propagates (x:sample) = (grants x).propagate
let commits (x:sample) = (grants x).commit

let is_live (r:entry) = match r.data with Live _ -> true | _ -> false
let is_pending (r:entry) = match r.data with Pending _ -> true | _ -> false
let instant (t:stamp) =
  match t with
  | Historic -> -1 | First -> 100 | Repaired -> 300 | Before -> 499
  | After -> 501 | Later -> 550 | Latest -> 999
let earlier (x:sample) (r:entry) =
  match x.visit with
  | Initialising -> false
  | Witnessed latest _ -> instant r.moment < latest.millisecond

(* Distinct fixture identities can share a node. A descendant contributes
   its own total to the minimum, never another addend to the parent's sum. *)
let placement (r:entry) : Phase.placement = {
  node=(if r.place = Item then "item" else "child");
  datum=r.id;
  change=(match r.data with Live d -> Phase.Amount d | _ -> Phase.Omitted)
}

let item_phase (rows:list entry) = Phase.phase (L.map placement rows)
let visible (x:sample) =
  L.filter (fun r -> (r.data = Closed) = x.archive) x.items
let seen (x:sample) = L.filter is_live (visible x)
let by_opening (x:sample) (r:entry) =
  match x.visit with
  | Initialising -> false
  | Witnessed latest _ -> instant r.moment <= latest.millisecond
let at_opening (x:sample) = L.filter (by_opening x) (seen x)
let live_opening (x:sample) = not x.archive && x.visit <> Initialising
let phase (x:sample) = if x.archive then 0 else root_phase x.visit
let opening_name (v:visit) =
  match v with
  | Initialising -> "provisional"
  | Witnessed current _ -> current.identity
let workflow_role (x:sample) : P.query = {pin=x.pin;position=phase x}
let current_stage (x:sample) = phase x = x.role
let enabled (x:sample) = live_opening x && current_stage x && P.active (worker x)
let authorised (x:sample) = enabled x && x.member
let marked (x:sample) = live_opening x && x.marker = Current

let inherited (x:sample) =
  live_opening x && seen x <> [] && L.for_all (earlier x) (seen x) && item_phase (seen x) = x.role

let behind (x:sample) =
  live_opening x && at_opening x <> [] && item_phase (at_opening x) < x.role &&
  L.for_all (by_opening x) (seen x)

type cause = | Empty | History | Saved | Waiting | Different | Behind | Open | Completed

let precedence (x:sample) =
  let rows = visible x in
  if rows = [] then Empty
  else if L.for_all (fun r -> r.data = Closed) rows then History
  else if L.existsb (fun r -> r.data = Draft) rows then Saved
  else if L.existsb is_pending rows then Waiting
  else if not (current_stage x) then Different
  else if behind x then Behind
  else if inherited x then Open
  else Completed

let has_status (x:sample) = precedence x <> Empty && precedence x <> Behind
let verdict (x:sample) = authorised x && has_status x && propagates x && inherited x

(* Local datum identifiers are content-derived. The worker observes the
   held evidence and its credit, independently of those storage keys. *)
type trace = string * location * stamp * option string * contribution
let details (r:entry) : trace = (r.author,r.place,r.moment,r.submitted_verdict,r.data)
let traces (x:sample) = L.map details (visible x)
type observation = {
  boundary:option string;
  workflow_phase:int;
  opening_ids:list string;
  evidence:list trace;
  can_save:bool;
  can_complete:bool;
  create_edit:bool;
  signed_off:bool;
  sign_off_visible:bool;
  is_inherited:bool;
  label:option string;
  decisions:list string;
  item_count:int;
  pins:int;
  filters_available:bool;
  status_filter:list string;
  row_labels:list string
}

(* State the constraints independently of the observation constructor.
   The one possible work item must also disappear from filters and totals
   when hidden. Control order is not a user decision. *)
let label_law (why:cause) (q:P.query) (label:option string) =
  match why with
  | Empty | Behind -> label = None
  | History -> label = Some "Closed"
  | Saved -> label = Some "Saved"
  | Waiting -> label = Some "Pending Sync"
  | Different -> label = Some (P.present q).label
  | Open -> label = Some "Open"
  | Completed -> label = Some "Completed"

let decision_law (x:sample) (o:observation) =
  if not (authorised x && has_status x) then o.decisions = []
  else if verdict x then o.decisions = ["fail";"pass"]
  else if commits x then o.decisions = ["complete"] else o.decisions = []

let authority_law (x:sample) (o:observation) =
  o.can_save = enabled x && o.can_complete = authorised x &&
  o.create_edit = (enabled x && propagates x) &&
  o.signed_off = marked x &&
  o.sign_off_visible = (authorised x && not (marked x)) &&
  o.is_inherited = inherited x && decision_law x o

let presentation_law (o:observation) =
  match o.label with
  | None -> not o.filters_available && o.pins = 0 && o.item_count = 0 && o.status_filter = [] && o.row_labels = []
  | Some l -> o.filters_available && o.pins = 1 && o.item_count = 1 && o.status_filter = [l] && o.row_labels = [l]

let valid (x:sample) (o:observation) =
  o.boundary = (if x.archive then Some "archived" else if live_opening x then Some (opening_name x.visit) else None) &&
  o.workflow_phase = phase x &&
  o.evidence = traces x &&
  o.opening_ids = (if live_opening x then L.map (fun r -> r.id) (at_opening x) else []) &&
  label_law (precedence x) (workflow_role x) o.label &&
  presentation_law o && authority_law x o

let label_of (why:cause) (q:P.query) : l:option string{label_law why q l} =
  match why with
  | Empty | Behind -> None
  | Saved -> Some "Saved"
  | Waiting -> Some "Pending Sync"
  | History -> Some "Closed"
  | Different -> Some (P.present q).label
  | Open -> Some "Open"
  | Completed -> Some "Completed"

let witness (x:sample) : o:observation{valid x o} =
  let label = label_of (precedence x) (workflow_role x) in
  let shown = match label with None -> [] | Some l -> [l] in
  let choices = if not (authorised x && has_status x) then []
                else if verdict x then ["fail";"pass"] else if commits x then ["complete"] else [] in
  let result = {
    boundary=(if live_opening x then Some (opening_name x.visit) else if x.archive then Some "archived" else None);
    workflow_phase=phase x; evidence=traces x;
    opening_ids=(if live_opening x then L.map (fun r -> r.id) (at_opening x) else []);
    can_save=enabled x; can_complete=authorised x;
    create_edit=propagates x && enabled x;
    signed_off=marked x; sign_off_visible=authorised x && not (marked x);
    is_inherited=inherited x; label=label; decisions=choices;
    item_count=L.length shown; pins=L.length shown; filters_available=has_status x;
    status_filter=shown; row_labels=shown
  } in
  (match precedence x with
   | Empty | Behind | Saved | Waiting | Open | Completed | History | Different -> result)

let unique (x:sample) (v w:observation)
  : Lemma (requires valid x v /\ valid x w) (ensures v == w) =
  (match precedence x with
   | Empty | Behind | Saved | Waiting | Open | Completed | History | Different ->
     assert (v.label == w.label));
  match v.label with None -> () | Some _ -> ()
