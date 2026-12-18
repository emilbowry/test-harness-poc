#if LEGACY
import Foundation
import VisarisContracts
import VisarisLocalData
import ComposableArchitecture
@testable import VisarisInspectApplication

private enum Failure: Error {
    case unavailable, unexpectedRequest, outsideScratch, timeout, wrongScreen
}

// Wait for the launch result itself. A successful launch keeps an expiry
// effect running until sign-out, so waiting for every effect would deadlock.
@MainActor
private func resolved(_ store: StoreOf<AppFeature>) async {
    for await phase in store.publisher.launch.values {
        if phase != .pending && phase != .resolving { return }
    }
}

private func rejection(_ message: String) -> CognitoFailure {
    .statusRejected(operation: "InitiateAuth", status: 400, type: "Denied",
                    message: message, body: Data())
}

private func offline() -> SessionRuntimeClient {
    SessionRuntimeClient(
        restoreAccount: { nil },
        signIn: { _, _ in throw Failure.unexpectedRequest },
        completeNewPassword: { _, _ in throw Failure.unexpectedRequest },
        currentAccount: { _ in throw Failure.unexpectedRequest },
        restoreWorkspace: { _ in throw Failure.unexpectedRequest },
        expireSession: { _ in false },
        signOut: { _ in throw Failure.unexpectedRequest }
    )
}

private func isolate(_ dependencies: inout DependencyValues) {
    dependencies.outboundRetry = .live()
    dependencies.connectivity = ConnectivityClient(changes: { AsyncStream { $0.finish() } })
    dependencies.workerRemote = WorkerRemoteClient(
        observeWorkflows: { _ in throw Failure.unexpectedRequest },
        renewObservation: { _, _ in throw Failure.unexpectedRequest },
        requestContributionHistory: { _ in throw Failure.unexpectedRequest },
        forkWorkflow: { _, _ in throw Failure.unexpectedRequest },
        publishWorkflowPrefix: { _, _ in throw Failure.unexpectedRequest },
        deliverWorkSync: { _, _, _ in throw Failure.unexpectedRequest },
        deliverSignOff: { _, _ in throw Failure.unexpectedRequest },
        deliverPhoto: { _, _ in throw Failure.unexpectedRequest },
        requestInformation: { _, _ in throw Failure.unexpectedRequest }
    )
}

@MainActor
private func app(_ runtime: SessionRuntimeClient) -> StoreOf<AppFeature> {
    Store(initialState: AppFeature.State()) { AppFeature() } withDependencies: {
        isolate(&$0)
        $0.sessionRuntime = runtime
    }
}

struct Interaction: Sendable {
    enum Kind: Sendable { case email, password, submit, reject, challenge, unsupported }
    let kind: Kind
    let value: String
}
struct Login: Sendable { let actions: [Interaction] }

struct Form: Sendable, Encodable {
    let button, email, password: String
    let showPassword, replacementHint, pending: Bool
    let message: String
    let request: [String]
}

@MainActor
func observeLogin(_ input: Login) async throws -> Form {
    let request = LockIsolated<[String]>([])
    let response = LockIsolated(Interaction(kind: .submit, value: ""))
    let (started, signal) = AsyncStream<Void>.makeStream()
    let (replies, release) = AsyncStream<Void>.makeStream()
    defer { release.finish(); signal.finish() }
    var runtime = offline()
    runtime.signIn = { email, password in
        request.setValue([email, password])
        let reply = response.value
        switch reply.kind {
        case .unsupported: throw CognitoFailure.challengeUnsupported(reply.value)
        case .challenge: return .newPasswordRequired(.init(username: email, session: reply.value))
        case .reject: throw rejection(reply.value)
        default:
            signal.yield()
            for await _ in replies { break }
            throw rejection("Interrupted")
        }
    }
    runtime.completeNewPassword = { challenge, password in
        request.setValue([challenge.username, challenge.session, password])
        signal.yield()
        for await _ in replies { break }
        throw rejection("Interrupted")
    }
    let store = app(runtime)
    await store.send(.launched).finish()
    func send(_ action: LoginFeature.Action) -> StoreTask {
        store.send(.session(.signedOut(action)))
    }
    var flight: StoreTask?
    for edit in input.actions {
        guard case .signedOut(let current) = store.session else { throw Failure.wrongScreen }
        switch edit.kind {
        case .email: await send(.emailChanged(edit.value)).finish()
        case .password:
            await send(current.requiresNewPassword ? .newPasswordChanged(edit.value) : .passwordChanged(edit.value)).finish()
        default:
            response.setValue(edit)
            let submitted = send(.submitTapped)
            if edit.kind == .submit && current.showsPasswordField {
                flight = submitted
                for await _ in started { break }
            } else {
                await submitted.finish()
            }
        }
    }
    guard case .signedOut(let form) = store.session else { throw Failure.wrongScreen }
    // Use the same visible bindings as LoginView, including which of the
    // two password inputs supplies the single secure field.
    let result = Form(
        button: form.submitLabel, email: form.email,
        password: form.showsPasswordField ? (form.requiresNewPassword ? form.newPassword : form.password) : "",
        showPassword: form.showsPasswordField, replacementHint: form.requiresNewPassword,
        pending: form.isSubmitting, message: form.inlineError ?? "", request: request.value
    )
    release.finish()
    await flight?.finish()
    return result
}

struct Member: Sendable {
    let project: String
    let stage: Int
}

private func canonicalScratchHome() throws -> String {
    guard let rawHome = ProcessInfo.processInfo.environment["PROJECT_LOCAL_HOME"] else {
        throw Failure.outsideScratch
    }
    return URL(fileURLWithPath: rawHome).resolvingSymlinksInPath().path
}

private func accountCleanupDirectories(subject: String, tenants: [String], removeTenantDirectories: Bool) throws -> [URL] {
    let home = try canonicalScratchHome()
    var dirs: [URL] = []
    var seen = Set<String>()
    for tenant in tenants {
        let paths = try LocalDataAccountPaths.applicationSupport(
            subject: subject, tenant: tenant, configurationOwner: "fixture"
        )
        let accountDir = paths.database.deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
        let canonicalAccount = accountDir.resolvingSymlinksInPath().path
        guard canonicalAccount.hasPrefix(home + "/"),
              accountDir.deletingLastPathComponent().lastPathComponent == "accounts" else {
            throw Failure.outsideScratch
        }
        if seen.insert(canonicalAccount).inserted {
            dirs.append(accountDir)
        }
        if removeTenantDirectories {
            let canonicalTenant = paths.tenantDirectory.resolvingSymlinksInPath().path
            guard canonicalTenant.hasPrefix(home + "/"),
                  paths.tenantDirectory.deletingLastPathComponent().lastPathComponent == "tenants" else {
                throw Failure.outsideScratch
            }
            if seen.insert(canonicalTenant).inserted {
                dirs.append(paths.tenantDirectory)
            }
        }
    }
    return dirs
}

private func account(_ subject: String, _ members: [Member]) throws -> CurrentAccount {
    let home = try canonicalScratchHome()
    let rows: [[String: Any]] = try members.map { member in
        let paths = try LocalDataAccountPaths.applicationSupport(
            subject: subject, tenant: member.project, configurationOwner: "fixture"
        )
        guard paths.database.resolvingSymlinksInPath().path.hasPrefix(home + "/") else {
            throw Failure.outsideScratch
        }
        return ["subject": subject, "kind": "worker", "tenant": member.project, "roleIndex": member.stage]
    }
    let body: [String: Any] = [
        "issuer": "https://issuer.invalid", "subject": subject,
        "email": "ada@example.invalid", "displayName": "Ada North",
        "authority": ["kind": "worker", "memberships": rows] as [String: Any]
    ]
    return try JSONDecoder().decode(CurrentAccount.self, from: JSONSerialization.data(withJSONObject: body))
}

struct Access: Sendable {
    enum Credential: Sendable { case absent, unreadable, unconfigured, stored }
    enum Workspace: Sendable { case available, offline, admin, unsupported }
    enum Action: Sendable { case wait, retry, leave, activate, login, signOut }
    let credential: Credential
    let workspace: Workspace
    let expired: Bool
    let activations: Int
    let action: Action
    let departureError: Bool
}

struct Route: Sendable, Encodable {
    let launch: String
    let activations, requested: [String]
    let screens: [String]
    let message, signedOut: String
}

@MainActor
private func screen(_ store: StoreOf<AppFeature>) -> String {
    switch store.launch {
    case .pending, .resolving: return "progress"
    case .unavailable: return "recovery"
    case .resolved:
        switch store.session {
        case .signedOut(let form):
            return form.email.isEmpty && !form.showsPasswordField && form.submitLabel == "Next"
                ? "email" : "credentials"
        case .workspace(let workspace):
            if workspace.selection == nil { return "chooser" }
            return workspace.worker != nil && workspace.destination == .work ? "work" : "other"
        }
    }
}

@MainActor
func observeAccess(_ input: Access) async throws -> Route {
    let requested = LockIsolated<[String]>([])
    let repaired = LockIsolated(false)
    let expired = LockIsolated(input.expired)
    let departure = LockIsolated("")
    let (replies, release) = AsyncStream<Void>.makeStream()
    defer { release.finish() }
    let runID = UUID().uuidString
    let subject = SessionAccount(subject: "ada-7-\(runID)")
    let isolatedTenant = "Blue-\(runID)"
    let cleanup = try accountCleanupDirectories(subject: subject.subject, tenants: [isolatedTenant],
                                                removeTenantDirectories: true)
    defer { for directory in cleanup { try? FileManager.default.removeItem(at: directory) } }
    var runtime = offline()
    runtime.restoreAccount = {
        if input.activations > 0 { for await _ in replies { break } }
        if repaired.value {
            guard input.credential != .stored else { throw SessionFailure.restoreAlreadyResolved }
            return subject
        }
        switch input.credential {
        case .absent: return nil
        case .unreadable: throw KeychainFailure.recordUnreadable
        case .unconfigured: throw RuntimeConfigurationError.resourceMissing(name: "fixture")
        case .stored: return subject
        }
    }
    runtime.signIn = { _, _ in .established(subject) }
    runtime.currentAccount = { active in
        requested.withValue { $0.append(active.subject) }
        throw Failure.unavailable
    }
    runtime.restoreWorkspace = { active in
        requested.withValue { $0.append(active.subject) }
        guard active == subject else { throw SessionFailure.accountMismatch }
        switch input.workspace {
        case .admin: throw ConfigurationDeliveryFailure.administratorAccount
        case .unsupported: throw ConfigurationDeliveryFailure.unsupportedAccount
        case .offline: guard repaired.value else { throw Failure.unavailable }
        case .available: break
        }
        return try account(active.subject, [Member(project: isolatedTenant, stage: 0)])
    }
    runtime.expireSession = { _ in expired.value }
    runtime.signOut = { departing in
        departure.setValue(departing.subject)
        if input.departureError {
            throw rejection("Unable to sign out.")
        }
    }
    let store = app(runtime)
    var screens = [String]()
    let launch = store.send(.launched)
    defer { launch.cancel() }
    let first = screen(store)
    var whileHeld = [String]()
    if input.activations > 0 {
        for _ in 0..<input.activations {
            await store.send(.becameActive).finish()
            whileHeld.append(screen(store))
        }
        release.finish()
    }
    await resolved(store)
    switch input.action {
    case .login:
        for action in [LoginFeature.Action.emailChanged("ada@example.invalid"), .submitTapped,
                       .passwordChanged("Trial 8!"), .submitTapped] {
            await store.send(.session(.signedOut(action))).finish()
        }
    case .retry:
        screens.append(screen(store))
        repaired.setValue(true)
        let retry = store.send(.retryRestoration)
        defer { retry.cancel() }
        await resolved(store)
    case .leave:
        screens.append(screen(store))
        await store.send(.signOutRestoringAccount).finish()
    case .signOut:
        screens.append(screen(store))
        guard screen(store) == "work" else { throw Failure.wrongScreen }
        await store.send(.session(.workspace(.destinationSelected(.settings)))).finish()
        await store.send(.session(.workspace(.settings(.signOutTapped)))).finish()
        await store.send(.session(.workspace(.settings(.signOutConfirmed)))).finish()
    case .activate:
        screens.append(screen(store))
        expired.setValue(true)
        await store.send(.becameActive).finish()
    default: break
    }
    screens.append(screen(store))
    var message = ""
    if store.launch == .resolved, case .signedOut(let form) = store.session {
        message = form.inlineError ?? ""
    }
    let normalize: (String) -> String = { $0 == subject.subject ? "ada-7" : $0 }
    return Route(launch: first, activations: whileHeld, requested: requested.value.map(normalize),
                 screens: screens, message: message, signedOut: normalize(departure.value))
}

struct WorkspaceStep: Sendable {
    enum Command: Sendable { case history, settings, options, projects, completed, costs, online, select }
    let command: Command
    let enabled: Bool
    let index: Int
}
struct Memberships: Sendable {
    let members: [Member]
    let choose: Int
    let steps: [WorkspaceStep]
}

struct Settings: Sendable, Encodable {
    let selected, prepared: Bool
    let projects, labels: [String]
    let afterTabs: [[Int]]
    let chooser, tabs: [String]
    let firstTab, lastTab: String
    let roles: [String]
    let marked: [Int]
    let user: String
    let visibleOptions: [Bool]
}

@MainActor
func observeMembership(_ input: Memberships) async throws -> Settings {
    let subject = UUID().uuidString
    let current = try account(subject, input.members)
    // Remove this run's entire unguessable accounts/<sha> subtree (including empty
    // parent tenants/ dirs). Shared top-level tenant directories remain untouched.
    let cleanup = try accountCleanupDirectories(subject: subject, tenants: input.members.map(\.project),
                                                removeTenantDirectories: false)
    defer { for directory in cleanup { try? FileManager.default.removeItem(at: directory) } }
    let prepared = try await WorkspaceFeature.State.prepared(account: current)
    let store = StoreOf<WorkspaceFeature>(initialState: prepared) {
        WorkspaceFeature()
    } withDependencies: { isolate(&$0) }
    let selected = store.selection != nil
    let workerReady = store.worker != nil
    let projects = store.selectionOptions.map { option in
        switch option.selection {
        case .worker(let member, _): member.tenant
        case .administrator(let member): member.tenant
        }
    }
    let labels = store.selectionOptions.map(\.selection.roleLabel)
    var afterTabs: [[Int]] = []
    let chooser = store.selection == nil ? store.selectionOptions.map(\.label) : []
    if store.selection == nil {
        guard store.selectionOptions.indices.contains(input.choose) else { throw Failure.wrongScreen }
        await store.send(.selectionTapped(store.selectionOptions[input.choose])).finish()
    }
    guard store.selection != nil else { throw Failure.wrongScreen }
    let first = store.destination.title
    let tabs = store.destinations.map(\.title)
    for step in input.steps {
        let action: WorkspaceFeature.Action
        switch step.command {
        case .history: action = .destinationSelected(.workHistory)
        case .settings: action = .destinationSelected(.settings)
        case .options: action = .settings(.canaryChanged(step.enabled))
        case .projects: action = .settings(.showsProjectSelectionChanged(step.enabled))
        case .completed: action = .settings(.showsCompletedWorkflowsChanged(step.enabled))
        case .costs: action = .settings(.offersCostsChanged(step.enabled))
        case .online: action = .settings(.includesOnlineCompletedWorkflowsChanged(step.enabled))
        case .select:
            let options = store.identityPresentation.selections
            guard options.indices.contains(step.index) else { throw Failure.wrongScreen }
            action = .selectionTapped(options[step.index])
        }
        await store.send(action).finish()
        switch step.command {
        case .history, .settings:
            let current = store.identityPresentation
            afterTabs.append(current.selections.enumerated().compactMap { $0.element.id == current.selectedID ? $0.offset : nil })
        default: break
        }
    }
    let identity = store.identityPresentation
    return Settings(
        selected: selected, prepared: workerReady, projects: projects, labels: labels, afterTabs: afterTabs,
        chooser: chooser, tabs: tabs, firstTab: first, lastTab: store.destination.title,
        roles: identity.selections.map(\.selection.roleLabel),
        marked: identity.selections.enumerated().compactMap { $0.element.id == identity.selectedID ? $0.offset : nil },
        user: identity.userLabel,
        visibleOptions: store.settings.canaryEnabled ? [
            store.settings.showsProjectSelection, store.settings.showsCompletedWorkflows,
            store.settings.offersCosts, store.settings.includesOnlineCompletedWorkflows
        ] : []
    )
}

struct ProviderInput: Sendable {
    let omit, claims, healthy: String
}

struct ProviderResult: Sendable, Encodable {
    let healthySubject: String
    let healthyExpiry: Int
    let error: String
}

// In-process transport for the production response decoder. Each request
// gets its own synthetic body and cannot fall through to a real service.
private final class ProviderTransport: URLProtocol, @unchecked Sendable {
    static let bodies = LockIsolated<[String: Data]>([:])

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}
    override func startLoading() {
        guard let url = request.url, let key = request.value(forHTTPHeaderField: "X-Fixture"),
              let body = Self.bodies.withValue({ $0.removeValue(forKey: key) }) else {
            client?.urlProtocol(self, didFailWithError: Failure.unexpectedRequest)
            return
        }
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                       headerFields: ["Content-Type": "application/json"])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: body)
        client?.urlProtocolDidFinishLoading(self)
    }
}

private func readClaims(_ payload: String, omitting key: String) async throws -> SessionTokenClaims {
    let id = UUID().uuidString
    let encoded = Data(payload.utf8).base64EncodedString()
        .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
        .replacingOccurrences(of: "=", with: "")
    var values = ["IdToken": "test." + encoded + ".synthetic", "AccessToken": "A", "RefreshToken": "R"]
    values.removeValue(forKey: key)
    let body = try JSONSerialization.data(withJSONObject: ["AuthenticationResult": values])
    ProviderTransport.bodies.withValue { $0[id] = body }
    let config = URLSessionConfiguration.ephemeral
    config.protocolClasses = [ProviderTransport.self]
    config.httpAdditionalHeaders = ["X-Fixture": id]
    let session = URLSession(configuration: config)
    defer {
        session.invalidateAndCancel()
        ProviderTransport.bodies.withValue { $0[id] = nil }
    }
    let runtime = try RuntimeConfiguration(
        cognitoUserPoolIdentifier: "eu-west-2_mobile", cognitoAppClientIdentifier: "worker",
        apiBaseURL: "https://work.example.invalid"
    )
    let provider = try CognitoIdentityClient(environment: CognitoEnvironment(configuration: runtime), transport: session)
    let answer = try await provider.authenticate(username: "ada@example.invalid", password: "synthetic")
    guard case .tokens(let tokens) = answer else { throw Failure.unexpectedRequest }
    return try SessionTokenClaims.decode(idToken: tokens.idToken)
}

func observeProvider(_ input: ProviderInput) async throws -> ProviderResult {
    let healthy = try await readClaims(input.healthy, omitting: "")
    var message = ""
    do {
        _ = try await readClaims(input.claims, omitting: input.omit)
    } catch let error as CognitoFailure {
        message = SessionFailureText.describe(error)
    } catch let error as SessionTokenClaimsError {
        message = SessionFailureText.describe(error)
    }
    return ProviderResult(healthySubject: healthy.subject, healthyExpiry: Int(healthy.expiresAt.timeIntervalSince1970),
                          error: message)
}

struct Authorization: Sendable {
    let active: Bool
    let owner: String
    let identityUntil, sessionUntil, status, replyAt: Int
    let subject: String
}
struct AuthorizationResult: Encodable, Sendable {
    let supplied, failure: String
    let calls: Int
    let refresh: Bool
    let retained: String
    let deadline: Int
    let workspace, reusable: Bool
}

// Observe the real provider's requests without contacting a service.
private final class ReplyTransport: URLProtocol, @unchecked Sendable {
    typealias Reply = @Sendable (URLRequest) -> (Int, Data)
    static let replies = LockIsolated<[String: Reply]>([:])
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}
    override func startLoading() {
        guard let url = request.url, let key = request.value(forHTTPHeaderField: "X-Fixture"),
              let reply = Self.replies.withValue({ $0[key] }) else {
            client?.urlProtocol(self, didFailWithError: Failure.unexpectedRequest)
            return
        }
        let (status, body) = reply(request)
        guard status != 0 else {
            client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet))
            return
        }
        let http = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: nil)!
        client?.urlProtocol(self, didReceive: http, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: body)
        client?.urlProtocolDidFinishLoading(self)
    }
}

private func refreshedWithSavedValue(_ request: URLRequest) -> Bool {
    var body = request.httpBody ?? Data()
    if body.isEmpty, let stream = request.httpBodyStream {
        stream.open()
        defer { stream.close() }
        var buffer = [UInt8](repeating: 0, count: 2048)
        let count = stream.read(&buffer, maxLength: buffer.count)
        if count > 0 { body = Data(buffer.prefix(count)) }
    }
    guard let value = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
          let parameters = value["AuthParameters"] as? [String: String] else { return false }
    return value["AuthFlow"] as? String == "REFRESH_TOKEN_AUTH" && parameters["REFRESH_TOKEN"] == "offline-renewal"
}

private struct Issuer {
    let environment: CognitoEnvironment
    let base = Date(timeIntervalSince1970: 1_800_000_000)
    init() throws {
        environment = try CognitoEnvironment(configuration: RuntimeConfiguration(
            cognitoUserPoolIdentifier: "eu-west-2_mobile", cognitoAppClientIdentifier: "worker",
            apiBaseURL: "https://work.example.invalid"))
    }
    func token(_ subject: String, _ offset: Int) throws -> String {
        let claims: [String: Any] = ["sub": subject, "iss": environment.issuer, "aud": environment.appClientIdentifier,
                                     "exp": Int(base.timeIntervalSince1970) + offset]
        let text = try JSONSerialization.data(withJSONObject: claims, options: .sortedKeys)
            .base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        return "test." + text + ".synthetic"
    }
    func record(_ worker: String, _ input: Authorization) throws -> StoredSession {
        let workspace = try account(worker, [Member(project: "Blue", stage: 0)])
        return try StoredSession(account: .init(subject: worker), idToken: token(worker, input.identityUntil),
            accessToken: "offline-access", refreshToken: "offline-renewal",
            idTokenExpiresAt: base.addingTimeInterval(Double(input.identityUntil)),
            sessionExpiresAt: base.addingTimeInterval(Double(input.sessionUntil)),
            workspace: JSONEncoder().encode(SessionWorkspace(value: workspace)))
    }
}

func authorize(_ input: Authorization) async throws -> AuthorizationResult {
    let issuer = try Issuer()
    let original = try issuer.record("first", input)
    let renewed = try issuer.token(input.subject, 120)
    let bytes = try JSONSerialization.data(withJSONObject: ["AuthenticationResult": ["IdToken": renewed, "AccessToken": "new-access"]])
    let key = UUID().uuidString
    let sent = LockIsolated<[Bool]>([])
    let clock = LockIsolated(issuer.base.addingTimeInterval(-60))
    let config = URLSessionConfiguration.ephemeral
    config.protocolClasses = [ReplyTransport.self]
    config.httpAdditionalHeaders = ["X-Fixture": key]
    let transport = URLSession(configuration: config)
    defer { transport.invalidateAndCancel(); ReplyTransport.replies.withValue { $0[key] = nil } }
    let reply: ReplyTransport.Reply = { request in
        sent.withValue { $0.append(refreshedWithSavedValue(request)) }
        clock.setValue(issuer.base.addingTimeInterval(Double(input.replyAt)))
        return (input.status, bytes)
    }
    ReplyTransport.replies.withValue { $0[key] = reply }
    let credentials = KeychainCredentialStore.isolated()
    let session = SessionClient(identity: CognitoIdentityClient(environment: issuer.environment, transport: transport),
        credentials: credentials, now: { clock.value })
    try credentials.store(original)
    if input.active {
        guard try await session.restoreAccount() == original.account else { throw Failure.unavailable }
    }
    if input.owner.isEmpty { try credentials.clear() }
    else if input.owner != "first" { try credentials.store(issuer.record(input.owner, input)) }
    clock.setValue(issuer.base)
    let value: String?
    let failure: String
    do {
        value = try await session.bearerToken(for: original.account)
        failure = ""
    } catch SessionFailure.noStoredSession {
        value = nil
        failure = "missing"
    } catch SessionFailure.accountMismatch {
        value = nil
        failure = "different-account"
    } catch CognitoFailure.statusRejected {
        value = nil
        failure = "rejected"
    } catch let error as URLError where error.code == .notConnectedToInternet {
        value = nil
        failure = "interrupted"
    }
    let stored = try credentials.load()
    let known = value == original.idToken ? "saved" : value == renewed ? "new" : value == nil ? "" : "other"
    let workspace = stored.flatMap { item in item.workspace.flatMap { try? JSONDecoder().decode(CurrentAccount.self, from: $0) } }
    return .init(supplied: known, failure: failure, calls: sent.value.count, refresh: sent.value.allSatisfy { $0 },
        retained: stored?.account.subject ?? "", deadline: stored.map { Int($0.localDeadline.timeIntervalSince(issuer.base)) } ?? -1,
        workspace: workspace != nil && workspace?.subject == stored?.account.subject,
        reusable: stored?.refreshToken == original.refreshToken)
}

struct ActivationInput: Sendable {
    let authority: String
    let restore: Bool
    let project: String
}

// Run the production activation gate on the account returned by a fresh
// acquisition or recovered from the session cache. The synthetic transport
// answers sign-in only. The disposable session store is shared with neither
// other cases nor the host device.
func observeActivation(_ input: ActivationInput) async throws -> Bool {
    let subject = "account-gate"
    var authority: [String: Any] = ["kind": input.authority]
    if input.authority == "administrator" {
        authority["memberships"] = [["tenant": input.project, "kind": input.authority, "subject": subject]]
    }
    let body: [String: Any] = ["issuer": "https://issuer.invalid", "subject": subject,
        "displayName": "Operator", "email": "operator@example.invalid", "authority": authority]
    let current = try JSONDecoder().decode(CurrentAccount.self, from: JSONSerialization.data(withJSONObject: body))
    let fixture = UUID().uuidString
    let token = try Issuer().token(subject, 120)
    let reply = try JSONSerialization.data(withJSONObject: ["AuthenticationResult": [
        "IdToken": token, "AccessToken": "synthetic", "RefreshToken": "synthetic"]])
    ProviderTransport.bodies.withValue { $0[fixture] = reply }
    let config = URLSessionConfiguration.ephemeral
    config.protocolClasses = [ProviderTransport.self]
    config.httpAdditionalHeaders = ["X-Fixture": fixture]
    let transport = URLSession(configuration: config)
    defer {
        transport.invalidateAndCancel()
        ProviderTransport.bodies.withValue { $0[fixture] = nil }
    }
    let platform = try PlatformRuntime(configuration: RuntimeConfiguration(
        cognitoUserPoolIdentifier: "eu-west-2_mobile", cognitoAppClientIdentifier: "worker",
        apiBaseURL: "https://work.example.invalid"), transport: transport)
    guard case .established(let owner) = try await platform.session.signIn(
        email: current.email, password: "synthetic") else { throw Failure.unexpectedRequest }
    let version = try await platform.session.authorizationVersion(for: owner)
    let candidate: CurrentAccount
    if input.restore {
        try await platform.session.cacheWorkspace(current, version: version)
        guard let restored = try await platform.session.cachedWorkspace(for: owner) else { throw Failure.unavailable }
        candidate = restored
    } else { candidate = current }
    do {
        try await ConfigurationRuntime.activate(candidate, platform: platform, version: version)
        return true
    } catch ConfigurationDeliveryFailure.administratorAccount { return false }
      catch ConfigurationDeliveryFailure.unsupportedAccount { return false }
}
#endif
