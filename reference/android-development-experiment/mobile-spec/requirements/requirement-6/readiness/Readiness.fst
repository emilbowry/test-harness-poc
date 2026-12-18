module Readiness

module L = FStar.List.Tot

(* Each lot is an independent obligation. A linked pair has two physical
   placements with common opening evidence and optional independent per-copy
   subsequent histories. The vehicle is its own node. *)
type worker_query = q:Policy.query{Policy.active q}
type lot = {name:string; defect:string; copies:pos; high:bool; dispatch:bool}
type decision = | Plain | Accepted | Returned
type prior_record = {delta:int; decision_at_time:decision}
type answer =
  | Unanswered | Draft | TwoDrafts | Complete | Pass | Fail
  | PeerRepair | PeerPass | PeerFail | PeerPlain | OneRepair | OneVerdict
type finding = {
  target:lot;
  prior:list prior_record;
  extra:list (list prior_record);
  reply:answer
}
type inspection = {
  worker:worker_query;
  openings:list int;
  findings:list finding;
  high_only:bool
}

(* Review mode is capability-driven whenever an active role permits propagation
   with open pre-existing findings, regardless of stage ordinal (6.5.12). *)
let rec sum_prior (items:list prior_record) : Tot int =
  match items with [] -> 0 | head::tail -> head.delta + sum_prior tail
let copy_prior (f:finding) (k:nat) : list prior_record =
  f.prior @ (if k < L.length f.extra then L.index f.extra k else [])
let copy_has_prior (f:finding) (k:nat) : bool = copy_prior f k <> []
let copy_phase (f:finding) (k:nat) : int = sum_prior (copy_prior f k)
let copy_due (x:inspection) (f:finding) (k:nat) : bool =
  copy_has_prior f k && copy_phase f k = x.worker.position
let rec indices_below (n:nat) : Tot (list nat) (decreases n) =
  if n = 0 then [] else indices_below (n - 1) @ [n - 1]
let copies_of (f:finding) : list nat = indices_below f.target.copies
let rec min_phase (f:finding) (ks:list nat) : Tot (option int) (decreases ks) =
  match ks with
  | [] -> None
  | k::rest ->
    let tail = min_phase f rest in
    if not (copy_has_prior f k) then tail
    else let p = copy_phase f k in
         match tail with None -> Some p | Some m -> Some (if p < m then p else m)
let any_copy_due (x:inspection) (f:finding) : bool =
  L.existsb (copy_due x f) (copies_of f)
let group_due (x:inspection) (f:finding) : bool =
  match min_phase f (copies_of f) with
  | Some m -> m = x.worker.position
  | None -> false
let has_due (x:inspection) = L.existsb (any_copy_due x) x.findings
let individual (x:inspection) =
  (Policy.current x.worker).grants.propagate && has_due x
let due (x:inspection) (f:finding) =
  if individual x then any_copy_due x f else group_due x f
let needs_verdict (x:inspection) =
  individual x && (Policy.current x.worker).grants.propagate
let private_note (f:finding) = f.reply = Draft || f.reply = TwoDrafts
let is_verdict (a:answer) =
  match a with Pass | Fail | PeerPass | PeerFail | OneVerdict -> true | _ -> false
let copy_has_delta (f:finding) (k:nat) : bool =
  match f.reply with
  | Unanswered | Draft | TwoDrafts -> false
  | OneRepair | OneVerdict -> k = 0
  | _ -> true
let later_delta_on_each (x:inspection) (f:finding) =
  L.for_all (fun k -> not (copy_due x f k) || copy_has_delta f k) (copies_of f)
let answered (x:inspection) (f:finding) =
  if individual x
  then later_delta_on_each x f && (not (needs_verdict x) || is_verdict f.reply)
  else f.reply <> Unanswered
let missing (x:inspection) (f:finding) =
  (private_note f && individual x) ||
  (due x f && (individual x || not f.target.dispatch) && not (answered x f))
let ready (x:inspection) = not (L.existsb (missing x) x.findings)

let before_arrival (f:finding) =
  match f.reply with
  | PeerRepair | PeerPass | PeerFail | PeerPlain | OneRepair | OneVerdict ->
    {f with reply=Unanswered}
  | _ -> f
let prior_ready (x:inspection) =
  ready {x with findings=L.map before_arrival x.findings}

let titles (f:finding) = f.target.name ^ " · " ^ f.target.defect
let severity (f:finding) = if f.target.high then "High" else "Low"
let drafts (x:inspection) =
  L.concatMap (fun f -> match f.reply with Draft -> [f] | TwoDrafts -> [f;f] | _ -> []) x.findings
let placement_count (f:finding) : int = f.target.copies
let rows (x:inspection) = L.filter (fun f -> not f.target.dispatch) x.findings
let displayed (x:inspection) =
  L.filter (fun f -> not x.high_only || f.target.high) (rows x)
let promoted (f:finding) =
  if f.prior = [] && not (L.existsb (fun ps -> ps <> []) f.extra) then "pending +1" else "pending 0"

type plan = {initial_ready:bool; visible:bool; ready_now:bool; individual_review:bool;
             saved:list string; severities:list string; shown:nat; available:nat}
type change = {signed:bool; button_shown:bool; draft_results:list string; copies:list int; preserved:bool}
type observation = {before:plan; initial_result:change; reopened:change; repeated:change}

(* Unanswered work and a private note under individual review are each sufficient
   to block sign-off. A response may be the colleague's or still pending. *)
let plan_law (x:inspection) (p:plan) =
  p.initial_ready = prior_ready x && p.visible && p.individual_review = individual x &&
  p.ready_now = ready x &&
  p.saved = L.map titles (drafts x) &&
  p.severities = L.map severity (drafts x) &&
  p.shown = L.length (displayed x) && p.available = L.length (rows x)

let disposition (completed:bool) (f:finding) = if completed then promoted f else "private"
let result_law (x:inspection) (r:change) =
  r.signed = ready x && r.preserved &&
  r.copies = L.map placement_count (drafts x) &&
  r.draft_results = L.map (disposition r.signed) (drafts x)

let valid (x:inspection) (o:observation) =
  plan_law x o.before && result_law x o.initial_result && o.initial_result.button_shown = not (ready x) &&
  o.reopened = o.initial_result && o.repeated = o.initial_result

let witness (x:inspection) : o:observation{valid x o} =
  let decision = ready x in
  let p = {initial_ready=prior_ready x;visible=true;ready_now=decision;individual_review=individual x;
           saved=L.map titles (drafts x);
           severities=L.map severity (drafts x);
           shown=L.length (displayed x);available=L.length (rows x)} in
  let result = {signed=decision;button_shown=not decision;preserved=true;
    copies=L.map placement_count (drafts x);
    draft_results=L.map (disposition decision) (drafts x)} in
  {before=p;initial_result=result;reopened=result;repeated=result}

let unique (x:inspection) (a b:observation)
  : Lemma (requires valid x a /\ valid x b) (ensures a == b) =
  assert (a.before == b.before);
  assert (a.initial_result == b.initial_result)
