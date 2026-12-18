# Observation stream and retry timing

[Requirements 7.8](../REQUIREMENT.md) · [Retry law](Reconnect.fst) · [Examples and projections](Suite.fst) · [Swift boundary](Bindings.swift)

An online worker loses the first connection before it delivers any workflow data. The next response may be empty, contain a blank heartbeat, carry a valid observation or fail. A healthy observation restarts the wait sequence. Empty, malformed and rejected responses leave the worker waiting progressively longer.

[The stream route](../../../../../development/core/testing/libraries/contracts/Sources/VisarisContracts/ContractWorkerRoutes.swift#L43) specifies HTTP 200. [The service](../../../../../development/core/testing/services/workflow-observation/src/handler.ts#L62) sends a newline-delimited body. The smallest valid fixture has empty `configurations`, `workflows` and `partial` lists, all required by [the decoder](../../../../../development/core/testing/libraries/contracts/src/api-contract.ts#L2068). A valid-shaped body on HTTP 202, 401 or 503 must leave the client disconnected. Using the same body as the successful 200 control isolates the status decision.

## Observations

- Four tests use [the production line reader](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/Remote/ContractHTTPClient.swift#L81). Two require a complete line while the transport deliberately withholds EOF. The others close the stream and check the whole ordered result, including repeated complete observations, split chunks and skipped heartbeats.
- Ten tests send an online event to [the worker](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Worker/WorkerFeature.swift#L138). Its [poll loop](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Worker/WorkerFeature.swift#L367) consumes the real line reader and the local JavaScriptCore and SQLCipher transaction. The first response waits for the independent online Work History refresh. Only subsequent requests count toward the observed contribution-history decision. The test ends when the worker asks for a replacement stream after the final interruption.
- [Clock staging](../../../framework/engine/legacy.py) redirects the reconnect, lease-renewal and outbound timers to separate [cancellation-aware gates](../ObservationClock.swift) in a disposable copy. The observer records each requested reconnect delay before releasing its permit. Renewal remains parked until cancellation. Status zero denotes transport loss before any HTTP response. The observations establish requested intervals, without an assumption about elapsed host time.
- Both operations use F* determinacy proofs, clause completeness proofs and deletion probes. The 14 cases cover 12 clause bindings, with the heartbeat requirement observed in both operations.

## Frozen discrepancies

At the frozen revision the [reader](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/Remote/ContractHTTPClient.swift#L92) discards HTTP status. The [worker](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Worker/WorkerFeature.swift#L375) resets its wait on any nonempty body before the local decoder can reject it. [The documented reference connection timeline](../../../../../../forge/docs/internal/visaris/mobile-application/sync.md#L217) records this ordering.

| History after an empty first stream | Required waits in seconds | Observed waits | Contribution history requested |
| --- | --- | --- | --- |
| Valid response on HTTP 200 | 1, 1 | 1, 1 | Yes |
| Valid-shaped body on HTTP 202, 401 or 503 | 1, 2 | 1, 1 | Yes, contrary to rejection |
| Invalid JSON on HTTP 200 | 1, 2 | 1, 1 | No |
| Transport loss followed by incomplete JSON object `{}` on HTTP 200 | 1, 2, 4 | 1, 2, 1 | No |
| Blank heartbeat | 1, 2 | 1, 2 | No |
| Transport loss followed by EOF | 1, 2, 4 | 1, 2, 4 | No |
| Six further interruptions | 1, 2, 4, 8, 16, 30, 30 | 1, 2, 4, 8, 16, 30, 30 | No |
| Four more interruptions, valid HTTP 200, then transport loss | 1, 2, 4, 8, 16, 1, 2 | 1, 2, 4, 8, 16, 1, 2 | Yes |

The [binding](CONFIG.pkl) pins the five discrepancies by the frozen revision, case IDs and actual results. A change to any outcome requires review. A raw Swift test run reports the five failures.

## Scope

Run `./checkpoint --suite reconnect` after generating the reviewed tests. The native tests use an ephemeral URL session with an in-process protocol, synthetic identities and a scratch database. The [fixed key provider](KeyStore.swift) replaces only the key provider in the archived dependency. The worker tests refuse to open storage outside the configured project home. The test supplies the remote service and connectivity input. There are no real credentials, server requests, devices or simulators.

These observations cover line delivery, retry timing and the decision to request history. They cannot establish successful history delivery, a peer's state, rejection of every possible invalid payload, offline cancellation, stale connection handling or production key persistence.
