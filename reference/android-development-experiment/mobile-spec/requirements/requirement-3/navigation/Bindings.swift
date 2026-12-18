#if LEGACY
import Foundation
import ComposableArchitecture
import Testing
import VisarisLocalData
@testable import VisarisInspectApplication

// The supplied deliveries stop at the same boundary as LocalData. None of
// these actions starts an account runtime, observation stream or checkout.
private func session() -> WorkerSession {
    let scope = LocalDataStorageScope(accountIssuer: "fixture", accountSubject: "worker", tenant: "project")
    return WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0,
                         localData: .live(scope: scope))
}

struct Choice: Encodable, Sendable {
    let key, label: String
}

struct Coordinate: Sendable {
    let name: String
    let selection: Choice?
    let automatic: Bool

    var selected: LocalDataWizardSelectionCoordinate? {
        selection.map { .init(stage: name, optionId: $0.key, automatic: automatic) }
    }
}

struct Page: Sendable {
    let path: [Coordinate]
    let current: Int
    let projectIndex: Int?
    let options: [Choice]

    var result: LocalDataWizardProjectionResult {
        let steps = path.enumerated().map { i, step in
            LocalDataWizardStep(index: Double(i), stage: step.name,
                                value: step.selection?.label, automatic: step.automatic)
        }
        let selections = path.compactMap(\.selected)
        let page = LocalDataWizardPresentation(
            steps: steps, currentStage: path.indices.contains(current)
                ? .init(index: Double(current), stage: path[current].name) : nil,
            progress: .init(completed: Double(selections.count), total: Double(path.count)),
            options: options.map { .init(id: $0.key, label: $0.label, badge: nil) },
            projectLabels: projectIndex.flatMap { path[$0].selection.map { [$0.label] } } ?? [],
            projectStageIndex: projectIndex)
        return .init(presentation: page, selections: selections, target: nil)
    }
}

struct BrowseInput: Sendable {
    let showProject: Bool
    let initial: Page
    let searches: [String]
    let refresh: Page?
}

struct BrowseScreen: Encodable, Sendable {
    let heading, query: String
    let searchable, guidance: Bool
    let choices: [Choice]
    let steps, values: [String]
    let back: [Bool]
    let underlying, eligible: [String]
    let position: Int
    let checkout: Bool
}

@MainActor
func browse(_ input: BrowseInput) async throws -> BrowseScreen {
    var initial = WizardFeature.State(session: session())
    initial.showsProjectSelection = input.showProject
    let requests = LockIsolated(0)
    let store = StoreOf<WizardFeature>(initialState: initial) {
        WizardFeature()
        Reduce { _, event in
            if case .delegate(.openRequested) = event { requests.withValue { $0 += 1 } }
            return .none
        }
    }
    let first = input.initial.result
    await store.send(.projected(store.projectionRevision, first, selectedOptionID: nil)).finish()
    for query in input.searches {
        await store.send(.searchQueryChanged(query)).finish()
    }
    if let next = input.refresh?.result {
        await store.send(.projected(store.projectionRevision, next, selectedOptionID: nil)).finish()
    }
    let state = store.state
    switch WizardPresentationMapping.presentation(for: state) {
    case let .selecting(page):
        return BrowseScreen(heading: page.currentStepTitle, query: state.searchQuery,
            searchable: !page.searchPlaceholder.isEmpty, guidance: false,
            choices: page.options.map { Choice(key: $0.id, label: $0.label) },
            steps: page.steps.map(\.title), values: page.steps.map { $0.value ?? "" },
            back: page.steps.map(\.isBackEnabled),
            underlying: state.selections.map(\.optionId), eligible: state.presentation.options.map(\.id),
            position: page.currentStepIndex, checkout: requests.value > 0)
    case let .empty(page):
        return BrowseScreen(heading: page.title, query: state.searchQuery,
            searchable: false, guidance: !page.guidance.isEmpty, choices: [],
            steps: page.steps.map(\.title), values: page.steps.map { $0.value ?? "" },
            back: page.steps.map(\.isBackEnabled),
            underlying: state.selections.map(\.optionId), eligible: state.presentation.options.map(\.id),
            position: page.currentStepIndex, checkout: requests.value > 0)
    }
}

struct HistoryInput: Sendable {
    let showRemote: Bool
    let history: HistoryDelivery
    let taps: [Int]
    let withdrawLast, loadError, actionError: Bool
}

struct Entry: Sendable {
    let workflow, title, phase: String
    let local, closed: Bool
    let labels: [String]
    let path: [Choice]
    let coordinates: [Coordinate]
    let navigator, witness: String
    let createdAt: String?
    let request: String
    let requiresFork: Bool

    func delivery(_ section: LocalDataWorkHistorySection, saved: [String] = []) -> LocalDataWorkHistoryEntry {
        .init(workflowId: workflow, isLocal: local, section: section, title: title,
              truePhase: .init(text: phase, requiresRemediation: false),
              detailLabels: labels.map { .init(text: $0) },
              metadata: .init(witness: witness, createdAt: createdAt),
              selectedNavigatorId: navigator, wizardSelections: coordinates.compactMap(\.selected),
              requiresFork: requiresFork, forkRequest: request,
              shell: .init(capturedViewLabels: labels,
                           selectedHierarchyPath: path.map { .init(id: $0.key, label: $0.label) }),
              savedNodes: saved, isTerminal: closed)
    }
}

struct HistoryDelivery: Sendable {
    let offline, online, completed: [Entry]

    var loaded: LocalDataWorkHistory {
        .init(availableOffline: offline.map { $0.delivery(.availableOffline) },
              availableOnline: online.map { $0.delivery(.availableOnline) },
              completed: completed.map { $0.delivery(.completed) })
    }
}

// Display dates are localised to the host. Recover the instant only for a
// round-tripping display value. Preserve every other metadata part verbatim.
private func metadataPart(_ value: String) -> String {
    let format = Date.FormatStyle(date: .abbreviated, time: .shortened)
    guard let date = try? format.parse(value), format.format(date) == value else { return value }
    return "instant " + date.ISO8601Format()
}

struct Arrival: Encodable, Sendable {
    let workflow: String
    let closed: Bool
    let title, subtitle, navigator: String
    let requiresFork: Bool
}

private func arrival(_ surface: WorkSurfaceFeature.State) -> Arrival? {
    guard let loading = surface.loading else { return nil }
    let target = loading.target
    let header = WorkSurfacePresentationMapping.header(for: surface)
    return Arrival(workflow: target.workflowId, closed: surface.closedHistory, title: header.title,
                   subtitle: header.contextLine ?? "", navigator: target.selectedNavigatorId,
                   requiresFork: loading.requiresFork)
}

struct HistoryScreen: Encodable, Sendable {
    let labels, phases: [String]
    let archived: [Bool]
    let details: [[String]]
    let currentHeader: [Arrival]
    let opened: [Arrival]
    let loadIssue, actionIssue: Bool
}

private func rows(_ screen: WorkHistoryPresentation) -> [WorkHistoryRow] {
    let sections = screen.sections
    return sections.availableOffline + sections.availableOnline + sections.completed
}

@MainActor
func navigate(_ input: HistoryInput) async throws -> HistoryScreen {
    var initial = WorkerFeature.State(session: session())
    initial.history.includesOnlineCompletedWorkflows = input.showRemote
    initial.history.isOnline = true
    initial.isOnline = true
    let requests = LockIsolated<[Arrival]>([])
    let store = StoreOf<WorkerFeature>(initialState: initial) {
        WorkerFeature()
        Reduce { state, event in
            if case .delegate(.workRequested) = event,
               let destination = state.surface.flatMap(arrival) {
                requests.withValue { $0.append(destination) }
            }
            return .none
        }
    }
    let history = input.history.loaded
    await store.send(.history(.loaded(history))).finish()
    if input.actionError { await store.send(.history(.cleanupFailed("action"))).finish() }
    if input.loadError { await store.send(.history(.loadFailed("load"))).finish() }
    for (i, position) in input.taps.enumerated() {
        let visible = rows(WorkHistoryPresentationMapping.presentation(for: store.state.history))
        try #require(visible.indices.contains(position))
        let id = visible[position].id
        if input.withdrawLast && i == input.taps.count - 1 {
            let retained = { (e: LocalDataWorkHistoryEntry) in WorkHistoryPresentationMapping.rowID(e) != id }
            let updated = LocalDataWorkHistory(availableOffline: history.availableOffline.filter(retained),
                                               availableOnline: history.availableOnline.filter(retained),
                                               completed: history.completed.filter(retained))
            await store.send(.history(.loaded(updated))).finish()
        }
        await store.send(.history(.rowSelected(id))).finish()
    }
    let presentation = WorkHistoryPresentationMapping.presentation(for: store.state.history)
    let visible = rows(presentation)
    try #require(presentation.loadIssue == nil || presentation.loadIssue == "load")
    try #require(presentation.actionIssue == nil || presentation.actionIssue == "action")
    let current = store.state.surface.flatMap(arrival).map { [$0] } ?? []
    return HistoryScreen(labels: visible.map(\.title), phases: visible.map { $0.phaseBadge.text },
                         archived: visible.map(\.isTerminal), details: visible.map { $0.metadata.map(metadataPart) },
                         currentHeader: current, opened: requests.value, loadIssue: presentation.loadIssue == "load",
                         actionIssue: presentation.actionIssue == "action")
}

struct FilterAction: Sendable {
    let availability, stage, query: String?
    let reload: HistoryDelivery?
}

struct FilterInput: Sendable {
    let initial: HistoryDelivery
    let actions: [FilterAction]
}

struct FilterScreen: Encodable, Sendable {
    let availability, stage, query: String
    let menu, offline, online, finished, closed: [String]
    let emptyProgress, showCompleted, showClosed: Bool
}

@MainActor
func filters(_ input: FilterInput) async throws -> FilterScreen {
    let store = StoreOf<WorkHistoryFeature>(initialState: .init(session: session())) { WorkHistoryFeature() }
    await store.send(.loaded(input.initial.loaded)).finish()
    var pane = FrozenHistoryFilters(presentation: WorkHistoryPresentationMapping.presentation(for: store.state))
    for edit in input.actions {
        if let value = edit.availability {
            pane.availability = try #require(FrozenHistoryFilters.Availability(rawValue: value))
        }
        if let value = edit.stage { pane.phase = value }
        if let value = edit.query { pane.query = value }
        if let updated = edit.reload {
            await store.send(.loaded(updated.loaded)).finish()
            pane.presentation = WorkHistoryPresentationMapping.presentation(for: store.state)
        }
    }
    return FilterScreen(availability: pane.availability.rawValue, stage: pane.phase, query: pane.query,
        menu: pane.phases, offline: pane.sections.availableOffline.map(\.title),
        online: pane.sections.availableOnline.map(\.title), finished: pane.completed.map(\.title),
        closed: pane.closed.map(\.title), emptyProgress: pane.emptyProgress,
        showCompleted: pane.showCompleted, showClosed: pane.showClosed)
}

struct Role: Sendable {
    let key: String
    let commit, propagate: Bool
}

struct Booking: Sendable {
    let path, vehicles: [Choice]
    let vehicle, view: Choice
    let roles: [Role]
    let publication: String

    // Encode a synthetic address into a catalogue. Only the production wizard
    // can supply a target, local acquisition and matching membership request.
    func document() throws -> String {
        typealias Fields = [String: Any]
        func edge(_ kind: String, _ ids: [String]) -> Fields {
            ["childKind": kind, "members": ids.map { ["id": $0] }, "ordered": false]
        }
        let levels = path.map(\.key) + ["vehicle"]
        var entities: [Fields] = []
        for (i, kind) in levels.enumerated() {
            let base: Fields = ["id": "type-" + kind, "kind": kind, "category": "type",
                "children": i < path.count ? [edge(levels[i+1], ["type-" + levels[i+1]])] : [edge("component", ["outlet"])]]
            entities.append(base)
            let terms = i < path.count ? [path[i]] : vehicles
            for entry in terms {
                let children = i < path.count
                    ? [edge(levels[i+1], i+1 < path.count ? [path[i+1].key] : vehicles.map(\.key))] : []
                entities.append(["category": "term", "id": entry.key, "nominal_id": entry.key,
                                 "kind": kind, "typeId": "type-" + kind, "children": children])
            }
        }
        entities.append(["category": "type", "kind": "component", "id": "outlet", "children": []])
        let policy: Fields = ["dispatchKind": "vehicle", "roles": roles.map(\.key),
            "capabilities": roles.map { [$0.key, ["commit": $0.commit, "propagate": $0.propagate]] as [Any] },
            "workerAccountCaps": roles.map { [$0.key, 2] as [Any] }, "photosPerWorkerPerEntity": 4]
        let catalogue: Fields = ["entryId": path[0].key, "entryViewDomains": [[]], "constituentIndices": [],
            "views": [["id": "regime", "values": [["id": view.key]]] as Fields],
            "kinds": levels + ["component"], "entities": entities,
            "semanticNames": (path + vehicles + [view]).map { [$0.key, $0.label] },
            "workConfigurations": [["blue", policy] as [Any]]]
        let input: Fields = ["publicationId": publication, "configuration": catalogue]
        return String(decoding: try JSONSerialization.data(withJSONObject: input), as: UTF8.self)
    }

    func open(_ data: WorkerLocalDataClient) async throws -> LocalDataWizardTarget {
        _ = try await data.receiveConfigurationDelivery(document())
        var selections: [LocalDataWizardSelectionCoordinate] = []
        var next: String?
        let labels = [view.label] + path.map(\.label) + [vehicle.label]
        for index in 0...labels.count {
            let page = try await data.wizardProjection(.init(roleIndex: 0, isOnline: true,
                presentsCompletedWorkflows: false, usesDispatchCompletionScope: true, selections: selections,
                selectedOptionId: next, backtrackStage: nil, beginsWizard: index == 0))
            if let target = page.target { return target }
            selections = page.selections
            next = try #require(page.presentation.options.first { labels.contains($0.label) }?.id)
        }
        throw NavigationError.unavailable
    }
}

private enum NavigationError: Error { case unavailable, unsafeVolume, invalidWorkbook }

@MainActor
private func withInspection<T>(_ b: Booking, run: @MainActor (WorkerSession, LocalDataWizardTarget) async throws -> T) async throws -> T {
    let support = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                              appropriateFor: nil, create: true)
    guard let rawHome = ProcessInfo.processInfo.environment["PROJECT_LOCAL_HOME"] else { throw NavigationError.unsafeVolume }
    let home = URL(fileURLWithPath: rawHome).resolvingSymlinksInPath().path
    guard support.resolvingSymlinksInPath().path.hasPrefix(home + "/") else { throw NavigationError.unsafeVolume }
    let scope = LocalDataStorageScope(accountIssuer: "fixture", accountSubject: "worker", tenant: UUID().uuidString)
    let paths = LocalDataAccountPaths(applicationSupport: support, subject: scope.accountSubject,
                                      tenant: scope.tenant, configurationOwner: try scope.configurationOwner)
    let client = WorkerLocalDataClient.live(scope: scope)
    defer {
        try? FileManager.default.removeItem(at: paths.database.deletingLastPathComponent())
        try? FileManager.default.removeItem(at: paths.tenantDirectory)
    }
    let worker = WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0, localData: client)
    return try await run(worker, b.open(client))
}

// The local wizard issues an initialization target. No external service is
// involved. Fail any unexpected outbound calls at the transport seam.
private let disconnected = WorkerRemoteClient(
    observeWorkflows: { _ in throw NavigationError.unavailable },
    renewObservation: { _, _ in throw NavigationError.unavailable },
    requestContributionHistory: { _ in throw NavigationError.unavailable },
    forkWorkflow: { _, _ in throw NavigationError.unavailable },
    publishWorkflowPrefix: { _, _ in throw NavigationError.unavailable },
    deliverWorkSync: { _, _, _ in throw NavigationError.unavailable },
    deliverSignOff: { _, _ in throw NavigationError.unavailable },
    deliverPhoto: { _, _ in throw NavigationError.unavailable },
    requestInformation: { _, _ in throw NavigationError.unavailable })

enum CheckoutEvent: Sendable { case appear, online, offline, retry }
struct CheckoutInput: Sendable {
    let offer: Booking
    let online: Bool
    let events: [CheckoutEvent]
}

struct CheckoutResult: Encodable, Sendable {
    let navigator: String
    let ready: Bool
    let issue: String
    let results: Int
    let local, requests: [String]
    let signOff: [Bool]
    let decisions: [String]
}

@MainActor
func checkout(_ input: CheckoutInput) async throws -> CheckoutResult {
    try await withInspection(input.offer) { worker, target in
        let results = LockIsolated(0)
        let state = WorkSurfaceFeature.State(session: worker, presentationToken: 1, target: target, isOnline: input.online)
        let store = StoreOf<WorkSurfaceFeature>(initialState: state) {
            WorkSurfaceFeature()
            Reduce { _, event in
                switch event {
                case .initialProjectionCompleted, .loadingFailed: results.withValue { $0 += 1 }
                default: break
                }
                return .none
            }
        } withDependencies: {
            $0.workerRemote = disconnected
        }
        for event in input.events {
            switch event {
            case .appear: await store.send(.appeared).finish()
            case .retry: await store.send(.retryTapped).finish()
            case .online: await store.send(.connectivityChanged(true)).finish()
            case .offline: await store.send(.connectivityChanged(false)).finish()
            }
        }
        func alias(_ id: String) -> String { id == target.workflowId ? target.selectedNavigatorId : id }
        let local = try await worker.localData.forks().map { alias($0.identity.workflowId) }
        let requests = try await worker.localData.requestedWorkflowIds().map(alias)
        let ready = store.ready
        let signOff = ready.map { [$0.projected.signOff.visible, $0.projected.signOff.readOnly] } ?? []
        let decisions = ready?.projected.affordances.values.flatMap { $0.controls.map(\.rawValue) } ?? []
        return CheckoutResult(navigator: ready?.selectedNavigatorID ?? store.loading?.target.selectedNavigatorId ?? "",
            ready: ready != nil, issue: store.loading?.issue ?? "", results: results.value,
            local: local, requests: requests, signOff: signOff, decisions: decisions)
    }
}

enum RecipientReply: Sendable {
    case completed, cancelled, fileUnavailable, presentationUnavailable

    var outcome: WorkbookShareResult {
        switch self {
        case .completed: .completed
        case .cancelled: .cancelled
        case .fileUnavailable: .fileUnavailable
        case .presentationUnavailable: .presentationUnavailable
        }
    }
}
struct Attempt: Sendable {
    let taps: Int
    let reply: RecipientReply
}
struct ShareInput: Sendable {
    let offer: Booking
    let opened, online: Bool
    let steps: [Attempt]
}
struct ShareResult: Encodable, Sendable {
    var paths = [String](), views = [String](), formats = [String](), disclosures = [String]()
    var busy = [Bool](), earlier = [String](), settled = [Bool](), errors = [String]()

    // The pinned writer uses stored ZIP entries and shared strings. Resolve
    // the metadata cells in the delivered worksheet, never from the input.
    mutating func observe(_ request: WorkbookShareRequest) throws {
        let source = String(decoding: request.workbook, as: UTF8.self)
        func xml(_ name: String) throws -> XMLDocument {
            guard let root = source.range(of: "<" + name + " "),
                  let end = source.range(of: "</" + name + ">", range: root.upperBound..<source.endIndex)
                else { throw NavigationError.invalidWorkbook }
            return try XMLDocument(xmlString: String(source[root.lowerBound..<end.upperBound]))
        }
        let texts = try xml("sst").nodes(forXPath: "//*[local-name()='si']")
        let sheet = try xml("worksheet")
        func cell(_ address: String) throws -> String {
            let refs = try sheet.nodes(forXPath: "//*[local-name()='c' and @r='\(address)']/*[local-name()='v']")
            guard refs.count == 1, let raw = refs.first?.stringValue, let index = Int(raw),
                  texts.indices.contains(index), let text = texts[index].stringValue
                else { throw NavigationError.invalidWorkbook }
            return text
        }
        paths.append(try cell("B3"))
        views.append(try cell("B4"))
        disclosures.append(try cell("B6"))
        formats.append(request.format.pathExtension)
    }
}

@MainActor
func share(_ input: ShareInput) async throws -> ShareResult {
    try await withInspection(input.offer) { worker, target in
        let receiver = LockIsolated<[WorkbookShareRequest]>([])
        let response = LockIsolated<WorkbookShareResult>(.cancelled)
        let state = WorkSurfaceFeature.State(session: worker, presentationToken: 1, target: target, isOnline: true)
        let store = StoreOf<WorkSurfaceFeature>(initialState: state) {
            WorkSurfaceFeature()
        } withDependencies: {
            $0.workerRemote = disconnected
            $0.workbookSharing = WorkbookSharingClient { request in
                receiver.withValue { $0.append(request) }
                return response.value
            }
        }
        if input.opened { await store.send(.appeared).finish() }
        if !input.online { await store.send(.connectivityChanged(false)).finish() }
        var result = ShareResult()
        for step in input.steps {
            response.setValue(step.reply.outcome)
            let tasks = (0..<step.taps).map { _ in store.send(.exportTapped(.spreadsheet)) }
            result.busy.append(store.exportInProgress)
            result.earlier.append(store.exportFailure ?? "")
            for task in tasks { await task.finish() }
            result.settled.append(store.exportInProgress)
            result.errors.append(store.exportFailure ?? "")
        }
        for request in receiver.value { try result.observe(request) }
        return result
    }
}
struct LocalRow: Sendable {
    let entry: Entry
    let saved: [String]

    var record: LocalDataWorkHistoryEntry {
        entry.delivery(entry.closed ? .completed : .availableOffline, saved: saved)
    }
}
enum CleanupGesture: Sendable { case reveal, select, cancel, confirm }
struct CleanupInput: Sendable {
    let initial: [LocalRow]
    let replacement: [LocalRow]?
    let delivered: [LocalRow]
    let gesture: CleanupGesture
    let fault, query: String
}
struct CleanupAddress: Encodable, Sendable {
    let workflow: String
    let closed: Bool
}
struct CleanupRow: Encodable, Sendable {
    let title: String
    let closed, drafts: Bool
}
struct CleanupResult: Encodable, Sendable {
    let menu: [String]
    let fullSwipe, immediate: Bool
    let prompt: [String]
    let chosen: [CleanupAddress]
    let before: Int
    let calls: [CleanupAddress]
    let reloads: Int
    let remaining: [CleanupRow]
    let issue, loadIssue: String
}

private func localHistory(_ supplied: [LocalRow]) -> LocalDataWorkHistory {
    LocalDataWorkHistory(availableOffline: supplied.filter { !$0.entry.closed }.map(\.record),
        availableOnline: [], completed: supplied.filter { $0.entry.closed }.map(\.record))
}

@MainActor
func removeHistory(_ input: CleanupInput) async throws -> CleanupResult {
    let scope = LocalDataStorageScope(accountIssuer: "fixture", accountSubject: "worker", tenant: UUID().uuidString)
    let requests = LockIsolated<[CleanupAddress]>([])
    let deliveries = LockIsolated(0)
    var client = WorkerLocalDataClient.live(scope: scope)
    client.close = { request in
        requests.withValue { $0.append(CleanupAddress(workflow: request.workflowId, closed: request.closedHistory)) }
        if !input.fault.isEmpty {
            throw NSError(domain: "local-history", code: 1, userInfo: [NSLocalizedDescriptionKey: input.fault])
        }
    }
    client.history = { _ in
        deliveries.withValue { $0 += 1 }
        return localHistory(input.delivered)
    }
    let worker = WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0, localData: client)
    let store = StoreOf<WorkHistoryFeature>(initialState: .init(session: worker)) {
        WorkHistoryFeature()
    } withDependencies: {
        $0.workerRemote = disconnected
    }
    await store.send(.loaded(localHistory(input.initial))).finish()
    var pane = FrozenHistoryFilters(presentation: WorkHistoryPresentationMapping.presentation(for: store.state))
    pane.query = input.query
    let ids = input.initial.map { WorkHistoryPresentationMapping.rowID($0.record) }
    let selected = try #require(ids.first)
    let choices = pane.sections.availableOffline + pane.sections.availableOnline + pane.sections.completed
    let row = try #require(choices.first { $0.id == selected })
    var effects: [StoreTask] = []
    let actions = FrozenHistoryCleanup { event in effects.append(store.send(event)) }
    defer { actions.options.removeAll() }
    actions.reveal(row)
    let menu = actions.options.map(\.title)
    let immediate = actions.cleanup != nil
    if input.gesture != .reveal {
        try #require(actions.options.first).perform()
    }
    let before = effects.count
    let notice = actions.cleanup.map(actions.alert)
    let prompt = notice.map { [$0.title, $0.message, $0.primaryButton.title] } ?? []
    var chosen: [CleanupAddress] = []
    if let captured = actions.cleanup {
        let index = try #require(ids.firstIndex(of: captured.id))
        let target = input.initial[index].record
        chosen.append(CleanupAddress(workflow: target.workflowId, closed: target.isTerminal))
    }
    if let replacement = input.replacement {
        await store.send(.loaded(localHistory(replacement))).finish()
    }
    switch input.gesture {
    case .confirm: try #require(notice).primaryButton.perform()
    case .cancel: try #require(notice).secondaryButton.perform()
    case .reveal, .select: break
    }
    for effect in effects { await effect.finish() }
    pane.presentation = WorkHistoryPresentationMapping.presentation(for: store.state)
    let shown = pane.sections.availableOffline + pane.sections.availableOnline + pane.completed + pane.closed
    return CleanupResult(menu: menu, fullSwipe: actions.fullSwipe, immediate: immediate, prompt: prompt,
        chosen: chosen, before: before, calls: requests.value, reloads: deliveries.value,
        remaining: shown.map { CleanupRow(title: $0.title, closed: $0.isTerminal, drafts: $0.hasSavedData) },
        issue: pane.presentation.actionIssue ?? "", loadIssue: pane.presentation.loadIssue ?? "")
}
#endif
