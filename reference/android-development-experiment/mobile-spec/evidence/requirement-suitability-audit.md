# Requirement suitability and historical identifiers

A requirement belongs here when a supported action or history can distinguish the resulting state, available actions, access to data, evidence delivered or failure reported. The [behaviour guide](../BEHAVIOUR.md) gives the review method. A platform can choose its layout, control class, callback mechanism and storage representation. A deletion guard or receipt remains observable even when the reference documents it in a section about screen layout.

This audit uses the **pre-demotion draft** recorded by the previous audit as its source of historical IDs. That draft included uncommitted additions beyond `392e4f8`, including 9.6.22–25. Original numbers are historical throughout the two mapping tables. They can mean something else in the current [index](../INDEX.md). The Round 1 tree retained 1,046 leaves, including 75 in new chapters 11–13 and three new service attachment checks in chapter 8. Rounds 2 and 3 keep those IDs and append additions to existing groups or create new groups. The register below preserves every historical candidate's original wording for review.

## Evidence and interpretation

| Chapter | What determines the outcome | Evidence |
| --- | --- | --- |
| 1 | Option effects when hidden, sign-out once, session clock and runtime configuration | [Preferences](../../../../forge/docs/internal/visaris/mobile-application/settings.md#advanced-options), [session clock](../../../../forge/docs/internal/visaris/mobile-application/identity.md#session-clock-and-foreground-checks) |
| 2 | Password masking, equivalent submission and the defensive empty-membership exit | [Sign-in](../../../../forge/docs/internal/visaris/mobile-application/identity.md#email-and-password), [chooser](../../../../forge/docs/internal/visaris/mobile-application/identity.md#first-choice-and-later-switches) |
| 3 | Choice identity, no-match recovery, independent empty groups, removal selection and confirmation | [Work selection and history](../../../../forge/docs/internal/visaris/mobile-application/selection.md), [selection decisions](../requirements/requirement-3/COMMENTARY.md#configuration-and-history) |
| 4 | Overlap winner, placement identity, filtered counts, destructive actions and refresh error | [Diagram](../../../../forge/docs/internal/visaris/mobile-application/surface.md#taps-holds-and-overlapping-pins), [work list](../../../../forge/docs/internal/visaris/mobile-application/surface.md#filtering), [reference discrepancies](../requirements/requirement-4/COMMENTARY.md#configuration-and-interaction-boundaries) |
| 5 | Catalogue search, minimum quantity, capture fallback, draft protection and read-only photo navigation | [Contributions](../../../../forge/docs/internal/visaris/mobile-application/contributions.md), [photo interactions](../../../../forge/docs/internal/visaris/mobile-application/design.md#thumbnails-and-full-screen-photos) |
| 6 | Pinned stage text, opening evidence, propagation and settlement | [Stage labels](../../../../forge/docs/internal/visaris/mobile-application/selection.md#reading-a-row-and-its-badge), [review predicates](../../../../forge/docs/internal/visaris/data-model/workflow/convergence-and-guarantees.md#settled-generalisation), [settlement](../../../../forge/docs/internal/visaris/data-model/workflow/phases-and-settlement.md#cohort-sign-off-and-settlement) |
| 7 | Issuer, subject and tenant isolation, copied data, provisional checkout, staging and exact repair | [Storage](../../../../forge/docs/internal/visaris/mobile-application/sync.md#storage-boundaries), [gaps](../../../../forge/docs/internal/visaris/network-and-api/client-staging-and-gap-repair.md), [device experiment](../../../development/experimental/shared-swift-android/ANDROID-EXPERIMENT.md#step-1--prove-the-android-runtime-in-isolation) |
| 8 | Privacy, feedback capacity, busy and receipt states, body and image validation | [Client](../../../../forge/docs/internal/visaris/mobile-application/settings.md#send-feedback), [service](../../../../forge/docs/internal/visaris/mobile-application/settings.md#what-leaves-the-device) |
| 9 | Data isolation, sign-out progress, visibility and window changes, single notification outcome | [Credentials](../../../../forge/docs/internal/visaris/mobile-application/identity.md#what-a-submission-does), [screen changes](../../../../forge/docs/internal/visaris/mobile-application/design.md#sheet-height-and-rotation), [background work](../../../../forge/docs/internal/visaris/mobile-application/sync.md#registering-the-installation), [platform responsibilities](../requirements/requirement-9/COMMENTARY.md#reference-transport-and-data-boundaries) |
| 10 | File data integrity, share cancellation, cleanup, retry and failure classification | [Local export](../../../../forge/docs/internal/visaris/mobile-application/outputs.md#finding-the-menu), [file handoff](../../../../forge/docs/internal/visaris/mobile-application/outputs.md#sharing-and-returning) |
| 11 | Global and scoped identities, subtree-wide nominal uniqueness and provisional policy validation | [Configuration](../../../../forge/docs/internal/visaris/data-model/configuration/README.md), [constraints](../requirements/requirement-11/COMMENTARY.md) |
| 12 | Authored identity, decoder versus admission, immutable nodes, active windows, administrative settlement and restarts | [Workflow](../../../../forge/docs/internal/visaris/data-model/workflow/README.md), [operation boundaries](../requirements/requirement-12/COMMENTARY.md) |
| 13 | Delivery policy, publication lifetime, observation, recovery, account caps, history and archive access | [Network and API](../../../../forge/docs/internal/visaris/network-and-api/README.md), [service evidence](../requirements/requirement-13/COMMENTARY.md) |

### Intended behaviour and reference qualifications

- **FORGE-265** uses propagation plus nonempty opening evidence at the current stage. The ordinal check at index two is a frozen selector difference. The choice of policy does not depend on which test cases execute.
- **FORGE-266 and FORGE-267** separate [known inference defects](../../../../forge/docs/internal/visaris/data-model/configuration/client-inference-and-discriminators.md#tracked-gaps) from the explicit Area exception. Filters belong to configured kinds at each depth. Sibling navigation derives from the dispatch relationship. The cab view restricts the resulting sequence to its two ends.
- **FORGE-250** is the [provisional project profile](../../../../forge/docs/internal/visaris/data-model/configuration/work-policy-and-capabilities.md#provisional-design-project-lifecycles-and-subproject-prefixes-forge-250). It constrains new imports and determines where a shorter lifecycle terminates. Historical identity comparisons can still distinguish ordered references. Retaining the original settlement pin earlier than download is valid.
- **6.2.5.1** identifies the role from the pinned workflow. Membership selectors separately format configured aliases under 2.7.5–7 and 11.3.6. The two observations have different inputs.
- **Explicit target guarantees** include issuer isolation, prevention of access through copied device data, protection of private logs, subtree uniqueness and rejection of an invalid pending delta. Their commentaries record source limitations. A captured screen or an executable model alone cannot establish these guarantees on a deployed client.

## Coverage boundaries

[Generated case links](../generated/README.md) describe direct observations only. The full selected baseline receipt lists every unlinked leaf under `requirements.unlinked`. Keep host-testable but currently unlinked paths open, including workflow setup, history and UI actions with no supported observation boundary. Device evidence is needed for actual keystore protection and copying data to another installation, camera and external picker permission flows, window and assistive interactions, system notification timing and share completion. Service delivery and observation against live infrastructure require separate evidence. None of these limitations is a reason to remove a behavioural requirement.

### Direct coverage on 16 December

The [open behaviour register](round2-unlinked.md) lists every unlinked leaf with its exact text and source line. The host and device columns are a working classification of the evidence still needed. Coverage counts distinct requirements active in generated cases, excluding ancestor links and proofs that only support another operation.

| Chapter | Directly linked | Open host paths | Open device paths | Total leaves |
| --- | ---: | ---: | ---: | ---: |
| 1 | 43 | 0 | 0 | 43 |
| [2](round2-unlinked.md#chapter-2) | 66 | 55 | 2 | 123 |
| [3](round2-unlinked.md#chapter-3) | 93 | 53 | 0 | 146 |
| [4](round2-unlinked.md#chapter-4) | 75 | 94 | 0 | 169 |
| [5](round2-unlinked.md#chapter-5) | 57 | 64 | 2 | 123 |
| 6 | 122 | 0 | 0 | 122 |
| [7](round2-unlinked.md#chapter-7) | 108 | 55 | 1 | 164 |
| [8](round2-unlinked.md#chapter-8) | 57 | 5 | 0 | 62 |
| [9](round2-unlinked.md#chapter-9) | 13 | 36 | 21 | 70 |
| [10](round2-unlinked.md#chapter-10) | 46 | 24 | 1 | 71 |
| 11 | 29 | 0 | 0 | 29 |
| 12 | 41 | 0 | 0 | 41 |
| 13 | 54 | 0 | 0 | 54 |
| **Total** | 804 | 386 | 27 | 1217 |

### Priority areas

A direct case may cover only some histories of a leaf. The table keeps the remaining behaviours in the denominator. Cases may use requirements from more than one chapter.

| Requirement group | Direct | Total | Remaining scope |
| --- | ---: | ---: | --- |
| Feedback form and privacy, 8.1–8.6 | 57 | 62 | Native URL activation, sign-in preservation, Back, previews and explicit retry after reconnect. |
| Handover, chapter 6 | 122 | 122 | Every leaf has a case. Differences in capability-based review remain in the frozen selectors. |
| Root defaults, 2.6 | 6 | 9 | Failures for one root and the effect of replacing a default on new and existing work. |
| Workspace isolation, 7.1 | 4 | 11 | Tenant and session changes during loading or delivery. The strict run also shows a cross-issuer discrepancy. |
| Staging and gap repair, 7.11 | 9 | 9 | The controlled store checks materialisation and missing evidence. Live delivery timing is separate. |
| Observation and recovery, 13.6–13.7 | 21 | 21 | Controlled lease, stream and recovery ports. No live endpoint was used. |
| Neighbour actions, 4.4 | 8 | 24 | Preference for a local copy, fresh previews, confirmation, point retention, timeout, late success and cancellation. |
| Row actions, 4.8 | 13 | 13 | Closure before confirmation is covered. Reselection during confirmation and reuse of the catalogue need separate evidence. |
| Refresh, 4.9 | 8 | 15 | Several checks start at the closure notification. Detecting loss of a record remains separate. |
| Editor writes, 5.9 | 9 | 15 | Unchanged drafts, dismissal while busy, offline return, visibility to other workers and placement changes. |
| Work History filters, 3.8 | 13 | 14 | The active filter indicator (3.8.14) has no direct case. |
| Checkout, return and local removal, 3.12–3.15 | 11 | 31 | Late joins, navigation, and the persistence of other current or shared evidence after deletion. |
| Export access and data, 10.1–10.3 | 16 | 25 | Non-worker activation and destination checks leave some controls, format choices and snapshot guarantees open. |
| Share and retry, 10.7 | 4 | 12 | Late handoff, account changes, refreshed export data, temporary files, sharing and cleanup. |
| Configuration, workflow and services, 11–13 | 124 | 124 | Every leaf has a case. The [compatibility results](round2.md#compatibility-between-operations) describe assumptions of the proofs. |

## Count reconciliation

The current tree contains **1,348 statements** including **1,217 behavioural leaves**. The final three columns count the 230 historical entries by their original chapter. Several entries can lead to one current rule and a rule can protect more than one outcome. The 146 restored entries correspond to 105 distinct added leaves plus amendments to existing rules. A further 66 new leaves specify independent boundaries or additional conditions.

| Chapters | Before demotion | Round 1 | Current | Restored historical entries | Already covered | Excluded |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 43 | 43 | 43 | 0 | 0 | 0 |
| 2 | 123 | 120 | 123 | 1 | 0 | 2 |
| 3 | 145 | 137 | 146 | 8 | 0 | 0 |
| 4 | 175 | 144 | 169 | 27 | 0 | 4 |
| 5 | 119 | 103 | 123 | 15 | 0 | 1 |
| 6 | 122 | 122 | 122 | 0 | 0 | 0 |
| 7 | 149 | 148 | 164 | 1 | 0 | 0 |
| 8 | 56 | 52 | 62 | 7 | 0 | 0 |
| 9 | 184 | 48 | 70 | 68 | 16 | 52 |
| 10 | 82 | 54 | 71 | 19 | 0 | 9 |
| 11 | 0 | 27 | 29 | 0 | 0 | 0 |
| 12 | 0 | 25 | 41 | 0 | 0 | 0 |
| 13 | 0 | 23 | 54 | 0 | 0 | 0 |
| **Total** | 1198 | 1046 | 1217 | 146 | 16 | 68 |

## Historical IDs that stayed in scope

The following ranges account for all 968 historical leaves carried forward into Round 1. Within each row the first old ID maps to the first current ID and so on in order. The same ID throughout a range indicates continuity of scope, including revisions of wording or intended behaviour. The three additional feedback service rules and new platform chapters have no pre-demotion predecessors.

| Historical ID or inclusive range | Current ID or inclusive range |
| --- | --- |
| `1.1.1`–`1.1.26` | [1.1.1](../requirements/requirement-1/requirement-1.1/REQUIREMENT.md#L5)–[1.1.26](../requirements/requirement-1/requirement-1.1/REQUIREMENT.md#L30) |
| `1.2.1`–`1.2.5` | [1.2.1](../requirements/requirement-1/requirement-1.2/REQUIREMENT.md#L5)–[1.2.5](../requirements/requirement-1/requirement-1.2/REQUIREMENT.md#L9) |
| `1.3.1`–`1.3.12` | [1.3.1](../requirements/requirement-1/requirement-1.3/REQUIREMENT.md#L5)–[1.3.12](../requirements/requirement-1/requirement-1.3/REQUIREMENT.md#L16) |
| `2.1.1`–`2.1.9` | [2.1.1](../requirements/requirement-2/REQUIREMENT.md#L6)–[2.1.9](../requirements/requirement-2/REQUIREMENT.md#L14) |
| `2.2.1`–`2.2.2` | [2.2.1](../requirements/requirement-2/REQUIREMENT.md#L16)–[2.2.2](../requirements/requirement-2/REQUIREMENT.md#L17) |
| `2.2.4`–`2.2.10` | [2.2.3](../requirements/requirement-2/REQUIREMENT.md#L18)–[2.2.9](../requirements/requirement-2/REQUIREMENT.md#L24) |
| `2.2.13`–`2.2.14` | [2.2.10](../requirements/requirement-2/REQUIREMENT.md#L25)–[2.2.11](../requirements/requirement-2/REQUIREMENT.md#L26) |
| `2.3.1`–`2.3.10` | [2.3.1](../requirements/requirement-2/REQUIREMENT.md#L30)–[2.3.10](../requirements/requirement-2/REQUIREMENT.md#L39) |
| `2.4.1`–`2.4.12` | [2.4.1](../requirements/requirement-2/REQUIREMENT.md#L41)–[2.4.12](../requirements/requirement-2/REQUIREMENT.md#L52) |
| `2.5.1`–`2.5.6` | [2.5.1](../requirements/requirement-2/REQUIREMENT.md#L54)–[2.5.6](../requirements/requirement-2/REQUIREMENT.md#L59) |
| `2.6.1`–`2.6.9` | [2.6.1](../requirements/requirement-2/REQUIREMENT.md#L61)–[2.6.9](../requirements/requirement-2/REQUIREMENT.md#L69) |
| `2.7.1`–`2.7.10` | [2.7.1](../requirements/requirement-2/REQUIREMENT.md#L71)–[2.7.10](../requirements/requirement-2/REQUIREMENT.md#L80) |
| `2.8.1`–`2.8.9` | [2.8.1](../requirements/requirement-2/REQUIREMENT.md#L83)–[2.8.9](../requirements/requirement-2/REQUIREMENT.md#L91) |
| `2.9.1`–`2.9.15` | [2.9.1](../requirements/requirement-2/REQUIREMENT.md#L93)–[2.9.15](../requirements/requirement-2/REQUIREMENT.md#L107) |
| `2.10.1`–`2.10.8` | [2.10.1](../requirements/requirement-2/REQUIREMENT.md#L109)–[2.10.8](../requirements/requirement-2/REQUIREMENT.md#L116) |
| `2.11.1`–`2.11.12` | [2.11.1](../requirements/requirement-2/REQUIREMENT.md#L118)–[2.11.12](../requirements/requirement-2/REQUIREMENT.md#L129) |
| `2.12.1`–`2.12.9` | [2.12.1](../requirements/requirement-2/REQUIREMENT.md#L131)–[2.12.9](../requirements/requirement-2/REQUIREMENT.md#L139) |
| `3.1.1`–`3.1.12` | [3.1.1](../requirements/requirement-3/REQUIREMENT.md#L6)–[3.1.12](../requirements/requirement-3/REQUIREMENT.md#L17) |
| `3.2.1`–`3.2.7` | [3.2.1](../requirements/requirement-3/REQUIREMENT.md#L19)–[3.2.7](../requirements/requirement-3/REQUIREMENT.md#L25) |
| `3.3.1`–`3.3.12` | [3.3.1](../requirements/requirement-3/REQUIREMENT.md#L27)–[3.3.12](../requirements/requirement-3/REQUIREMENT.md#L38) |
| `3.4.1`–`3.4.8` | [3.4.1](../requirements/requirement-3/REQUIREMENT.md#L40)–[3.4.8](../requirements/requirement-3/REQUIREMENT.md#L47) |
| `3.5.1`–`3.5.17` | [3.5.1](../requirements/requirement-3/REQUIREMENT.md#L50)–[3.5.17](../requirements/requirement-3/REQUIREMENT.md#L66) |
| `3.6.1`–`3.6.14` | [3.6.1](../requirements/requirement-3/REQUIREMENT.md#L68)–[3.6.14](../requirements/requirement-3/REQUIREMENT.md#L81) |
| `3.7.1`–`3.7.3` | [3.7.1](../requirements/requirement-3/REQUIREMENT.md#L83)–[3.7.3](../requirements/requirement-3/REQUIREMENT.md#L85) |
| `3.7.5`–`3.7.8` | [3.7.4](../requirements/requirement-3/REQUIREMENT.md#L86)–[3.7.7](../requirements/requirement-3/REQUIREMENT.md#L89) |
| `3.8.1`–`3.8.9` | [3.8.1](../requirements/requirement-3/REQUIREMENT.md#L92)–[3.8.9](../requirements/requirement-3/REQUIREMENT.md#L100) |
| `3.8.15` | [3.8.10](../requirements/requirement-3/REQUIREMENT.md#L101) |
| `3.9.1`–`3.9.6` | [3.9.1](../requirements/requirement-3/REQUIREMENT.md#L107)–[3.9.6](../requirements/requirement-3/REQUIREMENT.md#L112) |
| `3.9.8` | [3.9.7](../requirements/requirement-3/REQUIREMENT.md#L113) |
| `3.10.1`–`3.10.5` | [3.10.1](../requirements/requirement-3/REQUIREMENT.md#L116)–[3.10.5](../requirements/requirement-3/REQUIREMENT.md#L120) |
| `3.10.7` | [3.10.6](../requirements/requirement-3/REQUIREMENT.md#L121) |
| `3.11.1`–`3.11.7` | [3.11.1](../requirements/requirement-3/REQUIREMENT.md#L124)–[3.11.7](../requirements/requirement-3/REQUIREMENT.md#L130) |
| `3.12.1`–`3.12.6` | [3.12.1](../requirements/requirement-3/REQUIREMENT.md#L132)–[3.12.6](../requirements/requirement-3/REQUIREMENT.md#L137) |
| `3.13.1`–`3.13.6` | [3.13.1](../requirements/requirement-3/REQUIREMENT.md#L139)–[3.13.6](../requirements/requirement-3/REQUIREMENT.md#L144) |
| `3.14.1`–`3.14.6` | [3.14.1](../requirements/requirement-3/REQUIREMENT.md#L146)–[3.14.6](../requirements/requirement-3/REQUIREMENT.md#L151) |
| `3.15.1`–`3.15.12` | [3.15.1](../requirements/requirement-3/REQUIREMENT.md#L153)–[3.15.12](../requirements/requirement-3/REQUIREMENT.md#L164) |
| `4.1.1`–`4.1.3` | [4.1.1](../requirements/requirement-4/REQUIREMENT.md#L6)–[4.1.3](../requirements/requirement-4/REQUIREMENT.md#L8) |
| `4.1.5`–`4.1.22` | [4.1.4](../requirements/requirement-4/REQUIREMENT.md#L9)–[4.1.21](../requirements/requirement-4/REQUIREMENT.md#L26) |
| `4.2.1`–`4.2.3` | [4.2.1](../requirements/requirement-4/REQUIREMENT.md#L29)–[4.2.3](../requirements/requirement-4/REQUIREMENT.md#L31) |
| `4.2.4.1`–`4.2.4.3` | [4.2.4.1](../requirements/requirement-4/REQUIREMENT.md#L33)–[4.2.4.3](../requirements/requirement-4/REQUIREMENT.md#L35) |
| `4.2.5.1`–`4.2.5.3` | [4.2.5.1](../requirements/requirement-4/REQUIREMENT.md#L37)–[4.2.5.3](../requirements/requirement-4/REQUIREMENT.md#L39) |
| `4.2.6`–`4.2.8` | [4.2.6](../requirements/requirement-4/REQUIREMENT.md#L40)–[4.2.8](../requirements/requirement-4/REQUIREMENT.md#L42) |
| `4.3.1`–`4.3.4` | [4.3.1](../requirements/requirement-4/REQUIREMENT.md#L45)–[4.3.4](../requirements/requirement-4/REQUIREMENT.md#L48) |
| `4.3.6` | [4.3.5](../requirements/requirement-4/REQUIREMENT.md#L49) |
| `4.3.9` | [4.3.6](../requirements/requirement-4/REQUIREMENT.md#L50) |
| `4.3.11`–`4.3.21` | [4.3.7](../requirements/requirement-4/REQUIREMENT.md#L51)–[4.3.17](../requirements/requirement-4/REQUIREMENT.md#L61) |
| `4.4.1`–`4.4.24` | [4.4.1](../requirements/requirement-4/REQUIREMENT.md#L64)–[4.4.24](../requirements/requirement-4/REQUIREMENT.md#L87) |
| `4.5.1`–`4.5.6` | [4.5.1](../requirements/requirement-4/REQUIREMENT.md#L89)–[4.5.6](../requirements/requirement-4/REQUIREMENT.md#L94) |
| `4.5.10` | [4.5.7](../requirements/requirement-4/REQUIREMENT.md#L95) |
| `4.5.14` | [4.5.8](../requirements/requirement-4/REQUIREMENT.md#L96) |
| `4.5.19` | [4.5.9](../requirements/requirement-4/REQUIREMENT.md#L97) |
| `4.5.21`–`4.5.23` | [4.5.10](../requirements/requirement-4/REQUIREMENT.md#L98)–[4.5.12](../requirements/requirement-4/REQUIREMENT.md#L100) |
| `4.6.1`–`4.6.10` | [4.6.1](../requirements/requirement-4/REQUIREMENT.md#L110)–[4.6.10](../requirements/requirement-4/REQUIREMENT.md#L119) |
| `4.6.12`–`4.6.14` | [4.6.11](../requirements/requirement-4/REQUIREMENT.md#L120)–[4.6.13](../requirements/requirement-4/REQUIREMENT.md#L122) |
| `4.7.1`–`4.7.11` | [4.7.1](../requirements/requirement-4/REQUIREMENT.md#L127)–[4.7.11](../requirements/requirement-4/REQUIREMENT.md#L137) |
| `4.7.13`–`4.7.14` | [4.7.12](../requirements/requirement-4/REQUIREMENT.md#L138)–[4.7.13](../requirements/requirement-4/REQUIREMENT.md#L139) |
| `4.7.16`–`4.7.21` | [4.7.14](../requirements/requirement-4/REQUIREMENT.md#L140)–[4.7.19](../requirements/requirement-4/REQUIREMENT.md#L145) |
| `4.7.26`–`4.7.27` | [4.7.20](../requirements/requirement-4/REQUIREMENT.md#L146)–[4.7.21](../requirements/requirement-4/REQUIREMENT.md#L147) |
| `4.8.3`–`4.8.12` | [4.8.1](../requirements/requirement-4/REQUIREMENT.md#L156)–[4.8.10](../requirements/requirement-4/REQUIREMENT.md#L165) |
| `4.9.1`–`4.9.3` | [4.9.1](../requirements/requirement-4/REQUIREMENT.md#L170)–[4.9.3](../requirements/requirement-4/REQUIREMENT.md#L172) |
| `4.9.5`–`4.9.15` | [4.9.4](../requirements/requirement-4/REQUIREMENT.md#L173)–[4.9.14](../requirements/requirement-4/REQUIREMENT.md#L183) |
| `5.1.1`–`5.1.14` | [5.1.1](../requirements/requirement-5/REQUIREMENT.md#L6)–[5.1.14](../requirements/requirement-5/REQUIREMENT.md#L19) |
| `5.2.1`–`5.2.5` | [5.2.1](../requirements/requirement-5/REQUIREMENT.md#L21)–[5.2.5](../requirements/requirement-5/REQUIREMENT.md#L25) |
| `5.2.8`–`5.2.15` | [5.2.6](../requirements/requirement-5/REQUIREMENT.md#L26)–[5.2.13](../requirements/requirement-5/REQUIREMENT.md#L33) |
| `5.3.1`–`5.3.5` | [5.3.1](../requirements/requirement-5/REQUIREMENT.md#L38)–[5.3.5](../requirements/requirement-5/REQUIREMENT.md#L42) |
| `5.3.7`–`5.3.14` | [5.3.6](../requirements/requirement-5/REQUIREMENT.md#L43)–[5.3.13](../requirements/requirement-5/REQUIREMENT.md#L50) |
| `5.4.1`–`5.4.10` | [5.4.1](../requirements/requirement-5/REQUIREMENT.md#L53)–[5.4.10](../requirements/requirement-5/REQUIREMENT.md#L62) |
| `5.5.1`–`5.5.9` | [5.5.1](../requirements/requirement-5/REQUIREMENT.md#L64)–[5.5.9](../requirements/requirement-5/REQUIREMENT.md#L72) |
| `5.6.3`–`5.6.7` | [5.6.1](../requirements/requirement-5/REQUIREMENT.md#L74)–[5.6.5](../requirements/requirement-5/REQUIREMENT.md#L78) |
| `5.7.1`–`5.7.4` | [5.7.1](../requirements/requirement-5/REQUIREMENT.md#L82)–[5.7.4](../requirements/requirement-5/REQUIREMENT.md#L85) |
| `5.7.6`–`5.7.11` | [5.7.5](../requirements/requirement-5/REQUIREMENT.md#L86)–[5.7.10](../requirements/requirement-5/REQUIREMENT.md#L91) |
| `5.7.13`–`5.7.14` | [5.7.11](../requirements/requirement-5/REQUIREMENT.md#L92)–[5.7.12](../requirements/requirement-5/REQUIREMENT.md#L93) |
| `5.8.3`–`5.8.4` | [5.8.1](../requirements/requirement-5/REQUIREMENT.md#L98)–[5.8.2](../requirements/requirement-5/REQUIREMENT.md#L99) |
| `5.8.10`–`5.8.13` | [5.8.3](../requirements/requirement-5/REQUIREMENT.md#L100)–[5.8.6](../requirements/requirement-5/REQUIREMENT.md#L103) |
| `5.8.15` | [5.8.7](../requirements/requirement-5/REQUIREMENT.md#L104) |
| `5.9.1`–`5.9.15` | [5.9.1](../requirements/requirement-5/REQUIREMENT.md#L116)–[5.9.15](../requirements/requirement-5/REQUIREMENT.md#L130) |
| `5.10.1`–`5.10.2` | [5.10.1](../requirements/requirement-5/REQUIREMENT.md#L132)–[5.10.2](../requirements/requirement-5/REQUIREMENT.md#L133) |
| `5.10.4`–`5.10.6` | [5.10.3](../requirements/requirement-5/REQUIREMENT.md#L134)–[5.10.5](../requirements/requirement-5/REQUIREMENT.md#L136) |
| `6.1.1`–`6.1.2` | [6.1.1](../requirements/requirement-6/REQUIREMENT.md#L6)–[6.1.2](../requirements/requirement-6/REQUIREMENT.md#L7) |
| `6.1.3.1`–`6.1.3.3` | [6.1.3.1](../requirements/requirement-6/REQUIREMENT.md#L9)–[6.1.3.3](../requirements/requirement-6/REQUIREMENT.md#L11) |
| `6.1.4`–`6.1.10` | [6.1.4](../requirements/requirement-6/REQUIREMENT.md#L12)–[6.1.10](../requirements/requirement-6/REQUIREMENT.md#L18) |
| `6.1.11.1`–`6.1.11.2` | [6.1.11.1](../requirements/requirement-6/REQUIREMENT.md#L20)–[6.1.11.2](../requirements/requirement-6/REQUIREMENT.md#L21) |
| `6.1.12`–`6.1.14` | [6.1.12](../requirements/requirement-6/REQUIREMENT.md#L22)–[6.1.14](../requirements/requirement-6/REQUIREMENT.md#L24) |
| `6.1.15.1`–`6.1.15.3` | [6.1.15.1](../requirements/requirement-6/REQUIREMENT.md#L26)–[6.1.15.3](../requirements/requirement-6/REQUIREMENT.md#L28) |
| `6.1.16.1`–`6.1.16.2` | [6.1.16.1](../requirements/requirement-6/REQUIREMENT.md#L30)–[6.1.16.2](../requirements/requirement-6/REQUIREMENT.md#L31) |
| `6.1.17` | [6.1.17](../requirements/requirement-6/REQUIREMENT.md#L32) |
| `6.2.1`–`6.2.4` | [6.2.1](../requirements/requirement-6/REQUIREMENT.md#L34)–[6.2.4](../requirements/requirement-6/REQUIREMENT.md#L37) |
| `6.2.5.1`–`6.2.5.6` | [6.2.5.1](../requirements/requirement-6/REQUIREMENT.md#L39)–[6.2.5.6](../requirements/requirement-6/REQUIREMENT.md#L44) |
| `6.2.6`–`6.2.9` | [6.2.6](../requirements/requirement-6/REQUIREMENT.md#L45)–[6.2.9](../requirements/requirement-6/REQUIREMENT.md#L48) |
| `6.3.1`–`6.3.9` | [6.3.1](../requirements/requirement-6/REQUIREMENT.md#L50)–[6.3.9](../requirements/requirement-6/REQUIREMENT.md#L58) |
| `6.4.1`–`6.4.14` | [6.4.1](../requirements/requirement-6/REQUIREMENT.md#L60)–[6.4.14](../requirements/requirement-6/REQUIREMENT.md#L73) |
| `6.5.1`–`6.5.12` | [6.5.1](../requirements/requirement-6/REQUIREMENT.md#L75)–[6.5.12](../requirements/requirement-6/REQUIREMENT.md#L86) |
| `6.6.1` | [6.6.1](../requirements/requirement-6/REQUIREMENT.md#L88) |
| `6.6.2.1`–`6.6.2.2` | [6.6.2.1](../requirements/requirement-6/REQUIREMENT.md#L90)–[6.6.2.2](../requirements/requirement-6/REQUIREMENT.md#L91) |
| `6.6.3`–`6.6.14` | [6.6.3](../requirements/requirement-6/REQUIREMENT.md#L92)–[6.6.14](../requirements/requirement-6/REQUIREMENT.md#L103) |
| `6.7.1`–`6.7.5` | [6.7.1](../requirements/requirement-6/REQUIREMENT.md#L105)–[6.7.5](../requirements/requirement-6/REQUIREMENT.md#L109) |
| `6.8.1`–`6.8.9` | [6.8.1](../requirements/requirement-6/REQUIREMENT.md#L111)–[6.8.9](../requirements/requirement-6/REQUIREMENT.md#L119) |
| `6.9.1`–`6.9.17` | [6.9.1](../requirements/requirement-6/REQUIREMENT.md#L121)–[6.9.17](../requirements/requirement-6/REQUIREMENT.md#L137) |
| `6.9.18.1`–`6.9.18.3` | [6.9.18.1](../requirements/requirement-6/REQUIREMENT.md#L139)–[6.9.18.3](../requirements/requirement-6/REQUIREMENT.md#L141) |
| `6.9.19` | [6.9.19](../requirements/requirement-6/REQUIREMENT.md#L142) |
| `7.1.1`–`7.1.10` | [7.1.1](../requirements/requirement-7/REQUIREMENT.md#L6)–[7.1.10](../requirements/requirement-7/REQUIREMENT.md#L15) |
| `7.2.1`–`7.2.15` | [7.2.1](../requirements/requirement-7/REQUIREMENT.md#L18)–[7.2.15](../requirements/requirement-7/REQUIREMENT.md#L32) |
| `7.3.1`–`7.3.17` | [7.3.1](../requirements/requirement-7/REQUIREMENT.md#L36)–[7.3.17](../requirements/requirement-7/REQUIREMENT.md#L52) |
| `7.4.1`–`7.4.6` | [7.4.1](../requirements/requirement-7/REQUIREMENT.md#L54)–[7.4.6](../requirements/requirement-7/REQUIREMENT.md#L59) |
| `7.5.1` | [7.5.1](../requirements/requirement-7/REQUIREMENT.md#L61) |
| `7.5.3`–`7.5.15` | [7.5.2](../requirements/requirement-7/REQUIREMENT.md#L62)–[7.5.14](../requirements/requirement-7/REQUIREMENT.md#L74) |
| `7.6.1`–`7.6.26` | [7.6.1](../requirements/requirement-7/REQUIREMENT.md#L77)–[7.6.26](../requirements/requirement-7/REQUIREMENT.md#L102) |
| `7.7.1`–`7.7.14` | [7.7.1](../requirements/requirement-7/REQUIREMENT.md#L107)–[7.7.14](../requirements/requirement-7/REQUIREMENT.md#L120) |
| `7.8.1`–`7.8.21` | [7.8.1](../requirements/requirement-7/REQUIREMENT.md#L122)–[7.8.21](../requirements/requirement-7/REQUIREMENT.md#L142) |
| `7.9.1`–`7.9.17` | [7.9.1](../requirements/requirement-7/REQUIREMENT.md#L144)–[7.9.17](../requirements/requirement-7/REQUIREMENT.md#L160) |
| `7.10.1`–`7.10.8` | [7.10.1](../requirements/requirement-7/REQUIREMENT.md#L162)–[7.10.8](../requirements/requirement-7/REQUIREMENT.md#L169) |
| `8.1.1`–`8.1.4` | [8.1.1](../requirements/requirement-8/REQUIREMENT.md#L6)–[8.1.4](../requirements/requirement-8/REQUIREMENT.md#L9) |
| `8.2.1`–`8.2.8` | [8.2.1](../requirements/requirement-8/REQUIREMENT.md#L11)–[8.2.8](../requirements/requirement-8/REQUIREMENT.md#L18) |
| `8.2.10` | [8.2.9](../requirements/requirement-8/REQUIREMENT.md#L19) |
| `8.3.1`–`8.3.4` | [8.3.1](../requirements/requirement-8/REQUIREMENT.md#L23)–[8.3.4](../requirements/requirement-8/REQUIREMENT.md#L26) |
| `8.3.6`–`8.3.8` | [8.3.5](../requirements/requirement-8/REQUIREMENT.md#L27)–[8.3.7](../requirements/requirement-8/REQUIREMENT.md#L29) |
| `8.4.2`–`8.4.11` | [8.4.1](../requirements/requirement-8/REQUIREMENT.md#L32)–[8.4.10](../requirements/requirement-8/REQUIREMENT.md#L41) |
| `8.4.14`–`8.4.15` | [8.4.11](../requirements/requirement-8/REQUIREMENT.md#L42)–[8.4.12](../requirements/requirement-8/REQUIREMENT.md#L43) |
| `8.5.1`–`8.5.12` | [8.5.1](../requirements/requirement-8/REQUIREMENT.md#L48)–[8.5.12](../requirements/requirement-8/REQUIREMENT.md#L59) |
| `8.6.1` | [8.6.1](../requirements/requirement-8/REQUIREMENT.md#L66) |
| `8.6.4`–`8.6.7` | [8.6.2](../requirements/requirement-8/REQUIREMENT.md#L67)–[8.6.5](../requirements/requirement-8/REQUIREMENT.md#L70) |
| `9.1.1`–`9.1.14` | [9.1.1](../requirements/requirement-9/REQUIREMENT.md#L6)–[9.1.14](../requirements/requirement-9/REQUIREMENT.md#L19) |
| `9.2.1`–`9.2.10` | [9.2.1](../requirements/requirement-9/REQUIREMENT.md#L21)–[9.2.10](../requirements/requirement-9/REQUIREMENT.md#L30) |
| `9.3.1`–`9.3.9` | [9.3.1](../requirements/requirement-9/REQUIREMENT.md#L36)–[9.3.9](../requirements/requirement-9/REQUIREMENT.md#L44) |
| `9.3.14`–`9.3.15` | [9.3.10](../requirements/requirement-9/REQUIREMENT.md#L45)–[9.3.11](../requirements/requirement-9/REQUIREMENT.md#L46) |
| `9.4.2`–`9.4.14` | [9.4.1](../requirements/requirement-9/REQUIREMENT.md#L52)–[9.4.13](../requirements/requirement-9/REQUIREMENT.md#L64) |
| `10.1.1`–`10.1.5` | [10.1.1](../requirements/requirement-10/REQUIREMENT.md#L6)–[10.1.5](../requirements/requirement-10/REQUIREMENT.md#L10) |
| `10.2.4`–`10.2.7` | [10.2.1](../requirements/requirement-10/REQUIREMENT.md#L12)–[10.2.4](../requirements/requirement-10/REQUIREMENT.md#L15) |
| `10.2.9`–`10.2.10` | [10.2.5](../requirements/requirement-10/REQUIREMENT.md#L16)–[10.2.6](../requirements/requirement-10/REQUIREMENT.md#L17) |
| `10.3.1`–`10.3.10` | [10.3.1](../requirements/requirement-10/REQUIREMENT.md#L23)–[10.3.10](../requirements/requirement-10/REQUIREMENT.md#L32) |
| `10.4.1`–`10.4.7` | [10.4.1](../requirements/requirement-10/REQUIREMENT.md#L34)–[10.4.7](../requirements/requirement-10/REQUIREMENT.md#L40) |
| `10.5.1`–`10.5.3` | [10.5.1](../requirements/requirement-10/REQUIREMENT.md#L42)–[10.5.3](../requirements/requirement-10/REQUIREMENT.md#L44) |
| `10.5.5`–`10.5.19` | [10.5.4](../requirements/requirement-10/REQUIREMENT.md#L45)–[10.5.18](../requirements/requirement-10/REQUIREMENT.md#L59) |
| `10.7.10` | [10.6.1](../requirements/requirement-10/REQUIREMENT.md#L62) |
| `10.8.1`–`10.8.4` | [10.7.1](../requirements/requirement-10/REQUIREMENT.md#L71)–[10.7.4](../requirements/requirement-10/REQUIREMENT.md#L74) |
| `10.8.11`–`10.8.13` | [10.7.5](../requirements/requirement-10/REQUIREMENT.md#L75)–[10.7.7](../requirements/requirement-10/REQUIREMENT.md#L77) |

## Reassessment of every demotion

**Restored** means a new or amended rule now protects the documented outcome. **Covered** means a retained rule already determines that outcome. **Excluded** keeps only the specified presentation technique, device setting or rollout choice outside the normative tree. The historical text records what was reviewed. In case of a difference, the linked current sentence defines the intended behaviour.

### Historical chapter 2

| Prior ID | Original draft | Decision | Current leaf | Scope or reason |
| --- | --- | --- | --- | --- |
| `2.2.3` | While a password input is visible, the form shall mask its value. | Restored | [2.2.12](../requirements/requirement-2/REQUIREMENT.md#L27) | Password masking includes replacement. |
| `2.2.11` | When the email-only form appears, the form shall request focus for Email. | Excluded | — | Initial focus is device-specific. |
| `2.2.12` | When the password field first appears, the form shall request focus for Password. | Excluded | — | Focus transfer is device-specific. |

### Historical chapter 3

| Prior ID | Original draft | Decision | Current leaf | Scope or reason |
| --- | --- | --- | --- | --- |
| `3.7.4` | If the view has no such timestamp, the row shall show initialising progress text. | Restored | [3.7.8](../requirements/requirement-3/REQUIREMENT.md#L90) | Missing witnessed time identifies initialisation. |
| `3.8.10` | If both in-progress groups are empty with availability other than Completed, the list shall display a single empty in-progress section. | Restored | [3.8.11](../requirements/requirement-3/REQUIREMENT.md#L102) | A single empty in-progress result differs from absent sections. |
| `3.8.11` | Where availability is All work or Completed, the list shall retain the Completed section even when only Closed entries remain. | Restored | [3.8.12](../requirements/requirement-3/REQUIREMENT.md#L103) | Closed rows cannot fill a missing Completed group. |
| `3.8.12` | The list shall omit empty Closed groups. | Restored | [3.8.13](../requirements/requirement-3/REQUIREMENT.md#L104) | Empty Closed groups disappear. |
| `3.8.13` | While a stage or restricted availability is selected, the filter control shall indicate that filters are active. | Restored | [3.8.14](../requirements/requirement-3/REQUIREMENT.md#L105) | Indicate the actual filter restriction. |
| `3.8.14` | When only the search text changes, the filter control shall retain its previous appearance. | Restored | [3.8.14](../requirements/requirement-3/REQUIREMENT.md#L105) | Text search is independent of filter activity. |
| `3.9.7` | While handing off a visible final choice, the wizard shall show progress on the submitted option. | Restored | [3.9.8](../requirements/requirement-3/REQUIREMENT.md#L114) | Identify the pending final choice. |
| `3.10.6` | When the worker taps a history row, the list shall mark that identity as selected. | Restored | [3.10.7](../requirements/requirement-3/REQUIREMENT.md#L122) | Identify the selection before opening completes. |

### Historical chapter 4

| Prior ID | Original draft | Decision | Current leaf | Scope or reason |
| --- | --- | --- | --- | --- |
| `4.1.4` | While opening work, the surface shall show the target labels above one inert empty diagram. | Restored | [4.1.22](../requirements/requirement-4/REQUIREMENT.md#L27) | Show the opening target and prevent stale interaction. |
| `4.3.5` | The diagram shall centre the selected entity. | Excluded | — | Centre alignment only. |
| `4.3.7` | Where multiple vehicles are available, the selector shall centre the current vehicle between two slots on either side with absent positions disabled. | Restored | [4.3.8](../requirements/requirement-4/REQUIREMENT.md#L52), [4.3.18](../requirements/requirement-4/REQUIREMENT.md#L62) | Block off-sequence and unavailable destinations. Slot count is layout. |
| `4.3.8` | Where only one candidate exists, the surface shall omit the vehicle selector. | Restored | [4.3.4](../requirements/requirement-4/REQUIREMENT.md#L48) | No eligible neighbour means no switch. |
| `4.3.10` | When a horizontal swipe is recognised outside a hold, the diagram shall request exactly the next vehicle for left or the previous vehicle for right without wrapping or skipping disabled positions. | Restored | [4.3.18](../requirements/requirement-4/REQUIREMENT.md#L62) | Adjacency, disabled positions and end stops determine the destination. |
| `4.5.7` | When the worker pinches a box, the diagram shall limit that box's scale to the range from one half to four times the original. | Excluded | — | Exact scale bounds are a rendering choice. |
| `4.5.8` | When the worker double taps a box, the diagram shall restore its original scale. | Excluded | — | The gesture for resetting zoom is platform-specific. |
| `4.5.9` | The diagram shall preserve stored locations and grid references through scale changes. | Restored | [4.5.13](../requirements/requirement-4/REQUIREMENT.md#L101) | Preserve logical position and grid reference. |
| `4.5.11` | When the worker activates a grid square through accessibility in Create, the diagram shall request placement at its logical centre. | Restored | [4.5.15](../requirements/requirement-4/REQUIREMENT.md#L103) | Square selection has a definite logical location. |
| `4.5.12` | While creating a placed item, the diagram shall highlight the draft separately from stored work. | Restored | [4.5.20](../requirements/requirement-4/REQUIREMENT.md#L108) | Distinguish draft from committed placement. |
| `4.5.13` | When multiple pin targets overlap in Edit, the diagram shall choose the nearest projected centre by Euclidean distance with lowest item identifier breaking ties. | Restored | [4.5.14](../requirements/requirement-4/REQUIREMENT.md#L102) | Distance and identifier resolve overlapping targets. |
| `4.5.15` | While the worker holds or slides in Edit, the diagram shall preview the winning pin with its title even if its row is filtered out. | Restored | [4.5.17](../requirements/requirement-4/REQUIREMENT.md#L105) | Preview the selected target independently of row filtering. |
| `4.5.16` | When a hold ends on a pin target, the diagram shall request only the pin winning at the release point. | Restored | [4.5.18](../requirements/requirement-4/REQUIREMENT.md#L106) | Re-evaluate the target on release. |
| `4.5.17` | If a hold is interrupted or ends outside all targets, the diagram shall open no item. | Restored | [4.5.19](../requirements/requirement-4/REQUIREMENT.md#L107) | Interrupted selection opens nothing. |
| `4.5.18` | When the worker activates a pin through accessibility in either mode, the diagram shall request that exact item independently of overlapping pins. | Restored | [4.5.16](../requirements/requirement-4/REQUIREMENT.md#L104) | Explicit identity takes precedence over geometry. |
| `4.5.20` | While the worker holds outside every pin target, the diagram shall clear the hold preview. | Restored | [4.5.19](../requirements/requirement-4/REQUIREMENT.md#L107) | Clear the preview when no target remains. |
| `4.6.11` | The row shall show applicable metadata in order of item number then latest direct witness name then entry time then grid number. | Restored | [4.6.15](../requirements/requirement-4/REQUIREMENT.md#L124) | Keep the data fields independent of their visual order. |
| `4.6.15` | When the worker selects a row thumbnail, the surface shall open the captured photo sequence at that image for viewing only. | Restored | [4.6.14](../requirements/requirement-4/REQUIREMENT.md#L123) | Photo activation is read-only and separate from opening the item. |
| `4.6.16` | When the worker selects thumbnail overflow, the viewer shall start at the fourth image. | Restored | [5.8.9](../requirements/requirement-5/REQUIREMENT.md#L106) | The first omitted photograph is the initial overflow selection. |
| `4.6.17` | While an existing item is open, the diagram shall highlight its pin if present. | Restored | [4.6.16](../requirements/requirement-4/REQUIREMENT.md#L125) | Identify the selected finding on the diagram. |
| `4.7.12` | Where no options exist for a multi-select menu, the surface shall disable that menu. | Restored | [4.7.25](../requirements/requirement-4/REQUIREMENT.md#L151) | An empty filter is disabled. |
| `4.7.15` | Where a selection is empty or contains all current options, the multi-select menu shall indicate All. | Restored | [4.7.27](../requirements/requirement-4/REQUIREMENT.md#L153) | Displayed All and missing-value matching are separate. |
| `4.7.22` | When the filter bar changes, the list shall return to the top. | Excluded | — | Scroll offset only. |
| `4.7.23` | The list shall show the visible item count. | Restored | [4.7.22](../requirements/requirement-4/REQUIREMENT.md#L148) | Visible count. |
| `4.7.24` | Where any displayed nonempty selection differs from its complete option set, the count shall also show the unfiltered total. | Restored | [4.7.23](../requirements/requirement-4/REQUIREMENT.md#L149) | Unfiltered total under restriction. |
| `4.7.25` | Where no rows match, the list shall display an empty result below the count and filters. | Restored | [4.7.24](../requirements/requirement-4/REQUIREMENT.md#L150) | Distinct empty result with filters intact. |
| `4.7.28` | While the worker searches a multi-select menu, the menu shall retain Select All. | Restored | [4.7.26](../requirements/requirement-4/REQUIREMENT.md#L152) | Select All remains available during search. |
| `4.8.1` | Where Complete or Pass is available, the row shall offer that decision by a leading swipe including a full swipe. | Restored | [4.8.13](../requirements/requirement-4/REQUIREMENT.md#L168) | A shortcut can apply an available positive decision. |
| `4.8.2` | Where Fail is available, the row shall require explicit selection of Fail among the trailing actions. | Restored | [4.8.11](../requirements/requirement-4/REQUIREMENT.md#L166) | Fail requires explicit selection. |
| `4.8.13` | If the current row operation fails, the surface shall report the issue below the list. | Restored | [4.8.12](../requirements/requirement-4/REQUIREMENT.md#L167) | Report a current row failure. |
| `4.9.4` | If a current refresh fails, the surface shall show the issue below the retained work even without a sign-off button. | Restored | [4.9.15](../requirements/requirement-4/REQUIREMENT.md#L184) | Keep work visible and report the refresh error. |

### Historical chapter 5

| Prior ID | Original draft | Decision | Current leaf | Scope or reason |
| --- | --- | --- | --- | --- |
| `5.2.6` | When the worker submits a search with one result, the picker shall select that result. | Restored | [5.2.14](../requirements/requirement-5/REQUIREMENT.md#L34) | Submitted search has one candidate. |
| `5.2.7` | When the worker submits a search with zero or multiple results, the picker shall stay open without selecting a value. | Restored | [5.2.15](../requirements/requirement-5/REQUIREMENT.md#L35) | Do not choose an ambiguous or absent option. |
| `5.3.6` | When the worker decreases a quantity of one, the editor shall keep it at one. | Restored | [5.3.14](../requirements/requirement-5/REQUIREMENT.md#L51) | Decrement respects the quantity floor. |
| `5.6.1` | When the worker requests a photo on a device with an available authorised camera, the editor shall open the camera directly. | Restored | [5.6.6](../requirements/requirement-5/REQUIREMENT.md#L79) | Authorised camera permits direct capture. |
| `5.6.2` | When the worker requests a photo on a device without a camera, the editor shall open a single-image picker. | Restored | [5.6.7](../requirements/requirement-5/REQUIREMENT.md#L80) | Hardware absence offers single-image selection. |
| `5.7.5` | When the worker selects View More, the editor shall toggle the remaining cards in descending creation order. | Restored | [5.7.13](../requirements/requirement-5/REQUIREMENT.md#L94) | Expand and collapse remaining history in order. |
| `5.7.12` | When the worker closes a report, the editor shall restore the previous history expansion. | Restored | [5.7.14](../requirements/requirement-5/REQUIREMENT.md#L95) | Report dismissal restores the expansion. |
| `5.8.1` | When the worker opens a thumbnail, the viewer shall start on the selected photo in that collection. | Restored | [5.8.8](../requirements/requirement-5/REQUIREMENT.md#L105) | Retain the chosen photo. |
| `5.8.2` | When the worker opens the overflow thumbnail, the viewer shall start on the fourth photo. | Restored | [5.8.9](../requirements/requirement-5/REQUIREMENT.md#L106) | Start on the first omitted image regardless of preview layout. |
| `5.8.5` | Where several photos are available, the viewer shall indicate the current position during navigation. | Restored | [5.8.10](../requirements/requirement-5/REQUIREMENT.md#L107) | Identify current position and collection size. |
| `5.8.6` | The viewer shall stop navigation at either end of the collection. | Restored | [5.8.11](../requirements/requirement-5/REQUIREMENT.md#L108) | Do not wrap at either end. |
| `5.8.7` | The viewer shall let the worker enlarge the selected photo. | Restored | [5.8.15](../requirements/requirement-5/REQUIREMENT.md#L112) | Allow enlargement without changing stored bytes. |
| `5.8.8` | If a selected photo cannot be displayed, the viewer shall show an unavailable image indication. | Restored | [5.8.12](../requirements/requirement-5/REQUIREMENT.md#L109) | Identify unavailable images. |
| `5.8.9` | When the worker closes the viewer, the client shall return to the originating view. | Restored | [5.8.13](../requirements/requirement-5/REQUIREMENT.md#L110) | Restore the originating view. |
| `5.8.14` | When the worker double-taps a zoomed photo, the viewer shall restore the full image. | Excluded | — | The reset gesture is a host choice. |
| `5.10.3` | While unsaved changes exist, the editor shall prevent interactive dismissal. | Restored | [5.10.6](../requirements/requirement-5/REQUIREMENT.md#L137) | Unsaved edits require a discard decision. |

### Historical chapter 7

| Prior ID | Original draft | Decision | Current leaf | Scope or reason |
| --- | --- | --- | --- | --- |
| `7.5.2` | Where Android stores work locally, the app shall prevent a copied application data directory alone from granting access to that work on another device. | Restored | [7.5.15](../requirements/requirement-7/REQUIREMENT.md#L75) | Copying files cannot transfer device authority. |

### Historical chapter 8

| Prior ID | Original draft | Decision | Current leaf | Scope or reason |
| --- | --- | --- | --- | --- |
| `8.2.9` | The form shall explain delivery before submission. | Restored | [8.2.10](../requirements/requirement-8/REQUIREMENT.md#L20) | Explain destination and handling before sending. |
| `8.3.5` | While importing images or submitting a report, the form shall show progress. | Restored | [8.3.8](../requirements/requirement-8/REQUIREMENT.md#L30) | Announce progress while busy. |
| `8.4.1` | The form shall show the current count against the five-image limit. | Restored | [8.4.13](../requirements/requirement-8/REQUIREMENT.md#L44) | State the count against capacity. |
| `8.4.12` | The form shall number attachments consecutively from one. | Restored | [8.4.14](../requirements/requirement-8/REQUIREMENT.md#L45) | Number each initial attachment from one. |
| `8.4.13` | When an attachment can be previewed, the form shall show its labelled thumbnail. | Restored | [8.4.15](../requirements/requirement-8/REQUIREMENT.md#L46) | Link preview to attachment number. |
| `8.6.2` | The receipt shall state that the report was accepted for email delivery. | Restored | [8.6.6](../requirements/requirement-8/REQUIREMENT.md#L71) | State acceptance for email delivery. |
| `8.6.3` | The receipt shall display the selectable service reference. | Restored | [8.6.7](../requirements/requirement-8/REQUIREMENT.md#L72) | Expose the service reference for selection. |

### Historical chapter 9

| Prior ID | Original draft | Decision | Current leaf | Scope or reason |
| --- | --- | --- | --- | --- |
| `9.3.10` | The app shall keep retained session credentials inaccessible to other applications without appropriate platform authorisation. | Restored | [9.3.12](../requirements/requirement-9/REQUIREMENT.md#L47) | Isolate retained credentials. |
| `9.3.11` | The shell shall exclude credentials and private report content from diagnostic logs. | Restored | [9.3.13](../requirements/requirement-9/REQUIREMENT.md#L48) | Exclude secrets and private reports from logs. |
| `9.3.12` | When the worker invokes an external link, the shell shall pass the specified URL to the system. | Restored | [9.3.14](../requirements/requirement-9/REQUIREMENT.md#L49) | Preserve the requested destination without private additions. |
| `9.3.13` | Where media access requires a permission prompt, the shell shall request permission through the operating system. | Restored | [9.3.15](../requirements/requirement-9/REQUIREMENT.md#L50) | Require authorisation before accessing media. |
| `9.4.1` | When the application launches or becomes active, the shell shall request remote notification registration. | Restored | [9.4.14](../requirements/requirement-9/REQUIREMENT.md#L65) | Launch or activation triggers registration on supported devices. |
| `9.4.15` | If processing exceeds 25 seconds, the app shall return failed to the operating system without reporting a second outcome later. | Restored | [9.4.15](../requirements/requirement-9/REQUIREMENT.md#L66) | A bounded timeout produces one terminal outcome. |
| `9.4.16` | The shell shall handle configuration notifications without presenting an alert or changing the worker's route. | Restored | [9.4.16](../requirements/requirement-9/REQUIREMENT.md#L67) | Background processing preserves the current route. |
| `9.5.1` | When the system changes between light and dark appearance, the shell shall select the corresponding page, surface, border and text colours. | Excluded | — | Colour palette. |
| `9.5.2` | The shell shall preserve the coral accent and dark cyan secondary accent in both appearances. | Excluded | — | Brand colours. |
| `9.5.3` | The logo shall expose Visaris as its accessible name. | Excluded | — | Brand artwork label. |
| `9.5.4` | While launch or restoration is pending, the iOS shell shall centre a static logo above a progress indicator. | Excluded | — | Launch composition and artwork. |
| `9.5.5` | Where the iOS shell shows the brand logo, the shell shall use navy artwork in light appearance and white artwork in dark appearance with coral details in both. | Excluded | — | Brand artwork variant. |
| `9.5.6` | The iOS shell shall scale its body, secondary body and caption fonts relative to the corresponding system text styles. | Excluded | — | Font metrics. |
| `9.5.7` | The iOS recovery panel shall allow vertical scrolling. | Excluded | — | Recovery panel scrolling is host-specific. The recovery actions remain under 2.5.1. |
| `9.5.8` | The shared iOS action button shall offer a rectangular touch target at least 44 points high. | Excluded | — | Exact physical hit area. |
| `9.5.9` | The shared iOS action button shall expose its title as its accessibility label. | Excluded | — | Native accessibility-label convention. |
| `9.5.10` | While an iOS action button is disabled, the button shall convey its unavailability to assistive technology and prevent activation. | Restored | [9.5.1](../requirements/requirement-9/REQUIREMENT.md#L69) | Disabled actions cannot be invoked through another input method. |
| `9.5.11` | While an iOS action button is enabled, the button shall make its named action available through assistive technology. | Restored | [9.5.2](../requirements/requirement-9/REQUIREMENT.md#L70) | Support equivalent assistive activation. |
| `9.6.1` | When Email appears without a password field, the form shall request focus for Email. | Excluded | — | Focus selection. |
| `9.6.2` | When the password field appears, the form shall request focus for that field. | Excluded | — | Focus transfer. |
| `9.6.3` | The Email field shall request an email keyboard with a Next action. | Excluded | — | Keyboard type and key label. |
| `9.6.4` | The secure Password field shall request a Go action for both login and password replacement. | Excluded | — | Keyboard action label. |
| `9.6.5` | The login fields shall disable automatic capitalisation and correction. | Excluded | — | Keyboard assistance is host-specific. Verbatim submission is governed by 2.2.3. |
| `9.6.6` | When the worker submits from the keyboard, the form shall give the same result as activating the current step's submit button. | Restored | [2.2.13](../requirements/requirement-2/REQUIREMENT.md#L28) | Keyboard submission follows the same step. |
| `9.6.7` | While Set Password is active, the form shall explain that the account needs a new password. | Covered | [2.2.10](../requirements/requirement-2/REQUIREMENT.md#L25) | Explain password replacement. |
| `9.6.8` | While the workspace has no membership options, the shell shall present the explanation with Sign Out. | Restored | [2.7.11](../requirements/requirement-2/REQUIREMENT.md#L81) | Empty membership state provides a sign-out route. |
| `9.6.9` | While multiple memberships await selection, the shell shall present the Select Workspace list. | Covered | [2.7.2](../requirements/requirement-2/REQUIREMENT.md#L72) | Several memberships require selection. |
| `9.6.10` | When the worker switches tabs and returns in the same workspace, the app shall restore the screen they left on that tab unless the task has ended. | Restored | [9.2.14](../requirements/requirement-9/REQUIREMENT.md#L34) | Restore the previous screen on tab return. |
| `9.6.11` | The shell shall distinguish the selected tab with the accent colour. | Excluded | — | Accent colour. |
| `9.6.12` | While dark appearance is active, the iOS app shall show a visible page-coloured tab bar. | Excluded | — | Tab bar background. |
| `9.6.13` | Where the current iOS screen is the wizard, history, feedback or catalogue, the app shall show a page-coloured navigation bar in the current appearance. | Excluded | — | Navigation bar background. |
| `9.6.14` | While dark appearance is active, the iOS Settings screen shall use surface-coloured rows on a page background. | Excluded | — | Row colours. |
| `9.6.15` | The Settings screen shall mark the active membership with a checkmark. | Covered | [2.9.5](../requirements/requirement-2/REQUIREMENT.md#L97) | Mark only the active membership. |
| `9.6.16` | The Settings screen shall expose each available option through a labelled native switch. | Restored | [9.6.2](../requirements/requirement-9/REQUIREMENT.md#L78) | Offer all preferences independently of control style. |
| `9.6.17` | When the worker requests sign-out in Settings, the shell shall present a confirmation with a distinct destructive action. | Covered | [1.1.18](../requirements/requirement-1/requirement-1.1/REQUIREMENT.md#L22), [1.1.26](../requirements/requirement-1/requirement-1.1/REQUIREMENT.md#L30) | Separate the sign-out request from confirmation. |
| `9.6.18` | While sign-out is in progress, the Settings screen shall replace the action title with progress. | Restored | [9.6.4](../requirements/requirement-9/REQUIREMENT.md#L80) | Show sign-out progress. |
| `9.6.19` | The feedback form shall provide multiline entry for description and the bug-specific fields. | Restored | [8.2.11](../requirements/requirement-8/REQUIREMENT.md#L21) | Preserve multiline report input. |
| `9.6.20` | The feedback form shall expose each visible attachment preview by its one-based attachment number. | Restored | [8.4.15](../requirements/requirement-8/REQUIREMENT.md#L46) | Associate the visible preview with its number. |
| `9.6.21` | The feedback form shall provide a separate removal action for each attachment. | Restored | [8.4.14](../requirements/requirement-8/REQUIREMENT.md#L45) | Each attachment is separately removable. |
| `9.6.22` | While Options is off, the Settings screen shall hide all four subordinate switches from touch and accessibility navigation. | Restored | [9.6.1](../requirements/requirement-9/REQUIREMENT.md#L77) | Hidden choices cannot be changed. |
| `9.6.23` | While Options is on, the Settings screen shall show Show project selection, Show completed workflows, Offer Costs and Show online work signed off in that order. | Restored | [9.6.2](../requirements/requirement-9/REQUIREMENT.md#L78) | Restore access to all four choices without prescribing order. |
| `9.6.24` | While Options is off, the Work History tab shall continue to apply the last choice for Show online work signed off. | Restored | [9.6.3](../requirements/requirement-9/REQUIREMENT.md#L79) | Continue applying the hidden online history preference. |
| `9.6.25` | While sign-out is in progress, the Settings screen shall prevent another sign-out attempt. | Restored | [9.6.4](../requirements/requirement-9/REQUIREMENT.md#L80) | Block repeated sign-out. |
| `9.7.1` | The wizard shall keep the step strip above the scrolling choices. | Excluded | — | Strip position. |
| `9.7.2` | The wizard shall divide the available strip width equally among visible steps. | Excluded | — | Equal strip widths. |
| `9.7.3` | The step strip shall distinguish completed, current and future steps. | Covered | [3.5.15](../requirements/requirement-3/REQUIREMENT.md#L64) | Distinguish completed, current and future steps. |
| `9.7.4` | The step strip shall identify each visible step to accessibility by its one-based displayed position and title. | Excluded | — | Exact accessibility label construction. |
| `9.7.5` | The step strip shall hide decorative connectors from accessibility. | Excluded | — | Decorative connector semantics. |
| `9.7.6` | Where a completed step has a selected value, the step strip shall offer a return action targeting the original stage. | Covered | [3.5.16](../requirements/requirement-3/REQUIREMENT.md#L65) | Return to the original selected step. |
| `9.7.7` | The iOS step strip shall provide a 44-point square target for each available return action. | Excluded | — | Exact tap-target size. |
| `9.7.8` | The wizard option shall expose its label and any displayed phase as one accessible control. | Excluded | — | Native control grouping. |
| `9.7.9` | While the worker waits for the selected option to open, the wizard shall replace that option's badge with progress. | Restored | [3.9.8](../requirements/requirement-3/REQUIREMENT.md#L114) | Mark the opening choice. |
| `9.7.10` | While a search has no matches among available choices, the wizard shall keep search available. | Restored | [3.4.9](../requirements/requirement-3/REQUIREMENT.md#L48) | Keep the query editable on no matches. |
| `9.7.11` | When the worker taps a history row, the list shall mark that row selected before the opening result. | Restored | [3.10.7](../requirements/requirement-3/REQUIREMENT.md#L122) | Identify the pending entry. |
| `9.7.12` | While a selected history row remains visible in the same view, the row shall expose the selected trait. | Restored | [3.10.7](../requirements/requirement-3/REQUIREMENT.md#L122) | Selected identity is observable independently of its native trait. |
| `9.7.13` | The history filter icon shall indicate a restriction exactly when availability is restricted or a stage is selected. | Restored | [3.8.14](../requirements/requirement-3/REQUIREMENT.md#L105) | Preserve the restriction indicator. |
| `9.7.14` | The history list shall require explicit selection of any trailing removal action. | Restored | [3.15.13](../requirements/requirement-3/REQUIREMENT.md#L165) | Require deliberate choice before confirming removal. |
| `9.8.1` | The row shall show its title and badges before any note preview or metadata. | Excluded | — | Row layout order. |
| `9.8.2` | The row shall hide its decorative status dot from accessibility. | Excluded | — | Decorative visual element. |
| `9.8.3` | Where a history row belongs to Completed or Closed, the list shall use a subdued row with a closed dot. | Covered | [3.6.6](../requirements/requirement-3/REQUIREMENT.md#L73), [3.6.8](../requirements/requirement-3/REQUIREMENT.md#L75) | Keep distinct Completed and Closed classifications irrespective of styling. |
| `9.8.4` | Where a Completed or Closed history row is held locally, the list shall add a Local badge. | Covered | [3.7.7](../requirements/requirement-3/REQUIREMENT.md#L89) | Show local availability. |
| `9.8.5` | The work surface row shall expose the title as its accessible name and status as its value. | Covered | [4.6.6](../requirements/requirement-4/REQUIREMENT.md#L115), [4.6.8](../requirements/requirement-4/REQUIREMENT.md#L117) | Preserve identity and status independently of native field mapping. |
| `9.8.6` | The work surface row shall separate photo activation from item activation. | Restored | [4.6.14](../requirements/requirement-4/REQUIREMENT.md#L123) | Photo activation cannot open an editor. |
| `9.8.7` | While a surface remains active, the row shall show the open dot for Saved, Pending Sync and Open and the closed dot otherwise. | Excluded | — | Status dot style only. |
| `9.8.8` | While a surface remains active, the diagram shall show Open pins in the open colour, Saved pins in secondary text colour, Pending Sync pins in dark cyan and all other pins in the closed colour. | Excluded | — | Pin colour only. |
| `9.8.9` | When a mutable record disappears during viewing, the surface shall override retained rows and pins with closed presentation. | Covered | [4.9.10](../requirements/requirement-4/REQUIREMENT.md#L179) | Preserve the closed presentation on record loss. |
| `9.8.10` | Where severity is visible, the row shall place the severity badge before the status badge. | Excluded | — | Badge order. |
| `9.8.11` | The surface shall permit a full swipe only for an available leading decision. | Restored | [4.8.11](../requirements/requirement-4/REQUIREMENT.md#L166), [4.8.13](../requirements/requirement-4/REQUIREMENT.md#L168) | Keep destructive decisions off automatic shortcuts. |
| `9.9.1` | While a surface is loading, the shell shall display a non-interactive diagram without pins. | Restored | [4.1.22](../requirements/requirement-4/REQUIREMENT.md#L27) | No work interaction while opening. |
| `9.9.2` | If loading fails, the shell shall present the failure with a Retry action. | Covered | [4.1.9](../requirements/requirement-4/REQUIREMENT.md#L14) | Report failure and offer Retry. |
| `9.9.3` | The surface shall retain a return control in loading and ready states. | Covered | [3.14.1](../requirements/requirement-3/REQUIREMENT.md#L146), [4.1.4](../requirements/requirement-4/REQUIREMENT.md#L9) | Allow return while loading or ready. |
| `9.9.4` | When the diagram appears or the selected vehicle changes, the diagram shall bring the selected vehicle into view centred where space permits. | Excluded | — | Diagram centring. |
| `9.9.5` | While the mode selector is hidden, the app shall exclude it from touch and accessibility interaction. | Restored | [4.2.9](../requirements/requirement-4/REQUIREMENT.md#L43) | Prevent hidden mode changes. |
| `9.9.6` | Where a segment has a heading, the shell shall include that heading in the segment's accessible name. | Excluded | — | Native label construction. |
| `9.9.7` | The segmented control shall expose the active selection as its accessible value. | Restored | [9.5.6](../requirements/requirement-9/REQUIREMENT.md#L74) | Convey the active selection through assistive technology without prescribing native traits. |
| `9.9.8` | If a worker selects a disabled or already selected segment, the control shall preserve the current selection and work. | Restored | [4.2.9](../requirements/requirement-4/REQUIREMENT.md#L43) | Ignore disabled or repeated mode selections. |
| `9.9.9` | The vehicle diagram shall expose the vehicle label and work item count to accessibility. | Restored | [9.5.7](../requirements/requirement-9/REQUIREMENT.md#L75) | Convey each displayed entity's label and work item count through assistive technology without exact wording. |
| `9.9.10` | The diagram shall hide decorative grid lines and numbers from accessibility. | Excluded | — | Decorative grid-line treatment. |
| `9.9.11` | While Create is active, the diagram shall expose one accessible record action per grid square with its one-based square number. | Restored | [4.5.15](../requirements/requirement-4/REQUIREMENT.md#L103), [9.5.5](../requirements/requirement-9/REQUIREMENT.md#L73) | Allow placement by logical square. |
| `9.9.12` | The accessible grid targets shall leave ordinary point placement unchanged. | Restored | [9.5.5](../requirements/requirement-9/REQUIREMENT.md#L73) | Keep ordinary point placement independent. |
| `9.9.13` | The diagram shall expose each pin as a separate accessible button. | Restored | [4.5.16](../requirements/requirement-4/REQUIREMENT.md#L104), [9.5.5](../requirements/requirement-9/REQUIREMENT.md#L73) | Make individual pins selectable. |
| `9.9.14` | While a pin is enlarged, the pin shall expose the selected trait. | Excluded | — | Native selected trait. |
| `9.9.15` | While a hold preview is displayed, the diagram shall exclude its callout from interaction. | Excluded | — | Hit testing of a decorative callout. |
| `9.9.16` | The surface shall allow horizontal scrolling through its filter controls. | Excluded | — | Scrolling direction. |
| `9.9.17` | When a status selection matches an option, the status trigger shall include that option's label. | Restored | [4.7.28](../requirements/requirement-4/REQUIREMENT.md#L154) | Indicate the active status filter label independently of trigger punctuation or layout. |
| `9.9.18` | Where a multi-select filter has no options, the shell shall disable its trigger. | Restored | [4.7.25](../requirements/requirement-4/REQUIREMENT.md#L151) | Disable an empty dimension. |
| `9.9.19` | When a multi-select filter is unrestricted or includes every option, the trigger shall show All. | Restored | [4.7.27](../requirements/requirement-4/REQUIREMENT.md#L153) | Report All for unrestricted or inclusive choices. |
| `9.9.20` | When a nonempty selection omits any available option, the trigger shall show the selected count. | Restored | [4.7.27](../requirements/requirement-4/REQUIREMENT.md#L153) | Report the selection count. |
| `9.9.21` | While the worker selects multiple options, the shell shall keep the filter panel open. | Excluded | — | Panel lifecycle is a presentation choice. |
| `9.9.22` | Where Sign Off is offered, the shell shall place it below the scrolling list. | Excluded | — | Footer placement. |
| `9.9.23` | Where the iOS shell presents Saved items, the sheet shall offer medium and large heights. | Excluded | — | Sheet height. |
| `9.10.1` | The editor shall mark the item title as a heading. | Excluded | — | Native heading trait. |
| `9.10.2` | Where the editor offers a decision without requiring a join, the editor shall keep the decision controls above the bottom safe area. | Restored | [9.5.3](../requirements/requirement-9/REQUIREMENT.md#L71) | Keep decision actions reachable. |
| `9.10.3` | While the editor contains unsaved changes or is saving, the editor shall block interactive dismissal. | Restored | [5.10.6](../requirements/requirement-5/REQUIREMENT.md#L137), [5.9.9](../requirements/requirement-5/REQUIREMENT.md#L124) | Protect both unsaved edits and in-flight writes. |
| `9.10.4` | Where a field requires membership to edit, the editor shall offer Join to add a contribution on the disabled field group. | Covered | [5.1.6](../requirements/requirement-5/REQUIREMENT.md#L11) | Offer joining before editing. |
| `9.10.5` | The editor shall provide a separate Take Photo control for photo requests. | Restored | [5.6.6](../requirements/requirement-5/REQUIREMENT.md#L79), [5.6.7](../requirements/requirement-5/REQUIREMENT.md#L80) | Permit eligible capture or selection. |
| `9.10.6` | The editor shall identify required catalogue fields. | Restored | [5.2.16](../requirements/requirement-5/REQUIREMENT.md#L36) | Identify required catalogue fields. |
| `9.10.7` | The catalogue picker shall indicate the current selection by a checkmark. | Excluded | — | Checkmark appearance. |
| `9.10.8` | When the worker scrolls the catalogue list, the iOS picker shall request keyboard dismissal. | Excluded | — | Keyboard dismissal gesture. |
| `9.10.9` | When the available catalogue levels change, the iOS editor shall animate the level change. | Excluded | — | Animation. |
| `9.10.10` | The editable quantity field shall request a number pad. | Excluded | — | Keyboard type. |
| `9.10.11` | When an editable quantity has a value, the editor shall offer a stepper. | Restored | [5.3.14](../requirements/requirement-5/REQUIREMENT.md#L51) | Preserve the decrement floor independently of the widget used. |
| `9.10.12` | The editor shall offer multiline Notes input. | Covered | [5.4.1](../requirements/requirement-5/REQUIREMENT.md#L53) | Preserve note line breaks. |
| `9.10.13` | The iOS breakdown sheet shall offer medium and large heights. | Excluded | — | Sheet detents. |
| `9.10.14` | The breakdown form shall request decimal keyboards for cost and hours. | Excluded | — | Keyboard type. |
| `9.10.15` | Where a verdict is available, the editor shall present separate Pass and Fail controls in that order. | Covered | [6.3.3](../requirements/requirement-6/REQUIREMENT.md#L52) | Preserve separate verdict choices irrespective of order. |
| `9.10.16` | The contribution card shall present its attributed phase above the evidence preview. | Restored | [5.7.15](../requirements/requirement-5/REQUIREMENT.md#L96) | Show the attributed phase on the collapsed contribution card independently of placement. |
| `9.10.17` | When the worker opens a contribution card, the editor shall present a separately scrollable report. | Covered | [5.7.5](../requirements/requirement-5/REQUIREMENT.md#L86), [5.7.7](../requirements/requirement-5/REQUIREMENT.md#L88) | Preserve full report access independently of scrolling. |
| `9.11.1` | The thumbnail stack shall show up to the first three images. | Excluded | — | Number of inline thumbnails. |
| `9.11.2` | The stack shall expose the collection size to accessibility. | Restored | [5.8.16](../requirements/requirement-5/REQUIREMENT.md#L113) | Convey collection size before opening the viewer. |
| `9.11.3` | The stack shall number each visible image action from one. | Excluded | — | Exact thumbnail naming. |
| `9.11.4` | Where more than three photos exist, the stack shall expose the remaining count on a separate overflow control. | Restored | [5.8.9](../requirements/requirement-5/REQUIREMENT.md#L106), [5.8.17](../requirements/requirement-5/REQUIREMENT.md#L114) | Preserve access to omitted images and indicate remaining count before opening the viewer. |
| `9.11.5` | When the worker activates overflow, the viewer shall open at the first omitted image. | Restored | [5.8.9](../requirements/requirement-5/REQUIREMENT.md#L106) | Open the first omitted photograph. |
| `9.11.6` | The viewer shall present the selected image full-screen with a Close photo control. | Restored | [5.8.13](../requirements/requirement-5/REQUIREMENT.md#L110) | Allow return from photo viewing. |
| `9.11.7` | Where several photos are available, the viewer shall identify the current one-based position within the collection. | Restored | [5.8.10](../requirements/requirement-5/REQUIREMENT.md#L107) | Include one-based position. |
| `9.11.8` | Where several photos are available, the viewer shall offer Previous photo and Next photo controls disabled at their respective limits. | Restored | [5.8.11](../requirements/requirement-5/REQUIREMENT.md#L108) | Stop at collection ends. |
| `9.11.9` | The viewer shall retain zoom separately for each displayed page. | Excluded | — | Per-page zoom presentation. |
| `9.11.10` | If a photo is undecodable, the viewer shall show Can't display photo. | Restored | [5.8.12](../requirements/requirement-5/REQUIREMENT.md#L109) | Signal an undecodable image. |
| `9.11.11` | The viewer shall expose Delete photo only for photos in an editable draft field. | Restored | [5.8.14](../requirements/requirement-5/REQUIREMENT.md#L111) | Restrict deletion to an editable draft field. |
| `9.12.1` | When the worker turns an iPhone sideways, the app shall keep the worker screens in portrait. | Excluded | — | Device orientation lock. |
| `9.12.2` | When the worker turns an iPad with rotation enabled, the app shall support upright portrait, upside-down portrait and both landscape orientations. | Excluded | — | Platform orientation support matrix. |
| `9.12.3` | When the viewport width changes, the app shall fit the diagram and visible step strip to the available width. | Excluded | — | Viewport fitting. |
| `9.12.4` | When only the window geometry changes, the shell shall retain the worker's current vehicle and list filters. | Restored | [9.2.11](../requirements/requirement-9/REQUIREMENT.md#L31) | Preserve vehicle and filters. |
| `9.12.5` | When only the window geometry changes, the shell shall retain the current editor's draft. | Restored | [9.2.12](../requirements/requirement-9/REQUIREMENT.md#L32) | Preserve the open draft. |
| `9.12.6` | When only the window geometry changes, the shell shall preserve the current sign-in step with any entered values and inline error. | Restored | [9.2.13](../requirements/requirement-9/REQUIREMENT.md#L33) | Preserve sign-in step, entries and errors. |
| `9.12.7` | When only the window geometry changes, the shell shall retain a pending confirmation without submitting it. | Restored | [9.2.7](../requirements/requirement-9/REQUIREMENT.md#L27) | Preserve unanswered confirmation without submission. |
| `9.13.1` | When the editor opens with room below the train diagram and selector, the sheet shall leave that train section visible. | Excluded | — | Sheet position relative to diagram. |
| `9.13.2` | While the keyboard is open, the worker shall be able to bring the active text field and insertion point into view. | Restored | [9.5.3](../requirements/requirement-9/REQUIREMENT.md#L71) | Keep active fields reachable. |
| `9.13.3` | When the editor first opens, the worker shall be able to start editing without first rotating or resizing the window. | Restored | [9.5.4](../requirements/requirement-9/REQUIREMENT.md#L72) | Editing does not depend on changing window size. |
| `9.13.4` | While the editor is too short to show the entire form, the worker shall be able to reach the final field by scrolling. | Restored | [9.5.4](../requirements/requirement-9/REQUIREMENT.md#L72) | Reach the last applicable field. |
| `9.13.5` | When the worker dismisses the keyboard, the editor shall restore access to all available footer actions. | Restored | [9.5.3](../requirements/requirement-9/REQUIREMENT.md#L71) | Keep decisions reachable after the keyboard closes. |
| `9.13.6` | While the available height is limited, the worker shall be able to reach both the editor title and the available navigation actions. | Restored | [9.5.3](../requirements/requirement-9/REQUIREMENT.md#L71) | Maintain access to navigation. |
| `9.13.7` | When the worker opens a different finding after resizing the previous editor, the sheet shall fit the current window with the new finding's controls accessible. | Restored | [9.5.4](../requirements/requirement-9/REQUIREMENT.md#L72) | New findings have accessible controls in the current window. |
| `9.13.8` | When the worker rotates the iPad with an editor open, the worker shall be able to continue editing the same finding without reopening the sheet. | Restored | [9.2.12](../requirements/requirement-9/REQUIREMENT.md#L32) | Continue editing the same item. |
| `9.13.9` | When the worker scrolls the form after resizing, the editor shall allow the worker to read the last field without obstruction by the footer. | Restored | [9.5.4](../requirements/requirement-9/REQUIREMENT.md#L72) | Keep the final field accessible. |
| `9.13.10` | When a worker returns from a catalogue choice that adds another required field, the editor shall make that field reachable without losing earlier choices. | Restored | [5.2.16](../requirements/requirement-5/REQUIREMENT.md#L36) | Retain valid earlier choices. |

### Historical chapter 10

| Prior ID | Original draft | Decision | Current leaf | Scope or reason |
| --- | --- | --- | --- | --- |
| `10.1.6` | The experimental Android worker workspace shall exclude current work file export. | Excluded | — | The experimental release boundary is a roadmap decision. |
| `10.2.1` | While the surface lacks a ready record, the surface shall hide the export menu. | Restored | [10.2.7](../requirements/requirement-10/REQUIREMENT.md#L18) | Withhold export until ready. |
| `10.2.2` | When the worker opens the menu, the surface shall offer Spreadsheet (.xlsx) followed by PDF (.pdf). | Restored | [10.2.8](../requirements/requirement-10/REQUIREMENT.md#L19) | Both formats are available without imposing menu order. |
| `10.2.3` | When the worker dismisses the menu without choosing a format, the surface shall preserve the current export state. | Restored | [10.2.9](../requirements/requirement-10/REQUIREMENT.md#L20) | Preserve errors and work on cancellation. |
| `10.2.8` | While the export awaits preparation or a sharing result, the surface shall show Preparing export. | Restored | [10.2.10](../requirements/requirement-10/REQUIREMENT.md#L21) | Report export in progress. |
| `10.5.4` | The header shall state that the snapshot reflects information available on the device. | Restored | [10.5.19](../requirements/requirement-10/REQUIREMENT.md#L60) | Disclose device-local scope. |
| `10.6.1` | The workbook shall contain one sheet named Current work. | Excluded | — | Sheet name and layout. |
| `10.6.2` | The worksheet shall freeze the first eight rows. | Excluded | — | Frozen row count. |
| `10.6.3` | The worksheet shall label columns A through J as Item, Quantity, Phase, Severity, Status, Location, Created, Author, Notes and Photos in that order. | Excluded | — | Exact headings and column addresses. |
| `10.6.4` | The worksheet shall retain the Current workflow band in row nine even for an empty report. | Excluded | — | Header band position. |
| `10.6.5` | The worksheet shall place the contribution rows consecutively from row ten. | Excluded | — | First row number. |
| `10.6.6` | The worksheet shall preserve the original creation timestamp as text. | Restored | [10.6.2](../requirements/requirement-10/REQUIREMENT.md#L63) | Preserve the original time text. |
| `10.6.7` | The worksheet shall embed the photo drawings vertically in the corresponding contribution's Photos cell. | Restored | [10.6.3](../requirements/requirement-10/REQUIREMENT.md#L64) | Preserve each photograph's owning contribution. |
| `10.7.1` | The PDF shall repeat the Visaris current work title strip on each page. | Excluded | — | Page title repetition. |
| `10.7.2` | The PDF introduction shall state that saved and pending contributions are included. | Restored | [10.6.8](../requirements/requirement-10/REQUIREMENT.md#L69) | Disclose draft and pending evidence. |
| `10.7.3` | The PDF introduction shall give the local export date and time. | Restored | [10.6.8](../requirements/requirement-10/REQUIREMENT.md#L69) | Identify the time of export. |
| `10.7.4` | The PDF introduction shall count contribution rows independently of item quantities. | Restored | [10.6.4](../requirements/requirement-10/REQUIREMENT.md#L65) | Count contributions independently of quantity. |
| `10.7.5` | If no rows qualify, the PDF shall explicitly state that no contributions have been recorded. | Restored | [10.6.5](../requirements/requirement-10/REQUIREMENT.md#L66) | Distinguish an empty report. |
| `10.7.6` | The PDF shall preserve the entire note across page boundaries clear of the title strip. | Restored | [10.6.7](../requirements/requirement-10/REQUIREMENT.md#L68) | Preserve the full note across page boundaries. |
| `10.7.7` | If a creation timestamp cannot be parsed, the PDF shall show its original text. | Restored | [10.6.6](../requirements/requirement-10/REQUIREMENT.md#L67) | Preserve unparseable timestamp text. |
| `10.7.8` | The PDF shall number photos from one within each contribution. | Excluded | — | Photograph numbering style in the document. |
| `10.7.9` | The PDF shall fit each photo within a page's content area preserving its aspect ratio. | Excluded | — | Page fitting and rendering choice. |
| `10.8.5` | When the file is ready, the exporter shall present a single file URL for sharing. | Restored | [10.7.8](../requirements/requirement-10/REQUIREMENT.md#L78) | Hand off one complete file. |
| `10.8.6` | When the system reports completion or cancellation, the app shall retire the temporary copy from further sharing. | Restored | [10.7.9](../requirements/requirement-10/REQUIREMENT.md#L79) | Retire the temporary copy. |
| `10.8.7` | When the system reports completion or cancellation, the surface shall allow another export without showing a receipt or error. | Restored | [10.7.10](../requirements/requirement-10/REQUIREMENT.md#L80) | Allow another export after completion or cancellation without a false receipt. |
| `10.8.8` | If a local read or rendering fails for a reason other than cancellation, the surface shall display a preparation error. | Restored | [10.7.11](../requirements/requirement-10/REQUIREMENT.md#L81) | Distinguish preparation failure from cancellation. |
| `10.8.9` | If a presenter or file URL is unavailable, the surface shall display a sharing error. | Restored | [10.7.12](../requirements/requirement-10/REQUIREMENT.md#L82) | Distinguish a sharing failure from preparation failure. |
| `10.8.10` | While an export error exists, the surface shall show it at the bottom of the work view. | Restored | [10.7.11](../requirements/requirement-10/REQUIREMENT.md#L81), [10.7.12](../requirements/requirement-10/REQUIREMENT.md#L82) | Preserve the failure categories without prescribing screen position. |
