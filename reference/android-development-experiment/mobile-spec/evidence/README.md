# Platform verification

The [Round 3 report](round3.md) records the verified 16 December catalogue (`captureDigest: 3fe6f7edff98`), independent verification checks, exact source revisions, and all five matching Round 3 receipts: [verification](verification-round3.json), [historical comparison](baseline-round3.json), [strict application result](testing-round3.json), [portable Swift](portable-round3.json), and [Swift controls](controls-round3.json). The [suitability audit](requirement-suitability-audit.md) preserves the old identifiers and links to the [unlinked requirements](round2-unlinked.md).

## Historical snapshot from 15 December 2026

All numbers and commands below describe the archived 15 December run. They predate the Round 2 catalogue. Use the [current commands](../README.md#ordinary-development) for a new run.

The clean [platform receipt](platform-2026-12-15.json) used specification commit `ccda75690b5fc7f91bd33686ccc750b9f630eda8`, the frozen testing application and package sources at `c96c3a19` and the portable Swift candidate at `a40ea463`. All 113 tracked generated files reproduced byte for byte. The 2,002 distinct platform cases made 3,903 native test executions. Framework examples and deliberate faults are excluded from those totals.

| Binding | Passing tests | Scope |
| --- | ---: | --- |
| iOS application on macOS | 1,851 | 1,849 generated worker observations and two independent boundary probes |
| Portable Swift on macOS | 1,851 | The same cases with identical actual observation digest |
| Node | 151 | Eight data-model and local action operations |
| macOS JavaScriptCore | 25 | The public phase operation |
| Host QuickJS-NG | 25 | The same phase operation with the same result digest as JavaScriptCore and Node |

The new structured Swift capture writes an exclusive observation record per ID and cross-checks each native verdict against the frozen table. The earlier console parser missed records during a parallel fault trial. The corrected capture passed three consecutive portable runs with identical digests, followed by the complete run. Each isolated iOS control produced precisely the expected failures, 64 Settings states, 14 deadline decisions and 3 pool parsing cases.

The [historical replay](historical-2026-12-15.json) staged the original portable commit `543ac9cf` in scratch. Its test package and table digests match the new portable run. Only [the empty URL host test, linked here in the current catalogue](../generated/worker/Tests/OperationTests/configuration_0000.swift#L20) failed. The current portable candidate passes it.

## Coverage

The generated cases link directly to 70 of 1,156 leaves. Seven of these phase cases give indirect evidence for [6.1.10](../requirements/requirement-6/phase/README.md) through the returned minimum. They cannot expose a private intermediate sum. None of the 461 reference inventory entries or nine proposed trace definitions is credited merely for existing.

The JavaScript runs exercised all 78 declared input groups and 33 input/result groups across eight operations. Groups may overlap. Counting a declared group once per operation avoids multiplying it by the number of runtimes. The verifier identified independent deletion witnesses for all 30 operation-to-clause associations, covering 27 distinct leaves.

| Suite | Declared input groups | Input/result groups | Loaded JS lines | V8 branches | Detected changes | Invalid | Conditional equivalence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Access | 17 | 8 | 1,915 / 6,273 | 215 / 234 | 11 | 0 | 0 |
| History | 24 | 14 | 110 / 244 | 26 / 26 | 16 | 0 | 0 |
| Phase | 9 | 4 | 110 / 244 | 20 / 20 | 24 | 1 | 0 |
| Policy | 28 | 7 | 1,773 / 6,273 | 116 / 125 | 13 | 4 | 4 |

The [campaign extract](campaign-2026-12-15.json) retains the trial edits, scope, outcomes, assumption-bound survivor reviews, script inventory and aggregate V8 results. A full replay with `--coverage` also returns per-file ranges and verified source map hints. V8 counts loaded scripts, including initialisation, blanks and comments. Branches follow Node's dynamic block coverage. The same files appear in multiple suites, so the rows have separate denominators.

All 73 trials have a classification. There were 46 production detections and 18 specification detections. Five production changes failed compilation. Four [guard changes](../requirements/requirement-6/policy/README.md#interpreting-guard-mutations) survived and were classified as equivalent only for ordinary dense arrays and safe integer indices. Three phase law changes failed certification and separately rejected zero for the empty delivery. The latter observation establishes detection.

The campaign covers only the listed definitions and exports. It does not mutate the two host engines, the presentation comparison wrapper, or every helper. Swift controls remain a separate sensitivity check. Host execution leaves the [Android restart and caller gaps](android-readiness.md) open.

The [framework example receipt](examples-2026-12-15.json) captures the same five distance cases on Swift, compiled TypeScript, Python, an IIFE and a dynamic ES module, plus 16 JavaScript presence cases. All five distance bindings returned the same observations.

## Replay from the specification root

```sh
./generate --check
./checkpoint --controls --receipt /absolute/path/to/new-swift-controls.json
./checkpoint --mutate --coverage --receipt /absolute/path/to/new-campaign.json
./checkpoint --suite distance --suite presence
```

When overriding `MOBILE_SPEC_HOME` with a disposable scratch directory on macOS, supply a canonical non-symlinked path (for example `MOBILE_SPEC_HOME="$(realpath "$(mktemp -d)")"`) so Swift's scratch-volume checks match the resolved filesystem path.

A Node-only phase run with optional declaration checking was recorded as partial. The verifier rejected it as a reference for all three engines. The complete phase suite passed a frozen replay with the implementation revision resolved from `HEAD`.

---


## First worker conformance run

The [receipt](worker-2026-12-15.json) records the exact generator and product revisions for the combined run on 15 December 2026. The experimental package tree was `ff3a67bf6b71859d4ca90f0e0dfdbf85cdaa8a61`. The iOS tree matched the reference.

| Observation | Frozen application on macOS | Portable core on macOS |
| --- | ---: | ---: |
| Settings initialisation and transitions | 1,793 passed | 1,793 passed |
| Session deadline and expiry | 28 passed | 28 passed |
| Configuration admission and errors | 28 passed | 28 passed |

All 1,849 case identifiers appeared exactly once on each target. The runner used the same generated observation tables. The settings adapter observed the real TCA Store, including the number and identity of emitted actions. The portable adapter observed a value transition. Both adapters submitted the original strings to Foundation and compared the full resulting configuration or error payload.

### How the test boundary was checked

The initial worker specification and harness were committed at `1efbf64` and the custom host, port and query example at `75aab6d`. Before portable code existed, the frozen application passed 1,848 observations and the candidate failed because its package was absent at `4e07a5fe`.

The independent implementation at `543ac9cf` passed those 1,848 checks. A review of the resolver assumption identified an additional case. The augmented specification at `0a600e9` distinguished a missing host from a resolver returning an empty string. Running this suite against the first implementation exposed a single mismatch at `1.3/present-empty-host`. The reference passed. The implementation was corrected at `9fe29899` and the same 1,849 checks then passed. No failure was waived.

In the combined run, a disposable reference copy contained three deliberate changes. The following cases each reported a mismatch.

- `settings-0001000-canaryChanged-0` caught retaining Offer Costs after disabling Options.
- `1.2/explicit-token-earlier/start` caught always selecting token expiry.
- `1.3/empty-suffix` caught accepting a pool identifier ending at the separator.

### Environment and limits

The run used Apple Silicon, macOS 27.3, Xcode beta 27.2 (27B5019j), Apple Swift 6.4, F* 2025.10.06, OCaml 5.3.0 and Pkl 0.29.1. TCA 1.25.5 alone compiled in Swift 5 language mode in the temporary package. The application and dependency Swift source files were unchanged. Local SwiftPM mirrors supplied pinned dependencies.

The result concerns observable worker decisions. The [Android experiment](../../../development/experimental/shared-swift-android/ANDROID-EXPERIMENT.md) still requires device execution. At that checkpoint the remaining sections were drafts, including the nine storage trace definitions. Human review of the requirements and the correspondence between prose and laws is outstanding.

Run `./checkpoint --controls --receipt /absolute/path/to/new.json` from the [specification root](../README.md) to capture a new result against the current committed candidate.
