module Elaborate

open Tagged

// The controlled vocabulary fixes the bounds and the transformation.
// The same relation is a value family under an edit and a return law on a call.
let interpret (c:sentence) : obligation =
  let law =
    if c.verb = "alphabet" then ScalarSequence
    else if c.verb = "decision" then RequireDecision
    else if c.verb = "gate" then CountClean 5
    else if c.verb = "strip" then
      (if c.site.owner = "sanitiser" then ObserveTrim else DefineClean)
    else if c.verb = "show-pending" then PendingCue
    else if c.verb = "no-extra" then NoAddedRequest
    else if c.verb = "retain" then RetainSubmitted
    else if c.verb = "deliver" then CountDeliveries
    else if c.verb = "send-clean" then ExactPayload
    else Deferred c.verb in
  {context=c.site; law=law}

let compile (cs:list sentence) : list obligation = FStar.List.Tot.map interpret cs
