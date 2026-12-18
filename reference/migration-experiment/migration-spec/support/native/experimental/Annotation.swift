import Foundation
import Synchronization
@testable import VisarisInspectWorker
@testable import VisarisLocalData

enum AnnotationAdapter {
    private struct Evidence: Decodable {
        let issuer, subject, project, workflow, node, savedAt, note: String
        let role, capacity: Int
        let charged: [Data]
        let incoming: [Data]?
        let rendition: Data?
    }

    private struct History: Encodable {
        let reopened: [Data]
        var additions: [[Data]]
    }

    // The Worker requests the image and re-reads its own local projection
    // before adding it. Only the device capture callback is substituted.
    private actor Editor {
        private var state: EditorFeature.State
        private var dependencies: WorkerDependencies

        init(_ session: WorkerSession, _ evidence: Evidence) throws {
            state = EditorFeature.State(session: session, mode: .item(node: evidence.node),
                record: LocalForkRecord(identity: session.identity(workflowId: evidence.workflow)), item: nil)
            dependencies = try WorkerEnvironment.dependencies()
        }

        private func send(_ action: EditorFeature.Action) async {
            let effect = EditorFeature(dependencies: dependencies).reduce(&state, action)
            // Each interaction finishes before the next one starts. There
            // are no previous asynchronous operations left to cancel.
            for step in effect.steps {
                switch step.body {
                case .cancel: continue
                case .send(let followUp): await send(followUp)
                case .run(let perform): await perform { event in await self.send(event) }
                }
            }
        }

        private func field() throws -> PhotoFieldPresentation {
            guard let photos = EditorPresentationMapping.presentation(for: state)?.photos else {
                throw NativeFailure(state.failureMessage ?? "The editable photo field is unavailable")
            }
            return photos
        }

        func requestPhoto() async throws -> Bool {
            await send(.appeared)
            guard try field().capture?.isEnabled == true else { return false }
            let requested = Mutex(false)
            dependencies.photoCapture = PhotoCaptureClient {
                requested.withLock { $0 = true }
                return .cancelled
            }
            await send(.capturePhotoTapped)
            return requested.withLock { $0 }
        }

        func markupResult(_ rendition: Data?) async throws -> [Data] {
            await send(.appeared)
            let requested = Mutex(false)
            dependencies.photoCapture = PhotoCaptureClient {
                requested.withLock { $0 = true }
                if let rendition { return .captured(rendition) }
                return .cancelled
            }
            await send(.capturePhotoTapped)
            guard requested.withLock({ $0 }) else { throw NativeFailure("The editor did not request a photograph") }
            return try field().photos.map(\.bytes)
        }

        func observe(_ incoming: [Data]) async throws -> History {
            await send(.appeared)
            var history = History(reopened: try field().photos.map(\.bytes), additions: [])
            for photo in incoming {
                if try field().capture?.isEnabled == true {
                    dependencies.photoCapture = PhotoCaptureClient { .captured(photo) }
                    await send(.capturePhotoTapped)
                }
                history.additions.append(try field().photos.map(\.bytes))
            }
            return history
        }
    }

    private enum BindingError: Error { case unsupportedOperation(String), unexpectedRole }

    static func observe(_ name: String, _ input: Data) async throws -> Data {
        let evidence = try JSONDecoder().decode(Evidence.self, from: input)
        let format = Date.ISO8601FormatStyle(includingFractionalSeconds: true)
        let opening = try format.parse(evidence.savedAt).addingTimeInterval(-1)
        let session = try await InspectionFixture.checkOut(
            subject: evidence.subject, project: evidence.project, asset: evidence.workflow,
            openedAt: format.format(opening), capacity: evidence.capacity,
            directory: URL(filePath: FileManager.default.currentDirectoryPath), issuer: evidence.issuer)
        guard session.roleIndex == evidence.role else { throw BindingError.unexpectedRole }
        try await session.localData.editorCreate(.init(
            workflowId: evidence.workflow, roleIndex: evidence.role, parentNode: evidence.workflow,
            catalogueSelections: ["Scratch"], nodeIDs: [[evidence.node]], location: .coordinates(1, 1, 0),
            severity: .medium, content: .init(note: evidence.note,
                photos: evidence.charged.map { .init(bytes: Array($0)) }, createdAt: evidence.savedAt)))
        let editor = try Editor(session, evidence)
        if name == "Annotate an incoming photograph" {
            return try await JSONEncoder().encode(editor.markupResult(evidence.rendition))
        }
        if name == "Offer a new evidence source" {
            return try await JSONEncoder().encode(editor.requestPhoto())
        }
        guard name == "Continue adding evidence to a saved draft", let incoming = evidence.incoming else {
            throw BindingError.unsupportedOperation(name)
        }
        let history = try await editor.observe(incoming)
        return try JSONEncoder().encode(history)
    }
}
