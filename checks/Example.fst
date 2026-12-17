module Example

open Domain
open Generate
open Variables
open Plan
open FStar.List.Tot

// Independent expectations for the worked XML example only. This module
// never supplies inputs, schedules or expectations to the generator.
let summary (b:batch) =
  (b.resolved.at_source.requirement_id, length b.cases)

let example () : Lemma True =
  assert_norm (match prepare Source.clauses with
    | Ready bs -> map summary bs =
       [("enable",13); ("draft",13); ("reject-duplicate",9); ("recover",18); ("sanitise",26)]
    | _ -> false);
  assert_norm (match Source.clauses with
    | parent::child::_::recovery::_ ->
      parent.trigger = When Edited &&
      child.trigger = Basic &&
      child.origin.ancestors = ["submission"; "enable"] &&
      child.observation = recovery.observation &&
      recovery.origin.action_ids = ["retain-on-failure"; "retain-draft"] &&
      recovery.trigger = If RetryableFailure &&
      recovery.shape.cardinality.requirement_id = "entry-format"
    | _ -> false);
  assert_norm (schedules instructions (While Pending) =
    [[(EnterState,HoldFirst); (DuringState,RepeatWhileHeld); (LeaveState,ReleaseFirst)]]);
  assert_norm (schedules instructions (If RetryableFailure) =
    [[(ConditionTrue,ReturnRetryable)]; [(ConditionFalse,ReturnSuccess)]])
