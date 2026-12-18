module Writes

open Visits
type drafts = | NoneSaved | Single | Pair | Revised
type decision = | Complete | Pass | Fail
type action = | Save | Edit | Submit : drafts -> decision -> action
type interaction = { stage:visit; joined:bool; last:action }

(* A worker may save while waiting to join. Only offered decisions enter the
   histories. A fresh item must be created before it has a row action. *)
let offered (x:interaction) =
  match x.last with
  | Save | Edit -> true
  | Submit d c ->
    x.joined && (established x.stage || d <> NoneSaved) &&
    eligible x.stage (c <> Complete)
type history = x:interaction{offered x}

type evidence = | First | Second | Revision | AtDecision
type verdict = | Positive | Negative
type result = {
  items:list evidence;
  saved_ids:bool;
  mark:option verdict;
  delta:option int;
  private_draft:bool;
  linked:bool;
  copies_agree:bool;
  matches_editor:bool;
  current_times:bool;
  caption:string;
  count:int;
  upload_deltas:list int;
  unchanged:bool
}

let drafts_before (a:action) =
  match a with
  | Save | Submit NoneSaved _ -> []
  | Edit | Submit Single _ -> [First]
  | Submit Pair _ -> [First;Second]
  | Submit Revised _ -> [Revision]

let submitted (x:interaction) = match x.last with Submit _ _ -> true | _ -> false

let content_law (x:interaction) (r:result) =
  r.copies_agree && r.matches_editor && r.unchanged && r.linked = (established x.stage) &&
  (match x.last with
  | Save -> r.items = [First] && not r.saved_ids
  | Edit -> r.items = [Revision] && not r.saved_ids
  | Submit NoneSaved _ -> r.items = [AtDecision] && not r.saved_ids
  | Submit _ c -> r.items = drafts_before x.last && r.saved_ids = (c = Complete))

let decision_law (x:interaction) (r:result) =
  r.private_draft = not (submitted x) &&
  (match x.last with
  | Save | Edit -> r.delta = None && r.mark = None
  | Submit _ Complete -> r.mark = None && r.delta = Some (if not (established x.stage) then 1 else 0)
  | Submit _ Pass -> r.mark = Some Positive && r.delta = Some 1
  | Submit _ Fail -> r.mark = Some Negative && r.delta = Some (-1))

let credits (a:action) (d:int) = match a with Submit Pair _ -> [d;d] | _ -> [d]
let sent (a:action) = match a with Save | Edit -> 0 | Submit Pair _ -> 2 | Submit _ _ -> 1
let delivery_law (x:interaction) (r:result) =
  r.current_times && r.count = sent x.last && r.caption = (if submitted x then "Pending Sync" else "Saved") &&
  (match r.delta with None -> r.upload_deltas = [] | Some n -> r.upload_deltas = credits x.last n)
let valid (x:history) (r:result) = content_law x r && decision_law x r && delivery_law x r

let outcome (x:interaction) : result =
  let saved = {items=[First]; saved_ids=false; mark=None; delta=None;
               private_draft=true;current_times=true;caption="Saved";count=0;upload_deltas=[]; linked=established x.stage; copies_agree=true; matches_editor=true; unchanged=true} in
  match x.last with
  | Save -> saved
  | Edit -> {saved with items=[Revision]}
  | Submit d c ->
    let items = match d with
      | NoneSaved -> [AtDecision]
      | Single -> [First]
      | Pair -> [First; Second]
      | Revised -> [Revision] in
    let delta = match c with
      | Pass -> 1 | Fail -> -1 | Complete -> if established x.stage then 0 else 1 in
    let mark = match c with Complete -> None | Pass -> Some Positive | Fail -> Some Negative in
    {saved with items=items; saved_ids=c = Complete && d <> NoneSaved;
                mark=mark; delta=Some delta; private_draft=false;caption="Pending Sync";
                count=FStar.List.Tot.length items;upload_deltas=credits x.last delta}

let answer (x:history) : r:result{valid x r} =
  match x.last with
  | Save | Edit -> outcome x
  | Submit d c ->
    match d with NoneSaved | Single | Pair | Revised -> outcome x

let unique (x:history) (r s:result)
  : Lemma (requires (valid x r /\ valid x s)) (ensures (r == s)) =
  match x.last with
  | Save | Edit -> ()
  | Submit d c -> match c with Complete | Pass | Fail -> ()

(* Supplied authority observations are separate from the action histories.
   No withheld action is dispatched by these cases. *)
type access = | NoOpening | WrongStage | Waiting | Joined
type offer = { save:bool; complete:bool; pass:bool; fail:bool }
let permissions (a:access) (o:offer) =
  o.save = (a = Waiting || a = Joined) &&
  o.complete = (a = Joined) && not o.pass && not o.fail
let controls (a:access) : o:offer{permissions a o} =
  let blocked = {save=false; complete=false; pass=false; fail=false} in
  match a with
  | NoOpening | WrongStage -> blocked
  | Waiting -> {blocked with save=true}
  | Joined -> {blocked with save=true; complete=true}
let controls_unique (a:access) (r s:offer)
  : Lemma (requires (permissions a r /\ permissions a s)) (ensures (r == s)) = ()
