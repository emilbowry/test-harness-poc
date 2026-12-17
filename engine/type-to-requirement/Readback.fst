module Readback

open Tagged

// Only name the original definition when its parameters still justify the law.
let recover (t:obligation) : option sentence =
  let emit name = Some {site=t.context; verb=name} in
  match t.law with
  | ScalarSequence -> emit "alphabet"
  | RequireDecision -> emit "decision"
  | CountClean n -> if n = 5 then emit "gate" else None
  | DefineClean -> if t.context.owner = "form" then emit "strip" else None
  | ObserveTrim -> if t.context.owner = "sanitiser" then emit "strip" else None
  | PendingCue -> emit "show-pending"
  | NoAddedRequest -> emit "no-extra"
  | RetainSubmitted -> emit "retain"
  | CountDeliveries -> emit "deliver"
  | ExactPayload -> emit "send-clean"
  | Deferred _ -> None
