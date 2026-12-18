import Foundation

struct Trial: Codable, Sendable {
    enum Command: String, Codable { case seed, read, save, complete, signOff }
    let subject: String
    let tenant: String
    let command: Command
    let rollback: Bool
    let delivery: String
    let admission: LocalDataAdmitWorkflowInput
    let save: LocalDataSaveInput
    let completion: LocalDataPerformActionInput
    let surface: LocalDataWorkSurfaceInput

    func paths(_ root: URL) -> LocalDataAccountPaths {
        .init(applicationSupport: root, subject: subject, tenant: tenant, configurationOwner: subject)
    }
}

private enum TrialAbort: Error { case injected([[String: LocalDataSQLiteValue]]) }
private func count(_ stream: AsyncStream<Void>) async -> Int {
    var n = 0
    for await _ in stream { n += 1 }
    return n
}

extension LocalDataRuntime {
    private func holdings() throws -> [[String: LocalDataSQLiteValue]] {
        try trialPorts().trialRead("""
            SELECT workflow_id, configuration_id, node, datum.*, object_key, severity, location
            FROM workflow JOIN node USING(workflow_id) JOIN holding USING(node_id)
            JOIN datum USING(datum_id) LEFT JOIN datum_photo USING(datum_id)
            ORDER BY node, datum_id, object_key
            """)
    }

    func observeTrial(_ input: Trial) async throws -> String {
        let id = input.admission.workflowId
        let beforeCommit = trialSignals(), all = trialSignals()
        let pending: [[String: LocalDataSQLiteValue]]
        var aborted = false
        do {
            pending = try transaction { actor in
                switch input.command {
                case .read: break
                case .seed:
                    _ = try actor.receiveConfigurationDelivery(.init(body: input.delivery))
                    _ = try actor.admitWorkflow(input.admission)
                case .save: _ = try actor.save(input.save)
                case .complete: _ = try actor.performAction(input.completion)
                case .signOff: _ = try actor.signOff(.init(workflowId: id, roleIndex: input.save.roleIndex))
                }
                let rows = try actor.holdings()
                beforeCommit.2()
                if input.rollback { throw TrialAbort.injected(rows) }
                return rows
            }
        } catch TrialAbort.injected(let rows) { pending = rows; aborted = true }
        all.2()
        let after = try holdings()
        let keys = try trialPorts().photoKeys().sorted()
        let ids = try workflowIds(.init()).workflowIds
        let surface = ids.contains(id) ? try workSurface(input.surface) : nil
        let editor = ids.contains(id) && after.count > 1 ? try editorPresentation(.init(
            workflowId: id, roleIndex: input.save.roleIndex, node: input.save.node,
            draft: nil, nativeSelections: nil)) : nil
        let cached = try currentConfigurationDelivery(.init())
        let plan = try emission(.init(roleIndex: input.save.roleIndex, maximumRequestBytes: 1_000_000,
                                      resetRetryEpoch: true, workflowIds: ids, activeWorkflowIds: ids))
        let version = try trialPorts().trialRead("PRAGMA cipher_version")
        let encoded = JSONEncoder()
        encoded.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        func value<T: Encodable>(_ v: T) throws -> Any {
            try JSONSerialization.jsonObject(with: encoded.encode(v), options: [.fragmentsAllowed])
        }
        let report: [String: Any] = [
            "opened": true, "operationFailed": aborted, "workflowIds": ids,
            "preCommitSignals": await count(beforeCommit.0) + count(beforeCommit.1),
            "projectionSignals": await count(all.0), "outboundSignals": await count(all.1),
            "cipher": try value(version), "inside": try value(pending), "after": try value(after),
            "photoKeys": keys, "photoBytes": try value(trialPorts().trialPhoto(keys)),
            "editor": try value(editor), "cached": try value(cached), "plan": try value(plan), "surface": try value(surface)
        ]
        return String(decoding: try JSONSerialization.data(withJSONObject: report, options: [.sortedKeys]), as: UTF8.self)
    }
}
