# Retaining an incoming contribution during local removal

Of the 67 histories, 36 combine the six orders of three deliveries with two evidence ages and three choices about an unrelated completed visit. They exercise [local removal and staged delivery](../REQUIREMENT.md).

The first vehicle (`vehicle-a`) has a closed visit with a witnessed photograph. Keep its history, remove that history after reopening the vehicle and saving a new draft, or remove the terminal copy while a join request is outstanding. The second vehicle (`vehicle-b`) has its own earlier and current visits. Its unrelated finding carries a pending submission with different bytes.

- **P** supplies paths to two findings on vehicle-b.
- **D** supplies one contribution by a peer. The historical variant was witnessed at 07:06 UTC with no delta. The current variant was witnessed at 08:06 UTC with delta +1. Both refer to the photograph held by vehicle-a.
- **H** places D at both findings.

After each of the first two deliveries, inspect due requests for these three identities and check the unrelated finding. Apply the selected removal, exit the process, reopen the same volume and deliver only the third part. When D comes last, it includes the photograph because no prior contribution on vehicle-b referred to those bytes. In all other orders the photograph must survive without retransmission. Read both visits in the editors, inspect due work and replay the final delivery once. A replay of earlier parts could repair a lost contribution and hide the error.

The [law](Retention.fst) requires one read-only copy at each intended placement on the correct visit, with the supplied identity, note, timestamp, author, witness, delta and photo digest. It also checks the state of vehicle-a, the pending submission on vehicle-b and the requests still outstanding after all three parts.

## Evidence boundary

The [adapter](Bindings.mjs) opens a fresh local volume using the [offline ports](../relational/Ports.mjs). It acquires workflows, sends matching closures and observations, saves and submits through the local API, and reads history, editor presentations and outbound plans. No storage rows are injected or inspected. The host supplies persistent photo storage. This suite checks photo readability through local removal and process restart. Native photo collection and encryption require separate checks.

The client [observation contract](../../../../../development/core/testing/libraries/contracts/src/api-contract.ts) accepts separate contributions, holdings and paths, including a witnessed contribution without a delta. This establishes reachability at the client boundary. The [observation service](../../../../../development/core/testing/libraries/services-shared/workflow-observation/src/index.ts) records a terminal settlement as a closure. The suite does not establish that the deployed service ordinarily streams a separate historical contribution after closure.

## Closure identity

The [closure operation](Closure.fst) adds 14 histories. One finding has a witnessed contribution. A separate finding has a saved or pending contribution. The test supplies a closing time before or after the opening and a matching or different configuration identity. On matching closure it checks the read-only archive independently of the current visit. Reopening at the same location and replaying the earlier closure must leave the new visit active, without bringing forward the old finding.

## Staged facts and credit

The twelve [staging histories](Staging.fst) supply separate node, relation, placement and contribution frames to a single acquisition. They compare the connected projection, every missing node, every missing contribution and every missing placement request. Duplicate endpoints, disconnected branches, reversed input and replay exercise the same observation boundary. The five [credit histories](Credit.fst) check zero, cancellation, replacement credit and later numeric observations against an already closed contribution. The observer reads live deltas, closed identities and outstanding gaps after the real observations.

Four frozen [removal](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/relational/repository.ts#L77-L85) cases lose a staged historical contribution from the second vehicle. Both expected placements disappear and the requested contribution becomes outstanding again. Four frozen [closure](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/relational/observation.ts#L155-L183) cases carry an earlier private or pending finding into the reopened visit. The closure cases include replay of the earlier notice.
