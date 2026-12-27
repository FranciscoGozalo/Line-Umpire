// The matches in one's own iCloud (src/backup.js), for a new iPhone or this one started afresh: in the small store iCloud keeps for an app's
// settings, a megabyte in all, so what goes there is packed. iPhone sends it on and brings it back by itself, whenever it can; until the
// first of it has come down, iCloud puts away what is written here in favour of its own, and says so (onCloud), and it is written again.

import Foundation

enum Cloud {
  private static let store = NSUbiquitousKeyValueStore.default
  private static let key = "matches"
  private static let room = 900_000

  /// "ready"; "maybe" where iPhone doesn't say that somebody is signed in to iCloud: what is kept goes there once they are; "none" where
  /// the store itself doesn't answer.
  static func stands() -> String {
    guard store.synchronize() else { return "none" }
    return FileManager.default.ubiquityIdentityToken == nil ? "maybe" : "ready"
  }

  /// Whether it fitted.
  static func keep(_ text: String) -> Bool {
    guard let packed = try? (Data(text.utf8) as NSData).compressed(using: .lzfse) as Data, packed.count < room else { return false }
    store.set(packed, forKey: key)
    return store.synchronize()
  }

  static func read() -> String? {
    guard let packed = store.data(forKey: key), let plain = try? (packed as NSData).decompressed(using: .lzfse) as Data else { return nil }
    return String(data: plain, encoding: .utf8)
  }

  /// Told each time what iCloud holds changes from elsewhere, the first time it comes down among them.
  static func watch(_ changed: @escaping () -> Void) -> NSObjectProtocol {
    NotificationCenter.default.addObserver(forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: store, queue: .main) { _ in changed() }
  }
}
