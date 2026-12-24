// The iPhone's side of the Apple Watch app (targets/watch/Umpire.swift), through WatchConnectivity.
//
// What the iPhone app knows goes to the Watch whenever it changes (send): as the application context, which is the latest
// and is delivered whenever the Watch app wakes, and at once as a message while the Watch is in reach. What the Watch
// sends is handed to the JavaScript ("onHeard"), or waits for it (take). A call to be said (say) is played here, before
// anything else and without the JavaScript, so that it is said at once even when the Watch has just woken this app in the
// background; the Watch waits for the answer, and speaks itself when there is none.

import ExpoModulesCore
import UIKit
import WatchConnectivity

final class Link: NSObject, WCSessionDelegate {
  static let shared = Link()

  weak var module: UmpireModule?

  private let lock = NSLock()
  private var observing = false
  private var waiting: [[String: Any]] = []
  private var last: [String: Any]? = nil
  private var sent: Set<String> = []
  private var task: UIBackgroundTaskIdentifier = .invalid

  func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    session.delegate = self
    if session.activationState != .activated { session.activate() }
  }

  func setObserving(_ on: Bool) {
    lock.lock()
    observing = on
    lock.unlock()
  }

  func take() -> [[String: Any]] {
    lock.lock()
    defer { lock.unlock() }
    let out = waiting
    waiting = []
    return out
  }

  func status() -> [String: Any] {
    guard WCSession.isSupported() else { return ["supported": false] }
    let session = WCSession.default
    return [
      "supported": true,
      "paired": session.activationState == .activated && session.isPaired,
      "installed": session.activationState == .activated && session.isWatchAppInstalled,
      "reachable": session.isReachable,
    ]
  }

  /// WatchConnectivity carries plain values only: a null anywhere stops all of it.
  private static func plain(_ value: Any) -> Any? {
    if value is NSNull { return nil }
    if let dict = value as? [String: Any] { return dict.compactMapValues { plain($0) } }
    if let list = value as? [Any] { return list.compactMap { plain($0) } }
    return value
  }

  func send(_ state: [String: Any]) {
    guard let payload = Link.plain(state) as? [String: Any] else { return }
    lock.lock()
    last = payload
    lock.unlock()
    push(payload)
  }

  private func push(_ payload: [String: Any]) {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled else { return }
    try? session.updateApplicationContext(payload)
    if session.isReachable { session.sendMessage(payload, replyHandler: nil, errorHandler: nil) }
  }

  private func pushLast() {
    lock.lock()
    let state = last
    lock.unlock()
    if let state { push(state) }
  }

  /// A name's recording, once to each Watch app installed (what was sent is forgotten when that changes).
  func sendName(_ id: String, _ file: URL) {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled else { return }
    lock.lock()
    let new = sent.insert(id).inserted
    lock.unlock()
    if new { session.transferFile(file, metadata: ["name": id]) }
  }

  private func heard(_ message: [String: Any], reply: (([String: Any]) -> Void)? = nil) {
    var rest = message
    let call = rest.removeValue(forKey: "say") as? [[String]]
    if let reply {
      if let call {
        stayAwake()
        DispatchQueue.main.async {
          let said = Voice.shared.play(call)
          Voice.shared.keepAwake(true)
          NSLog("[Umpire] asked by the Watch to say %@: %@", call.map { $0.joined(separator: "+") }.joined(separator: ", "), said ? "said" : "not said")
          reply(["said": said])
        }
      } else {
        reply([:])
      }
    }
    if call != nil { rest["said"] = true }
    lock.lock()
    let listening = observing && module != nil
    // only the latest matters: each says all the Watch knows
    if !listening { waiting = [rest] }
    lock.unlock()
    if listening { module?.sendEvent("onHeard", rest) }
  }

  /// A little time to say it, with the app in the background.
  private func stayAwake() {
    DispatchQueue.main.async {
      guard self.task == .invalid else { return }
      self.task = UIApplication.shared.beginBackgroundTask(withName: "Umpire") { self.done() }
      DispatchQueue.main.asyncAfter(deadline: .now() + 12) { self.done() }
    }
  }

  private func done() {
    guard task != .invalid else { return }
    UIApplication.shared.endBackgroundTask(task)
    task = .invalid
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    NSLog("[Umpire] link: %d, paired %d, Watch app installed %d, in reach %d", activationState.rawValue, session.isPaired ? 1 : 0, session.isWatchAppInstalled ? 1 : 0, session.isReachable ? 1 : 0)
    guard activationState == .activated else { return }
    if !session.receivedApplicationContext.isEmpty { heard(session.receivedApplicationContext) }
    pushLast()
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}
  func sessionDidDeactivate(_ session: WCSession) { WCSession.default.activate() }

  func sessionWatchStateDidChange(_ session: WCSession) {
    NSLog("[Umpire] the Watch changed: paired %d, app installed %d", session.isPaired ? 1 : 0, session.isWatchAppInstalled ? 1 : 0)
    lock.lock()
    sent = []
    lock.unlock()
    pushLast()
  }

  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) { heard(applicationContext) }
  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { heard(message) }
  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    heard(message, reply: replyHandler)
  }
}
