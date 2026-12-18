import Foundation

// Isolated SQLCipher volumes in test scratch. No OS credential operations.
struct LocalDataEncryptionKeyStore {
    func key(account: String) throws -> Data { Data(repeating: 0x4c, count: 32) }
}
