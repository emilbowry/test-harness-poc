# Migration conformance · 17 December 2026

**Experimental satisfies eight more requirements than testing.** It keeps all four existing passes. The archived implementation passes all 164 requirements with a verdict. Two photo markup checks remain blocked on every target.

The [166 requirements](INDEX.md) cover changes between the two historical revisions. These rates measure conformance to that subset of product behaviour.

## Results by requirement

| Frozen implementation | Pass | Fail | Blocked | Pass rate out of 164 |
|---|---:|---:|---:|---:|
| [archived-dev](../.project-local-home/migration-spec/receipts/comparison/final/archived-dev.json) | 164 | 0 | 2 | 100.00% |
| [testing](../.project-local-home/migration-spec/receipts/comparison/final/testing.json) | 4 | 160 | 2 | 2.44% |
| [experimental/shared-swift-android](../.project-local-home/migration-spec/receipts/comparison/final/experimental.json) | 12 | 152 | 2 | 7.32% |

Each requirement contributes its own test result, including parents. A requirement with two platform bindings needs both to pass. Experimental failed both platform checks on [12](requirements/requirement-12/REQUIREMENT.md) and [17.4](requirements/requirement-17/requirement-17.4/REQUIREMENT.md). Its raw receipt therefore contains 12 passes, 154 failures and two blocks across 168 bindings. The binding pass rate is **7.23%** of 166 with a verdict, or **7.14%** of all 168 scheduled. Use **7.32%** for comparisons by requirement.

All three engine runs returned status 2 because [12.1](requirements/requirement-12/requirement-12.1/REQUIREMENT.md) and [12.2](requirements/requirement-12/requirement-12.2/REQUIREMENT.md) require the disabled iOS Simulator. Confirming and cancelling photo markup remain unassessed. The six blocked rows account for every incomplete result. There were no missing tests, build errors or runtime errors.

## Shared passes and differences

All three implementations support administrator-only invitations during roster failures ([1.2.3](requirements/requirement-1/requirement-1.2/requirement-1.2.3/REQUIREMENT.md)), observation route wiring, alarm aggregation and service capacity settings ([4.4.1](requirements/requirement-4/requirement-4.4/requirement-4.4.1/REQUIREMENT.md), [4.4.2](requirements/requirement-4/requirement-4.4/requirement-4.4.2/REQUIREMENT.md), [4.4.3](requirements/requirement-4/requirement-4.4/requirement-4.4.3/REQUIREMENT.md)). These four passes explain why the historical target of zero passes on testing was inaccurate. Both testing and experimental still use a 600-second wake period where [4.4](requirements/requirement-4/requirement-4.4/REQUIREMENT.md) requires 60 seconds.

| Testing failed, experimental passed | What the test observed |
|---|---|
| [9.5](requirements/requirement-9/requirement-9.5/REQUIREMENT.md) | A visible diagram pin opens the finding hidden by a list filter. |
| [12.3](requirements/requirement-12/requirement-12.3/REQUIREMENT.md) | Reopening a draft preserves the remaining photo allowance. |
| [14.2](requirements/requirement-14/requirement-14.2/REQUIREMENT.md) | The Worker client distinguishes an unassigned account from an administrator-only account. |
| [17](requirements/requirement-17/REQUIREMENT.md), [17.3](requirements/requirement-17/requirement-17.3/REQUIREMENT.md) | An intermediate hierarchy level filters correctly. Ambiguous rows acquire no invented kind. |
| [18](requirements/requirement-18/REQUIREMENT.md), [18.1](requirements/requirement-18/requirement-18.1/REQUIREMENT.md), [18.2](requirements/requirement-18/requirement-18.2/REQUIREMENT.md) | Configured siblings retain their order and participate in observation and initialisation without a literal Vehicle label. |

The [overlap review](../../../forge/docs/analysis/change-analaysis/03-overlap.md) informed the analysis after the first run. Its partial overlaps have separate outcomes. For example, [18.3](requirements/requirement-18/requirement-18.3/REQUIREMENT.md) still fails on archive headings. A normal wait on fresh sign-in alone cannot satisfy [14.2.3](requirements/requirement-14/requirement-14.2/requirement-14.2.3/REQUIREMENT.md), which also requires a shorter wait during restoration.

## Findings on experimental

- **Role isolation ([1.10](requirements/requirement-1/requirement-1.10/REQUIREMENT.md), [1.10.1](requirements/requirement-1/requirement-1.10/requirement-1.10.1/REQUIREMENT.md), [1.10.2](requirements/requirement-1/requirement-1.10/requirement-1.10.2/REQUIREMENT.md)).** The mixed-grant account was rejected before selection. In a separate Worker-only setup that supported switching, the second role saw the first role’s pending work and evidence in all six histories. Both used the same store and encryption key. Returning to the original role in the same process produced a different observation lease. All 81 project requests omitted the selected stage.
- **Account revalidation ([14.2.1](requirements/requirement-14/requirement-14.2/requirement-14.2.1/REQUIREMENT.md), [14.2.2](requirements/requirement-14/requirement-14.2/requirement-14.2.2/REQUIREMENT.md), [14.2.4](requirements/requirement-14/requirement-14.2/requirement-14.2.4/REQUIREMENT.md)).** None of the 21 foreground histories requested a grant check. The draft stayed open, so the cases cannot establish how the client responds to a temporary failure, revocation or denied credentials. The shared transport also used the ordinary 60-second request timeout on restoration ([14.2.3](requirements/requirement-14/requirement-14.2/requirement-14.2.3/REQUIREMENT.md)).
- **Delayed pin selection ([9.5.1](requirements/requirement-9/requirement-9.5/requirement-9.5.1/REQUIREMENT.md)).** In all three filter-focus histories the late lookup opened the old editor. Selecting another row retained focus in the other three histories.
- **Photo choice ([12](requirements/requirement-12/REQUIREMENT.md)).** With a camera available and allowance remaining, both platform flows offered only the camera in all three cases per platform.
- **Hierarchy filters ([17.1](requirements/requirement-17/requirement-17.1/REQUIREMENT.md), [17.2](requirements/requirement-17/requirement-17.2/REQUIREMENT.md), [17.4](requirements/requirement-17/requirement-17.4/REQUIREMENT.md)).** A repeated kind matched six rows where two belonged at the selected depth. A configured Zone label appeared as Area. Selecting every named value also showed rows with no value on both platforms.

These observations come from isolated production calls and [focused diagnostic reruns](../.project-local-home/migration-spec/receipts/comparison/final/focused-observations.json) with synthetic data. They establish what the tested paths did. They cannot establish exposure in a deployed system.

## How to read a failure

| First recorded reason per failed binding | Testing | Experimental |
|---|---:|---:|
| Source absent | 46 | 26 |
| Operation absent | 23 | 32 |
| Control unavailable | 45 | 45 |
| Other conformance failure | 46 | 51 |

An absent configured source, export or Swift operation is a conformance failure. A control failure means the configured interaction could not proceed. It can reflect the application, a selector or a preceding screen. Multiple failures can share a cause. For [1.4](requirements/requirement-1/requirement-1.4/REQUIREMENT.md), archived-dev completed 30 project-selection cases. Testing and experimental failed to verify the mixed account before the selector appeared. Those runs provide no evidence that the selector itself offered a wrong project.

## Refinements and scope

- **[17.4](requirements/requirement-17/requirement-17.4/REQUIREMENT.md).** The [initial experimental receipt](../.project-local-home/migration-spec/receipts/comparison/initial/experimental.json) recorded a pass because the adapter combined filter values itself. The revised requirement specifies the tap sequence. The [bindings](requirements/requirement-17/requirement-17.4/CONFIG.pkl) now exercise the production SwiftUI and Android selection logic separately and pass their changes through the Worker. Testing also uses its own menu instead of depending on a later clear helper. Testing offered Component, Defect and Grid Number, with no Surface filter. This was the sole change of verdict in the three comparisons.
- **[14.2](requirements/requirement-14/requirement-14.2/REQUIREMENT.md), [14.2.1](requirements/requirement-14/requirement-14.2/requirement-14.2.1/REQUIREMENT.md), [14.2.2](requirements/requirement-14/requirement-14.2/requirement-14.2.2/REQUIREMENT.md), [14.2.4](requirements/requirement-14/requirement-14.2/requirement-14.2.4/REQUIREMENT.md).** The prose now explicitly states the distinction between the two access explanations and the foreground check required before handling a response. The tests identify an omitted check directly. The independent behavioural obligations follow FORGE-328.3, FORGE-208.3.4.2 and FORGE-325.
- **[1.10.1](requirements/requirement-1/requirement-1.10/requirement-1.10.1/REQUIREMENT.md).** Role separation and observation lease reuse remain in the canonical requirement across implementations. The sole runtime [specialisation](requirements/requirement-14/requirement-14.2/requirement-14.2.3/specialisations/SPECIALISATION-1.md) concerns grant request deadlines on the shared HTTP transport.

Of the 40 requirements with historical iOS bindings, 36 exercise the shared Swift implementation on experimental. Only photo choice and named filter selection have separate experimental iOS and Android observations. The other two need the simulator. For filter selection, the [Swift observer](support/native/filter/Observe.swift) calls the production panel’s option handler and simulates clearing its selection binding. The [Android observer](support/native/filter/android/Controls.kt) invokes callbacks registered by the production menu. The observed failures occurred when selecting the named options, before clearing.

## Evidence and reproducibility

The [Pkl target configuration](CONFIG.pkl) pins the following commits. The implementation checkouts were clean at verification. All three runs used the same suite and engine. Strict TypeScript checks preceded execution. The browser, simulated services, headless native controls and local infrastructure monitor ran offline. No deployed infrastructure, mobile device or simulator was exercised.

| Target and raw JSON receipt | Commit | Bindings |
|---|---|---:|
| [archived-dev](../.project-local-home/migration-spec/receipts/comparison/final/archived-dev.json) | `c0edc798f33c2d7afc203b392204cda7b42606b2` | 166 |
| [testing](../.project-local-home/migration-spec/receipts/comparison/final/testing.json) | `c96c3a1919aede3645a0877c4ada42be2d0d758e` | 166 |
| [experimental/shared-swift-android](../.project-local-home/migration-spec/receipts/comparison/final/experimental.json) | `0f927fbe152827702b6cea9982ffb931a4c0f5e0` | 168 |

Every configured target, requirement, scope and test appears once across the 500 binding rows. The recorded production operations and per-scope descendant counts agree with the configuration and the raw results. The six historical pairs in [EXPECTATIONS.pkl](EXPECTATIONS.pkl) all matched. Experimental had no assigned expectations. Labels leave the raw verdicts unchanged.

- [Requirement comparison](../.project-local-home/migration-spec/receipts/comparison/final/comparison.csv) · 166 rows with full prose, outcomes and evidence by target
- [Binding observations](../.project-local-home/migration-spec/receipts/comparison/final/observations.csv) · 500 rows with scope, diagnostics, expectation, adapter and test path
- [Evaluated Pkl bindings](../.project-local-home/migration-spec/receipts/comparison/final/resolved-bindings.json) and [independent labels](../.project-local-home/migration-spec/receipts/comparison/final/resolved-expectations.json)
- [Suite file hashes](../.project-local-home/migration-spec/receipts/comparison/final/suite-files.sha256) and [engine and manifest hashes](../.project-local-home/migration-spec/receipts/comparison/final/inputs.sha256)

## By requirement family

Pass counts include each parent and its descendants. The final column counts blocked requirements per target.

| Family | Total | Archived-dev | Testing | Experimental | Blocked |
|---|---:|---:|---:|---:|---:|
| [1](requirements/requirement-1/REQUIREMENT.md) · Project role grants | 43 | 43 | 1 | 1 | 0 |
| [2](requirements/requirement-2/REQUIREMENT.md) · Summary reporting | 15 | 15 | 0 | 0 | 0 |
| [3](requirements/requirement-3/REQUIREMENT.md) · Publish inspection references | 12 | 12 | 0 | 0 | 0 |
| [4](requirements/requirement-4/REQUIREMENT.md) · Cold cache creation | 10 | 10 | 3 | 3 | 0 |
| [5](requirements/requirement-5/REQUIREMENT.md) · Completion-specific review | 6 | 6 | 0 | 0 | 0 |
| [6](requirements/requirement-6/REQUIREMENT.md) · Workflow handoff | 8 | 8 | 0 | 0 | 0 |
| [7](requirements/requirement-7/REQUIREMENT.md) · Eligible marking | 9 | 9 | 0 | 0 | 0 |
| [8](requirements/requirement-8/REQUIREMENT.md) · Archive discovery | 9 | 9 | 0 | 0 | 0 |
| [9](requirements/requirement-9/REQUIREMENT.md) · Move an unsaved snag | 9 | 9 | 0 | 1 | 0 |
| [10](requirements/requirement-10/REQUIREMENT.md) · Administer active work | 6 | 6 | 0 | 0 | 0 |
| [11](requirements/requirement-11/REQUIREMENT.md) · Repeat findings | 5 | 5 | 0 | 0 | 0 |
| [12](requirements/requirement-12/REQUIREMENT.md) · Photo source choice | 4 | 2 | 0 | 1 | 2 |
| [13](requirements/requirement-13/REQUIREMENT.md) · First-login continuity | 5 | 5 | 0 | 0 | 0 |
| [14](requirements/requirement-14/REQUIREMENT.md) · Fresh account discovery | 8 | 8 | 0 | 1 | 0 |
| [15](requirements/requirement-15/REQUIREMENT.md) · Dictate a note | 4 | 4 | 0 | 0 | 0 |
| [16](requirements/requirement-16/REQUIREMENT.md) · Release plan | 4 | 4 | 0 | 0 | 0 |
| [17](requirements/requirement-17/REQUIREMENT.md) · Configured hierarchy filters | 5 | 5 | 0 | 2 | 0 |
| [18](requirements/requirement-18/REQUIREMENT.md) · Configured siblings | 4 | 4 | 0 | 3 | 0 |
