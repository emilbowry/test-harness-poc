import Foundation
import VisarisLocalData

enum RollbackAdapter {
    struct Input: Decodable, Sendable {
        let subject: String
        let project: String
        let committedAsset: String
        let committed: LocalDataAdmitWorkflowInput
        let provisional: LocalDataAdmitWorkflowInput
        let observation: LocalDataRemoteBodyInput
        let uncommittedLocalItem: String
        let uncommittedLocalAt: String
    }

    // Carry the observations out in the deliberate abort. Unexpected errors propagate.
    struct Abort: Error {
        let rows: [String]
        let options: [String]
        let changed: Bool
    }

    struct Result: Encodable {
        let duringTransactionWorkItems: [String]
        let duringTransactionWizardOptions: [String]
        let duringTransactionObserveChanged: Bool
        let afterRollbackWorkItems: [String]
        let afterRollbackWizardOptions: [String]
        let replayObserveChanged: Bool
        let afterReplayWorkItems: [String]
    }

    static func rows(_ store: isolated LocalDataRuntime, _ input: Input) throws -> [String] {
        try store.workSurface(.init(
            workflowId: input.committed.workflowId, roleIndex: 0,
            selectedNavigatorId: input.committedAsset, selectedFilterIds: .init(),
            grid: .init(columns: 4, rows: 2)
        )).projection.workItems.map(\.id).sorted()
    }

    static func options(_ store: isolated LocalDataRuntime, begin: Bool) throws -> [String] {
        try store.wizardProjection(.init(
            roleIndex: 0, isOnline: false, presentsCompletedWorkflows: true,
            usesDispatchCompletionScope: false, selections: [], selectedOptionId: nil,
            backtrackStage: nil, beginsWizard: begin
        )).presentation.options.map(\.label).sorted()
    }

    static func observe(_ name: String, _ bytes: Data) async throws -> Data {
        let input = try JSONDecoder().decode(Input.self, from: bytes)
        guard let script = ProcessInfo.processInfo.environment["MIGRATION_LOCAL_DATA_SCRIPT"] else {
            throw NativeBlocked("The local data bundle was not staged")
        }
        let store = try LocalDataRuntime(paths: .init(
            applicationSupport: URL(fileURLWithPath: FileManager.default.currentDirectoryPath),
            subject: input.subject, tenant: input.project, configurationOwner: input.project
        ), databaseKey: Data(repeating: 87, count: 32),
           javaScript: String(contentsOfFile: script, encoding: .utf8))
        _ = try await store.admitWorkflow(input.committed)
        let before: Abort
        do {
            try await store.transaction { db -> Void in
                _ = try db.editorCreate(.init(
                    workflowId: input.committed.workflowId, roleIndex: 0, parentNode: input.committedAsset,
                    catalogueSelections: ["seal-gasket"], nodeIDs: [[input.uncommittedLocalItem]],
                    location: .coordinates(0.5, 0.5, 0), severity: .medium,
                    content: .init(note: "Uncommitted draft", photos: [], createdAt: input.uncommittedLocalAt)
                ))
                let observed = try db.observeWorkflows(input.observation)
                let visible = try rows(db, input)
                _ = try db.admitWorkflow(input.provisional)
                throw Abort(rows: visible, options: try options(db, begin: true),
                            changed: observed.changedWorkflowIds.contains(input.committed.workflowId))
            }
            throw NativeFailure("The compound transaction swallowed the abort")
        } catch let abort as Abort {
            before = abort
        }

        // Read normally through the same live runtime. Recovery belongs to LocalData.
        let restored = try await rows(store, input)
        let choices = try await options(store, begin: false)
        let replay = try await store.observeWorkflows(input.observation)
        return try await JSONEncoder().encode(Result(
            duringTransactionWorkItems: before.rows, duringTransactionWizardOptions: before.options,
            duringTransactionObserveChanged: before.changed, afterRollbackWorkItems: restored,
            afterRollbackWizardOptions: choices,
            replayObserveChanged: replay.changedWorkflowIds.contains(input.committed.workflowId),
            afterReplayWorkItems: rows(store, input)
        ))
    }
}
