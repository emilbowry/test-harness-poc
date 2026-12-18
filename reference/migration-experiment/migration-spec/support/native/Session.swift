import ComposableArchitecture
import Foundation
import Synchronization
import VisarisContracts
@testable import VisarisInspectApplication
@testable import VisarisLocalData

// Captures the URLSession boundary before either Cognito or the project API.
private final class SessionTransport: URLProtocol, @unchecked Sendable {
    struct Reply: Sendable {
        var status = 200
        var bytes = Data("{}".utf8)
        var delay = 0
    }
    typealias Handler = @Sendable (URLRequest) throws -> Reply
    static let active = Mutex<Handler?>(nil)

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        do {
            guard let handler = Self.active.withLock({ $0 }), let url = request.url else {
                throw URLError(.notConnectedToInternet)
            }
            let reply = try handler(request)
            if reply.delay > 0 { Thread.sleep(forTimeInterval: Double(reply.delay) / 1000) }
            guard let http = HTTPURLResponse(url: url, statusCode: reply.status, httpVersion: nil,
                                             headerFields: ["Content-Type": "application/json"]) else {
                throw URLError(.badServerResponse)
            }
            client?.urlProtocol(self, didReceive: http, cacheStoragePolicy: .notAllowed)
            client?.urlProtocol(self, didLoad: reply.bytes)
            client?.urlProtocolDidFinishLoading(self)
        } catch {
            client?.urlProtocol(self, didFailWithError: error)
        }
    }
    override func stopLoading() {}

    static func session(_ respond: @escaping Handler) -> URLSession {
        active.withLock { $0 = respond }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [SessionTransport.self]
        configuration.urlCredentialStorage = nil
        configuration.urlCache = nil
        return URLSession(configuration: configuration)
    }
    static func close(_ session: URLSession) {
        session.invalidateAndCancel()
        active.withLock { $0 = nil }
    }
}

enum SessionAdapter {
    private typealias Reply = SessionTransport.Reply
    private struct Worker: Decodable, Sendable {
        let subject: String
        let project: String
        let stages: [Int]
        let administrator: Bool
        let selected: Int
        let workflow: String

        func wire(issuer: String = "workspace.invalid", stages replacement: [Int]? = nil) throws -> Data {
            try accountResponse(issuer: issuer, subject: subject, project: project,
                                stages: replacement ?? stages, admin: administrator)
        }

        func account() throws -> TenantAccount {
            do { return try JSONDecoder().decode(TenantAccount.self, from: wire()) }
            catch { throw NativeFailure("Tenant contract could not represent the account: \(error)") }
        }
    }

    private struct Scope: Encodable, Sendable {
        let project: String
        let stage: Int
        init(_ id: AuthoritySelectionOption.ID) { project = id.tenant; stage = id.roleIndex }
        init(_ worker: WorkerSession) { project = worker.projectID; stage = worker.roleIndex }
    }

    private static func accountResponse(issuer: String, subject: String, project: String,
                                        stages: [Int], admin: Bool) throws -> Data {
        struct Account: Encodable {
            struct Authority: Encodable {
                struct Membership: Encodable {
                    let subject, tenant: String
                    let roles: [String]
                }
                let kind = "tenant"
                let memberships: [Membership]
            }
            let issuer, subject, email, displayName: String
            let authority: Authority
        }
        let email = subject + "@example.test"
        let roles = stages.map { "worker:\($0)" } + (admin ? ["administrator"] : [])
        let grant = Account.Authority.Membership(subject: subject, tenant: project, roles: roles)
        let user = Account(issuer: issuer, subject: subject, email: email, displayName: email,
                           authority: .init(memberships: roles.isEmpty ? [] : [grant]))
        return try JSONEncoder().encode(user)
    }

    // A pre-started role has no outstanding downloads, sync or subscription work.
    // The workspace still chooses the requested scope and applies its own settings.
    private static func mounted(_ scope: LocalDataStorageScope) -> WorkerFeature.State {
        var worker = WorkerFeature.State(session: WorkerSession(localData: .live(scope: scope)))
        worker.hasStarted = true
        return worker
    }

    private static func dependencies(_ values: inout DependencyValues) {
        values.connectivity = ConnectivityClient { AsyncStream { $0.finish() } }
        values.workerRemote = .live(remote: { _ in throw URLError(.notConnectedToInternet) })
        values.sessionRuntime.configure = { _ in }
        values.workspaceRoles = WorkspaceRoleClient(label: { $0 }, prepare: { scope, _, _ in mounted(scope) })
    }

    @MainActor private static func picker(_ worker: Worker) throws -> StoreOf<WorkspaceFeature> {
        let initial = WorkspaceFeature.State(authorization: .init(account: try worker.account(), version: UUID()))
        return Store(initialState: initial) { WorkspaceFeature() } withDependencies: { dependencies(&$0) }
    }

    @MainActor private static func choices(_ worker: Worker) async throws -> Data {
        struct Option: Encodable {
            let offered: Scope
            let opened: Scope?
            let label: String
        }
        let store = try picker(worker)
        await store.send(.started).finish()
        var responses: [Option] = []
        for choice in store.selectionOptions {
            await store.send(.selectionTapped(choice.id)).finish()
            responses.append(Option(offered: Scope(choice.id), opened: store.worker.map { Scope($0.session) },
                                    label: choice.label))
        }
        return try JSONEncoder().encode(responses)
    }

    @MainActor private static func select(_ index: Int, _ person: Worker, in store: StoreOf<WorkspaceFeature>) async throws -> WorkerSession {
        await store.send(.selectionTapped(.init(tenant: person.project, roleIndex: index))).finish()
        guard let current = store.worker?.session else { throw NativeFailure("Worker selection unavailable") }
        return current
    }

    // Require Foundation to honour the case's private home before opening real stores.
    private static func privateHome() throws {
        guard let root = ProcessInfo.processInfo.environment["PROJECT_LOCAL_HOME"],
              let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first,
              support.resolvingSymlinksInPath().path.hasPrefix(URL(filePath: root).resolvingSymlinksInPath().path + "/")
        else { throw NativeBlocked("The application support directory is outside the isolated case") }
    }

    @MainActor private static func isolation(_ worker: Worker, _ input: Data) async throws -> Data {
        struct Selection: Decodable { let next: Int; let photo: String }
        struct Observation: Encodable {
            let role: Int
            let pending: [String]
            let evidence: String?
            let store, key, lease: String
        }
        struct Trace: Encodable { let first, second, reopened: Observation }
        try privateHome()
        let change = try JSONDecoder().decode(Selection.self, from: input)
        let opened = Mutex<LocalDataAccountPaths?>(nil)
        let initial = WorkspaceFeature.State(authorization: .init(account: try worker.account(), version: UUID()))
        let store = Store(initialState: initial) { WorkspaceFeature() } withDependencies: {
            dependencies(&$0)
            $0.workspaceRoles.prepare = { scope, _, _ in
                let runtime = try WorkerLocalRuntime(scope: scope)
                let paths = await runtime.read { $0.nativePorts.paths }
                opened.withLock { $0 = paths }
                let client = WorkerLocalDataClient.live(scope: scope, runtime: runtime)
                var prepared = WorkerFeature.State(session: WorkerSession(localData: client))
                prepared.hasStarted = true
                return prepared
            }
        }
        func read(_ stage: Int, evidenceKey: String? = nil) async throws -> Observation {
            opened.withLock { $0 = nil }
            let session = try await select(stage, worker, in: store)
            guard let paths = opened.withLock({ $0 }) else { throw NativeFailure("No local Worker store opened") }
            let objects = LocalDataObjectStore(root: paths.objects)
            let id: String
            if let evidenceKey {
                id = evidenceKey
            } else {
                let node: (String) -> [String: Any] = { ["node": $0, "meta_data": [
                    "severity": "low", "views": [], "location": "n/a"] as [String: Any]] }
                let packet: [String: Any] = [
                    "nodes": [node(worker.project), node(worker.workflow)], "cut": worker.workflow,
                    "relations": [["parent": worker.project, "child": worker.workflow]],
                    "configurationId": String(repeating: "a", count: 64), "datums": [], "holdings": []
                ]
                let data = try JSONSerialization.data(withJSONObject: packet)
                try await session.localData.requestFork(String(decoding: data, as: UTF8.self))
                id = try objects.put([change.photo])[0]
            }
            let key = try LocalDataEncryptionKeyStore().key(account: paths.keyAccount)
            return Observation(role: session.roleIndex, pending: try await session.localData.requestedWorkflowIds(),
                evidence: try objects.get([id])[0], store: paths.database.standardizedFileURL.path,
                key: LocalDataDigest.sha256(key),
                lease: await WorkerObservationInterest.shared.leaseID(session: session))
        }
        let first = try await read(worker.selected)
        guard let bytes = Data(base64Encoded: change.photo) else { throw NativeFailure("Invalid evidence bytes") }
        let id = LocalDataDigest.sha256(bytes)
        let second = try await read(change.next, evidenceKey: id)
        let reopened = try await read(worker.selected, evidenceKey: id)
        return try JSONEncoder().encode(Trace(first: first, second: second, reopened: reopened))
    }

    @MainActor private static func requests(_ worker: Worker, _ input: Data) async throws -> Data {
        struct Request: Decodable { let operations: [String] }
        struct Seen: Encodable, Sendable {
            var project = [String?]()
            var discovery = [String?]()
        }
        try privateHome()
        let seen = Mutex(Seen())
        let wire = try worker.wire()
        let transport = SessionTransport.session { request in
            let role = request.value(forHTTPHeaderField: "X-Visaris-Active-Role")
            if request.url?.path == "/me" {
                seen.withLock { $0.discovery.append(role) }
                return Reply(bytes: wire)
            }
            guard request.url?.path.hasPrefix("/projects/" + worker.project + "/") == true else {
                throw URLError(.unsupportedURL)
            }
            seen.withLock { $0.project.append(role) }
            return Reply(status: 202, bytes: Data())
        }
        defer { SessionTransport.close(transport) }
        let store = try picker(worker)
        let active = try await select(worker.selected, worker, in: store)
        let client = ContractHTTPClient(baseURL: try configuration().apiBaseURL, transport: transport) { "offline" }
        let remote = WorkerRemoteClient.live(remote: { _ in client })
        let operations = try JSONDecoder().decode(Request.self, from: input).operations
        for operation in operations {
            switch operation {
            case "observe":
                for try await _ in try await remote.observeWorkflows(active) {}
                _ = try await WorkerObservationInterest.shared.committed(session: active,
                    body: #"{"workflows":[],"configurations":[]}"#)
            case "renew": try await remote.renewObservation(active, [])
            case "request": try await remote.requestInformation(active, [])
            case "history": try await remote.requestContributionHistory(active)
            case "fork": try await remote.forkWorkflow(active, "{}")
            case "prefix": try await remote.publishWorkflowPrefix(active, "{}")
            case "sync": try await remote.deliverWorkSync(active, worker.workflow, #"{"datums":[]}"#)
            case "photo": try await remote.deliverPhoto(active, Data([0, 255]).base64EncodedString())
            case "signOff": try await remote.deliverSignOff(active, worker.workflow)
            default: throw NativeFailure("Unknown request")
            }
        }
        let _: TenantAccount = try await client.send(ContractRoutes.currentAccount())
        return try JSONEncoder().encode(seen.withLock { $0 })
    }


    private static func configuration() throws -> RuntimeConfiguration {
        try RuntimeConfiguration(cognitoUserPoolIdentifier: "eu-west-2_Staged",
                                 cognitoAppClientIdentifier: "offline-mobile",
                                 apiBaseURL: "https://migration.invalid")
    }

    private static func fields(_ request: URLRequest) throws -> [String: String] {
        if let data = request.httpBody { return try JSONDecoder().decode([String: String].self, from: data) }
        guard let stream = request.httpBodyStream else { throw URLError(.cannotDecodeContentData) }
        stream.open()
        defer { stream.close() }
        guard let fields = try JSONSerialization.jsonObject(with: stream) as? [String: String] else {
            throw URLError(.cannotDecodeContentData)
        }
        return fields
    }

    @MainActor private static func recover(_ input: Data) async throws -> Data {
        struct Reset: Decodable, Sendable { let identifier, replacement, code: String; let retry: Bool }
        struct Attempt: Encodable, Sendable { let identifier, code, password: String }
        struct Trace: Encodable, Sendable {
            var requests = [String]()
            var attempts = [Attempt]()
            var completed = false
        }
        let reset = try JSONDecoder().decode(Reset.self, from: input)
        let log = Mutex(Trace())
        let transport = SessionTransport.session { request in
            let values = try fields(request)
            let user = values["Username"] ?? ""
            switch request.value(forHTTPHeaderField: "X-Amz-Target") {
            case "AWSCognitoIdentityProviderService.ForgotPassword":
                log.withLock { $0.requests.append(user) }
                return Reply()
            case "AWSCognitoIdentityProviderService.ConfirmForgotPassword":
                let code = values["ConfirmationCode"] ?? ""
                let attempt = Attempt(identifier: user, code: code, password: values["Password"] ?? "")
                log.withLock { $0.attempts.append(attempt) }
                return code == reset.code ? Reply() :
                    Reply(status: 400, bytes: Data(#"{"__type":"CodeMismatchException"}"#.utf8))
            default: throw URLError(.unsupportedURL)
            }
        }
        defer { SessionTransport.close(transport) }
        let runtime = try PlatformRuntime(configuration: configuration(), transport: transport)
        let login = Store(initialState: LoginFeature.State()) { LoginFeature() } withDependencies: {
            $0.sessionRuntime = .live(platform: { runtime })
        }
        login.send(.emailChanged(reset.identifier))
        login.send(.recovery(.open))
        await login.send(.recovery(.submit)).finish()
        login.send(.recovery(.passwordChanged(reset.replacement)))
        if reset.retry {
            login.send(.recovery(.codeChanged(String(reset.code.reversed()))))
            await login.send(.recovery(.submit)).finish()
        }
        login.send(.recovery(.codeChanged(reset.code)))
        await login.send(.recovery(.submit)).finish()
        var observed = log.withLock { $0 }
        observed.completed = login.passwordWasReset && login.recovery == nil && login.showsPasswordField
        return try JSONEncoder().encode(observed)
    }

    private static func surface(_ session: WorkerSession, account: TenantAccount, workflow: String,
                                item: LocalDataWorkSurfaceWorkItem? = nil) -> WorkSurfaceFeature.State {
        let target = LocalDataWizardTarget(workflowId: workflow, forkRequest: "{}", selectedNavigatorId: workflow,
            shell: .init(capturedViewLabels: [], selectedHierarchyPath: []), workflow: .init(requiresFork: false))
        var state = WorkSurfaceFeature.State(session: session, presentationToken: 1, target: target,
                                             isOnline: true, authorAccount: account)
        state.editor = EditorFeature.State(session: session, mode: .item(node: item?.id ?? workflow),
            record: LocalForkRecord(identity: session.identity(workflowId: workflow)), item: item)
        return state
    }

    @MainActor private static func byline(_ person: Worker, _ input: Data) async throws -> Data {
        struct Contribution: Decodable, Sendable {
            let author, date, witness: String
            let directory: [String: String]
        }
        struct Directory: Encodable {
            struct Label: Encodable { let subject: String; let username: String?; let displayName: String }
            let labels: [Label]
        }
        let entry = try JSONDecoder().decode(Contribution.self, from: input)
        let metadata = LocalDataWorkSurfaceRowMetadata(createdAt: entry.date, grid: .nA(.init()),
            witness: entry.witness, index: nil, createdBy: entry.author)
        let name = person.workflow
        let card = LocalDataWorkSurfaceContributionCard(id: name, targetNode: name, datumId: name, title: name,
            attributedPhase: .init(text: "Inspection", kind: .attributedPhase), attributedPhaseRequiresRemediation: false,
            notePreview: nil, photos: [], metadata: metadata, report: .init(id: name, title: name,
                headerLabels: [], context: [], note: nil, footer: []))
        let item = LocalDataWorkSurfaceWorkItem(id: name, quantity: 1, draftPhotos: [], title: name, titleLabels: [],
            severity: nil, status: .init(value: .init(label: "Open", open: true), label: .init(text: "Open", kind: .status)),
            notePreview: nil, metadata: metadata, contributions: .init(primary: .init(id: name, title: name), perDatum: [card]))
        let identity = try person.wire(issuer: "offline-\(UUID().uuidString)")
        let account = try JSONDecoder().decode(TenantAccount.self, from: identity)
        guard let scope = account.workerScopes.first(where: { $0.roleIndex == person.selected }) else {
            throw NativeFailure("No Worker workspace for the contribution")
        }
        let state = surface(WorkerSession(localData: .live(scope: scope)), account: account, workflow: name, item: item)
        defer {
            if let key = state.authorScope?.storageKey { UserDefaults.standard.removeObject(forKey: key) }
        }
        let store = Store(initialState: state) { WorkSurfaceFeature() } withDependencies: {
            $0.projectMemberLabels = ProjectMemberLabels(fetch: { _, project, subjects in
                let labels = subjects.compactMap { subject -> Directory.Label? in
                    guard project == person.project, let text = entry.directory[subject] else { return nil }
                    return Directory.Label(subject: subject, username: text.contains("@") ? nil : text, displayName: text)
                }
                let data = try JSONEncoder().encode(Directory(labels: labels))
                return try JSONDecoder().decode(TenantMemberLabelsResponse.self, from: data)
            })
        }
        let refresh = store.send(.refreshAuthorLabels(store.visibleAuthorSubjects, online: true))
        defer { refresh.cancel() }
        let deadline = ContinuousClock.now + .seconds(4)
        while store.authors.resolved[entry.author] == nil && ContinuousClock.now < deadline {
            try await Task.sleep(for: .milliseconds(5))
        }
        guard let editor = store.editor,
              let presentation = EditorPresentationMapping.presentation(for: editor, authors: store.authors),
              let detail = presentation.detailCard else { throw NativeFailure("No contribution byline displayed") }
        return try JSONEncoder().encode(detail.metadata)
    }


    private struct SessionSeed: Sendable {
        let environment: CognitoEnvironment
        let id: SessionAccount
        let start = Date(timeIntervalSince1970: 2_000_000_000)
        let slot = KeychainCredentialStore(service: "offline.migration." + UUID().uuidString, slot: UUID().uuidString)
        let lifetime: TimeInterval

        init(_ subject: String, lifetime: TimeInterval = 48 * 3600) throws {
            self.environment = try CognitoEnvironment(configuration: configuration())
            self.id = SessionAccount(subject: subject)
            self.lifetime = lifetime
        }

        func token() throws -> String {
            struct Claims: Encodable { let sub, iss, aud: String; let exp: TimeInterval }
            let claims = Claims(sub: id.subject, iss: environment.issuer, aud: environment.appClientIdentifier,
                                exp: start.addingTimeInterval(lifetime).timeIntervalSince1970)
            return "offline." + (try JSONEncoder().encode(claims)).base64EncodedString() + ".stub"
        }

        func provision(workspace: Data? = nil) throws {
            try slot.store(StoredSession(account: id, idToken: token(), accessToken: "offline-access",
                refreshToken: "offline-refresh", idTokenExpiresAt: start.addingTimeInterval(lifetime),
                sessionExpiresAt: start.addingTimeInterval(48 * 3600), workspace: workspace))
        }

        func client(_ transport: URLSession, now: @escaping @Sendable () -> Date,
                    wait: Int = 8000) throws -> SessionRuntimeClient {
            let session = SessionClient(identity: CognitoIdentityClient(environment: environment, transport: transport),
                                        credentials: slot, now: now)
            let platform = PlatformRuntime(configuration: try configuration(), transport: transport, session: session)
            return .live(platform: { platform }, accountTimeout: .milliseconds(wait))
        }
    }

    @MainActor private static func app(_ runtime: SessionRuntimeClient, state: AppFeature.State) -> StoreOf<AppFeature> {
        Store(initialState: state) { AppFeature() } withDependencies: {
            $0.sessionRuntime = runtime
            dependencies(&$0)
        }
    }

    @MainActor private static func settle(_ store: StoreOf<AppFeature>, task: StoreTask, challenge: Bool = false) async throws {
        defer { task.cancel() }
        // A successfully mounted app has a perpetual expiry timer. Wait for the
        // visible destination, then release that timer rather than waiting on it.
        let deadline = ContinuousClock.now + .seconds(5)
        while ContinuousClock.now < deadline {
            switch store.session {
            case .workspace: return
            case .signedOut(let login):
                if store.launch == .unavailable || login.inlineError != nil ||
                    (challenge && login.requiresNewPassword) { return }
            }
            try await Task.sleep(for: .milliseconds(5))
        }
        throw NativeFailure("Authentication did not reach a destination")
    }

    @MainActor private static func noWorker(_ input: Data) async throws -> Data {
        struct Empty: Decodable { let subject, project: String }
        struct Reasons: Encodable { let unassigned, administrator: String? }
        let person = try JSONDecoder().decode(Empty.self, from: input)
        func message(_ admin: Bool) async throws -> String? {
            let seed = try SessionSeed(person.subject)
            defer { try? seed.slot.clear() }
            try seed.provision()
            let body = try accountResponse(issuer: seed.environment.issuer, subject: person.subject,
                project: person.project, stages: [], admin: admin)
            let transport = SessionTransport.session { request in
                guard request.url?.path == "/me" else { throw URLError(.unsupportedURL) }
                return Reply(bytes: body)
            }
            defer { SessionTransport.close(transport) }
            let store = try app(seed.client(transport, now: { seed.start }), state: AppFeature.State())
            try await settle(store, task: store.send(.launched))
            if case let .signedOut(login) = store.session, store.launch == .resolved { return login.inlineError }
            return nil
        }
        let unassigned = try await message(false)
        let administrator = try await message(true)
        return try JSONEncoder().encode(Reasons(unassigned: unassigned, administrator: administrator))
    }

    @MainActor private static func foreground(_ person: Worker, _ input: Data) async throws -> Data {
        struct Check: Decodable, Sendable {
            let result: String
            let status: Int
            let remaining: [Int]
            let draft: String
            let elapsedSeconds: Int
        }
        struct Observation: Encodable {
            var checked: Bool
            var signedOut = false
            var explanation: String?
            var active: Scope?
            var sameWorker = false
            var dirty = false
            var notes: String?
            var choices = [Scope]()
        }
        let check = try JSONDecoder().decode(Check.self, from: input)
        let seed = try SessionSeed(person.subject, lifetime: check.result == "renewal" ? 10 : 48 * 3600)
        defer { try? seed.slot.clear() }
        let wire = try person.wire(issuer: seed.environment.issuer)
        let next = try person.wire(issuer: seed.environment.issuer, stages: check.remaining)
        try seed.provision(workspace: wire)
        let clock = Mutex(seed.start)
        let checking = Mutex(false)
        let seen = Mutex(false)
        let transport = SessionTransport.session { request in
            if request.url?.path == "/me" {
                if !checking.withLock({ $0 }) { return Reply(bytes: wire) }
                seen.withLock { $0 = true }
                if check.result == "network" { throw URLError(.networkConnectionLost) }
                return Reply(status: check.status, bytes: check.result == "changed" ? next : Data("{}".utf8))
            }
            if request.value(forHTTPHeaderField: "X-Amz-Target") == "AWSCognitoIdentityProviderService.InitiateAuth",
               check.result == "renewal" {
                seen.withLock { $0 = true }
                return Reply(status: check.status, bytes: Data(#"{"__type":"NotAuthorizedException"}"#.utf8))
            }
            throw URLError(.unsupportedURL)
        }
        defer { SessionTransport.close(transport) }
        let runtime = try seed.client(transport, now: { clock.withLock { $0 } })
        guard let user = try await runtime.restoreAccount(),
              case let .available(authorization) = try await runtime.restoreWorkspace(user) else {
            throw NativeFailure("The initially granted workspace could not open")
        }
        var workspace = WorkspaceFeature.State(authorization: authorization)
        guard let option = workspace.selectionOptions.first(where: { $0.id.roleIndex == person.selected }) else {
            throw NativeFailure("The foreground check has no active role")
        }
        var worker = mounted(option.scope)
        var editing = surface(worker.session, account: authorization.account, workflow: person.workflow)
        editing.editor?.notesText = check.draft
        editing.editor?.isDirty = true
        editing.editor?.isContentDirty = true
        worker.surface = editing
        workspace.worker = worker
        workspace.selectedID = option.id
        let initial = AppFeature.State(launch: .resolved, session: .workspace(workspace))
        let store = app(runtime, state: initial)
        clock.withLock { $0 = seed.start.addingTimeInterval(TimeInterval(check.elapsedSeconds)) }
        checking.withLock { $0 = true }
        await store.send(.becameActive).finish()
        var result = Observation(checked: seen.withLock { $0 })
        switch store.session {
        case .signedOut(let login):
            result.signedOut = store.launch == .resolved
            result.explanation = login.inlineError
        case .workspace(let current):
            result.active = current.worker.map { Scope($0.session) }
            result.sameWorker = current.worker?.lifetime.id == worker.lifetime.id
            result.dirty = current.worker?.surface?.editor?.isDirty == true
            result.notes = current.worker?.surface?.editor?.notesText
            result.choices = current.selectionOptions.map { Scope($0.id) }
        }
        return try JSONEncoder().encode(result)
    }

    @MainActor private static func acquisition(_ person: Worker, _ input: Data) async throws -> Data {
        struct Lag: Decodable, Sendable {
            struct Credentials: Decodable, Sendable { let identifier, temporary, replacement: String }
            let credentials: Credentials
            let operation: String
            let delayMs, restoreLimitMs: Int
        }
        struct Result: Encodable { let requested, opened, interrupted: Bool }
        let lag = try JSONDecoder().decode(Lag.self, from: input)
        let seed = try SessionSeed(person.subject)
        defer { try? seed.slot.clear() }
        let wire = try person.wire(issuer: seed.environment.issuer)
        let requested = Mutex(false)
        let issued = try JSONEncoder().encode(["AuthenticationResult": [
            "IdToken": seed.token(), "AccessToken": "access", "RefreshToken": "refresh",
        ]])
        let challenge = try JSONEncoder().encode(["ChallengeName": "NEW_PASSWORD_REQUIRED", "Session": "first-sign-in"])
        let transport = SessionTransport.session { request in
            if request.url?.path == "/me" {
                requested.withLock { $0 = true }
                return Reply(bytes: wire, delay: lag.delayMs)
            }
            switch request.value(forHTTPHeaderField: "X-Amz-Target") {
            case "AWSCognitoIdentityProviderService.InitiateAuth":
                return Reply(bytes: lag.operation == "firstPassword" ? challenge : issued)
            case "AWSCognitoIdentityProviderService.RespondToAuthChallenge":
                return Reply(bytes: issued)
            default: throw URLError(.unsupportedURL)
            }
        }
        defer { SessionTransport.close(transport) }
        let runtime = try seed.client(transport, now: { seed.start }, wait: lag.restoreLimitMs)
        let initial = AppFeature.State(launch: lag.operation == "restore" ? .pending : .resolved)
        let store = app(runtime, state: initial)
        if lag.operation == "restore" {
            try seed.provision()
            try await settle(store, task: store.send(.launched))
        } else {
            store.send(.session(.signedOut(.emailChanged(lag.credentials.identifier))))
            store.send(.session(.signedOut(.submitTapped)))
            store.send(.session(.signedOut(.passwordChanged(lag.credentials.temporary))))
            let signIn = store.send(.session(.signedOut(.submitTapped)))
            try await settle(store, task: signIn, challenge: lag.operation == "firstPassword")
            if lag.operation == "firstPassword" {
                guard case let .signedOut(login) = store.session, login.requiresNewPassword else {
                    throw NativeFailure("The provider challenge did not reach the first-password form")
                }
                store.send(.session(.signedOut(.newPasswordChanged(lag.credentials.replacement))))
                try await settle(store, task: store.send(.session(.signedOut(.submitTapped))))
            }
        }
        let opened: Bool
        if case .workspace = store.session { opened = true } else { opened = false }
        return try JSONEncoder().encode(Result(requested: requested.withLock { $0 }, opened: opened,
                                               interrupted: store.launch == .unavailable))
    }

    @MainActor static func observe(_ name: String, _ input: Data) async throws -> Data {
        guard ProcessInfo.processInfo.environment["MIGRATION_MEMORY_CREDENTIALS"] == "1" else {
            throw NativeBlocked("Credential isolation is unavailable")
        }
        switch name {
        case "Reset password by username": return try await recover(input)
        case "Sign in without Worker grants": return try await noWorker(input)
        default: break
        }
        let worker = try JSONDecoder().decode(Worker.self, from: input)
        switch name {
        case "Worker workspace choices": return try await choices(worker)
        case "Change Worker role in one project": return try await isolation(worker, input)
        case "Worker and account requests": return try await requests(worker, input)
        case "Contribution author shown to a Worker": return try await byline(worker, input)
        case "Foreground grant validation": return try await foreground(worker, input)
        case "Acquire delayed grants": return try await acquisition(worker, input)
        default: throw NativeFailure("Unsupported session operation \(name)")
        }
    }
}
