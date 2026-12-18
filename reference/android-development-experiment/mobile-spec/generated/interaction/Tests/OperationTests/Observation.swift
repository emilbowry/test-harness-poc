import Foundation

// Direct swift test runs need no capture directory. During verification each
// case preserves the observed value before reporting an assertion failure.
private let destination: URL? = {
    guard let path = ProcessInfo.processInfo.environment["NATIVE_OBSERVATIONS"] else { return nil }
    unsetenv("NATIVE_OBSERVATIONS")
    return URL(fileURLWithPath: path, isDirectory: true)
}()

struct Observation<Value: Encodable>: Encodable {
    let id: String
    let actual: Value
    let accepted: Bool
    let count: Int
}

func observe<Value: Encodable>(
    _ id: String, index: Int, count: Int, permitted: [Value], call: () throws -> Value
) throws -> Observation<Value> {
    let file = destination?.appendingPathComponent("\(index).json")
    let actual = try call()
    // Swift String equality folds canonically equivalent Unicode sequences.
    // The wire distinguishes the original scalars, including inside arrays.
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys]
    let bytes = try encoder.encode(actual)
    let accepted = try permitted.contains { try encoder.encode($0) == bytes }
    let result = Observation(id: id, actual: actual, accepted: accepted, count: count)
    if let file {
        try encoder.encode(result).write(to: file, options: .withoutOverwriting)
    }
    return result
}

func observeAsync<Value: Encodable & Sendable>(
    _ id: String, index: Int, count: Int, permitted: [Value], call: () async throws -> Value
) async throws -> Observation<Value> {
    let actual = try await call()
    return try observe(id, index: index, count: count, permitted: permitted) { actual }
}
