// The iPhone's side of Line Umpire's Apple Watch app (targets/watch), through WatchConnectivity. Adapted from The
// Tennis Broker's watch link, which ships in that app's builds.
//
// What the iPhone app is doing goes to the Watch whenever the JavaScript sends it (`setState`): as the application
// context (the latest, delivered even when the Watch app isn't open) and, while the Watch is in reach, at once as a
// message. What's tapped on the Watch comes back as `onCommand`, with all it carries; commands that arrive before the
// JavaScript listens (the iPhone app woken by the Watch) wait in a queue, taken with `takeCommands`. A command carries
// an `id` and the Watch waits for its answer: the JavaScript gives it with `reply`, and if it hasn't within 15 seconds
// this module answers for it ({ ok: false, unanswered: true }), so the Watch is never left waiting. `sync` (the Watch
// app opening) is answered here: the latest state is sent again.
//
// The two formats, the state and the commands, are set out in one place: src/core/watch.js.

import AVFoundation
import ExpoModulesCore
import UIKit
import WatchConnectivity

public class WatchLinkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchLink")

    Events("onCommand")

    OnCreate {
      WatchLinkSession.shared.module = self
      WatchLinkSession.shared.activate()
    }

    OnDestroy {
      if WatchLinkSession.shared.module === self {
        WatchLinkSession.shared.module = nil
      }
    }

    OnStartObserving("onCommand") {
      WatchLinkSession.shared.setObserving(true)
    }

    OnStopObserving("onCommand") {
      WatchLinkSession.shared.setObserving(false)
    }

    Function("isSupported") { () -> Bool in
      return WCSession.isSupported()
    }

    Function("status") { () -> [String: Any] in
      return WatchLinkSession.shared.status()
    }

    Function("setState") { (state: [String: Any]) in
      WatchLinkSession.shared.send(state)
    }

    Function("takeCommands") { () -> [[String: Any]] in
      return WatchLinkSession.shared.takeCommands()
    }

    Function("reply") { (id: String, payload: [String: Any]) in
      WatchLinkSession.shared.reply(id, payload)
    }
  }
}

final class WatchLinkSession: NSObject, WCSessionDelegate {
  static let shared = WatchLinkSession()

  weak var module: WatchLinkModule?

  private let lock = NSLock()
  private var observing = false
  private var queue: [[String: Any]] = []
  private var lastState: [String: Any]? = nil
  private var replies: [String: ([String: Any]) -> Void] = [:]
  private var backgroundTask: UIBackgroundTaskIdentifier = .invalid

  func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    session.delegate = self
    if session.activationState != .activated {
      session.activate()
    }
  }

  func setObserving(_ on: Bool) {
    lock.lock()
    observing = on
    lock.unlock()
  }

  func takeCommands() -> [[String: Any]] {
    lock.lock()
    let taken = queue
    queue = []
    lock.unlock()
    return taken
  }

  func status() -> [String: Any] {
    guard WCSession.isSupported() else { return ["supported": false] }
    let session = WCSession.default
    return [
      "supported": true,
      "activated": session.activationState == .activated,
      "paired": session.isPaired,
      "installed": session.isWatchAppInstalled,
      "reachable": session.isReachable,
    ]
  }

  /// Plain values only, as WatchConnectivity carries them: nothing null, at any depth (a null anywhere would stop the
  /// whole state reaching the Watch).
  static func plain(_ dict: [String: Any]) -> [String: Any] {
    var out: [String: Any] = [:]
    for (key, value) in dict {
      if let kept = plainValue(value) {
        out[key] = kept
      }
    }
    return out
  }

  static func plainValue(_ value: Any) -> Any? {
    if value is NSNull { return nil }
    if let dict = value as? [String: Any] { return plain(dict) }
    if let list = value as? [Any] { return list.compactMap { plainValue($0) } }
    return value
  }

  /// The JavaScript's answer to a command (its `id`), once.
  func reply(_ id: String, _ payload: [String: Any]) {
    lock.lock()
    let handler = replies.removeValue(forKey: id)
    lock.unlock()
    handler?(WatchLinkSession.plain(payload))
  }

  /// The state for the Watch (plain values only), with where this iPhone's sound goes.
  func send(_ state: [String: Any]) {
    var payload = WatchLinkSession.plain(state)
    payload["route"] = WatchLinkSession.audioRoute()
    lock.lock()
    lastState = payload
    lock.unlock()
    push(payload)
  }

  private func push(_ payload: [String: Any]) {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled else { return }
    do {
      try session.updateApplicationContext(payload)
    } catch {
      NSLog("[WatchLink] The Watch's state wasn't updated: %@", error.localizedDescription)
    }
    if session.isReachable {
      session.sendMessage(["state": payload], replyHandler: nil, errorHandler: nil)
    }
  }

  private func pushLast() {
    lock.lock()
    let state = lastState
    lock.unlock()
    if let state = state {
      push(state)
    }
  }

  static func audioRoute() -> String {
    return AVAudioSession.sharedInstance().currentRoute.outputs.first?.portName ?? ""
  }

  private func received(_ message: [String: Any], replyHandler: (([String: Any]) -> Void)? = nil) {
    guard let action = message["action"] as? String else {
      replyHandler?([:])
      return
    }
    if action == "sync" {
      pushLast()
      replyHandler?(["ok": true])
      return
    }
    // Everything the command carries, and when it was tapped.
    var command = WatchLinkSession.plain(message)
    command["at"] = (message["at"] as? NSNumber)?.doubleValue ?? Date().timeIntervalSince1970 * 1000
    if let handler = replyHandler {
      if let id = message["id"] as? String, !id.isEmpty {
        lock.lock()
        replies[id] = handler
        lock.unlock()
        // Never left waiting: an answer within 15 seconds, whatever happens here.
        DispatchQueue.main.asyncAfter(deadline: .now() + 15) {
          WatchLinkSession.shared.reply(id, ["ok": false, "error": "Your iPhone didn’t answer. Open Line Umpire on it, then try again.", "unanswered": true])
        }
      } else {
        handler([:])
      }
    }
    keepAwake()
    lock.lock()
    let listening = observing && module != nil
    if !listening {
      queue.append(command)
    }
    lock.unlock()
    if listening {
      module?.sendEvent("onCommand", command)
    }
  }

  /// A little time to do what the Watch asked with the iPhone app in the background.
  private func keepAwake() {
    DispatchQueue.main.async {
      guard self.backgroundTask == .invalid else { return }
      self.backgroundTask = UIApplication.shared.beginBackgroundTask(withName: "WatchLink") {
        self.endBackgroundTask()
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 25) {
        self.endBackgroundTask()
      }
    }
  }

  private func endBackgroundTask() {
    guard backgroundTask != .invalid else { return }
    UIApplication.shared.endBackgroundTask(backgroundTask)
    backgroundTask = .invalid
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    if activationState == .activated {
      pushLast()
    }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    // Another Watch was paired: start again with it.
    WCSession.default.activate()
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    pushLast()
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    received(message)
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    received(message, replyHandler: replyHandler)
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    received(userInfo)
  }
}
