// Test-only access to the active connection. A second connection cannot see a pending write.
extension LocalDataNativePorts {
    func trialRead(_ sql: String) throws -> [[String: LocalDataSQLiteValue]] {
        try sqlite.execute(.init(statements: [.init(sql: sql, parameters: [:])])).results[0].rows
    }

    func trialPhoto(_ keys: [String]) throws -> [String?] {
        try objects.get(keys)
    }
}
