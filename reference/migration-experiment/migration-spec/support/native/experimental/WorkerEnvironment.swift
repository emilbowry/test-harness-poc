import Foundation
import VisarisInspectCore
import VisarisContracts
import VisarisLocalData
@testable import VisarisInspectWorker

/// Host facilities for the shared Worker. Each invocation has its own private
/// directory and receives the local data bundle built from the selected tree.
enum WorkerEnvironment {
    #if ROLE_SET
    typealias Account = TenantAccount
    #else
    typealias Account = CurrentAccount
    #endif

    // Only the external account service is simulated. Decode its wire response
    // through the selected production contract before workspace preparation.
    static func account(issuer: String, subject: String, projects: [String],
                        roles: [Int] = [0], administrator: Bool = false) throws -> Data {
        let email = subject + "@example.test"
        let memberships: [[String: Any]]
        let kind: String
        #if ROLE_SET
        let grants = (administrator ? ["administrator"] : []) + roles.map { "worker:" + String($0) }
        memberships = grants.isEmpty ? [] : projects.map { ["subject": subject, "tenant": $0, "roles": grants] }
        kind = "tenant"
        let label = email
        #else
        memberships = projects.flatMap { project -> [[String: Any]] in
            var items: [[String: Any]] = roles.map {
                ["subject": subject, "tenant": project, "kind": "worker", "roleIndex": $0]
            }
            if administrator {
                items.append(["subject": subject, "tenant": project, "kind": "administrator"])
            }
            return items
        }
        kind = administrator && roles.isEmpty ? "administrator" : "worker"
        let label = subject
        #endif
        return try JSONSerialization.data(withJSONObject: [
            "issuer": issuer, "subject": subject, "email": email, "displayName": label,
            "authority": ["kind": kind, "memberships": memberships] as [String: Any]
        ])
    }

    static func localDataScript() throws -> String {
        guard let path = ProcessInfo.processInfo.environment["MIGRATION_LOCAL_DATA_SCRIPT"] else {
            throw NativeBlocked("The local data bundle was not staged")
        }
        return try String(contentsOfFile: path, encoding: .utf8)
    }

    static func runtime(paths: LocalDataAccountPaths, key: Data) throws -> LocalDataRuntime {
        try LocalDataRuntime(paths: paths, databaseKey: key, javaScript: localDataScript())
    }

    static func session(
        subject: String, projectID: String, roleIndex: Int, issuer: String,
        open: @escaping @Sendable (LocalDataStorageScope) throws -> LocalDataRuntime = { _ in
            throw NativeBlocked("The scenario did not provide local storage")
        }
    ) -> WorkerSession {
        let storage = WorkerLocalDataClient(
            scope: .init(accountIssuer: issuer, accountSubject: subject, tenant: projectID),
            open: open
        )
        return WorkerSession(subject: subject, projectID: projectID, roleIndex: roleIndex, localData: storage)
    }

    static func dependencies(surfaceExport: SurfaceExportPort? = nil) throws -> WorkerDependencies {
        let offline = HTTPTransportPort(
            send: { _ in throw URLError(.notConnectedToInternet) },
            stream: { _ in AsyncThrowingStream { $0.finish(throwing: URLError(.notConnectedToInternet)) } }
        )
        let runtime = try PlatformRuntime(
            configuration: RuntimeConfiguration(
                cognitoUserPoolIdentifier: "eu-west-2_Staged", cognitoAppClientIdentifier: "offline-mobile",
                apiBaseURL: "https://migration.invalid"
            ),
            transport: offline,
            credentials: CredentialStore(load: { nil }, save: { _ in
                throw NativeBlocked("The scenario did not provide a credential store")
            }, clear: {}),
            localData: WorkerLocalDataRepository(open: { _ in
                throw NativeBlocked("No account storage outside the selected Worker session")
            })
        )
        return WorkerDependencies(
            remote: .live(platform: runtime),
            connectivity: ConnectivityClient { AsyncStream { $0.finish() } },
            outboundRetry: OutboundRetryClient(
                start: { _ in }, resetRetryEpoch: {}, reconcile: { _ in }, resume: {}, suspend: {}, cancel: {}
            ),
            photoCapture: PhotoCaptureClient { .presentationUnavailable },
            configurations: runtime.configurations,
            surfaceExport: surfaceExport
        )
    }
}
