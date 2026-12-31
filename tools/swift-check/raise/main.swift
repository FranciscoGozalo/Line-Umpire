// Arms put through targets/watch/Raise.swift, thirty moments a second as the Watch sees them, for test/raise.test.mjs. Each argument is
// an arm (Drawn.swift). After a comma: "right" for the other wrist, "turned" for the Watch the other way round on it, and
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
    var raise = Raise(Raise.Feel(told)), called: [String] = []
    for now in Drawn(String(parts[0]), left: left, turned: turned, shaken: n).moments {
        guard let one = raise.sees(now.at, hand: now.hand, turn: now.turn) else { continue }
        if parts.contains("why") { called.append(String(format: "%@:%.1f:%.2f", one.made.rawValue, one.quick, one.took)) } else if one.made == .fault { called.append(String(format: "%.2f", now.at)) }
    }
    print(called.isEmpty ? "-" : called.joined(separator: " "))
}
