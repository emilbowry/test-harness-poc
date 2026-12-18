# Privacy and feedback review notes

Draft for human review against the [frozen mobile reference](../../../../../forge/docs/internal/visaris/mobile-application/sources.md) at `c96c3a1919aede3645a0877c4ada42be2d0d758e`.

| Rules | Frozen behaviour | Independent scenarios |
| --- | --- | --- |
| 8.1 | [Sign-in](../../../../../forge/docs/internal/visaris/mobile-application/identity.md#email-and-password) and [Support](../../../../../forge/docs/internal/visaris/mobile-application/settings.md#support) | [SET-005](../../../test-spec/testing/02-workspace-and-settings/SET-005-privacy-link.md) |
| 8.2–8.3 | [Send feedback](../../../../../forge/docs/internal/visaris/mobile-application/settings.md#send-feedback), [unsent form](../../../../../forge/docs/internal/visaris/mobile-application/settings.md#an-unsent-form-on-ipad) | [SET-006](../../../test-spec/testing/02-workspace-and-settings/SET-006-feedback-fields.md) |
| 8.4–8.6 | [Attachments](../../../../../forge/docs/internal/visaris/mobile-application/settings.md#attaching-and-removing-images), [receipt](../../../../../forge/docs/internal/visaris/mobile-application/settings.md#send-failure-and-receipt), [request](../../../../../forge/docs/internal/visaris/mobile-application/settings.md#what-leaves-the-device) | [SET-007](../../../test-spec/testing/02-workspace-and-settings/SET-007-feedback-delivery.md) |

## Conditions for observing the rules

- Capture the system URL request. The system controls whether a browser opens and the policy loads. Returning to a signed-in workspace still follows the session checks in requirement 2.
- A new form has no error, photos or receipt. The initial name comes from the appearance rule. A name of spaces prevents refill and fails the required-content check. Common fields mean name, title and description. Bug fields mean steps, expected and actual.
- The target counts the original UTF-16 units, including surrounding whitespace. Exactly 200 and 10000 pass their respective checks. The service caps the whole request separately at 4200000 units and trims outer ASCII whitespace on every text field (`Feedback.normalize_report`). Filling required fields enables the idle button. Length warnings apply at submission. Local validity alone cannot guarantee remote acceptance.
- Use identifiable synthetic images. A selection containing one unreadable item after a good one must append neither. Removing the second image from five must preserve the other four in order and permit one more. The picker accepts images regardless of screenshot classification. Remaining selectable capacity is `0` when five images are attached; host-specific picker quirks (such as SwiftUI `PhotosPicker`'s `max(1, 5 - count)`) stay strictly inside the iOS adapter.
- Observe an authenticated JSON `POST /feedback` at a controlled endpoint without sending real email. Type codes are `bug`, `feature` and `general`. Attachments use Base64, `image/jpeg` and generated names. Client metadata is checked semantically for release, build, operating system and the 1,000 UTF-16 unit limit without locking platform laws to an iOS prefix. JSON keys are checked recursively across nested objects (including `photos[]`) so forbidden identifiers cannot hide inside attachment payloads.

## Extracted-expression boundary vs live SwiftUI UI coverage

`feedback-client/prepare.py` stages verbatim `ready`, `attach`, `submit` and `ContractHTTPClient` methods alongside structural SwiftUI control extractions from `FeedbackView.swift`, `SettingsPane.swift` and `LoginView.swift`. Keep this boundary distinct from live UI execution:

- **Exercised by `feedback-client`:** verbatim validation (`ready`, UTF-16 length checks), atomic image import and compression bounds, submission HTTP encoding/dispatch/receipt decoding, concurrent `submit` and `attach` suspension probes, structural parsing of common vs bug-only fields and `axis: .vertical` multiline controls, confirmation that photo removal sits outside `if let image = UIImage(...)` (unreadable-preview removal), remaining capacity and 1-based removal numbering, recursive JSON key privacy, and privacy link URLs.
- **Requires live SwiftUI/UI host testing:** actual `PhotosPicker` sheet presentation, SwiftUI `.onChange` `Task` scheduling, native system browser hand-off and sign-in state preservation (`8.1.3`–`8.1.4`), `NavigationStack` back navigation without saving a draft (`8.2.9`), live `.disabled` hit-testing, and visual preview rendering (`8.4.15`).

## Feedback transport boundary and escaping assumption

The pinned contracts decoder measures JavaScript string length before trimming, normalises outer ASCII whitespace on decoded fields, requires a string for every bug field, and permits blank values only for non-bug reports. Switching form type does not grant permission to submit an oversized hidden field.

`feedback-client/Compatibility.fst` proves universal service acceptance across every legal client history — covering all six text fields, the `Client` field (`<= 1,000` UTF-16 units), attachment count/format/byte budgets/signatures, and the `4,200,000` UTF-16 request envelope limit (`8.5.17`) — under an explicit JSON-serialization support assumption: Base64 payloads are emitted without slash escaping (`<= 4,000,000` units for five 600,000-byte JPEGs) and JSON escaping expands raw text by at most 4x (`<= 165,600` units, covering all ordinary text and 100% `\n`/`\"`/`\\` escaping, for a total of at most `4,166,048 <= 4,200,000` units).

**Recorded support assumption / boundary witness:** `worst_case_control_escaping_exceeds_body_limit` proves that without bounding control-character escaping (`\uXXXX`, 6x expansion) or Foundation `JSONEncoder` default `/` -> `\/` escaping on Base64, five 600,000-byte JPEGs (`4,000,000` units) plus 40,400 legal text units expanded 6x (`242,400` units) reach `4,242,848 > 4,200,000` and are rejected by `services/feedback/src/index.ts:15` before parsing. Tightening client payload sizing or serializer options (e.g., `.withoutEscapingSlashes` / pre-send byte cap) is a separate scope decision.

## Decisions still open

- Leaving during import or delivery has no guaranteed cancellation in the reference. A lost receipt can follow successful delivery. Retry may duplicate a report. Cancellation and deduplication need a separate decision.

## Separate service decisions

[The service checks](../../../../../forge/docs/internal/visaris/mobile-application/settings.md#what-leaves-the-device), lines 206–210, apply the body limit before parsing and the attachment size and encoding checks during request decoding. A decoded image can still fail the declared type's signature check at [email composition](../../../../development/core/testing/services/feedback/src/report.ts#L19). [The form and receipt](../../../../../forge/docs/internal/visaris/mobile-application/settings.md#send-failure-and-receipt) distinguish progress, remaining attachment capacity, acceptance for delivery and the selectable reference. Acceptance does not establish mailbox delivery.

## Frozen differences at c96c3a19

Thirteen confirmed frozen defects fail against `testing@c96c3a19`:

1. **Twelve UTF-16 vs grapheme-cluster length mismatches (`feedbackLength`):** Supplementary and combining characters exceed the UTF-16 limit in each of the six text fields, yet all twelve requests reach the transport. [FeedbackView.swift:179–199](../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Settings/FeedbackView.swift#L179) counts extended grapheme clusters (`String.count`), while [feedback.ts:19–25](../../../../development/core/testing/libraries/contracts/src/feedback.ts#L19) and [feedback.ts:44–48](../../../../development/core/testing/libraries/contracts/src/feedback.ts#L44) count UTF-16 code units.
2. **One concurrent `attach(_:)` race during `submit()` suspension (`feedbackSuspension/submit-concurrent-import`):** [FeedbackView.swift:155–157](../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Settings/FeedbackView.swift#L155) has no `guard !busy else { return }` in `attach(_:)` and unconditionally clears `busy = false` in `defer`. When a picker import runs while `submit()` is suspended at the transport, `defer` clears `busy = false` mid-submission, re-enabling editing (`editingDisabled == false`), hiding progress (`progress == false`), and allowing a second `submit()` tap to emit a duplicate request (`extraCalls == 1`).
