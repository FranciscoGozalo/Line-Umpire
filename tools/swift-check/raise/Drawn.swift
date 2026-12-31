// An arm drawn for the Watch's own code to be tried on, thirty moments a second as the Watch sees one: how far up the forearm points to begin
// with (degrees, 90 straight up), then moves as "to:seconds", or "to:seconds:round" where it swings round by that many degrees as it goes, as in
// a stroke; a plain number of seconds stays where it is. It trembles a little throughout, as an arm does.
import Foundation

struct Drawn {
    var moments: [(at: TimeInterval, hand: Double, turn: Double)] = []

    /// shake: how far it trembles (degrees). from: when it begins (seconds).
    init(_ arm: String, left: Bool = true, turned: Bool = false, shaken n: Int = 0, shake much: Double = 0.6, from start: TimeInterval = 0) {
        var worn = Worn(), angle: [Double] = [], round: [Double] = [], from = 0.0, facing = 0.0
        if turned { worn.tapped(side: 0.6) } else { worn.tapped(side: -0.6) }
        for (k, move) in arm.split(separator: " ").enumerated() {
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
        let shake: [Double] = angle.indices.map { sin(Double($0) * 0.4 * Double.pi + Double(n)) * much }
        let up: [Double] = zip(angle, shake).map { ($0 + $1) * Double.pi / 180 }
        let side: Double = (left ? 1 : -1) * (turned ? -1 : 1)
        for i in 1..<up.count {
            // how fast the forearm swings: its lift, and its swing round, which counts for less the nearer it points to straight up
            let lifts = (up[i] - up[i - 1]) * 30, rounds = (round[i] - round[i - 1]) * Double.pi / 180 * 30 * cos((up[i] + up[i - 1]) / 2)
            // gravity along the screen, left to right, as the Watch has it on that wrist and that way round
            let across = -sin(up[i]) * side
            moments.append((start + Double(i) / 30, worn.hand(across, left: left), (lifts * lifts + rounds * rounds).squareRoot()))
        }
    }
}
