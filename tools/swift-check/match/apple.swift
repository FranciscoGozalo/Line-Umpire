// The little of Apple's that targets/watch/Umpire.swift needs, for playing it with no Watch (test/umpire.test.mjs): an iPhone always in
// reach, which keeps what it is asked to say and when; and a workout that measures nothing but a heart always at 120.
import Foundation

protocol ObservableObject: AnyObject {}
@propertyWrapper struct Published<Value> { var wrappedValue: Value }
enum AccessibilityNotification { struct Announcement { init(_ words: String) {}; func post() {} } }

final class WKInterfaceDevice {
    enum Haptic { case start, stop, click, retry, success, notification, directionUp, directionDown, failure }
    private static let one = WKInterfaceDevice()
    static func current() -> WKInterfaceDevice { one }
    func play(_ haptic: Haptic) {}
}

enum WCSessionActivationState: Int { case notActivated, inactive, activated }
protocol WCSessionDelegate: AnyObject {
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?)
    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any])
}
final class WCSession {
    static let `default` = WCSession()
    static func isSupported() -> Bool { true }
    weak var delegate: WCSessionDelegate?
    let activationState = WCSessionActivationState.activated, isReachable = true, isCompanionAppInstalled = true, hasContentPending = false
    /// What iPhone tells the Watch as it opens: that the calls are made there, and what is called.
    var receivedApplicationContext: [String: Any] = [:]
    /// What iPhone has been asked to say, and when; and the match as it was last told.
    var asked: [(say: [String], at: Date)] = []
    var match: [String: Any] = [:]
    /// And all of what it was last told.
    var told: [String: Any] = [:]
    func activate() { delegate?.session(self, activationDidCompleteWith: .activated, error: nil) }
    func updateApplicationContext(_ context: [String: Any]) throws { match = context["match"] as? [String: Any] ?? [:]; told = context }
    func transferUserInfo(_ info: [String: Any]) {}
    func sendMessage(_ message: [String: Any], replyHandler: (([String: Any]) -> Void)?, errorHandler: ((Error) -> Void)?) {
        if let say = message["say"] as? [[String]] { asked.append((say.flatMap { $0 }, Date())) }
    }
}

final class Workout {
    static let shared = Workout(), ends: Double = 3600
    let running = false, refused = false
    func start() {}
    func stop() {}
    func stop(_ done: @escaping (Measured?) -> Void) { done(nil) }
    func recover() {}
    func tapped() {}
}
final class Pulse {
    static let shared = Pulse()
    let heart = 0
    func set(heart: Int, kcal: Int) {}
    func drain() -> [Match.Reading] { [Match.Reading(at: Match.now(), beat: 120)] }
}
final class Arm {
    static let shared = Arm()
    enum Said { case raised, twisted }
    private(set) var on = false, twists = false
    var feel = Raise.Feel(), turn = Twist.Feel()
    func watch(raise: Bool, twist: Bool, then: @escaping (Said) -> Void) { (on, twists) = (raise, twist) }
    func tapped() {}
}
