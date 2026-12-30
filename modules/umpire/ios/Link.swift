// The iPhone's side of the Apple Watch app (targets/watch/Umpire.swift), through WatchConnectivity.
//
// The Watch keeps the score. What it says goes to the JavaScript ("onHeard"), or waits for it (take): how the match
// stands, of which only the latest matters, and each finished match by itself, which is kept here until the JavaScript has
// it. The Watch is told the names iPhone knows, whether it makes the calls, and a match set up here to be begun there
// (send). While a match is called here, the Watch asks for each call (say): it is played before anything else and without the
// JavaScript, whether iPhone is in the hand, locked, or has another app in front. If iOS stopped the app meanwhile, what the
// Watch asks for starts it again behind the lock, so whether it is to call is kept here too. The Watch itself never makes a sound.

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
  private static let finished = "umpireFinished"

  // MARK: Whether calls are made here

  private static let calls = "umpireCalls", quit = "umpireQuit"
  /// The match is called here (src/umpire.js calling). Read and set on the main thread.
  private(set) var calling = UserDefaults.standard.bool(forKey: Link.calls)

  /// awake: there is a match to call, so iPhone and its speaker are kept from sleeping between its calls.
  func call(_ on: Bool, awake: Bool) {
    let kept = UserDefaults.standard
    // swiped away, the app is silent until somebody opens it again, whatever starts it meanwhile
    if UIApplication.shared.applicationState != .background { kept.removeObject(forKey: Link.quit) }
    let on = on && !kept.bool(forKey: Link.quit)
    calling = on
    kept.set(on, forKey: Link.calls)
    Voice.shared.keepAwake(on && awake)
  }

  private func watchForQuitting() {
    NotificationCenter.default.addObserver(forName: UIApplication.willTerminateNotification, object: nil, queue: .main) { [weak self] _ in
      UserDefaults.standard.set(true, forKey: Link.quit)
      UserDefaults.standard.set(false, forKey: Link.calls)
      guard let self else { return }
      self.calling = false
      // the Watch is told, by iOS once the app has gone
      self.lock.lock()
      var state = self.last
      self.lock.unlock()
      state?["board"] = false
      if let state { self.push(state) }
    }
  }

  /// A call the Watch has asked for. Answers whether it is being said.
  func say(_ call: [[String]]) -> Bool {
    let app = UIApplication.shared.applicationState
    let was = Voice.shared.state
    let said = calling && Voice.shared.play(call)
    NSLog("[Umpire] asked by the Watch to say %@: %@ (iPhone %@, %@)", call.map { $0.joined(separator: "+") }.joined(separator: ", "), said ? "said" : "not said",
          app == .active ? "in front" : app == .inactive ? "half away" : "locked or away", was)
    return said
  }

  #if targetEnvironment(simulator)
  /// No simulator's Watch reaches its iPhone. Here one plays a match and tells of it as the Watch does (Umpire.swift tell), all of how
  /// things stand each time and the call with it: a point every so many seconds (-umpireAsk 5), the same match however often the app
  /// is opened, a game to one side and a game to the other. -umpireAskAfter 30: not a word of it before then.
  private func pretend() {
    let kept = UserDefaults.standard
    let every = kept.double(forKey: "umpireAsk")
    guard every > 0 else { return }
    let calls = [[["score_fifteen_love"]], [["score_thirty_love"]], [["score_forty_love"]], [["game"], ["first_1"], ["ends"]]]
    let now = { (Date().timeIntervalSince1970 * 1000).rounded() }
    let began = kept.object(forKey: "umpirePretended") as? Double ?? now()
    kept.set(began, forKey: "umpirePretended")
    let form = ISO8601DateFormatter()
    form.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let id = form.string(from: Date(timeIntervalSince1970: began / 1000))
    let opened = Date(), after = kept.double(forKey: "umpireAskAfter")
    Timer.scheduledTimer(withTimeInterval: every, repeats: true) { [weak self] _ in
      guard Date().timeIntervalSince(opened) >= after else { return }
      let n = kept.integer(forKey: "umpirePretendedPoints") + 1
      kept.set(n, forKey: "umpirePretendedPoints")
      let match: [String: Any] = [
        "v": 2, "id": id, "rev": n, "at": now(), "won": (0..<n).map { $0 / 4 % 2 == 0 ? "0" : "1" }.joined(), "when": (0..<n).map { $0 * 5 },
        "setup": ["kind": "singles", "players": [["Morag"], ["Sam"]], "server": 0, "format": ["sets": 3, "games": 6, "final": "set"]] as [String: Any],
      ]
      let told: [String: Any] = ["by": "watch", "people": ["Morag", "Sam"], "sentAt": now(), "id": UUID().uuidString, "match": match, "say": calls[(n - 1) % 4]]
      DispatchQueue.global().async { self?.heard(told, reply: { _ in }) }
    }
  }
  #endif

  func activate() {
    watchForQuitting()
    #if targetEnvironment(simulator)
    pretend()
    #endif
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
    // how a match stands says when its warm-up is over, or nothing of one; a finished one sent by itself says neither
    if rest["finished"] == nil {
      let until = ((rest["warm"] as? [String: Any])?["until"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }
      DispatchQueue.main.async { Voice.shared.next = until }
    }
    if let reply {
      if let call {
        DispatchQueue.main.async { reply(["said": self.say(call)]) }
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
