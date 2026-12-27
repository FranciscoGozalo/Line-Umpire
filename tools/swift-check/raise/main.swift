// Arms put through targets/watch/Raise.swift, thirty moments a second as the Watch sees them, for test/raise.test.mjs. Each argument is
// an arm: how far up the forearm points to begin with (degrees, 90 straight up), then moves as "to:seconds", a plain number of seconds
// staying where it is. It trembles a little throughout, as an arm does. What comes back, a line for each: when a fault was called of it.
import Foundation

setvbuf(stdout, nil, _IONBF, 0)
for (n, arm) in CommandLine.arguments.dropFirst().enumerated() {
    // the same arm on the other wrist, or with the Watch the other way round on it: "right", "turned", or both, after a comma
    let parts = arm.split(separator: ","), left = !parts.contains("right"), turned = parts.contains("turned")
    var raise = Raise(), worn = Worn(), angle: [Double] = [], from = 0.0
    if turned { worn.tapped(side: 0.6) } else { worn.tapped(side: -0.6) }
    for (k, move) in parts[0].split(separator: " ").enumerated() {
        if k == 0 { from = Double(move)!; angle = [from]; continue }
        let to = move.split(separator: ":").compactMap { Double($0) }
        guard to.count == 2 else { angle += Array(repeating: from, count: Int(to[0] * 30)); continue }
        let steps = max(1, Int(to[1] * 30))
        // as an arm moves, slow at both ends
        for s in 1...steps { let t = Double(s) / Double(steps); angle.append(from + (to[0] - from) * t * t * t * (10 - 15 * t + 6 * t * t)) }
        from = to[0]
    }
    // how far up it is at a moment, trembling, in radians
    let shake: [Double] = angle.indices.map { sin(Double($0) * 0.4 * Double.pi + Double(n)) * 0.6 }
    let up: [Double] = zip(angle, shake).map { ($0 + $1) * Double.pi / 180 }
    let side: Double = (left ? 1 : -1) * (turned ? -1 : 1)
    var called: [String] = []
    for i in 1..<up.count {
        let at = Double(i) / 30, turn = abs(up[i] - up[i - 1]) * 30
        // gravity along the screen, left to right, as the Watch has it on that wrist and that way round
        let across = -sin(up[i]) * side
        if raise.sees(at, hand: worn.hand(across, left: left), turn: turn) { called.append(String(format: "%.1f", at)) }
    }
    print(called.isEmpty ? "-" : called.joined(separator: " "))
}
