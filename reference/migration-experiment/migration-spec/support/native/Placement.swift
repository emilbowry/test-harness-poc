import Foundation
import ComposableArchitecture
import SwiftUI
@testable import VisarisInspectApplication
@testable import VisarisLocalData
@testable import VisarisUI

enum PlacementAdapter {
    typealias Surface = StoreOf<WorkSurfaceFeature>

    struct Point: Codable {
        let x: Double
        let y: Double
        let z: Double
        var position: NormalisedPoint { .init(x: x, y: y, z: z) }
    }

    struct Draft: Codable {
        let point: Point
        let note: String
        let severity: LocalDataSeverity
        let catalogue: [String]
        let pictures: [[UInt8]]
    }

    struct Scene: Decodable {
        struct Category: Decodable {
            let name: String
            let options: [String]
        }
        struct Finding: Decodable {
            let id: String
            let entry: String
            let point: Point
            let createdAt: String
            let note: String
            let severity: LocalDataSeverity
        }
        let project: String
        let asset: String
        let worker: String
        let opening: String
        let categories: [Category]
        let findings: [Finding]
    }
    struct Input: Decodable {
        let scene: Scene
        let draft: Draft?
        let trace: [Point]?
        let saved: String?
        let count: Int?
        let selected: String?
        let visible: String?
        let focus: String?
        let category: String?
        let reverse: Bool?
    }

    struct Movement: Encodable {
        let initial: Draft
        let preview: Point
        let restored: Draft
    }
    struct Relocation: Encodable {
        let before: Point
        let preview: Point
        let persisted: Point
        let refreshed: Point
    }
    struct Availability: Encodable {
        let initiallyOffered: Bool
        let quantity: Int?
        let offeredWithCount: Bool
        let movingWithCount: Bool
        let offeredAfterClear: Bool
        let movingAfterClear: Bool
    }
    struct Focus: Encodable {
        let initialRows: [String]
        let filteredRows: [String]
        let pins: [String]
        var waiting = false
        var initialFocus: String?
        var finalFocus: String?
        var editor: String?
    }
    struct Selection: Encodable {
        let initial: [String]
        let options: [String]
        let selected: [String]
        let cleared: [String]
    }

    // The catalogue is independent of which rows happen to be saved on this visit.
    // These are the wire fields accepted by the retained local configuration store.
    struct Catalogue: Encodable {
        struct Group: Encodable {
            struct Member: Encodable { let id: String }
            let childKind: String
            let ordered = false
            let members: [Member]
            init(_ name: String, _ ids: [String]) {
                childKind = name
                members = ids.map { Member(id: $0) }
            }
        }
        struct Entity: Encodable {
            let id: String
            let category: String
            let typeId: String?
            let nominal_id: String?
            let kind: String
            let children: [Group]
            init(_ id: String, _ kind: String, type: String? = nil, label: String? = nil, children: [Group] = []) {
                self.id = id
                self.kind = kind
                self.category = type == nil ? "type" : "term"
                self.typeId = type
                self.nominal_id = label
                self.children = children
            }
        }
        struct Capability: Encodable {
            struct Flags: Encodable { let commit = true; let propagate: Bool }
            let stage: String
            let allowsRecording: Bool
            func encode(to encoder: Encoder) throws {
                var tuple = encoder.unkeyedContainer()
                try tuple.encode(stage)
                try tuple.encode(Flags(propagate: allowsRecording))
            }
        }
        let configuration_id = String(repeating: "e", count: 64)
        let roles = ["Inspection", "Repair", "Verification"]
        let capabilities: [Capability]
        let kinds: [String]
        let views: [String] = []
        let entities: [Entity]
        let dispatchKind = "vehicle"
        let semanticNames: [[String]]
        let workerAccountCaps: [String] = []
        let photosPerWorkerPerEntity = 6

        init(_ scene: Scene) {
            let root = "depot"
            let dispatch = "vehicle"
            let stages = roles
            capabilities = stages.map { Capability(stage: $0, allowsRecording: $0 == stages.first || $0 == stages.last) }
            kinds = [root, dispatch] + scene.categories.map(\.name)
            let groups = scene.categories.map { Group($0.name, $0.options) }
            var nodes = [
                Entity("root-type", root, children: [Group(dispatch, ["asset-type"])]),
                Entity(scene.project, root, type: "root-type", children: [Group(dispatch, [scene.asset])]),
                Entity("asset-type", dispatch, children: groups),
                Entity(scene.asset, dispatch, type: "asset-type"),
            ]
            for category in scene.categories {
                for option in category.options {
                    nodes.append(Entity(option, category.name, label: option))
                }
            }
            entities = nodes
            semanticNames = (scene.categories.flatMap(\.options) + scene.categories.map(\.name) + [scene.asset]).map { [$0, $0] }
        }
    }

    @MainActor static func checkOut(_ scene: Scene, at directory: URL) async throws -> WorkerSession {
        #if LEGACY_SINGLE_ROLE
        let scope = LocalDataStorageScope(accountIssuer: "offline", accountSubject: scene.worker, tenant: scene.project)
        let paths = try LocalDataAccountPaths.applicationSupport(
            subject: scene.worker, tenant: scene.project, configurationOwner: scope.configurationOwner)
        guard let home = ProcessInfo.processInfo.environment["PROJECT_LOCAL_HOME"],
              paths.database.resolvingSymlinksInPath().path.hasPrefix(URL(filePath: home).resolvingSymlinksInPath().path + "/")
        else { throw NativeBlocked("The database is outside the temporary Worker home") }
        let key = try LocalDataEncryptionKeyStore().key(account: paths.keyAccount)
        #else
        let scope = LocalDataStorageScope(accountIssuer: "offline", accountSubject: scene.worker,
                                          tenant: scene.project, roleIndex: 0)
        let paths = LocalDataAccountPaths(applicationSupport: directory, issuer: scope.accountIssuer,
            subject: scope.accountSubject, tenant: scope.tenant, roleIndex: scope.roleIndex)
        let key = Data(repeating: 87, count: 32)
        #endif
        let catalogue = Catalogue(scene)
        let payload = String(decoding: try JSONEncoder().encode(catalogue), as: UTF8.self)
        let configuration = LocalDataConfigurationStore(documents: paths.configurationDocuments, cache: paths.cachedConfiguration)
        _ = try configuration.put([.init(configurationId: catalogue.configuration_id, payload: payload)])
        #if LEGACY_SINGLE_ROLE
        _ = try LocalDataRuntime(paths: paths)
        #else
        let interpreter = try LocalDataRuntime(paths: paths, key: key)
        #endif
        // Establish an already checked-out offline visit. Every finding below is
        // then created through the ordinary local editor operation.
        let database = try LocalDataSQLiteConnection(url: paths.database, key: key)
        let open: [LocalDataSQLiteStatement] = [
            .init(sql: "INSERT INTO workflow VALUES (:asset, :config)",
                  parameters: ["asset": .text(scene.asset), "config": .text(catalogue.configuration_id)]),
            .init(sql: #"INSERT INTO node VALUES (1,:asset,:asset,NULL,'medium','"n/a"',NULL)"#,
                  parameters: ["asset": .text(scene.asset)]),
            .init(sql: #"INSERT INTO node VALUES (2,:asset,:root,NULL,'medium','"n/a"',NULL)"#,
                  parameters: ["asset": .text(scene.asset), "root": .text(scene.project)]),
            .init(sql: "INSERT INTO entity_tree VALUES (2,1)", parameters: [:]),
            .init(sql: "INSERT INTO datum VALUES ('opening', NULL, :at, 'service', 0, 'service')",
                  parameters: ["at": .text(scene.opening)]),
            .init(sql: "INSERT INTO holding VALUES (2,'opening')", parameters: [:]),
            .init(sql: "INSERT INTO member VALUES (:asset,:subject)",
                  parameters: ["asset": .text(scene.asset), "subject": .text(scene.worker)]),
        ]
        _ = try database.execute(.init(statements: open))
        #if LEGACY_SINGLE_ROLE
        let session = WorkerSession(subject: scene.worker, projectID: scene.project, roleIndex: 0, localData: .live(scope: scope))
        #else
        let session = WorkerSession(localData: .live(scope: scope, runtime: WorkerLocalRuntime(interpreter: interpreter)))
        #endif
        for finding in scene.findings {
            let p = finding.point
            let request = LocalDataEditorCreateInput(
                workflowId: scene.asset, roleIndex: session.roleIndex, parentNode: scene.asset,
                catalogueSelections: [finding.entry], nodeIDs: [[finding.id]], location: .coordinates(p.x, p.y, p.z),
                severity: finding.severity, content: .init(note: finding.note, photos: [], createdAt: finding.createdAt))
            #if LEGACY_SINGLE_ROLE
            try await session.localData.editorCreate(request)
            #else
            let result = try await session.localData.editorCreate(request)
            if !result.created { throw NativeFailure("Unable to save the initial finding " + finding.id) }
            #endif
        }
        return session
    }

    @MainActor static func surface(_ session: WorkerSession, _ scene: Scene) async throws -> Surface {
        let record = LocalForkRecord(identity: session.identity(workflowId: scene.asset))
        let projected = try await WorkSurfaceFeature.prepare(
            session: session, record: record, selectedNavigatorID: scene.asset)
        let state = WorkSurfaceFeature.State(session: session, presentationToken: 1, record: record,
            selectedNavigatorID: scene.asset, projected: projected, isOnline: false)
        #if LEGACY_SINGLE_ROLE
        return Store(initialState: state) { WorkSurfaceFeature() }
        #else
        return Store(initialState: state) { WorkSurfaceFeature() } withDependencies: {
            $0.workerEffects = SessionEffects()
        }
        #endif
    }

    @MainActor static func displayed(_ store: Surface) -> WorkSurfaceContent {
        #if LEGACY_SINGLE_ROLE
        WorkSurfacePresentationMapping.screen(for: store.state, colorScheme: .light).content
        #else
        WorkSurfacePresentationMapping.screen(for: store.state, colorScheme: .light,
            onMoveAction: { action in store.send(action) }).content
        #endif
    }
    #if !LEGACY_SINGLE_ROLE
    @MainActor static func arrive(_ message: String, _ available: () -> Bool) async throws {
        let deadline = ContinuousClock.now.advanced(by: .seconds(4))
        while !available() {
            guard ContinuousClock.now < deadline else { throw NativeFailure(message) }
            try await Task.sleep(for: .milliseconds(5))
        }
    }

    static func coordinates(_ value: LocalDataLocation) throws -> Point {
        guard case let .coordinates(x, y, z) = value else { throw NativeFailure("No coordinates on the finding") }
        return Point(x: x, y: y, z: z)
    }
    @MainActor static func draft(_ store: Surface) throws -> Draft {
        guard let editor = store.editor, let severity = editor.severity else {
            throw NativeFailure("No editable finding with a severity")
        }
        let value = editor.mode.isCreate ? editor.mode.location : editor.presentation?.location ?? .notApplicable
        return Draft(point: try coordinates(value), note: editor.notesText, severity: severity,
            catalogue: editor.catalogueSelections, pictures: editor.draftPhotos.map { $0.bytes.bytes })
    }

    @MainActor static func edit(_ store: Surface, _ input: Input) async throws {
        guard let values = input.draft else { throw NativeFailure("Missing draft for placement") }
        if let id = input.saved {
            store.send(.pinSelected(id))
        } else {
            store.send(.creationRequested(input.scene.asset, values.point.position))
        }
        try await arrive("The inspection role could not open the finding editor") { store.editor != nil }
        await store.send(.editor(.presented(.appeared))).finish()
        for (level, entry) in values.catalogue.enumerated() {
            await store.send(.editor(.presented(.catalogueSelected(level, entry)))).finish()
        }
        store.send(.editor(.presented(.notesChanged(values.note))))
        await store.send(.editor(.presented(.severitySelected(values.severity.rawValue)))).finish()
        for picture in values.pictures {
            await store.send(.editor(.presented(.photoCaptured(Data(picture))))).finish()
        }
    }

    @MainActor static func moveOffered(_ store: Surface) -> Bool {
        guard let editor = store.editor else { return false }
        return EditorPresentationMapping.location(editor, grid: displayed(store).train.gridDimensions,
            workSurfaceAllowsMove: store.state.allowsLocationMove(for: editor))?.allowsMove == true
    }

    @MainActor static func count(_ store: Surface, _ value: Int) throws -> Availability {
        let initially = moveOffered(store)
        store.send(.editor(.presented(.quantityChanged(value))))
        let entered = store.editor?.quantity
        let availability = moveOffered(store)
        store.send(.editor(.presented(.moveLocationTapped(store.editor?.locationMoveID))))
        let moved = store.locationMove != nil
        guard store.editor != nil else {
            throw NativeFailure("The editor left the counted draft on a move request")
        }
        store.send(.editor(.presented(.quantityChanged(nil))))
        let cleared = moveOffered(store)
        store.send(.editor(.presented(.moveLocationTapped(store.editor?.locationMoveID))))
        return Availability(initiallyOffered: initially, quantity: entered, offeredWithCount: availability,
            movingWithCount: moved, offeredAfterClear: cleared, movingAfterClear: store.locationMove != nil)
    }

    @MainActor static func drag(_ store: Surface, _ input: Input, confirm: Bool) async throws -> Point {
        guard let trace = input.trace else { throw NativeFailure("Missing drag path") }
        store.send(.editor(.presented(.moveLocationTapped(store.editor?.locationMoveID))))
        guard let move = displayed(store).train.locationMove else { throw NativeFailure("No move preview") }
        store.send(.locationMovePanelDismissed(move.id))
        for point in trace {
            displayed(store).train.locationMove?.previewChanged(point.position)
        }
        guard let preview = displayed(store).train.locationMove else { throw NativeFailure("Preview disappeared") }
        let p = preview.point
        preview.finish(confirm)
        try await arrive("Move did not settle") { store.locationMove == nil && !store.isProjecting }
        return Point(x: p.x, y: p.y, z: p.z)
    }

    @MainActor static func savedMove(_ store: Surface, _ input: Input, _ session: WorkerSession) async throws -> Relocation {
        guard let id = input.saved else { throw NativeFailure("Missing saved position") }
        let before = try draft(store).point
        let preview = try await drag(store, input, confirm: true)
        // Read the location back through the repository independently of the
        // pin displayed by the refreshed Work Surface.
        let record = try await session.localData.editorPresentation(.init(workflowId: input.scene.asset,
            roleIndex: session.roleIndex, node: id, draft: nil, nativeSelections: nil))
        guard let pin = displayed(store).train.pins.first(where: { $0.id == id }) else {
            throw NativeFailure("The moved finding has no pin")
        }
        return Relocation(before: before, preview: preview, persisted: try coordinates(record.location),
                          refreshed: Point(x: pin.x, y: pin.y, z: pin.z))
    }

    // Suspension is at the repository response, after real projection. The
    // application owns cancellation and the decision to show an editor.
    actor Lookup {
        private var enabled = false
        private(set) var pending = false
        private var continuation: CheckedContinuation<Void, Never>?
        func arm() { enabled = true }
        func pause() async {
            guard enabled else { return }
            enabled = false
            pending = true
            await withCheckedContinuation { continuation = $0 }
        }
        func resume() {
            pending = false
            continuation?.resume()
            continuation = nil
        }
    }
    @MainActor static func choosePin(_ session: WorkerSession, _ input: Input) async throws -> Focus {
        guard let target = input.selected, let visible = input.visible else { throw NativeFailure("Missing pin choice") }
        let gate = Lookup()
        var client = session.localData
        let project = client.workSurface
        client.workSurface = { query in
            let result = try await project(query)
            await gate.pause()
            return result
        }
        let store = try await surface(WorkerSession(localData: client), input.scene)
        let initial = displayed(store)
        guard let location = initial.train.pins.first(where: { $0.id == visible }),
              let grid = initial.train.gridDimensions.square(at: .init(x: location.x, y: location.y)),
              let menu = initial.filterBar.menus.first(where: { $0.id == "grid" }),
              let option = menu.options.first(where: { $0.id == String(grid.number) })
        else { throw NativeFailure("The retained finding has no available grid filter") }
        await store.send(.filterSelectionChanged(menu.id, [option.id])).finish()
        let filtered = displayed(store)
        var result = Focus(initialRows: initial.rows.map(\.id), filteredRows: filtered.rows.map(\.id),
                           pins: filtered.train.pins.map(\.id))
        if let focus = input.focus {
            await gate.arm()
            let lookup = store.send(.pinSelected(target))
            let deadline = ContinuousClock.now.advanced(by: .seconds(4))
            while !(await gate.pending) && store.editor == nil && ContinuousClock.now < deadline {
                try await Task.sleep(for: .milliseconds(5))
            }
            result.waiting = await gate.pending
            guard result.waiting else {
                throw NativeFailure("No pending lookup for the filtered pin")
            }
            if focus == "filter" {
                store.send(.menuPresentationChanged(.filter(menu.id), true))
            } else {
                store.send(.rowSelected(visible))
            }
            func selection() -> String? {
                if let id = store.editor?.item?.id { return id }
                return store.presentedMenu == .filter(menu.id) ? "filter" : nil
            }
            result.initialFocus = selection()
            await gate.resume()
            await lookup.finish()
            result.finalFocus = selection()
        } else {
            store.send(.pinSelected(target))
            try await arrive("The filtered pin did not open an editor") { store.editor != nil }
        }
        result.editor = store.editor?.item?.id
        return result
    }

    @MainActor final class MenuSelection {
        var value: Set<String>
        init(_ value: Set<String>) { self.value = value }
    }

    #endif

    @MainActor static func selections(_ store: Surface, _ input: Input) async throws -> Selection {
        let content = displayed(store)
        guard let menu = content.filterBar.menus.first(where: { $0.title == input.category }) else {
            let available = content.filterBar.menus.map(\.title).joined(separator: ", ")
            throw NativeFailure("No filter for " + (input.category ?? "the configured kind") + ". Available filters were " + available)
        }
        let options = menu.options.map(\.selectOption)
        let choices = input.reverse == true ? Array(options.reversed()) : options
        #if LEGACY_SINGLE_ROLE
        func currentMenu() throws -> WorkSurfaceFilterMenu {
            guard let current = displayed(store).filterBar.menus.first(where: { $0.id == menu.id }) else {
                throw NativeFailure("The filter disappeared during selection")
            }
            return current
        }
        for choice in choices {
            let next = try FilterControl.press("option_" + choice.value, on: currentMenu())
            await store.send(.filterSelectionChanged(menu.id, next)).finish()
        }
        let selected = displayed(store).rows.map(\.id)
        let reset = try FilterControl.press("clear", on: currentMenu())
        await store.send(.filterSelectionChanged(menu.id, reset)).finish()
        #else
        let selection = MenuSelection(menu.selected)
        let panel = MultiSelectPanel(options: options,
            selected: Binding(get: { selection.value }, set: { selection.value = $0 }),
            selectionMode: menu.selectionMode, searchPrompt: menu.title, testId: menu.id)
        store.send(.menuPresentationChanged(.filter(menu.id), true))
        for option in choices {
            panel.toggle(option)
            await store.send(.filterSelectionChanged(menu.id, selection.value)).finish()
            if let current = displayed(store).filterBar.menus.first(where: { $0.id == menu.id }) {
                selection.value = current.selected
            }
        }
        let selected = displayed(store).rows.map(\.id)
        panel.clearSelection()
        await store.send(.filterSelectionChanged(menu.id, selection.value)).finish()
        #endif
        return Selection(initial: content.rows.map(\.id), options: menu.options.map(\.label),
                         selected: selected, cleared: displayed(store).rows.map(\.id))
    }

    @MainActor static func observe(_ name: String, _ input: Data) async throws -> Data {
        let request = try JSONDecoder().decode(Input.self, from: input)
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        let session = try await checkOut(request.scene, at: directory)
        let encode = JSONEncoder()
        #if LEGACY_SINGLE_ROLE
        guard name == "Select every option of a partial filter" else { throw NativeFailure("Unexpected menu operation") }
        let store = try await surface(session, request.scene)
        return try encode.encode(await selections(store, request))
        #else
        switch name {
        case "Open a filtered finding from the diagram", "Change focus while resolving a filtered pin":
            return try encode.encode(await choosePin(session, request))
        case "Select every option of a partial filter":
            let store = try await surface(session, request.scene)
            return try encode.encode(await selections(store, request))
        default:
            let store = try await surface(session, request.scene)
            try await edit(store, request)
            switch name {
            case "Alternate between quantity and position":
                guard let value = request.count else { throw NativeFailure("Missing quantity") }
                return try encode.encode(count(store, value))
            case "Confirm a saved location":
                return try encode.encode(await savedMove(store, request, session))
            case "Drag a draft finding", "Cancel a preview":
                let before = try draft(store)
                let point = try await drag(store, request, confirm: name == "Drag a draft finding")
                return try encode.encode(Movement(initial: before, preview: point, restored: draft(store)))
            default:
                throw NativeFailure("Unknown Work Surface operation " + name)
            }
        }
        #endif
    }
}
