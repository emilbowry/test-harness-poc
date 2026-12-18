#if LEGACY
import ComposableArchitecture
import CryptoKit
import Foundation
@testable import VisarisInspectApplication
import VisarisLocalData

private func canonicalHome() throws -> String {
    guard let raw = ProcessInfo.processInfo.environment["PROJECT_LOCAL_HOME"] else { throw TrialError.invalidCheckout }
    return URL(fileURLWithPath: raw).resolvingSymlinksInPath().standardizedFileURL.path
}

// One synthetic publication. Let the shipping wizard build its own inspection,
// configuration pin, provisional opening and membership request.
private let publication = #"""
{
    "publicationId":"published-blue",
    "configuration":{
        "entryId":"class","entryViewDomains":[[]],"constituentIndices":[],
        "views":[{"id":"regime","values":[{"id":"routine"}]}],
        "kinds":["class","unit","Vehicle","component"],
        "entities":[
            {"id":"type-class","category":"type","kind":"class","children":[{"childKind":"unit","members":[{"id":"type-unit"}],"ordered":false}]},
            {"id":"class","category":"term","kind":"class","typeId":"type-class","nominal_id":"class","children":[{"childKind":"unit","members":[{"id":"unit"}],"ordered":false}]},
            {"id":"type-unit","category":"type","kind":"unit","children":[{"childKind":"Vehicle","members":[{"id":"type-vehicle"}],"ordered":false}]},
            {"id":"unit","category":"term","kind":"unit","typeId":"type-unit","nominal_id":"unit","children":[{"childKind":"Vehicle","members":[{"id":"vehicle-a"},{"id":"vehicle-b"}],"ordered":false}]},
            {"id":"type-vehicle","category":"type","kind":"Vehicle","children":[{"childKind":"component","members":[{"id":"door"}],"ordered":false}]},
            {"id":"vehicle-a","category":"term","kind":"Vehicle","typeId":"type-vehicle","nominal_id":"vehicle-a","children":[]},
            {"id":"vehicle-b","category":"term","kind":"Vehicle","typeId":"type-vehicle","nominal_id":"vehicle-b","children":[]},
            {"id":"door","category":"type","kind":"component","children":[]}
        ],
        "semanticNames":[["class","Group Alpha"],["unit","Set A"],["vehicle-a","vehicle-a"],["vehicle-b","vehicle-b"],["door","Door"],["routine","Routine"],["opening","Opening"],["service","Service"],["check","Check"]],
        "workConfigurations":[["blue",{
            "dispatchKind":"Vehicle","roles":["opening","service","check"],
            "capabilities":[["opening",{"commit":true,"propagate":true}],["service",{"commit":true,"propagate":false}],["check",{"commit":true,"propagate":true}]],
            "workerAccountCaps":[["opening",2],["service",2],["check",2]],"photosPerWorkerPerEntity":4
        }]]
    }
}
"""#

private enum TrialError: Error { case invalidCheckout, interrupted, invalidRequest, unavailable }
private struct Volume {
    let folder: URL
    let paths: LocalDataAccountPaths

    init() throws {
        let directory = URL(fileURLWithPath: try canonicalHome())
        folder = directory.appending(path: "trial-\(UUID())")
        paths = LocalDataAccountPaths(applicationSupport: folder, subject: "worker",
                                      tenant: "test-project", configurationOwner: "test-owner")
    }

    func open() throws -> WorkerLocalRuntime {
        WorkerLocalRuntime(interpreter: try LocalDataRuntime(paths: paths))
    }

    func target(_ vehicle: String = "vehicle-a") async throws -> LocalDataWizardTarget {
        let runtime = try LocalDataRuntime(paths: paths)
        _ = try await runtime.receiveConfigurationDelivery(.init(body: publication))
        var selections: [LocalDataWizardSelectionCoordinate] = []
        var option: String?
        for stage in 0...4 {
            let result = try await runtime.wizardProjection(.init(
                roleIndex: 0, isOnline: true, presentsCompletedWorkflows: false,
                usesDispatchCompletionScope: true, selections: selections, selectedOptionId: option,
                backtrackStage: nil, beginsWizard: stage == 0))
            if let target = result.target, target.selectedNavigatorId == vehicle { return target }
            selections = result.selections
            option = result.presentation.options.first { $0.label == vehicle }?.id ?? result.presentation.options.first?.id
        }
        throw TrialError.invalidCheckout
    }
}

struct Checkout: Sendable {
    let interrupted, retry: Bool
    let observations: Int
}

struct Retained: Encodable, Sendable {
    let inspections, requests, joined: [String]
}

private func save(_ target: LocalDataWizardTarget, on volume: Volume, interrupt: Bool) async throws {
    let runtime = try volume.open()
    let identity = LocalForkIdentity(workflowId: target.workflowId)
    guard case .initialization(let body) = target.action else { throw TrialError.invalidCheckout }
    if interrupt {
        do {
            try await runtime.transaction { interpreter in
                _ = try LocalForkTransaction.admit(identity: identity, body: body,
                                                   forkRequest: target.forkRequest, on: interpreter)
                throw TrialError.interrupted
            }
        } catch TrialError.interrupted { return }
        throw TrialError.invalidCheckout
    }
    _ = try await runtime.admit(identity: identity, body: body, forkRequest: target.forkRequest)
}

private func pending(_ request: LocalDataRetainedForkRequest, _ target: LocalDataWizardTarget) throws -> String {
    struct Packet: Decodable, Equatable {
        let cut, configurationId, publicationId: String
    }
    func decode(_ value: String) throws -> Packet {
        try JSONDecoder().decode(Packet.self, from: Data(value.utf8))
    }
    guard try decode(request.request) == decode(target.forkRequest),
          request.workflowId == target.workflowId else { throw TrialError.invalidRequest }
    return request.workflowId
}

func observeCheckout(_ input: Checkout) async throws -> Retained {
    let volume = try Volume()
    defer { try? FileManager.default.removeItem(at: volume.folder) }
    var selections: [LocalDataWizardTarget] = []
    if input.interrupted {
        let prior = try await volume.target("vehicle-b")
        try await save(prior, on: volume, interrupt: false)
        selections.append(prior)
    }
    let target = try await volume.target()
    selections.append(target)
    try await save(target, on: volume, interrupt: input.interrupted)
    if input.retry { try await save(target, on: volume, interrupt: false) }
    if input.observations > 0 {
        let grant = try Finding(vehicle: "vehicle-a", workflow: target.workflowId,
                                node: "00000000-0000-4000-8000-000000000011",
                                opened: "2026-01-01T00:00:01.000Z").frame(target)
        let online = try volume.open()
        for _ in 0..<input.observations { _ = try await online.observe(body: grant) }
    }
    let reopened = try volume.open()
    let inspections = try await reopened.forks().filter { !$0.isTerminal }.map(\.identity.workflowId).sorted()
    let plan = try await reopened.emission(input: .init(roleIndex: 0, maximumRequestBytes: 500_000,
                                                       resetRetryEpoch: true, workflowIds: []))
    let requests = try plan.forks.map { request in
        guard let selected = selections.first(where: { $0.workflowId == request.workflowId }) else {
            throw TrialError.invalidRequest
        }
        return try pending(request, selected)
    }
    let joined = try await reopened.read { runtime in
        try inspections.filter { id in
            try runtime.vehicleJoinStatus(.init(workflowId: id, roleIndex: 0)).status == "joined"
        }
    }
    let ids = Dictionary(uniqueKeysWithValues: selections.map { ($0.workflowId, $0.selectedNavigatorId) })
    func vehicles(_ keys: [String]) -> [String] { keys.map { ids[$0] ?? "unknown" }.sorted() }
    return Retained(inspections: vehicles(inspections), requests: vehicles(requests), joined: vehicles(joined))
}

struct Delivery: Sendable {
    enum Event: Sendable { case online, offline, changeTab }
    let failure, resumeFirst: Bool
    let offlineMS: Int
    let reports: [Event]
}
struct Outcome: Encodable, Sendable {
    let suspendedAttempts, retained: [String]
    let offers: [Int]
}

// Only the driver advances time, and only after the scheduler has parked.
// A cancelled timer's permit cannot wake a subsequent park.
private final class Steps: Sendable {
    let elapsed = LockIsolated(0)
    let port: ObservationClock
    var now: Int { Int(port.milliseconds()) }

    init() {
        let elapsed = self.elapsed
        port = ObservationClock(milliseconds: { Double(1_767_398_460_000 + elapsed.value) })
    }

    func next() async throws -> SteppableGate.Step { try await port.outbound.next() }

    func advance(_ step: SteppableGate.Step) throws {
        guard let interval = step.duration else { throw TrialError.unavailable }
        let parts = interval.components
        let delta = Double(parts.seconds) * 1000 + Double(parts.attoseconds) / 1e15
        // The planner operates on integral milliseconds for these inputs.
        // A zero or malformed delay aborts the observation on the driver,
        // which cancels the scheduler. Never throw inside its timer task.
        guard delta.rounded() > 0, delta < Double(Int.max - now),
              abs(delta - delta.rounded()) < 1e-6 else { throw TrialError.unavailable }
        elapsed.withValue { $0 += Int(delta.rounded()) }
        step.release()
    }
}

private actor Membership {
    let runtime: WorkerLocalRuntime
    let target: LocalDataWizardTarget
    let clock: Steps
    var failPreparation: Bool
    var suspended = true
    var suspendedAttempts = [String]()
    var offers = [Int]()
    var invalid = false

    init(_ runtime: WorkerLocalRuntime, target: LocalDataWizardTarget, failPreparation: Bool, clock: Steps) {
        self.runtime = runtime
        self.target = target
        self.failPreparation = failPreparation
        self.clock = clock
    }
    func offline(_ value: Bool) { suspended = value }

    func prepare(_ reset: Bool, _ workflows: [String]) async throws -> Double {
        if failPreparation {
            failPreparation = false
            throw TrialError.unavailable
        }
        do {
            let plan = try await runtime.emission(input: .init(roleIndex: 0, maximumRequestBytes: 500_000,
                resetRetryEpoch: reset, workflowIds: workflows))
            for request in plan.forks {
                if suspended { suspendedAttempts.append(request.workflowId) }
                _ = try pending(request, target)
                offers.append(clock.elapsed.value)
            }
            return plan.delayMilliseconds
        } catch {
            invalid = true
            throw error
        }
    }

    func result(_ reopened: WorkerLocalRuntime) async throws -> Outcome {
        guard !invalid else { throw TrialError.invalidRequest }
        let plan = try await reopened.emission(input: .init(roleIndex: 0, maximumRequestBytes: 500_000,
                                                           resetRetryEpoch: true, workflowIds: []))
        let retained = try plan.forks.map { request in
            _ = try pending(request, target)
            return target.selectedNavigatorId
        }
        return Outcome(suspendedAttempts: suspendedAttempts, retained: retained, offers: offers)
    }
}

@MainActor
private func changeTabs(_ scheduler: OutboundRetryScheduler, clock: Steps, online: Bool) async throws -> SteppableGate.Step? {
    let scope = LocalDataStorageScope(accountIssuer: "test", accountSubject: UUID().uuidString, tenant: "test-project")
    let session = WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0,
                                localData: .live(scope: scope))
    let reconciled = LockIsolated(false)
    let store = Store(initialState: WorkerFeature.State(session: session)) {
        WorkerFeature()
    } withDependencies: {
        $0.outboundRetry = OutboundRetryClient(
            start: { await scheduler.start(delivery: $0) },
            resetRetryEpoch: { await scheduler.resetRetryEpoch() },
            reconcile: {
                await scheduler.reconcile(workflowIDs: $0)
                reconciled.setValue(true)
            },
            resume: { await scheduler.resume() },
            suspend: { await scheduler.suspend() },
            cancel: { await scheduler.cancel() })
    }
    var next: SteppableGate.Step?
    for action in [WorkerFeature.Action.workHidden, .workPresented] {
        reconciled.setValue(false)
        await store.send(action).finish()
        if online && reconciled.value { next = try await clock.next() }
    }
    return next
}

@MainActor
func observeDelivery(_ input: Delivery) async throws -> Outcome {
    let clock = Steps()
    return try await ObservationClock.$current.withValue(clock.port) {
        try await observeMembership(input, clock: clock)
    }
}

private actor Hop { func step() {} }

private func nextAfterSuspend(_ clock: Steps) async throws -> SteppableGate.Step {
    let first = Hop(), second = Hop()
    return try await withThrowingTaskGroup(of: SteppableGate.Step?.self) { group in
        group.addTask { try await clock.next() }
        group.addTask {
            let deadline = ContinuousClock.now + .milliseconds(500)
            while !Task.isCancelled && ContinuousClock.now < deadline {
                await first.step()
                await second.step()
            }
            return nil
        }
        defer { group.cancelAll() }
        guard let result = try await group.next(), let step = result else {
            throw TrialError.unavailable
        }
        return step
    }
}

@MainActor
private func observeMembership(_ input: Delivery, clock: Steps) async throws -> Outcome {
    let volume = try Volume()
    defer { try? FileManager.default.removeItem(at: volume.folder) }
    let target = try await volume.target()
    try await save(target, on: volume, interrupt: false)
    let work = try Membership(volume.open(), target: target,
                              failPreparation: input.failure, clock: clock)
    let scheduler = OutboundRetryScheduler()
    let filter = ConnectivityEdgeFilter()
    let delivery = OutboundDelivery { try await work.prepare($0, $1) }
    do {
        _ = filter.admit(.online)
        if input.resumeFirst {
            await work.offline(false)
            await scheduler.resume()
            await scheduler.start(delivery: delivery)
        } else {
            await scheduler.start(delivery: delivery)
            guard try await clock.next().duration == nil else { throw TrialError.invalidRequest }
            await work.offline(false)
            await scheduler.resume()
        }
        var parked = try await clock.next()
        var online = true
        var disconnected = false
        for event in input.reports {
            switch event {
            case .changeTab:
                if let next = try await changeTabs(scheduler, clock: clock, online: online) { parked = next }
            case .offline:
                if filter.admit(.offline) {
                    await work.offline(true)
                    await scheduler.suspend()
                    parked = try await nextAfterSuspend(clock)
                    online = false
                    disconnected = true
                    // Observe whether a timer is still running during this
                    // offline interval, rather than blocking the planner.
                    if parked.duration != nil {
                        try clock.advance(parked)
                        parked = try await nextAfterSuspend(clock)
                    }
                    clock.elapsed.withValue { $0 += input.offlineMS }
                }
            case .online:
                if filter.admit(.online) {
                    await work.offline(false)
                    await scheduler.resume()
                    parked = try await clock.next()
                    online = true
                }
            }
        }
        if online && !disconnected {
            try clock.advance(parked)
            _ = try await clock.next()
        }
        await scheduler.cancel()
        return try await work.result(volume.open())
    } catch {
        await scheduler.cancel()
        throw error
    }
}

struct Changes: Sendable { let vehicles: [String]; let failFirst: Bool; let age: Int }
struct Evidence: Encodable, Sendable {
    let invalidIDs: [String]
    let author, date: String
    let note, witness, photos: [String]
    let delta: Int
}
struct Placement: Encodable, Sendable {
    let node: String
    let references: [Int]
    let unresolved: [String]
}
struct Relation: Codable, Sendable { let parent, child: String }
struct WorkPacket: Encodable, Sendable {
    let datums: [Evidence]
    let holdings: [Placement]
    let nodes: [String]
    let edges: [Relation]
    let openings: [Evidence]
    let origins: [Placement]
    let recovery: Bool
}
struct Uploads: Encodable, Sendable {
    let vehicles: [String]
    let packets: [WorkPacket]
    let times: [Int]
    let pending: [Bool]
}

// Bind the transmitted identity to the original note, actor and date using
// the protocol's byte framing. Neither the planner nor the retry supplies it.
private func datumID(note: String?, date: String, author: String) -> String {
    func frame(_ s: String) -> String { "\(s.utf16.count):\(s)" }
    let text = "[[\(note.map(frame) ?? "")][]\(frame(date))\(frame(author))]"
    return SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
}

private struct Finding: Sendable {
    let vehicle, workflow, node, opened: String
    let author = "worker"
    var request: LocalDataWorkSurfaceInput {
        .init(workflowId: workflow, roleIndex: 0, selectedNavigatorId: vehicle,
              selectedFilterIds: .init(component: [], defect: [], severity: [], grid: [], status: []),
              grid: .init(columns: 4, rows: 4))
    }
    var note: String { "Loose door \(vehicle)" }
    var opening: String { datumID(note: nil, date: opened, author: "workflow") }

    func frame(_ target: LocalDataWizardTarget) throws -> String {
        typealias Object = [String: Any]
        guard case .initialization(let body) = target.action,
              let packet = try JSONSerialization.jsonObject(with: Data(body.utf8)) as? Object,
              let pin = packet["configuration"] as? Object,
              let configuration = pin["configuration_id"] as? String,
              let prefix = packet["workflow"] as? Object,
              var nodes = prefix["nodes"] as? [Object],
              var edges = prefix["entity_tree"] as? [Object] else { throw TrialError.invalidCheckout }
        nodes.append(["node": node, "nominal_id": "door",
                      "meta_data": ["views": ["routine"], "severity": "high", "location": [0.625, 0.375, 0]]])
        edges.append(["parent": vehicle, "child": node])
        let root: Object = ["note": NSNull(), "photos": [], "createdAt": opened, "createdBy": "workflow",
                            "id": opening, "delta": 0, "witness": "workflow@example.invalid"]
        let observed: Object = ["cut": vehicle, "configuration_id": configuration, "members": [author],
                                "nodes": nodes, "relations": edges, "datums": [root],
                                "holdings": [["node": "class", "datum": opening]]]
        let response: Object = ["configurations": [pin], "workflows": [observed], "partial": []]
        return String(decoding: try JSONSerialization.data(withJSONObject: response), as: UTF8.self)
    }

    func submitted(_ body: String) throws -> WorkPacket {
        struct Item: Decodable {
            let id, createdAt, createdBy: String
            let note, witness: String?
            let photos: [String]
            let delta: Int
        }
        struct Node: Decodable { let node: String }
        struct Holding: Decodable { let node, datum: String }
        struct Opening: Decodable { let datums: [Item]; let holdings: [Holding] }
        struct Packet: Decodable {
            let nodes: [Node]
            let relations: [Relation]
            let datums: [Item]
            let holdings: [Holding]
            let recovery: Opening?
        }
        let packet = try JSONDecoder().decode(Packet.self, from: Data(body.utf8))
        // Canonicalise content-addressed IDs by their preimages. Retain
        // invalid identities and dangling references instead of erasing them.
        func evidence(_ item: Item) -> Evidence {
            let validID = datumID(note: item.note, date: item.createdAt, author: item.createdBy)
            return Evidence(invalidIDs: item.id == validID ? [] : [item.id],
                author: item.createdBy, date: item.createdAt, note: item.note.map { [$0] } ?? [],
                witness: item.witness.map { [$0] } ?? [], photos: item.photos, delta: item.delta)
        }
        func placements(_ holdings: [Holding], _ datums: [Item]) -> [Placement] {
            holdings.map { h in
                let indexes = datums.indices.filter { datums[$0].id == h.datum }
                return Placement(node: h.node, references: indexes, unresolved: indexes.isEmpty ? [h.datum] : [])
            }
        }
        let recovery = packet.recovery?.datums ?? []
        return WorkPacket(datums: packet.datums.map(evidence),
            holdings: placements(packet.holdings, packet.datums),
            nodes: packet.nodes.map(\.node).sorted(),
            edges: packet.relations.sorted { ($0.parent, $0.child) < ($1.parent, $1.child) },
            openings: recovery.map(evidence),
            origins: placements(packet.recovery?.holdings ?? [], recovery),
            recovery: packet.recovery != nil)
    }
}

// Hold an empty delivery opportunity open while the worker saves changes.
// Record the actual requests that cross the transport boundary, including
// the first attempt whose response is deliberately lost.
private actor Transport {
    var sent: [(String, String, Int)] = []
    let clock: Steps
    init(_ clock: Steps) { self.clock = clock }
    private let ready = AsyncStream<Void>.makeStream()
    private let resume = AsyncStream<Void>.makeStream()
    private var plannedDelay: Double?
    private var paused = true
    var unexpected = false

    func upload(_ id: String, body: String, dropping: Bool) throws {
        sent.append((id, body, clock.elapsed.value))
        if dropping && sent.count == 1 { throw TrialError.unavailable }
    }

    func unexpectedUpload() { unexpected = true }

    func afterPlan(delay: Double) async {
        plannedDelay = delay
        if paused {
            ready.continuation.yield()
            for await _ in resume.stream { break }
        }
    }

    func check(_ step: SteppableGate.Step) throws -> Int {
        guard let plannedDelay, plannedDelay.isFinite, plannedDelay > 0,
              step.duration == .seconds(plannedDelay / 1000) else { throw TrialError.invalidRequest }
        return sent.count
    }

    func failedPlan() {
        plannedDelay = nil
        ready.continuation.finish()
    }
    func release() {
        paused = false
        resume.continuation.finish()
    }
    func awaitOpportunity() async {
        for await _ in ready.stream { break }
    }
    func uploads(_ findings: [Finding], pending: [Bool]) throws -> Uploads {
        guard !unexpected else { throw TrialError.invalidRequest }
        let offered = try sent.map { id, body, tick in
            guard let finding = findings.first(where: { $0.workflow == id }) else { throw TrialError.invalidRequest }
            return (finding.vehicle, try finding.submitted(body), tick)
        }.sorted { ($0.0, $0.2) < ($1.0, $1.2) }
        return Uploads(vehicles: offered.map(\.0), packets: offered.map(\.1), times: offered.map(\.2), pending: pending)
    }
}

private func withFindings<T: Sendable>(_ vehicles: [String],
    run: @Sendable (WorkerSession, [Finding]) async throws -> T) async throws -> T {
    let support = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                              appropriateFor: nil, create: true)
    let home = try canonicalHome()
    guard support.resolvingSymlinksInPath().standardizedFileURL.path.hasPrefix(home + "/") else {
        throw TrialError.invalidCheckout
    }
    let scope = LocalDataStorageScope(accountIssuer: "test", accountSubject: "worker", tenant: UUID().uuidString)
    let paths = LocalDataAccountPaths(applicationSupport: support, subject: scope.accountSubject, tenant: scope.tenant,
                                      configurationOwner: try scope.configurationOwner)
    let data = WorkerLocalDataClient.live(scope: scope)
    let session = WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0, localData: data)
    let volume = try Volume()
    defer {
        try? FileManager.default.removeItem(at: volume.folder)
        try? FileManager.default.removeItem(at: paths.database.deletingLastPathComponent())
        try? FileManager.default.removeItem(at: paths.tenantDirectory)
    }
    var findings: [Finding] = []
    for vehicle in vehicles {
        let digit = vehicle == "vehicle-a" ? 1 : 2
        let target = try await volume.target(vehicle)
        let finding = Finding(vehicle: vehicle, workflow: target.workflowId,
                              node: "00000000-0000-4000-8000-00000000001\(digit)",
                              opened: "2026-01-01T00:00:0\(digit).000Z")
        _ = try await data.observeWorkflows(finding.frame(target))
        findings.append(finding)
    }
    return try await run(session, findings)
}

func observeUploads(_ input: Changes) async throws -> Uploads {
    let clock = Steps()
    return try await ObservationClock.$current.withValue(clock.port) {
        try await withFindings(input.vehicles) { session, findings in
            try await transmit(input, session: session, findings: findings, clock: clock)
        }
    }
}

private func transmit(_ input: Changes, session: WorkerSession, findings: [Finding], clock: Steps) async throws -> Uploads {
    let data = session.localData
    let transport = Transport(clock)
    let remote = WorkerRemoteClient(
        observeWorkflows: { _ in throw TrialError.unavailable }, renewObservation: { _, _ in },
        requestContributionHistory: { _ in }, forkWorkflow: { _, _ in }, publishWorkflowPrefix: { _, _ in },
        deliverWorkSync: { _, id, body in try await transport.upload(id, body: body, dropping: input.failFirst) },
        deliverSignOff: { _, _ in await transport.unexpectedUpload() },
        deliverPhoto: { _, _ in await transport.unexpectedUpload() }, requestInformation: { _, _ in })
    let scheduler = OutboundRetryScheduler()
    let delivery = WorkerOutboundDelivery.delivery(session: session, remote: remote)
    await scheduler.start(delivery: OutboundDelivery { reset, ids in
        do {
            let delay = try await delivery.next(reset, ids)
            await transport.afterPlan(delay: delay)
            return delay
        } catch {
            await transport.failedPlan()
            throw error
        }
    })
    do {
        guard try await clock.next().duration == nil else { throw TrialError.invalidRequest }
        await scheduler.resume()
        await transport.awaitOpportunity()
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let date = formatter.string(from: Date(timeIntervalSince1970: Double(clock.now)/1000 - Double(input.age)))
        for finding in findings {
            try await data.save(.init(workflowId: finding.workflow, roleIndex: 0, node: finding.node,
                                      content: .init(note: finding.note, photos: [], createdAt: date)))
            await scheduler.reconcile(workflowIDs: [finding.workflow])
            try await data.performAction(.init(workflowId: finding.workflow, roleIndex: 0, node: finding.node,
                                               control: .complete, createdAt: date))
            await scheduler.reconcile(workflowIDs: [finding.workflow])
        }
        await transport.release()
        // Consume actual scheduling requests. No deadline or answer is
        // supplied by the generator. Exhausting this step budget is an
        // inconclusive run, never evidence of a lost upload.
        var observed = false
        for _ in 0..<16 {
            let step = try await clock.next()
            let count = try await transport.check(step)
            if !input.failFirst || count > 1 {
                observed = true
                break
            }
            try clock.advance(step)
        }
        guard observed else { throw TrialError.unavailable }
        await scheduler.cancel()
        var pending: [Bool] = []
        for item in findings {
            let result = try await data.workSurface(item.request)
            pending.append(result.projection.workItems.contains { $0.id == item.node && $0.status.label.text == "Pending Sync" })
        }
        return try await transport.uploads(findings, pending: pending)
    } catch {
        await transport.release()
        await scheduler.cancel()
        throw error
    }
}

struct Taps: Sendable { let vehicle: String; let taps: Int; let switchVehicle: Bool }
struct RowResult: Sendable, Encodable {
    let editors, writes: Int
    let statuses, otherStatuses: [String]
    let activeVehicle: String
    let switchedDuring, lateIssue: Bool
}

func rowDecision(_ input: Taps) async throws -> RowResult {
    let otherVehicle = input.vehicle == "vehicle-a" ? "vehicle-b" : "vehicle-a"
    return try await withFindings([input.vehicle, otherVehicle]) { session, findings in
        guard findings.count == 2 else { throw TrialError.invalidCheckout }
        let item = findings[0], sibling = findings[1]
        let data = session.localData
        for finding in findings {
            try await data.save(.init(workflowId: finding.workflow, roleIndex: 0, node: finding.node,
                content: .init(note: finding.note, photos: [], createdAt: "2026-01-02T00:00:00.000Z")))
        }
        let request = item.request
        let result = try await data.workSurface(request)
        guard result.affordances[item.node]?.controls.contains(.complete) == true else {
            throw TrialError.invalidRequest
        }
        let view = WorkSurfaceFeature.Projected(projection: result.projection, filters: request.selectedFilterIds,
                                                 affordances: result.affordances, signOff: result.signOff)
        let observed = await taps(session, item, sibling, view, input.taps, input.switchVehicle)
        let updated = try await data.workSurface(request)
        let other = try await data.workSurface(sibling.request)
        return RowResult(editors: observed.editors, writes: observed.writes,
                         statuses: updated.projection.workItems.map { $0.status.label.text },
                         otherStatuses: other.projection.workItems.map { $0.status.label.text },
                         activeVehicle: observed.activeVehicle,
                         switchedDuring: observed.switchedDuring,
                         lateIssue: observed.lateIssue)
    }
}

private struct TapObservation: Sendable {
    let editors, writes: Int
    let activeVehicle: String
    let switchedDuring, lateIssue: Bool
}

@MainActor
private func taps(_ session: WorkerSession, _ item: Finding, _ sibling: Finding,
                  _ view: WorkSurfaceFeature.Projected, _ count: Int,
                  _ switchVehicle: Bool) async -> TapObservation {
    let replies = LockIsolated(0)
    let counting = LockIsolated(true)
    let initial = WorkSurfaceFeature.State(session: session, presentationToken: 1,
        record: .init(identity: .init(workflowId: item.workflow)), selectedNavigatorID: item.vehicle,
        projected: view, isOnline: false)
    let store = StoreOf<WorkSurfaceFeature>(initialState: initial) {
        WorkSurfaceFeature()
        Reduce { _, action in
            if case .rowMutationFinished = action, counting.value { replies.withValue { $0 += 1 } }
            return .none
        }
    } withDependencies: {
        $0.date = .constant(Date(timeIntervalSince1970: 1_767_398_400))
    }
    var opened = 0
    var switchedDuring = false
    var duringSwitch: StoreTask?
    let calls = (0..<count).map { index in
        let task = store.send(.rowAction(item.node, .complete))
        if store.editor != nil { opened += 1 }
        if switchVehicle && index == 0 {
            duringSwitch = store.send(.navigatorSelected(sibling.vehicle))
            if store.switchingVehicleID != nil || store.ready?.selectedNavigatorID != item.vehicle {
                switchedDuring = true
            }
        }
        return task
    }
    for task in calls { await task.finish() }
    await duringSwitch?.finish()
    counting.setValue(false)
    if switchVehicle {
        await store.send(.navigatorSelected(sibling.vehicle)).finish()
        if store.editor != nil { opened += 1 }
        await store.send(.rowMutationFinished(item.workflow, "late")).finish()
    }
    return TapObservation(editors: opened, writes: replies.value,
                          activeVehicle: store.ready?.selectedNavigatorID ?? "",
                          switchedDuring: switchedDuring, lateIssue: store.issue != nil)
}

enum ReviewAction: Sendable { case open, request, cancel, close, reopen, confirm }
struct ReviewSteps: Sendable { let actions: [ReviewAction] }
struct ReviewFrame: Encodable, Sendable {
    let available: Bool
    let saved, pending, rows: Int
    let question: Bool
}

func batchReview(_ input: ReviewSteps) async throws -> [ReviewFrame] {
    try await withFindings(["vehicle-a"]) { session, findings in
        guard let item = findings.first else { throw TrialError.invalidCheckout }
        try await session.localData.save(.init(workflowId: item.workflow, roleIndex: 0, node: item.node,
            content: .init(note: item.note, photos: [], createdAt: "2026-01-02T00:00:00.000Z")))
        return try await review(input.actions, session, item)
    }
}

@MainActor
private func review(_ steps: [ReviewAction], _ session: WorkerSession, _ item: Finding) async throws -> [ReviewFrame] {
    let request = item.request
    func open() async throws -> StoreOf<WorkSurfaceFeature> {
        let result = try await session.localData.workSurface(request)
        let view = WorkSurfaceFeature.Projected(projection: result.projection, filters: request.selectedFilterIds,
                                                 affordances: result.affordances, signOff: result.signOff)
        return Store(initialState: WorkSurfaceFeature.State(session: session, presentationToken: 1,
            record: .init(identity: .init(workflowId: item.workflow)), selectedNavigatorID: item.vehicle,
            projected: view, isOnline: false)) { WorkSurfaceFeature() }
    }
    var store = try await open()
    var frames: [ReviewFrame] = []
    for step in steps {
        switch step {
        case .open: await store.send(.signOffTapped).finish()
        case .request: await store.send(.completeAllTapped).finish()
        case .cancel: await store.send(.completeAllCancelled).finish()
        case .close: await store.send(.signOffSheetDismissed).finish()
        case .confirm: await store.send(.completeAllConfirmed).finish()
        case .reopen: store = try await open()
        }
        let sheet = SignOffPresentationMapping.presentation(for: store.state).blockerSheet
        let asked: Bool
        if case .confirming? = sheet?.completeAll { asked = true } else { asked = false }
        let work = try await session.localData.workSurface(request)
        let statuses = work.projection.workItems.map { $0.status.label.text }
        frames.append(.init(available: work.signOff.visible && !work.signOff.readOnly,
            saved: statuses.filter { $0 == "Saved" }.count,
            pending: statuses.filter { $0 == "Pending Sync" }.count,
            rows: sheet?.groups.flatMap(\.rows).count ?? 0, question: asked))
    }
    return frames
}
#endif
