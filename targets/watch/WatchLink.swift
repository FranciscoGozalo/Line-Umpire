// What the iPhone says, and what is tapped here. The iPhone sends its state whenever it changes (the application
// context, and a message while the Watch is in reach); the Watch shows it, and sends what is tapped here back as
// commands, each answered by the iPhone. The two formats are set out in one place, in the iPhone app's code:
// src/core/watch.js. The iPhone's side is modules/watch-link (adapted, like this file, from The Tennis Broker's
// Watch app, which ships).
//
// A tap on the wrist for each "Out", as its call arrives, while this app is open (or lowered with it still in front).

import Accessibility
import Combine
import Foundation
import SwiftUI
import WatchConnectivity
import WatchKit

/// Numbers, flags and lists as WatchConnectivity carries them (NSNumber), or as Swift writes them (the samples).
enum Plain {
    static func number(_ value: Any?) -> Double? {
        if let n = value as? NSNumber { return n.doubleValue }
        if let d = value as? Double { return d }
        if let i = value as? Int { return Double(i) }
        return nil
    }

    static func int(_ value: Any?) -> Int? {
        if let n = value as? NSNumber { return n.intValue }
        if let i = value as? Int { return i }
        if let d = value as? Double { return Int(d) }
        return nil
    }

    static func flag(_ value: Any?) -> Bool {
        if let b = value as? Bool { return b }
        if let n = value as? NSNumber { return n.boolValue }
        return false
    }

    static func numbers(_ value: Any?) -> [Double] {
        return (value as? [Any] ?? []).compactMap { number($0) }
    }
}

/// A call as the iPhone sends it: what was decided, and where the ball landed, in metres on the court (x across,
/// right as seen from the iPhone; y along, away from it; 0, 0 the middle of the net).
struct CallInfo: Equatable, Identifiable {
    var id: Int = 0              // its number in the session, from 1
    var verdict: String = "in"   // out, in, close (measured out by less than the camera can tell: not called)
    var margin: Double = 0       // metres from the line to the ball's mark, negative when out
    var line: String = ""        // baseline, sideline
    var x: Double = 0
    var y: Double = 0
    var doubt: Double = 0        // metres: how far off the measurement may be at that spot
    var path: [CGPoint] = []     // the ball's way into the bounce, metres, ending where it landed, when the iPhone sends it
    var serve: String = ""       // a serve's box: deuce, ad or either (not told); empty for a rally ball
    var box: [Double] = []       // with serve: the box it was judged against, [x0, x1, y0, y1], metres to its lines' outer edges

    init() {}

    init(_ dict: [String: Any], number: Int) {
        id = number
        verdict = dict["verdict"] as? String ?? "in"
        margin = Plain.number(dict["margin"]) ?? 0
        line = dict["line"] as? String ?? ""
        x = Plain.number(dict["x"]) ?? 0
        y = Plain.number(dict["y"]) ?? 0
        doubt = max(0, Plain.number(dict["doubt"]) ?? 0)
        path = (dict["path"] as? [Any] ?? []).compactMap { point -> CGPoint? in
            let pair = Plain.numbers(point)
            guard pair.count >= 2 else { return nil }
            return CGPoint(x: pair[0], y: pair[1])
        }
        serve = dict["serve"] as? String ?? ""
        box = Plain.numbers(dict["box"])
    }

    /// "Out" ("Fault" for a serve out of its box), "In", "Close".
    var name: String {
        switch verdict {
        case "out": return serve.isEmpty ? "Out" : "Fault"
        case "close": return "Close"
        default: return "In"
        }
    }

    /// "4.2 cm · baseline"
    var detail: String {
        return line.isEmpty ? CallInfo.distance(margin) : "\(CallInfo.distance(margin)) · \(line)"
    }

    /// As VoiceOver reads it, as the iPhone's Calling screen does: "Out by 4.2 cm, baseline".
    var spoken: String {
        let what = verdict == "close" ? "Too close to call, \(CallInfo.distance(margin)) out" : "\(name) by \(CallInfo.distance(margin))"
        return line.isEmpty ? what : "\(what), \(line)"
    }

    var colour: Color {
        switch verdict {
        case "out": return Color.luRed
        case "close": return Color.luYellow
        default: return Color.luGreen
        }
    }

    /// How far, in words, as the iPhone writes it (src/core/review.js distance): "4.2 cm", "31 cm", "1.2 m".
    static func distance(_ m: Double) -> String {
        let v = abs(m) * 100
        if v >= 100 { return String(format: "%.1f m", v / 100) }
        return v < 10 ? String(format: "%.1f cm", v) : "\(Int(v.rounded())) cm"
    }
}

/// The match being scored on the iPhone (src/core/match.js), as its scoreboard shows it.
struct MatchInfo: Equatable {
    var names: [String] = ["", ""]   // each side's name: side 0's, side 1's ("Morag", or "Ana & Ben" in doubles)
    var sets: [[Int]] = []           // each finished set's games
    var games: [Int] = [0, 0]        // the set in play
    var points: [String] = ["", ""]  // the game in play, as a scoreboard shows it ("30", "Ad" and "40", a tie-break's points)
    var server: Int = 0              // the side serving the next point
    var line: String = ""            // the whole score on one line: "6–4 · 3–2 · 30–15"
    var over: Bool = false
    var winner: Int = -1
    var canUndo: Bool = false
    var second: Bool = false         // the serve to come is the second: a fault has been called on this point
    var canLet: Bool = false         // a let can be given now (false from an iPhone without Let, which never sends it)

    init?(_ value: Any?) {
        guard let dict = value as? [String: Any] else { return nil }
        let given = dict["names"] as? [String] ?? []
        names = [given.count > 0 ? given[0] : "Player 1", given.count > 1 ? given[1] : "Player 2"]
        sets = (dict["sets"] as? [Any] ?? []).map { Plain.numbers($0).map { Int($0) } }.filter { $0.count >= 2 }
        let g = Plain.numbers(dict["games"]).map { Int($0) }
        games = g.count >= 2 ? [g[0], g[1]] : [0, 0]
        let p = dict["points"] as? [String] ?? []
        points = p.count >= 2 ? [p[0], p[1]] : ["", ""]
        server = Plain.int(dict["server"]) == 1 ? 1 : 0
        line = dict["line"] as? String ?? ""
        over = Plain.flag(dict["over"])
        winner = Plain.int(dict["winner"]) ?? -1
        canUndo = Plain.flag(dict["canUndo"])
        second = Plain.flag(dict["second"])
        canLet = Plain.flag(dict["canLet"])
    }
}

/// What the iPhone says it is doing (src/core/watch.js, THE STATE).
struct UmpireState: Equatable {
    var sentAt: Double = 0       // the iPhone's time it was sent (ms): an older one arriving late is ignored
    var ready: Bool = false      // a court is set on the iPhone: Start Calling can go
    var hint: String = ""        // what to do on the iPhone first, when something is needed there
    var calling: Bool = false
    var paused: Bool = false
    var muted: Bool = false
    var demo: Bool = false       // Try It Here's made-up rally
    var session: String = ""
    var total: Int = 0           // calls this session
    var outs: Int = 0
    var calls: [CallInfo] = []   // the latest, oldest first
    var play: [Double] = [4.115, 11.885]  // half the width and half the length of the court being played
    var court: [[Double]] = []   // the painted lines: [x0, x1, y0, y1] each, metres
    var route: String = ""       // where the iPhone's sound goes
    var match: MatchInfo? = nil

    init() {}

    init(_ dict: [String: Any]) {
        sentAt = Plain.number(dict["sentAt"]) ?? 0
        ready = Plain.flag(dict["ready"])
        hint = dict["hint"] as? String ?? ""
        calling = Plain.flag(dict["calling"])
        paused = Plain.flag(dict["paused"])
        muted = Plain.flag(dict["muted"])
        demo = Plain.flag(dict["demo"])
        session = dict["session"] as? String ?? ""
        let list = dict["calls"] as? [[String: Any]] ?? []
        total = max(Plain.int(dict["total"]) ?? 0, list.count)
        outs = Plain.int(dict["outs"]) ?? 0
        let first = total - list.count
        calls = list.enumerated().map { CallInfo($0.element, number: first + $0.offset + 1) }
        let p = Plain.numbers(dict["play"])
        if p.count >= 2 { play = [p[0], p[1]] }
        court = (dict["court"] as? [Any] ?? []).map { Plain.numbers($0) }.filter { $0.count >= 4 }
        route = dict["route"] as? String ?? ""
        match = MatchInfo(dict["match"])
    }

    /// "12 calls · 3 out"
    var counts: String {
        return total == 1 ? "1 call · \(outs) out" : "\(total) calls · \(outs) out"
    }
}

final class WatchLink: NSObject, ObservableObject {
    static let shared = WatchLink()

    private static let savedKey = "umpireState"
    static let outOfReach = "Can’t reach your iPhone. Keep it nearby and try again."
    static let noAnswer = "Your iPhone didn’t answer. Open Line Umpire on it, then try again."

    /// What the Watch shows: the iPhone's state, or what was just tapped here until the iPhone answers.
    @Published private(set) var state = UmpireState()
    /// A line shown for a moment at the foot ("Can’t reach your iPhone. …").
    @Published private(set) var notice: String? = nil
    /// A command on its way to the iPhone ("start", "point", …), so its button waits.
    @Published private(set) var busy: String? = nil
    /// What the screenshots on the simulator asked to be shown (Sample), or nil.
    let shown: String?

    private var phoneState = UmpireState()
    private var noticeWork: DispatchWorkItem? = nil
    // a state has come from the iPhone since this app opened: only then is a new "Out" tapped
    private var live = false

    private override init() {
        shown = Sample.asked()
        super.init()
        if let sample = shown {
            // the screenshots' made-up state, and nothing from the iPhone over it
            let s = UmpireState(Sample.state(sample))
            state = s
            phoneState = s
            return
        }
        if let saved = UserDefaults.standard.dictionary(forKey: WatchLink.savedKey) {
            let last = UmpireState(saved)
            state = last
            phoneState = last
        }
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
    }

    // MARK: What's tapped here

    func startCalling() {
        ask(["action": "start"], failed: "Calling didn’t start. Try again on your iPhone.") { ok in
            if ok { WKInterfaceDevice.current().play(.start) }
        }
    }

    func stopCalling() {
        ask(["action": "stop"], failed: "Calling didn’t stop. Stop it on your iPhone.") { ok in
            if ok { WKInterfaceDevice.current().play(.stop) }
        }
    }

    /// Mute or hear the calls: shown at once, and sent to the iPhone, whose state follows.
    func setMuted(_ on: Bool) {
        var next = state
        next.muted = on
        state = next
        WKInterfaceDevice.current().play(.click)
        ask(["action": "mute", "on": on], failed: "The calls weren’t muted. Try again.") { _ in }
    }

    /// A point to player 0 or 1: the iPhone keeps the score and announces it.
    func point(_ player: Int) {
        ask(["action": "point", "player": player], failed: "The point wasn’t added. Try again.") { ok in
            if ok { WKInterfaceDevice.current().play(.click) }
        }
    }

    func undoPoint() {
        ask(["action": "undo"], failed: "The point wasn’t taken back. Try again.") { ok in
            if ok { WKInterfaceDevice.current().play(.click) }
        }
    }

    /// A let: the last serve is played again, the same serve. The score doesn't change, so what the chair says
    /// ("Let. Second service.", the iPhone's answer) shows here for a moment.
    func giveLet() {
        ask(["action": "let"], failed: "The let wasn’t given. Try again.", answered: { reply in
            if let said = reply["said"] as? String, !said.isEmpty { self.say(said) }
        }) { ok in
            if ok { WKInterfaceDevice.current().play(.click) }
        }
    }

    /// The Watch app has come to the front: the iPhone sends its state again (its module answers this itself).
    func refresh() {
        guard shown == nil, phoneInReach else { return }
        WCSession.default.sendMessage(["action": "sync", "at": Date().timeIntervalSince1970 * 1000], replyHandler: nil, errorHandler: nil)
    }

    /// Sends a command and waits for the iPhone's answer; done(true) once it's done (answered first with the answer
    /// itself, where it says more than ok). Anything else is said here.
    private func ask(_ fields: [String: Any], failed: String, answered: (([String: Any]) -> Void)? = nil, done: @escaping (Bool) -> Void) {
        guard shown == nil else { done(false); return }
        guard phoneInReach else {
            WKInterfaceDevice.current().play(.failure)
            say(WatchLink.outOfReach)
            state = phoneState
            done(false)
            return
        }
        var message = fields
        message["id"] = UUID().uuidString
        message["at"] = Date().timeIntervalSince1970 * 1000
        busy = fields["action"] as? String
        WCSession.default.sendMessage(message, replyHandler: { reply in
            DispatchQueue.main.async {
                self.busy = nil
                if Plain.flag(reply["ok"]) {
                    answered?(reply)
                    done(true)
                    return
                }
                WKInterfaceDevice.current().play(.failure)
                if Plain.flag(reply["unanswered"]) {
                    self.say(WatchLink.noAnswer)
                } else {
                    self.say(reply["error"] as? String ?? failed)
                }
                self.state = self.phoneState
                done(false)
            }
        }, errorHandler: { _ in
            DispatchQueue.main.async {
                self.busy = nil
                WKInterfaceDevice.current().play(.failure)
                self.say(self.phoneInReach ? WatchLink.noAnswer : WatchLink.outOfReach)
                self.state = self.phoneState
                done(false)
            }
        })
    }

    /// A line at the foot, for long enough to read it; VoiceOver says it too.
    func say(_ text: String) {
        notice = text
        AccessibilityNotification.Announcement(text).post()
        noticeWork?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.notice = nil }
        noticeWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + min(6, max(3, Double(text.count) / 12)), execute: work)
    }

    private var phoneInReach: Bool {
        guard WCSession.isSupported() else { return false }
        let session = WCSession.default
        return session.activationState == .activated && session.isReachable
    }

    // MARK: The iPhone's state

    private func receive(_ dict: [String: Any]) {
        let next = UmpireState(dict)
        DispatchQueue.main.async {
            guard self.shown == nil, next.sentAt >= self.phoneState.sentAt else { return }
            let before = self.phoneState
            let wasLive = self.live
            self.live = true
            self.phoneState = next
            self.state = next
            UserDefaults.standard.set(dict, forKey: WatchLink.savedKey)
            if wasLive { self.tapForOuts(before: before, now: next) }
        }
    }

    /// A tap on the wrist for each new "Out" (up to three at once), as it arrives.
    private func tapForOuts(before: UmpireState, now: UmpireState) {
        guard !now.session.isEmpty, now.session == before.session, now.total > before.total else { return }
        // only while it's news: a state held up on its way says nothing
        guard Date().timeIntervalSince1970 * 1000 - now.sentAt < 10000 else { return }
        let fresh = now.calls.suffix(min(now.total - before.total, now.calls.count))
        let outs = fresh.filter { $0.verdict == "out" }.count
        let device = WKInterfaceDevice.current()
        for i in 0..<min(outs, 3) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45 * Double(i)) {
                device.play(.notification)
            }
        }
    }

    /// The system woke the app to take in what the iPhone sent: wait (briefly) until it's all in.
    func finishPendingTransfers() async {
        for _ in 0..<20 {
            if !WCSession.isSupported() || !WCSession.default.hasContentPending { break }
            try? await Task.sleep(nanoseconds: 250_000_000)
        }
    }
}

extension WatchLink: WCSessionDelegate {
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        guard activationState == .activated else { return }
        let context = session.receivedApplicationContext
        if !context.isEmpty { receive(context) }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        receive(applicationContext)
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        if let state = message["state"] as? [String: Any] { receive(state) }
    }
}

/// Made-up states for photographing the Watch app on the simulator, asked for as it is launched
/// (xcrun simctl launch … -lineUmpireWatchShow calls), as the iPhone app's screens are (-lineUmpireShow). Never
/// asked for on a real Watch.
enum Sample {
    static func asked() -> String? {
        let words = UserDefaults.standard.string(forKey: "lineUmpireWatchShow") ?? ""
        return ["calling", "calls", "replay", "score", "idle"].contains(words) ? words : nil
    }

    /// The court's painted lines, as src/core/geometry.js lays them out (STRIPS).
    static func court() -> [[Double]] {
        let l = 11.885, d = 5.485, s = 4.115, v = 6.4, w = 0.05
        var strips: [[Double]] = []
        for side in [-1.0, 1.0] {
            strips.append([-d, d, side > 0 ? l - w : -l, side > 0 ? l : -l + w])
            strips.append([-s, s, side > 0 ? v - w : -v, side > 0 ? v : -v + w])
            strips.append([-w / 2, w / 2, side > 0 ? l - 0.1 : -l, side > 0 ? l : -l + 0.1])
            strips.append([side > 0 ? d - w : -d, side > 0 ? d : -d + w, -l, l])
            strips.append([side > 0 ? s - w : -s, side > 0 ? s : -s + w, -l, l])
        }
        strips.append([-w / 2, w / 2, -v, v])
        return strips
    }

    static func state(_ which: String) -> [String: Any] {
        let calls: [[String: Any]] = [
            ["verdict": "in", "margin": 0.31, "line": "baseline", "x": 1.2, "y": 11.59, "doubt": 0.04],
            ["verdict": "out", "margin": -0.12, "line": "sideline", "x": -4.25, "y": 7.7, "doubt": 0.03],
            ["verdict": "close", "margin": -0.021, "line": "sideline", "x": 4.151, "y": -6.2, "doubt": 0.025],
            ["verdict": "out", "margin": -0.042, "line": "baseline", "x": -3.9, "y": 11.942, "doubt": 0.031,
             "path": [[-3.78, 11.35], [-3.82, 11.55], [-3.86, 11.75], [-3.9, 11.942], [-3.93, 12.1], [-3.96, 12.26]]],
            // a serve from the far end's deuce court, long of the near box's service line: a fault
            ["verdict": "out", "margin": -0.042, "line": "service line", "x": 2.1, "y": -6.457, "doubt": 0.016,
             "serve": "deuce", "box": [-0.025, 4.115, -6.4, 0.0]],
        ]
        var state: [String: Any] = [
            "v": 1, "sentAt": Date().timeIntervalSince1970 * 1000, "ready": true, "hint": "",
            "calling": which != "idle", "paused": false, "muted": false, "demo": false,
            "session": which == "idle" ? "" : "2026-11-30T14:05:00.000Z",
            "total": which == "idle" ? 0 : 12, "outs": which == "idle" ? 0 : 3,
            "calls": which == "idle" ? [] : calls,
            "play": [4.115, 11.885], "court": court(), "route": "JBL Flip 6",
        ]
        if which == "score" {
            state["match"] = [
                "names": ["Morag", "Sam"], "sets": [[6, 4]], "games": [3, 2], "points": ["30", "15"], "server": 0,
                "line": "6–4 · 3–2 · 30–15", "over": false, "winner": -1, "canUndo": true,
                "second": false, "canLet": true,
            ] as [String: Any]
        }
        return state
    }
}
