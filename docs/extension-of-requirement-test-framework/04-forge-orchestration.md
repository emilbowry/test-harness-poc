# 4. Requirements and testing in Forge delivery

[Previous — Interaction graphs](03-interaction-graphs.md) · [Overview](README.md)

Suppose a ticket introduces the [wizard behaviour in chapter 2](02-requirement-composition.md#worked-derivation--choose-and-advance). Choosing a task now takes the worker straight to Details. An old requirement says the wizard must wait for **Next**. The candidate fails that check. Should the implementer put the extra step back?

The answer depends on the approved change. The planner should have identified the conflict before implementation. A tester can establish exactly what happened. Independent reviewers can decide whether the old requirement was correctly identified and whether the new behaviour satisfies the ticket. Only after an approved integration should the active requirement set change.

**Share the execution evidence. Keep the judgements independent.**

This chapter proposes changes to the [Forge delivery flow](../../../../harness/orchastration-process.md). The existing handoffs for planning, capture, review, triage and integration provide the structure. The dedicated tester, prohibition on implementer test runs, return to planning and publication of requirement revisions are proposals.

## Type-driven and test-driven development across agents

[Part 1](../testing-thesis.md#L27) combines type-driven development (TyDD) and test-driven development (TDD) in the requirements system. The same idea can organise the work of several agents. The unit of feedback becomes a **reviewed proposal**. No individual agent gets to define success, change the implementation, run the experiment and decide what a discrepancy means.

In TyDD, choosing the representation is part of understanding the problem. An agent can settle on a convenient representation too early, weaken it when implementation gets difficult, or prove a local property that leaves the important relationship between operations open. The [wizard constructors](02-requirement-composition.md#which-mistakes-can-the-types-exclude) can rule out an empty Details step while still admitting the wrong task. Planning states the identity and progress obligations independently, so they survive a change of representation.

TDD gives an agent a short, legible feedback loop. A failing example directs attention to a particular discrepancy. The danger arises when passing that example becomes the agent's entire objective. Code and tests may share a mistaken assumption. An agent can fit the examples, weaken the assertions or mock out the boundary where the defect occurs. Repeated edits can gradually move a correct feature towards a broken test. Deriving the expected result from the eventual implementation makes the mistake harder to detect.

The proposal preserves **executable expectations before implementation** for the independent requirements. The implementer can develop the feature's own unit tests alongside the code. The tester observes discrepancies and the reviewers decide which ones warrant a repair. A repaired capture closes the feedback loop. This gives up the immediacy of an individual red–green–refactor cycle in exchange for an independent judgement before the next edit.

## One ticket through the process

```text
Planner       Approved outcome → proposed requirements and predicted conflicts
                                      │
Tester        Check the specification and test predictions on the frozen target
                                      │
Orchestrator  Resolve discrepancies in the plan before dispatch
                                      │
Implementer   Production change and unit tests for 100% changed-line coverage
                                      │
Orchestrator  Freeze the candidate and plan in a Forge capture
                                      │
Tester        Run all required suites and publish one shared factual report
                                      │
Reviewers     Read the same evidence and return independent assessments
                                      │
Orchestrator  Route the findings
              ├─ Code or unit test defect → repair → new capture
              ├─ Missing evidence → tester completes the record
              ├─ Fundamental scope conflict with consensus → To Do → new planner
              ├─ Disputed scope → pause affected work → scope decision
              └─ Passing and eligible → integration agent
                                              │
Integration   Land the code, publish reviewed requirements and archive feature tests
```

One capture identifies a particular proposal against a particular target. Bind its review to the plan revision, the published requirements it started from, the proposed changes, the candidate source and tests, and the test report. A result from another revision cannot silently replace evidence on this one.

## Planning owns the proposed requirements

Extend the [planner's existing assessment](../../../../harness/snippets/planning/procedure.xml.md#L3) with a proposed revision of the independent requirements. Start from the approved outcome and the active set at the target revision. For each acceptance criterion the planner provides the observable behaviour, relevant assumptions and how it can be checked or proved. Where the framework supports it, include the typed law, observations and generated cases described in [chapter 2](02-requirement-composition.md).

The plan identifies three groups before the implementer starts.

| Group | What the planner records | What the tester executes |
| --- | --- | --- |
| Retained historic requirements | The active requirements whose guarantees continue, including unaffected parts of a changed rule | Existing checks against the candidate |
| Historic requirements expected to fail | Exact old revision, affected clause, cases and conditions, predicted mismatch, reason in the approved outcome and any successor | The original checks unchanged, with their actual results visible |
| New or revised requirements | New wording, additions or replacements, links to their predecessors and the distinguishing observations | The proposed checks against the candidate |

An expected failure is a **prediction about a particular old guarantee**. It cannot excuse every failure in a suite. If the old rule covers multiple behaviours, preserve each unaffected obligation in the proposed active set. The planner submits the revision for review. The published requirements stay intact during the proposal.

There is a second meaning of historical failure in [Part 1](../testing-thesis.md#L177). An old implementation may already violate a requirement that remains valid. Keep that baseline discrepancy attached to its recorded target and evidence. It supplies no reason to retire the requirement. Equally, a new requirement that fails against the old implementation may simply demonstrate what the feature adds.

### Specifying the difference between revisions

For an intentional replacement, the planner can often predict how **both implementations** will behave under the old, new and retained requirements. Consider the same eligible task, wizard state and selection action in both revisions. Observe the step and the selected task immediately after selection, before any further input.

| Implementation | Old rule `W1@7` waits for Next | Proposed rule `W1@8` opens Details | Retained rule `W2@7` preserves the selected task |
| --- | --- | --- | --- |
| Frozen target before the change | Pass | Fail | Pass |
| Candidate with automatic advancement | Fail | Pass | Pass |

These are predictions. The tester can run the proposed check against the frozen target where the trigger exists, or supply matching evidence already recorded for that revision. A failure for the predicted reason shows that the check distinguishes this change. The original check on the candidate tests the converse prediction. The retained check asks whether the feature lost something it was meant to preserve.

Some additions have no corresponding action on the old target. Some refinements still satisfy the old rule. Record an unavailable comparison or predict compatible outcomes as appropriate. A missing binding, failed setup or unrelated exception supplies no evidence of the intended difference. An unexpected change outside the predicted cases remains visible to review.

### Checking the plan before implementation

Give the tester the proposed specification, frozen target and prediction matrix before dispatching the implementer. Bind the factual results to the plan revision, specification, target, bindings and environment. There are three useful checks at this point.

1. Type-check the proposed laws and generated checks. Check the proposed active set for joint consistency, required refinements and uniqueness where the outcome must be determined. The superseded and replacement rules in the example belong to different active sets.
2. Exercise the baseline row of the matrix wherever the trigger and observations exist. For `W1@8` a failure because the wizard stayed on Task supports the prediction. A failure to locate the wizard leaves it untested.
3. Identify the [controls and observations](03-interaction-graphs.md#running-the-same-procedure-in-different-environments) needed for the candidate. Distinguish [what the application can know when it acts](03-interaction-graphs.md#acting-under-uncertainty-and-verifying-the-result) from what the tester can establish later. Record which existing proof, binding or independent observation supplies each fact and which capability the feature must introduce.

The tester reports results without interpreting the plan. The orchestrator returns a broken specification to planning and missing execution evidence to the tester. An unexpected baseline result calls for examination of the prediction, the check and the observed behaviour before implementation begins. A new capability with no baseline counterpart can proceed with that limitation recorded and a specified candidate check.

Carry the results forward into the shared report while their inputs remain valid. Repeat affected checks after a relevant revision. Passing this stage establishes that the proposed experiment is coherent to the extent checked. Independent reviewers still judge whether it asks the right question.

## Implementation owns the code and unit tests

The implementer writes the production change and the unit tests needed for **100% coverage**. The implementer may inspect the source, reason through branches and explain which tests exercise each path. **The implementer must not run tests**, including individual cases, coverage runs, generated checks or a suite invoked indirectly through a checkpoint. The same rule applies during repair. Execution belongs to the tester.

The distinction between three sources of feedback matters here.

| Feedback | What it establishes | Who acts on it |
| --- | --- | --- |
| Compilation, type checking and static analysis | Which constructions violate the declared constraints or trigger a diagnostic | The implementer can use these directly during development, provided the command does not run tests. |
| Test execution | Which actual observations disagree with executable expectations | The tester reports the observations to all reviewers. |
| Independent review | Which requirement, production invariant, test or assumption accounts for the discrepancy | The orchestrator assigns the substantiated finding and supporting evidence to the appropriate role. |

Static feedback lets the implementer refine a representation as the work proceeds. The tester still records the required build and static checks against the captured revision. A broken unit test, an obsolete requirement and a genuine regression can all present as a failed test. The implementer receives a specific repair finding after review.

### Three test lifetimes

The [Visaris development practices](../../../../visaris/visaris-docs/DEVELOPMENT-PRACTICES.md#L11) place unit tests on feature branches. This makes it practical to write many more tests than the project would choose to maintain indefinitely.

| Test family | Lifetime of the active obligation | What it protects |
| --- | --- | --- |
| Feature unit tests | The change under review, including repairs | The current implementation, including branches and state that may disappear in the next refactor |
| Curated regression cases | While the case provides useful independent evidence in a separate maintained harness | A particular counterexample, boundary condition or ordering that could recur |
| Requirement-based tests | For as long as the corresponding requirement applies | The observable guarantee across implementations, with bindings and generated cases free to evolve |

A feature test can be valuable even if it is never run again after integration. Its author has the implementation, the reason for the edit and the relevant fixtures in front of them. Reconstructing that context later can be expensive. Requiring full coverage at that point gives the reviewers examples to inspect even in parts of the codebase where the maintained suites have little reach.

An accumulating backlog of failing tests erodes that benefit. Once failures are routine, an agent can plausibly attribute almost any new failure to an old fixture, another feature or an environmental problem. Subsequent agents inherit the same uncertainty. The suite may still execute a great deal of code while providing almost no usable indication of what a change broke. Eventually discarding the entire suite loses the useful cases along with the obsolete ones.

The proposal bounds responsibility at each capture. The implementer owns defects in the new unit tests. A claim that a failure predates the feature needs evidence on the relevant baseline. A new test can expose an older product defect, which still needs an explicit decision against the active requirement. The tester records blocked observations and reviewers keep them unresolved. Moving a test to the archive after integration cannot excuse a failure during review.

### What 100% coverage means

The plan fixes the coverage metric and eligibility rules in advance. Following the existing [feature-branch test scope](../../../../harness/snippets/implementation/procedure.xml.md#L3), the default is **every added or modified executable production line**. The tester derives the denominator from the captured change, includes eligible files that never loaded and measures coverage from the unit suite alone. Missing instrumentation leaves coverage unknown. A change with no eligible lines has no applicable percentage.

The implementer's handback identifies the exact change, tests and intended coverage. The tester supplies the measurement. The implementer cannot edit the independent laws or expand the list of expected historic failures to make the candidate pass.

Over successive features, distinguish **historical implementation coverage** from **active regression coverage**. The first records which code was exercised when it was introduced or changed, with the revision, tests and results. The second asks what the maintained suites exercise on the current target. A later change to a caller can alter the behaviour of an untouched line. Adding together old coverage percentages cannot establish present protection.

The 100% rule can therefore spread verification through a sparsely tested codebase as it changes. How much protection survives integration depends on what the project retains and what its types and proofs guarantee. Even a deletion that leaves no new executable lines can remove a guard. The obligation to preserve the affected behaviour still applies.

### Reviewing the reason for a guard

A recurring risk in successive agent changes is that a defensive branch becomes the next agent's evidence for what the domain allows. A unit test written to cover the branch can reinforce that reading. A later change to a shared type or stored representation may then break a distant consumer even though the local code and tests still agree.

**What would go wrong on a reachable production history if the guard were removed?** Start with the normal entry point and recover the [parent obligation and original domain](02-requirement-composition.md#encoding-guards-in-requirements) independently of the branch. Trace the information available at the decision. Check both outcomes, including what gets discarded, deferred or refused.

For a proposed guard, seek one history on which the selected branch violates the law. To establish that *no* binary guard using the same information could work, look for two histories that appear identical at the decision and force opposite choices. In the latter case, rewriting the condition cannot solve the problem. Identify the missing fact or a fallback that works in both histories.

| Situation | Review consequence |
| --- | --- |
| A type or preceding validation excludes the value. | Cite the construction or proof. Check the external boundary where an invalid value can first arrive. |
| The input is reachable and an existing operation already yields the required result. | Cite the algebraic law. Check observable effects separately. An optional shortcut needs a reason and an equivalence argument. |
| A reachable history violates a requirement without the check. | Identify the counterexample and enforce the invariant where the invalid state first enters or the transition occurs. |
| Safety depends on an undocumented assumption about callers or the environment. | Record the assumption for a scope decision before changing the model around it. |

In the [replicated counter](02-requirement-composition.md#when-a-guard-becomes-an-accidental-specification), deleting the equality shortcut is an equivalent mutation for the pure result. A test requiring the shortcut to run would preserve an implementation detail. Replacing equality of replica states with equality of totals is a different mutation. The independent increments distinguish it. Preserve that history and the contribution law in the review evidence.

The requirement itself admits a subtler mutation. Restrict the merge obligation to comparable replica states. The old merge still satisfies the weakened rule, so consistency checks can pass. If the remaining laws require only associativity, commutativity and idempotence, choosing the lexicographically larger vector now passes too. It agrees with the join on comparable pairs and loses a contribution on the concurrent pair. Keep the original domain fixed when comparing revisions. Ask which previously forbidden behaviour the new condition admits, even when the current implementation still passes every generated check.

For a shared representation, follow its writers, readers, storage round trips and later operations across module boundaries. Ask which distinctions each consumer needs. If a guard is retained for efficiency, record the law that makes it sound beside the decision. Changing that law or narrowing the supported histories belongs in the planner's revision comparison, even when the edit began as a local coverage repair.

### When a changed line appears unreachable

First ask which production guarantee excludes the path. An exhaustive switch may have a compiler-required fallback. An input validator may make a later defensive check redundant. A value supplied by a future library version or a malformed external payload may still reach the supposedly impossible branch. A label such as `default` or `unreachable` settles none of these questions.

If a project permits exclusions, restrict them in advance to lines with a demonstrated impossibility under the supported domain. For each proposed exclusion identify the location, the type, proof or dominating validation that excludes the path, and the assumptions under which it holds. Reviewers verify the argument and whether the code is needed. An unsupported assumption remains a scope question. Avoid creating a test-only route into an impossible state to change the percentage.

Publish both counts. For example, 24 of 25 changed lines exercised with one independently justified exclusion gives 96% raw coverage and 24 of 24 eligible lines exercised. The exclusion stays visible with its justification. Without that justification the uncovered line remains a gap. The implementer cannot change the denominator.

## One tester produces the evidence

A single test runner or dedicated tester agent owns execution for the capture. It runs the complete inventory of ordinary project suites and requirement-based tests for the ticket and its required checkpoints. Each scheduled check runs once per required configuration, regardless of the number of reviewers. Several machines may be needed, but every reviewer receives the same result document.

| Evidence | Question the execution addresses |
| --- | --- |
| Build, static checks and proof checks | Did the specified targets build and the declared checks complete? |
| Implementer-authored unit tests and coverage | Which tests passed, which lines and branches ran, and which locations remain uncovered? |
| Historic and proposed requirement suites | What did the candidate do for each retained, superseded or new obligation? |
| Integration, API, storage and interaction procedures | Which boundaries, identities, state changes and histories were observed? |
| Applicable UI, system and other project tests | Which behaviours were exercised in each required runtime or environment? |

The tester records the inventory, versions, environment, inputs, measured coverage, case results, expected and actual observations, diagnostics and links to the underlying evidence. Record missing, skipped, blocked and incomplete checks explicitly. A failing suite should leave the remaining independent suites runnable.

Use the test runner's coverage data or add instrumentation to the harness. Include per-location hit counts, branch outcomes and the cases that exercised each location where available. A suite-wide count cannot identify an individual case. Mark unavailable detail explicitly and preserve the raw report. Reviewers can use it alongside the test source and the implementer can receive exact uncovered locations with a repair finding.

The report contains mechanical comparisons only. Explanations of cause, judgements about the requirement, suggested fixes, severity and recommendations about integration belong to review. The planner's predictions can be displayed alongside the observations with their provenance intact.

### Example of the shared result document

The following extract uses fictional identifiers and measurements for the wizard example. The full document would include every scheduled check.

```text
Ticket W       Plan 3       Capture 2       Target B       Candidate C
Active requirements R7      Proposed revision R8      Environment E1
Baseline B   W1@7 Pass   W1@8 Fail (Task remained open)   W2@7 Pass
Unit tests  9 passed / 9 run      Changed executable lines  24 / 24
Exclusions  none   Coverage gaps  none   Evidence  unit-coverage-C
Sample location  choose:41   Hits 12   Cases T1,T2,T3   Branches 2/2
```

| Case | Plan entry | Required observation | Actual observation | Result |
| --- | --- | --- | --- | --- |
| `W1@7 / choose` | Predicted mismatch on step | Task remains open | Details opened | Fail |
| `W2@7 / choice` | Retain | Selected task is T | Selected task is T | Pass |
| `W1@8 / choose` | Replace `W1@7` | Details opens | Details opened | Pass |
| `W3@8 / back` | Add | Task T remains selected | Task T remains selected | Pass |

The report preserves the failure of `W1@7`. It gives no verdict on whether advancing was intended. If `W2@7` had also failed, the prediction about `W1@7` would say nothing about the lost selection.

Reviewers do not rerun the suites. If an observation is missing, reviewers request it through the orchestrator and the tester adds the evidence once for everyone. An interrupted attempt or a deliberate repeat to investigate variability remains visible alongside the earlier result. A repaired candidate receives a new capture and its own report.

## Independent review and the route back to To Do

Each reviewer reads the ticket, original requirements, proposed changes, code, tests and common report. Each returns an independent [checklist and findings](../../../../harness/snippets/review/procedure.xml.md#L3). The shared report saves execution time. Reviewers still have to trace the normal production path and decide whether the planned changes preserve the approved outcome.

Three questions can have different answers on the same capture.

| Question | What a reviewer could learn from the wizard |
| --- | --- |
| **Implementation coverage** — Which eligible lines ran? | All 24 changed lines ran. The figure says nothing about whether a new branch was necessary or whether both outcomes of a condition occurred. |
| **Requirement coverage** — Which obligations were exercised or proved, under which assumptions? | The evidence covers advancement and retention for the chosen task. A rule distinguishing single from multiple eligible tasks would need both situations examined. |
| **Test adequacy** — Which plausible mistakes would escape detection? | If every fixture chooses the first task, an implementation that always stores the first task can satisfy every assertion. Selecting the second task distinguishes it. |

The same reasoning applies to apparent proof success. Inspect the quantified domain, the trigger and the proposition established about the production operations.

### Reviewing the tests as code

The unit tests, fixtures and assertions are part of the reviewable change, even when their active lifetime ends at integration. For a covered path, trace how the fixture reaches it, which part of production actually executes, what the test observes and why the expected result follows from the requirement. Look for assertions that repeat the implementation's calculation, mocks that supply the very result at issue and tests that would pass if the effect disappeared.

Consider the [late response](03-interaction-graphs.md#from-a-feature-test-to-a-reusable-history). A test that delivers both responses can exercise both sides of the identity check. It may still assert only that B remains selected. Suppose a mutation removes the guard so that the obsolete response overwrites the displayed details.

| Fixed check | Correct implementation | Implementation with the guard removed |
| --- | --- | --- |
| B remains selected | Pass | Pass |
| B's details remain visible after A completes | Pass | Fail |

The first assertion establishes something useful about selection while missing the display defect entirely. A reviewer can see the gap in the source. [Mutation testing](../testing-thesis-pt2.md#L155) can demonstrate it experimentally. Starting from a passing check, the tester changes one thing in a disposable copy, runs the unchanged checks and records which observations differ. Separate an invalid mutation or failed setup from a detected behavioural difference.

A surviving mutation may preserve the required behaviour, expose an unexercised history or reveal a missing assertion. The [two counter mutations](#reviewing-the-reason-for-a-guard) show why asking an agent to make every mutation fail could entrench an unnecessary guard. Reviewers assess which explanation fits. A detected mutation demonstrates sensitivity to that fault alone. Prefer targeted trials on important invariants, new requirements, reusable components, suspiciously weak assertions and cases proposed for permanent retention.

### Routing findings

The orchestrator routes the evidence according to the finding.

| Finding | Route |
| --- | --- |
| The requirement is sound and the implementation or an implementer-authored test is wrong, broken or incomplete. | Assign a specific repair on the capture. The tester measures the successor. |
| Evidence is incomplete, ambiguous or tied to the wrong inputs. | Obtain the missing evidence from the tester. Keep the criterion unresolved. |
| The new requirements or the expected historic failures are fundamentally incompatible with the approved outcome. | On reviewer consensus, return the ticket directly to **To Do** for a **different planner**. |
| Reviewers disagree on a substantiated scope conflict. | Pause the disputed repair and integration. Refer the competing interpretations to the scope owner. |
| Required checks pass, including the feature unit suite and coverage gate. Reviewers confirm every exception against the precise historic clauses being superseded. | Check Forge eligibility and hand the approved capture to the integration agent. |

A predicted failure that does not occur also deserves review. The old and new rules may be compatible, or a case may have missed the difference. Neither a surprising pass nor a matching failure is sufficient authority to archive a rule.

**The return to planning is a separate path from implementation repair.** Consider two possible tickets behind the same report.

- **Advance on every selection.** The change from `W1@7` to `W1@8` matches the approved scope. Reviewers can accept the historic mismatch if the remaining evidence supports the change.
- **Advance only when there is a single eligible task.** The planner wrote an unconditional rule and marked every old waiting case as expected to fail. The code and unit tests can match that plan perfectly. The revised plan must retain the waiting requirement for multiple choices. Asking the implementer to repeat the work against the same plan preserves the error.

For this proposal, consensus means all assigned independent reviewers explicitly agree on the same material incompatibility and cite the affected requirements and approved scope. The orchestrator records that agreement, preserves the capture, report and findings, stops repair and integration of that proposal, and returns the ticket to **To Do**. A different planner starts from the approved outcome and the conflicting evidence, free to reconsider the interpretation that produced the first plan. The revised plan goes through a fresh assessment. No old prediction or verdict carries forward automatically.

Suppose one reviewer asks for the waiting step to be restored and another cites the unconditional replacement law. The orchestrator sends the competing readings, the exact clause, the distinguishing case and the evidence to the designated scope owner. Record the decision alongside the original verdicts. If the owner confirms the plan, reviewers assess the candidate against that clarification. If the owner determines that the plan conflicts with the approved outcome, record that explicit decision and return the ticket to **To Do** for a different planner. This second route relies on the owner's authority and records the disagreement accurately.

A change to the approved outcome still belongs to the person authorised to make it. The proposed route extends [Forge's current finding dispositions](../../../../harness/snippets/forge/forge-review-reference.xml.md#L15) and should preserve the original verdicts.

### Could some findings go directly to repair?

The initial procedure sends the report to independent review. A possible experiment would let the orchestrator return a narrowly defined mechanical defect before convening every reviewer. A compilation diagnostic in the submitted source, an undiscovered test file or an instrumented coverage gap can sometimes identify a precise correction without judging behaviour.

A failed assertion in a brand-new unit test still needs independent review. A wrong expectation and a production regression can produce the same failure. Automatically returning each failure to its author would recreate the cycle of editing towards a passing test through an intermediary. Historic and proposed requirement discrepancies always go to review, including when a mechanical problem appears alongside them.

If trialled, retain the original capture and report, restrict the return to the recorded defect and run the successor through the tester. Escalate ambiguous or repeated failures to review. The tester continues to supply facts and the implementer continues to work without running tests.

## Integration publishes the new requirement set

Once the reviewed capture is passing, eligible and authorised for integration, the integration agent takes responsibility for both the code and the requirement history.

1. Confirm the exact target, active specification revision, reviewed proposal and shared report. If composition with newer work changes the behaviour or the relevant requirements, return the affected checks to the tester and obtain the necessary review of that composition.
2. Prepare the archive of historic requirement revisions confirmed as superseded, their old checks and the evidence for the predicted failures. Keep their identities, reason for retirement and links to successors.
3. Prepare replacements, updates and additions, including their laws, cases and bindings. Preserve unaffected requirements. Verify that the resulting active set matches the one reviewed for the candidate. Publish the archive and active revision with the authorised code landing. If the landing is rejected, the old requirements stay active.
4. Record the landed code revision, corresponding specification revision, archive references and evidence together in the integration receipt. Where separate repositories are involved, track each publication and recover an interrupted handoff from the recorded revisions before declaring the ticket complete.

For the **advance on every selection** ticket, `W1@7` moves to history, `W2@7` remains active, `W1@8` replaces its predecessor and `W3@8` enters the active set. Future work is checked against the new behaviour. The reason for the change remains recoverable.

### What survives a feature branch

The requirement archive records how the product contract evolved. The existing [feature-branch unit test archive](../../../../harness/snippets/integration/procedure.xml.md#L7) gives the integration agent a separate place to preserve non-conflicting feature tests outside the active suites. An archived test can be recovered for its original revision without imposing a maintenance obligation on every subsequent change.

Selection starts during review, while the reason for a test is still visible. A reviewer identifies cases worth keeping and records the smallest relevant history, the observation that distinguishes success from failure and the reason it matters. Useful candidates include a case that exposed a defect missed by the active requirements, changed a review decision or detected a plausible fault that the maintained suite accepted.

Consider the [late response in chapter 3](03-interaction-graphs.md#from-a-feature-test-to-a-reusable-history). One temporary callback test can lead to several decisions.

| Discovery | What the project keeps |
| --- | --- |
| The current implementation calls a particular cancellation helper. | Archive the test with the capture. A future implementation may discard stale responses by other means. |
| Completing B before A can leave B showing A's details. | Extract the schedule and observable result into the separate regression harness. The case remains usable after the callback disappears. |
| An obsolete response must preserve the current selection and its displayed details across all permitted schedules. | Propose the general law for planning and independent review. Establish its scope, including repeated selections of the same key, from the approved behaviour. |
| Only a response belonging to the current request may update the display. | Where that stronger rule is justified, a checked transition can require evidence of matching request identity. An observation at the API boundary can still check that the binding associates replies with the right request. |

The integration agent archives the feature tests and carries forward the reviewed selections. A regression case joins the maintained harness once its independent expectation and execution have been checked. A proposed law follows the same planning and review route as any other requirement. If the discovery exposes a defect in the current proposal, the repair or replanning decision still applies before integration.

This gives the feedback loop a longer timescale. A test can reveal a counterexample, the counterexample can expose a missing invariant, and a type or proof can eventually exclude the error throughout the production operations. At that point a reviewer can retire redundant implementation checks while preserving evidence for the boundary assumptions the proof relies on.

## How to assess the procedure

Withholding test execution from the implementer has a measurable cost. A trivial error in a fixture may consume a whole extra capture and review. The anticipated benefits are fewer duplicate suite runs and fewer edits that drift away from the intended feature while chasing a failure. Both are hypotheses.

The shared reports make the first submitted capture observable. Across comparable changes, track the following separately.

- Plan defects caught before implementation and predictions contradicted by the frozen target.
- First captures satisfying the intended requirements, broken fixtures, failed assertions and coverage gaps.
- Findings that required a code repair, a test repair, more evidence or a new plan.
- Suite executions, time waiting for the tester, reviewer time and rounds to resolution.
- Cases that would have qualified for direct mechanical repair and how often reviewers discovered a behavioural issue in the same capture.

Keep prediction matches, baseline defects and unavailable evidence separate from implementation errors. The last comparison lets the project estimate the cost and risk of bypassing review before adopting that shortcut.

A high first-pass rate alone could reward weak checks. Examine it alongside defects found after integration, the behaviour those checks missed and whether curated cases or stronger laws subsequently detect it. The longer-term question is whether each round of feature work leaves the project better able to recognise a regression at a sustainable maintenance cost.
