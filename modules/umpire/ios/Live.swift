// The score on the Lock Screen and in the Dynamic Island, as the app has it (src/live.js): begun, told of each point, and ended. What it
// looks like is targets/live/UmpireLive.swift, which has UmpireScore too, word for word: iOS matches the two by its name and its parts.

import ActivityKit
import Foundation
import UIKit

struct UmpireScore: ActivityAttributes {
  struct Row: Codable, Hashable {
    var side: Int
    var name: String
    var sets: [Int]
    var games: Int
    var points: String
    var behind: Bool
    var serves: Bool
    var won: Bool
  }
  struct ContentState: Codable, Hashable {
    var over: Bool
    var title: String
    var words: String
    var rows: [Row]
  }
  var id: String
}

enum Live {
  /// A result stays this long, for whoever looks at iPhone as they come off court; and a match with no word of it for so long is dimmed.
  private static let after: TimeInterval = 10 * 60
  private static let stale: TimeInterval = 60 * 60
  // one word after another, as they were said
  private static var last: Task<Void, Never>?

  private static func row(_ dict: [String: Any]) -> UmpireScore.Row? {
    guard let name = dict["name"] as? String else { return nil }
    func number(_ key: String) -> Int { (dict[key] as? NSNumber)?.intValue ?? 0 }
    func on(_ key: String) -> Bool { (dict[key] as? NSNumber)?.boolValue ?? false }
    return UmpireScore.Row(side: number("side"), name: name, sets: (dict["sets"] as? [NSNumber] ?? []).map { $0.intValue }, games: number("games"),
                           points: dict["points"] as? String ?? "", behind: on("behind"), serves: on("serves"), won: on("won"))
  }

  /// score: how the match stands, or nil where there is none any more. On the main thread.
  static func show(_ score: [String: Any]?) {
    let before = last
    guard let score, let id = score["id"] as? String else {
      last = Task {
        await before?.value
        for one in Activity<UmpireScore>.activities { await one.end(nil, dismissalPolicy: .immediate) }
      }
      return
    }
    let over = (score["over"] as? NSNumber)?.boolValue ?? false
    let state = UmpireScore.ContentState(over: over, title: score["title"] as? String ?? "", words: score["words"] as? String ?? "",
                                         rows: (score["rows"] as? [[String: Any]] ?? []).compactMap(row))
    let content = ActivityContent(state: state, staleDate: over ? nil : Date().addingTimeInterval(stale))
    last = Task { @MainActor in
      await before?.value
      var mine: Activity<UmpireScore>?
      for one in Activity<UmpireScore>.activities where one.activityState != .ended && one.activityState != .dismissed {
        if one.attributes.id == id && mine == nil { mine = one } else { await one.end(nil, dismissalPolicy: .immediate) }
      }
      if let mine {
        if over { await mine.end(content, dismissalPolicy: .after(Date().addingTimeInterval(after))) } else { await mine.update(content) }
        return
      }
      // only with the app in front, and only where the person has them on
      guard !over, ActivityAuthorizationInfo().areActivitiesEnabled, UIApplication.shared.applicationState == .active else { return }
      do { _ = try Activity.request(attributes: UmpireScore(id: id), content: content, pushType: nil) } catch { NSLog("[Umpire] not on the Lock Screen: %@", String(describing: error)) }
    }
  }
}
