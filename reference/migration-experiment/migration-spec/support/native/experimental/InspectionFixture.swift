import Foundation
@testable import VisarisInspectWorker
@testable import VisarisLocalData

enum InspectionFixture {
    struct Category: Decodable {
        let name: String
        let options: [String]
    }

    // The catalogue is independent of which rows happen to be saved on this visit.
    // These are the wire fields accepted by the retained local configuration store.
    private struct Catalogue: Encodable {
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
        let photosPerWorkerPerEntity: Int

        init(project: String, asset: String, categories: [Category], capacity: Int) {
            photosPerWorkerPerEntity = capacity
            let root = "depot"
            let dispatch = "vehicle"
            let stages = roles
            capabilities = stages.map { Capability(stage: $0, allowsRecording: $0 == stages.first || $0 == stages.last) }
            kinds = [root, dispatch] + categories.map(\.name)
            let groups = categories.map { Group($0.name, $0.options) }
            var nodes = [
                Entity("root-type", root, children: [Group(dispatch, ["asset-type"])]),
                Entity(project, root, type: "root-type", children: [Group(dispatch, [asset])]),
                Entity("asset-type", dispatch, children: groups),
                Entity(asset, dispatch, type: "asset-type"),
            ]
            for category in categories {
                for option in category.options {
                    nodes.append(Entity(option, category.name, label: option))
                }
            }
            entities = nodes
            semanticNames = (categories.flatMap(\.options) + categories.map(\.name) + [asset]).map { [$0, $0] }
        }
    }

    static func checkOut(
        subject: String, project: String, asset: String, openedAt: String, capacity: Int,
        directory: URL, issuer: String = "offline",
        categories: [Category] = [Category(name: "Surface", options: ["Scratch", "Dent"]),
                                  Category(name: "Mounting", options: ["Missing", "Loose"])]
    ) async throws -> WorkerSession {
        let scope = LocalDataStorageScope(accountIssuer: issuer, accountSubject: subject, tenant: project)
        let paths = try scope.paths(applicationSupport: directory)
        let key = Data(repeating: 87, count: 32)
        let catalogue = Catalogue(project: project, asset: asset, categories: categories, capacity: capacity)
        let payload = String(decoding: try JSONEncoder().encode(catalogue), as: UTF8.self)
        let configuration = LocalDataConfigurationStore(documents: paths.configurationDocuments, cache: paths.cachedConfiguration)
        _ = try configuration.put([.init(configurationId: catalogue.configuration_id, payload: payload)])
        let interpreter = try WorkerEnvironment.runtime(paths: paths, key: key)
        // Establish an already checked-out offline visit. The caller then creates
        // its own findings through the production editor.
        let database = try LocalDataSQLiteConnection(url: paths.database, key: key)
        let open: [LocalDataSQLiteStatement] = [
            .init(sql: "INSERT INTO workflow VALUES (:asset, :config)",
                  parameters: ["asset": .text(asset), "config": .text(catalogue.configuration_id)]),
            .init(sql: #"INSERT INTO node VALUES (1,:asset,:asset,NULL,'medium','"n/a"',NULL)"#,
                  parameters: ["asset": .text(asset)]),
            .init(sql: #"INSERT INTO node VALUES (2,:asset,:root,NULL,'medium','"n/a"',NULL)"#,
                  parameters: ["asset": .text(asset), "root": .text(project)]),
            .init(sql: "INSERT INTO entity_tree VALUES (2,1)", parameters: [:]),
            .init(sql: "INSERT INTO datum VALUES ('opening', NULL, :at, 'service', 0, 'service')",
                  parameters: ["at": .text(openedAt)]),
            .init(sql: "INSERT INTO holding VALUES (2,'opening')", parameters: [:]),
            .init(sql: "INSERT INTO member VALUES (:asset,:subject)",
                  parameters: ["asset": .text(asset), "subject": .text(subject)]),
        ]
        _ = try database.execute(.init(statements: open))
        return WorkerEnvironment.session(subject: subject, projectID: project, roleIndex: 0, issuer: issuer) { requested in
            guard requested == scope else { throw NativeFailure("Unexpected Worker storage scope") }
            return interpreter
        }
    }
}
