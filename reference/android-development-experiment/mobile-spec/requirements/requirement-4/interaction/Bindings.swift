#if LEGACY
import ComposableArchitecture
import CryptoKit
import Foundation
import SwiftUI
@testable import VisarisInspectApplication
import VisarisLocalData

private func canonicalHome() throws -> String {
    guard let raw = ProcessInfo.processInfo.environment["PROJECT_LOCAL_HOME"] else { throw Missing.outsideDirectory }
    return URL(fileURLWithPath: raw).resolvingSymlinksInPath().standardizedFileURL.path
}

private func isInsideHome(_ url: URL, home: String) -> Bool {
    url.resolvingSymlinksInPath().standardizedFileURL.path.hasPrefix(home + "/")
}

private func session(_ supplied: WorkerLocalDataClient? = nil) -> WorkerSession {
    let scope = LocalDataStorageScope(accountIssuer: "fixture", accountSubject: "worker", tenant: "fleet")
    return WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0,
                         localData: supplied ?? .live(scope: scope))
}

enum Action: Sendable { case select, arrived, failed, create, edit }
struct Movement: Sendable {
    let action: Action
    let vehicle: String
    let request: Int
    let createEdit, browse, join: Bool
}
struct Display: Encodable, Sendable {
    let title, context: String
    let toggle: Bool
    let mode: String
    let error: Bool
}

private typealias Surface = WorkSurfaceFeature
private func project(_ id: String, _ writable: Bool, plan: LocalDataSignOffPlan? = nil) -> Surface.Projected {
    let siblings = ["A","B","C"].map { LocalDataWorkSurfaceEntity(id: $0, label: $0, typeLabel: nil, relations: []) }
    let unit = LocalDataWorkSurfaceEntity(id: "unit", label: "Unit", typeLabel: nil, relations: siblings)
    let train = LocalDataWorkSurfaceTrain(readOnly: !writable, entityTree: unit,
        entity: siblings.first { $0.id == id }!, pins: [], grid: .init(columns: 4, rows: 2))
    let chrome = LocalDataWorkSurfacePresentationChrome(dispatchEntityPath: ["Fleet", "Unit", id],
        capturedViewSubtitle: "Routine · Inside", truePhase: .init(text: "Review", kind: .truePhase),
        truePhaseRequiresRemediation: false, requiresFork: false)
    return .init(projection: .init(chrome: chrome, train: train, filters: [], totalWorkItems: 0, workItems: []),
        filters: .init(component: [], defect: [], severity: [], grid: [], status: []),
        affordances: [id: .init(createEdit: writable, controls: [])],
        signOff: plan ?? .init(visible: false, readOnly: true, requiresIndividualReview: false, savedItems: []))
}

private final class Selection: Sendable {
    let started = AsyncStream<Void>.makeStream()
    let reply = AsyncThrowingStream<Movement, Error>.makeStream()
    let outcomes: LockIsolated<[String: Movement]>
    init(_ outcomes: LockIsolated<[String: Movement]>) { self.outcomes = outcomes }
    let requested = LockIsolated<String?>(nil)
    func call(_ request: LocalDataVehicleTargetInput) async throws -> LocalDataVehicleTargetResult {
        requested.setValue(request.vehicleId)
        started.continuation.finish()
        for try await event in reply.stream {
            outcomes.withValue { $0[event.vehicle] = event }
            let id = event.vehicle
            let target = LocalDataWizardTarget(workflowId: id, forkRequest: id, localAcquisition: "{}", selectedNavigatorId: id,
                shell: .init(capturedViewLabels: ["Routine","Inside"], selectedHierarchyPath: [.init(id: id, label: id)]))
            struct Reply: Encodable {
                let workflowId, selectedNavigatorId: String
                let awaitingFacts, readOnly: Bool
                let joinTarget: LocalDataWizardTarget?
            }
            let body = Reply(workflowId: id, selectedNavigatorId: id, awaitingFacts: false,
                             readOnly: event.browse, joinTarget: event.join ? target : nil)
            return try JSONDecoder().decode(LocalDataVehicleTargetResult.self, from: JSONEncoder().encode(["selection":body]))
        }
        throw CancellationError()
    }
}

private final class VehiclePorts: Sendable {
    let pending = LockIsolated<Selection?>(nil)
    let outcomes = LockIsolated<[String: Movement]>([:])
    let signOffs = LockIsolated<[String]>([])
    func client() -> WorkerLocalDataClient {
        var client = session().localData
        client.vehicleTarget = { [pending] input in
            guard let gate = pending.value else { throw Missing.screen }
            return try await gate.call(input)
        }
        client.workSurface = { [outcomes] input in
            guard let event = outcomes.value[input.workflowId] else { throw Missing.screen }
            let shown = project(input.selectedNavigatorId, event.createEdit)
            return .init(projection: shown.projection, affordances: shown.affordances, signOff: shown.signOff)
        }
        client.signOff = { [signOffs] input in signOffs.withValue { $0.append(input.workflowId) } }
        return client
    }

    @MainActor func request(_ id: String, _ store: StoreOf<Surface>) async -> (Selection, StoreTask) {
        let gate = Selection(outcomes)
        pending.setValue(gate)
        let task = store.send(.navigatorSelected(id))
        // A suppressed request completes without calling the port.
        Task { await task.finish(); gate.started.continuation.finish() }
        for await _ in gate.started.stream {}
        return (gate, task)
    }
}

@MainActor
private func surface(_ ports: VehiclePorts, plan: LocalDataSignOffPlan? = nil) -> StoreOf<Surface> {
    Store(initialState: Surface.State(session: session(ports.client()), presentationToken: 1,
        record: .init(identity: .init(workflowId: "A")), selectedNavigatorID: "A",
        projected: project("A", true, plan: plan), isOnline: true)) { Surface() }
}

// The production effect owns cancellation and projection. Replies go to
// the original request even if a later request revisits the same vehicle.
@MainActor
func movement(_ events: [Movement]) async throws -> [Display] {
    let ports = VehiclePorts()
    let store = surface(ports)
    var pending: [Int: (Selection, StoreTask)] = [:]
    defer { for (gate, task) in pending.values { task.cancel(); gate.reply.continuation.finish() } }
    func observe() -> Display {
        let state = store.withState { $0 }
        let header = WorkSurfacePresentationMapping.header(for: state)
        let interaction = WorkSurfacePresentationMapping.screen(for: state, colorScheme: .light).content.interaction
        return .init(title: header.title, context: header.contextLine ?? "", toggle: interaction.showsModeToggle,
                     mode: interaction.mode.rawValue, error: state.issue != nil)
    }
    func tapMode(_ mode: WorkSurfaceMode) async {
        let state = store.withState { $0 }
        let header = WorkSurfacePresentationMapping.header(for: state)
        let screen = WorkSurfacePresentationMapping.screen(for: state, colorScheme: .light)
        var modeTask: StoreTask?
        let callbacks = WorkSurfaceCallbacks(
            onBack: {}, onModeSelected: { modeTask = store.send(.modeSelected($0)) },
            onNavigatorSelected: { _ in }, onCreationRequested: { _, _ in },
            onPinSelected: { _ in }, onRowSelected: { _ in }, onRowAction: { _, _ in },
            onFilterSelectionChanged: { _, _ in }, onStatusFilterSelected: { _ in },
            onDeleteConfirmed: { _ in }
        )
        let view = WorkSurfaceView(header: header, screen: screen, callbacks: callbacks,
            onModelSectionBottomChange: { _ in }, onContainerBottomChange: { _ in }) { EmptyView() }
        view.tapMode(mode)
        await modeTask?.finish()
    }
    var screens = [observe()]
    for event in events {
        switch event.action {
        case .create: await tapMode(.create)
        case .edit: await tapMode(.edit)
        case .select:
            let (gate,task) = await ports.request(event.vehicle, store)
            if gate.requested.value != nil {
                pending[store.vehicleRevision] = (gate,task)
            }
        case .arrived, .failed:
            if let (gate,task) = pending.removeValue(forKey: event.request) {
                if event.action == .failed { gate.reply.continuation.finish(throwing: Missing.screen) }
                else { gate.reply.continuation.yield(event); gate.reply.continuation.finish() }
                await task.finish()
            }
        }
        screens.append(observe())
    }
    return screens
}

struct Tap: Sendable { let individual, blocked, switching: Bool }
struct Marker: Encodable, Sendable {
    let enabled, alertShown: Bool
    let alertMessage: String
    let writes: [String]
    let sheet: Bool
}

@MainActor
func handoff(_ input: Tap) async -> Marker {
    let ports = VehiclePorts()
    let store = surface(ports, plan: .init(visible: true, readOnly: input.blocked,
        requiresIndividualReview: input.individual, savedItems: []))
    let pending = input.switching ? await ports.request("B", store) : nil
    defer { pending?.1.cancel(); pending?.0.reply.continuation.finish() }
    let presentation = SignOffPresentationMapping.presentation(for: store.withState { $0 })
    var alertMessage: String?
    var signOffTask: StoreTask?
    let pane = SignOffPane(
        presentation: presentation,
        onSignOffTapped: { signOffTask = store.send(.signOffTapped) },
        onCompleteAllConfirmed: {},
        onCompleteAllCancelled: {},
        onBlockerTapped: {},
        onBlockerSheetDismissed: {},
        onCompleteAllTapped: {},
        reviewMessage: Binding(get: { alertMessage }, set: { alertMessage = $0 })
    )
    pane.tapSignOff()
    await signOffTask?.finish()
    return Marker(enabled: presentation.action?.isEnabled == true,
                  alertShown: alertMessage != nil, alertMessage: alertMessage ?? "",
                  writes: ports.signOffs.value, sheet: store.isSignOffSheetPresented)
}

struct Access: Sendable { let readOnly, costs: Bool; let controls: [String] }
struct Fields: Encodable, Sendable { let writes, breakdown: Bool }

@MainActor
private func editor(_ input: Access) async -> EditorFeature.State {
    let record = LocalForkRecord(identity: .init(workflowId: "A"))
    let state = EditorFeature.State(session: session(), mode: .item(node: "part"),
        record: record, item: nil, offersCosts: input.costs)
    let plan = LocalDataEditorFieldPlan(title: .init(node: "part", nominalId: nil, label: "Panel"),
        path: [], catalogue: [], severity: .init(visible: false, enabled: false, options: [], current: nil),
        quantity: .init(visible: false, enabled: false, current: 1))
    let controls = input.controls.compactMap(LocalDataActionControl.init(rawValue:))
    let supplied = LocalDataEditorPresentation(readOnly: input.readOnly, canComplete: controls.contains(.complete),
        fieldPlan: plan, catalogue: [], data: [], actions: .init(createEdit: !input.readOnly, controls: controls),
        photos: .init(allowance: .init(cap: 4, spent: 0, remaining: 4, canAdd: !input.readOnly),
                      photos: [], draftPhotos: []), draft: nil)
    let store = Store(initialState: state) { EditorFeature() }
    await store.send(.presented(supplied)).finish()
    return store.withState { $0 }
}

@MainActor
func fields(_ input: Access) async -> Fields {
    let screen = EditorPresentationMapping.presentation(for: await editor(input))
    return .init(writes: screen?.saveAction?.isEnabled == true, breakdown: screen?.costs != nil)
}

private enum Missing: Error { case screen, checkout, missingTarget(String), outsideDirectory, invalidPacket, writeFailure, transition }

struct Step: Sendable {
    enum Command: Sendable { case note, append, name, price, delete, hours, close, save, keep, dismiss, discard }
    let command: Command
    let index: Int
    let value: String
}
struct Breakdown: Sendable {
    let publication, vehicle, node, priorNote: String
    let writeFails: Bool
    let steps: [Step]
}
struct Evidence: Encodable, Sendable {
    let note: String
    let materials, amounts: [String]
    let time: String
}
struct Restored: Encodable, Sendable {
    let editable: Bool
    let note: String
    let materials, amounts: [String]
    let time: String
}
struct Edit: Encodable, Sendable {
    let names, prices: [String]
    let hours, notes: String
    let blank: [Bool]
    let confirm: Bool
    let exits: [String]
    let warns, canCorrect: Bool
    let identified: [String]
    let saved: [Evidence]
    let restored: Restored
}

private func evidence(_ note: String?, _ meta: LocalDataNoteMeta?) -> Evidence {
    let rows = meta?.materials ?? []
    return Evidence(note: note ?? "", materials: rows.map(\.name),
        amounts: rows.map { String($0.cost.bitPattern) }, time: meta?.timeSpent.map { String($0.bitPattern) } ?? "")
}

// Obtain a real prefix from the independent publication. Supply an established
// finding at its boundary through the ordinary observation decoder.
private func selection(_ input: Breakdown, _ directory: URL) async throws -> LocalDataWizardTarget {
    let paths = LocalDataAccountPaths(applicationSupport: directory, subject: "worker",
        tenant: "publication", configurationOwner: "owner")
    let runtime = try LocalDataRuntime(paths: paths)
    _ = try await runtime.receiveConfigurationDelivery(.init(body: input.publication))
    var choices: [LocalDataWizardSelectionCoordinate] = []
    var option: String?
    var visited = Set<String>()
    while true {
        let response = try await runtime.wizardProjection(.init(roleIndex: 0, isOnline: true,
            presentsCompletedWorkflows: false, usesDispatchCompletionScope: true, selections: choices,
            selectedOptionId: option, backtrackStage: nil, beginsWizard: option == nil))
        if let target = response.target {
            guard target.selectedNavigatorId == input.vehicle else { throw Missing.missingTarget(target.selectedNavigatorId) }
            return target
        }
        guard let next = response.presentation.options.first?.id, visited.insert(next).inserted else {
            throw Missing.missingTarget(String(describing: response))
        }
        choices = response.selections
        option = next
    }
}

private func observed(_ target: LocalDataWizardTarget, _ input: Breakdown, extra: [String] = []) throws -> String {
    typealias Object = [String: Any]
    guard case .initialization(let wire) = target.action,
          let initPacket = try JSONSerialization.jsonObject(with: Data(wire.utf8)) as? Object,
          let pin = initPacket["configuration"] as? Object, let id = pin["configuration_id"] as? String,
          let prefix = initPacket["workflow"] as? Object, var nodes = prefix["nodes"] as? [Object],
          var edges = prefix["entity_tree"] as? [Object] else { throw Missing.invalidPacket }
    nodes.append(["node":input.node, "nominal_id":"door", "meta_data":[
        "views":["routine"], "severity":"high", "location":[0.625,0.375,0]]])
    edges.append(["parent":input.vehicle,"child":input.node])
    for (index,id) in extra.enumerated() {
        nodes.append(["node":id, "nominal_id":"door", "meta_data":[
            "views":["routine"], "severity":"high", "location":[0.125 + Double(index)*0.25,0.375,0]]])
        edges.append(["parent":input.vehicle,"child":id])
    }
    let date = "2026-01-01T00:00:01.000Z"
    let frame = "[[][]\(date.utf16.count):\(date)8:workflow]"
    let digest = SHA256.hash(data: Data(frame.utf8)).map { String(format: "%02x", $0) }.joined()
    let opening: Object = ["note":NSNull(),"photos":[],"createdAt":date,"createdBy":"workflow",
        "id":digest,"delta":0,"witness":"workflow@example.invalid"]
    let workflow: Object = ["cut":input.vehicle,"configuration_id":id,"members":["worker"],
        "nodes":nodes,"relations":edges,"datums":[opening],"holdings":[["node":"class","datum":digest]]]
    let body: Object = ["configurations":[pin],"workflows":[workflow],"partial":[]]
    return String(decoding: try JSONSerialization.data(withJSONObject: body), as: UTF8.self)
}

@MainActor
func edit(_ input: Breakdown) async throws -> Edit {
    let scope = LocalDataStorageScope(accountIssuer: "fixture", accountSubject: "worker", tenant: UUID().uuidString)
    let paths = try LocalDataAccountPaths.applicationSupport(subject: scope.accountSubject, tenant: scope.tenant,
        configurationOwner: scope.configurationOwner)
    let home = try canonicalHome()
    guard isInsideHome(paths.database, home: home),
          isInsideHome(paths.tenantDirectory, home: home) else { throw Missing.outsideDirectory }
    let folder = URL(fileURLWithPath: home).appending(path: "editor-\(UUID())")
    defer {
        try? FileManager.default.removeItem(at: folder)
        try? FileManager.default.removeItem(at: paths.database.deletingLastPathComponent())
        try? FileManager.default.removeItem(at: paths.tenantDirectory)
    }
    let target = try await selection(input, folder)
    let live = WorkerLocalDataClient.live(scope: scope)
    _ = try await live.observeWorkflows(observed(target, input))
    try await live.save(.init(workflowId: target.workflowId, roleIndex: 0, node: input.node,
        content: .init(note: input.priorNote, photos: [], createdAt: "2026-01-02T00:00:00.000Z")))
    let exits = LockIsolated<[String]>([])
    var traced = live
    traced.save = { request in
        if input.writeFails { throw Missing.writeFailure }
        try await live.save(request)
    }
    traced.edit = { request in
        if input.writeFails { throw Missing.writeFailure }
        try await live.edit(request)
    }
    let worker = WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0, localData: traced)
    let state = EditorFeature.State(session: worker, mode: .item(node: input.node),
        record: .init(identity: .init(workflowId: target.workflowId)), item: nil, offersCosts: true)
    let store = StoreOf<EditorFeature>(initialState: state) {
        EditorFeature()
        Reduce { _, event in
            switch event {
            case .delegate(.applied): exits.withValue { $0.append("applied") }
            case .delegate(.dismissed): exits.withValue { $0.append("discarded") }
            default: break
            }
            return .none
        }
    } withDependencies: {
        $0.uuid = .incrementing
        $0.date = .constant(Date(timeIntervalSince1970: 1_767_398_400))
    }
    func display() throws -> ContributionEditorPresentation {
        guard let page = EditorPresentationMapping.presentation(for: store.withState { $0 }) else { throw Missing.missingTarget(store.failureMessage ?? "no screen") }
        return page
    }
    func row(_ step: Step) throws -> String {
        guard let entries = try display().costs?.materials, entries.indices.contains(step.index) else { throw Missing.screen }
        return entries[step.index].id
    }
    await store.send(.appeared).finish()
    guard try display().costs != nil else {
        throw Missing.missingTarget("No costs: " + String(describing: store.presentation?.actions))
    }
    var blanks: [Bool] = []
    var confirmation = false
    var pending = false
    for step in input.steps {
        switch step.command {
        case .note: await store.send(.notesChanged(step.value)).finish()
        case .append:
            await store.send(.materialAdded).finish()
            guard let added = try display().costs?.materials.last else { throw Missing.screen }
            blanks.append(added.name.isEmpty && added.cost.isEmpty)
        case .name: await store.send(.materialNameChanged(try row(step), step.value)).finish()
        case .price: await store.send(.materialCostChanged(try row(step), step.value)).finish()
        case .delete: await store.send(.materialRemoved(try row(step))).finish()
        case .hours: await store.send(.timeSpentChanged(step.value)).finish()
        case .close:
            // The pane owns the dialog. Close dispatches exitTapped only
            // on a clean form. Keeping or dismissing dispatches no action.
            confirmation = try display().discardConfirmation != nil
            pending = confirmation
            if !pending { await store.send(.exitTapped).finish() }
        case .keep, .dismiss: pending = false
        case .discard:
            if pending { await store.send(.discardConfirmed).finish() }
            pending = false
        case .save:
            guard !pending else { throw Missing.transition }
            if exits.value.isEmpty, try display().saveAction?.isEnabled == true {
                await store.send(.commit(.save)).finish()
            }
        }
    }
    let screen = try display()
    guard let amounts = screen.costs else { throw Missing.screen }
    let warningText: String?
    if case let .failure(text) = screen.banner { warningText = text } else { warningText = nil }
    let warning = warningText != nil
    let lower = warningText?.lowercased() ?? ""
    var identified: [String] = []
    if lower.contains("cost") || lower.contains("price") || lower.contains("material") {
        identified.append("cost")
    }
    if lower.contains("hour") || lower.contains("time spent") {
        identified.append("hours")
    }
    let canCorrect = exits.value.isEmpty && amounts.isEditable
        && screen.notes?.isEditable == true && screen.saveAction?.isEnabled == true
    let reopened = WorkerLocalDataClient.live(scope: scope)
    let persisted = try await reopened.editorPresentation(.init(workflowId: target.workflowId, roleIndex: 0,
        node: input.node, draft: nil, nativeSelections: nil))
    let reopenedWorker = WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0, localData: reopened)
    let reopenedState = EditorFeature.State(session: reopenedWorker, mode: .item(node: input.node),
        record: .init(identity: .init(workflowId: target.workflowId)), item: nil, offersCosts: true)
    let reopenedStore = StoreOf<EditorFeature>(initialState: reopenedState) { EditorFeature() } withDependencies: {
        $0.uuid = .incrementing
        $0.date = .constant(Date(timeIntervalSince1970: 1_767_398_400))
    }
    await reopenedStore.send(.appeared).finish()
    guard let reopenedScreen = EditorPresentationMapping.presentation(for: reopenedStore.withState { $0 }),
          let reopenedCosts = reopenedScreen.costs else {
        throw Missing.missingTarget(reopenedStore.failureMessage ?? "no reopened screen")
    }
    let restored = Restored(
        editable: reopenedCosts.isEditable && reopenedScreen.notes?.isEditable == true,
        note: reopenedScreen.notes?.text ?? "",
        materials: reopenedCosts.materials.map(\.name),
        amounts: reopenedCosts.materials.map { Double($0.cost).map { String($0.bitPattern) } ?? $0.cost },
        time: reopenedCosts.timeSpent.isEmpty ? "" : (Double(reopenedCosts.timeSpent).map { String($0.bitPattern) } ?? reopenedCosts.timeSpent)
    )
    return Edit(names: amounts.materials.map(\.name), prices: amounts.materials.map(\.cost),
        hours: amounts.timeSpent, notes: screen.notes?.text ?? "", blank: blanks, confirm: confirmation,
        exits: exits.value, warns: warning, canCorrect: canCorrect, identified: identified,
        saved: persisted.data.map { evidence($0.noteText, $0.meta) }, restored: restored)
}

struct Membership: Sendable {
    let issuer, subject, tenant: String
    let role: Int
}
struct Transfer: Sendable {
    let source, destination: Membership
    let publication, vehicle, node, note: String
}
struct Seen: Sendable, Encodable { let during, returned: [String] }

func scope(_ input: Transfer) async throws -> Seen {
    let prefix = UUID().uuidString
    func key(_ m: Membership) -> LocalDataStorageScope {
        .init(accountIssuer: m.issuer, accountSubject: m.subject, tenant: prefix + m.tenant)
    }
    let home = try canonicalHome()
    let folder = URL(fileURLWithPath: home).appending(path: "scope-\(prefix)")
    let paths = try [input.source, input.destination].map { member in
        let value = key(member)
        let path = try LocalDataAccountPaths.applicationSupport(subject: value.accountSubject, tenant: value.tenant,
            configurationOwner: value.configurationOwner)
        guard isInsideHome(path.database, home: home),
              isInsideHome(path.tenantDirectory, home: home) else { throw Missing.outsideDirectory }
        return path
    }
    defer {
        for path in paths {
            try? FileManager.default.removeItem(at: path.database.deletingLastPathComponent())
            try? FileManager.default.removeItem(at: path.tenantDirectory)
        }
        try? FileManager.default.removeItem(at: folder)
    }
    let item = Breakdown(publication: input.publication, vehicle: input.vehicle,
        node: input.node, priorNote: input.note, writeFails: false, steps: [])
    let target = try await selection(item, folder)
    let source = WorkerLocalDataClient.live(scope: key(input.source))
    _ = try await source.observeWorkflows(observed(target, item))
    try await source.save(.init(workflowId: target.workflowId, roleIndex: input.source.role,
        node: input.node, content: .init(note: input.note, photos: [], createdAt: "2026-01-02T00:00:00.000Z")))
    func drafts(_ member: Membership) async throws -> [String] {
        let session = WorkerLocalDataClient.live(scope: key(member))
        var notes: [String] = []
        for record in try await session.forks() {
            let data = try await session.editorPresentation(.init(workflowId: record.identity.workflowId,
                roleIndex: member.role, node: input.node, draft: nil, nativeSelections: nil)).data
            notes += data.map { $0.noteText ?? "" }
        }
        return notes
    }
    let during = try await drafts(input.destination)
    let returned = try await drafts(input.source)
    return Seen(during: during, returned: returned)
}

struct Choice: Sendable {
    let node: String
    let saved: Bool
    let controls: [String]
    let choose: String
    let switching, repeatTap, failWrite, refresh: Bool
    let next: [String]
}
struct DecisionLog: Encodable, Sendable {
    let offered, quick, nodes, controlsSent: [String]
    let issues: [Bool]
    let available: [String]
}
private func control(_ value: String) throws -> LocalDataActionControl {
    guard let c = LocalDataActionControl(rawValue: value) else { throw Missing.transition }
    return c
}
private func rowProjection(_ node: String, _ title: String, _ saved: Bool, _ controls: [String]) throws -> Surface.Projected {
    let base = project("A", true)
    let status = saved ? "Saved" : "Open"
    let item = LocalDataWorkSurfaceWorkItem(id: node, quantity: 1, draftPhotos: [], title: title,
        titleLabels: [title], severity: nil,
        status: .init(value: .init(label: status, open: true), label: .init(text: status, kind: .status)),
        notePreview: nil, metadata: .init(createdAt: "2026-01-02T00:00:00.000Z", grid: .nA(.init()),
                                          witness: nil, index: nil),
        contributions: .init(primary: .init(id: node, title: title), perDatum: []))
    return .init(projection: .init(chrome: base.projection.chrome, train: base.projection.train, filters: [],
        totalWorkItems: 1, workItems: [item]), filters: base.filters,
        affordances: [node:.init(createEdit: true, controls: try controls.map(control))], signOff: base.signOff)
}
@MainActor
private func content(_ store: StoreOf<Surface>) -> WorkSurfaceContent {
    WorkSurfacePresentationMapping.screen(for: store.withState { $0 }, colorScheme: .light).content
}
@MainActor
private func warning(_ store: StoreOf<Surface>) -> Bool {
    SignOffPresentationMapping.presentation(for: store.withState { $0 }).issueMessage != nil
}
@MainActor
private func readySurface(_ worker: WorkerSession, _ value: Surface.Projected,
                          _ workflow: String = "A", _ vehicle: String = "A") -> StoreOf<Surface> {
    Store(initialState: Surface.State(session: worker, presentationToken: 1,
        record: .init(identity: .init(workflowId: workflow)), selectedNavigatorID: vehicle,
        projected: value, isOnline: false)) { Surface() } withDependencies: {
        $0.date = .constant(Date(timeIntervalSince1970: 1_767_398_400))
        $0.uuid = .incrementing
    }
}
@MainActor
func rowAction(_ input: Choice) async throws -> DecisionLog {
    let ports = VehiclePorts()
    var client = ports.client()
    let requests = LockIsolated<[LocalDataPerformActionInput]>([])
    let started = AsyncStream<Void>.makeStream()
    let release = AsyncStream<Void>.makeStream()
    defer { release.continuation.finish() }
    client.performAction = { request in
        requests.withValue { $0.append(request) }
        started.continuation.finish()
        if input.repeatTap && requests.value.count == 1 { for await _ in release.stream {} }
        if input.failWrite { throw Missing.writeFailure }
    }
    client.workSurface = { _ in
        let next = try rowProjection(input.node, "New", false, input.next)
        return .init(projection: next.projection, affordances: next.affordances, signOff: next.signOff)
    }
    let store = readySurface(session(client), try rowProjection(input.node, "Old", input.saved, input.controls))
    let actions = content(store).rows.flatMap(\.actions)
    let switching = input.switching ? await ports.request("B", store) : nil
    defer { switching?.1.cancel(); switching?.0.reply.continuation.finish() }
    let tap = Surface.Action.rowAction(input.node, try control(input.choose))
    let task = store.send(tap)
    if input.repeatTap {
        Task { await task.finish(); started.continuation.finish() }
        for await _ in started.stream {}
        let second = store.send(tap)
        release.continuation.finish()
        await second.finish()
    }
    await task.finish()
    let issue = warning(store)
    if input.refresh { await store.send(.repositoryChanged).finish() }
    return .init(offered: actions.map(\.rawValue), quick: actions.filter(\.isLeadingEdge).map(\.rawValue),
        nodes: requests.value.map(\.node), controlsSent: requests.value.map(\.control.rawValue),
        issues: [issue], available: content(store).rows.flatMap(\.actions).map(\.rawValue))
}

struct Removal: Sendable {
    let publication, vehicle, node: String
    let copies: [String]
    let neighbour, note, other: String
    let confirm, closed: Bool
}
struct EvidenceLog: Encodable, Sendable {
    let quantities: [Int]
    let prompt, deleted, rows, pins, notes: [String]
}
@MainActor
private final class Dialog {
    var request: EditorConfirmationRequest?
    var tasks: [StoreTask] = []
    func requestClear(_ node: String, on store: StoreOf<Surface>) {
        let callbacks = WorkSurfaceCallbacks(onBack: {}, onModeSelected: { _ in }, onNavigatorSelected: { _ in },
            onCreationRequested: { _,_ in }, onPinSelected: { _ in }, onRowSelected: { _ in },
            onRowAction: { id,action in self.tasks.append(store.send(.rowAction(id,action))) },
            onFilterSelectionChanged: { _,_ in }, onStatusFilterSelected: { _ in },
            onDeleteConfirmed: { id in self.tasks.append(store.send(.deleteConfirmed(id))) })
        let binding = Binding<EditorConfirmationRequest?>(get: { self.request }, set: { self.request = $0 })
        let list = WorkSurfaceItemList(content: content(store), callbacks: callbacks, deletion: binding)
        if list.content.rows.contains(where: { $0.id == node && $0.actions.contains(.delete) }) {
            list.requestRowAction(node, .delete)
        }
    }
}

@MainActor
func clearRow(_ input: Removal) async throws -> EvidenceLog {
    let scope = LocalDataStorageScope(accountIssuer: "fixture", accountSubject: "worker", tenant: UUID().uuidString)
    let paths = try LocalDataAccountPaths.applicationSupport(subject: scope.accountSubject, tenant: scope.tenant,
        configurationOwner: scope.configurationOwner)
    let home = try canonicalHome()
    guard isInsideHome(paths.database, home: home),
          isInsideHome(paths.tenantDirectory, home: home) else { throw Missing.outsideDirectory }
    let folder = URL(fileURLWithPath: home).appending(path: "clear-\(UUID())")
    defer {
        try? FileManager.default.removeItem(at: folder)
        try? FileManager.default.removeItem(at: paths.database.deletingLastPathComponent())
        try? FileManager.default.removeItem(at: paths.tenantDirectory)
    }
    let item = Breakdown(publication: input.publication, vehicle: input.vehicle, node: input.node,
        priorNote: input.note, writeFails: false, steps: [])
    let target = try await selection(item, folder)
    let live = WorkerLocalDataClient.live(scope: scope)
    _ = try await live.observeWorkflows(observed(target, item, extra: input.copies + [input.neighbour]))
    for node in [input.node] + input.copies {
        try await live.save(.init(workflowId: target.workflowId, roleIndex: 0, node: node,
            content: .init(note: input.note, photos: [], createdAt: "2026-01-02T00:00:00.000Z")))
    }
    try await live.save(.init(workflowId: target.workflowId, roleIndex: 0, node: input.neighbour,
        content: .init(note: input.other, photos: [], createdAt: "2026-01-01T12:00:00.000Z")))
    let deleted = LockIsolated<[String]>([])
    var client = live
    client.deleteItem = { call in
        deleted.withValue { $0.append(call.node) }
        try await live.deleteItem(call)
    }
    let record = LocalForkRecord(identity: .init(workflowId: target.workflowId))
    let worker = WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0, localData: client)
    let first = try await Surface.prepare(session: worker, record: record, selectedNavigatorID: input.vehicle)
    let store = readySurface(worker, first, target.workflowId, input.vehicle)
    let dialog = Dialog()
    dialog.requestClear(input.node, on: store)
    let prompt: [String] = dialog.request.map { request in
        let p = request.presentation
        return [p.title, p.message ?? "", p.confirmTitle, p.cancelTitle]
    } ?? []
    if input.closed { await store.send(.workflowClosed).finish() }
    if input.confirm { dialog.request?.confirm() }
    dialog.request = nil
    for task in dialog.tasks { await task.finish() }
    let reopened = WorkerSession(subject: scope.accountSubject, projectID: scope.tenant,
        roleIndex: 0, localData: .live(scope: scope))
    let reading = try await Surface.prepare(session: reopened, record: record, selectedNavigatorID: input.vehicle)
    let page = content(readySurface(reopened, reading, target.workflowId, input.vehicle))
    return .init(quantities: first.projection.workItems.map { Int($0.quantity) },
        prompt: prompt, deleted: deleted.value, rows: page.rows.map(\.id),
        pins: page.train.pins.map(\.id), notes: page.rows.map { $0.notePreview ?? "" })
}

struct Update: Sendable { let title: String; let failed: Bool }
struct Changes: Sendable {
    let initial: String
    let held, current: [Update]
    let missing, editor, confirmation: Bool
}
struct RefreshLog: Sendable, Encodable {
    let reads, titles: [String]
    let issues: [Bool]
    let statuses: [String]
    let openBefore, openAfter: [Bool]
    let actions, writes: [String]
}

// A repository operation may finish after its subscriber is cancelled.
// Hold only that operation's reply until the newer read has completed.
private final class PendingRead: Sendable {
    let began = AsyncStream<Void>.makeStream()
    private let continuation = LockIsolated<CheckedContinuation<Void,Never>?>(nil)
    func hold() async {
        await withCheckedContinuation { pending in
            continuation.setValue(pending)
            began.continuation.finish()
        }
    }
    func release() {
        let pending = continuation.withValue { value in
            defer { value = nil }
            return value
        }
        pending?.resume()
    }
}

@MainActor
func refresh(_ input: Changes) async throws -> RefreshLog {
    let barrier = PendingRead()
    defer { barrier.release() }
    let reads = LockIsolated<[String]>([])
    let writes = LockIsolated<[String]>([])
    let updates = input.held + input.current
    var client = session().localData
    client.workSurface = { request in
        let i = reads.withValue { values in
            values.append(request.selectedNavigatorId)
            return values.count - 1
        }
        guard updates.indices.contains(i) else { throw Missing.transition }
        if i < input.held.count { await barrier.hold() }
        let reply = updates[i]
        if reply.failed { throw Missing.writeFailure }
        let projected = try rowProjection("panel", reply.title, false, ["complete"])
        var signOff = projected.signOff
        if input.confirmation {
            let rows = try JSONDecoder().decode([LocalDataSignOffSavedItem].self,
                 from: Data(#"[{"id":"panel","title":"Panel"}]"#.utf8))
            signOff = .init(visible: true, readOnly: false, savedItems: rows)
        }
        return .init(projection: projected.projection, affordances: projected.affordances, signOff: signOff)
    }
    client.performAction = { request in writes.withValue { $0.append(request.control.rawValue) } }
    client.deleteItem = { request in writes.withValue { $0.append(request.node) } }
    client.vehicleTarget = { request in
        writes.withValue { $0.append(request.vehicleId) }
        throw Missing.screen
    }
    client.signOff = { request in writes.withValue { $0.append(request.workflowId) } }
    let store = readySurface(session(client), try rowProjection("panel", input.initial, false, ["complete"]))
    var held: StoreTask?
    var titles: [String] = []
    var issues: [Bool] = []
    func record() {
        titles += content(store).rows.map(\.title)
        issues.append(warning(store))
    }
    if !input.held.isEmpty {
        let job = store.send(.repositoryChanged)
        held = job
        Task { await job.finish(); barrier.began.continuation.finish() }
        for await _ in barrier.began.stream {}
    }
    for _ in input.current {
        await store.send(.repositoryChanged).finish()
        record()
    }
    if let held {
        barrier.release()
        await held.finish()
        record()
    }
    // Presentation keeps its effect alive until dismissal.
    let presentation = input.editor ? store.send(.rowSelected("panel")) : nil
    defer { presentation?.cancel() }
    if input.confirmation { await store.send(.signOffTapped).finish() }
    let before = [store.editor != nil, store.isSignOffSheetPresented]
    if input.missing {
        await store.send(.workflowClosed).finish()
        await store.send(.rowAction("panel",.complete)).finish()
        await store.send(.deleteConfirmed("panel")).finish()
        await store.send(.navigatorSelected("B")).finish()
        await store.send(.statusFilterSelected("Saved")).finish()
        await store.send(.repositoryChanged).finish()
        let reopen = store.send(.rowSelected("panel"))
        reopen.cancel()
        record()
    }
    let page = content(store)
    return .init(reads: reads.value, titles: titles, issues: issues,
        statuses: page.rows.map(\.statusLabel.text), openBefore: before,
        openAfter: [store.editor != nil, store.isSignOffSheetPresented],
        actions: page.rows.flatMap(\.actions).map(\.rawValue), writes: writes.value)
}
#endif
