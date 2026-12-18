import Foundation
import VisarisInspectCore
import VisarisContracts

enum CoreAdapter {
    private enum BindingError: Error { case unknownOperation(String) }

    static func observe(_ name: String, _ input: Data) async throws -> Data {
        switch name {
        case "Local session window":
            struct Window: Decodable {
                let idTokenExpiresMs: Double
                let sessionExpiresMs: Double?
                let probesMs: [Double]
            }
            let request = try JSONDecoder().decode(Window.self, from: input)
            let clock = SessionClock(
                idTokenExpiresAt: Date(timeIntervalSince1970: request.idTokenExpiresMs / 1000),
                sessionExpiresAt: request.sessionExpiresMs.map { Date(timeIntervalSince1970: $0 / 1000) }
            )
            return try JSONEncoder().encode(request.probesMs.map {
                clock.isExpired(at: Date(timeIntervalSince1970: $0 / 1000))
            })
        case "Runtime API endpoint":
            struct Endpoint: Decodable { let poolId, clientId, address: String }
            let request = try JSONDecoder().decode(Endpoint.self, from: input)
            do {
                let runtime = try RuntimeConfiguration(
                    cognitoUserPoolIdentifier: request.poolId,
                    cognitoAppClientIdentifier: request.clientId, apiBaseURL: request.address
                )
                return try JSONEncoder().encode(runtime.apiBaseURL.absoluteString)
            } catch is RuntimeConfigurationError {
                return Data("null".utf8)
            }
        case "Scoped root configuration project policy":
            struct Request: Decodable { let payload: String }
            struct Result: Encodable {
                let accepted: Bool
                let decoded: ConfigurationJSON?
                let encoded: String?
            }
            let request = try JSONDecoder().decode(Request.self, from: input)
            let delivery: GlobalConfigurationDelivery
            do {
                delivery = try JSONDecoder().decode(GlobalConfigurationDelivery.self, from: Data(request.payload.utf8))
            } catch is DecodingError {
                return try JSONEncoder().encode(Result(accepted: false, decoded: nil, encoded: nil))
            }
            let encoded = try JSONEncoder().encode(delivery)
            return try JSONEncoder().encode(Result(accepted: true, decoded: delivery.projectPolicy,
                encoded: String(decoding: encoded, as: UTF8.self)))
        default:
            throw BindingError.unknownOperation(name)
        }
    }
}
