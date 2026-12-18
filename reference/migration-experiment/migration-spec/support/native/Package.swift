// swift-tools-version: 6.2
import Foundation
import PackageDescription

// The harness is staged with the pinned product under PROJECT_LOCAL_HOME.
// Only the selected domain adapter is copied into the executable target.
let env = ProcessInfo.processInfo.environment
let adapter = env["MIGRATION_ADAPTER"] ?? "NONE"
let package = Package(
    name: "MigrationHarness", platforms: [.macOS(.v26)],
    dependencies: [
        .package(path: "../source/mobile/ios/VisarisInspect/Application"),
        .package(path: "../swift-composable-architecture"),
        .package(path: "../source/libraries/contracts"),
        .package(path: "../source/libraries/data-model/applied/local-data"),
        .package(path: "../source/libraries/ui/ui-swift"),
    ],
    targets: [
        .executableTarget(name: "MigrationProbe", dependencies: [
            .product(name: "VisarisInspectApplication", package: "Application"),
            .product(name: "ComposableArchitecture", package: "swift-composable-architecture"),
            .product(name: "VisarisContracts", package: "contracts"),
            .product(name: "VisarisLocalData", package: "local-data"),
            .product(name: "VisarisUI", package: "ui-swift"),
        ], swiftSettings: [
            .define("OBSERVE_" + adapter),
        ] + (env["MIGRATION_LEGACY"] == "1" ? [.define("LEGACY_SINGLE_ROLE")] : []))
    ]
)
