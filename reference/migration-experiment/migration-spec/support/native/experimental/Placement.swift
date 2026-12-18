import Foundation
import Synchronization
@testable import VisarisInspectWorker
import VisarisLocalData

enum PlacementAdapter {
    struct Scene: Decodable {
        struct Finding: Decodable {
            struct Point: Decodable {
                let x: Double
                let y: Double
                let z: Double
            }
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
        let categories: [InspectionFixture.Category]
        let findings: [Finding]
    }

    struct Input: Decodable {
        let scene: Scene
        let selected: String?
        let visible: String?
        let focus: String?
        let category: String?
        let reverse: Bool?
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

    // Drive the same surface events and screen snapshots used by both clients.
    // The scheduler can hold a production read's completion across a second
    // input, honouring cancellation before delivering any remaining responses.
    @MainActor final class Surface {
        typealias Action = WorkSurfaceFeature.Action
        private let feature: WorkSurfaceFeature
        private var state: WorkSurfaceFeature.State
        private var delayed: [(Effect<Action>.Step, Action)] = []

        init(_ scene: Scene, at directory: URL, pending: String? = nil,
             submittedAt: String? = nil, export: SurfaceExportPort? = nil) async throws {
            let session = try await InspectionFixture.checkOut(
                subject: scene.worker, project: scene.project, asset: scene.asset, openedAt: scene.opening,
                capacity: 6, directory: directory, categories: scene.categories)
            for finding in scene.findings {
                let p = finding.point
                try await session.localData.editorCreate(.init(
                    workflowId: scene.asset, roleIndex: session.roleIndex, parentNode: scene.asset,
                    catalogueSelections: [finding.entry], nodeIDs: [[finding.id]], location: .coordinates(p.x, p.y, p.z),
                    severity: finding.severity, content: .init(note: finding.note, photos: [], createdAt: finding.createdAt)))
            }
            if let pending, let submittedAt {
                try await session.localData.performAction(.init(
                    workflowId: scene.asset, roleIndex: session.roleIndex, node: pending,
                    control: .complete, createdAt: submittedAt))
            }
            let record = LocalForkRecord(identity: session.identity(workflowId: scene.asset))
            let projected = try await WorkSurfaceFeature.prepare(
                session: session, record: record, selectedNavigatorID: scene.asset)
            state = WorkSurfaceFeature.State(session: session, presentationToken: 1, record: record,
                selectedNavigatorID: scene.asset, projected: projected, isOnline: false)
            feature = try WorkSurfaceFeature(dependencies: WorkerEnvironment.dependencies(surfaceExport: export))
        }

        func screen() throws -> WorkSurfaceContent {
            guard let content = state.snapshot.content else { throw NativeFailure("The inspection is not displayed") }
            return content
        }

        var editor: String? {
            let snapshot = state.snapshot
            return snapshot.editor == nil ? nil : snapshot.content?.train.bubbledPinID
        }

        var waiting: Bool {
            delayed.contains { _, response in
                if case .projected = response { return true }
                return false
            }
        }

        func begin(_ event: SurfaceEvent) -> Effect<Action> {
            feature.reduce(&state, WorkSurfaceFeature.action(event))
        }

        func send(_ event: SurfaceEvent) async {
            await perform(begin(event))
        }

        func perform(_ effect: Effect<Action>, delaying: Bool = false) async {
            for step in effect.steps {
                switch step.body {
                case .send(let action):
                    await receive(action)
                case .run(let work):
                    await work { response in
                        if delaying { await self.hold(step, response) }
                        else { await self.receive(response) }
                    }
                case .cancel:
                    delayed.removeAll { old, _ in
                        if let id = step.operation { return old.path == step.path && old.operation == id }
                        return old.path.starts(with: step.path)
                    }
                }
            }
        }

        private func hold(_ step: Effect<Action>.Step, _ response: Action) {
            delayed.append((step, response))
        }

        private func receive(_ action: Action) async {
            let effect = feature.reduce(&state, action)
            await perform(effect)
        }

        func finish() async {
            while !delayed.isEmpty { await receive(delayed.removeFirst().1) }
        }
    }

    @MainActor static func choosePin(_ surface: Surface, _ input: Input) async throws -> Focus {
        let initial = try surface.screen()
        guard let target = input.selected, let visible = input.visible,
              let retained = input.scene.findings.first(where: { $0.id == visible }),
              let menu = initial.filterBar.menus.first(where: { $0.options.contains { $0.label == retained.entry } }),
              let option = menu.options.first(where: { $0.label == retained.entry })
        else { throw NativeFailure("No filter option for the retained finding") }
        await surface.send(.filterSelectionChanged(id: menu.id, selected: [option.id]))
        let filtered = try surface.screen()
        var result = Focus(initialRows: initial.rows.map(\.id), filteredRows: filtered.rows.map(\.id),
                           pins: filtered.train.pins.map(\.id))
        let lookup = surface.begin(.pinSelected(id: target))
        if let focus = input.focus {
            await surface.perform(lookup, delaying: true)
            result.waiting = surface.waiting
            // Opening a native menu is local to the client. Changing its
            // selection is the corresponding shared Worker interaction.
            let next = surface.begin(focus == "filter"
                ? .filterSelectionChanged(id: menu.id, selected: [])
                : .rowSelected(id: visible))
            func selection() throws -> String? {
                if let editor = surface.editor { return editor }
                guard let current = try surface.screen().filterBar.menus.first(where: { $0.id == menu.id }),
                      current.selected != [option.id] else { return nil }
                return "filter"
            }
            result.initialFocus = try selection()
            await surface.perform(next)
            await surface.finish()
            result.finalFocus = try selection()
        } else {
            await surface.perform(lookup)
        }
        result.editor = surface.editor
        return result
    }

    @MainActor static func selections(_ surface: Surface, _ input: Input) async throws -> Selection {
        let initial = try surface.screen()
        guard let category = input.category,
              let menu = initial.filterBar.menus.first(where: { $0.id == category.lowercased() || $0.id == "kind:" + category })
        else {
            throw NativeFailure("The configured filter is missing")
        }
        let options = input.reverse == true ? Array(menu.options.reversed()) : menu.options
        func currentMenu() throws -> WorkSurfaceFilterMenu {
            guard let current = try surface.screen().filterBar.menus.first(where: { $0.id == menu.id }) else {
                throw NativeFailure("The filter disappeared before selection finished")
            }
            return current
        }
        for option in options {
            let next = try FilterControl.press("option_" + option.id, on: currentMenu())
            await surface.send(.filterSelectionChanged(id: menu.id, selected: next))
        }
        let selected = try surface.screen().rows.map(\.id)
        let reset = try FilterControl.press("clear", on: currentMenu())
        await surface.send(.filterSelectionChanged(id: menu.id, selected: reset))
        return try Selection(initial: initial.rows.map(\.id), options: menu.options.map(\.label),
                             selected: selected, cleared: surface.screen().rows.map(\.id))
    }

    struct ExportInput: Decodable {
        let scene: Scene
        let pending: String
        let submittedAt: String
        let visible: String
        let format: SurfaceExportFormat
    }

    struct ExportObservation: Encodable {
        let initialRows: [String]
        let filteredRows: [String]
        let snapshot: LocalDataWorkSurfaceExport
        let format: SurfaceExportFormat
    }

    @MainActor static func export(_ input: ExportInput, at directory: URL) async throws -> Data {
        let captured = Mutex<[(LocalDataWorkSurfaceExport, SurfaceExportFormat)]>([])
        let port = SurfaceExportPort { report, format in
            captured.withLock { $0.append((report, format)) }
            return .completed
        }
        let surface = try await Surface(input.scene, at: directory, pending: input.pending,
                                        submittedAt: input.submittedAt, export: port)
        let initial = try surface.screen()
        guard let kept = input.scene.findings.first(where: { $0.id == input.visible }),
              let menu = initial.filterBar.menus.first(where: { $0.options.contains { $0.label == kept.entry } }),
              let option = menu.options.first(where: { $0.label == kept.entry })
        else { throw NativeFailure("No filter offered for the retained finding") }
        await surface.send(.filterSelectionChanged(id: menu.id, selected: [option.id]))
        let filtered = try surface.screen()
        await surface.send(.exportTapped(format: input.format))
        guard let call = captured.withLock({ $0.count == 1 ? $0.first : nil }) else {
            throw NativeFailure("Expected one report at the platform export port")
        }
        return try JSONEncoder().encode(ExportObservation(initialRows: initial.rows.map(\.id),
            filteredRows: filtered.rows.map(\.id), snapshot: call.0, format: call.1))
    }

    enum BindingError: Error { case unsupportedOperation(String) }

    @MainActor static func observe(_ name: String, _ input: Data) async throws -> Data {
        let directory = URL(filePath: FileManager.default.currentDirectoryPath)
        if name == "Export the current Work Surface with an active filter" {
            return try await export(JSONDecoder().decode(ExportInput.self, from: input), at: directory)
        }
        let request = try JSONDecoder().decode(Input.self, from: input)
        let surface = try await Surface(request.scene, at: directory)
        switch name {
        case "Open a filtered finding from the diagram", "Change focus while resolving a filtered pin":
            return try JSONEncoder().encode(await choosePin(surface, request))
        case "Select every option of a partial filter":
            return try JSONEncoder().encode(await selections(surface, request))
        default:
            throw BindingError.unsupportedOperation(name)
        }
    }
}
