# Feedback service boundary

Run `./checkpoint --suite feedback` at the [specification root](../../../README.md). The [four operations](Suite.fst) project 217 Node checks for [8.5.10–17](../REQUIREMENT.md). The [client suite](../feedback-client/README.md) independently exercises the sender.

| Operation | Cases | Observable behaviour |
| --- | ---: | --- |
| `feedbackField` | 182 | Replace one property in an otherwise valid report. Check decoding, trimmed length and message construction independently for absent, null, numeric, blank and boundary text, including hidden bug fields, supplementary scalars and combining marks. |
| `feedbackReport` | 5 | Compare the complete decoded request and the ordered bytes of every MIME attachment, including duplicates. |
| `feedbackAttachments` | 26 | Vary count, media type, filename, Base64 validity, per-image and aggregate byte boundaries and image signatures. One- and two-byte JPEG prefixes both decode to a single attachment. Both fail composition. |
| `feedbackBody` | 4 | Submit valid JSON padded to 4,199,999, 4,200,000 and 4,200,001 UTF-16 units. The first two issue one mail command. The third issues none. Malformed JSON above the limit must take the size error path before parsing. |

[Feedback.fst](Feedback.fst) defines the decoder, composer and envelope obligations separately. The byte stimulus contains explicit octets plus an optional zero run or raw malformed Base64. Its declared media type never selects the payload. The [binding](Bindings.mjs) calls the archived [contract decoder](../../../../../development/core/testing/libraries/contracts/src/feedback.ts), [message composer](../../../../../development/core/testing/services/feedback/src/report.ts) and [handler](../../../../../development/core/testing/services/feedback/src/index.ts). [Boundary.mjs](Boundary.mjs) supplies an authenticated gateway context and in-memory telemetry and email ports. Nothing is sent to a real address.

The generated checks establish neither gateway authentication nor image decodability, email delivery or inbox receipt. Each selected law has an independent deletion witness. A mutation verdict still requires a complete campaign.

The mutation selector targets the actual per-photo predicate, including format and size, and the text, attachment and body witnesses. The list traversal in `format_ok` and the record construction in `deliver` have no eligible first-order expression edits. Their governing predicates remain selected.
