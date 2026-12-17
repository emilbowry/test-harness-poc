module LiveJudge

open Domain
open Submission
open Tagged
open LivePlan
open FStar.List.Tot

type call = { raw:text; returned:text; repeated:text; allowed:bool }

let rec exports (n:limit) (xs:list text) (ys:list call) : Tot bool (decreases xs) =
  match xs,ys with
  | [],[] -> true
  | x::rest,c::more ->
    let e : revision = { form_id=1; edit_id=1; spelling=x } in
    let d : decision = { for_form=1; for_edit=1; eligible=c.allowed } in
    c.raw = x &&
    check e ObserveTrim (Some (Some c.returned)) = Judge.Pass &&
    check e RequireDecision (Some (Some d)) = Judge.Pass &&
    check e (CountClean n) (Some (Some d)) = Judge.Pass &&
    c.repeated = c.returned && exports n rest more
  | _ -> false

type notice = | Idle | Waiting | Success : text -> notice | Failed | Rejected | Unknown
type request = { verb:string; path:string; mime:string; replay_id:nat; body:field }
type sample = { instruction:text; draft:text; submit:bool; retry:bool; status:notice; posts:list request }

// The model follows commanded edits and controlled replies. Observed buttons
// never decide whether the receiver is owed a request. Key numbers are opaque
// equivalence classes allocated by the observer. Zero means a missing header.
type model = {
  current:revision;
  submitted:revision;
  display:notice;
  key:nat;
  seen:list nat
}

let blank : revision = {form_id=0; edit_id=0; spelling=[]}
let start : model = {current=blank; submitted=blank; display=Idle; key=0; seen=[]}

let can_retry (m:model) =
  m.display = Failed && m.current.edit_id = m.submitted.edit_id

let enabled (n:limit) (m:model) =
  valid n m.current.spelling && m.display <> Waiting

let advance (m:model) (s:step) (rs:list request) : model =
  match s with
  | Launch ->
    let initial = {blank with form_id=m.current.form_id + 1} in
    {start with current=initial; seen=m.seen}
  | Append x ->
    let e = m.current in
    {m with current={e with spelling=e.spelling @ x; edit_id=e.edit_id + 1};
            display=(if m.display = Waiting then Waiting else Idle)}
  | Send ->
    let k = match rs with | r::_ -> r.replay_id | _ -> 0 in
    {m with submitted=m.current; display=Waiting; key=k; seen=k::m.seen}
  | Retry -> {m with display=Waiting}
  | Again | Look -> m
  | Release answer ->
    let label = match answer with
      | Ok -> Success (trim m.submitted.spelling)
      | Reject -> Rejected
      | Broken | WrongShape | Unavailable -> Failed in
    {m with display=label}

let effects (n:limit) (m:model) (s:step) (rs:list request) : bool =
  match s with
  | Send | Retry ->
    let e = if s = Send then m.current else m.submitted in
    (if s = Send then enabled n m else can_retry m) &&
    exchange e true (Some (map (fun r -> r.body) rs)) = (Judge.Pass,[Judge.Pass]) &&
    (match rs with
    | [r] ->
      r.verb = "POST" && r.path = "/entries" && r.mime = "application/json" &&
      r.replay_id > 0 && (if s = Retry then r.replay_id = m.key else not (mem r.replay_id m.seen))
    | _ -> false)
  | Again ->
    not (enabled n m) && check m.current NoAddedRequest (Some (length rs)) = Judge.Pass
  | Release _ -> m.display = Waiting && rs = []
  | _ -> rs = []

let presentation (n:limit) (m:model) (o:sample) : bool =
  o.draft = m.current.spelling && o.submit = enabled n m && o.retry = can_retry m &&
  o.status = m.display &&
  (if m.display = Waiting then check m.submitted PendingCue (Some (o.status = Waiting)) = Judge.Pass
   else if can_retry m then recovery m.submitted m.current true (Some o.draft) = Judge.Pass
   else true)

let rec replay (n:limit) (m:model) (steps:list step) (os:list sample)
  : Tot bool (decreases steps) =
  match steps,os with
  | [],[] -> m.display <> Waiting
  | s::rest,o::more ->
    let after = advance m s o.posts in
    command s = o.instruction && effects n m s o.posts && presentation n after o &&
    replay n after rest more
  | _ -> false

let check_calls (spec:list obligation) (cs:list call) =
  match Contrast.gate spec with
  | Some n -> ready spec && exports n (inputs spec) cs
  | _ -> false

let check_trace (spec:list obligation) (os:list sample) =
  match Contrast.gate spec with
  | Some n -> ready spec && replay n start (schedule spec) os
  | _ -> false

// Negative controls alter one observation channel in an otherwise real capture.
// These exercise the judge. They do not claim a mutation of a client binary.
let rec utf16_length (x:text) : Tot nat (decreases x) =
  match x with
  | [] -> 0
  | h::t -> (if h > 65535 then 2 else 1) + utf16_length t

let count_units (c:call) =
  let units = utf16_length c.returned in
  {c with allowed=(units > 0 && units <= 5)}

let raw_wire (o:sample) =
  if o.instruction = command Send then
    {o with posts=map (fun r -> {r with body=Decoded o.draft}) o.posts}
  else o

let enabled_while_pending (o:sample) =
  if o.status = Waiting then {o with submit=true} else o

let double_send (o:sample) = {o with posts=o.posts @ o.posts}

let lose_spaces (o:sample) =
  if o.status = Failed then {o with draft=trim o.draft} else o

let replace_key (o:sample) =
  if o.instruction = command Retry then
    {o with posts=map (fun r -> {r with replay_id=r.replay_id + 1}) o.posts}
  else o

let controls (spec:list obligation) (cs:list call) (os:list sample) : bool =
  not (check_calls spec (map count_units cs)) &&
  for_all (fun change -> not (check_trace spec (map change os)))
    [raw_wire; enabled_while_pending; double_send; lose_spaces; replace_key]
