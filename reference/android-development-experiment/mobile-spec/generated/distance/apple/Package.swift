// swift-tools-version: 6.2
import PackageDescription
let package = Package(
    name: "Observer",
    platforms: [.macOS(.v26)],
    dependencies: [.package(path: "../packages/Ruler")],
    targets: [
        .executableTarget(name: "Observer", dependencies: [.product(name: "Ruler", package: "Ruler")]),
        .testTarget(name: "OperationTests", dependencies: [.product(name: "Ruler", package: "Ruler")])
    ]
)
