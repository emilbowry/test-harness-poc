module Readback

open Tagged

// Only name the original definition when its subject and parameters still justify the law.
let recover (t:obligation) : option sentence =
  let o = t.context.owner in
  let emit_with expected name b =
    if o = expected then Some {site=t.context; verb=name; bound=b} else None in
  match t.law with
  | ScalarSequence -> emit_with "draft-value" "alphabet" None
  | RequireDecision -> emit_with "form" "decision" None
  | CountClean n -> emit_with "form" "gate" (Some n)
  | DefineClean -> emit_with "form" "strip" None
  | ObserveTrim -> emit_with "sanitiser" "strip" None
  | PendingCue -> emit_with "form" "show-pending" None
  | NoAddedRequest -> emit_with "form" "no-extra" None
  | RetainSubmitted -> emit_with "form" "retain" None
  | CountDeliveries -> emit_with "form" "deliver" None
  | ExactPayload -> emit_with "message" "send-clean" None
  | ClearCompleted -> emit_with "form" "clear-completed" None
  | PreserveEdit -> emit_with "form" "preserve-edit" None
  | Deferred _ -> None
