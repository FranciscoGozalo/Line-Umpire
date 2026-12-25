// Plays every match of a golden file (tools/golden.mjs) through the Watch's own rules, and fails on the first thing that
// differs from src/core's: the scoreboard, the words or the recordings.
//
//   swiftc tools/swift-check/main.swift targets/watch/{Score,Calls,Match}.swift -o /tmp/check && /tmp/check test/golden.json

import Foundation

guard CommandLine.arguments.count > 1, let data = FileManager.default.contents(atPath: CommandLine.arguments[1]),
      let list = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else {
    print("usage: check golden.json")
    exit(2)
}

func said(_ call: [Line]) -> [String] { [Calls.words(call), call.map { $0.say.joined(separator: "+") }.joined(separator: " ")] }

func shown(_ m: Match) -> String {
    let s = m.score
    return [s.shownPoints.joined(separator: "/"), s.shownGames.map { "\($0[0])-\($0[1])" } ?? "",
            s.sets.map { "\($0.shown[0])-\($0.shown[1])" }.joined(separator: " "), "\(s.serverNow)",
            s.tiebreak == nil ? "" : s.tiebreak!.match ? "match" : "set", "\(s.winner ?? -1)"].joined(separator: "|")
}

var points = 0
func check(_ what: String, _ got: [String], _ want: [String], _ at: String) {
    if got != want {
        print("\(at): \(what)\n  iPhone  \(want)\n  Watch   \(got)")
        exit(1)
    }
}

for (i, one) in list.enumerated() {
    let recorded = one["recorded"] as! [Bool]
    let ends = one["ends"] as! Bool
    var time = (one["at"] as! NSNumber).doubleValue
    var m = Match(["id": one["id"]!, "won": "", "when": [Int](), "setup": one["setup"]!, "toss": one["toss"]!])!
    for (n, serve) in [true, false].enumerated() {
        check("the toss", said(Calls.tossed(i % 2, serve: serve, m.who(recorded), way: i)), (one["tossed"] as! [[String]])[n], "match \(i)")
    }
    check("the opening", said(m.opening(recorded)), one["start"] as! [String], "match \(i)")
    let loud = one["loud"] as! Bool
    for (n, raw) in (one["steps"] as! [[String]]).enumerated() {
        let at = "match \(i), point \(n + 1)"
        time += 30000
        // "f1": the net, then side 1; "ff1": the net twice, so the point is side 1's by itself
        let missed = raw[0].filter { $0 == "f" }.count
        for tap in 0..<min(missed, 1) {
            check("a fault", said(m.fault(recorded, ends: ends, faults: loud, at: time)), loud ? ["Fault.", "fault"] : ["", ""], at)
            if !m.second || !m.canTakeBack { print("\(at): no second serve after fault \(tap + 1)"); exit(1) }
            var back = m
            check("a fault taken back", said(back.takeBack(recorded)), ["", ""], at)
            if back.second || back.won != m.won { print("\(at): a fault taken back leaves one"); exit(1) }
        }
        let call = missed == 2 ? m.fault(recorded, ends: ends, faults: loud, at: time) : m.give(Int(String(raw[0].last!))!, recorded, ends: ends, faults: loud, at: time)
        check("the score", [shown(m)], [raw[1]], at)
        check("the call", said(call), [raw[2], raw[3]], at)
        if raw.count > 4 {
            var back = m
            check("a point taken back", said(back.takeBack(recorded)), [raw[4], raw[5]], at)
            if back.second != (missed > 0) || back.faults.count != back.won.count { print("\(at): a point taken back is on the wrong serve"); exit(1) }
            check("said again", said(m.said(recorded)), [raw[6], raw[7]], at)
        }
        points += 1
    }
    check("who won each point", [m.won], [one["won"] as! String], "match \(i)")
    check("the faults", [m.faults], [one["faults"] as! String], "match \(i)")
    check("when each was given", m.when.map { "\($0)" }, (one["when"] as! [NSNumber]).map { "\($0)" }, "match \(i)")
    check("the result", [m.result], [one["result"] as! String], "match \(i)")
    m.measured(Measured(kcal: 412, heart: 131, peak: 168, metres: 3140))
    // as it is kept and sent, and read back
    let kept = try! JSONSerialization.data(withJSONObject: m.plain)
    let back = Match(try! JSONSerialization.jsonObject(with: kept) as? [String: Any])
    if back != m { print("match \(i): kept and read back, it is another match"); exit(1) }
}

// two workouts of one match are one: 300 kcal at 140 and 100 at 120 is 135, and a piece with no heart rate changes none
let two = Measured(kcal: 300, heart: 140, peak: 171, metres: 2100).and(Measured(kcal: 100, heart: 120, peak: 150, metres: 700))
if two != Measured(kcal: 400, heart: 135, peak: 171, metres: 2800) || Measured(kcal: 9, heart: 0, peak: 0, metres: 5).and(Measured(kcal: 1, heart: 130, peak: 133, metres: 5)).heart != 130 {
    print("two workouts of one match"); exit(1)
}

// the takes: none twice running, and every one said before any comes round again
var takes = Takes()
let have: Set<String> = ["a", "a_t2", "a_t3", "b"]
var heard: [String] = []
for _ in 0..<300 { heard.append(takes.next("a", have.contains)) }
for n in 1..<heard.count where heard[n] == heard[n - 1] { print("a take was said twice running"); exit(1) }
for n in stride(from: 0, to: heard.count, by: 3) where Set(heard[n..<n + 3]).count != 3 { print("a take was left out"); exit(1) }
if takes.next("b", have.contains) != "b" || takes.next("c", have.contains) != "c" { print("a recording with one take"); exit(1) }
print("\(list.count) matches, \(points) points: the Watch and the iPhone agree")
