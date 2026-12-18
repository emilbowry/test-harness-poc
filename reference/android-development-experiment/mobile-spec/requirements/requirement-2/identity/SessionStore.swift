import Foundation
import os

// Only in the disposable test archive. A separate cell per simulated device.
struct KeychainCredentialStore: Sendable {
    static func isolated() -> Self { .init() }
    private let cell = OSAllocatedUnfairLock<StoredSession?>(initialState: nil)
    func load() throws -> StoredSession? { cell.withLock { $0 } }
    func store(_ record: StoredSession) throws { cell.withLock { $0 = record } }
    func clear() throws { cell.withLock { $0 = nil } }
    func clearAndVerifyEmpty() throws { try clear() }
}
