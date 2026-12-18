#if LEGACY
import Foundation
import os
import VisarisContracts
@testable import VisarisInspectApplication

private final class Cell<Value: Sendable>: Sendable {
    private let lock: OSAllocatedUnfairLock<Value>
    init(_ value: Value) { lock = .init(initialState: value) }
    var value: Value { lock.withLock { $0 } }
    func setValue(_ value: Value) { lock.withLock { $0 = value } }
    func withValue<R: Sendable>(_ body: @Sendable (inout Value) -> R) -> R { lock.withLock(body) }
}

private let owner = ConfigurationOwner(issuer: "one.invalid", subject: "inez")
private let installation = "00000000-0000-4000-8000-000000000041"
private let maximum: Int64 = 9_007_199_254_740_991
private enum Fault: Error { case unavailable, malformed, timeout }
private typealias Coordinator = ConfigurationSessionCoordinator
private typealias Record = ConfigurationInstallationRecord

private func push(_ sequence: Int64, id: String = installation) throws -> ConfigurationPublicationNotification {
    let bytes = Data(#"{"publicationId":"P7","installationId":"\#(id)","sequence":\#(sequence)}"#.utf8)
    return try JSONDecoder().decode(ConfigurationPublicationNotification.self, from: bytes)
}

private func publication(_ root: String, changed: Bool = false) throws -> GlobalConfigurationDelivery {
    try GlobalConfigurationDelivery(publicationID: changed ? "P7" : "P6",
        configuration: .init(configuration: .object(["entryId": .string(root)])))
}

// Buffer the signal even if the request starts before its observer.
private final class Gate: Sendable {
    private let arrival = AsyncStream<Void>.makeStream()
    private let completion = AsyncStream<Void>.makeStream()
    func hold() async {
        arrival.continuation.yield()
        for await _ in completion.stream { break }
    }
    func started() async { for await _ in arrival.stream { break } }
    func finished() { arrival.continuation.finish() }
    func release() { completion.continuation.finish() }
}

enum Change: Sendable { case same, changed, failed }
struct NotificationTrial: Sendable {
    let active, stored, registered: Bool
    let issuer, subject, installation: String
    let sequence: Int64
    let readError: Bool
    let cancelAt: String
    let blue, green: Change
}
struct Delivery: Encodable, Sendable { let result: String; let fetched: [String]; let applied: [Receipt] }

func notify(_ input: NotificationTrial) async throws -> Delivery {
    let holder = ConfigurationOwner(issuer: input.issuer, subject: input.subject)
    let record = Record(installationId: installation, sequence: 41,
        registration: input.registered ? .init(owner: holder, sequence: 41) : nil)
    let store = Cell<Record?>(input.stored ? record : nil)
    let coordinator = Coordinator(installationStore: .init(load: {
        if input.readError { throw Fault.unavailable }
        return store.value
    }, save: { store.setValue($0) }))
    let fetched = Cell<[String]>([])
    let applied = Cell<[Receipt]>([])
    let gate = Gate()
    defer { gate.release() }
    let ports = ConfigurationSessionPorts(cached: { _, root in try publication(root) },
        receive: { account, root, delivery in
            let receipt = Receipt(issuer: account.issuer, subject: account.subject, root: root,
                entry: delivery.configuration.entryID, publication: delivery.publicationID)
            applied.withValue { $0.append(receipt) }
        }, download: { root in
            fetched.withValue { $0.append(root) }
            if root == input.cancelAt { await gate.hold() }
            switch root == "Blue" ? input.blue : input.green {
            case .changed: return try publication(root, changed: true)
            case .same: return try publication(root)
            case .failed: throw Fault.unavailable
            }
        }, register: { _, _ in throw Fault.unavailable }, remove: { _, _ in })
    if input.active {
        let roots: Set<String> = ["Blue", "Green"]
        try await coordinator.activate(identity: .init(owner: owner, version: UUID(), roots: roots), ports: ports)
        await coordinator.registrationTask?.value
    }
    let payload = try push(input.sequence, id: input.installation)
    let job = Task { await coordinator.notification(payload) }
    if !input.cancelAt.isEmpty {
        Task { _ = await job.value; gate.finished() }
        await gate.started()
        job.cancel()
        gate.release()
    }
    let result: String = switch await job.value {
    case .newData: "newData"
    case .noData: "noData"
    case .failed: "failed"
    }
    return Delivery(result: result, fetched: fetched.value.sorted(), applied: applied.value.sorted { $0.root < $1.root })
}

struct RegistrationStep: Sendable {
    enum Command: Sendable { case activate, receive, failure, restart, probe, release }
    let command: Command
    let value: String
    let production: Bool
    let index, status: Int
    let sameID: Bool
    let offset: Int64
    let held: Bool
}
struct Callback: Sendable {
    let sequence: Int64
    let events: [RegistrationStep]
}
struct Registration: Encodable, Sendable {
    let owners, installationIDs, tokens, environments, order: [String]
    let withinLimit: [Bool]
    let observed: [[String]]
}

private struct Body: Decodable, Sendable {
    let sequence: Int64
    let deviceToken, environment: String
}
private struct Request: Sendable {
    let owner, installation: String
    let body: Body
}
private struct Service: Sendable {
    let step = Cell<RegistrationStep?>(nil)
    let requests = Cell<[Request]>([])
    let gate = Cell<Gate?>(nil)
}

// An ephemeral, intercept-all transport keeps the real HTTP encoder, status
// checks and response decoder in the test. Each history has its own host.
private final class Offline: URLProtocol, @unchecked Sendable {
    static let services = Cell<[String: Service]>([:])
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}
    private func body() throws -> Body {
        if let data = request.httpBody { return try JSONDecoder().decode(Body.self, from: data) }
        guard let stream = request.httpBodyStream else { throw Fault.malformed }
        stream.open()
        defer { stream.close() }
        var bytes = Data()
        var buffer = [UInt8](repeating: 0, count: 1024)
        while true {
            let n = stream.read(&buffer, maxLength: 1024)
            guard n >= 0 else { throw Fault.malformed }
            if n == 0 { break }
            bytes.append(contentsOf: buffer.prefix(n))
        }
        return try JSONDecoder().decode(Body.self, from: bytes)
    }
    override func startLoading() {
        guard let url = request.url, let host = url.host, let service = Self.services.value[host] else {
            client?.urlProtocol(self, didFailWithError: Fault.unavailable)
            return
        }
        guard let body = try? body(), let step = service.step.value else {
            client?.urlProtocol(self, didFailWithError: Fault.malformed)
            return
        }
        let owner = request.value(forHTTPHeaderField: "Authorization") ?? ""
        let item = Request(owner: owner, installation: url.lastPathComponent, body: body)
        service.requests.withValue { $0.append(item) }
        if step.status == 0 {
            client?.urlProtocol(self, didFailWithError: URLError(.networkConnectionLost))
            return
        }
        let id = step.sameID ? item.installation : "other"
        let sequence = body.sequence + step.offset
        let bytes = Data(#"{"installationId":"\#(id)","sequence":\#(sequence)}"#.utf8)
        let response = HTTPURLResponse(url: url, statusCode: step.status,
            httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "application/json"])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: bytes)
        client?.urlProtocolDidFinishLoading(self)
    }
}

func register(_ input: Callback) async throws -> Registration {
    let storage = Cell<Record?>(Record(installationId: installation, sequence: input.sequence))
    let store = ConfigurationInstallationStore(load: { storage.value }, save: { storage.setValue($0) })
    let service = Service()
    let host = UUID().uuidString.lowercased() + ".invalid"
    Offline.services.withValue { $0[host] = service }
    let config = URLSessionConfiguration.ephemeral
    config.protocolClasses = [Offline.self]
    let session = URLSession(configuration: config)
    let fetched = Cell<[String]>([])
    var held: (Gate, Task<Void, Never>?)?
    defer {
        held?.0.release()
        session.invalidateAndCancel()
        Offline.services.withValue { $0[host] = nil }
    }
    func ports(_ subject: String) -> ConfigurationSessionPorts {
        let http = ContractHTTPClient(baseURL: URL(string: "https://" + host)!, transport: session) { subject }
        return ConfigurationSessionPorts(cached: { _, root in try publication(root) },
            receive: { _, _, _ in }, download: { root in
                fetched.withValue { $0.append(root) }
                return try publication(root)
            }, register: { id, request in
                let gate = service.gate.value
                let response = try await http.send(ContractRoutes.accountInstallationRegister(installationID: id), body: request)
                if let gate { await gate.hold() }
                return response
            }, remove: { _, _ in })
    }
    var c = Coordinator(installationStore: store)
    var observed: [[String]] = []
    for event in input.events {
        service.step.setValue(event)
        switch event.command {
        case .activate:
            let account = ConfigurationOwner(issuer: owner.issuer, subject: event.value)
            try await c.activate(identity: .init(owner: account, version: UUID(), roots: ["Blue"]), ports: ports(event.value))
            await c.registrationTask?.value
        case .receive:
            let gate = event.held ? Gate() : nil
            service.gate.setValue(gate)
            await c.deviceToken(event.value, environment: event.production ? .production : .sandbox)
            let task = await c.registrationTask
            if let gate {
                // A missing request or failed response must not strand this history.
                Task { await task?.value; gate.finished() }
                await gate.started()
                held = (gate,task)
                service.gate.setValue(nil)
            } else { await task?.value }
        case .failure: await c.registrationFailed()
        case .restart: c = Coordinator(installationStore: store)
        case .release:
            held?.0.release()
            await held?.1?.value
            held = nil
        case .probe:
            let requests = service.requests.value
            guard requests.indices.contains(event.index) else { observed.append(["missing request"]); continue }
            fetched.setValue([])
            _ = await c.notification(try push(requests[event.index].body.sequence))
            observed.append(fetched.value)
        }
    }
    let requests = service.requests.value
    let sequences = requests.map { $0.body.sequence }
    // The protocol permits gaps. Observe relative order independently of
    // the range boundary and the actual sequence used in each probe.
    let order = zip([input.sequence] + sequences, sequences).map { previous, value in
        previous < value ? "greater" : previous == value ? "equal" : "less"
    }
    return Registration(owners: requests.map(\.owner), installationIDs: requests.map(\.installation),
        tokens: requests.map { $0.body.deviceToken }, environments: requests.map { $0.body.environment },
        order: order, withinLimit: sequences.map { $0 <= maximum }, observed: observed)
}

enum Supply: Sendable { case published, wrongRoot, unnamed, unavailable }
struct Defaults: Sendable {
    let issuer, subject, root: String
    let blue, green: Supply
    let deactivate: Bool
}
struct Receipt: Encodable, Sendable {
    let issuer, subject, root, entry, publication: String
}
struct Activation: Encodable, Sendable {
    let downloads: [String]
    let received: [Receipt]
}

func defaults(_ input: Defaults) async throws -> Activation {
    let store = Cell<Record?>(nil)
    let c = Coordinator(installationStore: .init(load: { store.value }, save: { store.setValue($0) }))
    let received = Cell<[Receipt]>([])
    let requested = Cell<[String]>([])
    let key = try ConfigurationOwner(issuer: input.issuer, subject: input.subject).storageKey
    let version = UUID()
    let gate = Gate()
    defer { gate.release() }
    let ports = ConfigurationSessionPorts(cached: { account, root in
        guard try account.storageKey == key, input.root == root else { return nil }
        return try publication(root)
    }, receive: { account, root, delivery in
        let receipt = Receipt(issuer: account.issuer, subject: account.subject, root: root,
            entry: delivery.configuration.entryID, publication: delivery.publicationID)
        received.withValue { $0.append(receipt) }
    }, download: { root in
        requested.withValue { $0.append(root) }
        if input.deactivate && root == "Green" { await gate.hold() }
        switch root == "Blue" ? input.blue : input.green {
        case .published: return try publication(root, changed: true)
        case .wrongRoot: return try publication("Gold", changed: true)
        case .unnamed:
            return try GlobalConfigurationDelivery(publicationID: "",
                configuration: .init(configuration: .object(["entryId": .string(root)])))
        case .unavailable: throw Fault.unavailable
        }
    }, register: { _, _ in throw Fault.unavailable }, remove: { _, _ in })
    let job = Task {
        defer { gate.finished() }
        try await c.activate(identity: .init(owner: owner, version: version, roots: ["Blue","Green"]), ports: ports)
    }
    if input.deactivate {
        await gate.started()
        await c.deactivate(subject: owner.subject, version: version)
        gate.release()
    }
    do { try await job.value } catch is CancellationError where input.deactivate {}
    await c.registrationTask?.value
    return Activation(downloads: requested.value.sorted(), received: received.value.sorted { $0.root < $1.root })
}
#endif
