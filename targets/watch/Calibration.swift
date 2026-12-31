// Raised Arm set to whoever wears the Watch (Francisco, 31 December 2026: "set a calibration for the raised arm to increase accuracy and be set to
// the user's preference", then "Make it 10"): ten raised arms, as they would raise one for a fault, then ten serves, as they serve. A raise is told
// from a toss by staying up (Raise.swift), and how long an arm stays up for the ball is the player's own, as is how a player raises one: how far up,
// how fast, how steady, from where. So both are seen here, and what comes out is how an arm has to move (Raise.Feel) for theirs to count and
// their serve not to, held for no longer than their serve asks.
//
// The arms themselves are held only until that is worked out, and only here: what is kept is the numbers (Umpire.swift), on the Watch.
// Practise.swift has the pages, and test/calibration.test.mjs plays players of every kind through it.

import Foundation

struct Calibration {
    /// How many of each.
    static let times = 10

    struct Moment {
        let at: TimeInterval
        let hand: Double
        let turn: Double
    }
    /// What was seen: a raised arm that will do, one brought down before it was felt, or a serve.
    enum Seen { case raised, short, served }

    /// What they come to: how an arm has to move, and the longest one stayed up in a serve as a raised one does (0: none did).
    struct Found: Equatable {
        let feel: Raise.Feel
        let serve: TimeInterval
    }
    enum Outcome: Equatable {
        case found(Found)
        /// their raised arms weren't alike enough to be told by; the arm stays up for as long in their serve as it could be asked to
        case unlike, alike
    }

    private(set) var raises: [[Moment]] = []
    private(set) var serves: [[Moment]] = []
    // the last moments, whatever they were of
    private var recent: [Moment] = []
    // it has been low, so that it can go up again; what is going up, and since when it has been quiet there
    private var lowered = false
    private var going: [Moment]? = nil
    private var began: TimeInterval = 0
    private var quiet: TimeInterval? = nil
    private var down: TimeInterval? = nil
    private var rests: TimeInterval = 0

    // Up from here on, and down below the other: looser than any arm will be asked to be.
    private static let up = 0.6, low = 0.5
    // Kept up this long, moving no faster than this, before it is felt; and what is looked at of it, the last of that.
    private static let hold: TimeInterval = 0.9, steady = 3.0, settled: TimeInterval = 0.6
    // The arm that hits goes through at more than this (radians a second), wherever it is seen from.
    private static let hit = 14.0

    /// The arm being raised for a fault, moment by moment: what was seen of it, once.
    mutating func raising(_ at: TimeInterval, hand: Double, turn: Double) -> Seen? {
        let now = took(at, hand, turn)
        if hand < Calibration.low {
            lowered = true
            guard let up = going else { return nil }
            going = nil
            // a glance on the way by isn't a try
            return now.at - (up.first { $0.at >= began }?.at ?? now.at) > 0.25 ? .short : nil
        }
        if going == nil {
            guard lowered, hand >= Calibration.up else { return nil }
            lowered = false
            going = recent
            began = at
            quiet = at
            return nil
        }
        going?.append(now)
        if turn > Calibration.steady { quiet = at }
        guard let since = quiet, at - since >= Calibration.hold, hand >= Calibration.up else { return nil }
        raises.append(going!)
        going = nil
        return .raised
    }

    /// The arm as they serve, whichever of the two it is: the one that tosses goes up and comes down, the one that hits goes through.
    mutating func serving(_ at: TimeInterval, hand: Double, turn: Double) -> Seen? {
        let now = took(at, hand, turn)
        guard going != nil else {
            // up from well below where it now is, or through the ball; and not straight after the last, as the arm comes to rest
            guard at >= rests, (hand >= Calibration.up && (recent.map(\.hand).min() ?? hand) <= hand - 0.4) || turn > Calibration.hit else { return nil }
            going = recent
            began = at
            down = nil
            return nil
        }
        going?.append(now)
        if hand >= Calibration.low - 0.1 { down = nil } else if down == nil { down = at }
        guard (down.map { at - $0 >= 0.6 } ?? false) || at - began >= 5 else { return nil }
        serves.append(going!)
        going = nil
        rests = at + 1.5
        recent = [now]
        return .served
    }

    /// From one to the other: what the arm was doing in between was neither.
    mutating func begin() {
        recent = []
        going = nil
        lowered = false
        quiet = nil
        down = nil
        rests = 0
    }

    private mutating func took(_ at: TimeInterval, _ hand: Double, _ turn: Double) -> Moment {
        // nothing seen for a while, as with the app asleep: begun again
        if let last = recent.last?.at, at < last || at - last > 0.5 { begin() }
        let now = Moment(at: at, hand: hand, turn: turn)
        recent.removeAll { at - $0.at > 2 }
        recent.append(now)
        return now
    }

    // MARK: What they come to

    /// The most a raised arm is ever asked to be held, and the least: a hand put up and taken down again isn't one.
    private static let longest: TimeInterval = 1.8, shortest: TimeInterval = 0.7
    // How much longer than their longest serve: theirs isn't the same every time.
    private static let clear: TimeInterval = 0.2

    var outcome: Outcome {
        guard !raises.isEmpty else { return .unlike }
        // one of them may have been unlike the rest: a stumble, or an arm that went up for something else
        let spare = raises.count >= 5 ? 1 : 0
        let ends = raises.map { up in up.filter { $0.at > up.last!.at - Calibration.settled } }
        let level = ends.map { $0.map(\.hand).sorted()[$0.count / 2] }.sorted()[spare]
        let sway = ends.map { $0.map(\.turn).max() ?? 0 }.sorted(by: >)[spare]

        var feel = Raise.Feel()
        // raised from a little below where theirs is (12 degrees), and never asked for more than anybody is
        feel.high = min(feel.high, max(0.6, sin(asin(min(1, level)) - 12 * .pi / 180)))
        feel.low = min(0.5, feel.high - 0.1)
        feel.down = feel.low
        feel.still = min(2.5, max(1, sway * 1.5))
        // how each went up, with nothing asked of that
        var loose = feel
        (loose.within, loose.quick, loose.straight, loose.held) = (3, 0, 0, 0.1)
        let lifts = raises.compactMap { Calibration.first($0, loose) }.filter { $0.made == .fault }
        guard lifts.count >= raises.count - spare else { return .unlike }
        feel.quick = max(1, min(6, lifts.map(\.quick).sorted()[spare] * 0.6))
        feel.within = max(0.8, min(1.5, lifts.map(\.took).sorted(by: >)[spare] * 1.5 + 0.2))
        // swung round a little as it goes, where theirs is
        feel.straight = [0.4, 0.25, 0].first { straight in
            var asked = feel
            (asked.straight, asked.held) = (straight, 0.5)
            return raises.filter { Calibration.first($0, asked)?.made == .fault }.count >= raises.count - spare
        } ?? 0

        // how long the arm stays up in each serve as a raised one would, by a measure a little easier than theirs will be
        var easy = feel
        easy.high -= 0.04
        easy.low = min(easy.low, easy.high - 0.1)
        (easy.quick, easy.straight, easy.still, easy.within, easy.gives) = (feel.quick * 0.7, feel.straight * 0.7, feel.still * 1.25, 1.5, 5)
        let stays = serves.map { Calibration.stays($0, easy) }.sorted(by: >)
        // one much longer than all the rest, or too long to be told from where the rest aren't, was a hand in the air for something else
        let serve = stays.count >= 5 && (stays[0] - stays[1] > 0.5 || stays[0] + Calibration.clear > Calibration.longest) ? stays[1] : stays.first ?? 0
        // with few serves to go by, no shorter than everybody's
        let least = serves.count >= 5 ? Calibration.shortest : Raise.Feel().held
        let held = max(least, serve > 0 ? ((serve + Calibration.clear) * 20).rounded(.up) / 20 : 0)
        guard held <= Calibration.longest else { return .alike }
        feel.held = held
        feel.gives = max(Raise.Feel().gives, held + 2)
        return .found(Found(feel: feel, serve: serve))
    }

    /// What is made of an arm that went up, by that measure: the first thing of it.
    private static func first(_ arm: [Moment], _ feel: Raise.Feel) -> Raise.Seen? {
        var raise = Raise(feel)
        for now in arm { if let seen = raise.sees(now.at, hand: now.hand, turn: now.turn) { return seen } }
        return nil
    }

    /// The longest it would have been taken for a raised one, had it been asked to stay up that long: 0 where it never would.
    private static func stays(_ arm: [Moment], _ feel: Raise.Feel) -> TimeInterval {
        var most = 0.0
        for step in 2...40 {
            var asked = feel
            asked.held = Double(step) * 0.05
            var raise = Raise(asked)
            guard arm.contains(where: { raise.sees($0.at, hand: $0.hand, turn: $0.turn)?.made == .fault }) else { break }
            most = asked.held
        }
        return most
    }
}

/// What a calibration came to, as the Watch keeps it: how that arm has to move, the longest one stayed up in a serve, and the wrist it was on.
struct Taught: Equatable {
    let feel: Raise.Feel
    let serve: TimeInterval
    let left: Bool

    init(_ found: Calibration.Found, left: Bool) { (feel, serve, self.left) = (found.feel, found.serve, left) }
    init?(_ kept: [String: Any]?) {
        guard let kept, let told = kept["feel"] as? [String: Any], !told.isEmpty else { return nil }
        feel = Raise.Feel(told)
        serve = max(0, (kept["serve"] as? NSNumber)?.doubleValue ?? 0)
        left = kept["left"] as? Bool ?? true
    }
    var plain: [String: Any] { ["feel": feel.plain, "serve": serve, "left": left] }

    /// How long to hold it up, never less than it is: "0.9 seconds", or "0.9 s" where there is a line for it and no more.
    static func words(_ time: TimeInterval) -> String {
        let tenths = tenths(time)
        return tenths == 10 ? "1 second" : tenths % 10 == 0 ? "\(tenths / 10) seconds" : "\(tenths / 10).\(tenths % 10) seconds"
    }
    static func short(_ time: TimeInterval) -> String { "\(tenths(time) / 10).\(tenths(time) % 10) s" }
    private static func tenths(_ time: TimeInterval) -> Int { Int((time * 10 - 0.001).rounded(.up)) }
}
