import Foundation
import ComposableArchitecture
import CryptoKit
import Synchronization
import VisarisContracts
@testable import VisarisLocalData
@testable import VisarisInspectApplication

enum TemplatesAdapter {
    struct Point: Codable, Sendable { let x, y, z: Double }
    struct Reference: Decodable, Sendable {
        let id, baseline, guidance, target: String
        let photos: [Data]
    }
    struct Input: Decodable, Sendable {
        let project, unit, vehicle, sibling, area, alternative: String
        let opening, nextOpening, openedAt, observedAt: String
        let receipt, replacement: InspectionTemplateReceipt
        let references: [Reference]
        let selected: String
        let catalogue: [String]
        let evidence: Data
        let changeInspection: Bool?
        let location: Point?
        let taps, visibleCell: Int?
        let change, refresh: String?
    }

    struct Request: Encodable {
        struct Item: Encodable { let baseline, guidance: String }
        let project, pin: String
        let path: [String]
        let views: [String: String]
        let items: [Item]
    }
    struct Publication: Encodable {
        let preparedPin: String
        let calls: [Request]
        let receipt: InspectionTemplateReceipt?
        let refreshes: Int
        let canRetry: Bool
        let retained: [String]
        let nextVehicle: String?
        let nextDraft: [String]
    }
    struct OfflineRow: Encodable { let id, guidance: String; let photos: [Data] }
    struct Editor: Encodable {
        let neededPoint: Bool
        let text: String
        let target: String?
        let position: Point?
    }
    struct Save: Encodable { let wasReady, refreshed: Bool; let saved: [Point] }
    struct Progress: Encodable {
        let before, after, offered: [String]
        let opening, version: String
    }
    struct Filter: Encodable { let before, after: Int; let offered: [String] }

    static func need<T>(_ value: T?, _ description: String) throws -> T {
        guard let value else { throw NativeFailure(description) }
        return value
    }

    // A transport local to this process. Every URL is handled here, including
    // media requests, with no fallback to the system connection handler.
    final class Network: URLProtocol, @unchecked Sendable {
        struct Traffic: Sendable {
            var posts: [(String, Data)] = []
            var failures = 0
            var receipt = Data()
            var manifest = Data()
            var response = 200
            var media: [String: Data] = [:]
            var reads = 0
            var refreshes = 0
        }
        static let traffic = Mutex(Traffic())

        override class func canInit(with request: URLRequest) -> Bool { true }
        override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
        override func stopLoading() {}

        private func body() -> Data {
            if let bytes = request.httpBody { return bytes }
            guard let stream = request.httpBodyStream else { return Data() }
            stream.open()
            defer { stream.close() }
            var data = Data()
            var buffer = [UInt8](repeating: 0, count: 2048)
            while true {
                let n = stream.read(&buffer, maxLength: buffer.count)
                if n <= 0 { return data }
                data.append(contentsOf: buffer.prefix(n))
            }
        }

        override func startLoading() {
            guard let url = request.url else { client?.urlProtocol(self, didFailWithError: URLError(.badURL)); return }
            let bytes = body()
            let method = request.httpMethod
            let (status, data) = Self.traffic.withLock { log -> (Int, Data) in
                if url.host == "media.example.test" {
                    guard let file = log.media[url.lastPathComponent] else { return (404, Data()) }
                    return (200, file)
                }
                if method == "POST", url.lastPathComponent == "inspection-templates" {
                    log.posts.append((url.deletingLastPathComponent().lastPathComponent, bytes))
                    if log.failures > 0 { log.failures -= 1; return (503, Data()) }
                    return (200, log.receipt)
                }
                if method == "GET", url.lastPathComponent == "inspection-templates" {
                    log.reads += 1
                    return (log.response, log.manifest)
                }
                return (404, Data())
            }
            guard let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "application/json"]) else {
                client?.urlProtocol(self, didFailWithError: URLError(.badServerResponse))
                return
            }
            client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
            client?.urlProtocol(self, didLoad: data)
            client?.urlProtocolDidFinishLoading(self)
        }
    }

    // Only the local configuration delivery and the external membership,
    // opening and version facts are supplied. The app derives and persists the
    // pinned inspection using its normal wizard, local runtime and SQLCipher.
    @MainActor final class Environment {
        let input: Input
        let directory: URL
        let paths: LocalDataAccountPaths
        let scope: LocalDataStorageScope
        let transport: URLSession
        let gateway: InspectionTemplateClient.Remote
        let key = Data((0..<32).map { _ in UInt8.random(in: 0...255) })

        init(_ input: Input, directory: URL) throws {
            self.input = input
            self.directory = directory
            let author = input.receipt.author
            paths = LocalDataAccountPaths(applicationSupport: directory, issuer: author.issuer,
                subject: author.subject, tenant: input.project, roleIndex: 0)
            scope = LocalDataStorageScope(accountIssuer: author.issuer, accountSubject: author.subject,
                tenant: input.project, roleIndex: 0)
            let configuration = URLSessionConfiguration.ephemeral
            configuration.protocolClasses = [Network.self]
            configuration.urlCache = nil
            let session = URLSession(configuration: configuration)
            transport = session
            let url = try need(URL(string: "https://templates.example.test"), "Invalid local endpoint")
            gateway = { _ in ContractHTTPClient(baseURL: url, transport: session) { "offline" } }
            let receipt = try JSONEncoder().encode(input.receipt)
            Network.traffic.withLock { $0 = .init(failures: input.changeInspection == nil ? 0 : 1, receipt: receipt) }
        }

        func runtime() throws -> LocalDataRuntime { try LocalDataRuntime(paths: paths, key: key) }
        func session() throws -> WorkerSession {
            let engine = try WorkerLocalRuntime(interpreter: runtime())
            return WorkerSession(localData: .live(scope: scope, runtime: engine))
        }
        func wire(_ object: [String: Any]) throws -> String {
            String(decoding: try JSONSerialization.data(withJSONObject: object), as: UTF8.self)
        }

        func delivery() throws -> String {
            typealias Object = [String: Any]
            func children(_ kind: String, _ ids: [String], ordered: Bool = true) -> [Object] {
                [["childKind": kind, "ordered": ordered, "members": ids.map { ["id": $0] }]]
            }
            func term(_ id: String, _ kind: String, _ next: [Object] = []) -> Object {
                ["id": id, "category": "term", "nominal_id": id, "typeId": kind + "Type",
                 "kind": kind, "children": next]
            }
            let hierarchy = ["Project", "Unit", "Car", "Area"]
            var entities: [Object] = hierarchy.map { kind in
                ["id": kind + "Type", "category": "type", "kind": kind,
                 "children": kind == "Car" ? children("Defect", input.catalogue, ordered: false) : []]
            }
            entities += input.catalogue.map { id in
                ["id": id, "category": "type", "kind": "Defect", "nominal_id": id, "children": []]
            }
            entities += [term(input.project, "Project", children("Unit", [input.unit])),
                         term(input.unit, "Unit", children("Car", [input.vehicle, input.sibling])),
                         term(input.vehicle, "Car"), term(input.sibling, "Car"),
                         term(input.area, "Area"), term(input.alternative, "Area")]
            let values = [input.area, input.alternative].map { ["id": $0] }
            let content: Object = [
                "entryId": input.project, "kinds": hierarchy + ["Defect"], "entities": entities,
                "views": [["id": "Area", "values": values] as Object],
                "semanticNames": [input.vehicle, input.sibling, input.unit, input.project].map { [$0, $0] },
                "workConfigurations": [], "entryViewDomains": [[]] as [[String]],
                "constituentIndices": [
                    ["parentTypeId": "ProjectType", "childTypeId": "UnitType", "index": 0] as Object,
                    ["parentTypeId": "UnitType", "childTypeId": "CarType", "index": 0] as Object,
                ],
            ]
            let roles = ["inspect", "repair"]
            let capabilities: [[Any]] = roles.map { [$0, ["commit": true, "propagate": true]] }
            let policy: Object = ["roles": roles, "capabilities": capabilities, "dispatchKind": "Car",
                                  "workerAccountCaps": [], "photosPerWorkerPerEntity": 2]
            return try wire(["publicationId": "configuration", "configuration": content, "projectPolicy": policy])
        }

        func open(_ runtime: LocalDataRuntime, vehicle: String) async throws -> LocalDataWizardTarget {
            var selected: String?
            var selections: [LocalDataWizardSelectionCoordinate] = []
            for step in 0..<16 {
                let page = try await runtime.wizardProjection(.init(
                    roleIndex: 0, isOnline: true, presentsCompletedWorkflows: false,
                    usesDispatchCompletionScope: false, selections: selections, selectedOptionId: selected,
                    backtrackStage: nil, beginsWizard: step == 0))
                if let target = page.target {
                    guard case let .initialization(payload) = target.action,
                          var acquisition = try JSONSerialization.jsonObject(with: Data(payload.utf8)) as? [String: Any],
                          var workflow = acquisition["workflow"] as? [String: Any]
                    else { throw NativeFailure("No new inspection available for " + vehicle) }
                    let actor = scope.accountSubject
                    let opening: [String: Any] = ["id": input.opening, "createdAt": input.openedAt,
                        "createdBy": actor, "witness": actor, "delta": 0, "photos": [], "note": NSNull()]
                    workflow["datums"] = [opening]
                    workflow["holdings"] = [["node": input.project, "datum": input.opening]]
                    workflow["members"] = [actor]
                    acquisition["workflow"] = workflow
                    let body = try wire(acquisition)
                    _ = try await runtime.admitWorkflow(.init(workflowId: target.workflowId, body: body,
                        forkRequest: target.forkRequest))
                    return target
                }
                selections = page.selections
                let options = page.presentation.options
                selected = try need((options.first { $0.label == input.area || $0.label == vehicle }
                    ?? options.first)?.id, "No wizard option to reach " + vehicle)
            }
            throw NativeFailure("Wizard did not reach the inspection")
        }

        func state(_ target: LocalDataWizardTarget, session: WorkerSession) async throws -> WorkSurfaceFeature.State {
            let record = LocalForkRecord(identity: session.identity(workflowId: target.workflowId))
            let projected = try await WorkSurfaceFeature.prepare(session: session, record: record,
                selectedNavigatorID: target.selectedNavigatorId)
            return .init(session: session, presentationToken: 1, record: record,
                selectedNavigatorID: target.selectedNavigatorId, projected: projected, isOnline: false)
        }

        func publish(_ target: LocalDataWizardTarget) async throws -> Publication {
            let session = try session()
            let subject = scope.accountSubject
            let grant: [String: Any] = ["subject": subject, "tenant": scope.tenant, "roles": ["worker:0"]]
            let authority: [String: Any] = ["kind": "tenant", "memberships": [grant]]
            let accountBody = try wire(["authority": authority, "issuer": scope.accountIssuer, "subject": subject,
                "username": subject, "displayName": subject, "email": subject + "@example.test"])
            let account = try JSONDecoder().decode(TenantAccount.self, from: Data(accountBody.utf8))
            var workspace = WorkspaceFeature.State(authorization: .init(account: account, version: UUID()))
            var worker = WorkerFeature.State(session: session)
            worker.surface = try await state(target, session: session)
            workspace.worker = worker
            workspace.selectedID = workspace.selectionOptions.first?.id
            let client = InspectionTemplateClient.live(remote: gateway)
            let service = referenceClient()
            let store = Store(initialState: workspace) { WorkspaceFeature() } withDependencies: {
                $0.inspectionTemplateClient = client
                $0.inspectionReferences = service
                $0.workerRemote = .live(remote: { _ in throw URLError(.notConnectedToInternet) })
                $0.workspaceRoles.label = { $0 }
                $0.sessionRuntime.refreshWorkspace = { _, _ in
                    Network.traffic.withLock { $0.refreshes += 1 }
                    return nil
                }
            }
            await store.send(.destinationSelected(.settings)).finish()
            await store.send(.settings(.attachTemplateTapped)).finish()
            let draft = try need(store.templateAuthoring.presentation, "No template editor")
            let pin = try need(target.inspectionTemplate?.configurationId, "Unpinned inspection")
            // Exercise removing a draft row as well as adding and editing rows.
            let unused = try need(draft.items.first, "No initial template row")
            for reference in input.references {
                store.send(.templateAuthoring(.edit(draft.id, .addItem)))
                let row = try need(store.templateAuthoring.presentation?.items.last, "Missing template row")
                store.send(.templateAuthoring(.edit(draft.id, .baseline(row.id, reference.baseline))))
                store.send(.templateAuthoring(.edit(draft.id, .guidance(row.id, reference.guidance))))
            }
            store.send(.templateAuthoring(.edit(draft.id, .removeItem(unused.id))))
            func confirm() async {
                store.send(.templateAuthoring(.signOffTapped(draft.id)))
                await store.send(.templateAuthoring(.signOffConfirmed(draft.id))).finish()
            }
            await confirm()
            if input.changeInspection != nil { await store.send(.foreground).finish() }
            let retry = store.templateAuthoring.presentation?.canConfirm == true
            let retained = store.templateAuthoring.presentation?.items.map(\.baseline) ?? []
            if let change = input.changeInspection {
                if change {
                    await store.send(.destinationSelected(.work)).finish()
                    await store.send(.worker(.surface(.navigatorSelected(input.sibling)))).finish()
                    await store.send(.destinationSelected(.settings)).finish()
                    await store.send(.settings(.attachTemplateTapped)).finish()
                } else {
                    await confirm()
                }
            }
            let posts = Network.traffic.withLock { $0.posts }
            let calls = try posts.map { (project, payload) in
                let body = try JSONDecoder().decode(InspectionTemplatePublishRequest.self, from: payload)
                return Request(project: project, pin: body.scope.configurationId, path: body.scope.path.map(\.id),
                    views: body.scope.views,
                    items: body.items.map { .init(baseline: $0.baseline.text, guidance: $0.guidance) })
            }
            let current = store.templateAuthoring.presentation
            return .init(preparedPin: pin, calls: calls, receipt: current?.receipt,
                refreshes: Network.traffic.withLock { $0.refreshes }, canRetry: retry, retained: retained,
                nextVehicle: current?.context?.path.last?.id, nextDraft: current?.items.map(\.baseline) ?? [])
        }

        func referenceClient() -> InspectionReferenceClient {
            .live(cache: .init(applicationSupport: directory), remote: gateway, media: transport)
        }

        func serve(_ target: LocalDataWizardTarget, replacing: Bool) throws {
            struct Manifest: Encodable {
                struct Link: Encodable { let digest, url: String }
                let scope: InspectionTemplateScope
                let receipt: InspectionTemplateReceipt
                let items: [InspectionTemplateItem]
                let referenceMedia: [Link]
            }
            let context = try need(target.inspectionTemplate, "Missing reference scope")
            var media: [String: Data] = [:]
            let items = input.references.map { reference in
                let hashes = reference.photos.map { data in
                    let hash = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
                    media[hash] = data
                    return hash
                }
                return InspectionTemplateItem(id: reference.id,
                    baseline: .init(text: reference.baseline, targetEntityId: reference.target),
                    guidance: reference.guidance, referenceDigests: hashes)
            }
            let manifest = Manifest(scope: context.contractScope, receipt: replacing ? input.replacement : input.receipt,
                items: items, referenceMedia: media.keys.map { .init(digest: $0, url: "https://media.example.test/" + $0) })
            let response = try JSONEncoder().encode(["template": manifest])
            let files = media
            Network.traffic.withLock { log in log.manifest = response; log.media = files }
        }

        func retain(_ target: LocalDataWizardTarget, replacing: Bool = false) async throws {
            try serve(target, replacing: replacing)
            let lookup = try InspectionReferenceLookup(need(target.inspectionTemplate, "No lookup"))
            let result = try await referenceClient().load(session(), lookup, true) { _ in }
            guard case .usable = result else { throw NativeFailure("Cannot cache supplied template — \(result)") }
        }

        func surface(_ target: LocalDataWizardTarget) async throws -> StoreOf<WorkSurfaceFeature> {
            let session = try session()
            let initial = try await state(target, session: session)
            let client = referenceClient()
            let evidence = input.evidence
            let store = Store(initialState: initial) { WorkSurfaceFeature() } withDependencies: {
                $0.inspectionReferences = client
                $0.workerRemote = .live(remote: { _ in throw URLError(.notConnectedToInternet) })
                $0.photoCapture = .init(capture: { .captured(evidence) })
            }
            await store.send(.appeared).finish()
            return store
        }

        func offline(_ target: LocalDataWizardTarget) async throws -> [OfflineRow] {
            // Drop the service content before a fresh app session reads the cache.
            Network.traffic.withLock { $0.response = 503; $0.media.removeAll() }
            let store = try await surface(target)
            await store.send(.referencesToggled).finish()
            var rows: [OfflineRow] = []
            for visible in store.references.rows {
                await store.send(.referenceSelected(visible.id)).finish()
                let row = try need(store.referenceRow, "Reference viewer unavailable")
                rows.append(.init(id: row.item.id, guidance: row.item.guidance,
                    photos: try row.photos.map { file in
                        guard file.isFileURL else { throw NativeFailure("Reference photo is not local") }
                        return try Data(contentsOf: file)
                    }))
                let modal = try need(store.auxiliaryPresentation, "Missing reference viewer")
                await store.send(.auxiliaryPresentationDismissed(modal)).finish()
            }
            return rows
        }

        func report(_ target: LocalDataWizardTarget) async throws -> Data {
            let store = try await surface(target)
            await store.send(.referencesToggled).finish()
            let row = try need(store.references.rows.first { $0.item.id == input.selected }, "No selected reference")
            await store.send(.referenceSelected(row.id)).finish()
            guard case let .reference(selection)? = store.auxiliaryPresentation else {
                throw NativeFailure("Cannot open reference")
            }
            await store.send(.recordReferenceDefect(selection)).finish()
            let needsPoint = store.editor == nil && store.referencePlacement != nil
            let location = try need(input.location, "No observation coordinates")
            // Presenting an editor starts an effect which lasts until dismissal.
            // Wait for the placement check, keeping the editor available.
            store.send(.creationRequested(target.selectedNavigatorId,
                .init(x: location.x, y: location.y, z: location.z)))
            let deadline = ContinuousClock.now.advanced(by: .seconds(4))
            while store.editor == nil && store.referencePlacement != nil && ContinuousClock.now < deadline {
                try await Task.sleep(for: .milliseconds(5))
            }
            guard store.editor != nil else { throw NativeFailure("No editor after placement") }
            await store.send(.editor(.presented(.appeared))).finish()
            let editor = try need(store.editor, "Missing editor after presentation")
            guard let refresh = input.refresh else {
                let point = editor.positionedCreatePoint.map { Point(x: $0.x, y: $0.y, z: $0.z) }
                return try JSONEncoder().encode(Editor(neededPoint: needsPoint, text: editor.notesText,
                    target: editor.catalogueSelections.last, position: point))
            }
            await store.send(.editor(.presented(.capturePhotoTapped))).finish()
            let prepared = try need(store.editor, "Missing editor after adding evidence")
            let ready = EditorPresentationMapping.presentation(for: prepared)?.saveAction?.isEnabled == true
            let reads = Network.traffic.withLock { $0.reads }
            switch refresh {
            case "withdrawn": Network.traffic.withLock { $0.manifest = Data(#"{"template":null}"#.utf8) }
            case "unauthorized": Network.traffic.withLock { $0.response = 403 }
            case "superseded": try serve(target, replacing: true)
            default: break
            }
            await store.send(.connectivityChanged(true)).finish()
            let refreshed = Network.traffic.withLock { $0.reads > reads }
            if store.editor != nil {
                await store.send(.editor(.presented(.commit(.save)))).finish()
            }
            let after = try await state(target, session: session())
            let saved = try need(after.ready?.projected.projection.train.pins, "Could not reopen saved findings")
            return try JSONEncoder().encode(Save(wasReady: ready, refreshed: refreshed,
                saved: saved.map { Point(x: $0.x, y: $0.y, z: $0.z) }))
        }

        func inspectChecklist(_ store: StoreOf<WorkSurfaceFeature>) async throws -> (offered: [String], completed: [String]) {
            await store.send(.checklistTapped).finish()
            let id = try need(store.checklistID, "Checklist is not available")
            let rows = try need(store.references.snapshot?.rows, "No usable checklist entries")
            var offered: [String] = []
            var completed: [String] = []
            for row in rows {
                await store.send(.checklistItemSelected(id, row.id)).finish()
                guard case let .reference(selection)? = store.auxiliaryPresentation else {
                    throw NativeFailure("Cannot open checklist entry " + row.item.id)
                }
                let visible = try need(store.referenceRow, "No displayed entry")
                offered.append(visible.item.id)
                switch store.checklist.status(of: visible.item.id) {
                case .satisfactory: completed.append(visible.item.id)
                case .unchecked: break
                case .loading, .unavailable: throw NativeFailure("Checklist progress unavailable")
                }
                await store.send(.checklistItemBack(selection)).finish()
            }
            await store.send(.checklistDismissed(id)).finish()
            return (offered, completed)
        }

        func progress(_ target: LocalDataWizardTarget) async throws -> Progress {
            let store = try await surface(target)
            await store.send(.checklistTapped).finish()
            let id = try need(store.checklistID, "Checklist unavailable")
            let row = try need(store.references.snapshot?.rows.first { $0.item.id == input.selected },
                "Reference missing from checklist")
            await store.send(.checklistItemSelected(id, row.id)).finish()
            guard case let .reference(selection)? = store.auxiliaryPresentation else {
                throw NativeFailure("Checklist reference did not open")
            }
            let current = try need(store.checklist.scope, "No checklist progress scope")
            for _ in 0..<(input.taps ?? 1) {
                await store.send(.checklistMarkTapped(selection, current)).finish()
            }
            await store.send(.checklistDismissed(id)).finish()
            let before = try await inspectChecklist(store)
            if input.change == "opening" {
                let entry: [String: Any] = ["id": input.nextOpening, "delta": 0, "note": NSNull(), "photos": [],
                    "createdAt": input.observedAt, "createdBy": "workflow@visaris.system", "witness": "service"]
                let facts: [String: Any] = ["workflowId": target.workflowId, "nodes": [], "relations": [],
                    "datums": [entry], "holdings": [["node": input.project, "datum": input.nextOpening]]]
                let body = try wire(["workflows": [], "partial": [], "configurations": [], "facts": [facts]])
                _ = try await session().localData.observeWorkflows(body)
            } else if input.change == "version" {
                try await retain(target, replacing: true)
            }
            let reopened = try await surface(target)
            let after = try await inspectChecklist(reopened)
            let opening = try need(reopened.ready?.projected.inspectionOpeningID, "No active inspection")
            let version = try need(reopened.references.snapshot?.versionID, "No current template")
            return .init(before: before.completed, after: after.completed, offered: after.offered,
                opening: opening, version: version)
        }

        func filter(_ target: LocalDataWizardTarget) async throws -> Filter {
            let point = try need(input.location, "No snag position")
            let selected = try need(input.visibleCell, "No filter selection")
            let item = try need(input.catalogue.first, "No catalogue item")
            _ = try await session().localData.editorCreate(.init(workflowId: target.workflowId, roleIndex: 0,
                parentNode: target.selectedNavigatorId, catalogueSelections: [item], nodeIDs: [[UUID().uuidString]],
                location: .coordinates(point.x, point.y, point.z), severity: .medium,
                content: .init(note: item, photos: [], createdAt: input.observedAt)))
            let store = try await surface(target)
            let before = try need(store.ready?.projected.projection.workItems.count, "No active surface")
            await store.send(.filterSelectionChanged("grid", [String(selected)])).finish()
            let after = try need(store.ready?.projected.projection.workItems.count, "No filtered surface")
            let checklist = try await inspectChecklist(store)
            return .init(before: before, after: after, offered: checklist.offered)
        }
    }

    @MainActor static func observe(_ name: String, _ input: Data) async throws -> Data {
        let scenario = try JSONDecoder().decode(Input.self, from: input)
        let directory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        let environment = try Environment(scenario, directory: directory)
        defer { environment.transport.invalidateAndCancel() }
        let runtime = try environment.runtime()
        let delivery = try environment.delivery()
        _ = try await runtime.receiveConfigurationDelivery(.init(body: delivery))
        let target = try await environment.open(runtime, vehicle: scenario.vehicle)
        let encoder = JSONEncoder()
        if name == "Confirm inspection template" || name == "Retry template after temporary refresh failure" {
            if scenario.changeInspection == true { _ = try await environment.open(runtime, vehicle: scenario.sibling) }
            return try await encoder.encode(environment.publish(target))
        }
        try await environment.retain(target)
        switch name {
        case "Reopen offline guidance":
            return try await encoder.encode(environment.offline(target))
        case "Start an observed defect", "Save after reference refresh":
            return try await environment.report(target)
        case "Reopen a checked inspection", "Reopen a changed inspection":
            return try await encoder.encode(environment.progress(target))
        case "Visit every checklist entry with the snag hidden":
            return try await encoder.encode(environment.filter(target))
        default:
            throw NativeFailure("Unknown template interaction " + name)
        }
    }
}
