// The match being played, what is tapped, and what is said. Every tap is done here at once and kept on the Watch; the
// iPhone is told, and is only ever asked to speak: if it doesn't answer in time, the Watch says the call itself.
//
// Between the two (set out in src/link.js, the iPhone's side): each sends the other what it knows as the application
// context (the latest, delivered whenever the other wakes) and, in reach, as a message. Both keep the newer copy of the
// match (Match.newer).
//   the Watch to the iPhone   { match, setup, settings, by: "watch", say: [[recordings], …], id }
//   the iPhone to the Watch   { match, setup, settings, people, cleared }
// A name recorded on the iPhone arrives as a file, its own id as its name.

import Accessibility
import Foundation
import SwiftUI
import WatchConnectivity
import WatchKit

struct Settings: Equatable {
    var calls = true          // the score is called out loud
    var iphone = true         // through the iPhone when it is near; else the Watch
    var ends = true           // "Change ends."
    var workout = true        // a match is a tennis workout
    var at: Double = 0        // when they were last changed: the later copy is kept

    init() {}
    init(_ dict: [String: Any]) {
        calls = (dict["calls"] as? NSNumber)?.boolValue ?? true
        iphone = (dict["from"] as? String ?? "iphone") != "watch"
        ends = (dict["ends"] as? NSNumber)?.boolValue ?? true
        workout = (dict["workout"] as? NSNumber)?.boolValue ?? true
        at = (dict["at"] as? NSNumber)?.doubleValue ?? 0
    }
    var plain: [String: Any] { ["calls": calls, "from": iphone ? "iphone" : "watch", "ends": ends, "workout": workout, "at": at] }
}

final class Umpire: NSObject, ObservableObject {
    static let shared = Umpire()

    @Published private(set) var match: Match? = nil
    @Published var setup = Setup() { didSet { if setup != oldValue { keep() } } }
    @Published private(set) var settings = Settings()
    /// Names used lately, on either, the latest first.
    @Published private(set) var people: [String] = []
    /// What has just been said, on the screen for a moment, and the side the point went to.
    @Published private(set) var caption: String? = nil
    @Published private(set) var lit: Int? = nil

    /// What a screenshot on the simulator asked to be shown, or nil.
    let shown: String?
    private static let key = "umpire"
    private var lastTap = Date.distantPast
    private var captionWork: DispatchWorkItem? = nil
    private var litWork: DispatchWorkItem? = nil

    private override init() {
        shown = Sample.asked()
        super.init()
        if let shown {
            Sample.set(shown, self)
            return
        }
        let saved = UserDefaults.standard.dictionary(forKey: Umpire.key) ?? [:]
        match = Match(saved["match"] as? [String: Any])
        setup = Setup(saved["setup"] as? [String: Any] ?? [:])
        settings = Settings(saved["settings"] as? [String: Any] ?? [:])
        people = saved["people"] as? [String] ?? []
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
        Sample.play(self)
    }

    func sample(_ match: Match?, setup: Setup, people: [String], caption: String?) {
        self.match = match
        self.setup = setup
        self.people = people
        self.caption = caption
    }

    private func keep() {
        guard shown == nil else { return }
        var out: [String: Any] = ["setup": setup.plain, "settings": settings.plain, "people": people]
        if let match { out["match"] = match.plain }
        UserDefaults.standard.set(out, forKey: Umpire.key)
    }

    // MARK: What is tapped

    var wantsWorkout: Bool { settings.workout && match != nil && match?.isOver == false }

    func start() {
        let next = Match(setup)
        match = next
        remember(setup.players.flatMap { $0 })
        WKInterfaceDevice.current().play(.start)
        said(Calls.opening(next.score, next.who(recorded(next))))
        if settings.workout { Workout.shared.start() }
    }

    func point(_ side: Int) {
        // a second tap within a moment is the same finger, or a sleeve: Undo is for the rest
        guard var next = match, !next.isOver, Date().timeIntervalSince(lastTap) > 0.6 else { return }
        lastTap = Date()
        let games = next.score.games, sets = next.score.sets.count
        let call = next.give(side, recorded(next), ends: settings.ends)
        match = next
        light(side)
        let big = next.score.games != games || next.score.sets.count != sets
        WKInterfaceDevice.current().play(next.isOver ? .success : big ? .directionUp : .click)
        said(call)
        if next.isOver { Workout.shared.stop() }
    }

    func undo() {
        guard var next = match, next.canTakeBack else { return }
        let wasOver = next.isOver
        let call = next.takeBack(recorded(next))
        match = next
        WKInterfaceDevice.current().play(.click)
        said(call)
        if wasOver && settings.workout { Workout.shared.start() }
    }

    func sayAgain() {
        guard let match else { return }
        said(Calls.say(match.score, match.who(recorded(match))), even: true)
    }

    func changeServer() {
        guard var next = match else { return }
        next.changeServer()
        match = next
        setup.server = next.setup.server
        WKInterfaceDevice.current().play(.click)
        keep()
        tell()
    }

    func endMatch() {
        guard var next = match else { return }
        next.end()
        match = next
        keep()
        tell()
        Workout.shared.stop()
    }

    /// Done with a match that is over: back to the start, set up as it was.
    func done() {
        guard let over = match else { return }
        cleared = over.id
        match = nil
        keep()
        tell()
        Workout.shared.stop()
    }
    private var cleared = ""

    func change(_ edit: (inout Settings) -> Void) {
        edit(&settings)
        settings.at = Match.now()
        keep()
        tell()
        if settings.workout && wantsWorkout { Workout.shared.start() }
        if !settings.workout { Workout.shared.stop() }
    }

    private func remember(_ names: [String]) {
        let used = names.filter { !$0.isEmpty }
        people = Array((used + people.filter { !used.contains($0) }).prefix(12))
        keep()
    }

    // MARK: What is said

    private func recorded(_ m: Match) -> [Bool] { m.setup.spoken.map { Voice.shared.hasName($0) } }

    /// A call: on the screen for a moment, and out loud, from the iPhone when it is near, else from here.
    private func said(_ call: [Line], even: Bool = false) {
        keep()
        show(call)
        guard settings.calls || even, let match else { tell(); return }
        let names = match.setup.spoken
        let parts = Calls.sayable(call) { Voice.shared.has($0) }.map { sentence in
            sentence.map { id -> String in
                guard id.hasPrefix("@") else { return id }
                let side = id.dropFirst().first == "1" ? 1 : 0
                return Voice.id(names[side], on: id.hasSuffix("+"))
            }
        }
        guard !parts.isEmpty else { tell(); return }
        guard settings.iphone, inReach else {
            let said = Voice.shared.play(parts)
            NSLog("[Umpire] said on Apple Watch: %@", said ? "yes" : "no")
            tell()
            return
        }
        Voice.shared.stop()
        // asked of the iPhone; said here if it hasn't answered in time, once
        var answered = false
        let here = { (iphoneSaid: Bool) in
            guard !answered else { return }
            answered = true
            NSLog("[Umpire] said on %@", iphoneSaid ? "iPhone" : "Apple Watch, for want of iPhone")
            if !iphoneSaid { Voice.shared.play(parts) }
        }
        tell(say: parts) { ok in DispatchQueue.main.async { here(ok) } }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) { here(false) }
    }

    private func show(_ call: [Line]) {
        // the first thing said, and a change of ends, which is what players need to see
        var words = call.first?.words ?? ""
        if words == "Correction.", call.count > 1 { words = call[1].words }
        if words.hasPrefix("Best of") || words == "One set." { words = call.dropFirst().first?.words ?? words }
        if call.count > 1, call.last?.words == "Change ends." { words += " Change ends." }
        guard !words.isEmpty else { return }
        if words.hasSuffix(".") { words.removeLast() }
        caption = words
        AccessibilityNotification.Announcement(Calls.words(call)).post()
        captionWork?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.caption = nil }
        captionWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.6, execute: work)
    }

    private func light(_ side: Int) {
        lit = side
        litWork?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.lit = nil }
        litWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35, execute: work)
    }

    // MARK: The iPhone

    private var inReach: Bool {
        guard shown == nil, WCSession.isSupported() else { return false }
        let session = WCSession.default
        return session.activationState == .activated && session.isReachable
    }

    /// The iPhone is told how things stand, and asked to say something (say, answered with whether it did).
    private func tell(say: [[String]]? = nil, _ answer: ((Bool) -> Void)? = nil) {
        guard shown == nil, WCSession.isSupported(), WCSession.default.activationState == .activated else { answer?(false); return }
        var out: [String: Any] = ["by": "watch", "setup": setup.plain, "settings": settings.plain, "people": people, "sentAt": Match.now()]
        if let match { out["match"] = match.plain }
        if !cleared.isEmpty { out["cleared"] = cleared }
        do { try WCSession.default.updateApplicationContext(out) } catch { NSLog("[Umpire] not left for iPhone: %@", String(describing: error)) }
        guard inReach else { answer?(false); return }
        if let say { out["say"] = say }
        out["id"] = UUID().uuidString
        WCSession.default.sendMessage(out, replyHandler: { reply in
            answer?((reply["said"] as? NSNumber)?.boolValue ?? false)
        }, errorHandler: { error in
            NSLog("[Umpire] iPhone was not reached: %@", String(describing: error))
            answer?(false)
        })
    }

    private func heard(_ dict: [String: Any]) {
        DispatchQueue.main.async {
            guard self.shown == nil else { return }
            let theirs = Match(dict["match"] as? [String: Any])
            let clearedThere = dict["cleared"] as? String ?? ""
            let was = self.match
            if let mine = self.match, mine.id == clearedThere { self.match = nil }
            if let theirs, theirs.id != self.cleared, Match.newer(self.match, theirs) != self.match { self.match = theirs }
            if let s = dict["settings"] as? [String: Any], Settings(s).at > self.settings.at { self.settings = Settings(s) }
            if self.match == nil, let s = dict["setup"] as? [String: Any] { self.setup = Setup(s) }
            for name in (dict["people"] as? [String] ?? []).reversed() where !self.people.contains(name) { self.people.insert(name, at: 0) }
            self.people = Array(self.people.prefix(12))
            self.keep()
            if self.match != was {
                if self.wantsWorkout { Workout.shared.start() } else { Workout.shared.stop() }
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

extension Umpire: WCSessionDelegate {
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        NSLog("[Umpire] link: %d, iPhone app installed %d, in reach %d", activationState.rawValue, session.isCompanionAppInstalled ? 1 : 0, session.isReachable ? 1 : 0)
        guard activationState == .activated else { return }
        if !session.receivedApplicationContext.isEmpty { heard(session.receivedApplicationContext) }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) { heard(applicationContext) }
    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { heard(message) }

    /// A name's recording: kept under its own id.
    func session(_ session: WCSession, didReceive file: WCSessionFile) {
        guard let id = file.metadata?["name"] as? String, id.range(of: "^name_[0-9a-f]{8}(_on)?$", options: .regularExpression) != nil else { return }
        let to = Voice.names.appendingPathComponent(id + ".m4a")
        try? FileManager.default.removeItem(at: to)
        try? FileManager.default.moveItem(at: file.fileURL, to: to)
    }
}

/// Made-up matches for photographing the app on the simulator (xcrun simctl launch … -umpireShow match).
enum Sample {
    static func asked() -> String? {
        let words = UserDefaults.standard.string(forKey: "umpireShow") ?? ""
        return ["start", "players", "match", "called", "advantage", "doubles", "tiebreak", "more", "over", "options"].contains(words) ? words : nil
    }

    /// A real match, played by itself on the simulator with the iPhone app beside it (-umpirePlay 00110): each point is
    /// given as a tap gives it, so the score, the calls and the link with iPhone are the app's own.
    static func play(_ umpire: Umpire) {
        guard let won = UserDefaults.standard.string(forKey: "umpirePlay"), !won.isEmpty else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
            umpire.setup.players = [["Morag", ""], ["Sam", ""]]
            umpire.change { $0.workout = false }
            umpire.start()
            for (n, side) in won.enumerated() {
                DispatchQueue.main.asyncAfter(deadline: .now() + 3 * Double(n + 1)) { umpire.point(side == "1" ? 1 : 0) }
            }
        }
    }

    static func set(_ what: String, _ umpire: Umpire) {
        var setup = Setup()
        setup.players = [["Morag", what == "doubles" ? "Ewan" : ""], [what == "doubles" ? "Priya" : "Sam", what == "doubles" ? "Callum" : ""]]
        setup.doubles = what == "doubles"
        var m = Match(setup)
        // games to love, then the points of the game in play
        func games(_ who: String) { for g in who { for _ in 0..<4 { _ = m.give(g == "1" ? 1 : 0, [true, true]) } } }
        func points(_ who: String) { for p in who { _ = m.give(p == "1" ? 1 : 0, [true, true]) } }
        var caption: String? = nil
        switch what {
        case "match", "more": games("0101010100" + "010"); points("001")
        case "called": games("0101010100" + "010"); points("0011"); caption = "Thirty–all"
        case "advantage": games("0101010100" + "010"); points("0001110"); caption = "Advantage Morag"
        case "doubles": games("0101"); points("0")
        case "tiebreak": games("0101010100" + "010101010101"); points("0010101")
        case "over": games("0101010100" + "0101010100")
        default: break
        }
        let none = ["start", "players", "options"].contains(what)
        umpire.sample(none ? nil : m, setup: setup, people: ["Morag", "Sam", "Ewan", "Priya", "Callum"], caption: caption)
    }
}
