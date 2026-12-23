// Plays every match of a golden file (tools/golden.mjs) through the Watch's own rules, and fails on the first thing that
// differs from the iPhone's: the scoreboard, the words or the recordings.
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
    var m = Match(["id": one["id"]!, "won": "", "setup": one["setup"]!])!
    check("the opening", said(Calls.opening(m.score, m.who(recorded))), one["start"] as! [String], "match \(i)")
    for (n, raw) in (one["steps"] as! [[String]]).enumerated() {
        let at = "match \(i), point \(n + 1)"
        let call = m.give(Int(raw[0])!, recorded, ends: ends)
        check("the score", [shown(m)], [raw[1]], at)
        check("the call", said(call), [raw[2], raw[3]], at)
        if raw.count > 4 {
            var back = m
            check("a point taken back", said(back.takeBack(recorded)), [raw[4], raw[5]], at)
            check("said again", said(Calls.say(m.score, m.who(recorded))), [raw[6], raw[7]], at)
        }
        points += 1
    }
    check("who won each point", [m.won], [one["won"] as! String], "match \(i)")
    check("the result", [m.result], [one["result"] as! String], "match \(i)")
    // as it is kept and sent, and read back
    let kept = try! JSONSerialization.data(withJSONObject: m.plain)
    let back = Match(try! JSONSerialization.jsonObject(with: kept) as? [String: Any])
    if back != m { print("match \(i): kept and read back, it is another match"); exit(1) }
}
print("\(list.count) matches, \(points) points: the Watch and the iPhone agree")
