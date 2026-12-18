# Round 3 Verification Report (`FORGE-372.1`)

Snapshot recorded against `features-native-conformance` above `392e4f82f24caf9d093fdc3759120d87979a1fb6`, frozen reference `testing@c96c3a1919aede3645a0877c4ada42be2d0d758e`, and portable Swift candidate `shared-swift-android@6ffee3cc5c230c906ac67eb05c5d915220c3a9b9`.

## Capture Identities

- `manifestDigest`: `873d14532bfe053273e36861da33f62d4fe8c8b13fd0844ff8c20025640acf5e`
- `verifier`: `01409bc6581bb27d37cdaaf0bd9e4f52e2ad4b633a17187796fcc369e0770ef9`
- `captureDigest`: `3fe6f7edff986c8f11fbbb7726ad3e78d4e7082a058fe276fbecc5ff4c4df64c`

All five formal Round 3 receipts below share the exact identities above.

## Verification Gates

| Receipt | Scope | Result |
| --- | --- | --- |
| [verification-round3.json](verification-round3.json) | `./generate --check`, `framework/tests` (`.#proof`), `scripts/` tests, `ears.py` (1,348 requirements), `inventory.py` (461 actions), macOS symlink `mktemp -d` Swift check (`coordination`, `reconnect`, `feedback-client`) | **PASS** (`passed: true`, all 6 checks exit `0`) |
| [baseline-round3.json](baseline-round3.json) | `./checkpoint --regime nightly` (26 platform suites, 29 bindings) | **PASS** (`conformance: passed`, 90 matched pinned differences) |
| [testing-round3.json](testing-round3.json) | `./checkpoint --testing --regime nightly` (26 platform suites, 0 crashes) | **2,150 observations**: `2,060` passed, **`90` genuine frozen `testing@c96c3a19` divergences** across 14 suites |
| [portable-round3.json](portable-round3.json) | `./checkpoint --suite worker --target portable-swift-core` | **PASS** (`284/284` passed, `0` mismatches) |
| [controls-round3.json](controls-round3.json) | `./checkpoint --controls` | **PASS** (`conformance: passed`, all Swift production controls detected) |

## Specification & Oracle Summary

- **Requirements:** 13 chapters (`requirement-1`–`requirement-13`), `1,348` EARS statements, `1,217` behavioural leaves (`804` linked directly across 26 platform suites; `413` transparently catalogued in [round2-unlinked.md](round2-unlinked.md); disposition history in [requirement-suitability-audit.md](requirement-suitability-audit.md)).
- **Generated Suite:** `26` platform suites (+ 2 framework examples), `239` generated files reproduced byte-for-byte, `2,100` distinct platform cases, `869` laws, **`0` undecided laws**, `9,966` single-clause deletion probes, `0` missing explicit `active` arrays, `0` proof escapes (`admit`/`assume`), bidirectional universal equivalence in `Conformance.fst` (`distinguish`: `clauses_hold laws x v <==> s.valid x v`).
- **Key Round 3 Repairs Applied:**
  - Global per-identity effective credit reconciliation across heterogeneous-prior multi-holding findings in `Handover.fst` (`reconciled_coherent`) + removal of 7 adapter-folded booleans and runtime config reconstruction in `handover/Bindings.mjs`.
  - Neutral-finding zero-credit alignment between `Writes.fst`, `Visits.fst`, `Delivery.fst`, and tightened cross-boundary proofs in `requirements/requirement-7/delivery/Compatibility.fst`.
  - Bidirectional `Conformance.fst` `distinguish`, removal of dead `specification.rules` and `derive`, explicit active-law selection, literal fixture guard removal (`Retries.fst`), and wire-determinism fixes.
  - Resolved `PROJECT_LOCAL_HOME` in `framework/engine/swift.py` + Swift prefix guards (verified with distinct macOS symlinked scratch directories) and isolated `identity` `observeAccess` scratch DBs.
  - Fixed `worker` `Bindings.swift` 1970-epoch rounding bug using `timeIntervalSinceReferenceDate` + moved ULP boundary to genuine year-2035 `2^30` reference-epoch crossing + observed `usesDispatchCompletionScope`.
  - Removed iOS/SwiftUI lock-in from `feedback-client` F\* specs, added non-ready `Send` (`8.3.5`), exposed frozen `FeedbackView.swift:155-157` concurrent `attach(_:)` race, structural `prepare.py` parsing, recursive JSON privacy check, and `body_limit` compatibility.
  - Fixed variable-depth hierarchy modelling in `Surface.fst` (surfacing 5 `FORGE-266` divergences), independent per-finding histories in `Readiness.fst`, `Config.fst`/`Network.fst`/`Fork.fst`/`Leases.fst`/`Workflow.fst`/`writes`/`export` counterexamples, and `scripts/artifacts.py` lint bypasses.
  - Fixed `framework/engine/mutations.cjs` transitive call-graph closure, `campaign.py`/`swift.py` deterministic crash-to-`detected` classification, and frozen-baseline diagnostic spec-mutation evaluation.

## Strict Frozen `testing@c96c3a19` Divergences (`90 / 2,150`)

| Suite | Binding | Mismatches / Obs |
| --- | --- | ---: |
| `availability` | `node` | `4 / 82` |
| `configuration` | `node` | `6 / 69` |
| `coordination` | `ios-testing-tca` | `1 / 39` |
| `delivery` | `node` | `1 / 54` |
| `export` | `node` | `4 / 69` |
| `feedback-client` | `ios-testing-tca` | `13 / 89` |
| `interaction` | `ios-testing-tca` | `15 / 80` |
| `readiness` | `node` | `11 / 57` |
| `reconnect` | `ios-testing-tca` | `5 / 14` |
| `retention` | `node` | `8 / 67` |
| `surface` | `node` | `5 / 45` |
| `worker` | `ios-testing-tca` | `3 / 284` |
| `workflow` | `node` | `5 / 147` |
| `writes` | `node` | `9 / 51` |
| **Total (14 suites with divergences; 12 suites 0 mismatches)** | | **`90 / 2,150`** |

## Mutation Adequacy Note

The mutation engine repairs (`mutations.cjs` transitive call-graph closure, crash isolation, and diagnostic evaluation) were verified in unit tests and an intermediate 5-suite probe (`policy` achieved unbounded `adequate: true`: `59 detected, 8 invalid, 4 reviewed-equivalent, 0 survived, 0 inconclusive, 0 gaps`; `phase` reduced to `91 detected, 0 inconclusive, 0 gaps`; `RuntimeConfiguration.swift:38` traps classified `detected`). The final standalone `mutation-round3.json` run was stopped at user direction so this verified Round 3 baseline could be committed immediately ahead of the Android/iOS migration (`FORGE-372.2`).
