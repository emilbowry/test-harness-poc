<author-feedback id="author-feedback">

# 1. What the author reviews

[Overview](README.md) · [Next — Checking a decomposition](02-checking-a-plan.md)

The [original setup](../../../../../archive/metaplanning.md#L26) starts with a task graph. One pass divides the work, moves eligible tasks earlier, resolves conflicts and produces another graph. It is natural to ask when that process will deliver a result the author can inspect.

Now imagine the author spots a mistake in the proposed requirements ten minutes into an overnight run. They can correct the sentence immediately. The system can identify which work depended on it, carry forward unaffected results and revisit the outstanding claims. Delivery of the whole application need never have been the next opportunity to contribute information.

<oracle id="oracle">

## Two questions we used to call an oracle

| Question | Who or what could answer it? |
| --- | --- |
| Should an error survive the next edit? | The author may already know, may decide on seeing the alternatives, or may deliberately leave it open. |
| Can these two tasks run independently in every permitted execution? | A proof about the contracts and their implementations can sometimes establish this. An author preference alone cannot certify it. |

[Proposition 6](../../../../../archive/metaplanning.md#L125) already admits new evidence from the author. The practical issue is whether obtaining it costs a few seconds of reading or an afternoon of recreating states across platforms. Human availability and the feasibility of universal program analysis are separate constraints.

Consider two sources of review work.

- **Across revisions**, two self-contained plans for the same feature can change their terminology, order and decomposition. An author has to rediscover which promises survived even when the product intent was constant.
- **Across parallel tasks**, the plans may concern entirely different operations. There may be no useful earlier version to compare against. Independently written plans can still make incompatible assumptions about the same draft, attempt or receiver.

A reviewer can incur the second cost on the very first pass, with no information loss and no replanning. Making each individual plan shorter addresses only part of it.

A stable [requirement sentence](../01-grammar.md#authoring) gives the author a familiar place to revisit a decision. Its identity lets the system locate references to it across plans. Its revision records what was agreed at the time. The author can inspect the changed promise and its consequences even if every task has been renamed or replaced.

</oracle>
<one-edit id="one-edit">

## A review that can happen before the application exists

Take the [trial's failure and recovery rules](../experiment/requirements.md#controls). A retryable failure has been presented, the attempt has released the form, and the worker has changed `"a"` to `"ab"`. No other attempt is active.

| Observation after the edit | Alternative A | Alternative B | Alternative C |
| --- | --- | --- | --- |
| Editor | `"ab"` | `"ab"` | `"ab"` |
| Submit | Available | Available | Available |
| Retry | Unavailable | Unavailable | Available |
| Earlier error | Cleared | Visible | Cleared |
| Written trial | Permitted | Permitted | Forbidden |

The new revision is eligible. The failure belongs to the previous revision. Together the laws determine both controls and exclude C. They leave the difference between A and B open. The [earlier derivation](../experiment/reconciliation.md#derivation-or-decision) explains what it takes to show that both alternatives extend to admissible histories.

The author can now inspect a single difference.

> On the first edit after a retryable failure, should the previous error disappear, remain visible, or may either presentation be used?

If the difference matters and the author chooses clearing, a candidate sentence is available for review.

> When the worker edits a draft following a retryable failure of that revision, the submission form shall clear that failure's error at the next presentation.

This is an illustrative amendment. It would exclude B, preserve A and leave C forbidden by the existing Retry rule. It would need a decision about intervening events if the next presentation could already belong to another attempt. Choosing to leave the presentation open is also a complete answer.

There is a reason to show the alternative before a build is ready. In the [earlier replay](../test-classes-and-defect-detection/04-limits-of-defect-detection.md#judge), every recorded client cleared the error. Reviewing those clients alone would never have shown the author the other permitted choice. The judge initially rejected it too.

</one-edit>
<authority id="authority">

## Where new information enters

Write $S$ for an existing intention, $F_t$ for the information available to the system, and $A_t$ for an answer. The informational contribution about that intention is

$$
\begin{equation}
I(S;A_t\mid F_t).
\end{equation}
$$

A positive value is precisely the [original definition of an anchor](../../../../../archive/metaplanning.md#L39). An answer already implied by the available facts adds no such information. It can still make the decision easier for a particular worker to find. If a worker lost the source while the overall system retained it, retrieval can restore information to that worker without changing the system's total information.

This qualifies what it means to check the original requirements at every pass. A reviewed clause can be an independent standard against which to reject a bad plan even when everyone has already read it. In that situation the check uses information already available. Only a fresh contribution about the intention can raise the ceiling described in [proposition 2](../../../../../archive/metaplanning.md#L77).

There are three distinct ways work can resume.

| Discovery | What changes? | What survives? |
| --- | --- | --- |
| Retry remains available despite a new revision. | Repair the code, the binding or the judge, according to the evidence. | The original requirement and its authority. |
| The author always intended the old error to clear, but the text left it open. | Record the clarification and review the affected obligations. | The original draft and evidence of what it permitted. |
| On seeing both alternatives, the author decides to introduce a new behaviour. | Revise the product intention and its written expression. | The history of the earlier decision, including conforming implementations. |

A clarification can reveal information about an earlier intention. A new preference changes the target itself. Both can enter through the same editing operation. Conflating them would turn a legitimate product change into a retrospective defect.

The engine can also be uncertain for its own reasons. Failure to prove that B is forbidden is insufficient evidence that B is permitted. A missing observation belongs with the harness. An incomplete proof belongs with the analysis. Repeatedly asking the author to settle those issues would shift work back onto the person the framework was intended to help.

</authority>
<two-loops id="two-loops">

## Development at two timescales

```text
Author      read a promise → inspect alternatives → amend or retain
                       ↑                              ↓
Requirements       proposed difference       reviewed revision v
                       ↑                              ↓
Agents         counterexample ← checks ← tasks, bindings and code
```

A feature request, a missed condition and a correction after delivery can all initiate another pass through this loop. At a finer scale a planner decomposes one obligation, checks what the children imply and repairs a missing connection. The same form of refinement appears at both scales. Authority differs. Reorganising a plan cannot authorise a change to the product.

Suppose a worker starts against revision $v$ and submits a result after $v+1$ has been accepted. Compare the premises actually used with the revised contract. A proof about the unchanged trimming rule may transfer. An earlier eligibility verdict for six characters may no longer apply. If we cannot bound the impact of the revision, widen the review. A stable identifier by itself says nothing about the stability of its meaning.

The [proposal for comparing revisions](../../extension-of-requirement-test-framework/04-forge-orchestration.md#specifying-the-difference-between-revisions) retains old checks, predicts specific changes and checks the candidate against the successor obligations. This gives the author visibility of both the new behaviour and any old guarantee the proposal would retire.

</two-loops>
<termination id="termination">

## What still has to stop?

[Proposition 7 and assumptions A4–A5](../../../../../archive/metaplanning.md#L140) apply to a bounded assignment on a fixed revision. A planner can use a well-founded rank for decomposition and strict descent for other edits, or consume a finite budget on every pass. A budget can expire with unresolved leaves. Reordering equivalent tasks forever remains possible if that operation is free and repeatable.

A one-shot worker can end with a candidate, a counterexample or a specific missing premise. None requires a human to be present at the instant the worker stops. A new author decision can initiate further work without invalidating the termination argument for the old assignment.

This lets us keep finite stopping rules while the product continues to evolve indefinitely. It also creates a new failure to measure. A stream of revisions can repeatedly invalidate the same work. Individually terminating workers offer no guarantee that any given capability will ever be delivered.

</termination>
</author-feedback>
