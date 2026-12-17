module Interpret

open Domain

// The meaning of an action is independent of which modifier activated it.
let parse (c:clause) : contract =
  let r = match c.observation with
    | Enabled -> Eligibility
    | OnePost -> SinglePost
    | OriginalDraft -> DraftPreserved
    | TrimmedReturn -> SanitisedReturn in
  {at_source=c.origin; owner=c.subject_of; governed_by=c.trigger; obligation=r; entry=c.shape}
