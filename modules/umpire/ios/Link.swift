// The iPhone's side of the Apple Watch app (targets/watch/Umpire.swift), through WatchConnectivity.
//
// The Watch keeps the score. What it says goes to the JavaScript ("onHeard"), or waits for it (take): how the match
// stands, of which only the latest matters, and each finished match by itself, which is kept here until the JavaScript has
// it. The Watch is told the names iPhone knows, whether its scoreboard is on, and a match set up here to be begun there
// (send). While the scoreboard is on, the Watch asks for each call to be made here (say): it is played before anything else
// and without the JavaScript. The Watch itself never makes a sound.

import ExpoModulesCore
import HealthKit
import UIKit
import WatchConnectivity

final class Link: NSObject, WCSessionDelegate {
  static let shared = Link()

  weak var module: UmpireModule?

  private let lock = NSLock()
  private var observing = false
  private var waiting: [[String: Any]] = []
  private var last: [String: Any]? = nil
  // the scoreboard is on: calls are made here. Read and set on the main thread.
  var board = false
  private static let finished = "umpireFinished"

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
    let kept = UserDefaults.standard.array(forKey: Link.finished) as? [[String: Any]] ?? []
    UserDefaults.standard.removeObject(forKey: Link.finished)
    let out = kept + waiting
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

  // MARK: Opening the Watch's app

  private let health = HKHealthStore()

  /// Has watchOS open Umpire on the Watch, for a match set up here: Apple's way for a workout begun from iPhone, and so
  /// with Health's permission, asked here once for both. Answers whether it was opened.
  func open(_ done: @escaping (Bool) -> Void) {
    let session = WCSession.isSupported() ? WCSession.default : nil
    guard let session, session.activationState == .activated, session.isPaired, session.isWatchAppInstalled, HKHealthStore.isHealthDataAvailable() else { return done(false) }
    let read: Set<HKObjectType> = [HKQuantityType(.activeEnergyBurned), HKQuantityType(.heartRate), HKQuantityType(.distanceWalkingRunning)]
    health.requestAuthorization(toShare: [HKObjectType.workoutType()], read: read) { [health] _, error in
      if let error { NSLog("[Umpire] Health: %@", String(describing: error)) }
      let what = HKWorkoutConfiguration()
      what.activityType = .tennis
      what.locationType = .unknown
      health.startWatchApp(with: what) { opened, error in
        NSLog("[Umpire] the Watch's app: %@", opened ? "opened" : String(describing: error))
        done(opened)
      }
    }
  }

  private func heard(_ message: [String: Any], reply: (([String: Any]) -> Void)? = nil) {
    var rest = message
    let call = rest.removeValue(forKey: "say") as? [[String]]
    if let reply {
      if let call {
        DispatchQueue.main.async {
          // only with the scoreboard in front: not from a pocket or a bag
          let said = self.board && UIApplication.shared.applicationState == .active && Voice.shared.play(call)
          NSLog("[Umpire] asked by the Watch to say %@: %@", call.map { $0.joined(separator: "+") }.joined(separator: ", "), said ? "said" : "not said")
          reply(["said": said])
        }
      } else {
        reply([:])
      }
    }
    lock.lock()
    let listening = observing && module != nil
    if !listening {
      if rest["finished"] != nil {
        let kept = UserDefaults.standard.array(forKey: Link.finished) as? [[String: Any]] ?? []
        UserDefaults.standard.set(Array((kept + [rest]).suffix(60)), forKey: Link.finished)
      } else {
        // only the latest matters: each says all the Watch knows
        waiting = [rest]
      }
    }
    lock.unlock()
    if listening { module?.sendEvent("onHeard", rest) }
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
    pushLast()
  }

  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) { heard(applicationContext) }
  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) { heard(userInfo) }
  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { heard(message) }
  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    heard(message, reply: replyHandler)
  }
}
