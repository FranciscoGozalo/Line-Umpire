// A match as it is kept, on the Watch and the iPhone alike: the twin of src/core/match.js, which sets the format out.
// Only who won each point is kept; the score is worked out again from them, so taking a point back is dropping the last.

import Foundation

struct Setup: Equatable {
    var doubles = false
    var players = [["", ""], ["", ""]]
    var server = 0
    var format = Format()

    static func clean(_ name: String) -> String {
        let one = name.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
        return String(one.prefix(20)).trimmingCharacters(in: .whitespaces)
    }

    private func pair(_ side: Int, _ join: String) -> String {
        doubles ? players[side].filter { !$0.isEmpty }.joined(separator: join) : players[side][0]
    }

    /// Each side's name as it is written ("Ana & Ben"), "" where none is typed.
    var names: [String] { [pair(0, " & "), pair(1, " & ")] }
    /// As the umpire says it ("Ana and Ben").
    var spoken: [String] { [pair(0, " and "), pair(1, " and ")] }
    /// On the screen, a side with no name is You (Us in doubles) or Them.
    var labels: [String] { [names[0].isEmpty ? (doubles ? "Us" : "You") : names[0], names[1].isEmpty ? "Them" : names[1]] }

    var formatWords: String {
        var out = [format.sets == 1 ? "One set" : "Best of three"]
        if format.finalTiebreak && format.sets != 1 { out.append("match tie-break") }
        if format.deciding { out.append("deciding point") }
        return out.joined(separator: " · ")
    }

    init() {}

    init(_ dict: [String: Any]) {
        doubles = dict["kind"] as? String == "doubles"
        let given = dict["players"] as? [Any] ?? []
        players = [0, 1].map { side in
            let two = side < given.count ? given[side] as? [Any] ?? [] : []
            return [0, 1].map { $0 < two.count ? Setup.clean(two[$0] as? String ?? "") : "" }
        }
        server = (dict["server"] as? NSNumber)?.intValue == 1 ? 1 : 0
        let f = dict["format"] as? [String: Any] ?? [:]
        format.sets = (f["sets"] as? NSNumber)?.intValue == 1 ? 1 : 3
        format.finalTiebreak = format.sets != 1 && f["final"] as? String == "tiebreak"
        format.deciding = (f["deciding"] as? NSNumber)?.boolValue ?? false
    }

    var plain: [String: Any] {
        ["kind": doubles ? "doubles" : "singles", "players": players, "server": server,
         "format": ["sets": format.sets, "final": format.finalTiebreak ? "tiebreak" : "set", "deciding": format.deciding] as [String: Any]]
    }
}

struct Match: Equatable {
    var id: String
    var rev = 1
    var at: Double
    var setup: Setup
    private(set) var won: String
    var ended: Double? = nil
    private(set) var score: Score

    private static func play(_ setup: Setup, _ won: String) -> Score {
        var s = Score(server: setup.server, format: setup.format)
        for ch in won { _ = s.point(ch == "1" ? 1 : 0) }
        return s
    }

    static func now() -> Double { (Date().timeIntervalSince1970 * 1000).rounded() }

    init(_ setup: Setup, at time: Double = Match.now()) {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        id = f.string(from: Date(timeIntervalSince1970: time / 1000))
        at = time
        self.setup = setup
        won = ""
        score = Match.play(setup, "")
    }

    /// A match as it was kept or sent; nil if it isn't one.
    init?(_ dict: [String: Any]?) {
        guard let dict, let id = dict["id"] as? String, !id.isEmpty, let won = dict["won"] as? String,
              won.allSatisfy({ $0 == "0" || $0 == "1" }), let setup = dict["setup"] as? [String: Any] else { return nil }
        self.id = id
        rev = max(1, (dict["rev"] as? NSNumber)?.intValue ?? 1)
        at = (dict["at"] as? NSNumber)?.doubleValue ?? 0
        self.setup = Setup(setup)
        self.won = won
        if let e = (dict["ended"] as? NSNumber)?.doubleValue, e > 0 { ended = e }
        score = Match.play(self.setup, won)
    }

    /// For keeping and for sending: plain values, nothing null.
    var plain: [String: Any] {
        var out: [String: Any] = ["v": 2, "id": id, "rev": rev, "at": at, "setup": setup.plain, "won": won]
        if let ended { out["ended"] = ended }
        return out
    }

    var isOver: Bool { score.over || ended != nil }
    var canTakeBack: Bool { ended == nil && !won.isEmpty }
    func who(_ recorded: [Bool]) -> Who { Who(setup.names, recorded: recorded) }

    private mutating func changed(_ time: Double) {
        rev += 1
        at = time
    }

    /// Each of these answers with what the umpire says of it ([] for nothing).
    mutating func give(_ side: Int, _ recorded: [Bool], ends: Bool = true, at time: Double = Match.now()) -> [Line] {
        guard !isOver, side == 0 || side == 1 else { return [] }
        let events = score.point(side)
        won.append(side == 1 ? "1" : "0")
        changed(time)
        return Calls.announce(score, events, who(recorded), ends: ends)
    }

    mutating func takeBack(_ recorded: [Bool], at time: Double = Match.now()) -> [Line] {
        guard canTakeBack else { return [] }
        won.removeLast()
        score = Match.play(setup, won)
        changed(time)
        return Calls.correction(score, who(recorded))
    }

    /// The other side serves: for a match set up the wrong way round. The points stay as they are.
    mutating func changeServer(at time: Double = Match.now()) {
        guard !isOver else { return }
        setup.server = 1 - setup.server
        score = Match.play(setup, won)
        changed(time)
    }

    mutating func end(at time: Double = Match.now()) {
        guard !isOver else { return }
        ended = time
        changed(time)
    }

    /// Of two copies, the one to keep: the match begun later, and of one match the one changed more, then later.
    static func newer(_ a: Match?, _ b: Match?) -> Match? {
        guard let a else { return b }
        guard let b else { return a }
        if a.id != b.id { return a.id > b.id ? a : b }
        if a.rev != b.rev { return a.rev > b.rev ? a : b }
        return b.at > a.at ? b : a
    }

    /// The sets, from a side: "6–4 3–6 10–7".
    func sets(from side: Int) -> String {
        var shown = score.sets.map { $0.shown }
        if !score.over { shown.append(score.shownGames ?? score.points) }
        return shown.map { "\($0[side])–\($0[1 - side])" }.joined(separator: " ")
    }

    /// The match in a line, as src/core/match.js's resultOf has it: "Ana beat Ben 6–4 3–6 10–7".
    var result: String {
        let us = setup.names[0], them = setup.names[1]
        guard let w = score.winner else { return "\(setup.labels[0]) v \(setup.labels[1]) \(sets(from: 0)), not finished" }
        if !us.isEmpty && !them.isEmpty { return "\(setup.names[w]) beat \(setup.names[1 - w]) \(sets(from: w))" }
        if !us.isEmpty { return "\(us) \(w == 0 ? "won" : "lost") \(sets(from: 0))" }
        if !them.isEmpty { return "\(w == 0 ? "Beat" : "Lost to") \(them) \(sets(from: 0))" }
        return "\(w == 0 ? "Won" : "Lost") \(sets(from: 0))"
    }
}
