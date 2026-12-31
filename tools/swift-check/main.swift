// Plays every match of a golden file (tools/golden.mjs) through the Watch's own rules, and fails on the first thing that
// differs from src/core's: the scoreboard, the words or the recordings.
//
//   swiftc tools/swift-check/main.swift targets/watch/*.swift (those test/watch.test.mjs lists) -o check && check test/golden.json <a name's id> test/coin.json

import Foundation

guard CommandLine.arguments.count > 1, let data = FileManager.default.contents(atPath: CommandLine.arguments[1]),
      let list = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else {
    print("usage: check golden.json")
    exit(2)
}

func said(_ call: [Line]) -> [String] { [Calls.words(call), call.map { $0.ids }.filter { !$0.isEmpty }.map { $0.joined(separator: "+") }.joined(separator: " ")] }

func shown(_ m: Match) -> String {
    let s = m.score
    return [s.shownPoints.joined(separator: "/"), s.shownGames.map { "\($0[0])-\($0[1])" } ?? "",
            s.sets.map { "\($0.shown[0])-\($0.shown[1])" }.joined(separator: " "), "\(s.serverNow)",
            s.tiebreak == nil ? "" : s.tiebreak!.match ? "match" : "set", "\(s.winner ?? -1)",
            m.server.map { "\($0)" } ?? "-", m.asks.map { "\($0)" } ?? "-", "\(s.turnNow.n)", s.isDecider ? "decider" : "", "\(m.rest)"].joined(separator: "|")
}
/// Without the rest a point is followed by, which is the last point's own, where none has just been given.
func still(_ m: Match) -> String { shown(m).split(separator: "|", omittingEmptySubsequences: false).dropLast().joined(separator: "|") }

var points = 0
func check(_ what: String, _ got: [String], _ want: [String], _ at: String) {
    if got != want {
        // of a long list, the first that differs
        let n = zip(got, want).enumerated().first { $0.element.0 != $0.element.1 }?.offset ?? min(got.count, want.count)
        print("\(at): \(what)\n  iPhone  \(want.dropFirst(n).prefix(3))\n  Watch   \(got.dropFirst(n).prefix(3))")
        exit(1)
    }
}
func fail(_ words: String) -> Never { print(words); exit(1) }

for (i, one) in list.enumerated() {
    let ends = one["ends"] as! Bool, loud = one["loud"] as! Bool, names = one["names"] as! Bool
    var time = 0.0
    var m = Match(["id": one["id"]!, "at": one["at"]!, "won": "", "when": [Int](), "setup": one["setup"]!, "toss": one["toss"]!])!
    // the rest a point is followed by is the Watch's own, while it counts it: the same again once the match is asked who serves
    func answer(_ asked: Any?, _ at: String) {
        guard let asked = asked as? [String] else {
            if m.asks != nil { fail("\(at): asks who serves, and iPhone doesn't") }
            return
        }
        if m.asks.map({ "\($0)" }) != asked[0] { fail("\(at): asks \(String(describing: m.asks)) who serves, iPhone \(asked[0])") }
        m.serves(Int(asked[0])!, Int(asked[1])!, at: m.at + 2000)
        check("the answer", said(m.answered(server: names)), [asked[2], asked[3]], at)
        check("who serves then", [shown(m)], [asked[4]], at)
    }
    // the court they receive in: asked when iPhone would ask, with the one they had, and answered as there
    func court(_ asked: Any?, _ at: String) {
        guard let asked = asked as? [String] else {
            if m.asksCourt { fail("\(at): asks which court they receive in, and iPhone doesn't") }
            return
        }
        check("which court they receive in", [m.asksCourt ? "1" : "0", m.receivedLast.map { String($0.rawValue) } ?? "-"], Array(asked.prefix(2)), at)
        guard asked.count > 2 else { return }
        let was = m
        m.takes(Court(rawValue: Character(asked[2]))!, at: m.at)
        check("the court said", [m.receives, String(m.receivedLast!.rawValue)], Array(asked.dropFirst(3)), at)
        if m.asksCourt || m.rev != was.rev + 1 || m.won != was.won || m.server != was.server { fail("\(at): the court said isn't all that has changed") }
        let same = m
        m.takes(Court(rawValue: Character(asked[2]))!)
        if m != same { fail("\(at): the same court said again is a change") }
    }
    let toss = one["tossed"] as! [[String]]
    for (n, serve) in [true, false].enumerated() {
        check("what they chose", said(Calls.tossed(i % 2, serve: serve, m.who, way: i)), toss[n], "match \(i)")
    }
    check("who won the toss", said(Calls.tossWon(i % 2, m.who, way: i, doubles: m.setup.doubles)), toss[2], "match \(i)")
    let warm = one["warm"] as! [[String]]
    check("the warm-up as it starts", said(m.warming), warm[0], "match \(i)")
    check("the warm-up once it is over", said(m.warmed), warm[1], "match \(i)")
    check("how long the warm-up is", ["\(m.setup.format.warm)", "\(m.setup.format.warmFor)"], warm[2], "match \(i)")
    if Setup(m.setup.plain) != m.setup { fail("match \(i): what it is set to isn’t kept") }
    answer(one["first"], "match \(i)")
    court(one["side"], "match \(i)")
    check("the opening", said(m.opening()), one["start"] as! [String], "match \(i)")
    for (n, step) in (one["steps"] as! [[String: Any]]).enumerated() {
        let at = "match \(i), point \(n + 1)"
        time = m.at + 30000 + ((step["wait"] as? NSNumber)?.doubleValue ?? 0)
        // "f1": Fault, then side 1; "ff": Fault twice, so the point is the other side's by itself; "l": a let, on whichever serve it is
        let taps = Array(step["taps"] as! String), heard = step["heard"] as! [String]
        var missed = 0
        let shot = (step["shot"] as? NSNumber).flatMap { Shot(rawValue: $0.intValue) }, heart = (step["beat"] as? NSNumber)?.intValue ?? 0
        for (k, tap) in taps.enumerated() {
            let call: [Line]
            if tap == "f" {
                missed += 1
                call = m.fault(ends: ends, faults: loud, server: names, heart: heart, at: time)
                if missed == 1 {
                    if !m.second || !m.canTakeBack { fail("\(at): no second serve after a fault") }
                    var back = m
                    check("a fault taken back", said(back.takeBack()), ["", ""], at)
                    if back.second || back.won != m.won { fail("\(at): a fault taken back leaves one") }
                }
            } else if tap == "l" {
                call = m.letServe(faults: loud)
                if m.second != (missed == 1) || m.faults.count != m.won.count || m.shots.count != m.won.count || m.pulse.count != m.won.count { fail("\(at): a let is on the wrong serve") }
            } else {
                call = m.give(Int(String(tap))!, ends: ends, server: names, shot: shot, heart: heart, at: time)
            }
            check("tap \(k + 1), \(tap)", [said(call).joined(separator: " = ")], [heard[k]], at)
        }
        check("the score", [shown(m)], [step["shown"] as! String], at)
        if let taken = step["back"] as? [String] {
            var back = m
            check("a point taken back", said(back.takeBack()), taken, at)
            if back.second != (missed > 0) || back.faults.count != back.won.count || back.shots != String(m.shots.dropLast()) || back.pulse != Array(m.pulse.dropLast()) { fail("\(at): a point taken back is on the wrong serve") }
            check("said again", said(m.said()), step["again"] as! [String], at)
            check("Time", said(m.time(server: names)), step["time"] as! [String], at)
        }
        answer(step["asked"], at)
        court(step["court"], at)
        if let put = step["put"] as? [Any] {
            m.serves((put[0] as! NSNumber).intValue, (put[1] as! NSNumber).intValue, at: m.at + 2000)
            check("the server put right", [shown(m)], [put[2] as! String], at)
        }
        if let set = step["set"] as? [Any] {
            var put = m
            put.set(games: (set[0] as! [NSNumber]).map { $0.intValue }, points: (set[1] as? [NSNumber])?.map { $0.intValue }, at: m.at + (set[6] as! NSNumber).doubleValue)
            check("the score put right", [still(put), put.won, put.filled, put.when.map { "\($0)" }.joined(separator: ",")], (2...5).map { set[$0] as! String }, at)
            check("the start of play, once it is", [put.from.map { "\($0)" } ?? "-"], [(set[7] as? NSNumber).map { "\($0.doubleValue)" } ?? "-"], at)
            if step["kept"] != nil { m = put }
        }
        if let closed = step["closed"] as? [[String]] {
            for (k, side) in ([nil, 0, 1] as [Int?]).enumerated() { check("ended by hand", said(m.closing(retired: side, at: m.at + 60000)), closed[k], at) }
        }
        if m.canSettle != (step["settled"] != nil) { fail("\(at): how it is settled can be changed here, or there, but not both") }
        if let settled = step["settled"] as? [String] {
            let now = m.setup.format.finalTiebreak
            var other = m
            let first = said(other.settle(tiebreak: !now, server: names, at: m.at + 2000))
            var back = other
            let then = said(back.settle(tiebreak: now, server: names, at: other.at + 2000))
            check("how it is settled", first + [still(other)] + then + [still(back)], settled, at)
            var same = other
            if !same.settle(tiebreak: !now).isEmpty || same != other { fail("\(at): settled as it is already is a change") }
            if step["stays"] != nil { m = other }
        }
        points += 1
    }
    check("who won each point", [m.won], [one["won"] as! String], "match \(i)")
    check("the points nobody saw", [m.filled], [one["filled"] as! String], "match \(i)")
    check("the faults", [m.faults], [one["faults"] as! String], "match \(i)")
    check("how each was won", [m.shots], [one["shots"] as! String], "match \(i)")
    check("the heart rate at each", m.pulse.map { "\($0)" }, (one["pulse"] as! [NSNumber]).map { "\($0)" }, "match \(i)")
    check("who serves first", [m.order], [one["order"] as! String], "match \(i)")
    check("the courts they received in", [m.receives], [one["receives"] as? String ?? ""], "match \(i)")
    check("when each was given", m.when.map { "\($0)" }, (one["when"] as! [NSNumber]).map { "\($0)" }, "match \(i)")
    check("when play began, but for what it waited", [m.from.map { "\($0)" } ?? "-"], [(one["from"] as? NSNumber).map { "\($0.doubleValue)" } ?? "-"], "match \(i)")
    check("how it was settled", [m.setup.format.finalTiebreak ? "tiebreak" : "set"], [one["final"] as! String], "match \(i)")
    check("the result", [m.result], [one["result"] as! String], "match \(i)")
    m.measured(Measured(kcal: 412, heart: 131, peak: 168, metres: 3140))
    m.heard([Match.Reading(at: m.at, beat: 131), Match.Reading(at: m.at + 7000, beat: 128)], at: m.at + 7000)
    if i < 3 && m.beats.isEmpty { fail("match \(i): nothing kept of the heart") }
    // as it is kept and sent, and read back
    let kept = try! JSONSerialization.data(withJSONObject: m.plain)
    let back = Match(try! JSONSerialization.jsonObject(with: kept) as? [String: Any])
    if back != m { fail("match \(i): kept and read back, it is another match") }
}

// matches whose rules are changed as they go, taken up again once they are over, and all that is done besides (goldenRules)
if CommandLine.arguments.count > 5 {
    guard let data = FileManager.default.contents(atPath: CommandLine.arguments[5]), let all = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { fail("no rules.json") }
    func stands(_ m: Match) -> String {
        let spans = m.earlier.map { "\($0.to):\($0.rule.sets)/\($0.rule.games)/\($0.rule.finalTiebreak ? "tiebreak" : "set")/\($0.rule.deciding ? 1 : 0)" }.joined(separator: " ")
        return [still(m), m.won, m.filled, spans, "\(m.rev)", m.from.map { "\(Int($0))" } ?? "-", m.isOver ? m.winner.map { "\($0)" } ?? "ended" : "on", m.second ? "2" : "1", m.won.isEmpty ? "" : m.result].joined(separator: ";")
    }
    var done = 0
    for (i, one) in all.enumerated() {
        var m = Match(["id": one["id"]!, "at": one["at"]!, "won": "", "when": [Int](), "setup": one["setup"]!])!
        for (n, step) in (one["steps"] as! [[Any]]).enumerated() {
            let at = "rules, match \(i), step \(n + 1), \(step[0])"
            switch step[0] as! String {
            case "points": for side in step[1] as! String { _ = m.give(Int(String(side))!, at: m.at + 30000) }
            case "undo": _ = m.takeBack(at: m.at + 1000)
            case "fault": _ = m.fault(at: m.at + 1000)
            case "end": m.end(at: m.at + 1000, retired: (step[1] as? NSNumber)?.intValue)
            case "put": m.set(games: (step[1] as! [NSNumber]).map { $0.intValue }, points: (step[2] as? [NSNumber])?.map { $0.intValue }, at: m.at + 5000)
            default:
                let format = Setup(["format": step[1]]).format
                check("why it can’t be", [m.whyNot(format)?.rawValue ?? ""], [step[3] as! String], at)
                let best = m.longer, line = m.line(format)
                check("what is offered", [best.map { "\($0.sets == 1 ? 1 : 3)/\($0.games)/\($0.finalTiebreak ? "tiebreak" : "set")" } ?? "", line.words, "\(line.can)"], step[6] as! [String], at)
                check("what is said", said(m.play(under: format, server: one["server"] as! Bool, at: m.at + (step[2] as! NSNumber).doubleValue)), [step[4] as! String, step[5] as! String], at)
            }
            check("how it stands", stands(m).components(separatedBy: ";"), (step.last as! String).components(separatedBy: ";"), at)
            let kept = try! JSONSerialization.data(withJSONObject: m.plain)
            // but for the rest its last point is followed by, which isn't kept
            let back = Match(try! JSONSerialization.jsonObject(with: kept) as? [String: Any])!
            if back.score != m.score || NSDictionary(dictionary: back.plain) != NSDictionary(dictionary: m.plain) { fail("\(at): kept and read back, it is another match") }
            done += 1
        }
    }
    print("\(all.count) matches with their rules changed, \(done) steps")
}

// the heart's line: a reading every five seconds from the start of play, the last of any two in one place, nothing where there was none,
// nothing before play or that can't be a heart rate, and no more than four hours of it. test/trends.test.mjs reads the same line back.
var beating = Match(Setup(), at: 1000)
beating.plays(at: 100000)
let atRest = beating.rev
beating.heard([(99000, 90), (100000, 96), (104900, 97), (105000, 104), (121000, 255), (125400, 160)].map { Match.Reading(at: $0.0, beat: $0.1) }, at: 126000)
beating.heard([], at: 127000)
beating.heard([Match.Reading(at: 131000, beat: 152), Match.Reading(at: 100000 + 4 * 3600 * 1000, beat: 120)], at: 132000)
if beating.beats != "6168000000a098" || beating.rev != atRest || Match(beating.plain) != beating { print("the heart's line: \(beating.beats)"); exit(1) }
var lines = beating.plain
for (given, read) in [("6168", "6168"), ("0000", ""), ("616", ""), ("6A68", ""), ("+f68", ""), ("", "")] {
    lines["beats"] = given
    if Match(lines)!.beats != read { print("the heart's line \(given) is read as \(Match(lines)!.beats)"); exit(1) }
}
for (given, read) in [("DA", "DA"), ("-A", "-A"), ("--", ""), ("X", ""), ("DADA", ""), ("d", "")] {
    lines["receives"] = given
    if Match(lines)!.receives != read { print("the courts \(given) are read as \(Match(lines)!.receives)"); exit(1) }
}

// left in the rain for an hour, and taken up again: what was read of the heart meanwhile is none of it, and what is read from then on goes on
// from where it stopped, whatever was tapped first
for first in ["a point", "who serves"] {
    var left = Match(Setup(), at: 1000)
    left.plays(at: 100000)
    left.heard([Match.Reading(at: 100000, beat: 96), Match.Reading(at: 105000, beat: 104)], at: 106000)
    _ = left.give(0, heart: 104, at: 106000)
    let again: Double = 106000 + 3600 * 1000
    let read = [(107000, 110), (900000, 70), (again - 1000, 88), (again + 4000, 120), (again + 9000, 130)].map { Match.Reading(at: $0.0, beat: $0.1) }
    if first == "who serves" { left.serves(1, at: again) } else { left.heard([], at: again); _ = left.give(1, heart: 88, at: again) }
    left.heard(read, at: again + 9000)
    _ = left.give(1, heart: 130, at: again + 9000)
    if left.beats != "6068" + "7882" || left.from != 100000 + 3600 * 1000 || left.when.last != 15 || Match(left.plain) != left { print("a match taken up again after an hour, with \(first): \(left.beats), \(left.when)"); exit(1) }
}
// what was changed taken back: neither the clock nor what was measured goes back with it
var kept = Match(Setup(), at: 1000)
kept.plays(at: 1000)
_ = kept.give(0, at: 31000)
var since = kept
since.serves(1, at: 31000 + 3600 * 1000)
since.measured(Measured(kcal: 40, heart: 120, peak: 140, metres: 300))
if since.at != 31000 + 3600 * 1000 { print("a workout that ends isn't somebody touching the match"); exit(1) }
since.court(until: 9000 * 1000, at: 31500 + 3600 * 1000)
let undone = kept.inPlace(of: since, at: 40000 + 3600 * 1000)
if undone.until != 9000 * 1000 { print("until when the court is theirs is turned back with a change"); exit(1) }
if undone.server != kept.server || undone.from != 1000 + 3600 * 1000 || undone.body?.kcal != 40 || undone.rev != since.rev + 1 || undone.at != 40000 + 3600 * 1000 { print("a change taken back"); exit(1) }
// one that is over taken up again two hours later goes on from where it stood, the wait no part of it; and Undo has it over as it was, for as long as it took
do {
    var done = Match(Setup(["format": ["sets": 1, "games": 4]]), at: 1000)
    done.plays(at: 1000)
    for n in 1...16 { _ = done.give(0, at: 1000 + Double(n) * 60000) }
    var on = done
    let gone: Double = 2 * 3600 * 1000
    let call = on.play(under: on.longer!, server: true, at: done.at + gone)
    if !done.isOver || on.isOver || on.score.sets.count != 1 || on.setup.format.sets != 3 || on.rev <= done.rev + 1000 || call.isEmpty { print("a set that becomes the first of three: \(on.plain)"); exit(1) }
    if on.from != (done.from ?? done.began)! + gone { print("the wait is part of how long it took: from \(on.from ?? 0)"); exit(1) }
    let over = done.inPlace(of: on, at: done.at + gone + 5000)
    if !over.isOver || over.rev != on.rev + 1 || over.from != done.from || over.at != done.at { print("taken up again by mistake: \(over.plain)"); exit(1) }
}
// ended by hand, it is closed aloud there and then, and not once it has been left, nor without a point, nor twice
if kept.closing(at: 31000 + Match.away).isEmpty || !kept.closing(at: 31001 + Match.away).isEmpty || !Match(Setup(), at: 1000).closing(at: 2000).isEmpty { print("an ending said too late, or of nothing"); exit(1) }
kept.end(at: 40000, retired: 0)
if !kept.closing(at: 41000).isEmpty || kept.canSettle { print("a match over is closed again"); exit(1) }
// play begins when Play is tapped, however long they knocked up after the toss, and a fault before they settled the last set is no part of it
var knocked = Match(Setup(), waits: .server, at: 1000)
knocked.toss(Toss(won: 0, serve: true), at: 2000)
knocked.plays(at: 2000 + 20 * 60000)
if knocked.from != 2000 + 20 * 60000 || knocked.at != 2000 + 20 * 60000 || knocked.waits != nil { print("play begun twenty minutes after the toss begins at \(knocked.from ?? 0)"); exit(1) }
_ = knocked.give(0, at: 2000 + 21 * 60000)
if knocked.when != [60] { print("a point a minute into play is at \(knocked.when)"); exit(1) }
// of two Set Scores in a row Undo takes back only the last, all of it
var twice = Match(Setup(), at: 1000)
twice.set(games: [6, 4], points: nil, at: 61000)
twice.set(games: [2, 1], points: [1, 0], at: 91000)
_ = twice.takeBack(at: 92000)
if twice.score.sets.count != 1 || twice.score.games != [0, 0] || !twice.canTakeBack { print("two Set Scores in a row are taken back as one"); exit(1) }
_ = twice.takeBack(at: 93000)
if !twice.won.isEmpty { print("a Set Score is taken back in part"); exit(1) }
var level = Match(Setup(), at: 1000)
for side in [0, 1] { for n in 0..<24 { _ = level.give(side, at: 2000 + Double(side * 24 + n) * 1000) } }
_ = level.fault(at: 60000)
if !level.second || !level.canSettle || level.settle(tiebreak: true, server: true, at: 61000).isEmpty || level.second { print("a fault before they settled how to finish goes with it"); exit(1) }

// two workouts of one match are one: 300 kcal at 140 and 100 at 120 is 135, and a piece with no heart rate changes none
let two = Measured(kcal: 300, heart: 140, peak: 171, metres: 2100).and(Measured(kcal: 100, heart: 120, peak: 150, metres: 700))
if two != Measured(kcal: 400, heart: 135, peak: 171, metres: 2800) || Measured(kcal: 9, heart: 0, peak: 0, metres: 5).and(Measured(kcal: 1, heart: 130, peak: 133, metres: 5)).heart != 130 {
    print("two workouts of one match"); exit(1)
}

// a match set up on iPhone: begun once, never over one in play, and only set up when it comes late
let asked = Start(["id": "2026-12-25T10:00:00.000Z", "at": 1000.0, "setup": ["kind": "doubles", "players": [["Ana", "Ben"], ["Cat", "Dan"]], "server": 0, "format": ["sets": 1]] as [String: Any]])!
if asked.setup.names != ["Ana & Ben", "Cat & Dan"] || asked.setup.format.sets != 1 { print("a match set up on iPhone is read as another"); exit(1) }
var said = ["id": "x", "at": 1000.0, "setup": ["kind": "doubles", "players": [["Ana", "Ben"], ["Cat", "Dan"]], "server": 0] as [String: Any]] as [String: Any]

// how it opens: who serves first, by the coin or by hand, and then play; said here, or on iPhone, all of it at once if it was away
var opened = Match(Start(said)!.setup, waits: .server, at: 1000)
if opened.asks != nil || Match(opened.plain) != opened { print("who serves first is asked before anything else"); exit(1) }
opened.toss(Toss(won: 0, serve: false), at: 2000)
if opened.waits != .play || opened.setup.server != 1 || opened.asks != 1 || Match(opened.plain) != opened { print("a toss, and which of the pair is still to be said"); exit(1) }
let tossed = opened
opened.servesFirst(1, 1, at: 3000)
if opened.waits != nil || opened.server != 1 || opened.score.serverNow != 1 || opened.from != 3000 || opened.toss?.won != 0 { print("play begins with whoever serves first"); exit(1) }
var again = tossed
again.unsaid(at: 4000)
if again.waits != .server || again.toss != nil { print("who serves first is said again"); exit(1) }
again.end(at: 5000)
if again.waits != nil { print("a match over waits for nothing"); exit(1) }
var one = Match(Start(["id": "y", "at": 1.0, "setup": ["kind": "singles", "players": [["Ana", ""], ["Ben", ""]], "server": 0] as [String: Any]])!.setup, waits: .server, at: 1000)
one.id = "y"
func opens(_ more: [String: Any]) -> Opens { Opens(["id": "y", "at": 9000.0].merging(more) { $1 })! }
if opens(["warm": true]).done(one) != one || !opens(["warm": true]).warm || !opens(["server": 1]).warm || opens([:]).warm { print("a warm-up ended on iPhone"); exit(1) }
let picked = opens(["server": 1]).done(one, at: 7000)
if picked.waits != nil || picked.setup.server != 1 || picked.from != 7000 { print("who serves first, said on iPhone"); exit(1) }
let flipped = opens(["warm": true, "toss": ["won": 1, "serve": true] as [String: Any]]).done(one, at: 7000)
if flipped.waits != .play || flipped.setup.server != 1 || flipped.from != nil { print("a toss made on iPhone"); exit(1) }
let away = opens(["toss": ["won": 1, "serve": false] as [String: Any], "play": true]).done(one, at: 8000)
if away.waits != nil || away.setup.server != 0 || away.from != 8000 { print("a toss and play, heard of at once"); exit(1) }
if opens(["server": 0]).done(picked) != picked || Opens(["id": "z", "at": 1.0, "server": 0])!.done(one) != one || Opens(nil) != nil || Opens(["id": "y"]) != nil { print("a match in play, or another, opened again"); exit(1) }
let before = "2026-12-25T09:59:59.999Z"
let told: [(Start.What, Start.What)] = [
    (asked.what(now: 2000, last: "", playing: false), .begin), (asked.what(now: 2000, last: before, playing: false), .begin),
    (asked.what(now: 2000, last: asked.id, playing: false), .leave), (asked.what(now: 2000, last: asked.id, playing: true), .leave),
    (asked.what(now: 2000, last: "2026-12-25T10:00:00.001Z", playing: false), .leave), (asked.what(now: 2000, last: before, playing: true), .refuse),
    (asked.what(now: 1000 + Start.fresh, last: before, playing: false), .setUp),
]
for (n, (got, want)) in told.enumerated() where got != want { print("a match set up on iPhone, case \(n + 1): \(got), not \(want)"); exit(1) }
// its rules changed on iPhone, as they come: the court as it was, booked for later, or not any more; and one that is over, to be played on
do {
    let plain: [String: Any] = ["id": "2026-12-31T18:00:00.000Z", "at": 1798740000123.0, "format": ["sets": 3, "games": 4, "final": "tiebreak", "deciding": true, "timed": true, "warm": false] as [String: Any]]
    let as_ = NewRules(plain)!
    if as_.format.sets != 3 || as_.format.games != 4 || !as_.format.finalTiebreak || !as_.format.deciding || !as_.format.timed || as_.until != nil || as_.match != nil || as_.refusal != "2026-12-31T18:00:00.000Z 1798740000123" { print("new rules read as \(as_)"); exit(1) }
    guard case .some(.none) = NewRules(plain.merging(["until": 0]) { $1 })!.until, case .some(.some(5000)) = NewRules(plain.merging(["until": 5000.0]) { $1 })!.until else { print("the court's time among new rules"); exit(1) }
    var over = Match(Setup(["format": ["sets": 1, "games": 4]]), at: 1000)
    over.id = "2026-12-31T18:00:00.000Z"
    if NewRules(plain.merging(["match": over.plain]) { $1 })!.match != nil { print("a match without a point is played on"); exit(1) }
    for n in 1...16 { _ = over.give(0, at: 1000 + Double(n) * 60000) }
    if NewRules(plain.merging(["match": over.plain]) { $1 })!.match?.won != over.won || NewRules(plain.merging(["id": "z", "match": over.plain]) { $1 })!.match != nil || NewRules(["id": "z", "at": 1.0]) != nil || NewRules(nil) != nil { print("a finished match among new rules"); exit(1) }
}
if Start(nil) != nil || Start(["id": "", "at": 1, "setup": [:] as [String: Any]]) != nil || Start(["id": "x", "at": 1]) != nil { print("a match without its setup is begun"); exit(1) }

// a warm-up as long as was asked for on iPhone, five minutes where nothing is said of it, as an app from before 1.5.0 (20) doesn't
for (told, minutes) in [(nil, 5), (1, 1), (12, 12), (20, 20), (0, 5), (21, 5)] as [(Int?, Int)] {
    var format: [String: Any] = ["sets": 1, "warm": true]
    if let told { format["warmFor"] = told }
    let warms = Start(["id": "w", "at": 1.0, "setup": ["kind": "singles", "format": format] as [String: Any]] as [String: Any])!.setup
    if !warms.format.warm || warms.format.warmFor != minutes || Setup(warms.plain) != warms || ((warms.plain["format"] as! [String: Any])["warmFor"] as? Int ?? 5) != minutes { print("a warm-up of \(told.map { "\($0)" } ?? "no") minutes"); exit(1) }
}
if asked.until != nil { print("a court nobody booked"); exit(1) }
said["until"] = 9000.0
if Start(said)?.until != 9000 { print("the court's time chosen on iPhone is lost"); exit(1) }
// the times a court can be booked to, and the one chosen, kept with the match
let quarters = Match.courtTimes(1_798_000_000_000)
if quarters.map({ "\(Int($0))" }).joined(separator: ",") != CommandLine.arguments[4] { print("the times a court can be booked to: \(quarters)"); exit(1) }
var booked = Match(Start(said)!.setup)
booked.court(until: quarters[1], at: 5000)
if booked.until != quarters[1] || Match(booked.plain) != booked || booked.at != 5000 { print("the court's time, kept with the match"); exit(1) }
if [10, 5, 0].map({ Calls.words(Calls.courtLeft($0)) }) != ["Ten minutes remaining.", "Five minutes remaining.", "Time."] { print("the court's time as it is called"); exit(1) }

// a match ended on iPhone ends here, unless it has gone on since, is over, or is another
var stood = Match(["id": "2026-12-26T09:00:00.000Z", "at": 5000.0, "rev": 3, "won": "010", "when": [Int](), "setup": ["kind": "singles", "players": [["Ana", ""], ["Ben", ""]], "server": 0] as [String: Any]] as [String: Any])!
func ended(_ id: String, _ at: Double) -> Ended { Ended(["id": id, "at": at])! }
if !ended(stood.id, 6000).ends(stood) || !ended(stood.id, 5000).ends(stood) || ended(stood.id, 4000).ends(stood) || ended("x", 6000).ends(stood) || ended(stood.id, 6000).ends(nil) { print("a match ended on iPhone"); exit(1) }
stood.end(at: stood.at)
if stood.winner != nil { print("a match only stopped has a winner"); exit(1) }
var hurt = Match(["id": "x", "at": 5000.0, "won": "010", "when": [Int](), "setup": ["kind": "singles", "players": [["Ana", ""], ["Ben", ""]], "server": 0] as [String: Any]] as [String: Any])!
hurt.end(at: 6000, retired: 0)
if hurt.winner != 1 || hurt.result != "Ben beat Ana 0–0, retired" || Match(hurt.plain) != hurt { print("a side that couldn’t go on: \(hurt.result)"); exit(1) }
if stood.at != 5000 || stood.rev != 4 || !stood.isOver || ended(stood.id, 6000).ends(stood) { print("a match ended on iPhone, once it is over"); exit(1) }
if Ended(["id": "x", "at": 1, "retired": 1])?.retired != 1 || Ended(["id": "x", "at": 1])?.retired != nil || Ended(["id": "x", "at": 1, "retired": 5])?.retired != nil { print("who couldn't go on, said on iPhone"); exit(1) }
if Ended(nil) != nil || Ended(["id": "", "at": 1]) != nil || Ended(["id": "x"]) != nil { print("an ending without its match"); exit(1) }

// a sentence of the players' own goes by the same name here
if Line(own: "Ana & Ben lead one set to love.", ["sets_1_0"]).ids.joined(separator: " ") != CommandLine.arguments[2] { print("a sentence's recording goes by another name here"); exit(1) }

// the coin: the same letters on it, and the same flight
let coin = try! JSONSerialization.jsonObject(with: FileManager.default.contents(atPath: CommandLine.arguments[3])!) as! [String: Any]
for one in coin["letters"] as! [[String: Any]] {
    let got = Coin.letters(one["players"] as! [[String]], doubles: one["doubles"] as! Bool), want = one["letters"] as! [String]
    if got != want { fail("the coin's letters: \(got), not \(want)") }
}
for one in coin["flight"] as! [[String: Any]] {
    let from = (one["from"] as! NSNumber).intValue, t = (one["t"] as! NSNumber).doubleValue
    let o = Coin.flick(t, from: from, to: (one["to"] as! NSNumber).intValue), p = Coin.pose(turned: o.turned, lean: o.lean, side: from)
    for (got, want) in [(o.all, one["at"]), (p.u + p.v + p.n, one["pose"])] {
        for (a, b) in zip(got, (want as! [NSNumber]).map { $0.doubleValue }) where abs(a - b) > 0.02 { fail("the coin at \(t): \(got), not \(want!)") }
    }
}

print("\(list.count) matches, \(points) points: the Watch and the iPhone agree")
