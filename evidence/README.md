# Pocket run on 17 December 2026

Replay the saved data with `nix run . -- replay` from the project root. [F* receipt](receipt.json) · [Verification log](verification.log) · [Trial requirements](../../forge/docs/analysis/requirements-grammar-and-algebra/experiment/requirements.md) · [Trial variables](../../forge/docs/analysis/requirements-grammar-and-algebra/experiment/variables.md) · [Run design and limits](../engine/native/README.md)

| Client and route | Direct cases | UI samples | HTTP requests | F* verdict |
| --- | ---: | ---: | ---: | --- |
| [React, pointer](react.json) | 29 | 48 | 11 | Pass |
| [React, keyboard](keyboard.json) | 29 | 48 | 11 | Pass |
| [Jetpack Compose, touch](android.json) | 29 | 48 | 11 | Pass |
| [SwiftUI, touch](swift.json) | 29 | 48 | 11 | Pass |

The [receipt](receipt.json) contains twelve groups, three per route. Each group covers direct cases, a history or the negative controls. The groups are distinct from individual requirement IDs. A failed assertion and an unavailable observation have different exit codes.

Chrome 159.0.8154.59 ran headlessly. The Android client ran on an ARM64 API 36 emulator. The SwiftUI client ran on an iPhone 17 simulator with iOS 26.4 and Xcode 27.2. Both web routes repeated the same direct cases. Each case also passed the actual sanitiser output back through the operation once.

The four captures agreed after decoding the HTTP bodies, excluding elapsed host time and replacing each new key with its order of first appearance. This comparison retained key reuse, request counts, exact draft spelling, availability and confirmation text. The saved data also passed an independent replay through the same F* judge.

## Where to look in each trace

Use one-based row numbers in the JSON `trace` array. The records contain the raw spelling in the view, the received request body in Base64 and the replay key. Each row collects new requests since the last observation.

| Rows | Observation |
| --- | --- |
| 1–5 | Launch with an empty draft, try whitespace and an overlong spelling. Both attempted submits leave the receiver empty. |
| 6–14 | Send `" a "`. The receiver gets `"a"`. The repeated press adds no request while the reply is held. A 503 leaves the original spacing and enables Retry. Retry reuses the key and confirms `"a"`. |
| 15–23 | Repeat with `"a"`. The same value arrives on the wire, but the recovered draft lacks padding. |
| 24–30 | Submit `"  hi  "` and append `"b"` while busy. Confirmation names `"hi"` while the editor shows `"  hi  b"`. A new Submit sends `"hi  b"` with a fresh key. HTTP 422 gives a validation error without Retry. |
| 31–39 | Malformed JSON and an unexpected object both produce recovery. Editing retires Retry. The next successful submission confirms the new text. |
| 40–48 | A leading and a trailing space produce two distinct recovered drafts for the same decoded text `"hello"`. |

In the direct calls, `"abcd😀"` qualified with five scalars, `"abcde\u0301"` with a combining accent exceeded the limit, and `"abcdé"` qualified. Each route also rejected six deliberate alterations to the returned evidence. These are negative controls on the judge.

## Captured screens

| Client | Launch | Held request | Failed submission | After Retry |
| --- | --- | --- | --- | --- |
| React | [Empty](react-0.png) | [Pending](react-2.png) | [Retry available](react-7.png) | [Confirmed](react-6.png) |
| Android | [Empty](android-0.png) | [Pending](android-2.png) | [Retry available](android-7.png) | [Confirmed](android-6.png) |
| SwiftUI | [Empty](swift-0.png) | [Pending](swift-2.png) | [Retry available](swift-7.png) | [Confirmed](swift-6.png) |

These results apply to the sampled trial histories. The [scope notes](../engine/native/README.md#evidence-limits) identify the untested timing, environment and coverage assumptions. [SHA256SUMS](SHA256SUMS) records the source and evidence hashes for this run. Check them from the project root with `shasum -a 256 -c evidence/SHA256SUMS`.
