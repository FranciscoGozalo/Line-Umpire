// Arms put through targets/watch/Raise.swift, thirty moments a second as the Watch sees them, for test/raise.test.mjs. Each argument is
// an arm: how far up the forearm points to begin with (degrees, 90 straight up), then moves as "to:seconds", or "to:seconds:round" where
// it swings round by that many degrees as it goes, as in a stroke; a plain number of seconds stays where it is. It trembles a little
// throughout, as an arm does. After a comma: "right" for the other wrist, "turned" for the Watch the other way round on it, and
// "quick=9" and the like for how it has to move as iPhone would say it (Raise.Feel). What comes back, a line for each: when a fault was
// called of it; or with "why" after a comma, what was made of it each time it went up, as it is said where it is practised, how fast and how long. "feel,quick=99" is no arm: what comes back is how it has to move, as the Watch takes what it is told.
import Foundation

setvbuf(stdout, nil, _IONBF, 0)
for (n, arm) in CommandLine.arguments.dropFirst().enumerated() {
    let parts = arm.split(separator: ","), left = !parts.contains("right"), turned = parts.contains("turned")
    var told: [String: Any] = [:]
    for part in parts.dropFirst() where part.contains("=") {
        let pair = part.split(separator: "=")
        told[String(pair[0])] = Double(pair[1]).map { NSNumber(value: $0) } ?? String(pair[1])
    }
    // "feel,quick=99": what the Watch makes of what it is told, and no arm
    if parts[0] == "feel" {
        let feel = Raise.Feel(told).plain
        print(feel.keys.sorted().map { "\($0)=\(feel[$0] as? Double ?? .nan)" }.joined(separator: " "))
        continue
    }
    var raise = Raise(Raise.Feel(told)), worn = Worn(), angle: [Double] = [], round: [Double] = [], from = 0.0, facing = 0.0
    if turned { worn.tapped(side: 0.6) } else { worn.tapped(side: -0.6) }
    for (k, move) in parts[0].split(separator: " ").enumerated() {
        if k == 0 { from = Double(move)!; angle = [from]; round = [0]; continue }
        let to = move.split(separator: ":").compactMap { Double($0) }
        guard to.count >= 2 else {
            let stays = Int(to[0] * 30)
            angle += Array(repeating: from, count: stays)
            round += Array(repeating: facing, count: stays)
            continue
        }
        let steps = max(1, Int((to[1] * 30).rounded())), swing = to.count > 2 ? to[2] : 0
        // as an arm moves, slow at both ends
        for s in 1...steps {
            let t = Double(s) / Double(steps), eased = t * t * t * (10 - 15 * t + 6 * t * t)
            angle.append(from + (to[0] - from) * eased)
            round.append(facing + swing * eased)
        }
        from = to[0]
        facing += swing
    }
    // how far up it is at a moment, trembling, in radians
    let shake: [Double] = angle.indices.map { sin(Double($0) * 0.4 * Double.pi + Double(n)) * 0.6 }
    let up: [Double] = zip(angle, shake).map { ($0 + $1) * Double.pi / 180 }
    let side: Double = (left ? 1 : -1) * (turned ? -1 : 1)
    var called: [String] = []
    for i in 1..<up.count {
        // how fast the forearm swings: its lift, and its swing round, which counts for less the nearer it points to straight up
        let lifts = (up[i] - up[i - 1]) * 30, rounds = (round[i] - round[i - 1]) * Double.pi / 180 * 30 * cos((up[i] + up[i - 1]) / 2)
        let at = Double(i) / 30, turn = (lifts * lifts + rounds * rounds).squareRoot()
        // gravity along the screen, left to right, as the Watch has it on that wrist and that way round
        let across = -sin(up[i]) * side
        guard let one = raise.sees(at, hand: worn.hand(across, left: left), turn: turn) else { continue }
        if parts.contains("why") { called.append(String(format: "%@:%.1f:%.2f", one.made.rawValue, one.quick, one.took)) } else if one.made == .fault { called.append(String(format: "%.2f", at)) }
    }
    print(called.isEmpty ? "-" : called.joined(separator: " "))
}
