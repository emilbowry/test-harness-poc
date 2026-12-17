module Recover

open Domain

let demands (t:contract) : clause =
  let a = match t.obligation with
    | Eligibility -> Enabled
    | SanitisedReturn -> TrimmedReturn
    | SinglePost -> OnePost
    | DraftPreserved -> OriginalDraft in
  {origin=t.at_source; subject_of=t.owner; trigger=t.governed_by; observation=a; shape=t.entry}

let justified (c:clause) (t:contract) : bool =
  demands t = c
