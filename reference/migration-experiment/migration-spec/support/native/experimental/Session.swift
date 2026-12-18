import Foundation
import Synchronization
import VisarisContracts
import VisarisInspectCore
@testable import VisarisInspectWorker
@testable import VisarisLocalData

enum SessionAdapter {
    private enum BindingError: Error { case unknownOperation(String), missingSnapshot, invalidPhoto }

    private struct Worker: Decodable, Sendable {
        let subject, project, workflow: String
        let selected: Int
        let stages: [Int]
        let administrator: Bool
    }

    private struct Scope: Encodable {
        let project: String
        let stage: Int
        init(_ session: WorkerSession) {
            project = session.projectID
            stage = session.roleIndex
        }
        init(project: String, stage: Int) {
            self.project = project
            self.stage = stage
        }
    }

    private struct Check: Decodable, Sendable {
        let result, draft: String
        let remaining: [Int]
        let status, elapsedSeconds: Int
    }

    private struct Credentials: Decodable {
        let identifier, temporary, replacement: String
    }

    private struct Traffic: Sendable, Encodable {
        var discovery: [String?] = []
        var project: [String?] = []
        var checked = false
        var timeout: TimeInterval?
        var defaultTimeout: TimeInterval?
    }

    private struct Account {
        let subject, project: String
        let stages: [Int]
        let administrator: Bool

        init(_ worker: Worker, includeAdministrator: Bool = false) {
            self.init(subject: worker.subject, project: worker.project, stages: worker.stages,
                      administrator: includeAdministrator && worker.administrator)
        }

        init(subject: String, project: String, stages: [Int], administrator: Bool) {
            self.subject = subject
            self.project = project
            self.stages = stages
            self.administrator = administrator
        }

        func payload(issuer: String, stages changed: [Int]? = nil) throws -> Data {
            try WorkerEnvironment.account(issuer: issuer, subject: subject, projects: [project],
                                          roles: changed ?? stages, administrator: administrator)
        }
    }

    /// Only the provider, the server, wall clock and device credentials are simulated.
    /// The same repository and credential slot survive every selection in this run.
    private final class Device: Sendable {
        static let start = Date(timeIntervalSince1970: 2_000_000_000)
        let home = URL(filePath: FileManager.default.currentDirectoryPath)
        let platform: PlatformRuntime

        init(_ account: Account, operation: String = "restore", check: Check? = nil) throws {
            struct Claims: Encodable {
                let sub, iss, aud: String
                let exp: TimeInterval
            }
            let configuration = try RuntimeConfiguration(
                cognitoUserPoolIdentifier: "eu-west-2_Staged", cognitoAppClientIdentifier: "offline-mobile",
                apiBaseURL: "https://migration.invalid"
            )
            let provider = try CognitoEnvironment(configuration: configuration)
            let base = try account.payload(issuer: provider.issuer)
            let changed = try account.payload(issuer: provider.issuer, stages: check?.remaining)
            let expiry = Self.start.addingTimeInterval(check?.result == "renewal" ? 10 : 48 * 3600)
            let claims = Claims(sub: account.subject, iss: provider.issuer,
                                aud: provider.appClientIdentifier, exp: expiry.timeIntervalSince1970)
            let body = try JSONEncoder().encode(claims).base64EncodedString()
                .replacingOccurrences(of: "=", with: "")
                .replacingOccurrences(of: "+", with: "-")
                .replacingOccurrences(of: "/", with: "_")
            let token = "offline." + body + ".signature"
            let slot = Mutex<Data?>(nil)
            let credentials = CredentialStore(
                load: { slot.withLock { $0 } }, save: { value in slot.withLock { $0 = value } },
                clear: { slot.withLock { $0 = nil } }
            )
            if operation == "restore" {
                try credentials.store(StoredSession(
                    account: SessionAccount(subject: account.subject), idToken: token,
                    accessToken: "access", refreshToken: "refresh", idTokenExpiresAt: expiry,
                    sessionExpiresAt: Self.start.addingTimeInterval(48 * 3600)
                ))
            }
            let issued = try JSONEncoder().encode(["AuthenticationResult": [
                "IdToken": token, "AccessToken": "access", "RefreshToken": "refresh",
            ]])
            let challenge = try JSONEncoder().encode(["ChallengeName": "NEW_PASSWORD_REQUIRED", "Session": "first"])
            let observed = Recorder()
            self.recorder = observed
            let transport = HTTPTransportPort(send: { request in
                let role = Self.header("X-Visaris-Active-Role", request)
                let rechecking = observed.checking.withLock { $0 }
                if request.url.path == "/me" {
                    observed.traffic.withLock {
                        $0.discovery.append(role)
                        $0.timeout = request.timeout
                        $0.defaultTimeout = URLRequest(url: request.url, cachePolicy: .reloadIgnoringLocalCacheData).timeoutInterval
                        if rechecking { $0.checked = true }
                    }
                    if rechecking, let check {
                        switch check.result {
                        case "changed": return HTTPResponse(status: 200, body: changed)
                        case "network": throw URLError(.networkConnectionLost)
                        case "http": return HTTPResponse(status: check.status, body: Data("{}".utf8))
                        default: break
                        }
                    }
                    return HTTPResponse(status: 200, body: base)
                }
                switch Self.header("X-Amz-Target", request) {
                case "AWSCognitoIdentityProviderService.InitiateAuth":
                    if rechecking, let check, check.result == "renewal" {
                        observed.traffic.withLock { $0.checked = true }
                        return HTTPResponse(status: check.status, body: Data(#"{"__type":"NotAuthorizedException"}"#.utf8))
                    }
                    return HTTPResponse(status: 200, body: operation == "firstPassword" ? challenge : issued)
                case "AWSCognitoIdentityProviderService.RespondToAuthChallenge":
                    return HTTPResponse(status: 200, body: issued)
                default:
                    guard request.url.path.hasPrefix("/projects/") else { throw URLError(.notConnectedToInternet) }
                    observed.traffic.withLock { $0.project.append(role) }
                    return HTTPResponse(status: 202, body: Data())
                }
            }, stream: { request in
                observed.traffic.withLock { $0.project.append(Self.header("X-Visaris-Active-Role", request)) }
                return AsyncThrowingStream { stream in
                    stream.yield(.response(200))
                    stream.yield(.bytes(Data(#"{"configurations":[],"workflows":[],"partial":[]}"#.utf8)))
                    stream.finish()
                }
            })
            let root = home
            self.platform = try PlatformRuntime(
                configuration: configuration, transport: transport, credentials: credentials,
                localData: WorkerLocalDataRepository(open: { scope in
                    let paths = try scope.paths(applicationSupport: root)
                    let key = try LocalDataEncryptionKeyStore().key(account: paths.keyAccount, database: paths.database)
                    return try WorkerEnvironment.runtime(paths: paths, key: key)
                }), now: { observed.clock.withLock { $0 } }
            )
        }

        final class Recorder: Sendable {
            let traffic = Mutex(Traffic())
            let checking = Mutex(false)
            let clock = Mutex(Device.start)
        }
        let recorder: Recorder

        private static func header(_ name: String, _ request: HTTPRequest) -> String? {
            request.headers.first { $0.key.caseInsensitiveCompare(name) == .orderedSame }?.value
        }

        var feature: AppFeature {
            let dependencies = WorkerDependencies(
                remote: .live(platform: platform), connectivity: ConnectivityClient { AsyncStream { $0.finish() } },
                outboundRetry: .live(), photoCapture: PhotoCaptureClient { .presentationUnavailable },
                configurations: platform.configurations, surfaceExport: nil
            )
            return AppFeature(session: platform.sessionRuntime, workspace: WorkspaceFeature(
                platform: platform, dependencies: dependencies, feedbackPort: nil
            ))
        }

        func workspace() async throws -> WorkspaceFeature.State {
            let runtime = platform.sessionRuntime
            guard let user = try await runtime.restoreAccount() else {
                throw NativeFailure("The signed-in account could not be restored")
            }
            let current = try await runtime.currentAccount(user)
            return try await WorkspacePreparation(platform: platform, account: current).prepare()
        }
    }

    /// Await the chooser's activation effect, ending at the opened workspace
    /// before the view subscribes to unrelated background delivery.
    private static func select(
        _ id: Int, in state: inout WorkspaceFeature.State, device: Device
    ) async throws -> WorkerSession {
        let feature = device.feature.workspace
        let emitted = Mutex<[WorkspaceFeature.Action]>([])
        let change = feature.reduce(&state, .select(id))
        for step in change.steps {
            switch step.body {
            case .cancel: continue
            case let .send(action): emitted.withLock { $0.append(action) }
            case let .run(perform):
                await perform { action in emitted.withLock { $0.append(action) } }
            }
        }
        for action in emitted.withLock({ $0 }) {
            _ = feature.reduce(&state, action)
        }
        guard state.selection == id, let worker = state.worker else {
            throw NativeFailure(state.selectionError ?? "Selecting the membership did not open a Worker session")
        }
        return worker.session
    }

    private static func select(
        stage: Int, in state: inout WorkspaceFeature.State, device: Device
    ) async throws -> WorkerSession {
        guard let slot = state.options.first(where: { $0.membership.roleIndex == stage }) else {
            throw NativeFailure("The assigned Worker stage was absent from the workspace")
        }
        return try await select(slot.id, in: &state, device: device)
    }

    private static func choices(_ person: Worker) async throws -> Data {
        struct Option: Encodable {
            let offered, opened: Scope
            let label: String
        }
        let device = try Device(Account(person, includeAdministrator: true))
        var state: WorkspaceFeature.State
        do { state = try await device.workspace() }
        catch RemoteFailure.responseUndecodable {
            throw NativeFailure("The account decoder rejected the supplied project grants before workspace selection")
        }
        var result: [Option] = []
        for slot in state.snapshot.selectionOptions {
            guard let offered = state.options.first(where: { $0.id == slot.id }) else {
                throw NativeFailure("A displayed workspace choice has no membership")
            }
            let session = try await select(slot.id, in: &state, device: device)
            result.append(Option(offered: Scope(project: offered.membership.tenant, stage: offered.membership.roleIndex), opened: Scope(session), label: slot.label))
        }
        return try JSONEncoder().encode(result)
    }

    private static func isolation(_ worker: Worker, _ input: Data) async throws -> Data {
        struct Change: Decodable { let next: Int; let photo: String }
        struct Observation: Encodable {
            let role: Int
            let pending: [String]
            let evidence: String?
            let store, key, lease: String
        }
        struct Trace: Encodable { let first, second, reopened: Observation }
        let change = try JSONDecoder().decode(Change.self, from: input)
        let device = try Device(Account(worker))
        var state = try await device.workspace()
        func read(_ stage: Int, evidenceKey: String? = nil) async throws -> Observation {
            let session = try await select(stage: stage, in: &state, device: device)
            let paths = try session.localData.scope.paths(applicationSupport: device.home)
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
                id = try objects.put([change.photo], onInsert: { _ in })[0]
            }
            let key = try LocalDataEncryptionKeyStore().key(account: paths.keyAccount, database: paths.database)
            return Observation(role: session.roleIndex, pending: try await session.localData.requestedWorkflowIds(),
                               evidence: try objects.get([id])[0], store: paths.database.standardizedFileURL.path,
                               key: LocalDataDigest.sha256(key),
                               lease: session.interest.lease)
        }
        let first = try await read(worker.selected)
        guard let bytes = Data(base64Encoded: change.photo) else { throw BindingError.invalidPhoto }
        let id = LocalDataDigest.sha256(bytes)
        let second = try await read(change.next, evidenceKey: id)
        let reopened = try await read(worker.selected, evidenceKey: id)
        return try JSONEncoder().encode(Trace(first: first, second: second, reopened: reopened))
    }

    private static func requests(_ person: Worker, _ input: Data) async throws -> Data {
        struct Script: Decodable { let operations: [String] }
        let device = try Device(Account(person))
        var state = try await device.workspace()
        let session = try await select(stage: person.selected, in: &state, device: device)
        let remote = WorkerRemoteClient.live(platform: device.platform)
        let discovery = device.platform.remote(for: SessionAccount(subject: session.subject))
        _ = try await discovery.send(ContractRoutes.currentAccount())
        for operation in try JSONDecoder().decode(Script.self, from: input).operations {
            switch operation {
            case "fork": try await remote.forkWorkflow(session, "{}")
            case "prefix": try await remote.publishWorkflowPrefix(session, "{}")
            case "sync": try await remote.deliverWorkSync(session, person.workflow, #"{"datums":[]}"#)
            case "photo": try await remote.deliverPhoto(session, Data([0, 255]).base64EncodedString())
            case "signOff": try await remote.deliverSignOff(session, person.workflow)
            case "observe":
                for try await body in try await remote.observeWorkflows(session) {
                    let changes = try await session.localData.observeWorkflows(body)
                    _ = try await session.interest.committed(
                        subject: session.subject, body: body, changedWorkflowIDs: changes.changedWorkflowIds)
                }
            case "renew", "request":
                // A repair is advertised in the next observation lease PUT.
                if operation == "request" {
                    try await remote.requestInformation(session, [
                        LocalDataInformationRequest(workflowId: person.workflow, kind: .datum, id: person.workflow)
                    ])
                }
                if let next = try await session.interest.nextLease(
                    workflows: session.localData.forks(), requested: session.localData.requestedWorkflowIds()
                ) {
                    try await remote.renewObservation(session, next.body)
                }
            case "history": try await remote.requestContributionHistory(session)
            default: throw BindingError.unknownOperation(operation)
            }
        }
        return try JSONEncoder().encode(device.recorder.traffic.withLock { $0 })
    }

    private static func foreground(_ person: Worker, _ input: Data) async throws -> Data {
        struct Result: Encodable {
            let checked: Bool
            var signedOut = false
            var explanation: String?
            var active: Scope?
            var sameWorker = false
            var dirty = false
            var notes: String?
            var choices = [Scope]()
        }
        let check = try JSONDecoder().decode(Check.self, from: input)
        let device = try Device(Account(person), check: check)
        var workspace = try await device.workspace()
        let session = try await select(stage: person.selected, in: &workspace, device: device)
        let target = LocalDataWizardTarget(workflowId: person.workflow, forkRequest: "{}",
            selectedNavigatorId: person.workflow, shell: .init(capturedViewLabels: [], selectedHierarchyPath: []),
            workflow: .init(requiresFork: false))
        var surface = WorkSurfaceFeature.State(session: session, presentationToken: 1, target: target, isOnline: true)
        var editor = EditorFeature.State(session: session, mode: .item(node: person.workflow),
            record: LocalForkRecord(identity: session.identity(workflowId: person.workflow)), item: nil)
        editor.notesText = check.draft
        editor.isDirty = true
        editor.isContentDirty = true
        surface.editor = editor
        workspace.worker?.hasStarted = true
        workspace.worker?.surface = surface

        var state = AppFeature.State(sessionID: 1, route: .workspace(workspace))
        let feature = device.feature
        let initial = state.snapshot
        device.recorder.clock.withLock { $0 = Device.start.addingTimeInterval(TimeInterval(check.elapsedSeconds)) }
        device.recorder.checking.withLock { $0 = true }
        guard let event = feature.input(.becameActive, from: initial.context, current: initial) else {
            throw NativeFailure("The app did not accept the foreground event")
        }
        // Drive the account transition and any delivery shutdown to completion.
        // The subsequent view render and recurring subscriptions are outside it.
        var pending = [event]
        while !pending.isEmpty {
            let action = pending.removeFirst()
            let effects = feature.reduce(&state, action)
            switch action {
            case .acquired, .signedOut: continue
            default: break
            }
            for step in effects.steps {
                switch step.body {
                case .cancel: continue
                case let .send(next): pending.append(next)
                case let .run(perform):
                    let sent = Mutex<[AppFeature.Action]>([])
                    await perform { action in sent.withLock { $0.append(action) } }
                    pending += sent.withLock { $0 }
                }
            }
        }
        var result = Result(checked: device.recorder.traffic.withLock { $0.checked })
        switch state.route {
        case let .signedOut(login):
            result.signedOut = true
            result.explanation = login.snapshot.inlineError
        case let .workspace(current):
            result.choices = current.options.map { Scope(project: $0.membership.tenant, stage: $0.membership.roleIndex) }
            result.active = current.worker.map { Scope($0.session) }
            result.sameWorker = current.worker != nil && current.token == workspace.token &&
                state.sessionID == initial.sessionID && current.worker?.session.interest === session.interest
            result.dirty = current.worker?.surface?.editor?.isDirty == true
            result.notes = current.worker?.surface?.editor?.notesText
        default: break
        }
        return try JSONEncoder().encode(result)
    }

    private static func snapshot(
        _ controller: AppController,
        matching ready: @escaping @Sendable (AppSnapshot) -> Bool
    ) async throws -> AppSnapshot {
        let stream = await controller.snapshots()
        return try await withThrowingTaskGroup(of: AppSnapshot.self) { group in
            group.addTask {
                for await value in stream where ready(value) { return value }
                throw BindingError.missingSnapshot
            }
            group.addTask {
                // Guard against a hung observer. This never supplies a grant
                // timeout, an interrupted restoration or a successful result.
                try await Task.sleep(for: .seconds(10))
                throw BindingError.missingSnapshot
            }
            defer { group.cancelAll() }
            guard let value = try await group.next() else { throw BindingError.missingSnapshot }
            return value
        }
    }

    private static func login(
        _ device: Device, credentials: Credentials? = nil, challenge: Bool = false
    ) async throws -> AppSnapshot {
        let controller = AppController(feature: device.feature)
        do {
            let initial = try await snapshot(controller) { $0.phase == .pending }
            await controller.send(.launched, from: initial)
            if let credentials {
                let email = try await snapshot(controller) { $0.phase == .signedOut }
                await controller.send(.login(.emailChanged(email: credentials.identifier)), from: email)
                await controller.send(.login(.submitTapped(password: "")), from: email)
                let password = try await snapshot(controller) { $0.login?.showsPasswordField == true }
                await controller.send(.login(.submitTapped(password: credentials.temporary)), from: password)
                if challenge {
                    let form = try await snapshot(controller) {
                        $0.login?.requiresNewPassword == true || $0.login?.inlineError != nil || $0.phase == .workspace
                    }
                    guard form.login?.requiresNewPassword == true else {
                        throw NativeFailure("No first-password form followed the provider challenge")
                    }
                    await controller.send(.login(.submitTapped(password: credentials.replacement)), from: form)
                }
            }
            let result = try await snapshot(controller) {
                $0.phase == .workspace || $0.phase == .unavailable || $0.login?.inlineError != nil
            }
            await controller.dispose()
            return result
        } catch {
            await controller.dispose()
            throw error
        }
    }

    private static func noWorker(_ input: Data) async throws -> Data {
        struct Person: Decodable { let subject, project: String }
        struct Explanations: Encodable { let unassigned, administrator: String? }
        let person = try JSONDecoder().decode(Person.self, from: input)
        func reason(_ administrator: Bool) async throws -> String? {
            let account = Account(subject: person.subject, project: person.project, stages: [], administrator: administrator)
            let view = try await login(Device(account))
            if let workspace = view.workspace, workspace.worker == nil, workspace.selectionOptions.isEmpty {
                return workspace.emptySelectionMessage
            }
            return view.login?.inlineError
        }
        let unassigned = try await reason(false)
        let administrator = try await reason(true)
        return try JSONEncoder().encode(Explanations(unassigned: unassigned, administrator: administrator))
    }

    private static func acquisition(_ person: Worker, _ input: Data) async throws -> Data {
        struct Access: Decodable { let credentials: Credentials }
        struct Attempt: Encodable { let requested, opened: Bool; let timeout: TimeInterval? }
        struct Timings: Encodable {
            let restore, signIn, firstPassword: Attempt
            let normalTimeout, defaultTimeout: TimeInterval
        }
        let access = try JSONDecoder().decode(Access.self, from: input)
        // Observe the default policy on a separate, ordinary account request.
        // There is no fixture-supplied deadline on the shared transport.
        let normal = try Device(Account(person))
        guard let account = try await normal.platform.sessionRuntime.restoreAccount() else {
            throw NativeFailure("The reference account could not be restored")
        }
        _ = try await normal.platform.remote(for: account).send(ContractRoutes.currentAccount())
        let ordinary = normal.recorder.traffic.withLock { $0 }
        guard let defaultTimeout = ordinary.defaultTimeout else {
            throw NativeFailure("No ordinary account request was made")
        }
        func attempt(_ operation: String) async throws -> Attempt {
            let device = try Device(Account(person), operation: operation)
            let view = try await login(device, credentials: operation == "restore" ? nil : access.credentials,
                                       challenge: operation == "firstPassword")
            let traffic = device.recorder.traffic.withLock { $0 }
            return Attempt(requested: !traffic.discovery.isEmpty, opened: view.phase == .workspace, timeout: traffic.timeout)
        }
        let restore = try await attempt("restore")
        let signIn = try await attempt("signIn")
        let firstPassword = try await attempt("firstPassword")
        return try JSONEncoder().encode(Timings(restore: restore, signIn: signIn, firstPassword: firstPassword,
                                                 normalTimeout: ordinary.timeout ?? defaultTimeout,
                                                 defaultTimeout: defaultTimeout))
    }

    static func observe(_ name: String, _ input: Data) async throws -> Data {
        if name == "Sign in without Worker grants" { return try await noWorker(input) }
        let person = try JSONDecoder().decode(Worker.self, from: input)
        switch name {
        case "Worker workspace choices": return try await choices(person)
        case "Change Worker role in one project": return try await isolation(person, input)
        case "Worker and account requests": return try await requests(person, input)
        case "Foreground grant validation": return try await foreground(person, input)
        case "Worker grant request durations": return try await acquisition(person, input)
        default: throw BindingError.unknownOperation(name)
        }
    }
}

