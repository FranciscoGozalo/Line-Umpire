// An arm thrown up for a fault, as a line judge's is: fast, straight up, and stopped there. What is seen of the arm goes in, moment by
// moment, and it says when that has happened, or why it hasn't, for where it is practised (Practise.swift); test/raise.test.mjs plays
// arms of every kind through it, and Arm.swift has the Watch's.
//
// It began as an arm raised quickly and held for a second, which was sure but slow (Francisco, 28 December 2026: "The raised arm should
// require a more abrupt motion and pick up quicker", and "only picks a really fast movement that raises the arm (not to be confused with
// serves or smashes)"). So it is told by how it moves, not by how long it stays:
//   · it starts from rest with the arm hanging, and is up within a moment: a toss takes longer, however it ends, and one flicked
//     up from the elbow begins level, in front, as a racquet lifted for a smash does;
//   · its fastest turn is faster than a ball can be tossed at (a toss as fast would send the ball metres up);
//   · all of its swing goes into lifting: a stroke that finishes over the shoulder swings round far more than it rises;
//   · it stops there: a serve or a smash hit with that arm goes straight through and down again.
// What is left is anything else thrown straight up and stopped, a fist pumped with that arm among it.

import Foundation

struct Raise {
    /// How it has to move. The Watch's own, unless iPhone has said otherwise (src/core/arm.js), so that it can be set from a real
    /// arm without a new build.
    struct Feel: Equatable {
        /// How far up the hand points, 1 straight up, 0 level and -1 straight down: raised from here on, and lowered below the other.
        var high = 0.85, low = 0.35
        /// Where the lift has to have begun: the arm hanging, the hand pointing at least this far down.
        var down = -0.5
        /// From rest to raised within this long, turning at least this quick on the way (radians a second, over two moments together).
        var within: TimeInterval = 0.3, quick = 11.0
        /// At rest: turning no faster than this. And how much of the swing since then has to have been lift.
        var calm = 3.0, straight = 0.8
        /// Stopped there for this long, turning no faster than this; given up if it hasn't after the last.
        var held: TimeInterval = 0.35, still = 2.5, gives: TimeInterval = 1.2

        init() {}
        /// As iPhone says it, each kept within what makes sense; what it doesn't say stays the Watch's own.
        init(_ told: [String: Any]?) {
            func one(_ key: String, _ own: Double, _ from: Double, _ to: Double) -> Double {
                guard let said = (told?[key] as? NSNumber)?.doubleValue, said.isFinite else { return own }
                return min(to, max(from, said))
            }
            high = one("high", high, 0.6, 0.98)
            low = one("low", low, -0.5, min(0.6, high - 0.2))
            down = one("down", down, -0.95, low)
            within = one("within", within, 0.15, 1.5)
            quick = one("quick", quick, 3, 30)
            calm = one("calm", calm, 0.5, 8)
            straight = one("straight", straight, 0, 0.95)
            held = one("held", held, 0.1, 2)
            still = one("still", still, 0.3, 8)
            gives = one("gives", gives, held + 0.2, 5)
        }
        var plain: [String: Any] { ["high": high, "low": low, "down": down, "within": within, "quick": quick, "calm": calm, "straight": straight, "held": held, "still": still, "gives": gives] }
    }

    /// What was made of an arm that went up: a fault, or why it wasn't one, which is said only where it is practised.
    enum Made: String {
        case fault
        /// not from the side; not fast enough; swung round rather than lifted; never quite up; up, and not kept there
        case start, slow, round, low, dropped
    }
    /// quick: how fast it turned at its fastest (radians a second, over two moments together); took: how long until it was up (seconds).
    struct Seen: Equatable {
        let made: Made
        let quick: Double
        let took: TimeInterval
    }

    var feel = Feel()
    // the last moments of it: when, how far up, how fast it swings
    private var seen: [(at: TimeInterval, hand: Double, turn: Double)] = []
    // it has been low since the last time it went up: an arm that is up has to come down before it can be raised again
    private var lowered = false
    // raised as it should be, since when it has been still, and how it got there
    private var up: (at: TimeInterval, since: TimeInterval, lift: Seen)? = nil
    // how much of it is looked back on (seconds): far longer than a raise that counts, to say of a slow one that it was
    private static let memory: TimeInterval = 3
    // and how far up a hand has to have come, short of being raised, for it to have been meant: a glance at the Watch isn't
    private static let meant = 0.6

    init(_ feel: Feel = Feel()) { self.feel = feel }

    /// at: seconds, from any start; hand: how far up it points; turn: how fast the forearm swings. What was made of an arm that went up, once.
    mutating func sees(_ at: TimeInterval, hand: Double, turn: Double) -> Seen? {
        // nothing seen for a while, as with the app asleep: begun again
        if let last = seen.last?.at, at < last || at - last > 0.5 { self = Raise(feel) }
        seen.removeAll { at - $0.at > Raise.memory }
        seen.append((at, hand, turn))
        if hand < feel.low {
            let was = up, short = lowered ? tooLow() : nil
            lowered = true
            up = nil
            return was.map { Seen(made: .dropped, quick: $0.lift.quick, took: $0.lift.took) } ?? short
        }
        if let now = up {
            if hand < feel.high - 0.1 || at - now.at > feel.gives { up = nil; return Seen(made: .dropped, quick: now.lift.quick, took: now.lift.took) }
            if turn > feel.still { up = (now.at, at, now.lift); return nil }
            guard at - now.since >= feel.held else { return nil }
            up = nil
            return now.lift
        }
        guard hand >= feel.high, lowered else { return nil }
        // only its first moment up counts: one that got there any other way has to come down first
        lowered = false
        let lift = lift(to: seen.count - 1)
        guard lift.made == .fault else { return lift }
        up = (at, at, lift)
        return nil
    }

    /// Whether what brought it up to where it was at that moment was one fast, straight lift from rest, the arm hanging, or what else it was.
    private func lift(to top: Int) -> Seen {
        // back to where it was last at rest and low, which is where the lift began
        guard let rest = seen[..<top].lastIndex(where: { $0.turn <= feel.calm && $0.hand < feel.low }) else { return Seen(made: .start, quick: 0, took: 0) }
        // one raised slowly is as good as at rest all the way up: it began where it last hung, a moment before. One that had been waiting higher
        // than that began there, too high, however fast it then went
        let hung = seen[rest].hand <= feel.down ? rest : seen[..<rest].lastIndex { $0.hand <= feel.down && seen[rest].at - $0.at <= 1 }
        let from = hung ?? rest
        // how fast it got, over two moments together: a knock on the wrist, which is one, counts for half
        var swung = 0.0, fastest = 0.0
        for i in (from + 1)...top {
            let turn = (seen[i].turn + seen[i - 1].turn) / 2
            swung += turn * (seen[i].at - seen[i - 1].at)
            fastest = max(fastest, turn)
        }
        let lifted = asin(min(1, max(-1, seen[top].hand))) - asin(min(1, max(-1, seen[from].hand))), took = seen[top].at - seen[from].at
        let made: Made = hung == nil ? .start : took > feel.within || fastest < feel.quick ? .slow : hung != rest ? .start : lifted < feel.straight * swung ? .round : .fault
        return Seen(made: made, quick: fastest, took: took)
    }

    /// One that went up and is down again without the hand ever pointing straight up, where it was fast enough to have been meant.
    private func tooLow() -> Seen? {
        // since it was last low, before this moment, which is
        let start = (seen.dropLast().lastIndex { $0.hand < feel.low } ?? -1) + 1
        guard let top = seen[start..<(seen.count - 1)].indices.max(by: { seen[$0].hand < seen[$1].hand }), top > 0, seen[top].hand >= Raise.meant else { return nil }
        let lift = lift(to: top)
        return lift.quick >= feel.quick / 2 ? Seen(made: .low, quick: lift.quick, took: lift.took) : nil
    }
}

/// Which way round the Watch is worn. Its motion is told along its own sides, and with the Digital Crown turned to the other side
/// it may be upside down to them: a tap says which, as whoever taps is reading it, its foot the lower.
struct Worn {
    private var turned = 0

    /// side: gravity along the screen, foot to top, as it was tapped: below 0 the right way up.
    mutating func tapped(side: Double) {
        guard abs(side) > 0.25 else { return }
        turned = max(-3, min(3, turned + (side > 0 ? 1 : -1)))
    }

    /// How far up the hand points, from gravity along the screen, left to right. On the left wrist the hand is to its right.
    func hand(_ across: Double, left: Bool) -> Double { -across * (left ? 1 : -1) * (turned > 0 ? -1 : 1) }
}
