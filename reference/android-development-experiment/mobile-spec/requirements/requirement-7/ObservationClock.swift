import Foundation

// The JavaScript context captures this task's time source when it opens.
// Each sleeping task waits for its own permit. Cancelling an old timer
// completes its iterator without advancing time or releasing another timer.
public final class SteppableGate: Sendable {
    public struct Step: Sendable {
        public let duration: Duration?
        fileprivate let permit: AsyncStream<Void>.Continuation?
        public func release() { permit?.finish() }
    }

    private let steps = AsyncStream<Step>.makeStream()
    public init() {}

    public func next() async throws -> Step {
        var iterator = steps.stream.makeAsyncIterator()
        guard let step = await iterator.next() else { throw CancellationError() }
        return step
    }

    // A scheduler without a timer is quiescent. Report this only after
    // the production scheduler has installed its wake continuation.
    fileprivate func idle() {
        steps.continuation.yield(Step(duration: nil, permit: nil))
    }

    fileprivate func park(_ duration: Duration) async throws {
        try Task.checkCancellation()
        let permit = AsyncStream<Void>.makeStream()
        steps.continuation.yield(Step(duration: duration, permit: permit.continuation))
        var iterator = permit.stream.makeAsyncIterator()
        _ = await iterator.next()
        try Task.checkCancellation()
    }
}

public struct ObservationClock: Sendable {
    @TaskLocal public static var current: ObservationClock?
    public let milliseconds: @Sendable () -> Double
    // Independent traffic cannot be mistaken for a reconnect. Renewal
    // and unused ports remain parked until their task is cancelled.
    public let outbound = SteppableGate()
    public let reconnect = SteppableGate()
    public let renewal = SteppableGate()

    public init(milliseconds: @escaping @Sendable () -> Double) {
        self.milliseconds = milliseconds
    }

    public static func idle() { current?.outbound.idle() }
    public static func wait(_ port: KeyPath<ObservationClock, SteppableGate> & Sendable,
                            for duration: Duration) async throws {
        guard let current else { preconditionFailure("No clock installed for this operation") }
        try await current[keyPath: port].park(duration)
    }
}
