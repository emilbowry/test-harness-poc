// swift-tools-version: 6.2
import Foundation
import PackageDescription

// The same Worker is used by both mobile shells. Observe it in one process
// without pulling the iOS application or its UI dependencies into the build.
let adapter = ProcessInfo.processInfo.environment["MIGRATION_ADAPTER"] ?? "NONE"
let package = Package(
    name: "SharedWorkerHarness", platforms: [.macOS(.v26)],
    dependencies: [
        .package(path: "../source/mobile/shared/VisarisInspectWorker"),
        .package(path: "../source/mobile/shared/VisarisInspectCore"),
        .package(path: "../source/libraries/contracts"),
        .package(path: "../source/libraries/data-model/applied/local-data"),
    ],
    targets: [
        .executableTarget(name: "MigrationProbe", dependencies: [
            .product(name: "VisarisInspectWorker", package: "VisarisInspectWorker"),
            .product(name: "VisarisInspectCore", package: "VisarisInspectCore"),
            .product(name: "VisarisContracts", package: "contracts"),
            .product(name: "VisarisLocalData", package: "local-data"),
        ], swiftSettings: [.define("OBSERVE_" + adapter)] + (ProcessInfo.processInfo.environment["MIGRATION_ROLE_SET"] == "1" ? [.define("ROLE_SET")] : []))
    ]
)
