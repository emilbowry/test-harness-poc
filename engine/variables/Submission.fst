module Submission

open Domain
open Tagged
open FStar.List.Tot

// Nominally distinct uses of a spelling need a particular revision.
type revision = { form_id : nat; edit_id : nat; spelling : text }
type clean (e:revision) = y:text{y == trim e.spelling}
type payload (e:revision) = clean e
let spelling_of (e:revision) : clean e = trim e.spelling

type decision = { for_form : nat; for_edit : nat; eligible : bool }
type field = | Malformed | Decoded : text -> field

// Evidence here is at a single established match. Complete intervals and
// attribution have to be supplied independently. Missing probes are separate.
let evidence (r:relation) : Type0 =
  match r with
  | RequireDecision | CountClean _ -> option decision
  | ObserveTrim -> option text
  | PendingCue | ClearCompleted -> bool
  | NoAddedRequest -> nat
  | RetainSubmitted | PreserveEdit -> text
  | CountDeliveries -> bool & nat
  | ExactPayload -> field
  | ScalarSequence | DefineClean | Deferred _ -> unit

let same_edit (e:revision) (d:decision) : bool =
  d.for_form = e.form_id && d.for_edit = e.edit_id

// None outside the evidence type records an unavailable observation.
// Some None at a due decision records established silence.
let accept (e:revision) (r:relation) : (evidence r -> Tot Judge.verdict) =
  let decide b = if b then Judge.Pass else Judge.Fail in
  match r as law returns (evidence law -> Tot Judge.verdict) with
  | RequireDecision -> (fun actual ->
    match actual with | None -> Judge.Fail | Some d -> decide (same_edit e d))
  | CountClean n -> (fun actual ->
    match actual with
    | None -> Judge.Fail
    | Some d -> decide (same_edit e d && d.eligible = valid n e.spelling))
  | ObserveTrim -> (fun actual -> decide (actual = Some (spelling_of e)))
  | PendingCue | ClearCompleted -> decide
  | NoAddedRequest -> (fun actual -> decide (actual = 0))
  | RetainSubmitted | PreserveEdit -> (fun actual -> decide (actual = e.spelling))
  | CountDeliveries -> (fun (admitted,count) -> decide (count = (if admitted then 1 else 0)))
  | ExactPayload -> (fun actual ->
    match actual with
    | Malformed -> Judge.Fail
    | Decoded y -> decide (y = spelling_of e))
  | ScalarSequence | DefineClean | Deferred _ -> (fun _ -> Judge.Unresolved)

let check (e:revision) (r:relation) (o:option (evidence r)) : Judge.verdict =
  match o with
  | None -> Judge.Unresolved
  | Some actual -> accept e r actual

// A missing delivery has no payload match. Two correct receptions have two
// valid fields, even though multiplicity fails. The captured revision stays fixed.
let exchange (submitted:revision) (admitted:bool) (received:option (list field))
  : Judge.verdict & list Judge.verdict =
  match received with
  | None -> Judge.Unresolved, []
  | Some rs ->
    check submitted CountDeliveries (Some (admitted,length rs)),
    map (fun x -> check submitted ExactPayload (Some x)) rs

// One externally established pending interval on one form. The independent
// receiver counts effects caused by each press through its own closing point.
type interval = { interval_form : nat; opened : nat; released : t:nat{opened < t} }
type press = { on_form : nat; instant : nat; additional : option nat }

let repeat_check (e:revision) (i:interval) (p:press) : Judge.verdict =
  if p.on_form <> i.interval_form || p.instant <= i.opened || p.instant >= i.released
  then Judge.Outside
  else check e NoAddedRequest p.additional

let pending_checks (e:revision) (i:interval) (cues:list (option bool)) (ps:list press)
    : list Judge.verdict & list Judge.verdict =
  if e.form_id <> i.interval_form then [Judge.Unresolved], []
  else
    map (check e PendingCue) cues, map (repeat_check e i) ps

// An independently established absence of intervening edits is part of the
// trigger. Identical text at a later edit cannot discharge this obligation.
let recovery (e:revision) (current:revision) (retryable:bool) (shown:option text) =
  if e.form_id <> current.form_id then Judge.Unresolved
  else if not retryable || current.edit_id <> e.edit_id then Judge.Outside
  else check e RetainSubmitted shown
