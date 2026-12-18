<metaplanning-and-requirements id="metaplanning-and-requirements">

# Metaplanning with evolving requirements

**Working draft · 17 December 2026**

A worker submits `"a"`, sees a failure and edits the draft to `"ab"`. Should the old error still be visible?

An author could answer after installing a build, arranging a network failure and reproducing the interaction. They could also answer by reading two proposed outcomes beside the relevant requirement, while the implementation is still in progress. In either case the author might supply exactly one decision. The work required to obtain it differs substantially.

That difference was missing from [the original feasibility note](../../../../../archive/metaplanning.md). It established a role for external information and investigated how a planner could parallelise work. It left open **what the author has to inspect, how often they have to reconstruct the context, and how much work it takes to reach a comparable product state**.

The proposal here is to maintain a body of reviewed prose requirements across revisions. The author can correct a sentence, inspect its consequences or leave a choice open. Agents can change the plan repeatedly. Each decomposition must still account for the promises in force, including the relationships between tasks.

<guide id="guide">

## Reading the argument

| Chapter | Question | Result to look for |
| --- | --- | --- |
| [1. What the author reviews](01-author-feedback.md) | What makes continued access to the author tenable? | Two controls follow from existing laws. One presentation choice remains open. The author can intervene before delivery. |
| [2. Checking a decomposition](02-checking-a-plan.md) | Can every task pass while the product fails? | A missing binding between two tasks admits a concrete counterexample. A contract can move work earlier while preserving the final check. |
| [3. Recovering the relevant information](03-information-and-recovery.md) | How can a perfectly faithful plan still be expensive to use? | A bound for an unindexed search, followed by a check on the 35-clause trial that exposes the limits of indexing by ID alone. |
| [4. The cost of reaching a product state](04-cost-of-change.md) | What are we optimising when work can run unattended? | A way to compare intermediate states, the conditions for quadratic regeneration cost, and two different reasons to change the number of agents. |
| [5. How to test the proposal](05-evaluation.md) | Can we separate the effects of representation, derivation and author access? | Comparisons with equal information, equal expenditure and equal assurance, including outcomes that would count against the proposal. |

For the shortest route, read [the edit after failure](01-author-feedback.md#one-edit), [the cost of establishing irrelevance](03-information-and-recovery.md#absence) and [the comparison at equal milestones](04-cost-of-change.md#milestones).

</guide>
<comparison id="comparison">

## Which parts of the original argument survive?

The numbering below belongs to [sections 1–6 of the feasibility note](../../../../../archive/metaplanning.md#L26). The changes concern the scope of each claim and what evidence would settle it.

| Original result or assumption | Consequence for the requirements framework |
| --- | --- |
| A1 and propositions 1–3 on available information | Between new inputs, deriving a test can make a fact easier to use. It cannot recover a preference the author never expressed. |
| Propositions 4–5 and calibration | A plan, implementation and judge can share an error. The planned behaviour needs an [independent challenge](02-checking-a-plan.md#two-directions). |
| Proposition 6 on anchors | The note already accommodates human input. [The cost of eliciting that input](01-author-feedback.md#oracle) determines whether frequent review is practical. |
| A2 and the experiment in section 4 | Strict contraction remains an empirical question for a specified channel. [Bounded messages and costly extraction](03-information-and-recovery.md#capacity) can limit a worker even on a single handoff. |
| A3 and A3′ on growing descriptions | [Repeated full processing](04-cost-of-change.md#regeneration) can be expensive under A3. A fixed page budget leads to a different argument. Cumulative expenditure alone says nothing about progress. |
| A4, A5 and proposition 7 on termination | Keep a [finite stopping rule for a particular assignment](01-author-feedback.md#termination). Further author decisions can reopen development indefinitely. |
| Conjecture 1 and remark 6 on parallelism | Contracts can justify particular independent starts. [Maximum parallelism](02-checking-a-plan.md#dependencies) still requires knowledge of the actual dependencies. |
| Conjecture 2 on granularity | [Serial review and context limits](04-cost-of-change.md#parallel) can change the best decomposition even if every agent preserves the source perfectly. |
| Conjectures 3–4 on speculation | Evaluate [assumptions against the eventual dependency](02-checking-a-plan.md#speculation). Price saved waiting at the time somebody needs the result. |
| Appendix A on local complexity | Moving information into shared constructions helps only if [the remaining composition is affordable to check](03-information-and-recovery.md#common-principle). |
| Appendix B on the discarded recurrence | No assumed constant rate of loss or reinjection is needed to compare two development histories. |

</comparison>
<scope id="scope">

## What the claim covers

The [requirements framework](../../extension-of-requirement-test-framework/README.md) supplies the operations, observations and evidence. The [grammar and algebra](../README.md) supply the authors' representation and the interpretation of shared references. The [test-class investigation](../test-classes-and-defect-detection/README.md) asks which defects survive a combined set of checks. Here we apply the same question to a plan and account for the work of detecting those defects.

The examples use the existing submission trial and wizard. The reference counts are measurements of the trial document. The bounds are deductions under stated assumptions. Lower human effort, lower total compute and greater useful parallelism are hypotheses. The comparison proposed here has yet to be run.

</scope>
</metaplanning-and-requirements>
