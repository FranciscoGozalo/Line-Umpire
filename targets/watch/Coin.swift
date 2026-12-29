// The coin that's tossed: what is on its faces, and how it flies. The twin of iPhone's (src/core/coin.js, which says why it is
// as it is), held to it by test/coin.json; TossView.swift draws it.

import Foundation

enum Coin {
    // MARK: Its faces

    private static func first(_ word: String, _ n: Int = 1) -> String {
        let letters = word.unicodeScalars.prefix(n)
        guard let one = letters.first else { return "" }
        return String(one).uppercased() + String(String.UnicodeScalarView(letters.dropFirst()))
    }
    private static func initials(_ name: String) -> String {
        let all = name.split(separator: " ").map(String.init)
        guard all.count > 1 else { return first(all.first ?? "") }
        return first(all[0]) + first(all[all.count - 1])
    }

    /// One letter for a player, two with a surname, both players' of a pair; You (Us) and Them with no names. Two sides that
    /// would be the same letters take one more each: Mo and Ma.
    static func letters(_ players: [[String]], doubles: Bool) -> [String] {
        func own(_ i: Int, _ n: Int) -> String {
            let side = players[i].filter { !$0.isEmpty }
            if side.isEmpty { return i == 1 ? "Them" : doubles ? "Us" : "You" }
            if side.count > 1 { return side.map { first($0, n) }.joined(separator: "&") }
            return n > 1 ? first(side[0], n) : initials(side[0])
        }
        for n in 1...2 where own(0, n) != own(1, n) { return [own(0, n), own(1, n)] }
        return [own(0, 3), own(1, 3)]
    }

    // MARK: Its flight, in seconds

    static let dip = 0.12, fly = 1.2, one = 0.36, two = 0.2, settle = 0.82
    static let land = dip + fly
    static let end = land + settle
    static let named = land + 0.46
    private static let leans = 74.0

    /// Where the coin is: up (of its rise), dip, hop (of half its radius), turned and lean in degrees, speed (up 1, down -1),
    /// air (how far through the flight), hit (seconds since it landed, -1 before), glint and squash.
    struct Spot {
        var up = 0.0, dip = 0.0, hop = 0.0, turned = 0.0, lean = Coin.leans, speed = 0.0, air = 0.0, hit = -1.0, glint = 0.0, squash = 0.0
        var all: [Double] { [up, dip, hop, turned, lean, speed, air, hit, glint, squash] }
    }

    static func flick(_ t: Double, from: Int, to: Int) -> Spot {
        let half = Double(12 + (from == to ? 0 : 1)), rate = half * 180 / (fly + settle / 3)
        var o = Spot()
        if t <= 0 { return o }
        if t >= end { o.turned = half * 180; o.lean = 0; return o }
        if t < dip { o.dip = sin(t / dip * .pi / 2); return o }
        let f = t - dip
        if f < fly {
            let u = f / fly, w = 2 * u - 1, s = min(1, u * 1.02)
            o.up = 1 - pow(abs(w), 2.2)
            o.dip = max(0, 1 - u * 12)
            o.speed = -w
            o.air = u
            o.turned = rate * f
            o.lean = leans * (1 - s * s * (3 - 2 * s)) + 26 * sin(u * .pi)
            o.glint = u > 0.4 && u < 0.64 ? sin((u - 0.4) / 0.24 * .pi) : 0
            return o
        }
        let h = f - fly, d = min(1, h / settle)
        let bounce = h < one ? h / one : h < one + two ? (h - one) / two : 0
        o.hit = h
        o.lean = 0
        o.turned = rate * fly + rate * settle * (1 - pow(1 - d, 3)) / 3
        o.hop = (h < one ? 4 : 0.96) * bounce * (1 - bounce)
        o.squash = max(0, 1 - abs(h - 0.02) / 0.055) + 0.4 * max(0, 1 - abs(h - one) / 0.05)
        return o
    }

    /// The coin held as three lines at right angles, u and v across its face and n out of it: x is right, y down, z towards you.
    struct Pose { var u: [Double], v: [Double], n: [Double] }

    static func pose(turned: Double, lean: Double, side: Int) -> Pose {
        let c = cos(turned * .pi / 180), s = sin(turned * .pi / 180), ax = sin(lean * .pi / 180), ay = cos(lean * .pi / 180)
        let f = side == 1 ? -1.0 : 1.0
        func spin(_ x: Double, _ y: Double, _ z: Double) -> [Double] {
            let d = (ax * x + ay * y) * (1 - c)
            return [x * c + ay * z * s + ax * d, y * c - ax * z * s + ay * d, z * c + (ax * y - ay * x) * s]
        }
        return Pose(u: spin(f, 0, 0), v: spin(0, 1, 0), n: spin(0, 0, f))
    }
}
