import Foundation
import Synchronization
import VisarisContracts
import VisarisInspectCore
@testable import VisarisInspectWorker
@testable import VisarisLocalData

enum RegressionAdapter {
    private enum BindingError: Error {
        case unknownOperation(String)
        case missingSnapshot
        case missingSignOffToken
        case missingHistoryAction
        case missingLease
        case missingWorker
    }

    private final class CredentialSlot: Sendable {
        let bytes = Mutex<Data?>(nil)

        var store: CredentialStore {
            CredentialStore(
                load: { self.bytes.withLock { $0 } },
                save: { data in self.bytes.withLock { $0 = data } },
                clear: { self.bytes.withLock { $0 = nil } }
            )
        }
    }

    private static let poolID = "eu-west-2_Staged"
    private static let clientID = "mobile-client"
    private static let issuer = "https://cognito-idp.eu-west-2.amazonaws.com/eu-west-2_Staged"
    private static let baseAPI = "https://migration.invalid"

    private static func jwt(
        subject: String,
        expiry: TimeInterval,
        issuer: String = RegressionAdapter.issuer,
        audience: String = RegressionAdapter.clientID
    ) throws -> String {
        struct Claims: Encodable {
            let sub, iss, aud: String
            let exp: TimeInterval
        }
        let encoded = try JSONEncoder()
            .encode(Claims(sub: subject, iss: issuer, aud: audience, exp: expiry))
            .base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
        return "header." + encoded + ".signature"
    }

    private static func authReply(idToken: String, refresh: String) -> Data {
        Data(#"{"AuthenticationResult":{"IdToken":"\#(idToken)","AccessToken":"access","RefreshToken":"\#(refresh)"}}"#.utf8)
    }

    private static func makeAccount(subject: String, projects: [String]) throws -> WorkerEnvironment.Account {
        let payload = try WorkerEnvironment.account(issuer: issuer, subject: subject, projects: projects)
        return try JSONDecoder().decode(WorkerEnvironment.Account.self, from: payload)
    }

    private static func makePlatform(
        slot: CredentialSlot,
        now: Date = Date(timeIntervalSince1970: 1_800_000_000),
        open: @escaping @Sendable (LocalDataStorageScope) throws -> LocalDataRuntime = { _ in
            throw NativeBlocked("The scenario did not provide local storage")
        },
        send: @escaping @Sendable (HTTPRequest) async throws -> HTTPResponse = { _ in
            throw URLError(.notConnectedToInternet)
        },
        stream: @escaping @Sendable (HTTPRequest) -> AsyncThrowingStream<HTTPStreamEvent, Error> = { _ in
            AsyncThrowingStream { $0.finish(throwing: URLError(.notConnectedToInternet)) }
        }
    ) throws -> PlatformRuntime {
        try PlatformRuntime(
            configuration: RuntimeConfiguration(
                cognitoUserPoolIdentifier: poolID,
                cognitoAppClientIdentifier: clientID,
                apiBaseURL: baseAPI
            ),
            transport: HTTPTransportPort(send: send, stream: stream),
            credentials: slot.store,
            localData: WorkerLocalDataRepository(open: open),
            now: { now }
        )
    }

    private static func awaitSnapshot(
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
                try await Task.sleep(for: .seconds(10))
                throw BindingError.missingSnapshot
            }
            defer { group.cancelAll() }
            guard let value = try await group.next() else { throw BindingError.missingSnapshot }
            return value
        }
    }

    // MARK: - 24.1: Coalesced & non-stale credential renewal

    private static func credentialRenewal(_ input: Data) async throws -> Data {
        struct Request: Decodable, Sendable {
            let subject: String
            let callerCount: Int
            let staleStatus: Int
            let renewedToken, replacementToken, replacementRefresh: String
        }
        struct Response: Encodable {
            let coalescedRefreshCalls: Int
            let coalescedTokens: [String]
            let replacedRefreshToken: String?
            let replacedCurrentToken: String
            let credentialsEmptyAfterSignOut: Bool
            let bearerRejectedAfterSignOut: Bool
        }

        let request = try JSONDecoder().decode(Request.self, from: input)
        let instant = Date(timeIntervalSince1970: 1_800_000_000)
        let account = SessionAccount(subject: request.subject)
        let expiredToken = try jwt(subject: request.subject, expiry: 1_800_000_000)
        let renewedToken = request.renewedToken
        let staleToken = try jwt(subject: request.subject, expiry: 1_800_000_100)
        let replacementToken = request.replacementToken

        // Part A: Overlapping callers coalesce on a single in-flight renewal.
        let coalesceSlot = CredentialSlot()
        let refreshCalls = Mutex(0)
        let coalesceStarted = AsyncStream<Void>.makeStream()
        let coalesceRelease = AsyncStream<Void>.makeStream()
        let coalescePlatform = try makePlatform(slot: coalesceSlot, now: instant, send: { httpRequest in
            let body = (try? JSONSerialization.jsonObject(with: httpRequest.body ?? Data()) as? [String: Any]) ?? [:]
            if body["AuthFlow"] as? String == "REFRESH_TOKEN_AUTH" {
                refreshCalls.withLock { $0 += 1 }
                coalesceStarted.continuation.finish()
                for await _ in coalesceRelease.stream {}
                return HTTPResponse(status: 200, body: authReply(idToken: renewedToken, refresh: "unused"))
            }
            return HTTPResponse(status: 200, body: authReply(idToken: expiredToken, refresh: "initial-refresh"))
        })
        _ = try await coalescePlatform.sessionRuntime.signIn(request.subject, "first")
        let arrivals = AsyncStream<Void>.makeStream()
        let callers = (0..<request.callerCount).map { _ in
            Task {
                arrivals.continuation.yield()
                return try await coalescePlatform.session.bearerToken(for: account)
            }
        }
        defer { coalesceRelease.continuation.finish() }
        for await _ in coalesceStarted.stream {}
        var entered = arrivals.stream.makeAsyncIterator()
        for _ in callers { _ = await entered.next() }
        coalesceRelease.continuation.finish()
        var coalescedTokens: [String] = []
        for task in callers {
            coalescedTokens.append(try await task.value)
        }
        let coalescedRefreshCalls = refreshCalls.withLock { $0 }

        // Part B: A renewal completing after session replacement cannot overwrite or clear new credentials.
        let replaceSlot = CredentialSlot()
        let replaceStarted = AsyncStream<Void>.makeStream()
        let replaceRelease = AsyncStream<Void>.makeStream()
        let replacePlatform = try makePlatform(slot: replaceSlot, now: instant, send: { httpRequest in
            let body = (try? JSONSerialization.jsonObject(with: httpRequest.body ?? Data()) as? [String: Any]) ?? [:]
            if body["AuthFlow"] as? String == "REFRESH_TOKEN_AUTH" {
                replaceStarted.continuation.finish()
                for await _ in replaceRelease.stream {}
                return HTTPResponse(status: request.staleStatus, body: authReply(idToken: staleToken, refresh: "stale"))
            }
            let params = body["AuthParameters"] as? [String: String]
            if params?["PASSWORD"] == "first" {
                return HTTPResponse(status: 200, body: authReply(idToken: expiredToken, refresh: "first-refresh"))
            }
            return HTTPResponse(status: 200, body: authReply(idToken: replacementToken, refresh: request.replacementRefresh))
        })
        _ = try await replacePlatform.sessionRuntime.signIn(request.subject, "first")
        let staleReplaceTask = Task { try await replacePlatform.session.bearerToken(for: account) }
        defer { replaceRelease.continuation.finish() }
        for await _ in replaceStarted.stream {}
        _ = try await replacePlatform.sessionRuntime.signIn(request.subject, "second")
        replaceRelease.continuation.finish()
        _ = await staleReplaceTask.result
        let replacedRefreshToken = try replaceSlot.store.load()?.refreshToken
        let replacedCurrentToken = try await replacePlatform.session.bearerToken(for: account)

        // Part C: A renewal completing after sign-out cannot write back credentials.
        let signOutSlot = CredentialSlot()
        let signOutStarted = AsyncStream<Void>.makeStream()
        let signOutRelease = AsyncStream<Void>.makeStream()
        let signOutPlatform = try makePlatform(slot: signOutSlot, now: instant, send: { httpRequest in
            if httpRequest.headers["X-Amz-Target"] == CognitoOperation.globalSignOut.target {
                return HTTPResponse(status: 200, body: Data())
            }
            let body = (try? JSONSerialization.jsonObject(with: httpRequest.body ?? Data()) as? [String: Any]) ?? [:]
            if body["AuthFlow"] as? String == "REFRESH_TOKEN_AUTH" {
                signOutStarted.continuation.finish()
                for await _ in signOutRelease.stream {}
                return HTTPResponse(status: 200, body: authReply(idToken: staleToken, refresh: "stale"))
            }
            return HTTPResponse(status: 200, body: authReply(idToken: expiredToken, refresh: "first-refresh"))
        })
        _ = try await signOutPlatform.sessionRuntime.signIn(request.subject, "first")
        let staleSignOutTask = Task { try await signOutPlatform.session.bearerToken(for: account) }
        defer { signOutRelease.continuation.finish() }
        for await _ in signOutStarted.stream {}
        try await signOutPlatform.sessionRuntime.signOut(account)
        signOutRelease.continuation.finish()
        _ = await staleSignOutTask.result
        let credentialsEmptyAfterSignOut = try signOutSlot.store.load() == nil
        let bearerRejectedAfterSignOut: Bool
        do {
            _ = try await signOutPlatform.session.bearerToken(for: account)
            bearerRejectedAfterSignOut = false
        } catch SessionFailure.noStoredSession {
            bearerRejectedAfterSignOut = true
        }

        return try JSONEncoder().encode(Response(
            coalescedRefreshCalls: coalescedRefreshCalls,
            coalescedTokens: coalescedTokens,
            replacedRefreshToken: replacedRefreshToken,
            replacedCurrentToken: replacedCurrentToken,
            credentialsEmptyAfterSignOut: credentialsEmptyAfterSignOut,
            bearerRejectedAfterSignOut: bearerRejectedAfterSignOut
        ))
    }

    // MARK: - 24.3: Context-bound sign-off confirmation token

    private struct SignOffCatalogue: Encodable {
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
        let configuration_id: String
        let roles = ["Inspection", "Repair", "Verification"]
        let capabilities: [Capability]
        let kinds = ["depot", "vehicle", "Surface"]
        let views: [String] = []
        let entities: [Entity]
        let dispatchKind = "vehicle"
        let semanticNames: [[String]]
        let workerAccountCaps: [String] = []
        let photosPerWorkerPerEntity = 4

        init(configID: String, project: String, asset: String) {
            configuration_id = configID
            capabilities = roles.map { Capability(stage: $0, allowsRecording: $0 == "Inspection" || $0 == "Verification") }
            entities = [
                Entity("root-type", "depot", children: [Group("vehicle", ["asset-type"])]),
                Entity(project, "depot", type: "root-type", children: [Group("vehicle", [asset])]),
                Entity("asset-type", "vehicle", children: [Group("Surface", ["Scratch", "Dent"])]),
                Entity(asset, "vehicle", type: "asset-type"),
                Entity("Scratch", "Surface", label: "Scratch"),
                Entity("Dent", "Surface", label: "Dent"),
            ]
            semanticNames = ["Scratch", "Dent", "Surface", asset].map { [$0, $0] }
        }
    }

    private static func checkOutWorkflow(
        subject: String,
        project: String,
        asset: String,
        configID: String,
        openingID: String,
        openedAt: String,
        roleIndex: Int,
        directory: URL
    ) throws -> (session: WorkerSession, runtime: LocalDataRuntime) {
        let scope = LocalDataStorageScope(accountIssuer: "offline", accountSubject: subject, tenant: project)
        let paths = try scope.paths(applicationSupport: directory)
        let key = Data(repeating: 0x57, count: 32)
        let catalogue = SignOffCatalogue(configID: configID, project: project, asset: asset)
        let payload = String(decoding: try JSONEncoder().encode(catalogue), as: UTF8.self)
        let store = LocalDataConfigurationStore(documents: paths.configurationDocuments, cache: paths.cachedConfiguration)
        _ = try store.put([.init(configurationId: configID, payload: payload)])
        let runtime = try WorkerEnvironment.runtime(paths: paths, key: key)
        let database = try LocalDataSQLiteConnection(url: paths.database, key: key)
        defer { database.close() }
        let statements: [LocalDataSQLiteStatement] = [
            .init(sql: "INSERT INTO workflow VALUES (:asset, :config)",
                  parameters: ["asset": .text(asset), "config": .text(configID)]),
            .init(sql: #"INSERT INTO node VALUES (1,:asset,:asset,NULL,'medium','"n/a"',NULL)"#,
                  parameters: ["asset": .text(asset)]),
            .init(sql: #"INSERT INTO node VALUES (2,:asset,:root,NULL,'medium','"n/a"',NULL)"#,
                  parameters: ["asset": .text(asset), "root": .text(project)]),
            .init(sql: "INSERT INTO entity_tree VALUES (2,1)", parameters: [:]),
            .init(sql: "INSERT INTO datum VALUES (:opening, NULL, :at, 'service', 0, 'service')",
                  parameters: ["opening": .text(openingID), "at": .text(openedAt)]),
            .init(sql: "INSERT INTO holding VALUES (2, :opening)",
                  parameters: ["opening": .text(openingID)]),
            .init(sql: "INSERT INTO member VALUES (:asset, :subject)",
                  parameters: ["asset": .text(asset), "subject": .text(subject)]),
        ]
        _ = try database.execute(.init(statements: statements))
        let session = WorkerEnvironment.session(subject: subject, projectID: project, roleIndex: roleIndex, issuer: "offline") { requested in
            guard requested == scope else { throw NativeFailure("Unexpected Worker storage scope") }
            return runtime
        }
        return (session, runtime)
    }

    private static func drainWorkSurface(
        _ feature: WorkSurfaceFeature,
        state: inout WorkSurfaceFeature.State,
        action initial: WorkSurfaceFeature.Action
    ) async {
        var queue = [initial]
        while !queue.isEmpty {
            let current = queue.removeFirst()
            let effect = feature.reduce(&state, current)
            for step in effect.steps {
                switch step.body {
                case .cancel: continue
                case let .send(next): queue.append(next)
                case let .run(work):
                    let emitted = Mutex<[WorkSurfaceFeature.Action]>([])
                    await work { next in emitted.withLock { $0.append(next) } }
                    queue.append(contentsOf: emitted.withLock { $0 })
                }
            }
        }
    }

    private static func signOffContext(_ input: Data) async throws -> Data {
        struct Request: Decodable, Sendable {
            let project, workflow, otherWorkflow: String
            let actor, otherActor: String
            let configID, otherConfigID: String
            let openingID, otherOpeningID: String
            let openedAt, draftCreatedAt, secondDraftCreatedAt: String
        }
        struct Response: Encodable {
            let rejectedContexts: [Bool]
            let rejectedDifferentDraftPresence: Bool
            let rejectedDifferentOpening: Bool
            let rejectedMissingToken: Bool
            let newSignOffSucceeded: Bool
            let recordedBoundaryDatum: String?
            let existingSignOffSucceeded: Bool
            let existingBoundaryDatum: String?
            let revokedOnOpeningChange: Bool
            let revokedOnDraftRemoval: Bool
            let revokedOnEarlierDraft: Bool
            let revokedSignOffCalls: Int
        }

        let req = try JSONDecoder().decode(Request.self, from: input)
        let root = URL(filePath: FileManager.default.currentDirectoryPath)

        func readSurface(_ session: WorkerSession, workflow: String, roleIndex: Int) async throws -> LocalDataWorkSurfaceResult {
            try await session.localData.workSurface(LocalDataWorkSurfaceInput(
                closedHistory: false,
                workflowId: workflow,
                roleIndex: roleIndex,
                selectedNavigatorId: workflow,
                selectedFilterIds: .init(),
                grid: WorkSurfaceFeature.grid
            ))
        }

        func requireToken(_ result: LocalDataWorkSurfaceResult) throws -> String {
            guard let token = result.signOff.reviewToken else { throw BindingError.missingSignOffToken }
            return token
        }

        let base = try checkOutWorkflow(
            subject: req.actor, project: req.project, asset: req.workflow,
            configID: req.configID, openingID: req.openingID, openedAt: req.openedAt,
            roleIndex: 0, directory: root.appending(path: "so-base")
        )
        let otherWorkflowEnv = try checkOutWorkflow(
            subject: req.actor, project: req.project, asset: req.otherWorkflow,
            configID: req.configID, openingID: req.openingID, openedAt: req.openedAt,
            roleIndex: 0, directory: root.appending(path: "so-workflow")
        )
        let otherConfigEnv = try checkOutWorkflow(
            subject: req.actor, project: req.project, asset: req.workflow,
            configID: req.otherConfigID, openingID: req.openingID, openedAt: req.openedAt,
            roleIndex: 0, directory: root.appending(path: "so-config")
        )
        let otherActorEnv = try checkOutWorkflow(
            subject: req.otherActor, project: req.project, asset: req.workflow,
            configID: req.configID, openingID: req.openingID, openedAt: req.openedAt,
            roleIndex: 0, directory: root.appending(path: "so-actor")
        )
        let otherOpeningEnv = try checkOutWorkflow(
            subject: req.actor, project: req.project, asset: req.workflow,
            configID: req.configID, openingID: req.otherOpeningID, openedAt: req.openedAt,
            roleIndex: 0, directory: root.appending(path: "so-opening")
        )

        let planBase = try await readSurface(base.session, workflow: req.workflow, roleIndex: 0)
        let tokenBase = try requireToken(planBase)
        let tokenOtherRole = try requireToken(try await readSurface(base.session, workflow: req.workflow, roleIndex: 1))
        let tokenOtherWorkflow = try requireToken(try await readSurface(otherWorkflowEnv.session, workflow: req.otherWorkflow, roleIndex: 0))
        let tokenOtherConfig = try requireToken(try await readSurface(otherConfigEnv.session, workflow: req.workflow, roleIndex: 0))
        let tokenOtherActor = try requireToken(try await readSurface(otherActorEnv.session, workflow: req.workflow, roleIndex: 0))
        let tokenOtherOpening = try requireToken(try await readSurface(otherOpeningEnv.session, workflow: req.workflow, roleIndex: 0))

        func rejectsSignOff(reviewToken: String?) async throws -> Bool {
            do {
                try await base.session.localData.signOff(LocalDataWorkflowRoleInput(
                    workflowId: req.workflow, roleIndex: 0, reviewToken: reviewToken
                ))
                return false
            } catch LocalDataRuntimeError.signOffUnavailable {
                return true
            }
        }
        var rejectedContexts: [Bool] = []
        for candidate in [tokenOtherWorkflow, tokenOtherConfig, tokenOtherActor, tokenOtherRole, tokenOtherOpening] {
            rejectedContexts.append(try await rejectsSignOff(reviewToken: candidate))
        }

        try await base.session.localData.editorCreate(.init(
            workflowId: req.workflow, roleIndex: 0, parentNode: req.workflow,
            catalogueSelections: ["Scratch"], nodeIDs: [["finding-1"]],
            location: .coordinates(0.25, 0.5, 0), severity: .medium,
            content: .init(note: "First draft", photos: [], createdAt: req.draftCreatedAt)
        ))
        let planWithDraft = try await readSurface(base.session, workflow: req.workflow, roleIndex: 0)
        let tokenWithDraft = try requireToken(planWithDraft)

        try await base.session.localData.editorCreate(.init(
            workflowId: req.workflow, roleIndex: 0, parentNode: req.workflow,
            catalogueSelections: ["Dent"], nodeIDs: [["finding-2"]],
            location: .coordinates(0.75, 0.5, 0), severity: .high,
            content: .init(note: "Second draft", photos: [], createdAt: req.secondDraftCreatedAt)
        ))
        let planWithTwoDrafts = try await readSurface(base.session, workflow: req.workflow, roleIndex: 0)
        let tokenWithTwoDrafts = try requireToken(planWithTwoDrafts)

        let rejectedDifferentDraftPresence = try await rejectsSignOff(reviewToken: tokenBase)
        let rejectedDifferentOpening = try await rejectsSignOff(reviewToken: tokenOtherOpening)
        let rejectedMissingToken = try await rejectsSignOff(reviewToken: nil)

        // Drive WorkSurfaceFeature Complete All confirmation against the live LocalDataRuntime.
        let record = LocalForkRecord(identity: base.session.identity(workflowId: req.workflow))
        let liveProjected = try await WorkSurfaceFeature.prepare(
            session: base.session, record: record, selectedNavigatorID: req.workflow
        )
        var liveState = WorkSurfaceFeature.State(
            session: base.session, presentationToken: 1, record: record,
            selectedNavigatorID: req.workflow, projected: liveProjected, isOnline: false
        )
        let liveFeature = try WorkSurfaceFeature(dependencies: WorkerEnvironment.dependencies())
        await drainWorkSurface(liveFeature, state: &liveState, action: .signOffTapped)
        await drainWorkSurface(liveFeature, state: &liveState, action: .completeAllTapped)

        await drainWorkSurface(liveFeature, state: &liveState, action: .completeAllConfirmed)
        let newSignOffSucceeded = liveState.issue == nil && liveState.operation == nil
        let recordedBoundaryDatum = try await base.runtime.workflowIds(LocalDataEmptyPayload()).signedOffDatumIds[req.workflow]

        // An existing sign-off leaves the same visit signed off.
        let existingSignOffSucceeded: Bool
        do {
            try await base.session.localData.signOff(LocalDataWorkflowRoleInput(
                workflowId: req.workflow, roleIndex: 0, reviewToken: tokenWithTwoDrafts
            ))
            existingSignOffSucceeded = true
        } catch LocalDataRuntimeError.signOffUnavailable {
            existingSignOffSucceeded = false
        }
        let existingBoundaryDatum = try await base.runtime.workflowIds(LocalDataEmptyPayload()).signedOffDatumIds[req.workflow]

        // Prompt revocation on WorkSurfaceFeature when opening, draft presence, or earlier drafts change.
        let revokedCalls = Mutex(0)
        func checkRevocation(nextSignOff: LocalDataSignOffPlan) async throws -> (revoked: Bool, issue: String?) {
            var deps = try WorkerEnvironment.dependencies()
            let replacement = LocalDataWorkSurfaceResult(
                projection: planWithDraft.projection,
                affordances: planWithDraft.affordances,
                signOff: nextSignOff,
                activeSiblingIds: planWithDraft.activeSiblingIds,
                initialized: planWithDraft.initialized
            )
            deps.surface.read = { _, _ in replacement }
            deps.surface.signOff = { _, _ in revokedCalls.withLock { $0 += 1 } }
            let feature = WorkSurfaceFeature(dependencies: deps)
            var state = WorkSurfaceFeature.State(
                session: base.session,
                presentationToken: 2,
                record: record,
                selectedNavigatorID: req.workflow,
                projected: .init(
                    projection: planWithDraft.projection,
                    filters: .init(),
                    affordances: planWithDraft.affordances,
                    signOff: planWithDraft.signOff
                ),
                isOnline: false
            )
            await drainWorkSurface(feature, state: &state, action: .signOffTapped)
            await drainWorkSurface(feature, state: &state, action: .completeAllTapped)
            let tokenBefore = state.snapshot.signOffToken
            await drainWorkSurface(feature, state: &state, action: .repositoryChanged)
            let closed = state.snapshot.signOff.blockerSheet == nil && state.snapshot.signOffToken != tokenBefore
            await drainWorkSurface(feature, state: &state, action: .completeAllConfirmed)
            return (closed, state.snapshot.signOff.issueMessage)
        }

        let openingRevoked = try await checkRevocation(nextSignOff: LocalDataSignOffPlan(
            visible: true, readOnly: false, requiresIndividualReview: false, hasEarlierDrafts: false,
            reviewToken: tokenOtherOpening, savedItems: planWithDraft.signOff.savedItems
        ))
        let draftRemovalRevoked = try await checkRevocation(nextSignOff: LocalDataSignOffPlan(
            visible: true, readOnly: false, requiresIndividualReview: false, hasEarlierDrafts: false,
            reviewToken: tokenBase, savedItems: []
        ))
        let earlierDraftRevoked = try await checkRevocation(nextSignOff: LocalDataSignOffPlan(
            visible: true, readOnly: true, requiresIndividualReview: false, hasEarlierDrafts: true,
            reviewToken: tokenWithDraft, savedItems: planWithDraft.signOff.savedItems
        ))

        await base.session.localData.dispose()
        await otherWorkflowEnv.session.localData.dispose()
        await otherConfigEnv.session.localData.dispose()
        await otherActorEnv.session.localData.dispose()
        await otherOpeningEnv.session.localData.dispose()

        return try JSONEncoder().encode(Response(
            rejectedContexts: rejectedContexts,
            rejectedDifferentDraftPresence: rejectedDifferentDraftPresence,
            rejectedDifferentOpening: rejectedDifferentOpening,
            rejectedMissingToken: rejectedMissingToken,
            newSignOffSucceeded: newSignOffSucceeded,
            recordedBoundaryDatum: recordedBoundaryDatum,
            existingSignOffSucceeded: existingSignOffSucceeded,
            existingBoundaryDatum: existingBoundaryDatum,
            revokedOnOpeningChange: openingRevoked.revoked,
            revokedOnDraftRemoval: draftRemovalRevoked.revoked,
            revokedOnEarlierDraft: earlierDraftRevoked.revoked,
            revokedSignOffCalls: revokedCalls.withLock { $0 }
        ))
    }

    // MARK: - 24.4: Offline Work History filtering & stale read/open cancellation

    private static func workHistory(_ input: Data) throws -> Data {
        struct Request: Decodable, Sendable {
            let subject: String
            let project: String
            let offlineWorkflow: String
            let onlineWorkflow: String
            let completedLocalWorkflow: String
            let completedOnlineWorkflow: String
        }
        struct Response: Encodable {
            let onlineVisibleOfflineIDs: [String]
            let onlineVisibleOnlineIDs: [String]
            let onlineVisibleCompletedIDs: [String]
            let afterDisconnectOfflineIDs: [String]
            let afterDisconnectOnlineIDs: [String]
            let afterDisconnectCompletedIDs: [String]
            let afterStaleReadOnlineIDs: [String]
            let afterStaleReadCompletedIDs: [String]
            let currentOpenWorkflow: String?
            let staleOpenChangedSelection: Bool
            let surfaceWorkflowAfterStaleOpen: String?
        }

        let req = try JSONDecoder().decode(Request.self, from: input)
        let session = WorkerEnvironment.session(
            subject: req.subject, projectID: req.project, roleIndex: 0, issuer: "offline"
        )
        let deps = try WorkerEnvironment.dependencies()
        let feature = WorkHistoryFeature(dependencies: deps)
        var state = WorkHistoryFeature.State(session: session)

        func row(
            _ workflowID: String,
            isLocal: Bool,
            section: LocalDataWorkHistorySection,
            title: String,
            isTerminal: Bool = false
        ) -> LocalDataWorkHistoryEntry {
            LocalDataWorkHistoryEntry(
                workflowId: workflowID,
                isLocal: isLocal,
                section: section,
                title: title,
                truePhase: .init(text: "Inspection", requiresRemediation: false),
                detailLabels: [.init(text: req.project)],
                metadata: .init(witness: nil, createdAt: nil),
                selectedNavigatorId: workflowID,
                wizardSelections: [],
                requiresFork: false,
                forkRequest: "{}",
                shell: .init(capturedViewLabels: [], selectedHierarchyPath: []),
                savedNodes: [],
                isTerminal: isTerminal,
                removalToken: nil
            )
        }

        let offlineEntry = row(req.offlineWorkflow, isLocal: true, section: .availableOffline, title: "Local active")
        let onlineEntry = row(req.onlineWorkflow, isLocal: false, section: .availableOnline, title: "Remote offer")
        let completedLocalEntry = row(req.completedLocalWorkflow, isLocal: true, section: .completed, title: "Closed local", isTerminal: true)
        let completedOnlineEntry = row(req.completedOnlineWorkflow, isLocal: false, section: .completed, title: "Completed online", isTerminal: false)
        let entries = [offlineEntry, onlineEntry, completedLocalEntry, completedOnlineEntry]
        func identity(_ row: WorkHistoryRow) throws -> String {
            guard let entry = entries.first(where: { WorkHistoryPresentationMapping.rowID($0) == row.id }) else {
                throw NativeFailure("History displayed an unrecognised workflow")
            }
            return entry.workflowId
        }
        let onlineHistory = LocalDataWorkHistory(
            availableOffline: [offlineEntry],
            availableOnline: [onlineEntry],
            completed: [completedLocalEntry, completedOnlineEntry]
        )

        _ = feature.reduce(&state, .connectivityChanged(true))
        _ = feature.reduce(&state, .loaded(state.loadRevision, onlineHistory))
        let onlineSnapshot = state.snapshot

        // Capture pending online read and pending online open before disconnect.
        _ = feature.reduce(&state, .repositoryChanged)
        let staleLoadRevision = state.loadRevision
        let onlineSelect = feature.reduce(&state, .rowSelected(req.onlineWorkflow))
        var capturedStaleOpen: (Int, WorkerOpenedFork)?
        for step in onlineSelect.steps {
            if case let .send(.opened(revision, fork)) = step.body {
                capturedStaleOpen = (revision, fork)
            }
        }
        guard let (staleOpenRevision, staleOpenedFork) = capturedStaleOpen else {
            throw BindingError.missingHistoryAction
        }

        // Losing connectivity immediately drops online-only rows and advances revisions.
        _ = feature.reduce(&state, .connectivityChanged(false))
        let afterDisconnect = state.snapshot

        // Offline read fails; then late superseded online read and failure arrive.
        _ = feature.reduce(&state, .loadFailed(state.loadRevision, "Offline read failed"))
        _ = feature.reduce(&state, .loaded(staleLoadRevision, onlineHistory))
        _ = feature.reduce(&state, .loadFailed(staleLoadRevision, "Superseded online failure"))
        let afterStaleRead = state.snapshot

        // Open current offline row, then inject stale open response and stale action failure.
        let offlineSelect = feature.reduce(&state, .rowSelected(req.offlineWorkflow))
        var currentOpenWorkflow: String?
        for step in offlineSelect.steps {
            if case let .send(.opened(revision, fork)) = step.body {
                let openedEffect = feature.reduce(&state, .opened(revision, fork))
                for nested in openedEffect.steps {
                    if case let .send(.delegate(.opened(_, opened))) = nested.body {
                        currentOpenWorkflow = opened.target.workflowId
                    }
                }
            }
        }
        let staleOpenEffect = feature.reduce(&state, .opened(staleOpenRevision, staleOpenedFork))
        let staleOpenEmittedDelegate = staleOpenEffect.steps.contains { step in
            if case .send(.delegate) = step.body { return true }
            return false
        }
        _ = feature.reduce(&state, .actionFailed(staleOpenRevision, "Superseded open error"))
        let staleActionErrorIgnored = state.snapshot.actionIssue == nil

        // Also verify WorkerFeature rejects a superseded history open delegate once an offline surface is open.
        let workerFeature = WorkerFeature(dependencies: deps)
        var workerState = WorkerFeature.State(session: session)
        _ = workerFeature.reduce(&workerState, .history(.connectivityChanged(true)))
        _ = workerFeature.reduce(&workerState, .history(.loaded(workerState.history.loadRevision, onlineHistory)))
        let workerOnlineSelect = workerFeature.reduce(&workerState, .history(.rowSelected(req.onlineWorkflow)))
        var workerCapturedStale: (Int, WorkerOpenedFork)?
        for step in workerOnlineSelect.steps {
            if case let .send(.history(.opened(revision, fork))) = step.body {
                workerCapturedStale = (revision, fork)
            }
        }
        guard let (workerStaleRevision, workerStaleFork) = workerCapturedStale else {
            throw BindingError.missingHistoryAction
        }
        _ = workerFeature.reduce(&workerState, .history(.connectivityChanged(false)))
        var syncQueue: [WorkerFeature.Action] = [.history(.rowSelected(req.offlineWorkflow))]
        while !syncQueue.isEmpty {
            let next = syncQueue.removeFirst()
            for step in workerFeature.reduce(&workerState, next).steps {
                if case let .send(emitted) = step.body { syncQueue.append(emitted) }
            }
        }
        var staleQueue: [WorkerFeature.Action] = [.history(.delegate(.opened(workerStaleRevision, workerStaleFork)))]
        while !staleQueue.isEmpty {
            let next = staleQueue.removeFirst()
            for step in workerFeature.reduce(&workerState, next).steps {
                if case let .send(emitted) = step.body { staleQueue.append(emitted) }
            }
        }
        let surfaceWorkflowAfterStaleOpen = workerState.surface?.loading?.target.workflowId

        return try JSONEncoder().encode(Response(
            onlineVisibleOfflineIDs: try onlineSnapshot.sections.availableOffline.map(identity),
            onlineVisibleOnlineIDs: try onlineSnapshot.sections.availableOnline.map(identity),
            onlineVisibleCompletedIDs: try onlineSnapshot.sections.completed.map(identity),
            afterDisconnectOfflineIDs: try afterDisconnect.sections.availableOffline.map(identity),
            afterDisconnectOnlineIDs: try afterDisconnect.sections.availableOnline.map(identity),
            afterDisconnectCompletedIDs: try afterDisconnect.sections.completed.map(identity),
            afterStaleReadOnlineIDs: try afterStaleRead.sections.availableOnline.map(identity),
            afterStaleReadCompletedIDs: try afterStaleRead.sections.completed.map(identity),
            currentOpenWorkflow: currentOpenWorkflow,
            staleOpenChangedSelection: staleOpenEmittedDelegate || !staleActionErrorIgnored,
            surfaceWorkflowAfterStaleOpen: surfaceWorkflowAfterStaleOpen
        ))
    }

    private struct LeasePayload: Decodable, Sendable {
        let viewing: [String]
        let requests: [LocalDataInformationRequest]
    }

    private static func observationReconnect(_ input: Data) async throws -> Data {
        struct Request: Decodable { let subject, projectA: String }
        struct Response: Encodable {
            let backoffDelaysSeconds: [Double]
            let reconciledCommits: Int
        }
        let req = try JSONDecoder().decode(Request.self, from: input)
        let root = URL(filePath: FileManager.default.currentDirectoryPath)
        let baseURL = URL(string: "https://inspections.invalid")!
        let backoffRoot = root.appending(path: "obs-backoff")
        let backoffSession = WorkerEnvironment.session(
            subject: req.subject, projectID: req.projectA, roleIndex: 0, issuer: issuer
        ) { scope in
            try WorkerEnvironment.runtime(
                paths: scope.paths(applicationSupport: backoffRoot),
                key: Data(repeating: 0x41, count: 32)
            )
        }
        _ = try await backoffSession.localData.forks()

        let attempt = Mutex(0)
        let delays = Mutex<[Double]>([])
        let reconciledCommits = Mutex(0)
        let backoffDone = AsyncStream<Void>.makeStream()

        let backoffTransport = HTTPTransportPort(
            send: { httpRequest in
                if httpRequest.method == "PUT" {
                    return HTTPResponse(status: 202, body: Data())
                }
                return HTTPResponse(status: 202, body: Data())
            },
            stream: { _ in
                let number = attempt.withLock { count -> Int in
                    count += 1
                    return count
                }
                return AsyncThrowingStream { continuation in
                    switch number {
                    case 1:

                        continuation.yield(.response(503))
                        continuation.finish()
                    case 2:

                        continuation.yield(.response(200))
                        continuation.finish()
                    case 3:

                        continuation.yield(.response(200))
                        continuation.yield(.bytes(Data("not-json\n".utf8)))
                        continuation.finish()
                    case 4:

                        continuation.yield(.response(200))
                        continuation.yield(.bytes(Data("{\"configurations\":[],\"workflows\":[],\"partial\":[]}\n".utf8)))
                        continuation.finish()
                    default:
                        continuation.finish()
                    }
                }
            }
        )
        let backoffRemote = WorkerRemoteClient.live { _ in
            ContractHTTPClient(baseURL: baseURL, transport: backoffTransport) { "isolated" }
        }
        let backoffOutbound = OutboundRetryClient(
            start: { _ in },
            resetRetryEpoch: {},
            reconcile: { _ in reconciledCommits.withLock { $0 += 1 } },
            resume: {},
            suspend: {},
            cancel: {}
        )
        let backoffTask = Task {
            await backoffRemote.runObservation(session: backoffSession, outboundRetry: backoffOutbound) { duration in
                if duration == WorkerObservationInterest.renewalInterval {
                    try await Task.sleep(for: duration)
                } else {
                    let count = delays.withLock { values -> Int in
                        values.append(Double(duration.components.seconds) + Double(duration.components.attoseconds) / 1e18)
                        return values.count
                    }
                    if count >= 4 {
                        backoffDone.continuation.finish()
                        throw CancellationError()
                    }
                }
            }
        }
        for await _ in backoffDone.stream {}
        backoffTask.cancel()
        await backoffTask.value
        await backoffSession.localData.dispose()

        return try JSONEncoder().encode(Response(
            backoffDelaysSeconds: delays.withLock { $0 },
            reconciledCommits: reconciledCommits.withLock { $0 }
        ))
    }

    private static func outstandingRequests(_ input: Data) async throws -> Data {
        struct Request: Decodable {
            let subject, projectA, repairWorkflow, missingNode, viewingWorkflow, nextWorkflow: String
        }
        struct Response: Encodable {
            let initialLeaseRequests: [String]
            let repairLeaseRequests: [String]
            let supersedingLeaseViewing: [String]
            let supersedingLeaseRequests: [String]
            let afterCompletionViewing: [String]
            let afterCompletionRequests: [String]
        }

        let req = try JSONDecoder().decode(Request.self, from: input)
        let root = URL(filePath: FileManager.default.currentDirectoryPath)
        let baseURL = URL(string: "https://inspections.invalid")!
        let interestRoot = root.appending(path: "obs-interest")
        let interestSession = WorkerEnvironment.session(
            subject: req.subject, projectID: req.projectA, roleIndex: 0, issuer: issuer
        ) { scope in
            try WorkerEnvironment.runtime(
                paths: scope.paths(applicationSupport: interestRoot),
                key: Data(repeating: 0x42, count: 32)
            )
        }
        _ = try await interestSession.localData.forks()

        let repairJSON = #"{"workflowId":"\#(req.repairWorkflow)","kind":"node","id":"\#(req.missingNode)"}"#
        let repairRequest = try JSONDecoder().decode(LocalDataInformationRequest.self, from: Data(repairJSON.utf8))
        let leases = AsyncStream<LeasePayload>.makeStream()
        let putCount = Mutex(0)
        let openStreamContinuation = Mutex<AsyncThrowingStream<HTTPStreamEvent, Error>.Continuation?>(nil)

        let interestTransport = HTTPTransportPort(
            send: { httpRequest in
                guard httpRequest.method == "PUT" else {
                    return HTTPResponse(status: 202, body: Data())
                }
                let lease = try JSONDecoder().decode(LeasePayload.self, from: httpRequest.body ?? Data())
                let number = putCount.withLock { count -> Int in
                    count += 1
                    return count
                }
                leases.continuation.yield(lease)
                if number == 2 {
                    // Hold the first repair PUT in flight so the superseding viewing update cancels it before completion.
                    let stall = AsyncStream<Void>.makeStream()
                    for await _ in stall.stream {}
                    throw CancellationError()
                }
                return HTTPResponse(status: 202, body: Data())
            },
            stream: { _ in
                AsyncThrowingStream { continuation in
                    openStreamContinuation.withLock { $0 = continuation }
                    continuation.yield(.response(200))
                }
            }
        )
        let interestRemote = WorkerRemoteClient.live { _ in
            ContractHTTPClient(baseURL: baseURL, transport: interestTransport) { "isolated" }
        }
        let noopOutbound = OutboundRetryClient(
            start: { _ in }, resetRetryEpoch: {}, reconcile: { _ in }, resume: {}, suspend: {}, cancel: {}
        )
        let interestTask = Task {
            await interestRemote.runObservation(session: interestSession, outboundRetry: noopOutbound) { duration in
                try await Task.sleep(for: duration)
            }
        }
        var leaseIter = leases.stream.makeAsyncIterator()
        guard let initialLease = await leaseIter.next() else { throw BindingError.missingLease }
        try await interestRemote.requestInformation(interestSession, [repairRequest])
        guard let repairLease = await leaseIter.next() else { throw BindingError.missingLease }
        await interestSession.interest.setViewing(session: interestSession, workflowID: req.viewingWorkflow)
        guard let supersedingLease = await leaseIter.next() else { throw BindingError.missingLease }
        // Allow PUT #3 (which returned 202) to finish `finishRepair` on the actor before the next view change.
        try await Task.sleep(for: .milliseconds(50))
        await interestSession.interest.setViewing(session: interestSession, workflowID: req.nextWorkflow)
        guard let afterCompletionLease = await leaseIter.next() else { throw BindingError.missingLease }
        interestTask.cancel()
        openStreamContinuation.withLock { $0 }?.finish()
        await interestTask.value
        await interestSession.localData.dispose()

        return try JSONEncoder().encode(Response(
            initialLeaseRequests: initialLease.requests.map(\.id),
            repairLeaseRequests: repairLease.requests.map(\.id),
            supersedingLeaseViewing: supersedingLease.viewing,
            supersedingLeaseRequests: supersedingLease.requests.map(\.id),
            afterCompletionViewing: afterCompletionLease.viewing,
            afterCompletionRequests: afterCompletionLease.requests.map(\.id)
        ))
    }

    private static func retiredWorkspace(_ input: Data) async throws -> Data {
        struct Request: Decodable { let subject, projectA, projectB: String }
        struct Response: Encodable {
            let retiredOperationExecuted: Bool
            let visibleProject: String?
            let lateCallbackIgnored, retiredInterestIgnored: Bool
        }
        let req = try JSONDecoder().decode(Request.self, from: input)
        let root = URL(filePath: FileManager.default.currentDirectoryPath)
        let replaceRoot = root.appending(path: "obs-replace")
        let slot = CredentialSlot()
        let instant = Date(timeIntervalSince1970: 1_800_000_000)
        let token = try jwt(subject: req.subject, expiry: 1_800_003_600)
        try slot.store.store(StoredSession(
            account: SessionAccount(subject: req.subject),
            idToken: token,
            accessToken: "access",
            refreshToken: "refresh",
            idTokenExpiresAt: instant.addingTimeInterval(3600),
            sessionExpiresAt: instant.addingTimeInterval(48 * 3600)
        ))
        let platform = try makePlatform(slot: slot, now: instant, open: { scope in
            try WorkerEnvironment.runtime(
                paths: scope.paths(applicationSupport: replaceRoot),
                key: Data(repeating: 0x43, count: 32)
            )
        })
        guard try await platform.sessionRuntime.restoreAccount() != nil else {
            throw NativeFailure("Could not restore account for workspace replacement")
        }
        let account = try makeAccount(subject: req.subject, projects: [req.projectA, req.projectB])
        let preparation = WorkspacePreparation(platform: platform, account: account)
        let options = try await preparation.memberships()
        guard let first = options.first(where: { $0.membership.tenant == req.projectA }),
              let second = options.first(where: { $0.membership.tenant == req.projectB }) else {
            throw NativeFailure("The two granted projects were not available")
        }
        var worker0 = try await preparation.activate(first, settings: SettingsState())
        worker0.hasStarted = true

        let entity = LocalDataWorkSurfaceEntity(id: "veh-a", label: "veh-a", relations: [])
        let status = LocalDataWorkSurfaceStatus(
            value: .init(label: "Saved", open: true),
            label: .init(text: "Saved", kind: .status)
        )
        let row = LocalDataWorkSurfaceWorkItem(
            id: "part",
            quantity: 1,
            draftPhotos: [],
            title: "Handle",
            titleLabels: ["Handle"],
            severity: nil,
            status: status,
            notePreview: "Pending",
            metadata: .init(
                createdAt: "2026-10-01T00:00:00.000Z",
                grid: .placement(.init(x: 0.5, y: 0.5, z: 0, gridNumber: 1)),
                witness: nil,
                index: nil
            ),
            contributions: .init(primary: .init(id: "part", title: "Handle"), perDatum: [])
        )
        let surfaceProjection = LocalDataWorkSurfacePresentation(
            chrome: .init(
                dispatchEntityPath: ["Depot", "veh-a"],
                capturedViewSubtitle: "Routine",
                truePhase: .init(text: "Inspection", kind: .truePhase),
                truePhaseRequiresRemediation: false,
                requiresFork: false
            ),
            train: .init(
                readOnly: false,
                entityTree: .init(id: "depot", label: "Depot", relations: [entity]),
                entity: entity,
                pins: [.init(
                    id: "part", label: "Handle", accessibilityLabel: "Handle",
                    accessibilityValue: "Saved", x: 0.5, y: 0.5, z: 0, status: status
                )],
                grid: WorkSurfaceFeature.grid
            ),
            filters: [],
            totalWorkItems: 1,
            workItems: [row]
        )
        let projected = WorkSurfaceFeature.Projected(
            projection: surfaceProjection,
            filters: .init(),
            affordances: [
                "veh-a": .init(createEdit: true, controls: []),
                "part": .init(createEdit: false, controls: [.complete]),
            ],
            signOff: .init(visible: true, readOnly: false, savedItems: [])
        )
        worker0.surface = WorkSurfaceFeature.State(
            session: worker0.session,
            presentationToken: 1,
            record: LocalForkRecord(identity: worker0.session.identity(workflowId: "wf-a")),
            selectedNavigatorID: "veh-a",
            projected: projected,
            isOnline: false
        )
        var workspace = WorkspaceFeature.State(account: account, options: options)
        workspace.open(first.id, worker: worker0)

        let decideStarted = AsyncStream<Void>.makeStream()
        let releaseGate = AsyncStream<Void>.makeStream()
        let releaseTask = Task { for await _ in releaseGate.stream {} }
        let retiredReturned = AsyncStream<Void>.makeStream()
        let retiredExecuted = Mutex(false)

        let noopOutbound = OutboundRetryClient(
            start: { _ in }, resetRetryEpoch: {}, reconcile: { _ in }, resume: {}, suspend: {}, cancel: {}
        )
        var deps = WorkerDependencies(
            remote: .live(platform: platform),
            connectivity: ConnectivityClient { AsyncStream { $0.finish() } },
            outboundRetry: noopOutbound,
            photoCapture: PhotoCaptureClient { .presentationUnavailable },
            configurations: platform.configurations,
            surfaceExport: nil
        )
        deps.surface.decide = { _, _ in
            decideStarted.continuation.finish()
            // Await an unstructured Task so cancellation does not abort this non-cooperative callback.
            await releaseTask.value
            retiredExecuted.withLock { $0 = true }
            retiredReturned.continuation.finish()
        }

        let controller = AppController(
            feature: AppFeature(
                session: platform.sessionRuntime,
                workspace: WorkspaceFeature(platform: platform, dependencies: deps, feedbackPort: nil)
            ),
            state: AppFeature.State(sessionID: 1, route: .workspace(workspace))
        )
        defer { releaseGate.continuation.finish() }
        let snap0 = try await awaitSnapshot(controller) {
            $0.phase == .workspace && $0.workspace?.selectedID == first.id
        }
        await controller.send(.surface(.rowAction(id: "part", control: .complete)), from: snap0)
        for await _ in decideStarted.stream {}
        await controller.send(.membershipSelected(id: second.id), from: snap0)
        let snap1 = try await awaitSnapshot(controller) {
            $0.workspace?.selectedID == second.id && $0.workspace?.isSelecting == false
        }
        releaseGate.continuation.finish()
        for await _ in retiredReturned.stream {}
        // Stale UI event from the retired workspace must also be ignored.
        await controller.send(.surface(.backTapped), from: snap0)
        let snapFinal = try await awaitSnapshot(controller) { _ in true }
        let tokenAfter = snap1.workspace?.worker?.token
        let lateCallbackIgnored = snapFinal.workspace?.selectedID == second.id
            && snapFinal.workspace?.worker?.token == tokenAfter
            && snapFinal.workspace?.worker?.surface == nil
        await controller.dispose()

        // Retired session callbacks against a replacement observation interest are ignored.
        let activeSession = WorkerEnvironment.session(
            subject: req.subject, projectID: req.projectB, roleIndex: 0, issuer: issuer
        )
        let retiredSession = WorkerEnvironment.session(
            subject: req.subject, projectID: req.projectA, roleIndex: 0, issuer: issuer
        )
        await activeSession.interest.setViewing(session: retiredSession, workflowID: "retired-wf")
        let advBody = try await activeSession.interest.advertisement(workflows: [], requested: [], requests: [])
        let advLease = try JSONDecoder().decode(LeasePayload.self, from: Data(advBody.utf8))
        let retiredInterestIgnored = advLease.viewing.isEmpty

        let visibleProject = snapFinal.workspace?.selectionOptions.first {
            $0.id == snapFinal.workspace?.selectedID
        }?.tenant
        return try JSONEncoder().encode(Response(
            retiredOperationExecuted: retiredExecuted.withLock { $0 },
            visibleProject: visibleProject,
            lateCallbackIgnored: lateCallbackIgnored,
            retiredInterestIgnored: retiredInterestIgnored
        ))
    }

    // MARK: - 24.6 Project selection and scope retention

    private static func workspaceSwitch(_ input: Data) async throws -> Data {
        struct Request: Decodable, Sendable {
            let subject, projectA, projectB, node: String
        }
        struct Response: Encodable {
            let suspendedDeliveryDuringSwitch: Bool
            let duringSwitchVisibleProject: String?
            let firstProject, secondProject, returnedProject: String
            let firstLease, secondLease, returnedLease: String
            let firstProjectPending, secondProjectPending, returnedProjectPending: [String]
        }

        let req = try JSONDecoder().decode(Request.self, from: input)
        let root = URL(filePath: FileManager.default.currentDirectoryPath).appending(path: "ws-switch")
        let slot = CredentialSlot()
        let instant = Date(timeIntervalSince1970: 1_800_000_000)
        let token = try jwt(subject: req.subject, expiry: 1_800_003_600)
        try slot.store.store(StoredSession(
            account: SessionAccount(subject: req.subject),
            idToken: token,
            accessToken: "access",
            refreshToken: "refresh",
            idTokenExpiresAt: instant.addingTimeInterval(3600),
            sessionExpiresAt: instant.addingTimeInterval(48 * 3600)
        ))

        let platform = try makePlatform(slot: slot, now: instant, open: { scope in
            return try WorkerEnvironment.runtime(
                paths: scope.paths(applicationSupport: root),
                key: Data(repeating: 0x55, count: 32)
            )
        })
        guard try await platform.sessionRuntime.restoreAccount() != nil else {
            throw NativeFailure("Could not restore account for workspace switch")
        }

        let holdSuspend = Mutex(false)
        let suspendCount = Mutex(0)
        let suspendStarted = AsyncStream<Void>.makeStream()
        let suspendRelease = AsyncStream<Void>.makeStream()
        defer { suspendRelease.continuation.finish() }

        let outbound = OutboundRetryClient(
            start: { _ in },
            resetRetryEpoch: {},
            reconcile: { _ in },
            resume: {},
            suspend: {
                suspendCount.withLock { $0 += 1 }
                let shouldHold = holdSuspend.withLock { value -> Bool in
                    if value {
                        value = false
                        return true
                    }
                    return false
                }
                if shouldHold {
                    suspendStarted.continuation.finish()
                    for await _ in suspendRelease.stream {}
                }
            },
            cancel: {}
        )
        let dependencies = WorkerDependencies(
            remote: .live(platform: platform),
            connectivity: ConnectivityClient { AsyncStream { $0.finish() } },
            outboundRetry: outbound,
            photoCapture: PhotoCaptureClient { .presentationUnavailable },
            configurations: platform.configurations,
            surfaceExport: nil
        )
        let feature = WorkspaceFeature(platform: platform, dependencies: dependencies, feedbackPort: nil)
        let account = try makeAccount(subject: req.subject, projects: [req.projectA, req.projectB])
        var state = try await WorkspacePreparation(platform: platform, account: account).prepare()

        func selectToCompletion(_ id: Int, in state: inout WorkspaceFeature.State) async throws -> WorkerSession {
            let change = feature.reduce(&state, .select(id))
            let emitted = Mutex<[WorkspaceFeature.Action]>([])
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
                throw BindingError.missingWorker
            }
            return worker.session
        }

        guard let first = state.options.first(where: { $0.membership.tenant == req.projectA }),
              let second = state.options.first(where: { $0.membership.tenant == req.projectB }) else {
            throw NativeFailure("Both granted projects must be selectable")
        }
        let firstSession = try await selectToCompletion(first.id, in: &state)
        let firstLease = firstSession.interest.lease
        let makeNode: (String) -> [String: Any] = {
            ["node": $0, "meta_data": ["severity": "low", "views": [], "location": "n/a"] as [String: Any]]
        }
        let forkPacket: [String: Any] = [
            "nodes": [makeNode(req.projectA), makeNode(req.node)],
            "cut": req.node,
            "relations": [["parent": req.projectA, "child": req.node]],
            "configurationId": String(repeating: "a", count: 64),
            "datums": [],
            "holdings": [],
        ]
        let packetData = try JSONSerialization.data(withJSONObject: forkPacket)
        try await firstSession.localData.requestFork(String(decoding: packetData, as: UTF8.self))

        let firstProjectPending = try await firstSession.localData.requestedWorkflowIds()
        holdSuspend.withLock { $0 = true }
        let switchEffect = feature.reduce(&state, .select(second.id))
        let switchTask = Task {
            let emitted = Mutex<[WorkspaceFeature.Action]>([])
            for step in switchEffect.steps {
                if case let .run(perform) = step.body {
                    await perform { action in emitted.withLock { $0.append(action) } }
                }
            }
            return emitted.withLock { $0 }
        }
        for await _ in suspendStarted.stream {}
        let duringSwitchVisibleProject = state.snapshot.selectionOptions.first { $0.id == state.snapshot.selectedID }?.tenant
        let suspendedDeliveryDuringSwitch = suspendCount.withLock { $0 } > 0

        suspendRelease.continuation.finish()
        for action in await switchTask.value {
            _ = feature.reduce(&state, action)
        }
        guard state.selection == second.id, let secondWorker = state.worker else {
            throw BindingError.missingWorker
        }
        let secondSession = secondWorker.session
        let secondLease = secondSession.interest.lease
        let secondProjectPending = try await secondSession.localData.requestedWorkflowIds()

        let returnedSession = try await selectToCompletion(first.id, in: &state)
        let returnedLease = returnedSession.interest.lease
        let returnedProjectPending = try await returnedSession.localData.requestedWorkflowIds()
        await platform.localData.dispose()
        return try JSONEncoder().encode(Response(
            suspendedDeliveryDuringSwitch: suspendedDeliveryDuringSwitch,
            duringSwitchVisibleProject: duringSwitchVisibleProject,
            firstProject: firstSession.projectID, secondProject: secondSession.projectID,
            returnedProject: returnedSession.projectID,
            firstLease: firstLease, secondLease: secondLease, returnedLease: returnedLease,
            firstProjectPending: firstProjectPending, secondProjectPending: secondProjectPending,
            returnedProjectPending: returnedProjectPending
        ))
    }

    static func observe(_ name: String, _ input: Data) async throws -> Data {
        switch name {
        case "Coalesced and non-stale credential renewal":
            return try await credentialRenewal(input)
        case "Context-bound sign-off confirmation":
            return try await signOffContext(input)
        case "Offline Work History filtering and stale cancellation":
            return try workHistory(input)
        case "Retired workspace callbacks":
            return try await retiredWorkspace(input)
        case "Outstanding observation requests":
            return try await outstandingRequests(input)
        case "Observation retry backoff":
            return try await observationReconnect(input)
        case "Workspace switch retention and local work reuse":
            return try await workspaceSwitch(input)
        default:
            throw BindingError.unknownOperation(name)
        }
    }
}
