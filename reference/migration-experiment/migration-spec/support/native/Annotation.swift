import Foundation
import Synchronization
import ComposableArchitecture
@testable import VisarisInspectApplication
@testable import VisarisLocalData
#if canImport(UIKit) && canImport(PencilKit)
import UIKit
import PencilKit
#endif

@MainActor
enum AnnotationAdapter {
    private struct Workspace: Decodable {
        let issuer, subject, project, workflow, node, savedAt: String
        let role: Int
    }

    private struct Evidence: Decodable {
        let capacity: Int
        let note: String
        let charged: [Data]
    }

    private struct Photographs: Encodable {
        let reopened: [Data]
        var additions: [[Data]]
    }

    private struct Additions: Decodable { let incoming: [Data] }

    private static func initial(_ w: Workspace) -> EditorFeature.State {
        #if LEGACY_SINGLE_ROLE
        let scope = LocalDataStorageScope(accountIssuer: w.issuer, accountSubject: w.subject, tenant: w.project)
        let session = WorkerSession(subject: w.subject, projectID: w.project, roleIndex: w.role,
                                    localData: .live(scope: scope))
        #else
        let scope = LocalDataStorageScope(accountIssuer: w.issuer, accountSubject: w.subject,
                                          tenant: w.project, roleIndex: w.role)
        let session = WorkerSession(localData: .live(scope: scope))
        #endif
        return EditorFeature.State(session: session, mode: .item(node: w.node),
            record: LocalForkRecord(identity: session.identity(workflowId: w.workflow)), item: nil)
    }

    // Repository response for a private saved contribution. The editor decides
    // how these already charged bytes participate when editing starts again.
    private static func presentation(_ w: Workspace, _ evidence: Evidence) -> LocalDataEditorPresentation {
        let saved = LocalDataSavedPreDatum(note: evidence.note,
            photos: evidence.charged.map { LocalDataPhotoBytes(bytes: Array($0)) },
            createdAt: w.savedAt, createdBy: w.subject, id: w.node + "-private")
        let contribution = LocalDataEditorDatum(
            value: .init(note: saved.note, photos: saved.photos, createdAt: saved.createdAt,
                         createdBy: saved.createdBy, id: saved.id, delta: nil, witness: nil),
            readOnly: false, saved: saved, noteText: saved.note)
        let remaining = evidence.capacity - evidence.charged.count
        let allowance = LocalDataPhotoAllowance(cap: Double(evidence.capacity), spent: Double(evidence.charged.count),
                                                remaining: Double(remaining), canAdd: remaining > 0)
        return LocalDataEditorPresentation(readOnly: false, canComplete: false,
            fieldPlan: .init(title: .init(node: w.node, nominalId: nil, label: w.node), path: [], catalogue: [],
                severity: .init(visible: false, enabled: false, options: [], current: nil),
                quantity: .init(visible: false, enabled: false, current: 1)),
            catalogue: [], data: [contribution], actions: .init(createEdit: true, controls: []),
            photos: .init(allowance: allowance, photos: [], draftPhotos: []), draft: nil)
    }

    private static func reopen(_ workspace: Workspace, _ evidence: Evidence) -> EditorFeature.State {
        var state = initial(workspace)
        _ = EditorFeature().body.reduce(into: &state, action: .presented(presentation(workspace, evidence)))
        return state
    }

    private static func visible(_ state: EditorFeature.State) throws -> [Data] {
        guard let photos = EditorPresentationMapping.presentation(for: state)?.photos else {
            throw NativeFailure("The editable evidence field is unavailable")
        }
        return photos.photos
    }

    private static func additions(_ input: Data, _ state: EditorFeature.State) throws -> Data {
        let additions = try JSONDecoder().decode(Additions.self, from: input)
        var editor = state
        let reducer = EditorFeature().body
        var history = Photographs(reopened: try visible(editor), additions: [])
        // All completions arrive before the next repository refresh. No
        // allowance adjustment is supplied between these deliveries.
        for data in additions.incoming {
            _ = reducer.reduce(into: &editor, action: .photoCaptured(data))
            history.additions.append(try visible(editor))
        }
        return try JSONEncoder().encode(history)
    }

    #if !LEGACY_SINGLE_ROLE
    private struct Camera: Decodable { let camera: Bool }

    private static func sourceChoices(camera: Bool) -> [String] {
        var available: [PhotoSource] = []
        #if canImport(UIKit)
        var actions: [@MainActor () -> Void] = []
        PhotoCapturePresentation.addSourceActions(cameraAvailable: camera) { _, _, action in
            actions.append(action)
        } selected: { source in
            if let source { available.append(source) }
        }
        for action in actions { action() }
        #else
        available = PhotoSource.available(cameraAvailable: camera)
        #endif
        return available.map { source in
            switch source {
            case .camera: "camera"
            case .library: "library"
            }
        }
    }

    private static func choices(_ input: Data, _ state: EditorFeature.State) async throws -> Data {
        let camera = try JSONDecoder().decode(Camera.self, from: input).camera
        let available = Mutex<[String]>([])
        let store = Store(initialState: state) { EditorFeature() } withDependencies: {
            $0.photoCapture.capture = {
                let options = await sourceChoices(camera: camera)
                available.withLock { $0 = options }
                return .cancelled
            }
        }
        if EditorPresentationMapping.presentation(for: state)?.photos?.capture?.isEnabled == true {
            await store.send(.capturePhotoTapped).finish()
        }
        return try JSONEncoder().encode(available.withLock { $0 })
    }

    #if canImport(UIKit) && canImport(PencilKit)
    private struct Marking: Decodable {
        let operation: String
        let width, height, shade: Int
        let stroke: Double
    }

    private struct Sample: Encodable {
        let photo: Data
        let acrossMark, away: Int
    }

    private struct Renditions: Encodable {
        let photos: [Data]
        let source: Data
        let sampled: Sample?
    }

    private static func canvas(in view: UIView) -> PKCanvasView? {
        if let canvas = view as? PKCanvasView { return canvas }
        for child in view.subviews {
            if let canvas = canvas(in: child) { return canvas }
        }
        return nil
    }

    private static func sample(_ data: Data, at position: Double) throws -> Int {
        guard let image = UIImage(data: data)?.cgImage else { throw NativeFailure("Unreadable returned photograph") }
        let x = image.width / 2
        let y = Int(Double(image.height) * position)
        guard let point = image.cropping(to: CGRect(x: x, y: y, width: 1, height: 1)),
              let context = CGContext(data: nil, width: 1, height: 1, bitsPerComponent: 8,
                                      bytesPerRow: 1, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0),
              let pixel = context.data else { throw NativeFailure("Unreadable sample") }
        context.draw(point, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        return Int(pixel.load(as: UInt8.self))
    }

    private static func markup(_ input: Data, _ state: EditorFeature.State) async throws -> Data {
        let request = try JSONDecoder().decode(Marking.self, from: input)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let size = CGSize(width: request.width, height: request.height)
        let original = UIGraphicsImageRenderer(size: size, format: format).image { renderer in
            UIColor(white: CGFloat(request.shade) / 255, alpha: 1).setFill()
            renderer.fill(CGRect(origin: .zero, size: size))
        }
        let limit = PhotoCompressionSetting.maximumBytes
        guard let source = PhotoCompression.jpeg(original, maximumBytes: limit) else {
            throw NativeFailure("Capture could not prepare the source")
        }
        let result = AsyncStream<UIImage?>.makeStream()
        let controller = PhotoMarkupViewController(image: original) {
            result.continuation.yield($0)
            result.continuation.finish()
        }
        controller.loadViewIfNeeded()
        guard let drawing = canvas(in: controller.view) else { throw NativeFailure("Missing drawing surface") }
        let y = drawing.bounds.height * request.stroke
        let points = [0.15, 0.5, 0.85].map { CGPoint(x: drawing.bounds.width * $0, y: y) }
        let samples = points.enumerated().map { index, point in
            PKStrokePoint(location: point, timeOffset: Double(index) / 10, size: CGSize(width: 16, height: 16),
                          opacity: 1, force: 1, azimuth: 0, altitude: .pi / 2)
        }
        drawing.drawing = PKDrawing(strokes: [PKStroke(ink: PKInk(.pen, color: .black),
            path: PKStrokePath(controlPoints: samples, creationDate: Date()))])
        controller.canvasViewDrawingDidChange(drawing)
        let control = request.operation == "confirm" ? controller.navigationItem.rightBarButtonItem :
            controller.navigationItem.leftBarButtonItem
        guard let button = control, let action = button.action, let target = button.target,
              UIApplication.shared.sendAction(action, to: target, from: button, for: nil) else {
            throw NativeFailure("Missing markup control")
        }
        var iterator = result.stream.makeAsyncIterator()
        guard let response = await iterator.next() else { throw NativeFailure("Missing markup response") }
        var editor = state
        if let response, let rendition = PhotoCompression.jpeg(response, maximumBytes: limit) {
            _ = EditorFeature().body.reduce(into: &editor, action: .photoCaptured(rendition))
        }
        let photos = try visible(editor)
        let prior = try visible(state)
        let sample = try photos.first(where: { !prior.contains($0) }).map {
            Sample(photo: $0, acrossMark: try Self.sample($0, at: request.stroke), away: try Self.sample($0, at: 0.1))
        }
        return try JSONEncoder().encode(Renditions(photos: photos, source: source, sampled: sample))
    }
    #endif
    private struct Fields: Codable {
        let quantity: Int?
        let severity: String?
        let selections: [String]
        let photos: [Data]
    }
    private struct Note: Decodable { let typed: String; let fields: Fields }
    private struct Transcript: Decodable, Sendable { let partials: [String]; let final: String }
    private struct Recording: Encodable { let text: String; let fields: Fields }

    private static func noteState(_ workspace: Workspace, _ input: Data) throws -> EditorFeature.State {
        let note = try JSONDecoder().decode(Note.self, from: input)
        let evidence = Evidence(capacity: note.fields.photos.count + 1, note: note.typed, charged: note.fields.photos)
        var editor = reopen(workspace, evidence)
        editor.quantity = note.fields.quantity
        editor.severity = note.fields.severity.flatMap(LocalDataSeverity.init(rawValue:))
        editor.catalogueSelections = note.fields.selections
        return editor
    }

    private static func recorder(_ state: EditorFeature.State, _ recognition: SpeechDictationClient) -> StoreOf<EditorFeature> {
        Store(initialState: state) { EditorFeature() } withDependencies: {
            $0.speechDictation = recognition
        }
    }

    private static func dictate(_ input: Data, _ workspace: Workspace) async throws -> Data {
        let transcript = try JSONDecoder().decode(Transcript.self, from: input)
        let store = recorder(try noteState(workspace, input), SpeechDictationClient { _, emit in
            await emit(.listening)
            for text in transcript.partials + [transcript.final] { await emit(.transcript(text)) }
        })
        await store.send(.dictateNoteTapped).finish()
        let state = store.state
        let fields = Fields(quantity: state.quantity, severity: state.severity?.rawValue,
                            selections: state.catalogueSelections, photos: try visible(state))
        return try JSONEncoder().encode(Recording(text: state.notesText, fields: fields))
    }

    private struct Issue: Decodable { let issue: String }
    private struct Explanation: Encodable {
        let text: String
        let reason: String?
        let explanation: String?
    }

    private static func denied(_ input: Data, _ workspace: Workspace) async throws -> Data {
        let failure: SpeechDictationClient.Failure
        switch try JSONDecoder().decode(Issue.self, from: input).issue {
        case "speech": failure = .speechPermission
        case "microphone": failure = .microphonePermission
        case "offline": failure = .onlineUnavailable
        case "unavailable": failure = .unavailable
        default: throw NativeFailure("Unknown speech provider condition")
        }
        let store = recorder(try noteState(workspace, input), SpeechDictationClient { _, _ in throw failure })
        await store.send(.dictateNoteTapped).finish()
        let displayed = store.state.dictation == nil ? store.state.dictationFailure : nil
        let reason: String? = switch displayed {
        case .speechPermission: "speech"
        case .microphonePermission: "microphone"
        case .unavailable: "unavailable"
        case .onlineUnavailable: "offline"
        case .finalizationTimedOut: "timeout"
        case nil: nil
        }
        return try JSONEncoder().encode(Explanation(text: store.state.notesText, reason: reason,
                                                    explanation: displayed?.message))
    }

    private final class Signal: Sendable {
        private let value = Mutex(false)
        func send() { value.withLock { $0 = true } }
        var received: Bool { value.withLock { $0 } }
        func wait() async throws {
            let deadline = ContinuousClock.now + .seconds(2)
            while !received {
                if ContinuousClock.now >= deadline { throw NativeFailure("No response from the dictation session") }
                try await Task.sleep(for: .milliseconds(1))
            }
        }
    }

    private struct Admission: Decodable { let acquisition, prefix, typed: String }
    private struct Saved: Encodable { let stopReceived: Bool; let saved: String? }

    private static func stop(_ input: Data, _ w: Workspace) async throws -> Data {
        let admission = try JSONDecoder().decode(Admission.self, from: input)
        let transcript = try JSONDecoder().decode(Transcript.self, from: input)
        let dir = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: dir) }
        let scope = LocalDataStorageScope(accountIssuer: w.issuer, accountSubject: w.subject,
                                          tenant: w.project, roleIndex: w.role)
        let paths = LocalDataAccountPaths(applicationSupport: dir, issuer: w.issuer, subject: w.subject,
                                          tenant: w.project, roleIndex: w.role)
        let key = Data((0..<32).map { _ in UInt8.random(in: 0...255) })
        func local() throws -> WorkerLocalDataClient {
            let runtime = try LocalDataRuntime(paths: paths, key: key)
            return .live(scope: scope, runtime: WorkerLocalRuntime(interpreter: runtime))
        }
        let session = WorkerSession(localData: try local())
        let record = try await session.localData.admit(session.identity(workflowId: w.workflow),
                                                       admission.acquisition, admission.prefix)
        let state = EditorFeature.State(session: session, mode: .item(node: w.node), record: record, item: nil)
        let ready = Signal()
        let stopped = Signal()
        let store = recorder(state, SpeechDictationClient { stops, emit in
            await emit(.listening)
            for partial in transcript.partials { await emit(.transcript(partial)) }
            ready.send()
            var iterator = stops.makeAsyncIterator()
            guard await iterator.next() != nil else { return }
            stopped.send()
            await emit(.transcript(transcript.final))
        })
        await store.send(.appeared).finish()
        if let message = store.state.failureMessage { throw NativeFailure(message) }
        await store.send(.notesChanged(admission.typed)).finish()
        let recording = store.send(.dictateNoteTapped)
        defer { recording.cancel() }
        try await ready.wait()
        await store.send(.dictateNoteTapped).finish()
        try await stopped.wait()
        await recording.finish()
        await store.send(.commit(.save)).finish()
        if let message = store.state.failureMessage { throw NativeFailure(message) }
        let persisted = try await local().editorPresentation(.init(
            workflowId: w.workflow, roleIndex: w.role, node: w.node, draft: nil, nativeSelections: nil))
        let saved = persisted.data.first(where: { $0.saved != nil })?.noteText
        return try JSONEncoder().encode(Saved(stopReceived: stopped.received, saved: saved))
    }

    private struct Departure: Decodable, Sendable { let interim, next, late: String }
    private struct Remaining: Encodable { let stopped: Bool; let text: String }

    private static func leave(_ input: Data, _ w: Workspace) async throws -> Data {
        let request = try JSONDecoder().decode(Departure.self, from: input)
        let ready = Signal()
        let cancelled = Signal()
        let gate = AsyncStream<Void>.makeStream()
        defer { gate.continuation.finish() }
        let store = recorder(try noteState(w, input), SpeechDictationClient { _, emit in
            try await withTaskCancellationHandler {
                await emit(.listening)
                if !request.interim.isEmpty { await emit(.transcript(request.interim)) }
                ready.send()
                for await _ in gate.stream {}
                try Task.checkCancellation()
            } onCancel: { cancelled.send() }
        })
        let active = store.send(.dictateNoteTapped)
        defer { active.cancel() }
        try await ready.wait()
        guard let old = store.state.dictation?.id else { throw NativeFailure("No active recording to leave") }
        await store.send(.discardConfirmed).finish()
        try await cancelled.wait()
        // A callback which was already enqueued before the provider stopped can
        // still arrive after the next editor has been opened.
        let newState = try noteState(w, input)
        let newer = Store(initialState: newState) { EditorFeature() }
        await newer.send(.notesChanged(request.next)).finish()
        await newer.send(.dictationEvent(old, .transcript(request.late))).finish()
        return try JSONEncoder().encode(Remaining(stopped: cancelled.received, text: newer.state.notesText))
    }
    #endif

    static func observe(_ name: String, _ input: Data) async throws -> Data {
        let workspace = try JSONDecoder().decode(Workspace.self, from: input)
        switch name {
        case "Continue adding evidence to a saved draft":
            let evidence = try JSONDecoder().decode(Evidence.self, from: input)
            return try additions(input, reopen(workspace, evidence))
        #if !LEGACY_SINGLE_ROLE
        case "Offer a new evidence source":
            let evidence = try JSONDecoder().decode(Evidence.self, from: input)
            return try await choices(input, reopen(workspace, evidence))
        case "Annotate an incoming photograph":
            #if canImport(UIKit) && canImport(PencilKit)
            let evidence = try JSONDecoder().decode(Evidence.self, from: input)
            return try await markup(input, reopen(workspace, evidence))
            #else
            throw NativeBlocked("Photo markup requires the iOS UIKit and PencilKit runtime")
            #endif
        case "Dictate into an existing note": return try await dictate(input, workspace)
        case "Stop dictating and save": return try await stop(input, workspace)
        case "Explain why dictation cannot start": return try await denied(input, workspace)
        case "Leave a recording and begin another note": return try await leave(input, workspace)
        #endif
        default: throw NativeFailure("This editor does not expose the requested operation: " + name)
        }
    }
}
