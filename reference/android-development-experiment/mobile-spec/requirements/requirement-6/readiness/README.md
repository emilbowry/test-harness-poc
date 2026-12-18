# Offline sign-off readiness

[Requirements 6.5, 6.6 and 6.9](../REQUIREMENT.md) · [Laws](Readiness.fst) · [Probes](Suite.fst) · [Node binding](Bindings.mjs)

Run `./checkpoint --suite readiness` from the specification root. The suite has 52 native cases and 28 clause checks across 27 distinct leaves. The Node target uses the [relational ports](../../requirement-7/relational/Ports.mjs) with the frozen Work Surface and offline sign-off operations.

## Inputs and observations

| Operation | Cases | Behaviour checked |
| --- | ---: | --- |
| `reviewVisit` | 42 | Opening evidence, delayed colleague contributions, hidden findings, linked placements, repeated visits, draft disposition and the result of signing off, reopening the SQLite file and signing off again. |
| `membershipChange` | 2 | Departure before confirmation and departure after sign-off. Checks membership, the action offered and outbound work. |
| `commitGroup` | 6 | Three draft arrangements with successful release or injected failure before savepoint release. A new connection reads the sign-off, draft identity, state and placements. |
| `successorEvidence` | 2 | The receiving worker's contribution history presents the original finding and repair separately in newest-first order, preserving witnesses, notes and photo bytes even for identical captions. |

The encoded role grants and opening history determine the review mode. A propagation grant and at least one pre-existing finding due at this stage require individual review. Each due placement then needs a later verdict, and any private draft blocks sign-off. Group review accepts a response on a linked placement and permits eligible drafts to be completed together. A filter changes the visible list while outstanding obligations still apply. A failed item returning for repair and then review needs fresh responses each time. Previously advanced work stays ahead.

The binding observes the full ordered draft titles and severities from the raw sign-off plan, including during blocked review. The [plan builder](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/sign-off-presentation.ts#L57) retains the draft inventory. The [native presentation mapping](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Worker/SignOff/SignOffPresentationMapping.swift#L48) separately chooses the blocker or group action. This suite checks readiness and persisted command effects. Native gestures and alert presentation are outside its boundary.

## Frozen difference and limits

At `testing@c96c3a19`, [state.ts lines 110–144](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/state.ts#L110) selects individual review by position 2. This contradicts 6.5.12 when there is no due finding, the role at position 2 lacks propagation or a role at position 1 or 3 permits it. Eleven visit observations differ. Seven differ in the plan flag alone. Four also change command eligibility, covering a saved draft, a partial group response and two plain responses where verdicts are required.

The cases include three- and four-stage policies, renamed roles and reassigned grants. Supplied peer responses and partial placements exercise the receiving boundary. They make no claim about which inputs a particular editor can create. The rollback fault exercises SQLite atomicity within one process. Process death, physical storage loss, remote settlement and photo decoding remain outside these checks.
