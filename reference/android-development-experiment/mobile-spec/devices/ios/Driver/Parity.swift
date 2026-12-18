import XCTest

// Runs alongside an already installed app. No build-time link to either app.
final class Parity: XCTestCase {
    @MainActor
    func testReplay() throws {
        let app = XCUIApplication(bundleIdentifier: "com.visaris-inspect.ios")
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let folder = FileManager.default.temporaryDirectory
        let queue = folder.appending(path: "request.json")
        let result = folder.appending(path: "response.json")
        try Data().write(to: folder.appending(path: "ready"))
        continueAfterFailure = false
        var lastActivity = Date()
        while Date().timeIntervalSince(lastActivity) < 240 {
            guard let data = try? Data(contentsOf: queue) else {
                Thread.sleep(forTimeInterval: 0.1)
                continue
            }
            try FileManager.default.removeItem(at: queue)
            let actions = try JSONDecoder().decode([[String]].self, from: data)
            var messages: [String] = []
            for action in actions {
                let command = action[0]
                let args = Array(action.dropFirst())
                let device = XCUIDevice.shared
                func point(_ i: Int) -> XCUICoordinate {
                    let offset = CGVector(dx: Double(args[i])!, dy: Double(args[i + 1])!)
                    return app.coordinate(withNormalizedOffset: .zero).withOffset(offset)
                }
                func find(_ label: String, in host: XCUIApplication) -> XCUIElement {
                    let match = NSPredicate(format: "label == %@ OR identifier == %@", label, label)
                    return host.descendants(matching: .any).matching(match).firstMatch
                }
                switch command {
                case "done":
                    try JSONEncoder().encode(["done"]).write(to: result, options: .atomic)
                    return
                case "launch": app.launch()
                case "activate": app.activate()
                case "stop": app.terminate()
                case "home": device.press(.home)
                case "turn":
                    switch args[0] {
                    case "left": device.orientation = .landscapeLeft
                    case "right": device.orientation = .landscapeRight
                    case "inverted": device.orientation = .portraitUpsideDown
                    default: device.orientation = .portrait
                    }
                case "tree": messages.append(app.debugDescription)
                case "system": messages.append(springboard.alerts.debugDescription)
                case "tap": point(0).tap()
                case "swipe": point(0).press(forDuration: 0.15, thenDragTo: point(2))
                case "type": app.typeText(args[0])
                case "pause": Thread.sleep(forTimeInterval: Double(args[0])!)
                case "screen":
                    try XCUIScreen.main.screenshot().pngRepresentation.write(to: folder.appending(path: "screen.png"), options: .atomic)
                case "select", "alert", "see", "absent":
                    let element = find(args[0], in: command == "alert" ? springboard : app)
                    let found = element.waitForExistence(timeout: Double(args.dropFirst().first ?? "4")!)
                    if found != (command != "absent") {
                        messages.append("unmet " + command + " " + args[0])
                    } else if command == "select" || command == "alert" {
                        if element.isHittable { element.tap() } else { messages.append("unhittable " + args[0]) }
                    }
                default: messages.append("unsupported command")
                }
                if messages.last?.hasPrefix("un") == true { break }
            }
            try JSONEncoder().encode(messages).write(to: result, options: .atomic)
            lastActivity = Date()
        }
    }
}
