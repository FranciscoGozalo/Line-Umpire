// The match being played, and what is tapped. The score is kept here and nowhere else: every tap is done at once and kept
// on the Watch, which never makes a sound: it is felt, and the calls are heard from iPhone, locked or not (iPhone's Link.swift).
//
// Between the two (src/core/state.js is iPhone's side):
//   the Watch to iPhone   { by: "watch", match, cleared, people, rest, warm, opened, ruled, refused } as the application context (the latest,
//                         delivered whenever iPhone's app wakes) and, in reach, as a message, with { say: [[recordings], …] }
//                         when iPhone is to make a call; and { finished: match } once a match is over, by itself and
//                         queued, so that it arrives however far away iPhone was
//   iPhone to the Watch   { people, you, dropped, renames, board, says, start, opens, rules, ended }: the names it knows, which of them wears the Watch, those taken off and those changed;
//                         whether it is calling (board); what it wants called (Says); a match set up there, to be begun here (Start),
//                         what was said there of who serves first (Opens), its rules changed or one that is over taken up again (NewRules),
//                         and one ended there (Ended)

import Accessibility
import Foundation
import SwiftUI
import WatchConnectivity
import WatchKit

struct Settings: Equatable {
    var workout = true        // a match is a tennis workout
    var faults = true         // there is a button for a serve that misses
    var pinch = true          // a double pinch presses that button, or Let while a raised arm does (Double Tap; pinchLets)
    var arm = false           // an arm raised and held does too (Raise.swift)
    var shots = true          // a half held down says how the point was won
    var twist = false         // and a wrist twisted twice, that it was an ace (Twist.swift)

    init() {}
    init(_ dict: [String: Any]) {
        workout = (dict["workout"] as? NSNumber)?.boolValue ?? true
        faults = (dict["faults"] as? NSNumber)?.boolValue ?? true
        pinch = (dict["pinch"] as? NSNumber)?.boolValue ?? true
        arm = (dict["arm"] as? NSNumber)?.boolValue ?? false
        shots = (dict["shots"] as? NSNumber)?.boolValue ?? true
        twist = (dict["twist"] as? NSNumber)?.boolValue ?? false
    }
    var plain: [String: Any] { ["workout": workout, "faults": faults, "pinch": pinch, "arm": arm, "shots": shots, "twist": twist] }
}

/// A change of ends being timed, or the longer rest between sets (Score.rest).
struct Rest: Equatable {
    let from: Date
    let until: Date
    let set: Bool
}

/// The warm-up before a match, and after it "Time" until somebody ends it.
struct Warm: Equatable {
    let until: Date
    /// iPhone has been asked to say that it is over.
    var called = false
    /// How many minutes longer it has been made since it began, on either; below none, shorter.
    var added = 0

    /// − and + as it runs, a minute at a time, as The Tennis Broker's clocks have them: one to go at least, and 99 at most (warmBy, src/core/score.js).
    /// left: in seconds, as it is shown.
    static func can(_ by: Int, left: Int) -> Bool { by < 0 ? left / 60 > 1 : left > 0 && left / 60 < 99 }
}

/// What is asked before it is done, over the match's pages: whether the match is to end, or its warm-up with time left.
enum Question { case match, warmUp }

/// A half being held down, and what letting go of it will say of the point.
struct Held: Equatable {
    let side: Int
    let shot: Shot
}

/// How long a half is held before it says anything, and how much longer for the next thing it can say: the Watch's own, unless iPhone
/// says otherwise (hold and next, src/core/arm.js), so that they can be set from a real finger without a new build.
struct Holds: Equatable {
    var after: TimeInterval = 0.5
    var next: TimeInterval = 0.8

    init() {}
    init(_ told: [String: Any]?) {
        if let said = (told?["hold"] as? NSNumber)?.doubleValue, said.isFinite { after = min(1.5, max(0.3, said)) }
        if let said = (told?["next"] as? NSNumber)?.doubleValue, said.isFinite { next = min(2, max(0.4, said)) }
    }
}

final class Umpire: NSObject, ObservableObject {
    static let shared = Umpire()

    @Published private(set) var match: Match? = nil {
        didSet {
            watchArm()
            // ended on iPhone while it was being asked here: there is nothing left to end
            if question == .match, match?.isOver != false || match?.id != oldValue?.id { question = nil }
        }
    }
    @Published var setup = Setup() {
        didSet {
            if setup != oldValue { keep() }
        }
    }
    @Published private(set) var settings = Settings() { didSet { watchArm() } }
    // how many tosses there have been, for the wording to turn, and when the winner of this one was named out loud
    private var tosses = Int.random(in: 0..<Calls.tossWays)
    private var tossCalled: Date? = nil
    // the toss being made, as iPhone hears of it
    private var tossing: [String: Any]? = nil
    /// Names used lately, on either, the latest first.
    @Published private(set) var people: [String] = []
    private var you = "" // who wears it, as iPhone has worked it out from the matches played (src/core/players.js youOf)
    /// What has just been said, on the screen for a moment, and the side the point went to, or a button between them.
    @Published private(set) var caption: String? = nil
    @Published private(set) var lit: Int? = nil
    static let missed = 2, again = 3
    @Published private(set) var rest: Rest? = nil
    @Published private(set) var warm: Warm? = nil { didSet { watchArm() } }
    @Published private(set) var held: Held? = nil
    /// The court is booked until then, for the match about to begin; once it has, the match says so itself (Match.until).
    @Published private(set) var booked: Date? = nil
    // the match as it was before somebody was said to serve, play was begun or the score was put right, for Undo
    @Published private var before: Match? = nil

    /// What a screenshot on the simulator asked to be shown, or nil.
    let shown: String?
    /// The page on screen in a match: the court, or what is below it (RootView). A half slid upwards turns to it too (CourtView).
    @Published var page = 0
    /// How many pages are over it (sheetLook): the toss, Set Score and the rest.
    @Published var covers = 0
    /// The question open over it, if one is. Kept here, as what it asks of can be ended on iPhone meanwhile.
    @Published var question: Question? = nil
    private static let key = "umpire"
    private var lastTap = Date.distantPast
    private var captionWork: DispatchWorkItem? = nil
    private var litWork: DispatchWorkItem? = nil
    private var restWork: [DispatchSourceTimer] = []
    private var warmWork: DispatchSourceTimer? = nil
    /// When it was last made longer or shorter here (ms): what iPhone said of it before then is out of date.
    private var nudged: Double = 0
    private var courtWork: [DispatchSourceTimer] = []
    private var heldWork: [DispatchWorkItem] = []
    // what was being held for as the finger left, for the point that lifting it gives a moment later
    private var letGo: (held: Held, at: Date)? = nil
    private var holds = Holds()
    // how an arm has to move and how long a half is held, where iPhone has said other than the Watch's own (Raise.Feel, Holds)
    private var feel: [String: Any] = [:]
    /// Raised Arm as their own arm does it, once it has been calibrated: kept here, and over whatever iPhone says of it.
    @Published private(set) var taught: Taught? = nil { didSet { Arm.shared.own = taught } }
    // when Raised Arm was last turned on or off, here or on iPhone (ms): the later stands on both (src/core/arm.js)
    private var armAt: Double = 0
    private var twistAt: Double = 0
    /// iPhone makes the calls.
    @Published private(set) var board = false
    private var says = Says()
    // a call made with iPhone just out of reach, for the moment it would still be about the last point
    private var unsaid: (parts: [[String]], until: Date)? = nil
    // the last match iPhone asked for, begun or not, and the one that couldn't begin for another in play
    private var started = ""
    // when the last change of a name it has heard of was made (Start.swift Renamed)
    private var renamed: Double = 0
    // when the last of what iPhone has said of how a match opens was said (Start.swift Opens)
    private var opened: Double = 0
    // when the last change of a match's rules iPhone has asked for was made (Start.swift NewRules)
    private var ruled: Double = 0
    private var refused = ""
    // the copy of a finished match iPhone was last sent
    private var sent = ""

    private override init() {
        shown = Sample.asked()
        super.init()
        if let shown {
            Sample.set(shown, self)
            return
        }
        if Sample.touching { UserDefaults.standard.removeObject(forKey: Umpire.key) }
        let saved = UserDefaults.standard.dictionary(forKey: Umpire.key) ?? [:]
        match = Match(saved["match"] as? [String: Any])
        setup = Setup(saved["next"] as? [String: Any] ?? saved["setup"] as? [String: Any] ?? [:])
        // until 1.4.0 ("setup") whoever played last stayed
        if saved["next"] == nil, match == nil { setup = setup.afresh() }
        settings = Settings(saved["settings"] as? [String: Any] ?? [:])
        people = saved["people"] as? [String] ?? []
        you = saved["you"] as? String ?? ""
        says = Says(saved["says"] as? [String: Any] ?? [:])
        started = saved["started"] as? String ?? ""
        renamed = saved["renamed"] as? Double ?? 0
        opened = saved["opened"] as? Double ?? 0
        ruled = saved["ruled"] as? Double ?? 0
        cleared = saved["cleared"] as? String ?? ""
        armAt = saved["armAt"] as? Double ?? 0
        twistAt = saved["twistAt"] as? Double ?? 0
        feels(saved["feel"] as? [String: Any] ?? [:])
        if let own = Taught(saved["taught"] as? [String: Any]) { taught = own; Arm.shared.own = own }
        if let until = saved["booked"] as? Double, until > Date().timeIntervalSince1970 { booked = Date(timeIntervalSince1970: until) }
        if let until = saved["warm"] as? Double, let match, match.waits == .server {
            warmUp(until: Date(timeIntervalSince1970: until), called: saved["warmCalled"] as? Bool ?? false, added: saved["warmAdded"] as? Int ?? 0)
        }
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
        Sample.play(self)
        Sample.touch(self)
        watchArm()
        watchCourt()
        // opened with a match in play: its workout goes on, unless it has been left for longer than one lasts
        if let match, wantsWorkout, Match.now() - match.at < Workout.ends * 1000 { DispatchQueue.main.async { Workout.shared.recover() } }
    }

    func sample(_ match: Match?, setup: Setup, people: [String], caption: String?, lit: Int?, faults: Bool, arm: Bool = false, twist: Bool = false, rest: Rest? = nil, held: Held? = nil, warm: Warm? = nil, booked: Date? = nil) {
        self.booked = booked
        self.match = match
        self.warm = warm
        self.setup = setup
        self.people = people
        self.caption = caption
        self.lit = lit
        self.rest = rest
        self.held = held
        settings.faults = faults
        settings.arm = arm
        settings.twist = twist
        // as one calibrated on a right-hander's left wrist comes out
        if ["calibratedagain", "armown"].contains(shown) { taught = Taught(["feel": ["held": 0.85], "serve": 0.65, "left": Arm.onLeft]) }
    }

    private func keep() {
        guard shown == nil else { return }
        var out: [String: Any] = ["next": setup.plain, "settings": settings.plain, "people": people, "you": you, "says": says.plain, "started": started, "cleared": cleared, "renamed": renamed, "opened": opened, "ruled": ruled, "armAt": armAt, "twistAt": twistAt, "feel": feel]
        if let match { out["match"] = match.plain }
        if let warm { out["warm"] = warm.until.timeIntervalSince1970; out["warmAdded"] = warm.added }
        if warmCalled { out["warmCalled"] = true }
        if let booked { out["booked"] = booked.timeIntervalSince1970 }
        if let taught { out["taught"] = taught.plain }
        UserDefaults.standard.set(out, forKey: Umpire.key)
    }

    // MARK: What is tapped

    var wantsWorkout: Bool { settings.workout && match != nil && match?.isOver == false }

    /// The page of the toss is open, and then the coin is in the air with the side it will settle on: iPhone hears of both, to have
    /// ready whatever may be said of whoever wins it (src/core/ahead.js tossLines).
    func tossOpen(_ open: Bool) {
        tossing = open ? ["setup": playing.plain, "way": tosses + 1] : nil
        tell()
    }

    func flicked(to side: Int) {
        tosses += 1
        tossing = ["setup": playing.plain, "way": tosses, "won": side]
        tell()
    }

    /// The coin has settled on a side: iPhone names whoever won, where it is calling, a new way each toss.
    func won(toss side: Int) {
        tossCalled = board && inReach ? Date() : nil
        if tossCalled != nil { say(Calls.tossWon(side, Who(names: playing.names), way: tosses, doubles: playing.doubles)) }
    }

    /// They have chosen, and play begins once they are in their places. However soon that is, whoever won is named to the end first.
    func tossed(_ side: Int, serve: Bool) {
        guard var next = match, next.waits == .server else { return }
        let made = Toss(won: side, serve: serve)
        next.toss(made)
        match = next
        lastTap = Date()
        WKInterfaceDevice.current().play(.click)
        keep()
        tell()
        let who = next.who, setup = next.setup
        let chose = Calls.tossed(side, serve: serve, who, way: tosses)
        if let named = tossCalled {
            let left = 2.4 - Date().timeIntervalSince(named)
            Task { @MainActor in
                if left > 0 { try? await Task.sleep(nanoseconds: UInt64(left * 1_000_000_000)) }
                // play begun has a call of its own
                if match?.toss == made, match?.waits == .play { say(chose) }
            }
        } else {
            say(Calls.tossWon(side, who, way: tosses, doubles: setup.doubles) + chose)
        }
        tossCalled = nil
    }

    /// The match being opened, or the next one.
    private var playing: Setup { match?.setup ?? setup }

    /// Whoever serves first, said by hand: a side, and in doubles which of its two once that is asked. Play begins with it.
    func first(_ side: Int, _ player: Int? = nil) {
        guard var next = match, next.waits != nil, warm == nil, !again else { return }
        next.servesFirst(side, player)
        open(next)
    }

    /// In their places after a toss: play begins.
    func play() {
        guard var next = match, next.waits == .play, !again else { return }
        next.plays()
        open(next)
    }

    /// The match a step further on, with its first call once it is play.
    private func open(_ next: Match) {
        guard let was = match, next != was else { return }
        match = next
        before = was
        lastTap = Date()
        WKInterfaceDevice.current().play(next.waits == nil ? .start : .click)
        said(next.waits == nil ? next.opening() : [])
        played()
    }

    /// The same said on iPhone, which names whoever won a toss made there by itself.
    private func asked(_ word: Opens) {
        guard let match, word.id == match.id, word.at > opened else { return }
        opened = word.at
        if word.warm { stopWarm() } else if let until = word.until, word.at > nudged { warmTo(until) }
        let next = word.done(match)
        if next != match { return open(next) }
        keep()
        tell()
    }

    func start() { begin(Match(setup, waits: .server)) }

    /// A match set up on iPhone. It never takes the place of one being played here, only of one left hours ago, and one that
    /// comes too late to be begun by itself is left set up, with Start to tap.
    private func asked(_ start: Start) {
        let playing = match.map { !isOver && Match.now() - $0.at < Start.left } ?? false
        let what = start.what(now: Match.now(), last: started, playing: playing)
        guard what != .leave else { return }
        started = start.id
        NSLog("[Umpire] iPhone asks for a match: %@", String(describing: what))
        guard what != .refuse else {
            refused = start.id
            keep()
            return tell()
        }
        if match != nil {
            if !isOver { endMatch(at: match?.at) }
            done()
        }
        setup = start.setup
        booked = start.until.map { Date(timeIntervalSince1970: $0 / 1000) }
        guard what == .begin else { return keep() }
        var next = Match(start.setup, waits: .server)
        next.id = start.id
        begin(next)
    }

    private func begin(_ match: Match) {
        var next = match
        // still booked for the next, if this one is over by then
        if let booked, booked > Date() { next.court(until: (booked.timeIntervalSince1970 * 1000).rounded(), at: next.at) } else { booked = nil }
        self.match = next
        watchCourt()
        before = nil
        _ = Pulse.shared.drain()
        remember(setup.players.flatMap { $0 })
        WKInterfaceDevice.current().play(.start)
        let warms = next.setup.format.warm
        if warms { warmUp(until: Date().addingTimeInterval(TimeInterval(next.setup.format.warmFor * 60))) }
        // its first call waits for who serves first, but for its warm-up's, whose page says what it is: made as the app opens, it may be a
        // while before iPhone is in reach
        said(warms ? next.warming : [], shown: [], within: 10)
        if settings.workout { Workout.shared.start() }
    }

    // MARK: Court Time

    /// When the court is booked to, or nil: for the match in play, or the next.
    var courtUntil: Date? { match.map { $0.until.map { Date(timeIntervalSince1970: $0 / 1000) } } ?? booked }
    func court(until: Date?, felt: Bool = true) {
        booked = until
        if var next = match, !next.isOver {
            next.court(until: until.map { ($0.timeIntervalSince1970 * 1000).rounded() })
            match = next
            watchCourt()
            tell()
        }
        if felt { WKInterfaceDevice.current().play(.click) }
        keep()
    }

    /// Ten minutes to go, five, and none: felt, on the screen, and called.
    private func watchCourt() {
        for work in courtWork { work.cancel() }
        courtWork = []
        guard shown == nil, let match, !match.isOver, let until = courtUntil else { return }
        for minutes in Match.courtLeft {
            let at = until.addingTimeInterval(-60 * TimeInterval(minutes))
            guard at > Date() else { continue }
            courtWork.append(timer(at) { [weak self] in self?.courtLeft(minutes, at) })
        }
    }
    private func courtLeft(_ minutes: Int, _ at: Date) {
        // with the app asleep meanwhile, too late to be said
        guard let match, !match.isOver, courtUntil != nil, at.timeIntervalSinceNow > -30 else { return }
        // a point just given is called first
        let since = Date().timeIntervalSince(lastTap)
        guard since > 5 else { return courtWork.append(timer(Date().addingTimeInterval(5.1 - since)) { [weak self] in self?.courtLeft(minutes, at) }) }
        let words = minutes == 0 ? "Court time is up" : "\(minutes) minutes left"
        WKInterfaceDevice.current().play(.notification)
        flash(words)
        AccessibilityNotification.Announcement(words).post()
        say(Calls.courtLeft(minutes, way: match.way))
    }

    // MARK: The warm-up

    /// As long as they have set it to be, called as it starts, and felt and called as it is over. The match is there already, for iPhone to
    /// show, and who serves first is next, as soon as somebody ends it: at any time.
    private func warmUp(until: Date, called: Bool = false, added: Int = 0) {
        warm = Warm(until: until, called: called, added: added)
        warmWork?.cancel()
        // with the app asleep meanwhile, or iPhone's word of it out of reach, too late to be said
        let late = { until.timeIntervalSinceNow <= -30 }
        guard !called, !late() else { return }
        warmWork = timer(until) { [weak self] in
            guard let self, self.warm != nil, let match = self.match, !late() else { return }
            WKInterfaceDevice.current().play(.notification)
            AccessibilityNotification.Announcement("Time.").post()
            self.warm?.called = true
            self.say(match.warmed, within: 20)
            self.keep()
        }
    }

    /// A minute more or less of it, tapped here as it runs (Francisco, 30 December 2026: "Allow the warm-up to be increased and reduced after the warm up
    /// is already running like the tennis broker does"). This match's alone: the next is as long as Format says.
    func nudge(_ by: Int) {
        guard let warm, Warm.can(by, left: Int(warming.rounded(.up))) else { return }
        nudged = Match.now()
        warmTo(warm.until.addingTimeInterval(Double(by) * 60))
        WKInterfaceDevice.current().play(.click)
        keep()
        tell()
    }
    /// Over then instead, here or as iPhone says, and called then, whether or not it had been.
    private func warmTo(_ until: Date) {
        guard let warm else { return }
        if warm.called { unsaid = nil }
        warmUp(until: until, added: warm.added + Int((until.timeIntervalSince(warm.until) / 60).rounded()))
        played()
    }

    /// How much of it is left, in seconds; none without one.
    var warming: TimeInterval { max(0, warm?.until.timeIntervalSinceNow ?? 0) }
    /// It has been called as over: not so if that call is still waiting for iPhone to be in reach.
    private var warmCalled: Bool { warm?.called == true && unsaid == nil }

    private func stopWarm() {
        warmWork?.cancel()
        warmWork = nil
        if question == .warmUp { question = nil }
        guard warm != nil else { return }
        warm = nil
        // nor is it said any more that it has started
        unsaid = nil
    }

    /// The warm-up is over, its time up or not: called now, unless it was as its time came. Ended on iPhone, it is called there (asked, above).
    func warmed() {
        guard warm != nil, let match else { return }
        let called = warmCalled
        stopWarm()
        lastTap = Date()
        WKInterfaceDevice.current().play(.click)
        said(called ? [] : match.warmed, shown: [])
        played()
    }

    var isOver: Bool { match?.isOver == true }
    /// The side whose server is asked for before the next point, once what has just happened has been seen.
    var asks: Int? { lit == nil && warm == nil ? match?.asks : nil }
    /// In doubles, whether they have to say which court they receive in, as their pair's first receiving game of a set begins.
    var asksCourt: Bool { lit == nil && warm == nil && match?.asksCourt == true }

    // a second tap within a moment is the same finger, or a sleeve: Undo is for the rest
    private var again: Bool { Date().timeIntervalSince(lastTap) <= 0.6 }

    /// A finger down on a half, or up again. Held, it says how the point was won, and letting go gives it as that: whoever
    /// serves may have hit an ace, and held for longer a winner; the other side a winner. Slid off it, nothing is given.
    func press(_ side: Int, _ down: Bool) {
        for work in heldWork { work.cancel() }
        heldWork = []
        letGo = down ? nil : held.map { ($0, Date()) }
        held = nil
        guard down, settings.shots, let match, !match.isOver else { return }
        let shots: [Shot] = match.score.serverNow == side ? [.ace, .winner] : [.winner]
        for (n, shot) in shots.enumerated() {
            let work = DispatchWorkItem { [weak self] in
                self?.held = Held(side: side, shot: shot)
                WKInterfaceDevice.current().play(.click)
            }
            heldWork.append(work)
            DispatchQueue.main.asyncAfter(deadline: .now() + holds.after + Double(n) * holds.next, execute: work)
        }
    }

    /// The point goes to a side. said: how it was won, for VoiceOver, which can't hold.
    func point(_ side: Int, _ said: Shot? = nil) {
        // the finger's leaving and the point it gives come one after the other, in either order
        let last = held ?? letGo.flatMap { Date().timeIntervalSince($0.at) < 0.3 ? $0.held : nil }
        let shot = said ?? (last?.side == side ? last?.shot : nil)
        press(side, false)
        letGo = nil
        guard let match, !match.isOver, match.waits == nil, !again else { return }
        Arm.shared.tapped()
        give(side, shot)
        if Sample.touching { NSLog("[Umpire] touch: point %d %@", side, shot?.words ?? "plain") }
    }

    /// arm: given with no hand on the screen, so felt more strongly.
    private func give(_ side: Int, _ shot: Shot?, arm: Bool = false) {
        guard var next = match else { return }
        lastTap = Date()
        drop()
        let was = next.score
        next.heard(Pulse.shared.drain())
        let call = next.give(side, ends: says.ends, server: says.server, shot: shot, heart: Pulse.shared.heart)
        match = next
        light(side)
        landed(was, call, shot: shot, arm: arm)
    }

    /// The wrist twisted over and back, twice: an ace, to whoever is serving, theirs or yours. Not between games, nor straight after anything
    /// else was done, as a raised arm isn't: it gives a point, and nobody has served an ace by then.
    func twisted() {
        guard settings.shots, settings.twist, let match, !match.isOver, match.waits == nil, rest == nil, asks == nil, !asksCourt, Date().timeIntervalSince(lastTap) > Umpire.soon else { return }
        NSLog("[Umpire] a wrist twisted twice")
        give(match.score.serverNow, .ace, arm: true)
    }

    /// Which of the two the double pinch presses, as only one button to a screen may have it: Let while a raised arm records the faults
    /// (Francisco, 29 December 2026: "we can give the pinch gesture to let"), so that neither needs a hand on the screen, and Fault otherwise,
    /// as it is while they serve, when no raised arm counts.
    var pinchLets: Bool { armFaults && match?.youServe != true }
    /// Whether a raised arm is for the faults of this match, or the next.
    var armFaults: Bool { armed && canArm }

    /// Fault, tapped or pinched for: a serve that has missed; and while a change of ends is timed, that they are ready to play.
    func pressed() {
        guard let match, match.waits == nil, !again else { return }
        lastTap = Date()
        if rest != nil { return playOn() }
        if settings.faults { fault() }
    }

    /// An arm raised and held. Not between games, nor straight after anything else was done: no serve has been missed by then. Nor while
    /// they serve, when an arm goes up for the ball, however they serve it (Francisco, 1 January 2027: "when the user is serving it should
    /// ignore it… without being concerned that it's trigger a false fault call").
    func raised() {
        guard settings.faults, settings.arm, let match, !match.isOver, match.waits == nil, !match.youServe, rest == nil, asks == nil, !asksCourt, Date().timeIntervalSince(lastTap) > Umpire.soon else { return }
        NSLog("[Umpire] an arm raised")
        lastTap = Date()
        fault(arm: true)
    }
    private static let soon: TimeInterval = 3

    /// The arm is watched for only while it can say something.
    private func watchArm() {
        let playing = shown == nil && match?.isOver == false && match?.waits == nil
        Arm.shared.watch(raise: playing && settings.faults && settings.arm, twist: playing && settings.shots && settings.twist) { [weak self] said in
            switch said {
            case .raised: self?.raised()
            case .twisted: self?.twisted()
            }
        }
    }

    /// A serve missed: the first makes it a second serve, the second gives the point away. It is called at once. arm: felt more
    /// strongly, as whoever raised it isn't looking.
    private func fault(arm: Bool = false) {
        guard var next = match, !next.isOver else { return }
        drop()
        let was = next.score, double = next.second
        next.heard(Pulse.shared.drain())
        let call = next.fault(ends: says.ends, faults: says.faults, server: says.server, heart: Pulse.shared.heart)
        match = next
        light(Umpire.missed)
        if double { return landed(was, call, double: true, arm: arm) }
        hush()
        WKInterfaceDevice.current().play(arm ? .notification : .click)
        said(call, shown: [])
        AccessibilityNotification.Announcement("Second serve.").post()
        played()
    }

    /// A let: the serve is played again, the first or the second, and the score stays as it is (Francisco, 27 December 2026: "split the
    /// button to have a dedicated let"). A fault called by mistake is Undo's.
    func replay() {
        guard let match, !match.isOver, match.waits == nil, rest == nil, !again else { return }
        lastTap = Date()
        light(Umpire.again)
        WKInterfaceDevice.current().play(.retry)
        said(match.letServe(faults: says.faults), shown: Calls.replayed(match.second))
        played()
    }

    private func drop(rest over: Bool = true) {
        before = nil
        if over { stopRest() }
    }

    /// A point has been given: felt, called, and what follows from it.
    private func landed(_ was: Score, _ call: [Line], shot: Shot? = nil, double: Bool = false, arm: Bool = false) {
        guard let match else { return }
        let big = match.score.games != was.games || match.score.sets.count != was.sets.count
        WKInterfaceDevice.current().play(match.isOver ? .success : arm ? .notification : big ? .directionUp : double ? .directionDown : .click)
        if match.setup.format.timed && match.rest > 0 { startRest(match.rest, from: Date()) }
        // a double fault is named on the screen and called as the score alone, unless what it led to needs the room
        said(call, shown: double && !big ? [Line("Double fault.", "")] + call : call, shot: shot)
        if match.isOver { finish() } else { played() }
    }

    // MARK: Who serves, and the change of ends

    /// Who serves now, a side and which of its two (nil in singles): the answer to Who Serves?, and Change Server.
    func serves(_ side: Int, _ player: Int? = nil) {
        guard var next = match, !next.isOver else { return }
        if next.waits != nil { return first(side, player) }
        let asked = next.asks != nil
        let was = next
        next.serves(side, player)
        match = next
        before = was
        lastTap = Date()
        WKInterfaceDevice.current().play(.click)
        if asked { said(next.answered(server: says.server)) } else { said([]) }
    }

    /// Which court they receive in for the set being played: the answer to Receiving Side?, and the row under the court. Nothing is said of it.
    func takes(_ court: Court) {
        // it comes up where Who Serves? was: a second tap meant for that isn't an answer to this
        guard let was = match, !was.isOver, was.waits == nil, !again else { return }
        var next = was
        next.takes(court)
        guard next != was else { return }
        match = next
        before = was
        lastTap = Date()
        WKInterfaceDevice.current().play(.click)
        keep()
        tell()
    }

    /// The score put right, where a game or a point went by unseen: called as a correction, and Undo takes the whole of it back.
    func put(games: [Int], points: [Int]) {
        guard let was = match, !was.isOver, was.waits == nil else { return }
        var next = was
        next.set(games: games, points: points)
        guard next.won != was.won else { return }
        drop()
        match = next
        before = was
        lastTap = Date()
        WKInterfaceDevice.current().play(next.isOver ? .success : .click)
        said(next.isOver ? next.said() : next.corrected())
        if next.isOver { finish() } else { played() }
    }

    /// At one set all, before the next begins: a match tie-break in its place, or the set after all (Match.settle). The change of ends goes on being
    /// timed, and Undo takes it back.
    func settle(tiebreak: Bool) {
        guard let was = match, was.canSettle, !again else { return }
        var next = was
        let call = next.settle(tiebreak: tiebreak, server: says.server)
        guard let first = call.first else { return }
        match = next
        before = was
        lastTap = Date()
        WKInterfaceDevice.current().play(.click)
        said(call, shown: [first])
        played()
    }

    // MARK: Other rules

    /// The rules changed as it is played, or one that is over taken up again to be played on (Francisco, 31 December 2026: "i need to be able to change a
    /// match settings during the match itself and also if needed reopen a closed one"). Undo takes the whole of it back. given: iPhone's copy of
    /// one taken up again there.
    func rules(_ format: Format, for given: Match? = nil) {
        guard let was = given ?? match, was.line(format).can else { return }
        let over = was.isOver
        var next = was
        let call = next.play(under: format, server: says.server)
        // booked until some time that has passed by now
        if over, let until = next.until, until < Match.now() { next.court(until: nil) }
        drop(rest: over || !format.timed)
        ending?.cancel()
        ending = nil
        match = next
        before = was
        lit = nil
        lastTap = Date()
        if over {
            page = 0
            if cleared == next.id { cleared = "" }
            _ = Pulse.shared.drain()
        }
        WKInterfaceDevice.current().play(over ? .start : .click)
        said(call, within: over ? 10 : 4)
        watchCourt()
        if over, settings.workout { Workout.shared.start() }
        played()
    }

    /// The same asked for on iPhone. A match taken up again there never takes the place of another being played here, only of one left hours ago; and
    /// it is only taken up while somebody is likely to be waiting for it, as one set up there is (Start).
    private func asked(_ word: NewRules) {
        guard word.at > ruled else { return }
        if let match, match.id == word.id, !match.isOver {
            ruled = word.at
            if let until = word.until { court(until: until.map { Date(timeIntervalSince1970: $0 / 1000) }, felt: false) }
            rules(word.format)
        } else if let given = word.match, Match.now() - word.at < Start.fresh {
            if let match, match.id != given.id {
                guard match.isOver || Match.now() - match.at >= Start.left else {
                    ruled = word.at
                    refused = word.refusal
                    keep()
                    return tell()
                }
                if !match.isOver { endMatch(at: match.at) }
                done()
            }
            // said with the match in play again, not with the one before it put away
            ruled = word.at
            // here still, as it was won, and perhaps with what was measured since
            rules(word.format, for: match.map { $0.rev > given.rev ? $0 : given } ?? given)
        }
        ruled = word.at
        keep()
        tell()
    }

    /// Undo puts who serves back first, or the score as it was before it was put right, if that was the last thing done.
    var canPutBack: Bool { before != nil || match?.waits == .play }
    var canUndo: Bool { canPutBack || match?.canTakeBack == true }

    private func startRest(_ seconds: Int, from: Date) {
        stopRest()
        let until = from.addingTimeInterval(TimeInterval(seconds))
        guard until > Date() else { return }
        rest = Rest(from: from, until: until, set: seconds > 90)
        restWork = [timer(until.addingTimeInterval(-TimeInterval(Score.time))) { [weak self] in self?.time() }, timer(until) { [weak self] in self?.playOn() }]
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
        say(match.time(server: says.server))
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

    /// Something to do at its time, however long that is off. asyncAfter saves power by being late, by up to a tenth of the wait and a minute at most
    /// (_dispatch_after in Apple's libdispatch), which no simulator shows: a long warm-up, or a court booked for an hour, was over too late to be said.
    private func timer(_ at: Date, _ work: @escaping () -> Void) -> DispatchSourceTimer {
        let timer = DispatchSource.makeTimerSource(flags: .strict, queue: .main)
        timer.schedule(wallDeadline: .now() + max(0, at.timeIntervalSinceNow), leeway: .milliseconds(50))
        timer.setEventHandler(handler: work)
        timer.resume()
        return timer
    }

    /// The match is over, and iPhone is sent it. Its workout ends a moment later, as an Undo may have it go on; what it
    /// measured is kept with the match.
    private func finish() {
        guard let over = match, over.isOver else { return }
        hand(over)
        guard Workout.shared.running else { return }
        ending?.cancel()
        let end = DispatchWorkItem { [weak self] in self?.close(over) }
        ending = end
        DispatchQueue.main.asyncAfter(deadline: .now() + 6, execute: end)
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
        // not in play yet: who serves first is said again
        if var next = match, next.waits == .play {
            next.unsaid()
            match = next
            before = nil
            WKInterfaceDevice.current().play(.click)
            return said([])
        }
        if let was = before, let now = match {
            let back = was.inPlace(of: now)
            match = back
            before = nil
            ending?.cancel()
            ending = nil
            WKInterfaceDevice.current().play(.click)
            watchCourt()
            // taken up again by mistake: it is over, as it was
            guard !back.isOver else {
                stopRest()
                said([])
                return finish()
            }
            // other rules were said aloud, to both of them: so is their being taken back
            let long = back.setup.format.sets != now.setup.format.sets || back.setup.format.games != now.setup.format.games
            if long, !back.won.isEmpty { return said(back.playedOn(server: says.server)) }
            // and the choice at one set all
            guard back.canSettle, back.setup.format.finalTiebreak != now.setup.format.finalTiebreak else { return said([]) }
            let call = back.settled(server: says.server)
            return said(call, shown: call.first.map { [$0] })
        }
        guard var next = match, next.canTakeBack else { return }
        drop()
        lit = nil
        let call = next.takeBack()
        match = next
        ending?.cancel()
        ending = nil
        WKInterfaceDevice.current().play(.click)
        said(call)
        played()
    }

    func sayAgain() {
        guard let match else { return }
        said(match.said())
    }

    /// Ended here, by hand: the umpire closes it (Match.closing), as nobody else has it to say. iPhone goes on calling for a while after a match is
    /// over, as for one that is won.
    func stopPlay(retired: Int? = nil) {
        let call = match?.closing(retired: retired) ?? []
        endMatch(retired: retired)
        if Sample.touching { NSLog("[Umpire] touch: closed %@", Calls.words(call)) }
        if !call.isEmpty { said(call) }
    }

    /// at: when it was over, where that isn't now: the last that happened in one left or ended on iPhone. retired: the side that couldn't go
    /// on, whose other side then won it; nil for one not finished.
    func endMatch(at time: Double? = nil, retired: Int? = nil) {
        drop()
        stopWarm()
        guard var next = match else { return }
        next.end(at: time ?? Match.now(), retired: retired)
        match = next
        watchCourt()
        keep()
        tell()
        finish()
    }

    /// Done with a match that is over: back to the start, played the same way and with nobody in it yet but whoever wears it.
    func done() {
        guard let over = match else { return }
        drop()
        stopWarm()
        if ending != nil { close(over) }
        hand(over)
        cleared = over.id
        match = nil
        setup = setup.afresh(you)
        watchCourt()
        keep()
        tell()
    }
    private var cleared = ""

    /// at: when it was changed, where that was on iPhone.
    func change(told: Bool = false, _ edit: (inout Settings) -> Void) {
        let had = armed, turned = twists, could = canArm
        edit(&settings)
        if armed != had { armAt = Match.now() }
        if twists != turned { twistAt = Match.now() }
        keep()
        // New Match on iPhone has Raised Arm and Double Twist too, and says so where an arm can't be watched for
        if !told, armed != had || twists != turned || canArm != could { tell() }
        if settings.workout && wantsWorkout { Workout.shared.start() }
        if !settings.workout { Workout.shared.stop() }
        // no button any more, so no second serve left waiting on it
        if !settings.faults, var next = match, next.second, !next.isOver {
            _ = next.takeBack()
            match = next
            said([])
        }
    }

    /// Whether an arm thrown up records a fault: Raised Arm is on, and so are the faults it is for.
    private var armed: Bool { settings.faults && settings.arm }
    /// And whether a wrist twisted twice is an ace: Double Twist is on, and so are the aces it is for.
    private var twists: Bool { settings.shots && settings.twist }
    /// Whether one can be watched for: only a match that is a workout keeps the Watch awake to it with the wrist down.
    var canArm: Bool { settings.workout && !Workout.shared.refused }

    /// How an arm has to move, or a wrist to turn, and how long a half is held, as iPhone says, or the Watch's own where it says nothing.
    private func feels(_ told: [String: Any]) {
        feel = told
        holds = Holds(told)
        Arm.shared.feel = Raise.Feel(told)
        Arm.shared.turn = Twist.Feel(told)
    }

    /// Raised Arm calibrated (Practise.swift), or, with nothing, as everybody's again.
    func calibrated(_ own: Taught?) {
        taught = own
        keep()
    }

    private func remember(_ names: [String]) {
        let used = names.filter { !$0.isEmpty }
        people = Array((used + people.filter { !used.contains($0) }).prefix(60))
        keep()
    }

    // MARK: What is said

    /// A call in the match: kept and told, on the screen for a moment (shown, where that isn't all of it), and said by iPhone.
    private func said(_ call: [Line], shown: [Line]? = nil, shot: Shot? = nil, within: TimeInterval = 4) {
        keep()
        show(shown ?? call, shot)
        guard match != nil else { return tell() }
        say(call, within: within)
    }

    /// Has iPhone say it, where it is calling; the Watch itself never makes a sound. What is asked for is each sentence's own
    /// recording and what stands in for it, and iPhone says whichever it has (Voice.swift). within: how long it is still worth saying, for an
    /// iPhone out of reach meanwhile; a score is soon out of date.
    private func say(_ call: [Line], within: TimeInterval = 4) {
        unsaid = nil
        let parts = call.map { $0.ids }.filter { !$0.isEmpty }
        guard !parts.isEmpty else { return tell() }
        if board, inReach { return tell(say: parts) }
        // out of reach for a moment, or told only now of a match it will call: a match's first call, most often
        unsaid = (parts, Date().addingTimeInterval(within))
        tell()
    }

    private func show(_ call: [Line], _ shot: Shot? = nil) {
        // the first thing said, and a change of ends, which is what players need to see
        var words = call.first?.words ?? ""
        if words.hasPrefix("Correction."), call.count > 1 { words = call[1].words }
        if words.hasPrefix("This will be") || words.hasPrefix("Best of") || words.hasPrefix("One set.") || words.hasPrefix("One short set") || words.hasPrefix("Pro set") || words.hasPrefix("Match tie-break") { words = call.dropFirst().first?.words ?? words }
        if call.dropFirst().contains(where: { $0.words.lowercased().contains("change ends") }) { words += " Change ends." }
        guard !words.isEmpty else { return }
        if words.hasSuffix(".") { words.removeLast() }
        // "Ace. Forty–love", unless what it led to needs the room
        if let shot, shot.words.count + words.count < 24 { words = "\(shot.words). \(words)" }
        flash(words)
        AccessibilityNotification.Announcement((shot.map { $0.words + ". " } ?? "") + Calls.words(call)).post()
    }

    private func flash(_ words: String) {
        captionWork?.cancel()
        caption = words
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
        WCSession.default.transferUserInfo(["by": "watch", "finished": over.plain, "renamed": renamed])
    }

    /// The iPhone is told how things stand, and asked to say something.
    private func tell(say: [[String]]? = nil) {
        guard shown == nil, WCSession.isSupported(), WCSession.default.activationState == .activated else { return }
        var out: [String: Any] = ["by": "watch", "people": people, "renamed": renamed, "opened": opened, "ruled": ruled, "sentAt": Match.now()]
        // Raised Arm and Double Twist, which New Match on iPhone has too: can, whether an arm can be watched for at all (a workout keeps the Watch awake to it)
        out["arm"] = ["on": armed, "at": armAt, "can": canArm] as [String: Any]
        out["twist"] = ["on": twists, "at": twistAt, "can": canArm] as [String: Any]
        // a warm-up can be of any length here, for New Match on iPhone to offer it
        out["minutes"] = true
        if let match { out["match"] = match.plain }
        if !cleared.isEmpty { out["cleared"] = cleared }
        if !refused.isEmpty { out["refused"] = refused }
        if let rest { out["rest"] = ["until": (rest.until.timeIntervalSince1970 * 1000).rounded(), "set": rest.set] as [String: Any] }
        if let tossing { out["toss"] = tossing }
        if let warm { out["warm"] = ["until": (warm.until.timeIntervalSince1970 * 1000).rounded(), "called": warmCalled, "added": warm.added] as [String: Any] }
        do { try WCSession.default.updateApplicationContext(out) } catch { NSLog("[Umpire] not left for iPhone: %@", String(describing: error)) }
        guard inReach else { return }
        if let say { out["say"] = say }
        out["id"] = UUID().uuidString
        WCSession.default.sendMessage(out, replyHandler: { reply in
            if say != nil { NSLog("[Umpire] said by iPhone: %@", (reply["said"] as? NSNumber)?.boolValue == true ? "yes" : "no") }
        }, errorHandler: { error in
            NSLog("[Umpire] iPhone was not reached: %@", String(describing: error))
            // gone as a warm-up's time came, before the Watch knew of it: it is called as somebody ends it
            guard say != nil else { return }
            DispatchQueue.main.async {
                guard self.warmCalled else { return }
                self.warm?.called = false
                self.keep()
                self.tell()
            }
        })
    }

    /// iPhone is in reach again: it hears how things stand, and what it should just have said.
    private func reached() {
        guard shown == nil, inReach else { return }
        let late = unsaid
        unsaid = nil
        if let late, board, late.until > Date() { return tell(say: late.parts) }
        // too late by now: a warm-up that is over is called as somebody ends it
        if late != nil { warm?.called = false }
        tell()
    }

    private func heard(_ dict: [String: Any]) {
        DispatchQueue.main.async {
            guard self.shown == nil else { return }
            if let on = (dict["board"] as? NSNumber)?.boolValue, on != self.board { self.board = on }
            if let says = dict["says"] as? [String: Any] { self.says = Says(says) }
            if let told = dict["feel"] as? [String: Any] { self.feels(told) }
            // Raised Arm or Double Twist turned on or off on iPhone, later than it last was here: with it on, the faults or the aces it is
            // for are too
            func later(_ key: String, than here: Double) -> (on: Bool, at: Double)? {
                guard let one = dict[key] as? [String: Any], let on = (one["on"] as? NSNumber)?.boolValue, let at = (one["at"] as? NSNumber)?.doubleValue, at > here else { return nil }
                return (on, at)
            }
            if let arm = later("arm", than: self.armAt) {
                self.change(told: true) { $0.arm = arm.on; if arm.on { $0.faults = true } }
                self.armAt = arm.at
            }
            if let twist = later("twist", than: self.twistAt) {
                self.change(told: true) { $0.twist = twist.on; if twist.on { $0.shots = true } }
                self.twistAt = twist.at
            }
            for one in (dict["renames"] as? [[String: Any]] ?? []).compactMap(Renamed.init) where one.at > self.renamed { self.rename(one) }
            let dropped = dict["dropped"] as? [String] ?? []
            self.people.removeAll { dropped.contains($0) }
            for name in (dict["people"] as? [String] ?? []).reversed() where !self.people.contains(name) { self.people.insert(name, at: 0) }
            self.people = Array(self.people.prefix(60))
            // who wears it: in the next match already, unless somebody has been chosen for it here
            if let now = dict["you"] as? String, now != self.you {
                if self.match == nil, self.setup.players == self.setup.afresh(self.you).players { self.setup.players = self.setup.afresh(now).players }
                self.you = now
            }
            self.keep()
            if let ended = Ended(dict["ended"] as? [String: Any]), ended.ends(self.match) { self.endMatch(at: self.match?.at, retired: ended.retired) }
            if let word = Opens(dict["opens"] as? [String: Any]) { self.asked(word) }
            if let word = NewRules(dict["rules"] as? [String: Any]) { self.asked(word) }
            if self.board, self.unsaid != nil { self.reached() }
            // last, so that its first call is made with all of the above
            if let start = Start(dict["start"] as? [String: Any]) { self.asked(start) }
        }
    }

    /// A name changed on iPhone: here among the players, on New Match, and in the match in play, if it had begun by then.
    private func rename(_ one: Renamed) {
        renamed = one.at
        people = one.people(people)
        setup.players = one.names(setup.players, toCome: true)
        if let was = before { before = named(was, one) }
        if let now = match { match = named(now, one) }
    }
    private func named(_ match: Match, _ one: Renamed) -> Match {
        var next = match
        if let began = match.began, began < one.at { next.setup.players = one.names(match.setup.players) }
        return next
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
        // iPhone hears how things stand each time the Watch opens, so that it never shows a match that isn't here any more
        DispatchQueue.main.async { self.tell() }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) { heard(applicationContext) }
    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) { heard(message) }

    func sessionReachabilityDidChange(_ session: WCSession) { DispatchQueue.main.async { self.reached() } }
}

/// Made-up matches for photographing the app on the simulator (xcrun simctl launch … -umpireShow match).
enum Sample {
    static func asked() -> String? {
        let words = UserDefaults.standard.string(forKey: "umpireShow") ?? ""
        return ["start", "first", "pair", "toss", "tossing", "tossed", "tossfilm", "which", "ready", "side", "switch", "siding", "moredoubles", "players", "format", "deuce", "warmup", "warmon", "options", "faults", "arm", "twist", "practise", "practised", "practisearm", "practisedarm", "practisetap", "practisetapoff", "practisedtap", "calibrate", "calibrating", "calibratenext", "calibrateserving", "calibrated", "calibratedagain", "calibratealike", "armown", "match", "long", "called", "ace", "winner", "won", "fault", "let", "second", "double", "advantage", "sudden", "rest", "time", "warm", "warmlong", "warmask", "warmed", "tiebreak", "alone", "pro", "serves", "doubles", "names", "plain", "more", "morefull", "morearm", "moretwist", "moresettle", "moresettled", "server", "put", "court", "ending", "moreformat", "rules", "rulesnot", "rulesfoot", "retired", "over", "playon", "playonfoot"].contains(words) ? words : nil
    }

    /// A real match, played by itself on the simulator with the iPhone app beside it (-umpirePlay 0f011f0, f Fault, l Let, r an arm raised, a
    /// your half held until it first says something, w for longer, b the other half held): each
    /// tap is done as a finger's is, so the score, the calls and the link with iPhone are the app's own.
    static func play(_ umpire: Umpire) {
        guard let won = UserDefaults.standard.string(forKey: "umpirePlay"), !won.isEmpty else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
            umpire.setup.players = [["Morag", ""], ["Sam", ""]]
            // -umpireWorkout YES: Health asks before the first point, which is as far as a simulator gets by itself
            let workout = UserDefaults.standard.bool(forKey: "umpireWorkout")
            umpire.change { $0.workout = workout }
            umpire.start()
            umpire.first(0)
            DispatchQueue.main.asyncAfter(deadline: .now() + 3 * Double(won.count + 1)) {
                NSLog("[Umpire] played %@: won %@, shots %@", won, umpire.match?.won ?? "", umpire.match?.shots ?? "")
            }
            for (n, tap) in won.enumerated() {
                DispatchQueue.main.asyncAfter(deadline: .now() + 3 * Double(n + 1)) {
                    let side = tap == "1" || tap == "b" ? 1 : 0
                    guard let long: TimeInterval = ["a": 0.9, "b": 0.9, "w": 1.7][tap] else {
                        switch tap {
                        case "f": return umpire.pressed()
                        case "l": return umpire.replay()
                        case "r": return umpire.raised()
                        default: return umpire.point(side)
                        }
                    }
                    umpire.press(side, true)
                    // as a finger lifting has it: the button's tap, then that nothing is on it
                    DispatchQueue.main.asyncAfter(deadline: .now() + long) { umpire.point(side); umpire.press(side, false) }
                }
            }
        }
    }

    /// A match begun by itself, you to serve, for the test that then touches it as a finger does (tools/watch-touch, -umpireTouch YES):
    /// what each touch came to is in the log.
    static let touching = UserDefaults.standard.bool(forKey: "umpireTouch")
    /// For that test alone, other ways with a swipe upwards from a half (-umpireSwipe): "plain", the app never turns the page;
    /// "slow", a slow drag turns it too. None, the app's own way.
    static let swipe = touching ? UserDefaults.standard.string(forKey: "umpireSwipe") ?? "" : ""
    static func touch(_ umpire: Umpire) {
        guard touching else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
            umpire.setup.players = [["Morag", ""], ["Sam", ""]]
            umpire.change { $0.workout = false }
            umpire.start()
            umpire.first(0)
            // -umpireOneAll YES: at one set all, for how it is to be settled there and for its end
            if UserDefaults.standard.bool(forKey: "umpireOneAll") { umpire.put(games: [6, 4], points: [0, 0]); umpire.put(games: [3, 6], points: [0, 0]) }
            NSLog("[Umpire] touch: begun%@", swipe.isEmpty ? "" : " " + swipe)
        }
    }

    static func set(_ what: String, _ umpire: Umpire) {
        let four = ["pair", "which", "serves", "doubles", "names", "tiebreak", "server", "rest", "side", "switch", "siding", "moredoubles"].contains(what)
        var setup = Setup()
        setup.players = what == "names" ? [["Alexandra", "Christopher"], ["Maximiliano", "Bo"]] : four ? [["Morag", "Ewan"], ["Priya", "Callum"]] : what == "long" ? [["Christopher", ""], ["Alexandra", ""]] : [["Morag", ""], ["Sam", ""]]
        setup.doubles = four
        setup.format.timed = true
        setup.format.deciding = ["sudden", "format", "deuce"].contains(what)
        // with how long it is, which is there once it is on: as long as one can be, for the room that takes
        setup.format.warm = what == "warmup"
        if what == "warmup" { setup.format.warmFor = Format.warmUps.upperBound }
        if what == "alone" { setup.format.length = .tiebreak }
        if what == "pro" { setup.format.length = .pro }
        if what.hasPrefix("playon") { setup.format.length = .one; setup.format.short = true }
        var m = Match(setup)
        // games to love, then the points of the game in play; in doubles Morag and Priya serve first
        // and Morag receives in the deuce court, until a photograph is of the asking
        func answer() {
            if let side = m.asks { m.serves(side, 0) }
            if m.asksCourt { m.takes(.deuce) }
        }
        func points(_ who: String) { for p in who { answer(); _ = m.give(p == "1" ? 1 : 0) } }
        func games(_ who: String) { for g in who { points(String(repeating: String(g), count: 4)) } }
        let first = "0101010100"
        var caption: String? = nil, lit: Int? = nil, rest: Rest? = nil, held: Held? = nil, warm: Warm? = nil
        // a rest with this much of it left
        func resting(_ left: TimeInterval) { rest = Rest(from: Date().addingTimeInterval(left - 90), until: Date().addingTimeInterval(left), set: false) }
        switch what {
        case "match", "long", "more", "morefull", "morearm", "moretwist", "moreformat", "rules", "rulesnot", "rulesfoot", "plain", "put", "putting", "court", "ending": games(first + "010"); points("001")
        case "retired": games(first + "010"); points("001"); m.end(retired: 1)
        case "server", "doubles", "siding", "moredoubles": games(first + "010"); points("001")
        case "side": games("0"); m.serves(1, 0)
        case "switch": games(first); points("0000")
        case "names": games(first + "010"); points("001")
        case "called": games(first + "010"); points("0011"); caption = "Thirty–all"
        case "ace": games(first + "010"); points("001"); held = Held(side: 1, shot: .ace)
        case "winner": games(first + "010"); points("001"); held = Held(side: 0, shot: .winner)
        case "won": games(first + "010"); points("0011"); caption = "Ace. Thirty–all"; lit = 1
        case "fault": games(first + "010"); points("001"); _ = m.fault(); lit = Umpire.missed
        case "let": games(first + "010"); points("001"); caption = "Let, first service"
        case "second": games(first + "010"); points("001"); _ = m.fault()
        case "double": games(first + "010"); points("001"); _ = m.fault(); _ = m.fault(); caption = "Double fault"
        case "advantage": games(first + "010"); points("0001110")
        case "sudden": games(first + "010"); points("000111")
        case "rest": games(first + "010"); resting(85)
        case "time": games(first + "010"); resting(28)
        case "first", "pair", "toss", "tossing", "tossed", "tossfilm": m = Match(setup, waits: .server)
        case "which", "ready": m = Match(setup, waits: .server); m.toss(Toss(won: 1, serve: true))
        case "warm", "warmask": m = Match(setup, waits: .server); warm = Warm(until: Date().addingTimeInterval(272))
        case "warmlong": m = Match(setup, waits: .server); warm = Warm(until: Date().addingTimeInterval(1172))
        case "warmed": m = Match(setup, waits: .server); warm = Warm(until: Date().addingTimeInterval(-10))
        case "alone": points("0010101")
        case "pro": games("0101010101010"); points("001")
        case "tiebreak": games(first + "010101010101"); points("0010101")
        // at one set all, before the next: how it is to be settled, as it was set up and once they have agreed otherwise
        case "moresettle", "moresettled": games(first + "110101011"); if what == "moresettled" { _ = m.settle(tiebreak: true) }
        case "over": games(first + "0101010100")
        case "playon", "playonfoot": games("0100100")
        default: break
        }
        // turned on a moment after the page is there, as a finger does it
        if what == "warmon" { DispatchQueue.main.asyncAfter(deadline: .now() + 2) { umpire.setup.format.warm = true } }
        let none = ["start", "players", "format", "deuce", "warmup", "warmon", "options", "faults", "arm", "armown", "twist"].contains(what) || what.hasPrefix("practise") || what.hasPrefix("calibrat")
        // what a match of 486 kcal has come to by its thirteenth game of twenty; four digits, for the room they take, on a page of their own
        if ["more", "morefull", "morearm", "moretwist", "moresettle", "moresettled", "moreformat"].contains(what) { Pulse.shared.set(heart: 142, kcal: what == "morefull" ? 1048 : 316) }
        if what == "over" { m.measured(Measured(kcal: 486, heart: 139, peak: 172, metres: 3420)) }
        // the next quarter of an hour but two
        if ["more", "morefull", "morearm", "moretwist", "court"].contains(what) { m.court(until: Match.courtTimes()[2]) }
        umpire.sample(none ? nil : m, setup: setup, people: ["Morag", "Sam", "Ewan", "Priya", "Callum"], caption: caption, lit: lit, faults: what != "plain", arm: ["arm", "morearm", "practisearm", "practisedarm", "practisetap", "practisetapoff", "practisedtap", "armown"].contains(what) || what.hasPrefix("calibrat"), twist: ["twist", "practise", "practised", "moretwist"].contains(what), rest: rest, held: held, warm: warm)
    }
}
