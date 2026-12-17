module Checks

open Domain
open Generate
open Variables
open Judge
open FStar.List.Tot

// The equivalence covers the typed grammar, including source and dependency IDs.
let round_trip (c:clause)
  : Lemma (Recover.demands (Interpret.parse c) == c)
  = match c.observation with
    | Enabled | OnePost | OriginalDraft | TrimmedReturn -> ()

let recover_then_parse (t:contract)
  : Lemma (Interpret.parse (Recover.demands t) == t)
  = match t.obligation with
    | Eligibility | SanitisedReturn | SinglePost | DraftPreserved -> ()

let no_converse (#a:Type0) (p:point) (check:a -> Tot bool) (value:option a)
  : Lemma (requires (not (active p)))
          (ensures (judge p (Some false) check value == Outside))
  = ()

// A valid spelling changed by trimming distinguishes both projection errors.
let distinguish (b:limit) (s:text)
  : Lemma
    (requires (valid b s /\ trim s <> s))
    (ensures (
      judge DuringState (Some true) (accepts b s SinglePost) (Some [s]) == Fail /\
      judge ConditionTrue (Some true) (accepts b s DraftPreserved) (Some (trim s)) == Fail))
  = ()

// The same action is meaningful under both scopes. The applicable domains differ.
let raw : text = [space;0x61;space]
let body : text = [0x61]
let post = accepts 5 raw SinglePost

let model_checks () : Lemma True =
  assert_norm (admitted Basic 5 [space]);
  assert_norm (not (admitted (If RetryableFailure) 5 [space]));
  assert_norm (mem [space;0x61;space] (stimuli 5));
  assert_norm (judge AfterEvent (Some true) (accepts 5 [space] Eligibility) (Some true) == Fail);
  assert_norm (judge DuringState None post (Some [body]) == Unresolved);
  assert_norm (judge DuringState (Some true) post None == Unresolved);
  assert_norm (judge DuringState (Some true) post (Some [body]) == Pass);
  assert_norm (judge DuringState (Some true) post (Some ([] <: list text)) == Fail);
  assert_norm (judge DuringState (Some true) post (Some [body;body]) == Fail);
  assert_norm (judge ConditionFalse (Some false) (accepts 5 raw DraftPreserved) (Some body) == Outside);
  assert_norm (judge ConditionTrue (Some true) (accepts 5 raw DraftPreserved) (Some raw) == Pass);
  assert_norm (valid 5 [0x61;0x61;0x61;0x61;0x1f600]);
  assert_norm (not (valid 5 [0x61;0x61;0x61;0x61;0x65;0x301]))

let source_ready () : Lemma True =
  assert_norm (match Plan.prepare Source.clauses with
               | Plan.Ready (_::_) -> true
               | _ -> false)
