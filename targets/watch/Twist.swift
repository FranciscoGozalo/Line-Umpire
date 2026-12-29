// A wrist twisted over and back, twice and quickly, for an ace (Francisco, 29 December 2026: "I would like a gesture for an ace", then
// "the wrist twist the same one that's used to disperse a notification"). watchOS keeps that one, Wrist Flick, to itself, so it is told here
// from how the forearm turns about itself, moment by moment (test/twist.test.mjs plays arms of every kind through it; Arm.swift has the
// Watch's). Twice, as once is what a glance at the Watch is, and what Wrist Flick is.
//
// It gives a point, so it has to be meant:
//   · four turns, one straight after another, each the other way: over, back, over, back; one or two more is a hand still settling, and
//     beyond that it is being shaken;
//   · each of them quick, and some way round: a hand that opens a bottle or waves turns slower;
//   · the arm itself staying more or less where it is: a stroke turns the wrist too, but swings the arm much further;
//   · and then still, for a third of a second, which is also the longest there may be between one twist and the next.
// It may be worn on either wrist, either way round: which way it turns first makes no difference.

import Foundation

struct Twist {
    /// How it has to turn. The Watch's own, unless iPhone says otherwise (src/core/arm.js), so that it can be set from a real wrist
    /// without a new build.
    struct Feel: Equatable {
        /// Each turn at least this quick at its fastest (radians a second), and at least this far round (radians).
        var turn = 6.0, over = 0.6
        /// How far the arm may swing for how far it twists, and how long it is then still.
        var sway = 1.0, apart: TimeInterval = 0.3

        init() {}
        /// As iPhone says it, each kept within what makes sense; what it doesn't say stays the Watch's own.
        init(_ told: [String: Any]?) {
            func one(_ key: String, _ own: Double, _ from: Double, _ to: Double) -> Double {
                guard let said = (told?[key] as? NSNumber)?.doubleValue, said.isFinite else { return own }
                return min(to, max(from, said))
            }
            turn = one("turn", turn, 2.5, 20)
            over = one("over", over, 0.25, 2)
            sway = one("sway", sway, 0.2, 4)
            apart = one("apart", apart, 0.1, 0.6)
        }
        var plain: [String: Any] { ["turn": turn, "over": over, "sway": sway, "apart": apart] }
    }

    /// What was made of a wrist that turned and then stopped.
    enum Made: String { case ace, once, more, slow, arm }
    /// turns: how many quick ones ran together; quick, far: the slowest and the shortest of them, or the best there was where none was enough.
    struct Seen: Equatable {
        let made: Made
        let turns: Int
        let quick: Double, far: Double
    }

    private struct Turn { var way: Double, fastest = 0.0, far = 0.0, swung = 0.0 }

    var feel = Feel()
    private var turns: [Turn] = []
    private var last: (at: TimeInterval, roll: Double, swing: Double)? = nil
    private var moved: TimeInterval = 0
    // turning no faster than this it is not turning
    private static let calm = 2.0
    private static let wanted = 4...6

    init(_ feel: Feel = Feel()) { self.feel = feel }

    /// at: seconds, from any start; roll: how fast the forearm turns about itself, either way; swing: how fast it swings. What was made
    /// of it, once, as it stops.
    mutating func sees(_ at: TimeInterval, roll: Double, swing: Double) -> Seen? {
        guard let was = last, at > was.at, at - was.at <= 0.5 else {
            // nothing seen for a while, as with the app asleep: begun again
            turns = []
            last = (at, roll, swing)
            return nil
        }
        let took = at - was.at
        last = (at, roll, swing)
        if abs(roll) >= Twist.calm {
            let way = roll > 0 ? 1.0 : -1.0
            if turns.last?.way != way { turns.append(Turn(way: way)) }
            moved = at
            // shaken for as long as anyone likes, it is told by its last few
            if turns.count > 24 { turns.removeFirst() }
        }
        guard !turns.isEmpty else { return nil }
        let n = turns.count - 1
        turns[n].fastest = max(turns[n].fastest, abs(roll))
        // the moment it changes from one way to the other is half of each
        turns[n].far += (roll * turns[n].way > 0 ? abs(roll) : 0) / 2 * took + (was.roll * turns[n].way > 0 ? abs(was.roll) : 0) / 2 * took
        turns[n].swung += (swing + was.swing) / 2 * took
        guard at - moved >= feel.apart else { return nil }
        defer { turns = [] }
        return made()
    }

    private func made() -> Seen? {
        // the most quick turns there were one after another
        var best: ArraySlice<Turn> = [], from = 0
        for i in 0...turns.count where i == turns.count || turns[i].fastest < feel.turn || turns[i].far < feel.over {
            if i - from > best.count { best = turns[from..<i] }
            from = i + 1
        }
        guard !best.isEmpty else {
            // slower or shorter than it has to be, but a turn all the same: it is said where it is practised
            guard let most = turns.max(by: { $0.fastest < $1.fastest }), most.fastest >= feel.turn / 2, most.far >= feel.over / 2, turns.count > 1 else { return nil }
            return Seen(made: .slow, turns: 0, quick: most.fastest, far: most.far)
        }
        let quick = best.map(\.fastest).min() ?? 0, far = best.map(\.far).min() ?? 0
        let twisted = best.reduce(0) { $0 + $1.far }, swung = best.reduce(0) { $0 + $1.swung }
        let made: Made = swung > feel.sway * twisted ? .arm : best.count < Twist.wanted.lowerBound ? .once : best.count > Twist.wanted.upperBound ? .more : .ace
        return Seen(made: made, turns: best.count, quick: quick, far: far)
    }
}
