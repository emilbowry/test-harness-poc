module LiveJudge

open Domain
open Submission
open Tagged
open LivePlan
open FStar.List.Tot

type call = { raw:text; returned:text; repeated:text; allowed:bool }

let verdict_of (b:bool) : Judge.verdict = if b then Judge.Pass else Judge.Fail

// A definite violation refutes the run even if another observation is missing.
let combine (a b:Judge.verdict) : Judge.verdict =
  match a, b with
  | Judge.Fail, _ | _, Judge.Fail -> Judge.Fail
  | Judge.Pass, Judge.Pass -> Judge.Pass
  | _ -> Judge.Unresolved

let rec all_verdicts (vs:list Judge.verdict) : Tot Judge.verdict (decreases vs) =
  match vs with
  | [] -> Judge.Pass
  | v::rest -> combine v (all_verdicts rest)

let call_verdict (has_trim:bool) (gate_lim:option limit) (x:text) (c:call) : Judge.verdict =
  if c.raw <> x then Judge.Fail
  else
    let e : revision = { form_id=1; edit_id=1; spelling=x } in
    let trim_v =
      if has_trim then
        combine (check e ObserveTrim (Some (Some c.returned)))
                (verdict_of (c.repeated = c.returned))
      else Judge.Pass in
    let gate_v =
      match gate_lim with
      | None -> Judge.Pass
      | Some n ->
        let d : decision = { for_form=1; for_edit=1; eligible=c.allowed } in
        combine (check e RequireDecision (Some (Some d)))
                (check e (CountClean n) (Some (Some d))) in
    combine trim_v gate_v

let rec exports (has_trim:bool) (gate_lim:option limit) (xs:list text) (ys:list call)
  : Tot Judge.verdict (decreases xs) =
  match xs, ys with
  | [], [] -> Judge.Pass
  | x::rest, c::more ->
    combine (call_verdict has_trim gate_lim x c) (exports has_trim gate_lim rest more)
  | _ -> Judge.Unresolved

type notice = | Idle | Waiting | Success : text -> notice | Failed | Rejected | Unknown
type request = { verb:string; path:string; mime:string; replay_id:nat; body:field }
type sample = { instruction:text; draft:text; submit:bool; retry:bool; status:notice; posts:list request }

type config = {
  limit : limit;
  clear_on_edit : bool;
  preserve_edit : bool
}

let config_of (spec:list obligation) : option config =
  match Contrast.gate spec with
  | None -> None
  | Some n ->
    if ready spec then
      Some { limit = n;
             clear_on_edit = Some? (Contrast.named ClearCompleted spec);
             preserve_edit = Some? (Contrast.named PreserveEdit spec) }
    else None

// The model follows commanded edits and controlled replies. Observed buttons
// never decide whether the receiver is owed a request. Attempt recoverability
// is tracked separately from the set of admissible visible notices.
type model = {
  current : revision;
  submitted : revision;
  displays : list notice;
  recoverable : bool;
  draft_required : bool;
  key : nat;
  seen : list nat
}

let blank : revision = {form_id=0; edit_id=0; spelling=[]}
let start : model = {
  current=blank; submitted=blank; displays=[Idle];
  recoverable=false; draft_required=false; key=0; seen=[]
}

let occupied (m:model) : bool = (m.displays = [Waiting])

let can_retry (m:model) : bool =
  not (occupied m) && m.recoverable &&
  m.submitted.form_id = m.current.form_id && m.submitted.edit_id = m.current.edit_id

let enabled (n:limit) (m:model) : bool =
  valid n m.current.spelling && not (occupied m)

let step_of (ins:text) : option step =
  match ins with
  | [0] -> Some Launch
  | 1::x -> Some (Append x)
  | [2] -> Some Send
  | [3] -> Some Again
  | [4] -> Some Retry
  | [5] -> Some Look
  | [6] -> Some (Release Ok)
  | [7] -> Some (Release Unavailable)
  | [8] -> Some (Release Reject)
  | [9] -> Some (Release Broken)
  | [10] -> Some (Release WrongShape)
  | _ -> None

let advance (cfg:config) (m:model) (s:step) (rs:list request) : model =
  match s with
  | Launch ->
    let initial = {blank with form_id=m.current.form_id + 1} in
    {start with current=initial; draft_required=true; seen=m.seen}
  | Append x ->
    let e = m.current in
    let next_displays =
      if occupied m then [Waiting]
      else if cfg.clear_on_edit then [Idle]
      else if mem Idle m.displays then m.displays
      else Idle :: m.displays in
    let req_draft = occupied m || cfg.preserve_edit in
    {m with current={e with spelling=e.spelling @ x; edit_id=e.edit_id + 1};
            displays=next_displays;
            draft_required=req_draft}
  | Send | Again ->
    if enabled cfg.limit m then
      let k = match rs with | r::_ -> r.replay_id | _ -> 0 in
      {m with submitted=m.current; displays=[Waiting]; recoverable=false;
              draft_required=true; key=k; seen=k::m.seen}
    else m
  | Retry ->
    if can_retry m then
      {m with displays=[Waiting]; recoverable=false; draft_required=true}
    else m
  | Look -> m
  | Release answer ->
    let label, recov = match answer with
      | Ok -> Success (trim m.submitted.spelling), false
      | Reject -> Rejected, false
      | Broken | WrongShape | Unavailable -> Failed, true in
    {m with displays=[label]; recoverable=recov; draft_required=true}

let deliver_one (e:revision) (expected_key:option nat) (seen:list nat) (rs:list request)
  : Judge.verdict =
  let cnt, payloads = exchange e true (Some (map (fun r -> r.body) rs)) in
  let meta = match rs with
    | [r] ->
      r.verb = "POST" && r.path = "/entries" && r.mime = "application/json" &&
      r.replay_id > 0 &&
      (match expected_key with
       | Some k -> r.replay_id = k
       | None -> not (mem r.replay_id seen))
    | _ -> false in
  combine cnt (combine (all_verdicts payloads) (verdict_of meta))

let effects (n:limit) (m:model) (s:step) (rs:list request) : Judge.verdict =
  match s with
  | Send | Again ->
    if enabled n m then
      deliver_one m.current None m.seen rs
    else if occupied m then
      check m.current NoAddedRequest (Some (length rs))
    else
      check m.current CountDeliveries (Some (false, length rs))
  | Retry ->
    if not (can_retry m) then Judge.Fail
    else deliver_one m.submitted (Some m.key) m.seen rs
  | Release _ ->
    verdict_of (occupied m && rs = [])
  | _ ->
    verdict_of (rs = [])

let presentation (n:limit) (m:model) (o:sample) : Judge.verdict =
  if o.status = Unknown then Judge.Unresolved
  else
    let draft_ok = not m.draft_required || o.draft = m.current.spelling in
    let view_ok =
      draft_ok && o.submit = enabled n m && o.retry = can_retry m &&
      mem o.status m.displays in
    let clause_v =
      if occupied m then check m.submitted PendingCue (Some (o.status = Waiting))
      else if can_retry m then recovery m.submitted m.current true (Some o.draft)
      else Judge.Pass in
    combine (verdict_of view_ok) clause_v

// Once a client chooses one of the permitted post-edit notices, idle frames
// must preserve that choice rather than alternating between statuses.
let narrow (m:model) (observed:notice) : model =
  if mem observed m.displays then {m with displays=[observed]} else m

let rec replay_steps (cfg:config) (m:model) (os:list sample)
  : Tot Judge.verdict (decreases os) =
  match os with
  | [] -> Judge.Pass
  | o::more ->
    match step_of o.instruction with
    | None -> Judge.Unresolved
    | Some s ->
      let eff = effects cfg.limit m s o.posts in
      let after = advance cfg m s o.posts in
      let pres = presentation cfg.limit after o in
      let next = narrow after o.status in
      combine (combine eff pres) (replay_steps cfg next more)

let rec matches_schedule (steps:list step) (os:list sample)
  : Tot bool (decreases steps) =
  match steps, os with
  | [], [] -> true
  | s::rest, o::more -> command s = o.instruction && matches_schedule rest more
  | _ -> false

let judge_calls (spec:list obligation) (cs:list call) : Judge.verdict =
  let has_trim = Some? (Contrast.named ObserveTrim spec) in
  let gate_lim = Contrast.gate spec in
  if not has_trim && None? gate_lim then Judge.Unresolved
  else match inputs spec with
    | [] -> Judge.Unresolved
    | xs -> exports has_trim gate_lim xs cs

// Evaluate any non-empty trace against the specification's laws, allowing two
// specifications with different generated schedules to judge shared evidence.
let judge_trace (spec:list obligation) (os:list sample) : Judge.verdict =
  match config_of spec, os with
  | Some cfg, _::_ -> replay_steps cfg start os
  | _ -> Judge.Unresolved

let judge_scheduled (spec:list obligation) (os:list sample) : Judge.verdict =
  match config_of spec with
  | None -> Judge.Unresolved
  | Some cfg ->
    if not (matches_schedule (schedule spec) os) then Judge.Unresolved
    else replay_steps cfg start os

let check_calls (spec:list obligation) (cs:list call) : bool =
  judge_calls spec cs = Judge.Pass

let check_trace (spec:list obligation) (os:list sample) : bool =
  judge_scheduled spec os = Judge.Pass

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
  judge_calls spec (map count_units cs) = Judge.Fail &&
  for_all (fun change -> judge_scheduled spec (map change os) = Judge.Fail)
    [raw_wire; enabled_while_pending; double_send; lose_spaces; replace_key]
