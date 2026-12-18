# Network and observation conformance

The [network requirements](../REQUIREMENT.md) in 13.1–13.6 and 13.8–13.9 supply
47 clauses for 15 operations. Run `./checkpoint --suite network` from the
mobile-spec root after generation. The Node target uses the frozen service
code with in-memory persistence, transport and time ports. It needs no
running services or external credentials.

| Operation | Generated inputs | Observable behaviour |
| --- | ---: | --- |
| gatewayClaims | 17 | Token dates, developer assurance, authorisation failures and origin disclosure |
| gatewayPagination | 11 | Round trips, supplied valid and malformed envelopes, encoded length and page limits |
| emissionScheduling | 10 | Interest histories, witness gaps, bandwidth allocation, phase transitions and repair rates |
| publicationLifecycle | 15 | Candidate validation, publication races, affected roots, delivery and settlement pins |
| archiveDelivery | 6 | Active and completed snapshots before and after permitted and refused restarts |
| observationControl | 8 | Successful, sleeping, exhausted and failed response histories |
| leaseAccess | 9 | Connection, renewal, tenant reauthorisation, revocation and recovery |
| leaseIsolation | 3 | Reused lease identifiers across subjects and projects |
| leaseResume | 5 | Expiry, prior delivery evidence and closure updates |
| leaseScope | 5 | Joined, requested and partial views, known pins and membership |
| observationFrames | 4 | Fact boundaries, simultaneous progress, image completeness and stale contexts |
| archiveLinks | 5 | Completion, configuration and distinct image links, expiry and denied access |
| workHistory | 6 | Held contributions, recipient isolation and the latest closures for up to 64 distinct valid local identifiers |
| currentAccount | 5 | Account identity, authority, memberships and denial without memberships |
| workerCapacity | 8 | New and reassigned worker places, project and stage isolation, unchanged memberships on refusal |
| **Total** | **117** | |

Each operation uses `distinguish` with a completeness proof from the enabled
clauses to the validity relation. Each selected clause has an output change
that the remaining clauses allow on a generated input. This checks deletion
sensitivity. Production and specification mutation results are separate
evidence.

## Scope and assumptions

- Scheduling uses a single class with a variable unit count, a 99% completion
  target, a 100-second fallback horizon and 1% loss. The witness prior is 0.8
  with a 1,800-second mean connection interval. Phase calculations use 10%
  creation and 20% failure probabilities. The model rounds rates and
  probabilities to millionths and transition probabilities to basis points.
  It uses rational powers, an 18-place fixed-point exponential and at most
  10,000 phase iterations with a 1e-12 convergence threshold. The sampled
  comparisons establish agreement at these resolutions.
- The publication fixtures encode concrete project, nested lifecycle and
  dispatch graphs in F*. The adapter follows the public download and
  settlement APIs. Both earlier and current pins must resolve. Retention may
  start before the first download. `downloaded_settlement` connects observed
  policy roles and counts to settlement. `download_establishes_settlement_bridge`
  covers both lifecycle owners and `other_pin_rejected` excludes substitutions.
- Archive histories use opaque identifiers, a project and a single dispatch
  child with explicit relations and placements, and chronological UTC
  completions. The service is queried after each publication and restart
  attempt for current work, active work, the latest completion and all probed
  timestamps. `sim_archive_monotone` preserves complete prior snapshots,
  including contributions and evidence. Multi-dispatch routing and
  identifier derivation lie outside this operation.
- The control harness observes the reference wake policy of three attempts
  one second apart. An exhausted response source returns a permanent failure.
  Lease checks use virtual milliseconds. A deferred photo read and an event
  loop turn expose unrelated work before the read is released. Frame grouping
  and distinct image bytes remain observable.
- Archive links pass through the gateway, administrator authority, archive
  handler and three production signers. A read-only object port records the
  requested key and lifetime and returns a deterministic URL. History uses
  the production contribution handler, cold work reader, archive and
  observation stream. The open-work list is supplied by a controlled port.
  The tests compare stream recipients and closures sent to observation
  control, including a later completion after restart.
- The current-account handler runs behind the gateway with a fixed time and
  isolated issuer settings. A missing membership must raise the reference
  reader's specific refusal. Account operations read per-stage limits from
  a controlled published-policy port and call the production admission
  service. An in-memory document port executes conditional transactions.
  The membership reader checks committed state after each attempt. These
  checks assume initial slot allocations are consistent and cover serial
  requests. Live identity providers, concurrent writers and external
  signature verification are outside the harness.
