import XCTest

// Reusable external UI transport. The driver knows no test cases or verdicts.
final class Driver: XCTestCase {
    struct Command: Decodable {
        let op: String
        let value: String
    }

    @MainActor func testDrive() async throws {
        let app = XCUIApplication()
        var reply: [String: Any] = ["ready": true]
        while true {
            var call = URLRequest(url: URL(string: "http://127.0.0.1:18762/driver")!)
            call.httpMethod = "POST"
            call.httpBody = try JSONSerialization.data(withJSONObject: reply)
            let (bytes, _) = try await URLSession.shared.data(for: call)
            let command = try JSONDecoder().decode(Command.self, from: bytes)
            if command.op == "stop" { return }
            reply = try perform(command, app)
        }
    }

    @MainActor
    private func perform(_ command: Command, _ app: XCUIApplication) throws -> [String: Any] {
        let field = app.textFields["draft"]
        switch command.op {
        case "launch": app.launch()
        case "type":
            field.tap()
            field.typeText(command.value)
        case "tap":
            // Coordinate taps also exercise a control which advertises itself as disabled.
            app.buttons[command.value].coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        case "read":
            let status = app.staticTexts["status"]
            let retry = app.buttons["Retry"]
            return ["draft": field.value as? String ?? "", "submit": app.buttons["Submit"].isEnabled,
                    "retry": retry.exists && retry.isEnabled, "status": status.exists ? status.label : ""]
        default: throw CocoaError(.coderInvalidValue)
        }
        return [:]
    }
}
