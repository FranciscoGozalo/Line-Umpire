// Players put through targets/watch/Calibration.swift, for test/calibration.test.mjs: each argument is one, its parts between bars. "raise ARM" and
// "serve ARM" are what they do as Raised Arm is calibrated (../raise/Drawn.swift has how an arm is drawn), "shake 1.5" how much theirs trembles
// from there on, and "try ARM" what they do afterwards, in a match. A line comes back for each player: how many of each were seen, what they came
// to, then for each arm tried how many faults were called of it, by what they came to and by the Watch's own numbers ("1/0").
import Foundation

setvbuf(stdout, nil, _IONBF, 0)
for player in CommandLine.arguments.dropFirst() {
    var calibration = Calibration(), shake = 0.6, clock = 0.0, n = 0, serving = false, short = 0, tried: [String] = [], own = Raise.Feel(), told = "-"
    func drawn(_ arm: String) -> [(at: TimeInterval, hand: Double, turn: Double)] {
        n += 1
        let all = Drawn(arm, shaken: n, shake: shake, from: clock).moments
        clock = all.last!.at
        return all
    }
    func outcome() -> String {
        switch calibration.outcome {
        case .unlike: return "unlike"
        case .alike: return "alike"
        case .found(let found):
            own = found.feel
            let f = found.feel
            return String(format: "high=%.2f low=%.2f within=%.2f quick=%.1f straight=%.2f held=%.2f still=%.2f serve=%.2f", f.high, f.low, f.within, f.quick, f.straight, f.held, f.still, found.serve)
        }
    }
    for part in player.split(separator: "|") {
        let words = part.split(separator: " ", maxSplits: 1).map(String.init)
        switch words[0] {
        case "shake": shake = Double(words[1])!
        case "raise": for now in drawn(words[1]) where calibration.raising(now.at, hand: now.hand, turn: now.turn) == .short { short += 1 }
        case "serve":
            if !serving { serving = true; calibration.begin() }
            for now in drawn(words[1]) { _ = calibration.serving(now.at, hand: now.hand, turn: now.turn) }
        default:
            if told == "-" { told = outcome() }
            let arm = drawn(words[1])
            let counts = [own, Raise.Feel()].map { feel -> Int in
                var raise = Raise(feel)
                return arm.filter { raise.sees($0.at, hand: $0.hand, turn: $0.turn)?.made == .fault }.count
            }
            tried.append("\(counts[0])/\(counts[1])")
        }
    }
    if told == "-" { told = outcome() }
    print("\(calibration.raises.count) \(short) \(calibration.serves.count); \(told); \(tried.joined(separator: " "))")
}
