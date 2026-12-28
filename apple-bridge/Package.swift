// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "AppleLocalTranslateBridge",
    platforms: [
        .macOS(.v14)
    ],
    targets: [
        .executableTarget(
            name: "AppleBridge",
            path: "Sources/AppleBridge"
        )
    ]
)
