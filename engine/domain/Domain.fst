module Domain

open FStar.List.Tot

// A small interpretation of the candidate requirements, before native IO.
// Keep text as Unicode scalar values so the model never uses a host's length unit.
type scalar = n:nat{n <= 0x10ffff /\ (n < 0xd800 \/ n > 0xdfff)}
type text = list scalar
type limit = n:nat{n >= 1}
let space : scalar = 0x20

let rec skip_spaces (s:text) : Tot text (decreases s) =
  match s with
  | [] -> []
  | c::cs -> if c = space then skip_spaces cs else s

let trim (s:text) : text =
  rev (skip_spaces (rev (skip_spaces s)))

let valid (bound:limit) (s:text) : bool =
  let n = length (trim s) in
  n > 0 && n <= bound

// Source occurrence and referenced definitions have different identities.
type origin = {
  requirement_id : string;
  ancestors : list string;
  modifier_ids : list string;
  object_ids : list string;
  action_ids : list string
}

// Each reference chain retains the use ID followed by its definition IDs.
type entry_type = {
  alphabet : origin;
  normalisation : origin;
  cardinality : origin;
  maximum : limit
}

// The six variable sorts used by this application.
type subject = | Form | Sanitiser
type event = | Edited
type state = | Pending
type condition = | RetryableFailure
type feature = | SanitiserExport
type action = | Enabled | OnePost | OriginalDraft | TrimmedReturn
type guard = Generate.modifier event state condition feature

type clause = {
  origin : origin;
  subject_of : subject;
  trigger : guard;
  observation : action;
  shape : entry_type
}

// An action names the independent relation a subject must satisfy.
type law = | Eligibility | SanitisedReturn | SinglePost | DraftPreserved
type contract = {
  at_source : origin;
  owner : subject;
  governed_by : guard;
  obligation : law;
  entry : entry_type
}
