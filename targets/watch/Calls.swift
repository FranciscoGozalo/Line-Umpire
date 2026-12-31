// What the umpire says, in The Tennis Broker voice, and which recordings say it: the twin of src/core/calls.js, where
// the words and the reasons for them are set out. Held to it by test/golden.json.

import Foundation

/// A sentence of a call: the words for the screen, and what says them, always whole and never pieces put together. say has the
/// recordings built into iPhone's app, a pause between them where there is more than one. own: it isn't among those, as with
/// somebody's name in it, and is recorded for these players on iPhone; say is then what is heard until it is.
struct Line: Equatable {
    var words: String
    var say: [String]
    var own = false

    init(_ words: String, _ say: String...) {
        self.words = words
        self.say = say
    }

    init(own words: String, _ say: [String] = []) {
        self.words = words
        self.say = say
        own = true
    }

    /// As iPhone is asked for it: its own recording first, by its words (src/core/lines.js lineId), then what is said without it.
    var ids: [String] { (own ? [Line.id(words)] : []) + say }

    /// "1:" is how it was asked for (lines.js ASKED).
    static func id(_ words: String) -> String {
        let t = "1:" + words.replacingOccurrences(of: " & ", with: " and ").lowercased()
        return "line_" + String(format: "%08x", Match.fnv(t)) + String(format: "%08x", Match.fnv(":" + t))
    }
}

/// Who is being called: each side's name as it is written ("" for none).
struct Who {
    var names: [String]

    /// A sentence about a side: with its name where one is typed.
    func about(_ side: Int, _ named: String, _ plain: Line) -> Line { names[side].isEmpty ? plain : Line(own: named, plain.say) }
}

enum Calls {
    private static let ones = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven",
                               "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"]
    private static let score = ["love", "fifteen", "thirty", "forty"]
    private static let first = ["First game", "First game, second set", "First game, final set"]
    private static let inSet = ["first set", "second set", "final set"]
    private static let ordinal = ["first", "second", "third"]

    /// Whether the call is on its second wording (the reasons are calls.js's): it turns with every game.
    private static func second(_ way: Int) -> Bool { way % 2 == 1 }
    private static func half(_ way: Int) -> Bool { way / 2 % 2 == 1 }
    private static func pick<T>(_ list: [T], _ way: Int) -> T { list[((way % list.count) + list.count) % list.count] }
    private static let changes = [Line("Change ends.", "ends"), Line("Change ends, please.", "ends_b"), Line("Players, change ends.", "ends_c")]
    private static let stops = [Line("Play ends there, players.", "stops"), Line("Players, that concludes play.", "stops_b")]
    private static let finalSet = Line("Final set.", "final_set")
    private static let times = [Line("Time.", "time"), Line("Time, please.", "time_b"), Line("Time, players.", "time_c")]
    private static let plays = [Line("Play.", "play"), Line("Ready? Play.", "play_b"), Line("Players ready? Play.", "play_c")]
    // how a warm-up starts, in The Tennis Broker's own words, and how it ends, with the toss to come (calls.js WARM_UP)
    private static let warmUps = [
        Line("Players, the warm-up is about to begin. The clock starts now.", "warm_up"),
        Line("Players, the warm-up will now begin. The clock starts now.", "warm_up_b"),
        Line("Players, the warm-up is now under way. The clock is running.", "warm_up_c"),
        Line("Players, you may now begin your warm-up. The clock starts now.", "warm_up_d"),
        Line("Players, the warm-up period is about to begin. The clock starts now.", "warm_up_e"),
    ]
    private static let warmedUps = [
        Line("Players, the warm-up is complete. Please prepare for the match, and come to the net for the toss.", "warmed_up"),
        Line("Players, that is the end of the warm-up. Please come to the net for the toss, and prepare to play.", "warmed_up_b"),
        Line("Time, players. The warm-up is over. Please make your way to the net for the toss, and get ready for the match.", "warmed_up_c"),
        Line("Players, that concludes the warm-up. The match is about to begin. Please come to the net for the toss.", "warmed_up_d"),
        Line("Players, the warm-up has ended. It is time for the toss. Please come to the net, and get ready for the match.", "warmed_up_e"),
        Line("Players, the warm-up has finished. Please prepare to play, and make your way to the net for the toss.", "warmed_up_f"),
    ]
    private static let lengths = [
        "best_of_three": ("Best of three sets.", "This will be the best of three sets."), "one_set": ("One set.", "This will be one set."),
        "best_of_three_short": ("Best of three short sets.", "This will be the best of three short sets."), "one_short_set": ("One short set.", "This will be one short set."),
        "pro_set": ("Pro set. First to eight.", "This will be a pro set. First to eight."), "tiebreak_match": ("Match tie-break. First to ten.", "This will be a match tie-break. First to ten."),
    ]
    private static let wonBy = [("Game, set and match, ", Line("Game, set and match.", "match")), ("Game, set, match, ", Line("Game, set, match.", "match_b")), ("Game, set and match to ", Line("Game, set and match.", "match"))]

    static func number(_ n: Int) -> String { n >= 0 && n < ones.count ? ones[n] : "\(n)" }
    private static func love(_ n: Int) -> String { n == 0 ? "love" : number(n) }
    private static func cap(_ t: String) -> String { t.prefix(1).uppercased() + t.dropFirst() }

    /// "Fifteen–love", "Deuce", "Advantage Ana", or a tie-break's "Four–three, Ana". fromLove: "Love–all" is said too.
    private static func standing(_ s: Score, _ who: Who, fromLove: Bool, way: Int = 0) -> Line? {
        let a = s.points[0], b = s.points[1]
        if s.tiebreak != nil {
            if a == b { return a > 0 || fromLove ? Line("\(cap(number(a)))–all.", "tb_all_\(a)") : nil }
            let lead = a > b ? 0 : 1
            let hi = s.points[lead], lo = s.points[1 - lead]
            let words = "\(cap(number(hi)))–\(number(lo))"
            return who.about(lead, "\(words), \(who.names[lead]).", Line("\(words).", "tb_\(hi)_\(lo)"))
        }
        let server = s.serverNow
        if a >= 3 && b >= 3 {
            if a == b {
                if !s.format.deciding { return Line("Deuce.", "score_deuce") }
                return second(way) ? Line("Deuce. Deciding point, receiver’s choice.", "score_deuce_choice") : Line("Deuce. Deciding point.", "score_deuce_deciding")
            }
            let lead = a > b ? 0 : 1
            let at = lead == server ? "server" : "receiver"
            return who.about(lead, "Advantage \(who.names[lead]).", Line("Advantage, \(at).", "advantage_\(at)"))
        }
        let mine = score[s.points[server]], theirs = score[s.points[1 - server]]
        if mine == theirs { return a > 0 || fromLove ? Line("\(cap(mine))–all.", "score_\(mine)_all") : nil }
        return Line("\(cap(mine))–\(theirs).", "score_\(mine)_\(theirs)")
    }

    /// "Ana leads", "Ana & Ben lead"
    private static func leads(_ name: String) -> String { "\(name) \(name.contains(" & ") ? "lead" : "leads")" }

    /// "First game.", "Three games all.", "Ana leads three games to two."; on the second wording the set is named too.
    private static func gamesLine(_ s: Score, _ who: Who, way: Int = 0) -> Line {
        let a = s.games[0], b = s.games[1], n = min(s.sets.count, 2)
        let more = second(way) && s.format.sets != 1
        let lead = a > b ? 0 : 1
        if a + b == 1 {
            let plain = Line("\(first[n]).", "first_\(n + 1)")
            if !second(way) { return plain }
            let words = "\(leads(who.names[lead])) one game to love"
            return who.about(lead, n == 0 ? "\(words)." : "\(words), \(inSet[n]).", plain)
        }
        let tail = more ? ", \(inSet[n])." : "."
        if a == b { return Line("\(cap(number(a))) \(a == 1 ? "game" : "games") all\(tail)", "games_all_\(a)\(more ? "_in_\(n + 1)" : "")") }
        let hi = s.games[lead], lo = s.games[1 - lead]
        let words = "\(number(hi)) games to \(love(lo))\(tail)"
        // a side with no name is ahead with the set named only where it is recorded for them, as a name is
        let id = "games_\(hi)_\(lo)"
        return who.about(lead, "\(leads(who.names[lead])) \(words)", more ? Line(own: cap(words), [id]) : Line(cap(words), id))
    }

    /// The games from the side of whoever serves next, "Three–four.", said after who that is (calls.js gamesShort).
    private static func gamesShort(_ s: Score) -> Line {
        let own = s.games[s.server], their = s.games[1 - s.server]
        if own == their { return Line("\(cap(number(own)))–all.", "tb_all_\(own)") }
        return Line("\(cap(love(own)))–\(love(their)).", own > their ? "tb_\(own)_\(their)" : "result_\(own)_\(their)")
    }

    private static func setsLine(_ s: Score, _ who: Who) -> Line {
        if s.won[0] == s.won[1] { return Line("One set all.", "sets_all") }
        let lead = s.won[0] > s.won[1] ? 0 : 1
        return who.about(lead, "\(leads(who.names[lead])) one set to love.", Line("One set to love.", "sets_1_0"))
    }

    /// "Priya to serve.", or nil for a side with no name. As a game begins, "Priya serving." too.
    static func toServe(_ name: String, way: Int = 0) -> Line? { name.isEmpty ? nil : Line(own: "\(name) \(half(way + 1) ? "serving" : "to serve").") }

    /// A finished set as the winner's result has it, and its recording. A set to four or to eight has scores that one to six
    /// never does: won, all but one to love are said with the same words from a tie-break; the rest have their own.
    private static func result(_ set: FinishedSet, _ winner: Int) -> (words: String, id: String) {
        let x = set.shown[winner], y = set.shown[1 - winner]
        let most = max(x, y)
        let short = !set.match && most != Format.usual && most != Format.usual + 1
        let words = set.match ? "\(number(x))–\(number(y))" : "\(love(x))–\(love(y))"
        return (words, short && x > y && y > 0 ? "tb_\(x)_\(y)" : "result_\(x)_\(y)")
    }

    /// What the umpire says after a point. ends: whether "Change ends." is said. way: which wording. server: who serves
    /// the game now beginning (toServe), said last. brief: the same, whether or not that is asked for, to open the short call
    /// of a game's end with (Score.quiet).
    static func announce(_ s: Score, _ events: [Event], _ who: Who, ends: Bool = true, way: Int = 0, server: Line? = nil, brief: Line? = nil) -> [Line] {
        var out: [Line] = []
        var match: Int? = nil, set: Int? = nil, game: Int? = nil
        var tiebreak = false, change = false, point = false
        for event in events {
            switch event {
            case .point: point = true
            case .game(let w): game = w
            case .set(let w): set = w
            case .match(let w): match = w
            case .tiebreak: tiebreak = true
            case .ends: change = true
            }
        }
        let short = game != nil && s.quiet > 0 ? brief : nil
        if let w = match {
            let (words, plain) = pick(wonBy, way)
            out.append(who.about(w, "\(words)\(who.names[w]).", plain))
            let results = s.sets.map { result($0, w) }
            let sets = cap(results.map { $0.words }.joined(separator: ", ")) + "."
            // of more than one set, recorded for the match it ends
            out.append(results.count > 1 ? Line(own: sets, results.map { $0.id }) : Line(sets, results[0].id))
            return out
        }
        if let w = set, let last = s.sets.last {
            let n = s.sets.count
            let set = ordinal[min(n, 3) - 1]
            out.append(half(way) ? who.about(w, "\(cap(set)) set to \(who.names[w]).", Line("\(cap(set)) set.", "set_\(n)_b"))
                : who.about(w, "Game and \(set) set, \(who.names[w]).", Line("Game and \(set) set.", "set_\(n)")))
            let x = last.games[w], y = last.games[1 - w]
            out.append(Line("\(cap(number(x))) games to \(love(y)).", "games_\(x)_\(y)"))
            out.append(setsLine(s, who))
            if tiebreak { out.append(Line("Match tie-break. First to ten.", "tiebreak_match")) }
        } else if let short {
            out += [Line(own: short.words, ["game"]), gamesShort(s)] // "Game." until their name is recorded
        } else if let w = game {
            out.append(who.about(w, "\(half(way) ? "Game to" : "Game,") \(who.names[w]).", Line("Game.", "game")))
            out.append(gamesLine(s, who, way: tiebreak ? 0 : way))
            if tiebreak { out.append(half(way) ? Line("Tie-break. First to seven.", "tiebreak_b") : Line("Tie-break.", "tiebreak")) }
        } else if point, let now = standing(s, who, fromLove: false, way: way) {
            out.append(now)
        }
        if ends && change { out.append(pick(changes, way)) }
        if set != nil, !tiebreak, s.won[0] == s.won[1] { out.append(finalSet) }
        if let server, game != nil, short == nil { out.append(server) }
        return out
    }

    /// At one set all, settled with a match tie-break rather than a set, or with the set after all (Match.settle): which it now is, and who serves.
    static func settled(_ s: Score, _ server: Line?) -> [Line] {
        [s.tiebreak == nil ? finalSet : Line("Match tie-break. First to ten.", "tiebreak_match"), server].compactMap { $0 }
    }

    /// Its rules changed as it is played, or taken up again once it was over (Match.play under): how long it now is, where that has changed,
    /// and how it stands.
    static func playedOn(_ s: Score, _ who: Who, long: Bool, _ server: Line?, way: Int = 0) -> [Line] {
        (long ? [length(s.format, 0)] : []) + say(s, who, way: way) + [server].compactMap { $0 }
    }

    /// A match ended before it was won: play ends there, and how it stands; or a side couldn't go on, and the other has won it. One sentence
    /// and the score, no more.
    static func closing(_ s: Score, _ who: Who, retired: Int? = nil, way: Int = 0) -> [Line] {
        guard let gone = retired else { return [pick(stops, way)] + stands(s, who, way) }
        let name = who.names[gone], (words, plain) = wonBy[0]
        return [who.about(gone, "\(name) \(name.contains(" & ") ? "retire" : "retires").", Line("The match ends with a retirement.", "retires")),
                who.about(1 - gone, "\(words)\(who.names[1 - gone]).", plain)]
    }

    /// How it stands as it is left: the sets, the games of the one being played, and a tie-break's points, but not those of a game nobody won.
    private static func stands(_ s: Score, _ who: Who, _ way: Int) -> [Line] {
        var out = s.sets.isEmpty ? [] : [setsLine(s, who)]
        let played = s.games[0] + s.games[1]
        // whose sets they are has just been said: a score the other side is ahead in is said only with their name, or it is heard as the same side's
        func theirs(_ n: [Int], _ line: Line) -> [Line] {
            if n[0] == n[1] || s.won[0] == s.won[1] || (n[0] > n[1]) == (s.won[0] > s.won[1]) { return [line] }
            return who.names[n[0] > n[1] ? 0 : 1].isEmpty ? [] : [Line(own: line.words)]
        }
        // "First game." is no way to say how a match stands: one game is said only of somebody with a name
        if played == 1 {
            if !who.names[s.games[0] > 0 ? 0 : 1].isEmpty { out.append(Line(own: gamesLine(s, who, way: 1).words)) }
        } else if played > 1 {
            out += theirs(s.games, gamesLine(s, who, way: s.tiebreak == nil ? way : 0))
        }
        if s.tiebreak != nil, let now = standing(s, who, fromLove: false, way: way) { out += theirs(s.points, now) }
        return out
    }

    /// What is to be played: "Best of three sets.", "One short set.", "Pro set. First to eight."
    private static func length(_ format: Format, _ way: Int) -> Line {
        let id = format.games == 0 ? "tiebreak_match" : format.games > Format.usual ? "pro_set"
            : format.games < Format.usual ? (format.sets == 1 ? "one_short_set" : "best_of_three_short") : format.sets == 1 ? "one_set" : "best_of_three"
        let words = lengths[id]!
        return second(way) ? Line(words.1, id + "_b") : Line(words.0, id)
    }

    /// Before the first point: "Best of three sets. Ana to serve. Play." server: toServe's.
    static func opening(_ s: Score, _ server: Line?, way: Int = 0) -> [Line] {
        [length(s.format, way), server, pick(plays, way)].compactMap { $0 }
    }

    /// The warm-up as it starts, and once it is over.
    static func warmUp(way: Int = 0) -> [Line] { [pick(warmUps, way)] }
    static func warmedUp(way: Int = 0) -> [Line] { [pick(warmedUps, way)] }

    /// With 30 seconds of a change of ends or a set's rest to go: "Time. Priya to serve."
    static func time(_ server: Line?, way: Int = 0) -> [Line] { [pick(times, way), server].compactMap { $0 } }

    /// The court's time nearly up: "Ten minutes remaining."; and as it is up, "Time."
    static func courtLeft(_ minutes: Int, way: Int = 0) -> [Line] {
        guard minutes == 10 || minutes == 5 else { return time(nil) }
        let n = minutes == 10 ? "Ten" : "Five"
        return [second(way) ? Line("\(n) minutes left on court.", "left_\(minutes)_b") : Line("\(n) minutes remaining.", "left_\(minutes)")]
    }

    /// As many as bring every way of calling a toss round.
    static let tossWays = 60

    /// Who has won the toss, as the coin settles. A side with no name is named as the scoreboard has it, and one whose own isn't
    /// recorded yet, so a winner is always called.
    static func tossWon(_ won: Int, _ who: Who, way: Int = 0, doubles: Bool = false) -> [Line] {
        let name = who.names[won], two = name.contains(" & ")
        let nameless: [(String, String)] = won == 0
            ? [("You win the toss.", "toss_you"), ("The toss is yours.", "toss_yours"), ("You have won the toss.", "toss_you_have"), ("The toss goes to you.", "toss_to_you")]
            : doubles
            ? [("Your opponents win the toss.", "toss_opponents"), ("The toss goes to your opponents.", "toss_to_opponents"), ("Your opponents have won the toss.", "toss_opponents_have")]
            : [("Your opponent wins the toss.", "toss_opponent"), ("The toss goes to your opponent.", "toss_to_opponent"), ("Your opponent has won the toss.", "toss_opponent_has")]
        let plain = pick(nameless, way)
        if name.isEmpty { return [Line(plain.0, plain.1)] }
        let ways = ["\(name) \(two ? "win" : "wins") the toss.", "The toss goes to \(name).", "\(name) \(two ? "have" : "has") won the toss.", "And it’s \(name).", "The toss is won by \(name)."]
        return [Line(own: pick(ways, way), [plain.1])]
    }

    /// What they chose, told once whoever won has been named: "Ana elected to serve."
    static func tossed(_ won: Int, serve: Bool, _ who: Who, way: Int = 0) -> [Line] {
        guard !who.names[won].isEmpty else { return [] }
        let ways = [("elected to serve.", "elected to receive."), ("chose to serve.", "chose to receive."), ("will serve first.", "will receive.")]
        let chose = pick(ways, way)
        return [Line(own: "\(who.names[won]) \(serve ? chose.0 : chose.1)")]
    }

    /// A serve that misses: said only for those who ask for it.
    static func faulted() -> [Line] { [Line("Fault.", "fault")] }

    /// A fault taken back for a let, for those who ask for faults: the serve is played again, the first or the second.
    static func replayed(_ again: Bool) -> [Line] { [again ? Line("Let, second service.", "let_second") : Line("Let, first service.", "let_first")] }

    /// Say It Again: the score as it stands, or a finished match's result.
    static func say(_ s: Score, _ who: Who, way: Int = 0, server: Line? = nil) -> [Line] {
        if s.over, let w = s.winner { return announce(s, [.match(w)], who, way: way) }
        if let now = standing(s, who, fromLove: false, way: way) { return [now] }
        if let tb = s.tiebreak { return [tb.match ? Line("Match tie-break. First to ten.", "tiebreak_match") : Line("Tie-break.", "tiebreak")] }
        if s.games[0] + s.games[1] > 0 { return [gamesLine(s, who, way: way)] }
        if !s.sets.isEmpty { return [setsLine(s, who)] }
        return opening(s, server, way: way)
    }

    /// A point taken back: "Correction. Fifteen–all."
    static func correction(_ s: Score, _ who: Who) -> [Line] {
        [Line("Correction.", "correction"), standing(s, who, fromLove: true)].compactMap { $0 }
    }

    static func words(_ call: [Line]) -> String { call.map { $0.words }.joined(separator: " ") }
}
