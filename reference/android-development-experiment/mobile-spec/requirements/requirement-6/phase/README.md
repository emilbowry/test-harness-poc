# Phase aggregation

[Requirements 6.1.10–11 and 6.1.14](../REQUIREMENT.md#L18) · [Model](Phase.fst) · [Proofs](Invariance.fst) · [Cases](Deliveries.fst) · [Certified projection](Suite.fst) · [Public binding](CONFIG.pkl)

The [historical workflow description](../../../../../../forge/docs/internal/visaris/data-model/workflow/phases-and-settlement.md#deriving-phase) at `f104805c` defines a minimum over sums of distinct contributions at each node. The [holdings model](../../../../../../forge/docs/internal/visaris/data-model/workflow/datums-notes-and-holdings.md) permits one identity at several nodes. The frozen [public operation](../../../../../development/core/testing/libraries/data-model/core/ontology/src/phase.ts#L33) at `c96c3a19` has the same Git blob as the historical file. The binding calls `phase` from the package root of `@visaris/ontology` with the supplied array in delivery order, preserving duplicates.

## Observation boundary

For each node with at least one numeric delta, sum one weight for each distinct datum held there (6.1.10). The result must be no greater than any such sum (6.1.11.1) and equal one of them when any exist (6.1.11.2). If no node has a numeric delta, the result is zero (6.1.14). An omitted delta and an explicit JavaScript `undefined` both leave a placement unweighted. A numeric zero participates in the minimum.

| Supplied placements | Node sums | Result |
| --- | --- | ---: |
| A holds x +1 and y +1. B holds x +1 twice. | A = 2, B = 1 | 1 |
| A holds x +1. B holds a contribution with an absent or explicitly undefined delta. | A = 1 | 1 |
| A holds x +1. B holds a contribution with a numeric zero. | A = 1, B = 0 | 0 |

These [independent examples](../../../../../../forge/docs/analysis/testing-thesis-pt2.md#first-proposed-suite--phase) distinguish counting a replay, counting an identity only globally, and conflating absent and zero. Every supplied fixture has an independently written absolute result alongside the executable witness. A constant witness could preserve order and replay while failing those examples.

Eligibility assumes a supplied scope, exact string identities and consistent numeric weights for each datum across the delivery. A row with no numeric weight supplies no evidence for a sum. The model permits signed integers, including weights beyond a single client action. The native sample domain limits the sum of absolute input weights, including replays, to `2^53 − 1` to keep intermediate JavaScript sums exact. The model checks eligibility before emitting a case and separately requires that all fixtures are eligible. Conflicting numeric evidence has no specified answer here.

[Selecting rows through a boundary](../../../../../development/core/testing/libraries/data-model/core/ontology/src/workflow-phase.ts), applying a pinned work policy, determining witnesses, normalising contributions and deciding settlement have separate responsibilities. This operation returns a number even for a negative aggregate. A direct call establishes no application journey reaching that phase.

## What is proved

`correct` constructs a result satisfying the three clauses. `unique` proves that every satisfying result equals it. The bound alone would allow a value below all node sums. Attainment alone would allow any node sum. The empty case supplies the otherwise unconstrained answer when no node contributes. Alternative result probes exhibit a counterexample to deleting each clause while retaining the others.

The native operation returns only a number. The support for 6.1.10 comes from the proof of the model's counting rule and the resulting observations on replayed inputs. The operation never exposes its own intermediate sums.

`distinct_key` shows why comparing entire numeric placements is sufficient under consistency. `discard_weight` shows that removing all copies of a placement removes its contribution just once from the appropriate sum. `equal_sums` lifts this to two lists with identical sets of placements. `invariant` transports lower bounds and attained values between such lists, proving invariance under arbitrary permutation and repeated delivery. `replay` instantiates insertion at any position where the placement already occurs elsewhere.

## What is executed

Run `./checkpoint --suite phase` from the specification root for 25 observations each in Node, macOS JavaScriptCore and host QuickJS-NG. The latter two use a neutral bundle of the public function. The suite does not load the mobile application. Add `--mutate` to exercise the selected F* vocabulary and law definitions and the public TypeScript operation in isolated Node copies. The proofs quantify over mathematical values. The native evidence covers only the listed deliveries at this public function.

Run `./checkpoint --requirement 6.1.10` to list the indirectly supporting cases. The [case catalogue](../../../generated/phase/catalogue.json) names the input groups that link them to the proof. The [typed predicates](Deliveries.fst) remain available for mutation diagnosis if a changed law breaks downstream certification. A changed verdict on a fixed observation is required for detection.
