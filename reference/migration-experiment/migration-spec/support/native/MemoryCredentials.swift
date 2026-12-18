// An isolated stand-in for the four Security framework calls. Included in
// the staged app and local data targets, leaving the production keychain stores and queries
// intact. The host rejects any build that still imports a SecItem function.
import Foundation
import Security
import Synchronization

private struct CredentialKey: Hashable, Sendable {
    let service: String
    let account: String

    init?(_ query: CFDictionary) {
        let fields = query as NSDictionary
        guard let service = fields[kSecAttrService] as? String,
              let account = fields[kSecAttrAccount] as? String else { return nil }
        self.service = service
        self.account = account
    }
}

private let credentials = Mutex<[CredentialKey: Data]>([:])

func SecItemAdd(_ query: CFDictionary, _ result: UnsafeMutablePointer<CFTypeRef?>?) -> OSStatus {
    guard let key = CredentialKey(query),
          let bytes = (query as NSDictionary)[kSecValueData] as? Data else { return errSecParam }
    return credentials.withLock { items in
        if items[key] != nil { return errSecDuplicateItem }
        items[key] = bytes
        return errSecSuccess
    }
}

func SecItemUpdate(_ query: CFDictionary, _ attributes: CFDictionary) -> OSStatus {
    guard let key = CredentialKey(query),
          let bytes = (attributes as NSDictionary)[kSecValueData] as? Data else { return errSecParam }
    return credentials.withLock { items in
        guard items[key] != nil else { return errSecItemNotFound }
        items[key] = bytes
        return errSecSuccess
    }
}

func SecItemCopyMatching(_ query: CFDictionary, _ result: UnsafeMutablePointer<CFTypeRef?>?) -> OSStatus {
    guard let key = CredentialKey(query) else { return errSecParam }
    guard let bytes = credentials.withLock({ $0[key] }) else { return errSecItemNotFound }
    result?.pointee = bytes as NSData
    return errSecSuccess
}

func SecItemDelete(_ query: CFDictionary) -> OSStatus {
    guard let key = CredentialKey(query) else { return errSecParam }
    let previous = credentials.withLock { $0.removeValue(forKey: key) }
    return previous == nil ? errSecItemNotFound : errSecSuccess
}
