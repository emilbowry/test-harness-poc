module LivePlan

open Domain
open Tagged
open Contrast
open FStar.List.Tot

let hello : text = [104;101;108;108;111]
let abcde : text = [a;b;99;100;101]
let blanks : text = [space;space;space]
let hi : text = [104;105]
let markup : text = [38;60;62;34]

// Add the trial's D and V examples to the generated boundary family.
let examples : list text = [
  hello; space::hello; hello@[space]; padded (padded hello); blanks;
  [a;9;b]; [a;0x1f600;b]; markup; padded (padded [a]); space::padded [a];
  abcde; abcde@[102]; padded (padded abcde); [a;b;99;100;0x1f600];
  abcde@[0x301]; [a;b;99;100;0xe9]
]

// A standalone sanitiser is an optional Where clause. Direct inputs remain
// derivable whenever either the form's length gate or the standalone export exists.
let inputs (spec:list obligation) : list text =
  match gate spec with
  | Some n -> Variables.stimuli n @ examples
  | None ->
    match named ObserveTrim spec with
    | Some _ -> Variables.stimuli 5 @ examples
    | None -> []

type answer = | Ok | Unavailable | Reject | Broken | WrongShape
type step =
  | Launch | Append : text -> step | Send | Again | Retry | Look | Release : answer -> step

let open_form (s:text) = [Launch; Append s; Send]
let recover_and_retry (s:text) =
  open_form s @ [Look; Again; Release Unavailable; Retry; Release Ok; Look]

let overlong (n:limit) : text =
  if n <= 5 then abcde @ [102] else Variables.copies (n + 1) a

// This is a finite schedule selection. The oracle below independently derives
// availability from the input prefix, including for blocked activations.
let schedule (spec:list obligation) : list step =
  match gate spec, pairs spec [[a]; [b]], named PendingCue spec, named NoAddedRequest spec with
  | Some n, (x,y) :: _, Some _, Some _ ->
    [Launch; Append blanks; Again; Append (overlong n); Again] @
    recover_and_retry x @ recover_and_retry y @
    open_form (padded (padded hi)) @ [Append [b]; Release Ok; Send; Release Reject] @
    open_form [a] @ [Release Broken; Send; Release WrongShape; Append [b]; Send; Release Ok] @
    open_form (space::hello) @ [Release Unavailable] @
    open_form (hello@[space]) @ [Release Unavailable; Look]
  | _ -> []

// Only transport commands cross the process boundary.
let command (s:step) : text =
  match s with
  | Launch -> [0] | Append x -> 1::x | Send -> [2] | Again -> [3] | Retry -> [4]
  | Look -> [5] | Release Ok -> [6] | Release Unavailable -> [7]
  | Release Reject -> [8] | Release Broken -> [9] | Release WrongShape -> [10]

// These clauses have explicit interpretations only in the live trial profile.
// Refuse to run this profile against a document missing one of its premises.
let profile : list (string & string) = [
  ("initial","fresh-view"); ("allow-edit","editable");
  ("enable-submit","submit-rule"); ("enable-retry","retry-rule"); ("activate","admit");
  ("start-new","snapshot"); ("start-retry","replay-snapshot"); ("envelope","metadata");
  ("correlate","key"); ("confirm","confirmed"); ("reject","rejected-view");
  ("recoverable","error-view"); ("preserve","current-text"); ("release","unlock")
]

let bound (spec:list obligation) (pair:string & string) =
  let (uid,verb) = pair in
  match named (Deferred verb) spec with
  | Some t -> t.context.uid = uid
  | None -> false

let ready (spec:list obligation) =
  for_all (bound spec) profile && Some? (gate spec) && schedule spec <> []
