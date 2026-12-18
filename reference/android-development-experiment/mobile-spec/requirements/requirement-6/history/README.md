# Chronology and root occurrence history

[Requirements 6.1.15–16](../REQUIREMENT.md#L25) · [Requirement 6.9.18](../REQUIREMENT.md#L138) · [Chronology laws](Chronology.fst) · [Occurrence laws](Occurrences.fst) · [Test projections](Suite.fst) · [Target bindings](CONFIG.pkl)

The historical [workflow description](../../../../../../forge/docs/internal/visaris/data-model/workflow/phases-and-settlement.md#deriving-phase) distinguishes the opening datum of a generation from the phase value calculated from deltas. Two successive generations can have the same phase. Counting distinct root boundary identities preserves their separate occurrences. The [restart description](../../../../../../forge/docs/internal/visaris/data-model/workflow/restarts-history-and-root-coupling.md) also allows a retained workflow identifier across separate cycles. Callers must select the intended history before invoking these operations.

## Observation boundaries

The historical description uses dev revision `f104805c`. This suite targets the public [ontology exports](../../../../../development/core/testing/libraries/data-model/core/ontology/src/index.ts) at testing revision `c96c3a1919aede3645a0877c4ada42be2d0d758e`. The historical documents give the domain rationale. Exact comparison signs, tie spelling and the empty index are proposed compatibility requirements based on the [frozen public operations](../../../../../development/core/testing/libraries/data-model/core/ontology/src/phase.ts).

| Operation | Native inputs | Observation and independent checks |
| --- | ---: | --- |
| `compareCreatedAt` | 12 ordered pairs | Compare exact instants, including equal spellings of different precisions and differences of one nanosecond. |
| `compareDatumPresentationOrder` | Same 12 pairs | Independently call the presentation export. The public input exposes just the creation time. Two equal instants must tie. |
| `settledAt` | 10 nonempty sequences | Return one supplied spelling at the maximum instant. Any supplied spelling of the latest instant is accepted in a tie. |
| `heldTotals` | 4 deliveries | Observe the phase for each holding independently, including the non-minimal node, shared identities, cancellation and replay. |
| `phaseIndex` | 8 lists of opaque identifiers | Return the number of distinct boundary identities less one. The empty list yields −1. Replaying an identity leaves the index unchanged. |

[Availability](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/availability.ts#L74) supplies the IDs from selected root occurrences. The [emission planner](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/relational/emission.ts#L57) checks for a nonempty boundary list before asking for `settledAt`. It retains creation times equal to the resulting threshold. The [initial checkout recovery check](../../../../../development/core/testing/libraries/services-shared/workflow-runtime/src/sync.ts#L37) refuses recovery if a pending time is at or below its root time. The comparison can agree while admission differs. Selecting opening evidence and later responses in 6.1.12–13 and selecting a workflow in [3.9.5](../../requirement-3/REQUIREMENT.md) remain separate caller decisions.

## Model assumptions

- The times are already valid UTC calendar dates with years 1000–9999, whole seconds 00–59, no fractional part or one to nine decimal digits, and either an explicit final `Z` or an omitted UTC suffix. Calendar validation, timezone offsets, leap seconds, and the offline placeholder's empty time are outside the native cases. The formal coordinate type bounds each component separately and admits a superset of valid calendar dates. Its ordinal key allocates 31 positions per month to preserve ordering. Elapsed time has no interpretation in this model.
- The [operating qualification](../../../../../../forge/docs/internal/visaris/data-model/workflow/convergence-and-guarantees.md#operating-assumption-synchronised-non-malicious-clocks) concerns clock reliability at capture. Ordering supplied values cannot establish that device clocks were synchronised.
- Identifiers encode equality alone. The cases use short distinguishable strings as opaque stand-ins. They provide no evidence about identifier derivation, hash collisions, generation selection or whether a device can reach a particular history.
- The runner receives ordinary `{createdAt}` records and unchanged arrays of records or IDs. The model compares mathematical nanosecond ordinals. It never sends those ordinals to JavaScript or normalises native outputs before checking them.

## Evidence

F* checks sign determinacy, reversal and transitivity, fractional trailing-zero invariance, UTC suffix invariance, and separation of distinct whole seconds. For every nonempty abstract sequence, the settlement witness satisfies membership, maximality and the tie rule. All permitted answers represent the same instant. The index proofs cover appending a replay, appending a new ID and exchanging the first two IDs.

The holding operation checks 6.1.10 directly. The two comparison exports exercise the same three requirements in 6.1.15. Together with the occurrence index (6.1.16) and timestamp selector (6.9.18), that gives twelve operation-specific checks across nine distinct leaves. Each check has a countermodel to its deletion among the alternative observations. For example, either spelling in a two-element latest-time tie satisfies membership and maximality. Selecting an earlier supplied time when the maximum is tied violates 6.9.18.3. A later invented timestamp in a singleton case violates just 6.9.18.1. These checks discriminate between the declared laws. They cannot establish that the list of business questions is complete.

Run from the specification root for 46 native observations. The second command also exercises the listed mutations.

```sh
./checkpoint --suite history
./checkpoint --suite history --mutate
```
