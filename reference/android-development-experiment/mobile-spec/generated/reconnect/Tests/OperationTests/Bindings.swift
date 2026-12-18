#if LEGACY
import ComposableArchitecture
import Foundation
import VisarisContracts
@testable import VisarisInspectApplication
import VisarisLocalData

struct Stream: Sendable {
    let chunks: [String]
    let holdOpen: Bool
}

struct Response: Sendable {
    let status: Int
    let body: String
}

struct Subscription: Sendable {
    let responses: [Response]
}

struct Retry: Sendable, Encodable {
    let seconds: [Int]
    let historyRequested: Bool
}

private enum Failure: Error {
    case missingFixture, missingReport, outsideScratch
}

// The only transport installed on the ephemeral URLSession. A fixture
// can withhold EOF while letting production consume complete lines.
private final class Transport: URLProtocol, @unchecked Sendable {
    struct Reply: Sendable {
        let status: Int
        let stream: Stream
        let started: LockIsolated<Bool>
    }
    static let fixtures = LockIsolated<[String: Reply]>([:])

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        guard let url = request.url, let host = url.host,
              let reply = Self.fixtures.withValue({ $0.removeValue(forKey: host) })
        else {
            client?.urlProtocol(self, didFailWithError: Failure.missingFixture)
            return
        }
        reply.started.setValue(true)
        guard reply.status != 0 else {
            client?.urlProtocol(self, didFailWithError: URLError(.networkConnectionLost))
            return
        }
        let response = HTTPURLResponse(
            url: url, statusCode: reply.status, httpVersion: "HTTP/1.1",
            headerFields: ["Content-Type": "application/x-ndjson"]
        )!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        for chunk in reply.stream.chunks {
            client?.urlProtocol(self, didLoad: Data(chunk.utf8))
        }
        if !reply.stream.holdOpen { client?.urlProtocolDidFinishLoading(self) }
    }
}

private func transport() -> URLSession {
    let config = URLSessionConfiguration.ephemeral
    config.protocolClasses = [Transport.self]
    return URLSession(configuration: config)
}

private func open(
    _ session: URLSession, status: Int, stream: Stream, started: LockIsolated<Bool>
) -> AsyncThrowingStream<String, Error> {
    let host = UUID().uuidString.lowercased() + ".invalid"
    Transport.fixtures.withValue { $0[host] = .init(status: status, stream: stream, started: started) }
    let http = ContractHTTPClient(baseURL: URL(string: "https://" + host)!, transport: session) { "fixture" }
    return http.lines(ContractRoutes.workflowObservationStream(pid: "project", lease: "lease"))
}

func observeLines(_ input: Stream) async throws -> [String] {
    let session = transport()
    defer { session.invalidateAndCancel() }
    do {
        var received = [String]()
        let started = LockIsolated(false)
        for try await line in open(session, status: 200, stream: input, started: started) {
            received.append(line)
            if input.holdOpen { break }
        }
        guard started.value else { throw Failure.missingFixture }
        return received
    }
}

// Record requested reconnect delays between transport attempts. Ignore
// the independent Work History refresh when the worker first comes online.
// Gate the first response on that refresh to make attribution deterministic.
private actor Service {
    let responses: [Response]
    let session: URLSession
    let result: AsyncStream<Retry>.Continuation
    var started = LockIsolated(false)
    var seconds = [Int]()
    var historyRequested = false
    private let refresh = AsyncStream<Void>.makeStream()
    private var onlineRefresh = false

    init(_ input: Subscription, _ session: URLSession, _ result: AsyncStream<Retry>.Continuation) {
        responses = input.responses
        self.session = session
        self.result = result
    }

    func requestHistory() {
        if !onlineRefresh {
            onlineRefresh = true
            refresh.continuation.finish()
        } else {
            historyRequested = true
        }
    }

    func deferReconnect(_ delay: Duration) throws {
        guard started.value, delay.components.attoseconds == 0 else {
            result.finish()
            throw Failure.missingFixture
        }
        seconds.append(Int(delay.components.seconds))
    }

    func observe() async -> AsyncThrowingStream<String, Error> {
        // WorkHistoryFeature starts a separate refresh on the online edge.
        // The first transport reply is withheld until that request arrives.
        if !onlineRefresh {
            var initial = refresh.stream.makeAsyncIterator()
            _ = await initial.next()
        }
        guard seconds.count < responses.count else {
            result.yield(Retry(seconds: seconds, historyRequested: historyRequested))
            result.finish()
            return AsyncThrowingStream { _ in }
        }
        let response = responses[seconds.count]
        started = LockIsolated(false)
        return open(session, status: response.status,
                    stream: Stream(chunks: [response.body], holdOpen: false), started: started)
    }
}

@MainActor
func observeRetry(_ input: Subscription) async throws -> Retry {
    let session = transport()
    defer { session.invalidateAndCancel() }
    let (results, sink) = AsyncStream<Retry>.makeStream()
    let service = Service(input, session, sink)
    let remote = WorkerRemoteClient(
        observeWorkflows: { _ in await service.observe() },
        renewObservation: { _, _ in },
        requestContributionHistory: { _ in await service.requestHistory() },
        forkWorkflow: { _, _ in }, publishWorkflowPrefix: { _, _ in },
        deliverWorkSync: { _, _, _ in }, deliverSignOff: { _, _ in },
        deliverPhoto: { _, _ in }, requestInformation: { _, _ in }
    )

    let scope = LocalDataStorageScope(accountIssuer: "test", accountSubject: UUID().uuidString, tenant: UUID().uuidString)
    let paths = try LocalDataAccountPaths.applicationSupport(
        subject: scope.accountSubject, tenant: scope.tenant, configurationOwner: scope.configurationOwner
    )
    guard let rawHome = ProcessInfo.processInfo.environment["PROJECT_LOCAL_HOME"] else { throw Failure.outsideScratch }
    let home = URL(fileURLWithPath: rawHome).resolvingSymlinksInPath().standardizedFileURL.path
    let accountFolder = paths.database.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    guard paths.database.resolvingSymlinksInPath().standardizedFileURL.path.hasPrefix(home + "/"),
          paths.tenantDirectory.resolvingSymlinksInPath().standardizedFileURL.path.hasPrefix(home + "/"),
          accountFolder.resolvingSymlinksInPath().standardizedFileURL.path.hasPrefix(home + "/") else {
        throw Failure.outsideScratch
    }
    defer {
        try? FileManager.default.removeItem(at: accountFolder)
        try? FileManager.default.removeItem(at: paths.tenantDirectory)
    }
    let clock = ObservationClock(milliseconds: { 1_780_000_000_000 })
    return try await ObservationClock.$current.withValue(clock) {
        let data = WorkerLocalDataClient.live(scope: scope)
        _ = try await data.forks()
        let worker = WorkerSession(subject: scope.accountSubject, projectID: scope.tenant, roleIndex: 0, localData: data)
        let store = StoreOf<WorkerFeature>(initialState: .init(session: worker)) {
            WorkerFeature()
        } withDependencies: {
            $0.workerRemote = remote
            $0.outboundRetry = .live()
            $0.connectivity = ConnectivityClient(changes: { AsyncStream { $0.finish() } })
        }
        let polling = store.send(.connectivityChanged(.online))
        defer { polling.cancel() }
        for _ in input.responses {
            let step = try await clock.reconnect.next()
            guard let delay = step.duration else { throw Failure.missingReport }
            try await service.deferReconnect(delay)
            step.release()
        }
        var reports = results.makeAsyncIterator()
        guard let result = await reports.next() else { throw Failure.missingReport }
        await store.send(.connectivityChanged(.offline)).finish()
        await polling.finish()
        return result
    }
}
#endif
