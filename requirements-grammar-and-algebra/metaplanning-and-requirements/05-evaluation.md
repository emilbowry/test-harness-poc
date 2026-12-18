<evaluation id="evaluation">

# 5. How to test the proposal

[Previous — The cost of reaching a product state](04-cost-of-change.md) · [Overview](README.md)

The [original experiment](../../../../../archive/metaplanning.md#L181) asks whether a self-generated specification improves performance beyond the benefit of spending the same compute another way. Keep that control. Add a second question. **When everyone starts with the same written obligations, what does it cost to use them reliably over successive changes?**

The following is a proposed study. The existing [trial counts](03-information-and-recovery.md#trial) and [judge replay](../test-classes-and-defect-detection/04-limits-of-defect-detection.md#judge) motivate the cases. Neither supplies timings or comparative productivity results.

<workload id="workload">

## One product, several opportunities to lose a distinction

Freeze the [submission trial](../experiment/README.md), the initial implementation, available observers and a set of independently reviewed reference decisions. Use equivalent starting copies. Give each strategy the same sequence of changes, with the same meaning even where the representation differs. Keep a separate set of discriminating histories for assessment.

| Stage | Change or challenge | What the independent assessment should establish |
| --- | --- | --- |
| 1. Decompose the submission | Separate editing, cleaning and transmission. | A plan allowing the encoder to read a newer revision has missed a binding. Test the submitted and latest drafts separately. |
| 2. Reorganise the work | Divide one assignment among several workers without changing the requirements. | The author need not make a new product decision. Measure whether review work grows anyway. |
| 3. Challenge an open choice | Fail `"a"` and edit to `"ab"`. Supply both error presentations and stale Retry. | Under the trial, both presentations are acceptable. Stale Retry fails. A judge requiring clearing has added a constraint. |
| 4. Introduce a decision | For this experiment assume the author now requires clearing on the next presentation after the edit, with no intervening event. | Retention now fails. Clearing still passes. The existing Retry verdict is unchanged. |
| 5. Change a shared bound | Increase the maximum clean length from five to six. | The verdict on the two possible eligibility answers for `"abcdef"` reverses. Whitespace, Unicode, occupation and payload laws still apply. |
| 6. Change a dependency during work | Publish the new bound after work has started against the old one. | Identify which receipts remain usable, which earlier predictions fail, and whether any stale result is accepted. |

Use separate resets for comparisons that would otherwise teach a later participant the answer. In a longitudinal run preserve the history deliberately. Keep the comparison between strategies at each stage tied to the same intended revision.

The bound change provides a small check on the accounting. Six scalars become eligible. A Submit from an idle form that was previously blocked can now create an attempt. The payload equation is unchanged, yet it must hold on a newly reachable history. A universal proof covering all admitted inputs might transfer. A previous sample of five-character submissions supplies no such coverage.

</workload>
<representation id="representation">

## Hold information fixed and change its representation

First test extraction and planning without changing the product. Give the groups the same approved decisions. Preserve the intentional omission about error visibility. Check the equivalence of the input materials independently before comparing their users.

| Condition | What it isolates |
| --- | --- |
| Self-contained prose plans with a matched budget for additional reasoning | Baseline for the cost of repeated descriptions |
| The same plans with a self-generated summary | Whether reorganising existing information helps a bounded reader |
| Shared, indexed prose with stable IDs | The benefit of persistent references and retrieval alone |
| Structured requirements with the same decisions and definitions | The further benefit of regular syntax, scope and explicit bindings |
| Structured requirements with engine derivation | The benefit and cost of computing consequences once and reusing them |

Vary task scope and available context separately. Include both a bounded handoff and a condition in which every relevant passage remains accessible. Vary the amount of irrelevant text while holding the decision constant. Also vary how many independent decisions are needed at a fixed document length. These comparisons separate capacity loss from the cost of finding a present answer.

Ask for the correct consequence, the premises supporting it, and an explicit distinction between a permitted choice and missing evidence. Score against the independent cases. Record false acceptance, false rejection, correct abstention and failure to settle a decidable case. Agreement between workers and textual similarity to the source are secondary observations.

At fixed compute compare the decisions recovered. At fixed accuracy and abstention targets compare the resources required. Record the cost of building the index, derivations and proofs, then the marginal cost of later queries. Matching output length alone leaves context processing and tool use uncontrolled.

</representation>
<author-study id="author-study">

## Vary access to the author separately

Use a separate exercise for intent the written material omits. Give the author a predetermined preference unknown to the workers. Compare three ways to expose a disagreement.

1. Deliver a build and let the author discover the behaviour through manual use.
2. Ask the author to inspect the complete proposed plans.
3. Let the author inspect the changed requirements and contrasting observations while work continues.

Count active review and setup time, sessions resumed, total interactions, clarification turnaround, manual reproductions and reported effort. Record whether the right question was ever raised. A strategy that saves effort by silently deciding the open issue has failed this exercise.

Include a case in which the author permits either answer and one in which observing the actual application is necessary, such as distinguishing accessible labels from effective touch targets. Also allow a separate exploratory run where the author changes their mind. Mark that as a change of goal. It cannot be scored as recovery of a preference fixed at the outset.

</author-study>
<execution id="execution">

## Compare execution at equal assurance

Hold the available compute and environment constant in one set of runs. In another, allow strategies to choose their own expenditure and compare the [first attainment of common milestones](04-cost-of-change.md#milestones). Repeat across a small and a large decomposition, both with and without an author waiting for a result.

Record the revision of the product, promises, implementation, generated checks and evidence supporting each milestone. Use an evaluator independent of the planner and of the generated judge. Check preserved behaviours as well as the requested change. Record runs that timed out, needed manual repair or reached a milestone and later regressed. Compare distributions across repeated runs, including expensive misses. A single successful weekend is weak evidence about the tail.

A useful result would separate three effects.

- The same worker can complete a larger scope before a handoff is necessary.
- At the same decomposition, aggregate compute falls after paying for all derivation and repair.
- At the same product scope, author effort becomes less sensitive to the number of workers.

Any one of these can occur without the others.

</execution>
<contrary id="contrary">

## What would change the recommendation?

| Finding | Implication |
| --- | --- |
| Indexed ordinary prose performs as well as structured requirements for retrieval. | Credit persistence and indexing for that saving. Evaluate the grammar separately on derivation and checking. |
| A self-generated summary improves accuracy at matched compute. | Reorganisation helped a bounded decoder, consistent with [remark 2](../../../../../archive/metaplanning.md#L133). No new source information was required. |
| A local edit requires near-global rechecking on most revisions. | The bounded-impact premise of the incremental cost argument fails for this workload. |
| Human review grows with task count at fixed intent. | Inspect the new assumptions and manual integrations caused by each split. |
| Local checks pass but the wrong revision reaches the receiver. | The acceptance argument has a missing connection. Earlier completion cannot compensate for the lost guarantee. |
| Repeated full runs cost less after all machinery is charged. | Retain the simpler strategy for that workload or find which part of the machinery can be shared. |

The original contraction question remains worth studying for specified transformation processes. We can already test the practical claim without answering it. **For a given capability and level of assurance, how much work can the author and the machines avoid repeating, and which distinctions would be lost if they did?**

</contrary>
</evaluation>
