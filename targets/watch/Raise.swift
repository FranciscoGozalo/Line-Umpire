// An arm raised for a fault, as a line judge's is: quickly, all the way, and held there. What is seen of the arm goes in, moment by
// moment, and it says when that has happened (test/raise.test.mjs plays arms of every kind through it; Arm.swift has the Watch's).
//
// The arm that wears the Watch is most often the one that tosses the ball, up at every serve of one's own (Francisco, 25 December
// 2026: "which can false trigger"). A toss comes down again to hit; what a fault has and a toss hasn't is the second it is held, still.

import Foundation

struct Raise {
    /// How far up the hand points, 1 straight up, 0 level and -1 straight down: raised from here on, and lowered below the other.
    static let high = 0.85, low = 0.35
    /// From lowered to raised within this long, its fastest turn at least this quick (radians a second): not an arm lifted to a cap.
    static let within: TimeInterval = 0.5, quick = 6.0
    /// Held this long, turning no faster than this.
    static let held: TimeInterval = 1, still = 0.75
    /// An arm that is up for longer than this without being held is up for something else.
    static let gives: TimeInterval = 2.5

    private var turns: [(at: TimeInterval, turn: Double)] = []
    private var last: TimeInterval? = nil
    // when the hand was last low, forgotten once a fault has been called of it: it comes down before the next
    private var below: TimeInterval? = nil
    // raised as it should be, and since when it has been still
    private var up: (at: TimeInterval, since: TimeInterval)? = nil

    /// at: seconds, from any start; hand: how far up it points; turn: how fast the forearm swings. True once for each raise.
    mutating func sees(_ at: TimeInterval, hand: Double, turn: Double) -> Bool {
        // nothing seen for a while, as with the app asleep: begun again
        if let last, at < last || at - last > 0.5 { self = Raise() }
        last = at
        turns.removeAll { at - $0.at > Raise.within + 0.2 }
        turns.append((at, turn))
        if hand < Raise.low {
            below = at
            up = nil
            return false
        }
        if let now = up {
            if hand < Raise.high - 0.1 || at - now.at > Raise.gives { up = nil; below = nil; return false }
            if turn > Raise.still { up = (now.at, at); return false }
            guard at - now.since >= Raise.held else { return false }
            up = nil
            below = nil
            return true
        }
        guard hand >= Raise.high, let from = below else { return false }
        // only its first moment up counts: one that got there slowly has to come down first
        if at - from <= Raise.within, turns.contains(where: { $0.turn >= Raise.quick }) { up = (at, at) } else { below = nil }
        return false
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
