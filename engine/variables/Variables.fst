module Variables

open Generate
open Domain
open FStar.List.Tot

// The object determines which external facts a run can supply. Variables
// impose requirements on those facts independently of the grammar.
type capability = | Editor | Button | Transport | RawReturn
let provides (s:subject) : list capability =
  match s with
  | Form -> [Editor; Button; Transport]
  | Sanitiser -> [RawReturn]

let needs (r:law) : capability =
  match r with
  | Eligibility -> Button
  | DraftPreserved -> Editor
  | SinglePost -> Transport
  | SanitisedReturn -> RawReturn

let available (g:guard) (caps:list capability) : bool =
  match g with
  | Basic -> true
  | When Edited -> mem Editor caps
  | While Pending | If RetryableFailure -> mem Transport caps
  | Where SanitiserExport -> mem RawReturn caps

// A pending request or a retryable reply presupposes a valid submission.
// The draft preservation action itself imposes no such restriction.
let admitted (g:guard) (b:limit) (s:text) : bool =
  match g with
  | While Pending | If RetryableFailure -> valid b s
  | Basic | When Edited | Where SanitiserExport -> true

let rec copies (n:nat) (c:scalar) : Tot text (decreases n) =
  if n = 0 then [] else c :: copies (n - 1) c

let stimuli (b:limit) : list text =
  let edge = copies b 0x61 in
  let prefix = copies (b-1) 0x61 in
  [ []; [space]; [0x61]; [space;0x61;space]; edge; space::edge; 0x61::edge;
    prefix @ [0x1f600]; prefix @ [0x65;0x301];
    [0xa0;0x61;0xa0]; [0xfeff;0x61]; [0x09;0x61;0x09]; [0x61;space;space;0x62] ]

// Environmental instructions belong to the harness. None are executor calls.
type treatment =
  | CurrentDraft | StageEdit | PerformEdit | HoldFirst | RepeatWhileHeld
  | ReleaseFirst | ReturnRetryable | ReturnSuccess | WithExport | WithoutExport

let instructions : bindings event state condition feature treatment = {
  baseline = CurrentDraft;
  around_event = (fun Edited -> StageEdit, PerformEdit);
  within_state = (fun Pending -> HoldFirst, RepeatWhileHeld, ReleaseFirst);
  alternatives = (fun RetryableFailure -> ReturnRetryable, ReturnSuccess);
  profiles = (fun SanitiserExport -> WithExport, WithoutExport)
}

type witness (t:contract) =
  s:text{admitted t.governed_by t.entry.maximum s}

let rec instantiate (t:contract) (xs:list text)
  : Tot (list (witness t)) (decreases xs) =
  match xs with
  | [] -> []
  | s::tail ->
    let rest = instantiate t tail in
    if admitted t.governed_by t.entry.maximum s then s::rest else rest

let supply (t:contract) : list (witness t) =
  instantiate t (stimuli t.entry.maximum)

// Only complete evidence enters these relations. In particular the list of
// POST bodies must cover the entire declared interval for the same submission.
let evidence (r:law) : Type0 =
  match r with
  | Eligibility -> bool
  | DraftPreserved | SanitisedReturn -> text
  | SinglePost -> list text

let accepts (b:limit) (s:text) (r:law) (actual:evidence r) : bool =
  match r with
  | Eligibility -> actual = valid b s
  | DraftPreserved -> actual = s
  | SinglePost -> actual = [trim s]
  | SanitisedReturn -> actual = trim s
