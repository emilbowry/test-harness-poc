# Workflow conformance

The Node target checks 48 behavioural leaves across [workflow](../REQUIREMENT.md) and [initial checkout recovery](../../requirement-13/REQUIREMENT.md). Its 134 observations cover ten independently supplied operations.

| Operation | Leaves | Cases | Observations |
| --- | --- | ---: | --- |
| `deriveIdentities` | 12.1.1–6 | 17 | Both workflow and contribution addresses, including changes to non-identity fields, ordered selections, photo sets and Unicode framing |
| `noteCodec` | 12.2.1–6 | 12 | Parsed fields, prefix presence, absent and empty prose, verbatim text and independent extractors |
| `packetAlgebra` | 12.3.1–6 | 6 | Both join orders and groupings, descendant and rooted projections, complete node metadata and contribution evidence |
| `initialiseAndAdmit` | 12.4.1–6 | 8 | Configured prefix paths, constituent indices, view dimensions, empty data, system markers, posted rows and transitioned identities |
| `decodeProposal` | 12.4.7 | 4 | Malformed external proposals at the public request decoder |
| `chronologyCompare` | 12.5.1–2 | 10 | Exact UTC ordering with different fractional precision |
| `openWorkflow` | 12.6.1–7 | 21 | Authorisation, pins, withdraw-in-progress, cohort membership, notifications, completion history and terminal restart |
| `storeEvidence` | 12.7.1–4 | 11 | Strict opening boundaries, attachments and placements, repeated nodes, published and reread rows, first-settled evidence |
| `administerCohort` | 12.7.5–7 | 17 | Authorisation, one-member and whole-cohort eviction, ordinary settlement, shared evidence, forced closure and archived completion |
| `recoverCheckout` | 13.7.1–7 | 28 | Eligibility, competing openings, prior departure, retirement, interrupted reads, resumption and subsequent publication |

[Address.fst](Address.fst) computes interoperable identifiers from independently framed evidence. [Workflow.fst](Workflow.fst) proves lookup laws over the actual packet join for every node, edge, contribution and placement key. It also proves that admission skips held identities and stamps transitioned contributions. The ordinary producer type excludes unwitnessed drafts. A separate operation submits malformed external input to the real decoder.

Each operation uses `distinguish` with a universal proof from its guarded clauses to the validity predicate and an independent violation per enabled clause. The generated observations are finite. The packet proofs quantify over keys, while collision resistance and synchronised clocks remain environmental assumptions.

The service checks invoke the reference handlers, synchronisation, Valkey Lua and workflow archive code. They use isolated command and object ports from [handover](../../requirement-6/handover), with fixed service time and explicit competing actions. They do not exercise service deployment, real expiry or arbitrary schedules. Collections are ordered by their relational keys for comparison. Metadata tuples and evidence fields retain their native values.

[Administration.fst](Administration.fst) covers a first opening under one project owner with one, two or four configured roles. A fixed service clock supplies the withdrawal instant. Tests call the administrative handler through both POST routes, compare the authorised principal and project, read the resulting membership, and compare the stored, published and archived evidence. The shorter published limit case applies the selected project’s supplied lifecycle. It makes no assumption about nested owner selection under FORGE-250. Subsequent openings and reconciliation of previously advanced items are covered separately by [handover](../../requirement-6/handover).

Run `./checkpoint --suite workflow --target node` from the project root. Add `--testing` to report all differences against the frozen reference. The [commentary](../COMMENTARY.md) explains the four invalid proposals accepted by the decoder and the extra view dimension retained by a repeated node. The latter exercises a conflicting external proposal. It does not establish that ordinary clients produce conflicting metadata.
