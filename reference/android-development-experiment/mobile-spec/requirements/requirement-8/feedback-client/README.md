# Feedback form and privacy

Run `./checkpoint --suite feedback-client` from the [specification root](../../../README.md). Use `./checkpoint --testing --suite feedback-client` to count all differences against the frozen reference as failures. The [service suite](../feedback/README.md) separately exercises the receiving service.

The [model](Client.fst) begins with a fresh Bug report and replays appearance, edits, type selection, picker completion, removal, submission and starting another report. [Suite.fst](Suite.fst) checks the availability of each action against its prefix. A submit already queued when another operation starts is observed at the first suspension. No second tap is offered on a disabled form.

| Operation | Cases | Scope |
| --- | ---: | --- |
| `feedbackPolicy` | 2 | Destination supplied to the privacy link at sign-in and in Settings support |
| `feedbackForm` | 9 | Initial state, name prefill, retained text and photos, offered controls, notice and field visibility |
| `feedbackReady` | 11 | Common and conditional required content after edits and type changes |
| `feedbackLength` | 30 | Original UTF-16 lengths, warning and request count for all six fields, including hidden fields |
| `feedbackSuspension` | 3 | Disabled form, progress and a queued submit during import, successful submission and network failure |
| `feedbackPicker` | 10 | Cancellation, byte threshold, ordered all-or-nothing import, failure, repeat selection and removal |
| `feedbackCapacity` | 5 | Picker limit, disabled state, count and removal numbers after each prefix |
| `feedbackRequests` | 6 | Every recorded request, selected account, text, metadata, outgoing keys, attachments and invalid or corrected retries |
| `feedbackReply` | 10 | Network loss, HTTP rejection, malformed receipts, retained edits, success and reset |

## Evidence boundary

[prepare.py](prepare.py) reads a disposable archive of [FeedbackView.swift](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Settings/FeedbackView.swift) and [ContractHTTPClient.swift](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/Remote/ContractHTTPClient.swift). It stages the actual validation, import, submission, request encoding, status check and receipt decoding methods with in-memory state. It extracts the relevant control expressions and the two privacy-link call sites. A missing or ambiguous source match fails preparation.

[Ports.swift](Ports.swift) supplies release metadata, picker results, image conversion outcomes, a synthetic bearer derived from the requested account and a locally controlled transport. [Bindings.swift](Bindings.swift) records the requests and state. A photo is encoded losslessly as its bytes through the last nonzero byte and its full length. The disabled picker still receives a positive argument on this host. The disabled state is measured independently.

[Compatibility.fst](Compatibility.fst) proves by induction that every report emitted by a legal model history meets the shared text, attachment count, size, encoding and signature predicates. The proof covers the six user-editable fields and the specified JPEG domain. The outer JSON size, client metadata, credential validity and delivery are separate obligations.

The 86 generated checks link 49 client leaves. Each active law has a deletion witness. The frozen [length gate](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Settings/FeedbackView.swift#L179) counts grapheme clusters. Twelve cases issue a request without warning for a field exceeding the [decoder's UTF-16 limit](../../../../../development/core/testing/libraries/contracts/src/feedback.ts#L19). The failing histories use 101 or 5,001 supplementary scalars or combining sequences across name, title, description, steps, expected and actual.

These host checks leave five client leaves without direct evidence. Native URL activation and sign-in preservation (8.1.3–4), Back navigation and discarded drafts (8.2.9), preview association (8.4.15) and automatic behaviour when connectivity returns (8.5.8) require additional observation. The suite does not exercise OS image conversion, layout, physical input scheduling, browser loading, live credentials or email delivery. Its mutation sites cover the staged production actions, HTTP methods and privacy destination. The destination mutation changes the path in the original URL expression without opening the link.
