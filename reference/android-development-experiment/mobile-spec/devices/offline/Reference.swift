import Foundation

// The CLI supplies the test key instead of using any user's Keychain.
extension Bundle {
    static var module: Bundle { .main }
}

enum ProbeError: Error { case unavailable, invalid }
struct LocalDataEncryptionKeyStore {
    func key(account: String) throws -> Data {
        switch CommandLine.arguments[2] {
        case "original": return Data(repeating: 0x17, count: 32)
        case "wrong": return Data(repeating: 0x47, count: 32)
        default: throw ProbeError.unavailable
        }
    }
}

@main
enum Reference {
    static func main() async {
        do {
            let file = URL(fileURLWithPath: CommandLine.arguments[3])
            let input = try JSONDecoder().decode(Trial.self, from: Data(contentsOf: file))
            let paths = input.paths(URL(fileURLWithPath: CommandLine.arguments[1]))
            let runtime: LocalDataRuntime
            do {
                runtime = try LocalDataRuntime(paths: paths)
            } catch {
                if CommandLine.arguments[2] == "original" { throw error }
                guard error is LocalDataNativeStorageError || error is ProbeError else { throw error }
                print(#"{"opened":false}"#)
                return
            }
            print(try await runtime.observeTrial(input))
        } catch {
            FileHandle.standardError.write(Data("\(error)\n".utf8))
            exit(1)
        }
    }
}
