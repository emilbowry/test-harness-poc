import Foundation
import ComposableArchitecture
import Synchronization
import VisarisContracts
@testable import VisarisLocalData
@testable import VisarisInspectApplication

enum NavigationAdapter {
    @MainActor static func observe(_ name: String, _ input: Data) async throws -> Data {
        let directory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        let decoder = JSONDecoder()
        let encoder = JSONEncoder()
        switch name {
        case "Handoff alert destination":
            let fields = try decoder.decode(NotificationFields.self, from: input)
            let result = payload(fields.project, fields.workflow, fields.stage)
            return try encoder.encode(Decoded(accepted: result.map {
                Destination(project: $0.projectId, stage: $0.targetRole, workflow: $0.workflowId)
            }))
        case "Handoff requiring consent", "Concurrent handoff navigation":
            return try await route(decoder.decode(Routing.self, from: input), directory)
        case "Offline unit selection", "Vehicle selection by scan",
             "Scan during outstanding change", "Reopened capture":
            let fleet = try decoder.decode(Fleet.self, from: input)
            let session = try await offlineSession(fleet, directory)
            if let choice = fleet.choose {
                return try encoder.encode(await selectUnit(fleet, choice, session))
            }
            return try await scanSurface(fleet, session)
        default:
            throw NativeFailure("Unknown navigation observation \(name)")
        }
    }

    private struct Role: Codable, Sendable {
        let project: String
        let stage: Int
    }

    private struct Destination: Codable, Sendable {
        let project: String
        let stage: Int
        let workflow: String
    }

    private struct NotificationFields: Decodable {
        let project: String?
        let stage: Int?
        let workflow: String?
    }

    private struct Decoded: Encodable { let accepted: Destination? }

    private static func payload(_ project: String?, _ workflow: String?, _ stage: Int?) -> HandoffNotification? {
        var fields = [String: Any]()
        fields["projectId"] = project
        fields["workflowId"] = workflow
        fields["targetRole"] = stage
        return HandoffNotification(userInfo: ["aps": ["alert": "Inspection handoff"], "handoff": fields])
    }

    private static func alert(_ destination: Destination) throws -> HandoffNotification {
        guard let message = payload(destination.project, destination.workflow, destination.stage)
        else { throw NativeFailure("The handoff alert was rejected") }
        return message
    }

    private struct Routing: Decodable, Sendable {
        let subject: String
        let initial: Role
        let grants: [Role]
        let entries: [Destination]
        let alert: Destination?
        let accept: Bool?
        let first: Destination?
        let second: Destination?
    }

    private struct Selection: Encodable {
        let active: Role?
        let workflow: String?
    }

    private struct Consent: Encodable {
        let offered: Role?
        let before: Selection
        let after: Selection
    }

    private struct Race: Encodable {
        let pending: Bool
        let beforeReturn: Selection
        let afterReturn: Selection
    }

    private static func runtime(_ scope: LocalDataStorageScope, _ directory: URL) throws -> LocalDataRuntime {
        try LocalDataRuntime(paths: .init(applicationSupport: directory, issuer: scope.accountIssuer,
            subject: scope.accountSubject, tenant: scope.tenant, roleIndex: scope.roleIndex),
            key: Data(repeating: 71, count: 32))
    }

    private static func authorize(_ input: Routing) throws -> AuthorizedWorkspace {
        let memberships: [[String: Any]] = Dictionary(grouping: input.grants, by: \.project).map { tenant, grants in
            ["tenant": tenant, "subject": input.subject, "roles": grants.map { "worker:" + String($0.stage) }]
        }
        let profile: [String: Any] = [
            "issuer": "inspections", "subject": input.subject, "email": input.subject + "@example.test",
            "displayName": input.subject + "@example.test", "authority": ["kind": "tenant", "memberships": memberships],
        ]
        let data = try JSONSerialization.data(withJSONObject: profile)
        let account = try JSONDecoder().decode(TenantAccount.self, from: data)
        return AuthorizedWorkspace(account: account, version: UUID())
    }

    // A cancelled transport may still deliver its old response. Hold only the first
    // online history read. All other reads see the same independent catalogue.
    private final class DelayedRead: Sendable {
        private let started = Mutex(false)
        private let release = AsyncStream<Void>.makeStream()
        var isPending: Bool { started.withLock { $0 } }

        func holdOnce() async {
            let first = started.withLock { started in
                if started { return false }
                started = true
                return true
            }
            if first {
                let events = release.stream
                await Task.detached {
                    for await _ in events { break }
                }.value
            }
        }

        func finish() { release.continuation.finish() }
    }

    private static func mount(_ scope: LocalDataStorageScope, directory: URL, entries: [Destination],
                              delay: DelayedRead?) throws -> WorkerFeature.State {
        let data = try runtime(scope, directory)
        var local = WorkerLocalDataClient.live(scope: scope, runtime: WorkerLocalRuntime(interpreter: data))
        let available = entries.filter { $0.project == scope.tenant && $0.stage == scope.roleIndex }.map { entry in
            LocalDataWorkHistoryEntry(
                workflowId: entry.workflow, isLocal: true, section: .availableOffline, title: entry.workflow,
                truePhase: .init(text: String(entry.stage), requiresRemediation: false), detailLabels: [],
                metadata: .init(witness: nil, createdAt: nil), selectedNavigatorId: "asset-" + entry.workflow,
                wizardSelections: [], requiresFork: false, forkRequest: "",
                shell: .init(capturedViewLabels: [], selectedHierarchyPath: [])
            )
        }
        local.history = { query in
            if query.isOnline { await delay?.holdOnce() }
            return LocalDataWorkHistory(availableOffline: available, availableOnline: [], completed: [])
        }
        return WorkerFeature.State(session: WorkerSession(localData: local))
    }

    @MainActor private static func workspace(_ store: StoreOf<AppFeature>) -> WorkspaceFeature.State? {
        guard case let .workspace(state) = store.session else { return nil }
        return state
    }

    @MainActor private static func selected(_ store: StoreOf<AppFeature>) -> Selection {
        let worker = workspace(store)?.worker
        let surface = worker?.surface
        return Selection(active: worker.map { Role(project: $0.session.projectID, stage: $0.session.roleIndex) },
                         workflow: surface?.loading?.target.workflowId ?? surface?.ready?.record.identity.workflowId)
    }

    @MainActor private static func waitUntil(_ condition: () -> Bool) async throws {
        let timeout = ContinuousClock.now + .seconds(4)
        while !condition() && ContinuousClock.now < timeout { try await Task.sleep(for: .milliseconds(5)) }
    }

    @MainActor private static func route(_ input: Routing, _ directory: URL) async throws -> Data {
        let authorization = try authorize(input)
        let delay = input.first == nil ? nil : DelayedRead()
        defer { delay?.finish() }
        var state = WorkspaceFeature.State(authorization: authorization)
        guard let initial = state.selectionOptions.first(where: {
            $0.scope.tenant == input.initial.project && $0.scope.roleIndex == input.initial.stage
        }) else { throw NativeFailure("The current Worker role was not offered") }
        state.selectedID = initial.id
        state.worker = try mount(initial.scope, directory: directory, entries: input.entries, delay: delay)
        let store = Store(initialState: AppFeature.State(launch: .resolved, session: .workspace(state))) {
            AppFeature()
        } withDependencies: {
            $0.connectivity = ConnectivityClient { AsyncStream { $0.finish() } }
            $0.workerRemote = .live(remote: { _ in throw URLError(.notConnectedToInternet) })
            $0.sessionRuntime.configure = { _ in }
            $0.sessionRuntime.sessionEndReason = { _, _ in nil }
            $0.sessionRuntime.refreshWorkspace = { _, _ in .available(authorization) }
            $0.workspaceRoles = WorkspaceRoleClient(label: { $0 }, prepare: { scope, _, _ in
                try mount(scope, directory: directory, entries: input.entries, delay: delay)
            })
        }
        defer { store.send(.session(.workspace(.end(.authorityLost("Session closed"))))) }
        if let target = input.alert, let accept = input.accept {
            await store.send(.handoffTapped(try alert(target))).finish()
            let prompt = workspace(store)?.handoffConfirmation?.id
            let before = selected(store)
            if prompt != nil {
                if accept {
                    store.send(.session(.workspace(.handoffSwitchConfirmed)))
                    try await waitUntil {
                        selected(store).workflow != nil || workspace(store)?.handoffIssue != nil ||
                            workspace(store)?.selectionError != nil
                    }
                } else {
                    await store.send(.session(.workspace(.handoffSwitchCancelled))).finish()
                }
            }
            return try JSONEncoder().encode(Consent(
                offered: prompt.map { Role(project: $0.tenant, stage: $0.roleIndex) },
                before: before, after: selected(store)))
        }
        guard let first = input.first, let second = input.second, let delay
        else { throw NativeFailure("An overlapping handoff needs two destinations") }
        let inFlight = store.send(.handoffTapped(try alert(first)))
        try await waitUntil { delay.isPending }
        let pending = delay.isPending
        store.send(.handoffTapped(try alert(second)))
        try await waitUntil { selected(store).workflow != nil || workspace(store)?.handoffIssue != nil }
        let before = selected(store)
        delay.finish()
        await inFlight.finish()
        return try JSONEncoder().encode(Race(pending: pending, beforeReturn: before, afterReturn: selected(store)))
    }

    private struct Marking: Decodable, Sendable {
        let id: String
        let marking: String
    }

    private struct Option: Codable, Sendable {
        let view: String
        let vehicle: String
    }

    private struct Inspection: Decodable, Sendable {
        let view: String
        let vehicle: String
        let workflow: String
    }

    private struct Fleet: Decodable, Sendable {
        let project: String
        let subject: String
        let unit: Marking
        let vehicles: [Marking]
        let entries: [Inspection]
        let side: String
        let observed: String
        let choose: Option?
        let current: Inspection?
        let previous: String?
        let operation: String?
    }

    private static func wire(_ object: [String: Any]) throws -> String {
        String(decoding: try JSONSerialization.data(withJSONObject: object), as: UTF8.self)
    }

    // These are configuration and acquisition documents at the production import
    // boundary. Both the unit menu and the vehicle candidates come from local data.
    private static func offlineSession(_ fleet: Fleet, _ directory: URL) async throws -> WorkerSession {
        let scope = LocalDataStorageScope(accountIssuer: "inspections", accountSubject: fleet.subject,
                                          tenant: fleet.project, roleIndex: 0)
        let data = try runtime(scope, directory)
        let kinds = ["Fleet", "Unit", "Car", "Side", "Area"]
        let areas = Set(fleet.entries.map(\.view)).sorted()
        let graphTypes: [[String: Any]] = kinds.map {
            ["id": "type-" + $0, "kind": $0, "category": "type", "children": []]
        }
        func children(_ kind: String, _ children: [String]) -> [[String: Any]] {
            [["childKind": kind, "ordered": true, "members": children.map { ["id": $0] }]]
        }
        func entity(_ name: String, _ kind: String, _ marking: String, _ groups: [[String: Any]] = []) -> [String: Any] {
            ["id": name, "kind": kind, "nominal_id": marking, "typeId": "type-" + kind,
             "category": "term", "children": groups]
        }
        var terms = [
            entity(fleet.project, "Fleet", fleet.project, children("Unit", [fleet.unit.id])),
            entity(fleet.unit.id, "Unit", fleet.unit.marking, children("Car", fleet.vehicles.map(\.id))),
            entity(fleet.side, "Side", fleet.side),
        ]
        terms += fleet.vehicles.map { entity($0.id, "Car", $0.marking) }
        terms += areas.map { entity($0, "Area", $0) }
        let views: [[String: Any]] = [
            ["id": "Side", "values": [["id": fleet.side]]],
            ["id": "Area", "values": areas.map { ["id": $0] }],
        ]
        let names = fleet.vehicles.map { [$0.marking, $0.id] } +
            [[fleet.unit.marking, fleet.unit.id], [fleet.side, fleet.side]] + areas.map { [$0, $0] }
        let graph: [String: Any] = [
            "kinds": kinds, "entities": graphTypes + terms, "views": views,
            "semanticNames": names, "constituentIndices": [], "entryViewDomains": [[]],
        ]
        let rules: [String: Any] = [
            "roles": ["inspect"], "capabilities": [["inspect", ["commit": true, "propagate": true]]],
            "dispatchKind": "Car", "workerAccountCaps": [], "photosPerWorkerPerEntity": 0,
        ]
        var scoped = graph
        scoped["entryId"] = fleet.project
        scoped["workConfigurations"] = []
        let publication = try wire(["configuration": scoped, "projectPolicy": rules, "publicationId": "shift"])
        _ = try await data.receiveConfigurationDelivery(.init(body: publication))
        let id = String(repeating: "4", count: 64)
        var pinned = graph.merging(rules) { _, value in value }
        pinned["configuration_id"] = id
        for entry in fleet.entries {
            guard let car = fleet.vehicles.first(where: { $0.id == entry.vehicle })
            else { throw NativeFailure("No vehicle for the offline inspection") }
            let path = [(fleet.project, fleet.project), (fleet.unit.id, fleet.unit.marking), (car.id, car.marking)]
            let metadata: [String: Any] = ["views": [fleet.side, entry.view], "location": "n/a", "severity": "low"]
            let nodes: [[String: Any]] = path.map { ["node": $0.0, "nominal_id": $0.1, "meta_data": metadata] }
            let opening = "start-" + entry.workflow
            let datum: [String: Any] = [
                "id": opening, "createdAt": "2026-09-18T08:12:00Z", "createdBy": fleet.subject,
                "note": NSNull(), "photos": [], "witness": fleet.subject, "delta": 0,
            ]
            let workflow: [String: Any] = [
                "nodes": nodes, "configuration_id": id, "workflow_id": entry.workflow,
                "entity_tree": [["parent": fleet.project, "child": fleet.unit.id],
                                ["parent": fleet.unit.id, "child": entry.vehicle]],
                "datums": [datum], "members": [fleet.subject],
                "holdings": [["node": fleet.project, "datum": opening]],
            ]
            let acquisition = try wire(["configuration": pinned, "workflow": workflow])
            _ = try await data.admitWorkflow(.init(workflowId: entry.workflow, body: acquisition))
        }
        let client = WorkerLocalDataClient.live(scope: scope, runtime: WorkerLocalRuntime(interpreter: data))
        return WorkerSession(localData: client)
    }

    private struct UnitResult: Encodable {
        let options: [Option]
        let opened: String?
    }

    private static func frame(_ sequence: Int, _ marking: String) -> ScannerEvent {
        .recognised(sequence: sequence, [.init(text: marking, confidence: 1)])
    }

    @MainActor private static func selectUnit(_ fleet: Fleet, _ choice: Option, _ session: WorkerSession) async throws -> UnitResult {
        let capture = AsyncStream<ScannerEvent>.makeStream()
        defer { capture.continuation.finish() }
        let store = Store(initialState: WorkerFeature.State(session: session)) {
            WorkerFeature()
        } withDependencies: {
            $0.textScanner.events = { _ in capture.stream }
            $0.workerRemote = .live(remote: { _ in throw URLError(.notConnectedToInternet) })
        }
        await store.send(.history(.appeared)).finish()
        store.send(.history(.scanUnit))
        guard let token = store.history.scans.first?.id
        else { throw NativeFailure("Work History did not offer a scanner") }
        store.send(.history(.scan(.element(id: token, action: .scanner(.presented(.appeared))))))
        // Recognition, matching and disambiguation all run in the production feature.
        // Wait for the first result so the next frame is independent evidence.
        for n in 1...2 {
            guard let attempt = store.history.scans.first?.scanner?.attempt else { break }
            let received: ScanFeature<String>.Action = .scannerEvent(attempt: attempt, frame(n, fleet.observed))
            store.send(.history(.scan(.element(id: token, action: .scanner(.presented(received))))))
            try await waitUntil { store.history.scans.first?.scanner?.isMatching != true }
        }
        try await waitUntil { store.history.scans.first?.unit != nil }
        let paths = store.history.scans.first?.unit?.viewPaths ?? []
        var options = [Option]()
        var selection: (String, String)?
        for path in paths {
            guard let view = path.coordinates.first(where: { $0.dimension == "Area" })?.value else { continue }
            for car in path.vehicles {
                options.append(.init(view: view, vehicle: car.vehicleId))
                if view == choice.view && car.vehicleId == choice.vehicle { selection = (path.id, car.rowId) }
            }
        }
        if let selection {
            let confirm = WorkHistoryScanFeature.Action.confirm(pathID: selection.0, rowID: selection.1)
            await store.send(.history(.scan(.element(id: token, action: confirm)))).finish()
        }
        return UnitResult(options: options,
                          opened: store.surface?.loading?.target.workflowId ?? store.surface?.ready?.record.identity.workflowId)
    }

    private struct Switch: Encodable, Sendable {
        let vehicle: String
        let views: String
    }
    private struct Scanned: Encodable {
        let originalViews: String
        let requests: [Switch]
        let loaded: Switch?
    }
    private struct Busy: Encodable {
        let wasAvailable: Bool
        let outstanding: Bool
        let requests: [Switch]
    }
    private struct Reopened: Encodable {
        let stale: [Switch]
        let fresh: [Switch]
    }

    // Capture transient requests in the same reducer turn, even when the
    // underlying vehicle lookup immediately completes or refuses a checkout.
    private final class Requests: Sendable {
        private let log = Mutex<[Switch]>([])
        func record(_ state: WorkSurfaceFeature.State) {
            guard let id = state.switchingVehicleID, let projection = state.ready?.projected.projection else { return }
            let update = Switch(vehicle: id, views: projection.chrome.capturedViewSubtitle)
            log.withLock { $0.append(update) }
        }
        func drain() -> [Switch] {
            log.withLock { requests in
                defer { requests.removeAll() }
                return requests
            }
        }
    }

    private static func draft(_ current: Inspection, _ session: WorkerSession, _ record: LocalForkRecord)
        -> EditorFeature.State {
        var editor = EditorFeature.State(session: session, mode: .item(node: current.vehicle), record: record, item: nil)
        editor.presentation = LocalDataEditorPresentation(
            readOnly: false, canComplete: false,
            fieldPlan: .init(title: .init(node: current.vehicle, nominalId: nil, label: current.vehicle),
                             path: [], catalogue: [],
                             severity: .init(visible: false, enabled: false, options: [], current: nil),
                             quantity: .init(visible: false, enabled: false, current: 0)),
            catalogue: [], data: [], actions: .init(createEdit: true, controls: []),
            photos: .init(allowance: .init(cap: 0, spent: 0, remaining: 0, canAdd: false),
                          photos: [], draftPhotos: []), draft: nil)
        editor.notesText = current.vehicle
        editor.isDirty = true
        editor.isContentDirty = true
        return editor
    }

    @MainActor private static func beginCapture(_ store: StoreOf<WorkSurfaceFeature>) throws -> UUID {
        store.send(.scanVehicleTapped)
        guard let id = store.vehicleScan?.attempt else { throw NativeFailure("Vehicle scanning unavailable") }
        store.send(.vehicleScan(.presented(.appeared)))
        return id
    }

    @MainActor private static func frames(_ store: StoreOf<WorkSurfaceFeature>, _ token: UUID, _ text: String) async throws {
        for n in 1...2 {
            guard store.vehicleScan != nil else { break }
            store.send(.vehicleScan(.presented(.scannerEvent(attempt: token, frame(n, text)))))
            try await waitUntil { store.vehicleScan?.isMatching != true }
        }
        if store.vehicleScan?.phase == .finished {
            try await waitUntil { store.vehicleScan == nil }
        }
        try await waitUntil { store.switchingVehicleID == nil }
    }

    @MainActor private static func scanSurface(_ fleet: Fleet, _ session: WorkerSession) async throws -> Data {
        guard let current = fleet.current else { throw NativeFailure("Missing active inspection") }
        let record = LocalForkRecord(identity: session.identity(workflowId: current.workflow))
        let projection = try await WorkSurfaceFeature.prepare(
            session: session, record: record, selectedNavigatorID: current.vehicle)
        var state = WorkSurfaceFeature.State(session: session, presentationToken: 1,
            record: record, selectedNavigatorID: current.vehicle, projected: projection, isOnline: false)
        let available = state.canScanVehicle
        if fleet.operation == "save" { state.editor = draft(current, session, record) }
        let events = Requests()
        let store = Store(initialState: state) {
            WorkSurfaceFeature()
            Reduce<WorkSurfaceFeature.State, WorkSurfaceFeature.Action> { state, _ in
                events.record(state)
                return .none
            }
        } withDependencies: {
            $0.textScanner.events = { _ in AsyncStream { _ in } }
            $0.workerRemote = .live(remote: { _ in throw URLError(.notConnectedToInternet) })
        }
        let encoder = JSONEncoder()
        if let operation = fleet.operation {
            // Both sends are synchronous on the main actor. The queued write
            // cannot deliver completion before the scan attempt.
            let action: WorkSurfaceFeature.Action = operation == "save"
                ? .editor(.presented(.commit(.save))) : .signOffTapped
            let transaction = store.send(action)
            let outstanding = store.rowMutationInProgress || store.editor?.isMutating == true
            store.send(.scanVehicleTapped)
            if let id = store.vehicleScan?.attempt {
                store.send(.vehicleScan(.presented(.appeared)))
                try await frames(store, id, fleet.observed)
            }
            await transaction.finish()
            return try encoder.encode(Busy(wasAvailable: available, outstanding: outstanding, requests: events.drain()))
        }
        let first = try beginCapture(store)
        if let previous = fleet.previous {
            await store.send(.vehicleScan(.presented(.dismissed))).finish()
            let next = try beginCapture(store)
            try await frames(store, first, previous)
            let stale = events.drain()
            try await frames(store, next, fleet.observed)
            return try encoder.encode(Reopened(stale: stale, fresh: events.drain()))
        }
        try await frames(store, first, fleet.observed)
        var loaded: Switch?
        if let ready = store.ready, ready.selectedNavigatorID != current.vehicle {
            loaded = Switch(vehicle: ready.selectedNavigatorID, views: ready.projected.projection.chrome.capturedViewSubtitle)
        }
        return try encoder.encode(Scanned(originalViews: projection.projection.chrome.capturedViewSubtitle,
                                          requests: events.drain(), loaded: loaded))
    }
}
