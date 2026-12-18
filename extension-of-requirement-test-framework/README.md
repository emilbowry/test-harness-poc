# Compositional requirements and generated conformance testing

**Design proposal · 16 December 2026**

[Requirements as types, Part 1](../testing-thesis.md) · [Part 2](../testing-thesis-pt2.md)

Suppose two workers see the same Settings screen. Both have Options switched off. One has left online history enabled and the other previously disabled it. Both can switch Options on. When they do, they should see different things.

That distinction between **what can be done now** and **what happens next** gives us a way to decompose the verification of an interface. A component describes a choice. A composition determines when that choice is available, which state it acts on and how its consequences appear. The same reasoning applies to a sequence of functions, a store and an API.

The proposal extends the requirements system in three directions.

1. **Compose requirements.** Derive the guarantees of a larger unit from the contracts of its constituents and the laws of the operation that combines them. Identify the obligations introduced by connecting the parts.
2. **Compose executions.** Run actual operations in sequence, retaining mutable state, results and effects. Reuse the independent checks for each operation and add checks that only make sense over the history.
3. **[Compose evidence](03-interaction-graphs.md#composing-evidence).** Determine which proofs, observations and environmental guarantees together distinguish a violation. Derive the missing instrumentation or independent observation from histories the current harness cannot tell apart.

## The argument

| Chapter | Question | Worked example |
| --- | --- | --- |
| [1. Composing user interfaces](01-ui-composition.md) | When does equivalence of atomic components extend to a screen? | Folded Options, a dependent wizard and a modal |
| [2. Composing requirements](02-requirement-composition.md) | What can we infer about a larger requirement before any target runs? | Advancing a wizard and [preserving concurrent contributions in a replicated counter](02-requirement-composition.md#when-a-guard-becomes-an-accidental-specification) |
| [3. Executing interaction graphs](03-interaction-graphs.md) | How much of an application journey can we exercise by chaining individual operations? | Save, reopen, complete and synchronise through an API boundary |
| [4. Requirements and testing in Forge delivery](04-forge-orchestration.md) | How can agents share a type-driven and test-driven development process? | A wizard changes its behaviour and a feature test reveals a missing guarantee |

Each part has value on its own. A component library can acquire precise, portable contracts before there is a screen description language. A generated procedure can exercise storage and service interactions before there is any UI automation.

[Guards](02-requirement-composition.md#encoding-guards-in-requirements) and [harness observations](03-interaction-graphs.md#acting-under-uncertainty-and-verifying-the-result) connect all three arguments. If two histories look identical, a guard needs an action that works in both. A harness asked for an exact verdict needs the same answer in both. Retrying a submission safely can require less information than establishing whether the first attempt committed.

The final chapter takes the synthesis of type-driven development (TyDD) and test-driven development (TDD) in Part 1 into the delivery process. A planner describes [what must change and what must survive](04-forge-orchestration.md#specifying-the-difference-between-revisions). One tester checks the plan against the frozen target before implementation and later supplies a common factual record to independent reviewers. Their findings determine whether the ticket needs a repair, a new plan or integration.

The proposal pairs [100% unit coverage of eligible changed production lines](04-forge-orchestration.md#what-100-coverage-means) with [three different test lifetimes](04-forge-orchestration.md#three-test-lifetimes). A feature test can finish its job in one review. Reviewers [inspect the tests as code](04-forge-orchestration.md#reviewing-the-tests-as-code) and can use mutation testing to find faults that the assertions miss. A useful counterexample can enter a separate regression harness. A general law discovered through that example can constrain future implementations once its intent is independently established.

## Two independent trials

The delivery proposal could be assessed against the existing [mobile specification](../../../../visaris/visaris-testing/mobile-spec/README.md) with one behaviour change, a frozen target and a shared report. The [assessment questions](04-forge-orchestration.md#how-to-assess-the-procedure) concern review effort, failure attribution and the quality of the evidence. This trial can use the existing suites.

Separately, the [overlapping requests](03-interaction-graphs.md#overlapping-requests) example could test the composition argument with two selections and two responses. Begin with a probe that sees only the selected key. Introduce a stale display update and determine which additional observation distinguishes it. This trial needs no change to Forge.

## Relationship to the testing thesis

[Part 1](../testing-thesis.md#L27) expresses atomic requirements in EARS, gives them types and laws in F*, and generates native conformance tests. [Part 2](../testing-thesis-pt2.md#L40) separates well-formedness, consistency and determinacy, implementation conformance, and specification adequacy. Those judgements continue to apply at every level of composition.

[Part 2, section 6](../testing-thesis-pt2.md#L219) deliberately keeps the suites on either side of a shared type independently runnable. It also sketches [procedures with named intermediate results](../testing-thesis-pt2.md#L248). Both ideas survive here. A producer can be checked against its own inputs, a consumer against the full domain it promises to accept, and a third experiment can pass the producer's actual result through the real boundary to the consumer.

The [framework](../../../../visaris/visaris-testing/mobile-spec/framework/README.md) separates the specification from the target binding. In the proposed extension, F* describes the operation, its legal continuations and the observations that would satisfy the requirement. A binding supplies the native calls and observations. A procedure selects how to compose those calls. Changing the target can change how an observation is obtained. Changing what counts as success is a change to the requirement.

The [archived discussion](../../../../archive/logs/ui-test-framework/transcript.jsonl) motivates the UI argument. Some responses in the archive are abbreviated. The chapters develop the reasoning independently, using the earlier UI libraries and the [mobile specification](../../../../visaris/visaris-testing/mobile-spec/README.md) as examples. Mathematical statements and pseudocode describe a proposed design. The examples establish no new native, device or cloud test results.
