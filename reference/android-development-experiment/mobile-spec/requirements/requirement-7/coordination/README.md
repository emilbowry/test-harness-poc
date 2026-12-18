# Checkout and delivery coordination

Run `./checkpoint --suite coordination` for the frozen [iOS application](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application). Add `--testing` to count every historical difference as a failure. The suite covers [checkout and delivery](../REQUIREMENT.md) and [row decisions and group review](../../requirement-6/REQUIREMENT.md). It generates 35 cases across five operations and checks a distinct deletion probe for each of 20 clause bindings.

| Operation | Cases | Observable boundary |
| --- | ---: | --- |
| [Checkout](Coordination.fst) | 5 | The production wizard opens a provisional inspection. Interrupt the transaction after admission, retry or replay membership. A new SQLCipher connection and interpreter read inspections, outstanding requests and joined identities. Each offered request must match the original cut, configuration, publication and workflow. |
| [Delivery](Coordination.fst) | 13 | Capture every membership offer while exercising both scheduler startup orders, a preparation fault, duplicate connectivity reports, tab changes, disconnection and repeated reconnection. Reopen the store and read the outstanding request. |
| [Uploads](Uploads.fst) | 7 | Save and Complete two inspections while a plan is outstanding, or lose the first response on one inspection. Record the transmitted bodies and times, then inspect Pending Sync through the work surface. |
| [Row decision](Row.fst) | 3 | Submit one, two or three taps before the first operation returns. Observe editor openings, completed mutation callbacks and the persisted row status. |
| [Batch review](Batch.fst) | 7 | Check saved and pending counts, sign-off availability, listed rows and the confirmation prompt after every user action. Reopening rebuilds the surface over the same store. |

## Virtual time

[Staging](../../../framework/engine/legacy.py) redirects clock reads in a disposable archive. Each trial uses a [task-local clock](../ObservationClock.swift) shared with its JavaScript interpreter. Each scheduler park gets a separate cancellation-aware permit. The driver advances time only for an observed timer or a specified offline interval. An untimed park reports quiescence after the wake continuation has been installed. A nonpositive, nonintegral or unrepresentable delay aborts the observation and cancels the scheduler. No host elapsed-time threshold determines compliance.

Offline intervals are 250 or 6,000 milliseconds. The shorter interval makes an early reset distinguishable from the original one-second retry. The longer one carries outstanding work past both ordinary and failed-preparation delays. Reports ending offline provide no implicit reconnect. The tab trial sends the worker's hide and present actions with the same retry scheduler.

The [upload calculation](Uploads.fst) covers a small, photo-free contribution whose four path nodes are known. One of five units lacks a witness. At the supplied 1% loss rate, one further attempt after the first meets the 0.003 allowance. At every intervening control or repair wake, recompute the interval from the original offer using the remaining part of the 30-second horizon. Once overdue, the planner uses the full horizon. The calculation follows the [documented eligibility model](../../../../../../forge/docs/internal/visaris/mobile-application/sync.md#retry-timing).

| Age at first offer, seconds | Expected first retry, seconds |
| --- | ---: |
| 0, 15, 30 or 31 | 150 |
| 12 | 15 |
| 22 | 7 |

The Swift driver receives the age and loss input. It checks each requested timer against the planner's delay and releases permits until the retry crosses the transport boundary. Exhausting 16 park events leaves the run incomplete. It does not establish permanent loss. Cross-inspection order is immaterial. Per-inspection order and duplicates are retained. The packet observation includes author, timestamp, note, witness, delta, photos, node identities, structured relations, holdings and recovery evidence. It represents content-addressed identifiers by their preimages and retains any mismatching ID or unresolved placement.

## Frozen difference

[Worker startup](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Worker/WorkerFeature.swift#L90) can deliver the online signal before scheduler startup. In `delivery/resume-before-failure`, [resume and start](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/Outbound/OutboundRetryScheduler.swift#L12) leave a wake pending. The [failed preparation](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/Outbound/OutboundRetryScheduler.swift#L66) selects 5 seconds, then the [pending wake](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Platform/Outbound/OutboundRetryScheduler.swift#L72) skips the park. The request appears at 0 and 1,000 milliseconds with no later input. Requirement 7.7.6 requires the first retry at 5,000 milliseconds. Starting inactive and resuming after the first idle park produces the required delay.

Each trial uses synthetic identities and an external project-home scratch directory. The disposable archive uses a [fixed test key provider](KeyStore.swift). These observations cover requested delays and local state transitions. Device background execution, process death, server membership and credential persistence remain outside this boundary.
