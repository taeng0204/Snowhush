import AppKit
import Foundation

/// App owners and geometry only. Never stores window titles, room IDs, player names, or screenshots.
struct DesktopCoverDiagnostic {
    let frame: CGRect
    let owner: String
    let id: CGWindowID
}

/// Bounded, local-only diagnostics. Never uploaded; cannot affect gameplay on I/O failure.
enum SnowballDiagnostics {
    private static let queue = DispatchQueue(label: "com.taeng0204.SnowhushFriends.diagnostics", qos: .utility)
    private static let directory = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Logs/SnowhushFriends", isDirectory: true)

    static func record(_ message: String) {
        let safe = String(message.replacingOccurrences(of: "\n", with: " ").replacingOccurrences(of: "\r", with: " ").prefix(8192))
        queue.async {
            do {
                let fm = FileManager.default
                try fm.createDirectory(at: directory, withIntermediateDirectories: true)
                let file = directory.appendingPathComponent("snowball.log")
                if let size = try? fm.attributesOfItem(atPath: file.path)[.size] as? NSNumber, size.intValue > 262144 {
                    let previous = directory.appendingPathComponent("snowball.previous.log")
                    try? fm.removeItem(at: previous)
                    try fm.moveItem(at: file, to: previous)
                }
                let line = ISO8601DateFormatter().string(from: Date()) + " " + safe + "\n"
                let bytes = Data(line.utf8)
                if fm.fileExists(atPath: file.path) {
                    let handle = try FileHandle(forWritingTo: file)
                    defer { try? handle.close() }
                    try handle.seekToEnd()
                    try handle.write(contentsOf: bytes)
                } else {
                    try bytes.write(to: file, options: .atomic)
                }
            } catch { /* Diagnostics must never interrupt the app. */ }
        }
    }
}
