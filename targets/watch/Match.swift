// A match as it is kept: the twin of src/core/match.js, which sets the format out. Only who won each point is kept, and
// when; the score is worked out again from them, so taking a point back is dropping the last. Matches are played here on
// the Watch alone: iPhone is sent each to show it, and to make its reel once it is over.

import Foundation

/// How a player is named in play, the twin of src/core/naming.js (Francisco, 27 December 2026: "there's no need to keep repeating a
/// players full name. If same player names use first name and initial"): "Morag"; "Sam L" and "Sam O" where two in the match are Sam,
/// more of the surname while they would still be the same, and the whole name where nothing shorter tells them apart.
enum Naming {
    private static func words(_ name: String) -> [String] { name.split(separator: " ").map(String.init) }

    /// "Sam", "Sam L", "Sam Le"… then "Sam Lee": the first name and `n` letters of the last, whole once it has them all.
    static func firstAnd(_ name: String, _ n: Int) -> String {
        let all = words(name)
        guard all.count > 1, n > 0 else { return all.first ?? "" }
        let last = all[all.count - 1]
        return all[0] + " " + (n >= last.count ? last : String(last.prefix(n)))
    }

    static func inPlay(_ players: [[String]]) -> [[String]] {
        var all: [String] = []
        for n in players.flatMap({ $0 }) where !n.isEmpty && !all.contains(where: { $0.lowercased() == n.lowercased() }) { all.append(n) }
        var said: [String: String] = [:]
        for n in all where said[n.lowercased()] == nil {
            let first = (words(n).first ?? "").lowercased()
            let group = all.filter { (words($0).first ?? "").lowercased() == first }
            var out = group.count < 2 ? [words(n).first ?? ""] : group
            if group.count > 1 {
                for k in [1, 2, 3, 99] {
                    let tried = group.map { firstAnd($0, k) }
                    if Set(tried.map { $0.lowercased() }).count == group.count { out = tried; break }
                }
            }
            for (i, x) in group.enumerated() { said[x.lowercased()] = out[i] }
        }
        return players.map { pair in pair.map { $0.isEmpty ? $0 : said[$0.lowercased()] ?? $0 } }
    }
}

struct Setup: Equatable {
    var doubles = false
    var players = [["", ""], ["", ""]]
    var server = 0
    var format = Format()

    /// Played the same way, with nobody in it yet but whoever wears it, where that is known: what a new match starts from (src/core/setup.js afresh).
    func afresh(_ you: String = "") -> Setup {
        var next = self
        next.players = [[you, ""], ["", ""]]
        next.server = 0
        return next
    }

    /// A whole name, as it is kept: sixty letters, which is room to spare.
    static func clean(_ name: String) -> String {
        let one = name.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
        return String(one.prefix(60)).trimmingCharacters(in: .whitespaces)
    }

    /// Whoever plays as they are named in play: by the first name, with as little of the surname as tells apart two who share it.
    /// `players` keeps the whole names, which is who they are.
    var short: [[String]] { Naming.inPlay(players) }

    private func pair(_ side: Int, _ join: String) -> String {
        doubles ? short[side].filter { !$0.isEmpty }.joined(separator: join) : short[side][0]
    }

    /// Each side's name as it is written ("Ana & Ben"), "" where none is typed.
    var names: [String] { [pair(0, " & "), pair(1, " & ")] }
    /// A pair whose two can be told apart, so that the server can be asked for and kept by name.
    func isPair(_ side: Int) -> Bool { doubles && !players[side][0].isEmpty && !players[side][1].isEmpty && players[side][0] != players[side][1] }
    /// On the screen, a side with no name is You (Us in doubles) or Them.
    var labels: [String] { [names[0].isEmpty ? (doubles ? "Us" : "You") : names[0], names[1].isEmpty ? "Them" : names[1]] }

    var formatWords: String {
        var out = [format.sets != 1 ? (format.games == 4 ? "Best of three short sets" : "Best of three")
            : format.games == 0 ? "Match tie-break" : format.games == 4 ? "One short set" : format.games == 8 ? "Pro set" : "One set"]
        if format.finalTiebreak && format.sets != 1 { out.append("match tie-break") }
        if format.deciding && format.games > 0 { out.append("sudden-death deuce") }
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
        if let games = (f["games"] as? NSNumber)?.intValue, games == 4 || (format.sets == 1 && (games == 8 || games == 0)) { format.games = games }
        format.finalTiebreak = format.sets != 1 && f["final"] as? String == "tiebreak"
        // a match tie-break on its own has no deuce, and nobody sits down in it
        format.deciding = format.games > 0 && (f["deciding"] as? NSNumber)?.boolValue ?? false
        format.timed = format.games > 0 && (f["timed"] as? NSNumber)?.boolValue ?? false
        format.warm = (f["warm"] as? NSNumber)?.boolValue ?? false
        if let minutes = (f["warmFor"] as? NSNumber)?.intValue, Format.warmUps.contains(minutes) { format.warmFor = minutes }
    }

    var plain: [String: Any] {
        var f: [String: Any] = ["sets": format.sets, "games": format.games, "final": format.finalTiebreak ? "tiebreak" : "set", "deciding": format.deciding, "timed": format.timed, "warm": format.warm]
        if format.warmFor != Format.warmUsual { f["warmFor"] = format.warmFor }
        return ["kind": doubles ? "doubles" : "singles", "players": players, "server": server, "format": f]
    }
}

/// Who won the coin toss, and whether they chose to serve.
struct Toss: Equatable {
    var won: Int
    var serve: Bool
    /// The side that serves first.
    var server: Int { serve ? won : 1 - won }

    init(won: Int, serve: Bool) {
        self.won = won
        self.serve = serve
    }
    init?(_ dict: [String: Any]?) {
        guard let dict, let side = (dict["won"] as? NSNumber)?.intValue, side == 0 || side == 1 else { return nil }
        self.init(won: side, serve: (dict["serve"] as? NSNumber)?.boolValue ?? true)
    }
}

/// What the Watch measured of its wearer during the match, when it ran as a workout.
struct Measured: Equatable {
    var kcal = 0, heart = 0, peak = 0, metres = 0
    var isEmpty: Bool { kcal == 0 && heart == 0 && metres == 0 }

    /// Two workouts of one match, as it was left and taken up again: the calories say how much of it each was.
    func and(_ more: Measured) -> Measured {
        let mine = heart > 0 ? max(kcal, 1) : 0, theirs = more.heart > 0 ? max(more.kcal, 1) : 0
        let beats = mine + theirs == 0 ? 0 : Int((Double(heart * mine + more.heart * theirs) / Double(mine + theirs)).rounded())
        return Measured(kcal: kcal + more.kcal, heart: beats, peak: max(peak, more.peak), metres: metres + more.metres)
    }
}

/// How a point was won, said by holding the winner's half rather than tapping it.
enum Shot: Int {
    case winner = 1, ace = 2
    var words: String { self == .ace ? "Ace" : "Winner" }
}

/// The half of the court somebody receives in, in doubles: the deuce court is on their right as they face the net, the ad court on their left.
enum Court: Character, CaseIterable {
    case ad = "A", deuce = "D"
    var words: String { self == .ad ? "Ad" : "Deuce" }
    var side: String { self == .ad ? "Left" : "Right" }
}

struct Match: Equatable {
    var id: String
    var rev = 1
    var at: Double
    /// When play began (ms), after the warm-up and the toss: how long the match was, and when each point came, is counted from there.
    private(set) var from: Double? = nil
    /// What it waits for before its first point: for somebody to say who serves first, by the coin or by hand (Francisco, 27 December
    /// 2026: "Shouldn't toss a coin be part of the match itself?"; "Warm up is before toss"); then, after a toss, for the players to be in their places.
    enum Wait: String { case server, play }
    private(set) var waits: Wait? = nil
    var setup: Setup
    private(set) var won: String
    /// When each point was given, in seconds from the start of play; empty when it isn't known for all of them.
    private(set) var when: [Int]
    /// How many serves missed before each point, "0102…", a 2 being a double fault; empty when it isn't known for all.
    private(set) var faults = ""
    /// How each point was won, where the winner's half was held for it: "0201…", a Shot's number each, 0 with nothing said;
    /// empty when it isn't known for all.
    private(set) var shots = ""
    /// The wearer's heart rate as each point was given, 0 where none had been measured; empty when it isn't known for all.
    private(set) var pulse: [Int] = []
    /// Which points nobody saw, put in by Set Score so that the score comes right: "0001111…", a 1 for each; empty where there is none.
    private(set) var filled = ""
    /// The point now being played is on a second serve.
    private(set) var second = false
    /// In doubles, which of each pair serves first, set by set: "01" is side 0's first player and side 1's second, "-" one
    /// nobody has said. A set nobody has said anything of goes as the one before it.
    private(set) var order = ""
    /// In doubles, the court the wearer receives in, set by set: "DA" is the deuce court in the first and the ad court in the second,
    /// "-" a set nobody has said it of. A pair keeps to its courts for a set, and may change them as the next begins.
    private(set) var receives = ""
    /// The wearer's heart rate all through the match, two hexadecimal digits for every five seconds from the start of play, "00" where
    /// there was none; empty when it wasn't measured. Theirs alone: iPhone sends it nowhere (src/core/sync.js bare).
    private(set) var beats = ""
    private(set) var toss: Toss? = nil
    private(set) var body: Measured? = nil
    var ended: Double? = nil
    /// The side that couldn't go on in a match so ended: the other has won it.
    private(set) var retired: Int? = nil
    /// The court is booked until then (ms).
    private(set) var until: Double? = nil
    /// The rest the last point is followed by, in seconds (Score.rest): for whoever has just given it, and not kept.
    private(set) var rest = 0
    /// When it was last taken up again after a wait (takenUp): nothing read of the heart before then is of the match. Not kept, and two matches
    /// that differ in nothing else are the same.
    private var resumed = Moment()
    private struct Moment: Equatable {
        var at: Double = 0
        static func == (_: Moment, _: Moment) -> Bool { true }
    }
    /// How it was played before its rules were changed as it went (playUnder); setup.format is how it is played now.
    private(set) var earlier: [Span] = []
    private(set) var score: Score

    private static func play(_ setup: Setup, _ won: String, _ earlier: [Span] = []) -> Score {
        var s = Score(server: setup.server, format: setup.format, earlier: earlier)
        for ch in won { _ = s.point(ch == "1" ? 1 : 0) }
        return s
    }

    static func now() -> Double { (Date().timeIntervalSince1970 * 1000).rounded() }

    /// FNV-1a of a text, as src/core/names.js fnv has it.
    static func fnv(_ text: String) -> UInt32 {
        var h: UInt32 = 0x811c9dc5
        for byte in text.utf8 { h = (h ^ UInt32(byte)) &* 0x01000193 }
        return h
    }

    init(_ setup: Setup, waits: Wait? = nil, at time: Double = Match.now()) {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        id = f.string(from: Date(timeIntervalSince1970: time / 1000))
        at = time
        self.setup = setup
        won = ""
        when = []
        self.waits = waits
        score = Match.play(setup, "")
    }

    /// A match as it was kept or sent; nil if it isn't one.
    init?(_ dict: [String: Any]?) {
        guard let dict, let id = dict["id"] as? String, !id.isEmpty, let won = dict["won"] as? String,
              won.allSatisfy({ $0 == "0" || $0 == "1" }), let setup = dict["setup"] as? [String: Any] else { return nil }
        self.id = id
        rev = max(1, (dict["rev"] as? NSNumber)?.intValue ?? 1)
        at = (dict["at"] as? NSNumber)?.doubleValue ?? 0
        if let play = (dict["from"] as? NSNumber)?.doubleValue, play > 0 { from = play }
        self.setup = Setup(setup)
        self.won = won
        let times = (dict["when"] as? [NSNumber] ?? []).map { max(0, $0.intValue) }
        when = times.count == won.count ? times : []
        let missed = dict["faults"] as? String ?? ""
        faults = missed.count == won.count && missed.allSatisfy { "012".contains($0) } ? missed : ""
        let held = dict["shots"] as? String ?? ""
        shots = held.count == won.count && held.allSatisfy { "012".contains($0) } ? held : ""
        let beats = (dict["pulse"] as? [NSNumber] ?? []).map { Match.beat($0.intValue) }
        pulse = beats.count == won.count ? beats : []
        let unseen = dict["filled"] as? String ?? ""
        filled = unseen.count == won.count && unseen.allSatisfy { "01".contains($0) } && unseen.contains("1") ? unseen : ""
        second = (dict["second"] as? NSNumber)?.boolValue ?? false
        let said = dict["order"] as? String ?? ""
        order = said.count % 2 == 0 && said.count <= 6 && said.allSatisfy { "01-".contains($0) } ? said : ""
        let courts = dict["receives"] as? String ?? ""
        receives = courts.count <= 3 && courts.allSatisfy { "DA-".contains($0) } && courts.contains(where: { $0 != "-" }) ? courts : ""
        self.beats = Match.line(of: Match.readings(dict["beats"] as? String ?? ""))
        toss = Toss(dict["toss"] as? [String: Any])
        if let b = dict["body"] as? [String: Any] {
            func count(_ key: String) -> Int { max(0, (b[key] as? NSNumber)?.intValue ?? 0) }
            let read = Measured(kcal: count("kcal"), heart: count("heart"), peak: count("peak"), metres: count("metres"))
            if !read.isEmpty { body = read }
        }
        if let e = (dict["ended"] as? NSNumber)?.doubleValue, e > 0 {
            ended = e
            if let side = (dict["retired"] as? NSNumber)?.intValue, side == 0 || side == 1 { retired = side }
        }
        if let booked = (dict["until"] as? NSNumber)?.doubleValue, booked > 0 { until = booked }
        if won.isEmpty, ended == nil { waits = Wait(rawValue: dict["waits"] as? String ?? "") }
        earlier = Match.ruled((dict["earlier"] as? [[String: Any]] ?? []).map { Span(to: ($0["to"] as? NSNumber)?.intValue ?? 0, rule: Rule($0["format"] as? [String: Any] ?? [:])) }, Rule(self.setup.format), won.count)
        score = Match.play(self.setup, won, earlier)
    }

    /// For keeping and for sending: plain values, nothing null.
    var plain: [String: Any] {
        var out: [String: Any] = ["v": 2, "id": id, "rev": rev, "at": at, "setup": setup.plain, "won": won, "when": when, "faults": faults, "shots": shots, "pulse": pulse, "filled": filled, "second": second, "order": order]
        // left out where there is nothing to say, so that a match without them is the match it always was
        if !receives.isEmpty { out["receives"] = receives }
        if !beats.isEmpty { out["beats"] = beats }
        if !earlier.isEmpty { out["earlier"] = earlier.map { ["to": $0.to, "format": $0.rule.plain] as [String: Any] } }
        if let toss { out["toss"] = ["won": toss.won, "serve": toss.serve] as [String: Any] }
        if let body { out["body"] = ["kcal": body.kcal, "heart": body.heart, "peak": body.peak, "metres": body.metres] }
        if let ended { out["ended"] = ended }
        if let retired { out["retired"] = retired }
        if let from { out["from"] = from }
        if let waits { out["waits"] = waits.rawValue }
        if let until { out["until"] = until }
        return out
    }

    var isOver: Bool { score.over || ended != nil }
    /// Who won, by the score or because the other side couldn't go on; nil for one being played or not finished.
    var winner: Int? { score.winner ?? (ended == nil ? nil : retired.map { 1 - $0 }) }
    var canTakeBack: Bool { ended == nil && (second || !won.isEmpty) }
    var who: Who { Who(names: setup.names) }

    private var begins: Int { Int(Match.fnv(id) % 12) }
    /// Which wording a call has: a match starts on any of twelve, and it turns with every game (match.js wayOf).
    var way: Int { begins + score.games[0] + score.games[1] + score.sets.reduce(0) { $0 + ($1.match ? 1 : $1.games[0] + $1.games[1]) } }
    func opening() -> [Line] { Calls.opening(score, serving, way: begins) }
    /// Its warm-up as it starts, and once it is over.
    var warming: [Line] { Calls.warmUp(way: begins) }
    var warmed: [Line] { Calls.warmedUp(way: begins) }
    func said() -> [Line] { Calls.say(score, who, way: way, server: serving) }
    /// With 30 seconds of a change of ends to go: "Time. Priya to serve."
    func time(server: Bool) -> [Line] { Calls.time(server ? serving : nil, way: way) }

    // MARK: Who serves

    /// Which of a side serves first in the set being played; nil where nobody has said.
    private func first(_ side: Int) -> Int? {
        let all = Array(order)
        for set in stride(from: score.sets.count, through: 0, by: -1) where 2 * set + side < all.count {
            if let one = all[2 * set + side].wholeNumberValue { return one }
        }
        return nil
    }

    /// Which of the pair serving serves now, 0 or 1; nil in singles, for a pair without its names, and until it has been
    /// said. A pair serves its games in turn, all set, tie-break and all.
    var server: Int? {
        let turn = score.turnNow
        guard !score.over, setup.isPair(turn.side), let first = first(turn.side) else { return nil }
        return (first + turn.n) % 2
    }

    /// Whether whoever wears the Watch serves the point about to be played. In doubles their partner's serve isn't theirs, and until it is known
    /// which of the two it is, it may be them.
    var youServe: Bool { !isOver && score.turnNow.side == 0 && server != 1 }

    /// The side whose server has to be asked for before the next point: once for each pair, as its first game begins.
    var asks: Int? { !isOver && waits != .server && setup.isPair(score.turnNow.side) && server == nil ? score.turnNow.side : nil }

    /// "Priya to serve.": the player's own name, or the side's where that is all there is; nil while it has to be asked, and
    /// for a side with no name.
    private var serving: Line? {
        let side = score.turnNow.side
        if server == nil && setup.isPair(side) { return nil }
        // as the match begins it is only ever "Priya to serve."
        return Calls.toServe(server.map { setup.short[side][$0] } ?? setup.names[side], way: won.isEmpty ? 0 : way)
    }

    /// Says who serves now, a side and which of its two (nil in singles): the answer to asks, and Change Server, which may
    /// turn the match round to the other side too. The points stay as they are.
    mutating func serves(_ side: Int, _ player: Int? = nil, at time: Double = Match.now()) {
        guard !isOver else { return }
        if side != score.turnNow.side {
            setup.server = 1 - setup.server
            score = Match.play(setup, won, earlier)
        }
        changed(time)
        guard let player, setup.isPair(side) else { return }
        var all = Array(order)
        while all.count < 2 * (score.sets.count + 1) { all.append("-") }
        all[2 * score.sets.count + side] = (player + score.turnNow.n) % 2 == 0 ? "0" : "1"
        order = String(all)
    }

    /// The answer to asks, said: before the first point as the match begins, later as that pair's first game does.
    func answered(server: Bool) -> [Line] {
        won.isEmpty ? opening() : [server ? serving : nil].compactMap { $0 }
    }

    // MARK: Where the wearer receives

    /// The court they receive in, in a set (0, 1 or 2); nil where it hasn't been said.
    func receives(in set: Int) -> Court? {
        let all = Array(receives)
        return set < all.count ? Court(rawValue: all[set]) : nil
    }
    /// The court they had last, in the set being played or the latest before it that it was said of: what is marked when it is asked again.
    var receivedLast: Court? {
        for set in stride(from: score.sets.count, through: 0, by: -1) { if let court = receives(in: set) { return court } }
        return nil
    }
    /// Whether it has to be asked before the next point: as their pair receives for the first time in a set, once it is known who serves.
    var asksCourt: Bool {
        setup.doubles && !isOver && waits == nil && asks == nil && score.turnNow.side == 1 && receives(in: score.sets.count) == nil
    }
    /// The answer, and what the row under the court changes: the court they receive in for the set being played.
    mutating func takes(_ court: Court, at time: Double = Match.now()) {
        guard setup.doubles, !isOver, receives(in: score.sets.count) != court else { return }
        var all = Array(receives)
        while all.count <= score.sets.count { all.append("-") }
        all[score.sets.count] = court.rawValue
        receives = String(all)
        changed(time)
    }

    // MARK: The heart, all through

    /// A heart rate and when it was read (ms).
    struct Reading: Equatable { var at: Double, beat: Int }
    /// Seconds from one kept to the next, and the four hours after which no more are (match.js BEAT_EVERY, beatsOf).
    private static let every: Double = 5, most = 4 * 3600 / 5

    private static func readings(_ line: String) -> [Int] {
        let all = Array(line.utf8)
        guard all.count % 2 == 0, all.count <= 2 * most, all.allSatisfy({ (0x30...0x39).contains($0) || (0x61...0x66).contains($0) }) else { return [] }
        func digit(_ i: Int) -> Int { Int(all[i]) - (all[i] < 0x61 ? 0x30 : 0x61 - 10) }
        return stride(from: 0, to: all.count, by: 2).map { digit($0) * 16 + digit($0 + 1) }
    }
    private static func line(of all: [Int]) -> String {
        all.contains { $0 > 0 } ? all.map { ($0 < 16 ? "0" : "") + String($0, radix: 16) }.joined() : ""
    }

    /// What was read of the heart since the last point, kept in its place. It is only ever kept with something else (a point, a fault), so
    /// that it costs no writing and no sending of its own.
    mutating func heard(_ read: [Reading], at time: Double = Match.now()) {
        takenUp(time)
        guard !read.isEmpty, let start = from ?? began else { return }
        var all = Match.readings(beats)
        for one in read where one.at >= resumed.at {
            let place = Int(((one.at - start) / 1000 / Match.every).rounded(.down)), beat = Match.beat(one.beat)
            guard beat > 0, place >= 0, place < Match.most else { continue }
            while all.count <= place { all.append(0) }
            all[place] = beat
        }
        beats = Match.line(of: all)
    }

    // MARK: Before the first point

    /// The toss: whoever won it chose to serve, or not. Play begins once they are in their places.
    mutating func toss(_ made: Toss, at time: Double = Match.now()) {
        guard waits == .server else { return }
        toss = made
        setup.server = made.server
        score = Match.play(setup, won, earlier)
        waits = .play
        changed(time)
    }

    /// Whoever serves first, said by hand, or after a toss which of the pair: play begins, unless it is still to be said which of them.
    mutating func servesFirst(_ side: Int, _ player: Int? = nil, at time: Double = Match.now()) {
        guard waits != nil else { return }
        serves(side, player, at: time)
        waits = .play
        if asks == nil { plays(at: time) }
    }

    /// It is to be said again who serves first.
    mutating func unsaid(at time: Double = Match.now()) {
        guard waits == .play else { return }
        toss = nil
        waits = .server
        changed(time)
    }

    /// Play begins now. It is touched while it still waits for that: a match not in play has no wait to be taken out of it (takenUp), however long
    /// they knocked up after the toss.
    mutating func plays(at time: Double = Match.now()) {
        guard won.isEmpty else { return }
        changed(time)
        from = time
        waits = nil
    }

    // MARK: Court Time

    /// The times a court can be booked to: every quarter of an hour, from a quarter away to three hours (match.js courtTimes).
    static func courtTimes(_ now: Double = Match.now()) -> [Double] {
        let quarter: Double = 15 * 60 * 1000, first = ((now + quarter) / quarter).rounded(.up) * quarter
        return (0..<12).map { first + Double($0) * quarter }
    }
    /// Said with so many minutes of it left, and as it is up.
    static let courtLeft = [10, 5, 0]

    mutating func court(until time: Double?, at now: Double = Match.now()) {
        until = time
        changed(now)
    }

    /// When it was begun (ms), by its id; nil for one that doesn't say.
    var began: Double? {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f.date(from: id).map { $0.timeIntervalSince1970 * 1000 }
    }

    /// Seconds from the start of play.
    private func since(_ time: Double) -> Int {
        guard let start = from ?? began else { return 0 }
        return max(0, Int(((time - start) / 1000).rounded()))
    }

    /// What was measured, kept with the match once its workout has ended, and added to what an earlier one measured.
    mutating func measured(_ body: Measured) {
        guard !body.isEmpty else { return }
        self.body = self.body?.and(body) ?? body
        // nobody has touched the match: a workout may end by itself an hour after the last tap, or be saved after the match is over
        rev += 1
    }

    /// What can be a heart rate; 0 for anything else.
    private static func beat(_ n: Int) -> Int { (30...240).contains(n) ? n : 0 }

    /// Everything kept of the last point, gone with it; and with one put in by Set Score, all that were put in then.
    private mutating func dropLast() {
        // they have one moment between them, so of two Set Scores in a row only the last goes
        let alike = when.count == won.count ? when.reversed().prefix { $0 == when.last }.count : won.count
        let back = max(1, min(alike, filled.reversed().prefix { $0 == "1" }.count))
        won.removeLast(back)
        if !when.isEmpty { when.removeLast(back) }
        if !faults.isEmpty { faults.removeLast(back) }
        if !shots.isEmpty { shots.removeLast(back) }
        if !pulse.isEmpty { pulse.removeLast(back) }
        if !filled.isEmpty { filled.removeLast(back) }
        if !filled.contains("1") { filled = "" }
        // rules changed since that point was played are still the rules
        earlier = Match.ruled(earlier, Rule(setup.format), won.count)
        score = Match.play(setup, won, earlier)
    }

    private mutating func changed(_ time: Double, after most: Double = Match.away) {
        takenUp(time, after: most)
        rev += 1
        at = time
    }

    /// A match nobody has touched for this long isn't being played: rain, the light, another day (its workout has paused by then too). Taken
    /// up again it goes on from where it was left, and the wait is no part of how long it took: the start of play moves on by as much. A score
    /// put right after a wait is games nobody tapped, more likely than not, and those were played: only a wait of more than an hour is left
    /// out then (match.js takenUp).
    static let away: Double = 15 * 60 * 1000
    private static let put = 4 * away
    private mutating func takenUp(_ time: Double, after most: Double = Match.away) {
        guard waits == nil, time - at > most, let start = from ?? began else { return }
        from = start + time - at
        at = time
        resumed.at = time
    }

    /// This one again, in place of what it has since become: Undo, of whatever wasn't a point. Neither the clock, nor what was measured, nor until
    /// when the court is theirs is turned back with it.
    func inPlace(of now: Match, at time: Double = Match.now()) -> Match {
        var back = self
        back.body = now.body
        back.until = now.until
        // but for one that was over, taken up again by mistake: it took as long as it did
        if !isOver {
            back.from = now.from
            back.at = now.at
            back.resumed = now.resumed
            back.changed(time)
        }
        back.rev = now.rev + 1
        return back
    }

    /// Each of these answers with what the umpire says of it ([] for nothing).
    /// The point goes to a side, on whichever serve Fault says it is; missed is 2 for a double fault, which
    /// is called as the score it makes. server: whether it says who serves as a game begins; shot: how it was won, where that was
    /// held for; heart: the wearer's heart rate.
    mutating func give(_ side: Int, ends: Bool = true, server names: Bool = false, missed: Int? = nil, shot: Shot? = nil, heart: Int = 0, at time: Double = Match.now()) -> [Line] {
        guard !isOver, side == 0 || side == 1 else { return [] }
        takenUp(time)
        // only whoever serves can hit an ace
        let shot = shot == .ace && score.serverNow != side ? .winner : shot
        let missed = missed ?? (second ? 1 : 0)
        let events = score.point(side)
        when = when.count == won.count ? when + [since(time)] : []
        faults = faults.count == won.count ? faults + "\(missed)" : ""
        shots = shots.count == won.count ? shots + "\(shot?.rawValue ?? 0)" : ""
        pulse = pulse.count == won.count ? pulse + [Match.beat(heart)] : []
        second = false
        won.append(side == 1 ? "1" : "0")
        if !filled.isEmpty { filled += "0" }
        changed(time)
        rest = score.rest(after: events)
        let next = score.over ? nil : serving
        return Calls.announce(score, events, who, ends: ends, way: way, server: names ? next : nil, brief: next)
    }

    /// A serve missed: the first makes it a second serve, the second gives the point to whoever is receiving.
    mutating func fault(ends: Bool = true, faults say: Bool = false, server names: Bool = false, heart: Int = 0, at time: Double = Match.now()) -> [Line] {
        guard !isOver else { return [] }
        if second { return give(1 - score.serverNow, ends: ends, server: names, missed: 2, heart: heart, at: time) }
        second = true
        changed(time)
        return say ? Calls.faulted() : []
    }

    /// A let: the serve is played again, the first or the second, and nothing of the score changes.
    func letServe(faults say: Bool = false) -> [Line] { say && !isOver ? Calls.replayed(second) : [] }

    /// The last tap taken back: a serve missed, with nothing said, or a point, and with it the serve it was played on.
    mutating func takeBack(at time: Double = Match.now()) -> [Line] {
        guard canTakeBack else { return [] }
        if second {
            second = false
            changed(time)
            return []
        }
        rest = 0
        second = !faults.isEmpty && faults.last != "0"
        dropLast()
        changed(time)
        return corrected()
    }
    func corrected() -> [Line] { Calls.correction(score, who) }

    /// Whether how it is to be settled can still be changed: at one set all, before a point of the next has been played. The rule is first looked
    /// at there (Score.startFinal), so nothing already played changes with it.
    var canSettle: Bool {
        !isOver && waits == nil && setup.format.sets != 1 && score.won == [1, 1] && score.games == [0, 0] && score.points == [0, 0]
    }
    /// A match tie-break in place of the final set, as two short of time agree at the net, or the set after all.
    mutating func settle(tiebreak: Bool, server names: Bool = false, at time: Double = Match.now()) -> [Line] {
        guard canSettle, setup.format.finalTiebreak != tiebreak else { return [] }
        setup.format.finalTiebreak = tiebreak
        score = Match.play(setup, won, earlier)
        second = false // a fault before they agreed is no part of it
        changed(time)
        return settled(server: names)
    }
    /// Which of the two it is, and who serves.
    func settled(server names: Bool = false) -> [Line] { Calls.settled(score, names ? serving : nil) }

    // MARK: Other rules, as it is played (match.js playUnder)

    /// The spans as they are kept of a match of n points, played now by `rule`: none where it has only been played as it is now.
    private static func ruled(_ spans: [Span], _ rule: Rule, _ n: Int) -> [Span] {
        var out: [Span] = []
        for x in spans {
            let to = min(n, x.to)
            if to <= (out.last?.to ?? 0) { continue }
            if out.last?.rule == x.rule { out[out.count - 1].to = to } else { out.append(Span(to: to, rule: x.rule)) }
        }
        while out.last?.rule == rule { out.removeLast() }
        return out
    }
    /// How point i, counted from none, was played.
    private func rule(at i: Int) -> Rule { earlier.first { $0.to > i }?.rule ?? Rule(setup.format) }

    /// What has been played stays as it was. One that was won is played from its last point again: as the new rules have it, that finishes a set
    /// it goes on from, or a game of a set that now goes on; that point is won as it was, though, sudden death or not.
    private func under(_ format: Format) -> Match {
        var next = self
        let was = Rule(setup.format), n = won.count
        var last = Rule(format)
        last.deciding = was.deciding
        next.earlier = Match.ruled(earlier + (n == 0 ? [] : score.over ? [Span(to: n - 1, rule: was), Span(to: n, rule: last)] : [Span(to: n, rule: was)]), Rule(format), n)
        next.setup.format = format
        next.score = Match.play(next.setup, won, next.earlier)
        next.ended = nil
        next.retired = nil
        return next
    }

    /// Why it can't be played on by these rules from where it stands (match.js whyNot).
    enum Why: String {
        case over, sets, past, tiebreak, final, game
        var words: String {
            switch self {
            case .over: return "By these rules the match is still over."
            case .sets: return "A set has been won, so it can’t be one set."
            case .past: return "There are more games than this set would have."
            case .tiebreak: return "This can’t change in a tie-break."
            case .final: return "The final set has begun, so how it’s played can’t change."
            case .game: return "Finish this game first."
            }
        }
    }
    func whyNot(_ format: Format) -> Why? {
        let to = Rule(format), was = Rule(setup.format)
        if score.over {
            if to.games == 0 || was.games == 0 { return .over }
            let next = under(format).score
            return next.over ? .over : to.sets == 1 && !next.sets.isEmpty ? .sets : next.won == [1, 1] && to.finalTiebreak != was.finalTiebreak ? .final : nil
        }
        if won.isEmpty || to == was { return nil }
        if to.games == 0 || was.games == 0 { return .tiebreak }
        let a = score.games[0], b = score.games[1], playing = score.points[0] + score.points[1] > 0
        if to.sets == 1 && !score.sets.isEmpty { return .sets }
        if score.won == [1, 1] && (playing || a + b > 0) && to.finalTiebreak != was.finalTiebreak { return .final }
        if to.games != was.games && score.tiebreak?.match != true {
            if score.tiebreak != nil && playing { return .tiebreak }
            let most = max(a, b)
            if most > to.games || (most == to.games && (abs(a - b) > 1 || (a == b && playing))) { return .past }
        }
        return to.deciding && !was.deciding && score.tiebreak == nil && score.points.max()! > 3 && score.points[0] != score.points[1] ? .game : nil
    }

    /// Played on by other rules from here, and one that was over taken up again: it then stands over whatever was put right of it on iPhone
    /// meanwhile. Called where how long it is has changed, and always where it is taken up again.
    static let again = 100000
    mutating func play(under format: Format, server names: Bool = false, at time: Double = Match.now()) -> [Line] {
        guard whyNot(format) == nil else { return [] }
        let over = isOver, was = Rule(setup.format), to = Rule(format), long = was.sets != to.sets || was.games != to.games
        // at one set all, how it is settled (settle)
        let how = !over && !long && was.finalTiebreak != to.finalTiebreak && canSettle
        self = under(format)
        changed(time)
        if over || how { second = false }
        if over { rev += Match.again }
        rest = 0
        guard !won.isEmpty else { return [] }
        let server = names && score.points == [0, 0] ? serving : nil
        return how ? Calls.settled(score, server) : over || long ? Calls.playedOn(score, who, long: long, server, way: way) : []
    }

    /// The rules one that is over would most likely be played on by, or nil where nothing makes it longer (src/core/rules.js longer).
    var longer: Format? {
        guard isOver, !won.isEmpty else { return nil }
        func with(_ sets: Int?, _ games: Int?) -> Format {
            var f = setup.format
            if let sets { f.sets = sets }
            if let games { f.games = games }
            return f
        }
        return [setup.format, with(3, setup.format.short ? 4 : Format.usual), with(nil, Format.usual), with(3, Format.usual), with(1, 8)].first { whyNot($0) == nil }
    }

    /// What stands under the rules as they are chosen, and whether they can be had (src/core/rules.js rulesLine).
    func line(_ format: Format) -> (words: String, can: Bool) {
        if let why = whyNot(format) { return (why.words, false) }
        let other = Rule(format) != Rule(setup.format) || (format.games > 0 && format.timed) != (setup.format.games > 0 && setup.format.timed)
        if isOver {
            var next = self
            _ = next.play(under: format, at: at)
            return ("It goes on from here. " + Calls.words(next.said()), true)
        }
        return (won.isEmpty ? "" : "Changes apply from the next point. The score stays as it is.", other)
    }

    /// How long it is again, and how it stands: such a change taken back.
    func playedOn(server names: Bool = false) -> [Line] { Calls.playedOn(score, who, long: true, names && score.points == [0, 0] ? serving : nil, way: way) }

    /// What the umpire says as it is ended by hand, there and then: nothing of one without a point, nor of one left open and only now let go of.
    func closing(retired: Int? = nil, at time: Double = Match.now()) -> [Line] {
        won.isEmpty || isOver || time - at > Match.away ? [] : Calls.closing(score, who, retired: retired, way: way)
    }

    /// Ended as it stands. retired: the side that couldn't go on, or nil where it is only stopped.
    mutating func end(at time: Double = Match.now(), retired side: Int? = nil) {
        guard !isOver else { return }
        ended = time
        retired = side
        waits = nil
        changed(time)
    }

    // MARK: A score put right (match.js setScore)

    /// Whether these games are a score of a set still being played, or one that finishes it.
    static func canStand(_ format: Format, _ games: [Int]) -> Bool {
        let to = format.games, most = games.max() ?? 0, least = games.min() ?? 0
        guard to > 0, least >= 0 else { return false }
        if most <= to { return true }
        return most == to + 1 && least == to - 1
    }

    /// A game went by unseen: the set being played is taken to these games, and the game to these points, as they are counted (3 is
    /// 40, and 4 to 3 the advantage; in a tie-break, points). nil begins a game.
    mutating func set(games: [Int], points: [Int]? = nil, at time: Double = Match.now()) {
        guard !isOver else { return }
        let was = score
        var own: [(side: Int, from: Int, to: Int)] = [], from = 0
        var s = Score(server: setup.server, format: setup.format, earlier: earlier)
        for (i, ch) in won.enumerated() {
            let side = ch == "1" ? 1 : 0, events = s.point(side)
            guard events.contains(where: { if case .game = $0 { return true } else { return false } }) else { continue }
            own.append((side, from, i + 1))
            from = i + 1
            if events.contains(where: { if case .set = $0 { return true } else { return false } }) { own = [] }
        }
        let same = was.tiebreak?.match == true || games == was.games
        if !same && !Match.canStand(was.format, games) { return }
        takenUp(time, after: Match.put)
        var b = Rebuilt(self, stamp: since(time))
        let first = own.first?.from ?? from
        for i in 0..<first { b.take(i) }
        if same {
            for i in first..<from { b.take(i) }
            let now = was.points
            if points == nil || points == now {
                for i in from..<won.count { b.take(i) }
            } else if was.tiebreak == nil, let points, min(now.min()!, points.min()!) >= 3 {
                for i in from..<won.count { b.take(i) }
                let d = points[0] - points[1] - (now[0] - now[1])
                for _ in 0..<abs(d) { b.fill(d > 0 ? 0 : 1) }
            } else if let points { b.points(points, from) }
        } else {
            b.now(Rule(setup.format))
            b.games(games, own)
            if let points, !b.score.over, b.score.sets.count == was.sets.count { b.points(points, won.count) }
        }
        b.finish()
        won = b.won
        earlier = Match.ruled(b.spans, Rule(setup.format), won.count)
        when = b.when
        faults = b.faults
        shots = b.shots
        pulse = b.pulse
        filled = b.filled.contains("1") ? b.filled : ""
        score = b.score
        second = false
        rest = 0
        changed(time, after: Match.put)
    }

    /// Whether this is a score that can be put: one the match then has, or one that finishes the set being played.
    func takes(games: [Int], points: [Int]) -> Bool {
        var to = self
        to.set(games: games, points: points)
        guard to.won != won else { return false }
        return to.score.sets.count > score.sets.count ? points == [0, 0] || games == score.games : (score.tiebreak?.match == true || to.score.games == games) && to.score.points == points
    }

    /// The match's points taken in, or put in, one after another, with everything kept of each.
    private struct Rebuilt {
        let from: Match, stamp: Int
        var won = "", when: [Int] = [], faults = "", shots = "", pulse: [Int] = [], filled = ""
        var score: Score
        private(set) var spans: [Span] = []
        // the length its points are played to within now(), where that isn't each one's own
        private var length: Rule? = nil
        private let sides: [Int], missed: [Character], held: [Character], unseen: [Character]

        init(_ match: Match, stamp: Int) {
            from = match
            self.stamp = stamp
            score = Score(server: match.setup.server, format: match.setup.format.by(match.rule(at: 0)))
            sides = match.won.map { $0 == "1" ? 1 : 0 }
            missed = Array(match.faults)
            held = Array(match.shots)
            unseen = Array(match.filled)
        }
        private mutating func add(_ side: Int, _ i: Int?) {
            let before = when.last ?? 0
            won += side == 1 ? "1" : "0"
            if from.when.count == sides.count { when.append(max(before, i.map { from.when[$0] } ?? stamp)) }
            if missed.count == sides.count { faults.append(i.map { missed[$0] } ?? "0") }
            if held.count == sides.count { shots.append(i.map { held[$0] } ?? "0") }
            if from.pulse.count == sides.count { pulse.append(i.map { from.pulse[$0] } ?? 0) }
            filled.append(i.map { unseen.isEmpty ? "0" : unseen[$0] } ?? "1")
            _ = score.point(side)
        }
        /// Each of the match's own points is played by the rules it was played by, and those put in by the last ones (match.js rebuilt).
        private mutating func by(_ rule: Rule) {
            var to = length ?? rule
            to.deciding = rule.deciding
            guard to != Rule(score.format) else { return }
            if won.isEmpty { score = Score(server: from.setup.server, format: from.setup.format.by(to)); return }
            spans.append(Span(to: won.count, rule: Rule(score.format)))
            score.now(under: to)
        }
        mutating func now(_ rule: Rule) {
            length = rule
            by(Rule(score.format))
        }
        mutating func finish() {
            length = nil
            by(Rule(from.setup.format))
        }
        mutating func take(_ i: Int) {
            by(from.rule(at: i))
            add(sides[i], i)
        }
        /// Whether a game that was seen is still that side's game, and no more, as it would be played here.
        private func fits(_ g: (side: Int, from: Int, to: Int)) -> Bool {
            var s = score
            for i in g.from..<g.to {
                if s.sets.count != score.sets.count || s.games != score.games { return false }
                var rule = Rule(s.format)
                rule.deciding = from.rule(at: i).deciding
                if rule != Rule(s.format) { s.now(under: rule) }
                _ = s.point(sides[i])
            }
            return (s.sets.count != score.sets.count || s.games != score.games) && sides[g.to - 1] == g.side
        }
        private mutating func game(_ side: Int, _ sets: Int) {
            let games = score.games
            while score.sets.count == sets && score.games == games { fill(side) }
        }
        mutating func fill(_ side: Int) { add(side, nil) }

        /// Towards a score: those played kept in their order as long as they fit in it, then the rest put in, whoever is behind first.
        /// Nothing on the way may finish what the score itself doesn't.
        private mutating func towards(_ target: [Int], _ played: [(side: Int, add: (inout Rebuilt) -> Void)], put: (inout Rebuilt, Int) -> Void, at: (Rebuilt) -> [Int], ends: (Rebuilt, Int) -> Bool) {
            func need(_ b: Rebuilt, _ side: Int) -> Int { target[side] - at(b)[side] }
            func last(_ b: Rebuilt, _ side: Int) -> Bool { need(b, side) == 1 && need(b, 1 - side) == 0 }
            for one in played where need(self, one.side) > 0 && (!ends(self, one.side) || last(self, one.side)) { one.add(&self) }
            var n = 0
            while n < 200, !last(self, 0), !last(self, 1), need(self, 0) + need(self, 1) > 0 {
                n += 1
                let now = at(self), first = need(self, 0) <= 0 ? 1 : need(self, 1) <= 0 ? 0 : now[0] <= now[1] ? 0 : 1
                put(&self, ends(self, first) ? 1 - first : first)
            }
            if last(self, 0) { put(&self, 0) } else if last(self, 1) { put(&self, 1) }
        }
        mutating func games(_ target: [Int], _ played: [(side: Int, from: Int, to: Int)]) {
            let sets = score.sets.count
            towards(target, played.map { g in (g.side, { b in
                if b.fits(g) { for i in g.from..<g.to { b.take(i) } } else { b.game(g.side, sets) }
            }) }, put: { b, side in b.game(side, sets) }, at: { $0.score.sets.count == sets ? $0.score.games : target }, ends: { b, side in
                var s = b.score
                let games = s.games
                while s.sets.count == sets && s.games == games { _ = s.point(side) }
                return s.sets.count != sets
            })
        }
        mutating func points(_ target: [Int], _ first: Int) {
            let sets = score.sets.count, games = score.games
            towards(target, (first..<sides.count).map { i in (sides[i], { b in b.take(i) }) }, put: { $0.fill($1) }, at: { $0.score.sets.count == sets && $0.score.games == games ? $0.score.points : target }, ends: { b, side in
                var s = b.score
                _ = s.point(side)
                return s.sets.count != sets || s.games != games
            })
        }
    }

    /// The sets, from a side: "6–4 3–6 10–7".
    func sets(from side: Int) -> String {
        var shown = score.sets.map { $0.shown }
        if !score.over { shown.append(score.shownGames ?? score.points) }
        return shown.map { "\($0[side])–\($0[1 - side])" }.joined(separator: " ")
    }

    /// The match in a line, as src/core/match.js's resultOf has it: "Ana beat Ben 6–4 3–6 10–7".
    var result: String {
        guard let w = winner else { return "\(setup.labels[0]) v \(setup.labels[1]) \(sets(from: 0)), not finished" }
        return score.over ? result(w) : "\(result(w)), retired"
    }
    private func result(_ w: Int) -> String {
        let us = setup.names[0], them = setup.names[1]
        if !us.isEmpty && !them.isEmpty { return "\(setup.names[w]) beat \(setup.names[1 - w]) \(sets(from: w))" }
        if !us.isEmpty { return "\(us) \(w == 0 ? "won" : "lost") \(sets(from: 0))" }
        if !them.isEmpty { return "\(w == 0 ? "Beat" : "Lost to") \(them) \(sets(from: 0))" }
        return "\(w == 0 ? "Won" : "Lost") \(sets(from: 0))"
    }
}
