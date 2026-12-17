# Running Pocket against the trial

From the [project root](../../README.md), use `nix run . -- test`. The [F* executable](../app/Pocket.fst) builds the clients, runs four routes and writes a unique capture under `.cache/`. A complete capture contains four JSON traces, screenshots and `receipt.json`. Recheck it with `nix run . -- replay .cache/capture.NAME`. With no path, replay reads [the saved evidence](../../evidence/README.md) and writes `.cache/replay.json`.

For a manual run, use `nix run . -- demo`. Open [the React app](http://127.0.0.1:18761/) after the server starts. The emulator and simulator use the same fixture. The demo service accepts requests immediately. Press Return in the terminal to stop the demo and release both devices. The automatic run also holds replies, rejects submissions and delivers faults.

## Environment

The [Nix package](../../flake.nix) compiles the F* sources using the [test-engine compiler recipe](../../../side-projects/test-engine/proof-toolchain.nix). Nix pins that file and the [engine sources](../../../side-projects/test-engine/src) separately. The two path inputs refer to this workspace. If moving it, point `engineRecipe` and `engineSrc` at the corresponding local sources.

The full client run uses this Apple Silicon Mac. React dependencies come from [pinned archives](../../targets/react/npm.json) fetched by Nix. Gradle runs offline against an existing Nix Maven repository. XcodeGen produces the ignored Xcode project. Initial provisioning through Nix may need network access. The [device setup](Devices.fst) accepts the following environment overrides.

| Override | Dependency |
| --- | --- |
| `POC_ANDROID_SDK` | Nix Android SDK with platform 36, build tools 35, platform tools, cmdline-tools 20, emulator and the API 36 default ARM64 image |
| `POC_MAVEN_REPO` | Nix Maven repository containing the Gradle plugins and the dependencies in [build.gradle](../../targets/android/build.gradle) |
| `POC_XCODE` | Xcode developer directory with iOS 26.4 and the iPhone 17 device type |
| `POC_BROWSER` | Installed Chrome executable for headless Playwright |

The SDK and Maven defaults are paths in this machine's Nix store. The flake does not recreate those two closures on a fresh machine. The project uses `.cache/home` for the emulator and Gradle. The runner starts a project AVD on port 5580 and creates a temporary iOS simulator. It stops the emulator and deletes the temporary simulator when the run finishes. Ports 18761 and 18762 serve loopback traffic.

`nix run . -- build` leaves the web bundle in `targets/react/build/web/`, the APK at `targets/android/build/outputs/apk/debug/Pocket-debug.apk` and the simulator bundle at `targets/swift/build/xcode/Build/Products/Debug-iphonesimulator/Pocket.app`.

## What crosses each boundary

1. [TaggedReader](../resolver/TaggedReader.fst) resolves the [trial requirements](../../../forge/docs/analysis/requirements-grammar-and-algebra/experiment/requirements.md) into F* values. [LivePlan](LivePlan.fst) uses the linked decision and cleaning clauses, paired witnesses from [Contrast](../test-generation/Contrast.fst) and generated [boundary cases](../variables/Variables.fst). The additional examples and choice of histories are handwritten from the [trial cases](../../../forge/docs/analysis/requirements-grammar-and-algebra/experiment/tests.md).
2. The [React](../../targets/react/binding/export.mjs), [Kotlin](../../targets/android/binding/Export.kt) and [Swift](../../targets/swift/binding/Export.swift) bridges invoke the same production operations used by the apps. Each takes UTF-8 inputs encoded as Base64 and returns the clean spelling and eligibility. [Capture](Capture.fst) feeds actual outputs back through the same bridge for a second pass.
3. [Interactions](Interactions.fst) controls Android through ADB, Chrome through a [browser probe](../../targets/react/binding/probe.mjs) and iOS through an [XCTest probe](../../targets/swift/Probe/Driver.swift). The probes accept one primitive action at a time. They have no schedule or expected values.
4. [Fixture](Fixture.fst) runs one instance of the F* executable per HTTP connection. Nix supplies `socat` to forward socket bytes to standard input and output. F* handles HTTP framing, records metadata and raw body bytes, and holds each exchange until the scheduled release. Android reaches the host over ADB reverse.
5. [Evidence](Evidence.fst) decodes the received field, maps UI labels to tagged observations and assigns a distinct number to each nonempty replay key. [LiveJudge](LiveJudge.fst) derives the reference state from commanded edits, activations and controlled replies. It checks the complete sequence and the observations at each step.
6. [Receipts](../app/Receipts.fst) checks the schedule with [TreeCheck](../../../side-projects/test-engine/src/core/TreeCheck.fst) and passes results to [Verdict.run_receipt](../../../side-projects/test-engine/src/core/Verdict.fst). The build verifies the engine's [receipt proofs](../../../side-projects/test-engine/src/core/Proofs.fst). Every route contributes a direct group, a history group and a negative-control group. Exit codes are 0 for success, 1 for failed checks and 2 for incomplete or erroneous execution.

Each negative control changes a single observation channel. The six changes simulate UTF-16 counting, untrimmed requests, enabled Submit while pending, double delivery, lost draft padding and changed retry keys. The client binaries remain unchanged.

## How to read a capture

`calls` contains inputs, first returns, eligibility and second returns. `trace` contains one row per command. A row records the sampled view, elapsed host milliseconds and the receiver records since the preceding sample. The command's first number identifies the operation. The remaining numbers are Unicode scalars for an append.

| Code | Operation |
| --- | --- |
| 0 | Launch a fresh form |
| 1 | Append text |
| 2, 3, 4 | Submit, attempt a blocked Submit, Retry |
| 5 | Sample without interaction |
| 6, 7, 8 | Release success, HTTP 503, HTTP 422 |
| 9, 10 | Release HTTP 200 with malformed JSON or with the wrong object shape |

The UI trials use short ASCII spellings that all three host input mechanisms support. Direct calls include invalid drafts, non-breaking spaces, a byte order mark, tabs, emoji, combining marks and precomposed text. Keyboard activation uses Enter on a focused button or in the editor for a disabled Submit. Pointer and touch runs tap the button location even when disabled.

## Evidence limits

The live profile checks selected histories from the trial, including consequences of 14 clauses outside the general elaborator. It supplies those interpretations explicitly. The separate XML plan is a model experiment.

The client code uses a 30-second transport timeout. The recordings establish sampled UI states and receiver counts within finite observation windows. They do not establish behaviour at every render, permanent absence of delayed traffic, logical expiry at tick ten, refusal, replay protection at a real server, isolation of simultaneous forms or the reference performance budget. The elapsed values include driver and sampling time. All application endpoints in the test use loopback. There is no OS-wide network sandbox.

The F* proof obligations concern the typed model and receipt logic. Interactions with the OS, probes and device tools use the F* ML effect. Those observations and the external tools remain trusted inputs. Replay evaluates the current judge on the saved observations. Its fingerprint describes the source used for replay.
