module Elaborate

open Tagged

// The controlled vocabulary supplies the bound, allowed subjects and transformation.
// An unexpected subject or misplaced parameter remains deferred so readback is exact.
let interpret (c:sentence) : obligation =
  let o = c.site.owner in
  let plain = None? c.bound in
  let law =
    if c.verb = "alphabet" && o = "draft-value" && plain then ScalarSequence
    else if c.verb = "decision" && o = "form" && plain then RequireDecision
    else if c.verb = "gate" && o = "form" && Some? c.bound then CountClean (Some?.v c.bound)
    else if c.verb = "strip" && o = "sanitiser" && plain then ObserveTrim
    else if c.verb = "strip" && o = "form" && plain then DefineClean
    else if c.verb = "show-pending" && o = "form" && plain then PendingCue
    else if c.verb = "no-extra" && o = "form" && plain then NoAddedRequest
    else if c.verb = "retain" && o = "form" && plain then RetainSubmitted
    else if c.verb = "deliver" && o = "form" && plain then CountDeliveries
    else if c.verb = "send-clean" && o = "message" && plain then ExactPayload
    else if c.verb = "clear-completed" && o = "form" && plain then ClearCompleted
    else if c.verb = "preserve-edit" && o = "form" && plain then PreserveEdit
    else Deferred c.verb in
  {context=c.site; law=law}

let compile (cs:list sentence) : list obligation = FStar.List.Tot.map interpret cs
