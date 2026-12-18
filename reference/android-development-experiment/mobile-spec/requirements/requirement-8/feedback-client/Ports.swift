import Foundation
import VisarisContracts

// Deterministic substitutes for the operating system boundaries. The form
// decides whether to accept the result, discard a batch, retry or reset.
struct FeedbackImage {
    let bytes: Data
    init?(data: Data) {
        guard !data.isEmpty else { return nil }
        bytes = data
    }
}

struct FeedbackPickerItem: Sendable {
    let runtime: FeedbackRuntime
    let bytes: Data
    let throwsOnLoad: Bool
    @MainActor func loadTransferable(type: Data.Type) async throws -> Data? {
        await runtime.probe()
        if throwsOnLoad { throw URLError(.cannotOpenFile) }
        return bytes
    }
}

@MainActor final class FeedbackRuntime {
    let version: String
    let build: String
    let osName: String
    var requests: [URLRequest] = []
    var compressionLimits: [Int] = []
    var status = 0
    var response = Data()
    var atSuspension: (@MainActor () async -> Void)?

    init(version: String, build: String, osName: String) {
        self.version = version
        self.build = build
        self.osName = osName
    }

    func probe() async {
        let action = atSuspension
        atSuspension = nil
        await action?()
    }

    func object(forInfoDictionaryKey key: String) -> Any? {
        switch key {
        case "CFBundleShortVersionString": version
        case "CFBundleVersion": build
        default: nil
        }
    }

    func jpeg(_ image: FeedbackImage, maximumBytes: Int) -> Data? {
        compressionLimits.append(maximumBytes)
        return image.bytes
    }

    func remote(for account: SessionAccount) async -> RecordedFeedbackHTTP {
        RecordedFeedbackHTTP(baseURL: URL(string: "https://feedback.invalid")!, transport: self) {
            account.subject
        }
    }

    func data(for request: URLRequest) async throws -> (Data, URLResponse) {
        requests.append(request)
        await probe()
        guard status != 0 else { throw URLError(.notConnectedToInternet) }
        let reply = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!
        return (response, reply)
    }
}
