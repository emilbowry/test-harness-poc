import Foundation

struct NativeFailure: Error, CustomStringConvertible {
    let description: String
    init(_ description: String) { self.description = description }
}

struct NativeBlocked: Error, CustomStringConvertible {
    let description: String
    init(_ description: String) { self.description = description }
}

#if OBSERVE_SESSION
private typealias Adapter = SessionAdapter
#elseif OBSERVE_PLACEMENT
private typealias Adapter = PlacementAdapter
#elseif OBSERVE_ANNOTATION
private typealias Adapter = AnnotationAdapter
#elseif OBSERVE_TEMPLATES
private typealias Adapter = TemplatesAdapter
#elseif OBSERVE_NAVIGATION
private typealias Adapter = NavigationAdapter
#elseif OBSERVE_ROLLBACK
private typealias Adapter = RollbackAdapter
#elseif OBSERVE_CORE
private typealias Adapter = CoreAdapter
#elseif OBSERVE_REGRESSION
private typealias Adapter = RegressionAdapter
#else
#error("Missing native observation binding")
#endif

@main struct MigrationObserver {
    @MainActor private static func observe(_ name: String, _ input: Data) async throws -> Data {
        #if OBSERVE_ANNOTATION || OBSERVE_ROLLBACK
        // JavaScriptCore releases the last SQLite owner when a job's autorelease
        // pool drains. Finish those releases before process exit unloads SQLCipher.
        let jobs = DispatchQueue(label: "migration.localdata", attributes: .concurrent,
                                 autoreleaseFrequency: .workItem)
        defer { jobs.sync(flags: .barrier) {} }
        return try await withTaskExecutorPreference(jobs) {
            try await Adapter.observe(name, input)
        }
        #else
        return try await Adapter.observe(name, input)
        #endif
    }

    @MainActor static func main() async {
        do {
            let arguments = CommandLine.arguments
            guard arguments.count == 3 else { throw NativeFailure("Expected operation and output path") }
            let input = FileHandle.standardInput.readDataToEndOfFile()
            let output = try await observe(arguments[1], input)
            try output.write(to: URL(fileURLWithPath: arguments[2]), options: .atomic)
        } catch let failure as NativeFailure {
            print(failure)
            exit(10)
        } catch let blocked as NativeBlocked {
            print(blocked)
            exit(13)
        } catch {
            print(error)
            exit(70)
        }
    }
}
