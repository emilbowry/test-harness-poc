# Visaris Inspect software specification

[Requirements](INDEX.md) · [Behaviour and witness rules](BEHAVIOUR.md) · [Generated tests](generated/README.md) · [Framework](framework/README.md) · [Evidence](evidence/README.md) · [Android readiness](evidence/android-readiness.md)

This repository started with mobile. It holds one numbered platform specification, including the data model used by mobile, web and services. The [frozen reference](../../development/core/testing) is `c96c3a1919aede3645a0877c4ada42be2d0d758e`. Production source, types and schemas live in their own repositories. The Android experiment is gated on offline restart evidence.

A requirement owns its trigger and observable response. Nesting carries scope and lets a rule be decomposed. A parent does not add an implicit guard or a theorem about its children. The [index](INDEX.md) contains 1,348 statements in 13 chapters, including 1,217 leaf requirements. The requirements remain drafts for human review.

## Where the tests live

The [generated catalogue](generated/README.md) lists each suite, F* source, case ID, target and active requirement. Across 26 platform suites, 2,100 distinct cases link to 804 leaves. The [other 413 leaves](evidence/round2-unlinked.md) have no direct case. See the [review findings and verification results](evidence/round3.md). A link identifies the scope of a check. It does not establish exhaustive coverage or a passing result.

| Behaviour | Executable specifications |
| --- | --- |
| Setup, session and membership | [Worker](requirements/requirement-1/Suite.fst), [identity](requirements/requirement-2/identity/Suite.fst) |
| Wizard and history navigation | [Selection](requirements/requirement-3/wizard/Suite.fst), [navigation](requirements/requirement-3/navigation/Suite.fst) |
| Work surface and editing | [Actions](requirements/requirement-4/access/Suite.fst), [availability](requirements/requirement-4/availability/Suite.fst), [surface](requirements/requirement-4/surface/Suite.fst), [vehicle and editor actions](requirements/requirement-4/interaction/Suite.fst), [editor](requirements/requirement-5/editor/Suite.fst) |
| Authority, decisions and settlement | [Phase](requirements/requirement-6/phase/Suite.fst), [history](requirements/requirement-6/history/Suite.fst), [policy](requirements/requirement-6/policy/Suite.fst), [readiness](requirements/requirement-6/readiness/Suite.fst), [handover](requirements/requirement-6/handover/Suite.fst) |
| Offline work, restart and delivery | [Writes](requirements/requirement-7/writes/Suite.fst), [delivery](requirements/requirement-7/delivery/Suite.fst), [coordination](requirements/requirement-7/coordination/Suite.fst), [reconnect](requirements/requirement-7/reconnect/Suite.fst), [retention](requirements/requirement-7/retention/Suite.fst) |
| Service and platform boundaries | [Feedback client](requirements/requirement-8/feedback-client/Suite.fst), [feedback service](requirements/requirement-8/feedback/Suite.fst), [platform](requirements/requirement-9/platform/Suite.fst), [export](requirements/requirement-10/export/Suite.fst) |
| Configuration, workflow and delivery services | [Configuration](requirements/requirement-11/configuration/Suite.fst), [workflow](requirements/requirement-12/workflow/Suite.fst), [network](requirements/requirement-13/network/Suite.fst) |

**One operation in two languages.** Compare the [Swift Testing source](generated/distance/apple/Tests/OperationTests/Cases.swift) with the [Node tests](generated/distance/node/cases.test.mjs) against compiled TypeScript. The same [F* operation](framework/examples/distance/Suite.fst) supplies stable case IDs and allowed answers to both. Its [bindings](framework/examples/distance/CONFIG.pkl) also select a bundle, dynamic import and Python process. Framework examples are excluded from platform coverage.

## Ordinary development

Run from this directory. The default Nix runtime shell needs no F*, OCaml, Dune or Z3. Packages are staged from Git objects and built in the project home. The tracked test source stays unchanged. A test run reads the generated outputs, checks their fingerprints and collects actual observations.

```sh
./checkpoint --testing --regime nightly --receipt /absolute/path/to/new-testing.json
./checkpoint --list
./checkpoint --requirement 6.1.10
./checkpoint --suite phase
./checkpoint --suite phase --target node
./checkpoint --suite distance
./checkpoint --suite worker --target portable-swift-core
./checkpoint --regime nightly --receipt /absolute/path/to/new-reference.json
./checkpoint --controls --receipt /absolute/path/to/new-swift-controls.json
```

For the full frozen application comparison, use `--testing --regime nightly` with a new receipt path and no suite filter. This selects every registered platform suite for the current pinned `testing` revision and excludes framework examples and the separate portable Swift checkout. All mismatches count as failures, including historical ones. A completed failing run writes the receipt and exits with status 1. If the runner stops before writing the receipt, the run is incomplete.

Without `--testing`, the worker also uses the committed portable package in [the experimental checkout](../../development/experimental/shared-swift-android). That checkout must be clean. A historical difference is accepted only on the recorded legacy revision with the exact case count and digest of the differences. The worker accounts for three of these differences. The [strict result](evidence/testing-round3.json) counts every mismatch. The [original worker evidence](evidence/worker-2026-12-15.json) remains available.

To use a native runner directly, run `./checkpoint --prepare --suite phase --target node` or `./checkpoint --prepare --target portable-swift-core`. Use the printed directory as the working directory for the corresponding command. Preparation stages dependencies and copies the checked-in suite. It leaves that workspace available for editing, discovery and reruns.

```sh
node --test --test-name-pattern='phase/phase/zero-elsewhere' cases.test.mjs
swift test list --disable-xctest
swift test --disable-xctest --filter test_settings_initialize
```

Use Node from the project shell. For standalone Swift commands use the Xcode toolchain outside the Nix shell so its SDKROOT does not override the Xcode SDK. The checkpoint sets the Swift environment automatically. The generic Swift example places its package inside `swift-client` in the printed target directory. A filtered run is useful for diagnosis. The checkpoint requires every case for each selected binding, rejects missing or duplicate observations and records omitted targets.

## Specification development

1. Review the observable behaviour, including what the caller supplies and which inputs are supported. Refine atomic EARS in the appropriate `REQUIREMENT.md`. Record the sources and assumptions in its commentary. Run `nix develop . -c python3 -B scripts/ears.py --update` after a tree change.
2. Specify the domains, allowed responses and laws in F*. Add independent checks, distinguishing alternatives and coverage groups. Review the wording pin over the selected leaves and their ancestors. [The framework guide](framework/README.md) describes the projection to native tests.
3. Bind each implementation through `CONFIG.pkl`. Run `./generate`, review and commit the specification and generated test diff before changing production. `./generate --check` independently regenerates in scratch and compares every byte. Generation also validates the [nine proposed storage traces](requirements/requirement-7/TRACES.json). Check the [461-entry source inventory](inventory/README.md) separately with `nix develop . -c python3 -B scripts/inventory.py`.
4. Run fixed tests against the reference. Check sensitivity using `./checkpoint --mutate --coverage --receipt /absolute/path/to/new-campaign.json` for the registered platform suites. A bounded diagnostic with `--mutation-limit N` records every omitted site as a gap. Use `./checkpoint --controls` to test three production changes on each Swift worker binding.
5. Give the implementation author the public operation, requirements and test identifiers. Run candidate commits against the verifier from the reviewed specification checkout. For example, use `./checkpoint --suite phase --revision HEAD --frozen /absolute/path/to/new-reference.json`. Keep the trusted receipt and specification outside the implementer's change set. A change to the oracle requires its own review.

## Reading a receipt

| Measurement | Evidence and limits |
| --- | --- |
| Requirements | `requirements.linked` and `unlinked` count distinct leaves for the selection. A case lists its active clauses. A successful case does not prove all histories permitted by a clause. Direct history assertions and additional phase proof support for 6.1.10 appear separately. |
| Specification | `operations` gives scope, case counts, declared partitions, transitions and single-law deletion witnesses. Each target's `coverage` records which groups passing observations exercised. Settings replays histories from a fresh workspace and checks each offered transition. The clock and configuration suites sample native boundaries. |
| Implementation | `--coverage` records V8 line, branch, function and nested range data per Node binding. Only loaded built scripts contribute. Branches include V8 block-enabled entries. Source locations link to TypeScript where a map matches the staged source. Avoid summing duplicate files across suites. |
| Mutation | `campaign` lists the selected definitions and exports, omitted layers, each edit, counterexample, review and unresolved gap. Adequacy applies only to that scope. Invalid edits and reviewed equivalences earn no detection credit. |

Runtime coverage and caller coverage are separate. Passing the host phase tests says nothing about which contributions a web page, settlement service or native store selected. There is no Android device, bridge, persistence or network acceptance claim here. See [the first restart assessment](evidence/android-readiness.md).

## Environment

Use the pinned [flake](flake.nix). Set `MOBILE_SPEC_HOME` to override the default external `.project-local-home/mobile-spec`. Tests use repository-local sources and project-scoped caches.

Swift requires macOS and Xcode. Set `MOBILE_SPEC_XCODE` to its `Contents/Developer` if needed. The frozen iOS build needs the pinned SwiftPM mirrors. Set `MOBILE_SPEC_SWIFTPM_CACHE` to their cache parent if discovery fails. The staged TCA 1.25.5 dependency alone uses Swift 5 language mode under Swift 6.4. JavaScriptCore uses the macOS command-line host. QuickJS-NG is the host version supplied by Nix.
