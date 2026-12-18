#if OBSERVE_PLACEMENT
import Foundation
#if canImport(VisarisInspectApplication)
@testable import VisarisInspectApplication
#else
@testable import VisarisInspectWorker
#endif

enum FilterControl {
    private enum BindingError: Error { case noMenuObserver, menuStopped(Int32) }

    // One real button press at a time. Both native menus receive the current
    // option list and selection returned by the Worker after the preceding tap.
    static func press(_ button: String, on menu: WorkSurfaceFilterMenu) throws -> Set<String> {
        guard let raw = ProcessInfo.processInfo.environment["MIGRATION_FILTER_COMMAND"] else {
            throw BindingError.noMenuObserver
        }
        let command = try JSONDecoder().decode([String].self, from: Data(raw.utf8))
        guard let executable = command.first else { throw BindingError.noMenuObserver }
        let output = Pipe()
        let process = Process()
        process.executableURL = URL(filePath: executable)
        var args = Array(command.dropFirst())
        args.append(contentsOf: [button, menu.id, menu.title, String(menu.selected.count)])
        args.append(contentsOf: menu.selected)
        for option in menu.options { args += [option.id, option.label] }
        process.arguments = args
        process.standardOutput = output
        try process.run()
        let data = output.fileHandleForReading.readDataToEndOfFile()
        process.waitUntilExit()
        let event = String(decoding: data, as: UTF8.self).split(separator: "\n").map(String.init)
        if process.terminationStatus == 10 { throw NativeFailure("No matching filter option") }
        guard process.terminationStatus == 0 else { throw BindingError.menuStopped(process.terminationStatus) }
        guard event.first == menu.id else { throw NativeFailure("The filter did not issue a selection change") }
        return Set(event.dropFirst())
    }
}
#endif
