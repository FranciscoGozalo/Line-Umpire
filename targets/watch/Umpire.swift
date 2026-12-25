// The match being played, what is tapped, and what is said. The score is kept here and nowhere else: every tap is done
// at once and kept on the Watch. iPhone is told, for its scoreboard and for the matches it keeps, and changes nothing.
//
// Between the two (src/core/state.js is iPhone's side):
//   the Watch to iPhone   { by: "watch", match, cleared, people, rest } as the application context (the latest, delivered
//                         whenever iPhone's app wakes) and, in reach, as a message, with { say: [[recordings], …] } when
//                         iPhone is to make the call; and { finished: match } once a match is over, by itself and
//                         queued, so that it arrives however far away iPhone was
//   iPhone to the Watch   { people, dropped, board }: the names it knows and those taken off, and whether its scoreboard is on. While it is, the calls
//                         come from iPhone, which is louder and out on the bench; else from here.
// A name recorded on iPhone arrives as a file, its own id as its name.

import Accessibility
import Foundation
import SwiftUI
import WatchConnectivity
import WatchKit

struct Settings: Equatable {
    var calls = true          // the score is called out loud
    var ends = true           // "Change ends."
    var server = true         // "Priya to serve.", as each game begins
    var workout = true        // a match is a tennis workout
    var faults = true         // there is a button for a serve that misses
    var callFaults = false    // "Fault." and "Let, first service."
    var pinch = true          // a double pinch presses that button (Double Tap)

    init() {}
    init(_ dict: [String: Any]) {
        calls = (dict["calls"] as? NSNumber)?.boolValue ?? true
        ends = (dict["ends"] as? NSNumber)?.boolValue ?? true
        workout = (dict["workout"] as? NSNumber)?.boolValue ?? true
        faults = (dict["faults"] as? NSNumber)?.boolValue ?? true
        callFaults = (dict["callFaults"] as? NSNumber)?.boolValue ?? false
        server = (dict["server"] as? NSNumber)?.boolValue ?? true
        pinch = (dict["pinch"] as? NSNumber)?.boolValue ?? true
    }
    var plain: [String: Any] { ["calls": calls, "ends": ends, "server": server, "workout": workout, "faults": faults, "callFaults": callFaults, "pinch": pinch] }
}

/// A fault just tapped, which for a few seconds can still be called a let. A double fault's point is given at once and shown,
/// and what follows from it (the score called, the match won) waits until it can't be taken back.
struct Hold {
    static let seconds: TimeInterval = 4
    let from: Date
    let until: Date
    let double: Bool
    /// What a double fault is followed by: the score before it, what the umpire says of it, and the rest there is then.
    let before: Score
    let call: [Line]
}

/// A change of ends being timed, or the longer rest between sets (Score.rest).
struct Rest: Equatable {
    let from: Date
    let until: Date
    let set: Bool
}

final class Umpire: NSObject, ObservableObject {
    static let shared = Umpire()

    @Published private(set) var match: Match? = nil
    @Published var setup = Setup() {
        didSet {
            guard setup != oldValue else { return }
            // a toss is for the two who were there, and stands until someone else is set to serve
            if let toss, setup.players != oldValue.players || setup.doubles != oldValue.doubles || setup.server != toss.server { self.toss = nil }
            keep()
        }
    }
    @Published private(set) var settings = Settings()
    /// The toss for the next match, once there has been one: who won it, and what they chose.
    @Published private(set) var toss: Toss? = nil
    /// Names used lately, on either, the latest first.
    @Published private(set) var people: [String] = []
    /// What has just been said, on the screen for a moment, and the side the point went to, or the button between them.
    @Published private(set) var caption: String? = nil
    @Published private(set) var lit: Int? = nil
    static let middle = 2
    @Published private(set) var hold: Hold? = nil
    @Published private(set) var rest: Rest? = nil
    // the match as it was before somebody was said to serve, for Undo
    @Published private var before: Match? = nil

    /// What a screenshot on the simulator asked to be shown, or nil.
    let shown: String?
    private static let key = "umpire"
    private var lastTap = Date.distantPast
    private var captionWork: DispatchWorkItem? = nil
    private var litWork: DispatchWorkItem? = nil
    private var holdWork: DispatchWorkItem? = nil
    private var restWork: [DispatchWorkItem] = []
    private var takes = Takes()
    // iPhone's scoreboard is on, so the calls come from there
    private var board = false
    // the copy of a finished match iPhone was last sent
    private var sent = ""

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
        // opened with a match in play: its workout goes on, unless it has been left for longer than one lasts
        if let match, wantsWorkout, Match.now() - match.at < Workout.ends * 1000 { DispatchQueue.main.async { Workout.shared.recover() } }
    }

    func sample(_ match: Match?, setup: Setup, toss: Toss?, people: [String], caption: String?, lit: Int?, faults: Bool, hold: Hold? = nil, rest: Rest? = nil) {
        self.match = match
        self.setup = setup
        self.toss = toss
        self.people = people
        self.caption = caption
        self.lit = lit
        self.hold = hold
        self.rest = rest
        settings.faults = faults
    }

    private func keep() {
        guard shown == nil else { return }
        var out: [String: Any] = ["setup": setup.plain, "settings": settings.plain, "people": people]
        if let match { out["match"] = match.plain }
        UserDefaults.standard.set(out, forKey: Umpire.key)
    }

    // MARK: What is tapped

    var wantsWorkout: Bool { settings.workout && match != nil && match?.isOver == false }

    /// The coin has come down for a side, and they have chosen: the match is set up with whoever serves.
    func tossed(_ side: Int, serve: Bool) {
        let made = Toss(won: side, serve: serve)
        setup.server = made.server
        toss = made
        WKInterfaceDevice.current().play(.click)
        let next = Match(setup)
        say(Calls.tossed(side, serve: serve, next.who(recorded(next)), way: next.way), next)
    }

    func start() {
        let next = Match(setup, toss: toss)
        match = next
        toss = nil
        before = nil
        remember(setup.players.flatMap { $0 })
        WKInterfaceDevice.current().play(.start)
        // in doubles the opening waits for who serves
        said(next.asks == nil ? next.opening(recorded(next)) : [])
        if settings.workout { Workout.shared.start() }
    }

    /// The match is over, as far as the screen goes: not while its last point may still be a let.
    var isOver: Bool { match?.isOver == true && hold == nil }
    /// The side whose server is asked for before the next point, once what has just happened has been seen.
    var asks: Int? { hold == nil && lit == nil ? match?.asks : nil }

    // a second tap within a moment is the same finger, or a sleeve: Undo is for the rest
    private var again: Bool { Date().timeIntervalSince(lastTap) <= 0.6 }

    func point(_ side: Int) {
        guard let now = match, !again else { return }
        // a double fault followed by a question, or by the end of the match: that first, and the tap is let go
        if hold?.double == true, now.isOver || now.asks != nil { lastTap = Date(); return settle() }
        guard var next = match, !next.isOver else { return }
        lastTap = Date()
        drop()
        let was = next.score
        let call = next.give(side, recorded(next), ends: settings.ends, faults: settings.callFaults, server: settings.server)
        match = next
        light(side)
        landed(was, call)
    }

    /// The button between the two sides, tapped or pinched for: a serve that has missed; straight after that, a let; and
    /// while a change of ends is timed, that they are ready to play.
    func pressed() {
        guard match != nil, !again else { return }
        lastTap = Date()
        if let hold { return letServe(hold) }
        if rest != nil { return playOn() }
        if settings.faults { fault() }
    }

    /// A serve missed: the first makes it a second serve, the second gives the point away. Either can still be a let.
    private func fault() {
        guard var next = match, !next.isOver else { return }
        let was = next.score, double = next.second
        let call = next.fault(recorded(next), ends: settings.ends, server: settings.server)
        match = next
        before = nil
        hush()
        hold = Hold(from: Date(), until: Date().addingTimeInterval(Hold.seconds), double: double, before: was, call: call)
        light(Umpire.middle)
        WKInterfaceDevice.current().play(double ? .directionDown : .click)
        let work = DispatchWorkItem { [weak self] in self?.settle() }
        holdWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + Hold.seconds, execute: work)
        if settings.callFaults { said(Calls.faulted(), shown: []) } else { said([]) }
        AccessibilityNotification.Announcement(double ? "Double fault." : "Second serve.").post()
        played()
    }

    /// The fault stands. After a double fault, what follows from its point.
    private func settle() {
        guard let was = hold else { return }
        drop()
        guard was.double, match != nil else { return }
        // with the app asleep meanwhile, too late to be said
        landed(was.before, was.call, from: was.from, aloud: Date() < was.until.addingTimeInterval(5))
    }

    /// The fault was a let: the serve is played again.
    private func letServe(_ was: Hold) {
        guard var next = match else { return }
        drop()
        let call = next.letServe(faults: settings.callFaults)
        match = next
        lit = nil
        WKInterfaceDevice.current().play(.retry)
        said(call, shown: Calls.replayed(was.double))
        played()
    }

    private func drop() {
        holdWork?.cancel()
        holdWork = nil
        hold = nil
        before = nil
        stopRest()
    }

    /// A point has been given: felt, called, and what follows from it.
    private func landed(_ was: Score, _ call: [Line], from: Date = Date(), aloud: Bool = true) {
        guard let match else { return }
        let big = match.score.games != was.games || match.score.sets.count != was.sets.count
        WKInterfaceDevice.current().play(match.isOver ? .success : big ? .directionUp : .click)
        if match.setup.format.timed && match.rest > 0 { startRest(match.rest, from: from) }
        said(call, aloud: aloud)
        if match.isOver { finish() } else { played() }
    }

    // MARK: Who serves, and the change of ends

    /// Who serves now, a side and which of its two (nil in singles): the answer to Who Serves?, and Change Server.
    func serves(_ side: Int, _ player: Int? = nil) {
        settle()
        guard var next = match, !next.isOver else { return }
        let asked = next.asks != nil
        let was = next
        next.serves(side, player)
        match = next
        before = was
        setup.server = next.setup.server
        lastTap = Date()
        WKInterfaceDevice.current().play(.click)
        if asked { said(next.answered(recorded(next), server: settings.server)) } else { said([]) }
    }

    /// Undo puts who serves back first, if that was the last thing done.
    var canPutBack: Bool { before != nil }
    var canUndo: Bool { canPutBack || match?.canTakeBack == true }

    private func startRest(_ seconds: Int, from: Date) {
        stopRest()
        let until = from.addingTimeInterval(TimeInterval(seconds))
        guard until > Date() else { return }
        rest = Rest(from: from, until: until, set: seconds > 90)
        let time = DispatchWorkItem { [weak self] in self?.time() }
        let over = DispatchWorkItem { [weak self] in self?.playOn() }
        restWork = [time, over]
        let left = until.timeIntervalSinceNow
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0, left - TimeInterval(Score.time)), execute: time)
        DispatchQueue.main.asyncAfter(deadline: .now() + left, execute: over)
    }

    private func stopRest() {
        for work in restWork { work.cancel() }
        restWork = []
        rest = nil
    }

    /// "Time.", with 30 seconds to go.
    private func time() {
        // with the app asleep meanwhile, too late
        guard let match, let rest, rest.until.timeIntervalSinceNow > 10 else { return }
        WKInterfaceDevice.current().play(.notification)
        AccessibilityNotification.Announcement("Time.").post()
        if settings.calls { say(match.time(recorded(match), server: settings.server), match) }
    }

    private func playOn() {
        guard rest != nil else { return }
        stopRest()
        WKInterfaceDevice.current().play(.click)
        tell()
    }

    private func played() {
        if wantsWorkout { Workout.shared.tapped() }
    }

    /// The match is over. Its workout ends once the last call has been said, as with the wrist down only a workout lets it
    /// be heard; what it measured is kept with the match, and iPhone is sent it.
    private func finish() {
        guard let over = match, over.isOver else { return }
        hand(over)
        guard Workout.shared.running else { return }
        let end = DispatchWorkItem { [weak self] in
            // iPhone was asked to say it and didn't, so it is being said here after all
            if Voice.shared.left > 0 { self?.finish() } else { self?.close(over) }
        }
        ending = end
        DispatchQueue.main.asyncAfter(deadline: .now() + max(1, Voice.shared.left), execute: end)
    }
    private var ending: DispatchWorkItem? = nil

    private func close(_ over: Match) {
        ending?.cancel()
        ending = nil
        Workout.shared.stop { [weak self] body in self?.add(body, to: over) }
    }

    /// Nobody has tapped for an hour, or another app's workout took this one's place: it ends, and the match stays.
    func left() {
        guard let match else { Workout.shared.stop(); return }
        Workout.shared.stop { [weak self] body in self?.add(body, to: match) }
    }

    /// What a workout measured, for its match, which may have been put away meanwhile.
    private func add(_ body: Measured?, to one: Match) {
        guard let body else { return }
        let here = match?.id == one.id
        var with = here ? match! : one
        with.measured(body)
        if here {
            match = with
            keep()
            tell()
        }
        if with.isOver { hand(with) }
    }

    func undo() {
        if let was = before, let now = match {
            var back = was
            back.rev = now.rev + 1
            back.at = Match.now()
            match = back
            before = nil
            setup.server = back.setup.server
            WKInterfaceDevice.current().play(.click)
            return said([])
        }
        guard var next = match, next.canTakeBack else { return }
        // a double fault taken back before its score was called has nothing to put right out loud
        let quiet = hold?.double == true
        drop()
        lit = nil
        let taken = next.takeBack(recorded(next))
        let call = quiet ? [] : taken
        match = next
        ending?.cancel()
        ending = nil
        WKInterfaceDevice.current().play(.click)
        said(call)
        played()
    }

    func sayAgain() {
        guard let match else { return }
        said(match.said(recorded(match)), even: true)
    }

    func endMatch() {
        drop()
        guard var next = match else { return }
        next.end()
        match = next
        keep()
        tell()
        finish()
    }

    /// Done with a match that is over: back to the start, set up as it was.
    func done() {
        guard let over = match else { return }
        drop()
        if ending != nil { close(over) }
        hand(over)
        cleared = over.id
        match = nil
        keep()
        tell()
    }
    private var cleared = ""

    func change(_ edit: (inout Settings) -> Void) {
        edit(&settings)
        keep()
        if settings.workout && wantsWorkout { Workout.shared.start() }
        if !settings.workout { Workout.shared.stop() }
        // no button any more, so no fault left waiting on it
        if !settings.faults {
            settle()
            if var next = match, next.second, !next.isOver {
                _ = next.takeBack(recorded(next))
                match = next
                said([])
            }
        }
    }

    private func remember(_ names: [String]) {
        let used = names.filter { !$0.isEmpty }
        people = Array((used + people.filter { !used.contains($0) }).prefix(24))
        keep()
    }

    // MARK: What is said

    private func recorded(_ m: Match) -> [Bool] { m.setup.voices.map { Voice.shared.hasName($0) } }

    /// A call in the match: kept and told, on the screen for a moment (shown, where that isn't all of it), and out loud.
    private func said(_ call: [Line], shown: [Line]? = nil, even: Bool = false, aloud: Bool = true) {
        keep()
        show(shown ?? call)
        guard aloud, settings.calls || even, let match else { tell(); return }
        say(call, match)
    }

    /// Says it from iPhone while its scoreboard is on, else from here. Which take of each recording is chosen here, so a
    /// line is never said the same way twice running, whoever says it.
    private func say(_ call: [Line], _ match: Match) {
        guard settings.calls || self.match != nil else { return }
        let names = match.setup.voices
        let parts = Calls.sayable(call) { Voice.shared.has($0) }.map { sentence in
            sentence.map { id -> String in
                let plain = id.hasPrefix("@") ? Voice.id(names[id.dropFirst().first?.wholeNumberValue ?? 0], on: id.hasSuffix("+")) : id
                return takes.next(plain) { Voice.shared.has($0) }
            }
        }
        guard !parts.isEmpty else { tell(); return }
        guard board, inReach else {
            let said = Voice.shared.play(parts)
            NSLog("[Umpire] said on Apple Watch: %@ (%@)", parts.map { $0.joined(separator: "+") }.joined(separator: ", "), said ? "yes" : "no")
            tell()
            return
        }
        Voice.shared.stop()
        // asked of iPhone; said here if it hasn't answered in time, once
        var answered = false
        let here = { [weak self] (iphoneSaid: Bool) in
            guard !answered else { return }
            answered = true
            NSLog("[Umpire] said on %@", iphoneSaid ? "iPhone" : "Apple Watch, for want of iPhone")
            if !iphoneSaid {
                // its scoreboard isn't on after all: the next is said from here at once, until it says that it is
                self?.board = false
                Voice.shared.play(parts)
            }
        }
        tell(say: parts) { ok in DispatchQueue.main.async { here(ok) } }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) { here(false) }
    }

    private func show(_ call: [Line]) {
        // the first thing said, and a change of ends, which is what players need to see
        var words = call.first?.words ?? ""
        if words.hasPrefix("Correction."), call.count > 1 { words = call[1].words }
        if words.hasPrefix("Best of") || words == "One set." { words = call.dropFirst().first?.words ?? words }
        if call.dropFirst().contains(where: { $0.words.hasPrefix("Change ends") }) { words += " Change ends." }
        guard !words.isEmpty else { return }
        if words.hasSuffix(".") { words.removeLast() }
        captionWork?.cancel()
        caption = words
        AccessibilityNotification.Announcement(Calls.words(call)).post()
        let work = DispatchWorkItem { [weak self] in self?.caption = nil }
        captionWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.6, execute: work)
    }

    /// What was last called leaves the screen, for the button under it.
    private func hush() {
        captionWork?.cancel()
        caption = nil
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

    /// A finished match by itself, queued by watchOS until iPhone has it.
    private func hand(_ over: Match) {
        let copy = "\(over.id) \(over.rev)"
        guard shown == nil, copy != sent, !over.won.isEmpty, WCSession.isSupported(), WCSession.default.activationState == .activated else { return }
        sent = copy
        WCSession.default.transferUserInfo(["by": "watch", "finished": over.plain])
    }

    /// The iPhone is told how things stand, and asked to say something (say, answered with whether it did).
    private func tell(say: [[String]]? = nil, _ answer: ((Bool) -> Void)? = nil) {
        guard shown == nil, WCSession.isSupported(), WCSession.default.activationState == .activated else { answer?(false); return }
        var out: [String: Any] = ["by": "watch", "people": people, "sentAt": Match.now()]
        if let match { out["match"] = match.plain }
        if !cleared.isEmpty { out["cleared"] = cleared }
        if let rest { out["rest"] = ["until": (rest.until.timeIntervalSince1970 * 1000).rounded(), "set": rest.set] as [String: Any] }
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
            if let on = (dict["board"] as? NSNumber)?.boolValue { self.board = on }
            let dropped = dict["dropped"] as? [String] ?? []
            self.people.removeAll { dropped.contains($0) }
            for name in (dict["people"] as? [String] ?? []).reversed() where !self.people.contains(name) { self.people.insert(name, at: 0) }
            self.people = Array(self.people.prefix(24))
            self.keep()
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
        guard let id = file.metadata?["name"] as? String, id.range(of: "^name_[0-9a-f]{8}(_on)?(_t[23])?$", options: .regularExpression) != nil else { return }
        let to = Voice.names.appendingPathComponent(id + ".m4a")
        try? FileManager.default.removeItem(at: to)
        try? FileManager.default.moveItem(at: file.fileURL, to: to)
    }
}

/// Made-up matches for photographing the app on the simulator (xcrun simctl launch … -umpireShow match).
enum Sample {
    static func asked() -> String? {
        let words = UserDefaults.standard.string(forKey: "umpireShow") ?? ""
        return ["start", "toss", "tossed", "players", "format", "deuce", "options", "faults", "match", "long", "called", "fault", "let", "second", "double", "advantage", "sudden", "rest", "time", "tiebreak", "serves", "doubles", "names", "plain", "more", "server", "over"].contains(words) ? words : nil
    }

    /// A real match, played by itself on the simulator with the iPhone app beside it (-umpirePlay 0f011f0, f the button between them): each
    /// tap is done as a finger's is, so the score, the calls and the link with iPhone are the app's own.
    static func play(_ umpire: Umpire) {
        guard let won = UserDefaults.standard.string(forKey: "umpirePlay"), !won.isEmpty else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
            umpire.setup.players = [["Morag", ""], ["Sam", ""]]
            // -umpireWorkout YES: Health asks before the first point, which is as far as a simulator gets by itself
            let workout = UserDefaults.standard.bool(forKey: "umpireWorkout")
            umpire.change { $0.workout = workout }
            umpire.start()
            for (n, tap) in won.enumerated() {
                DispatchQueue.main.asyncAfter(deadline: .now() + 3 * Double(n + 1)) { if tap == "f" { umpire.pressed() } else { umpire.point(tap == "1" ? 1 : 0) } }
            }
        }
    }

    static func set(_ what: String, _ umpire: Umpire) {
        let four = ["serves", "doubles", "names", "tiebreak", "server", "rest"].contains(what)
        var setup = Setup()
        setup.players = what == "names" ? [["Alexandra", "Christopher"], ["Maximiliano", "Bo"]] : four ? [["Morag", "Ewan"], ["Priya", "Callum"]] : what == "long" ? [["Christopher", ""], ["Alexandra", ""]] : [["Morag", ""], ["Sam", ""]]
        setup.doubles = four
        setup.format.timed = true
        setup.format.deciding = ["sudden", "format", "deuce"].contains(what)
        var m = Match(setup)
        let all = [Bool](repeating: true, count: 6)
        // games to love, then the points of the game in play; in doubles Morag and Priya serve first
        func answer() { if let side = m.asks { m.serves(side, 0) } }
        func points(_ who: String) { for p in who { answer(); _ = m.give(p == "1" ? 1 : 0, all) } }
        func games(_ who: String) { for g in who { points(String(repeating: String(g), count: 4)) } }
        let first = "0101010100"
        var caption: String? = nil, lit: Int? = nil, hold: Hold? = nil, rest: Rest? = nil
        // a fault just tapped, with most of its four seconds to go; a rest with this much of it left
        func held(_ double: Bool) { hold = Hold(from: Date().addingTimeInterval(-1), until: Date().addingTimeInterval(600), double: double, before: m.score, call: []) }
        func resting(_ left: TimeInterval) { rest = Rest(from: Date().addingTimeInterval(left - 90), until: Date().addingTimeInterval(left), set: false) }
        switch what {
        case "match", "long", "more", "plain": games(first + "010"); points("001")
        case "server", "doubles": games(first + "010"); points("001")
        case "names": games(first + "010"); points("001")
        case "called": games(first + "010"); points("0011"); caption = "Thirty–all"
        case "fault": games(first + "010"); points("001"); _ = m.fault(all); held(false); lit = Umpire.middle
        case "let": games(first + "010"); points("001"); _ = m.fault(all); held(false)
        case "second": games(first + "010"); points("001"); _ = m.fault(all)
        case "double": games(first + "010"); points("001"); _ = m.fault(all); _ = m.fault(all); held(true)
        case "advantage": games(first + "010"); points("0001110")
        case "sudden": games(first + "010"); points("000111")
        case "rest": games(first + "010"); resting(85)
        case "time": games(first + "010"); resting(28)
        case "tiebreak": games(first + "010101010101"); points("0010101")
        case "over": games(first + "0101010100")
        default: break
        }
        let none = ["start", "players", "format", "deuce", "options", "faults", "toss", "tossed"].contains(what)
        if what == "over" { m.measured(Measured(kcal: 486, heart: 139, peak: 172, metres: 3420)) }
        umpire.sample(none ? nil : m, setup: setup, toss: nil, people: ["Morag", "Sam", "Ewan", "Priya", "Callum"], caption: caption, lit: lit, faults: what != "plain", hold: hold, rest: rest)
    }
}
