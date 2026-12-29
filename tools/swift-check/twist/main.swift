// Wrists put through targets/watch/Twist.swift, thirty moments a second as the Watch sees them, for test/twist.test.mjs. Each argument is
// an arm: "60:0.16" turns it by that many degrees about itself in that long, "60:0.16:20" while it also swings by twenty, and "0:0.4:90"
// swings it alone; a plain number of seconds stays where it is. It trembles a little throughout, as an arm does. After a comma, "turn=9" and
// the like for how it has to turn as iPhone would say it (Twist.Feel). What comes back, a line for each: what was made of it, each time it
// stopped, seen from three moments a hundredth of a second apart, as the Watch's moments fall anywhere. "feel,turn=99" is no arm: what comes
// back is how it has to turn, as the Watch takes what it is told.
import Foundation

setvbuf(stdout, nil, _IONBF, 0)
for arm in CommandLine.arguments.dropFirst() {
    let parts = arm.split(separator: ",")
    var told: [String: Any] = [:]
    for part in parts.dropFirst() where part.contains("=") {
        let pair = part.split(separator: "=")
        told[String(pair[0])] = Double(pair[1]).map { NSNumber(value: $0) } ?? String(pair[1])
    }
    if parts[0] == "feel" {
        let feel = Twist.Feel(told).plain
        print(feel.keys.sorted().map { "\($0)=\(feel[$0] as? Double ?? .nan)" }.joined(separator: " "))
        continue
    }
    // each move, from when to when, and how far
    var moves: [(from: Double, long: Double, roll: Double, swing: Double)] = [], end = 0.0
    for move in parts[0].split(separator: " ") {
        let m = move.split(separator: ":").compactMap { Double($0) }
        if m.count == 1 { end += m[0]; continue }
        moves.append((end, m[1], m[0] * Double.pi / 180, m.count > 2 ? m[2] * Double.pi / 180 : 0))
        end += m[1]
    }
    var made: [String] = []
    for early in [0.0, 0.011, 0.022] {
        var twist = Twist(Twist.Feel(told)), seen: [String] = [], at = early
        while at < end + 0.6 {
            var roll = sin(at * 23) * 0.25, swing = 0.15 + sin(at * 17) * 0.1
            for m in moves where at >= m.from && at < m.from + m.long {
                // as an arm moves, slow at both ends
                let t = (at - m.from) / m.long, rate = 30 * t * t * (1 - t) * (1 - t) / m.long
                roll += m.roll * rate
                swing += abs(m.swing) * rate
            }
            if let one = twist.sees(at, roll: roll, swing: swing) { seen.append(one.made.rawValue + (one.turns > 0 ? "\(one.turns)" : "")) }
            at += 1 / 30
        }
        made.append(seen.isEmpty ? "-" : seen.joined(separator: " "))
    }
    print(made.joined(separator: "|"))
}
