import Foundation
import Ruler

// The verifier checks the complete wire schema separately. Guard the native
// conversion in both directions, including every nested numeric value.
private struct Fault: Error {
    let reason: String
    init(_ reason: String) { self.reason = reason }
}

private protocol Wire: Codable { func check() throws }
extension Bool: Wire { fileprivate func check() {} }
extension String: Wire { fileprivate func check() {} }
extension Int: Wire {
    fileprivate func check() throws {
        guard (-9007199254740991...9007199254740991).contains(self) else {
            throw Fault("Integer outside the wire range")
        }
    }
}
extension Array: Wire where Element: Wire {
    fileprivate func check() throws { for value in self { try value.check() } }
}

private struct Key: CodingKey, ExpressibleByStringLiteral {
    let stringValue: String
    var intValue: Int? { nil }
    init?(intValue: Int) { return nil }
    init(stringValue: String) { self.stringValue = stringValue }
    init(stringLiteral value: String) { self.stringValue = value }
}

private extension KeyedDecodingContainer where Key == Observer.Key {
    func require(_ names: Set<String>) throws {
        guard Set(allKeys.map(\.stringValue)) == names else { throw Fault("Incorrect record fields") }
    }
    func checked<T: Wire>(_ type: T.Type, _ key: Key) throws -> T {
        let value = try decode(type, forKey: key)
        try value.check()
        return value
    }
}

private struct Request: Decodable {
    let id: String
    let invoke: () throws -> any Wire

    init(from decoder: Decoder) throws {
        let fields = try decoder.container(keyedBy: Key.self)
        try fields.require(["id", "operation", "input"])
        let key = try fields.decode(String.self, forKey: "id")
        guard !key.isEmpty else { throw Fault("Missing case ID") }
        id = key
        do {
            switch try fields.decode(String.self, forKey: "operation") {
            case "distance":
                let args = try fields.nestedContainer(keyedBy: Key.self, forKey: "input")
                try args.require(["start", "end"])
                let v0 = try args.checked(Int.self, "start")
                let v1 = try args.checked(Int.self, "end")
                let call: (Int, Int) throws -> Int = `Ruler`.`separation`
                invoke = { try call(v0, v1) }
            default: throw Fault("Unknown operation")
            }
        } catch {
            throw Fault("\(key) invalid input. \(error)")
        }
    }
}

private struct Observation: Encodable {
    let id: String
    let actual: any Wire

    func encode(to encoder: Encoder) throws {
        var output = encoder.container(keyedBy: Key.self)
        try output.encode(id, forKey: "id")
        try output.encode(actual, forKey: "actual")
    }
}

do {
    let batch = try JSONDecoder().decode([Request].self, from: FileHandle.standardInput.readDataToEndOfFile())
    var seen = Set<[UInt8]>()
    for request in batch where !seen.insert(Array(request.id.utf8)).inserted {
        throw Fault("Duplicate case ID \(request.id)")
    }
    let responses = try batch.map { request in
        do {
            let value = try request.invoke()
            try value.check()
            return Observation(id: request.id, actual: value)
        } catch {
            throw Fault("\(request.id) failed with \(error)")
        }
    }
    let encoder = JSONEncoder()
    encoder.outputFormatting = .sortedKeys
    FileHandle.standardOutput.write(try encoder.encode(responses))
} catch {
    FileHandle.standardError.write(Data("Swift observation failed. \(error)\n".utf8))
    exit(1)
}
