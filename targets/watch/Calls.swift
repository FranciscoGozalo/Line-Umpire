// What the umpire says, in The Tennis Broker voice, and which recordings say it: the twin of src/core/calls.js, where
// the words and the reasons for them are set out. Held to it by test/golden.json.

import Foundation

/// A sentence of a call: the words for the screen, and the recordings that say them, one after another. "@0" is side
/// 0's name where a sentence ends on it, "@0+" where the sentence goes on; "@2" to "@5" are the players' own (Setup.voices).
struct Line: Equatable {
    var words: String
    var say: [String]

    init(_ words: String, _ say: String...) {
        self.words = words
        self.say = say
    }

    init(words: String, say: [String]) {
        self.words = words
        self.say = say
    }
}

/// Who is being called: each side's name as it is written ("" for none), and whether the umpire can say it.
struct Who {
    var names: [String]
    var said: [Bool]

    init(_ names: [String], recorded: [Bool] = [true, true]) {
        self.names = names
        said = [0, 1].map { !names[$0].isEmpty && recorded[$0] }
    }

    /// A sentence about a side: on the screen with its name where one is typed, said with it where it is recorded.
    func about(_ side: Int, _ named: Line, _ plain: Line) -> Line {
        Line(words: (names[side].isEmpty ? plain : named).words, say: (said[side] ? named : plain).say)
    }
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
            return who.about(lead, Line("\(words), \(who.names[lead]).", "tb_\(hi)_\(lo)", "@\(lead)"), Line("\(words).", "tb_\(hi)_\(lo)"))
        }
        let server = s.serverNow
        if a >= 3 && b >= 3 {
            if a == b {
                if !s.format.deciding { return Line("Deuce.", "score_deuce") }
                return second(way) ? Line("Deuce. Deciding point, receiver’s choice.", "score_deuce_choice") : Line("Deuce. Deciding point.", "score_deuce_deciding")
            }
            let lead = a > b ? 0 : 1
            let at = lead == server ? "server" : "receiver"
            return who.about(lead, Line("Advantage \(who.names[lead]).", "advantage", "@\(lead)"), Line("Advantage, \(at).", "advantage_\(at)"))
        }
        let mine = score[s.points[server]], theirs = score[s.points[1 - server]]
        if mine == theirs { return a > 0 || fromLove ? Line("\(cap(mine))–all.", "score_\(mine)_all") : nil }
        return Line("\(cap(mine))–\(theirs).", "score_\(mine)_\(theirs)")
    }

    /// "Ana leads", "Ana & Ben lead": on the screen; the recordings have only the one.
    private static func leads(_ name: String) -> String { "\(name) \(name.contains(" & ") ? "lead" : "leads")" }

    /// The games of a pro set past where a set to six ends, as a tie-break's points are called: "Seven–four, Ana."
    private static func beyond(_ who: Who, _ lead: Int, _ hi: Int, _ lo: Int) -> Line {
        let full = hi == Format.usual || (hi == Format.usual + 1 && lo >= Format.usual - 1)
        let plain = full ? Line("\(cap(number(hi))) games to \(love(lo)).", "games_\(hi)_\(lo)") : Line("\(cap(number(hi)))–\(number(lo)).", "tb_\(hi)_\(lo)")
        return who.about(lead, lo > 0 ? Line("\(cap(number(hi)))–\(number(lo)), \(who.names[lead]).", "tb_\(hi)_\(lo)", "@\(lead)") : plain, plain)
    }

    /// "First game.", "Three games all.", "Ana leads three games to two."; on the second wording the set is named too.
    private static func gamesLine(_ s: Score, _ who: Who, way: Int = 0) -> Line {
        let a = s.games[0], b = s.games[1], n = min(s.sets.count, 2)
        let more = second(way) && s.format.sets != 1
        let lead = a > b ? 0 : 1
        if a + b == 1 {
            let plain = Line("\(first[n]).", "first_\(n + 1)")
            if !second(way) { return plain }
            let words = "\(leads(who.names[lead])) one game to love"
            return who.about(lead, n == 0 ? Line("\(words).", "@\(lead)+", "leads_1_0") : Line("\(words), \(inSet[n]).", "@\(lead)+", "leads_1_0_on", "in_set_\(n + 1)"), plain)
        }
        let tail = more ? ", \(inSet[n])." : ".", on = more ? "_on" : "", rest = more ? ["in_set_\(n + 1)"] : []
        if a == b && a > Format.usual { return Line("\(cap(number(a)))–all.", "tb_all_\(a)") }
        if a == b { return Line(words: "\(cap(number(a))) \(a == 1 ? "game" : "games") all\(tail)", say: ["games_all_\(a)\(on)"] + rest) }
        let hi = s.games[lead], lo = s.games[1 - lead]
        if hi > Format.usual || (hi == Format.usual && lo < Format.usual - 1) { return beyond(who, lead, hi, lo) }
        let words = "\(number(hi)) games to \(love(lo))\(tail)"
        return who.about(lead, Line(words: "\(leads(who.names[lead])) \(words)", say: ["@\(lead)+", "leads_\(hi)_\(lo)\(on)"] + rest), Line(words: cap(words), say: ["games_\(hi)_\(lo)\(on)"] + rest))
    }

    private static func setsLine(_ s: Score, _ who: Who) -> Line {
        if s.won[0] == s.won[1] { return Line("One set all.", "sets_all") }
        let lead = s.won[0] > s.won[1] ? 0 : 1
        return who.about(lead, Line("\(leads(who.names[lead])) one set to love.", "@\(lead)+", "leads_set"), Line("One set to love.", "sets_1_0"))
    }

    /// "Priya to serve." at: which of the match's names it is (Setup.voices); nil for a side with no name.
    static func toServe(_ name: String, _ said: Bool, at: Int) -> Line? {
        name.isEmpty ? nil : Line(words: "\(name) to serve.", say: said ? ["@\(at)+", "to_serve"] : [])
    }

    /// A finished set as the winner's result has it, and its recording: nil for one lost in a set to four, which isn't recorded.
    private static func result(_ set: FinishedSet, _ winner: Int) -> (words: String, id: String?) {
        let x = set.shown[winner], y = set.shown[1 - winner]
        let words = set.match ? "\(number(x))–\(number(y))" : "\(love(x))–\(love(y))"
        if set.match || max(x, y) == Format.usual || max(x, y) == Format.usual + 1 { return (words, "result_\(x)_\(y)") }
        if x < y { return (words, nil) }
        if y > 0 { return (words, "tb_\(x)_\(y)") }
        return x < Format.usual ? ("\(number(x)) games to love", "games_\(x)_0") : ("\(number(x))–\(number(0))", "tb_\(x)_0")
    }

    /// What the umpire says after a point. ends: whether "Change ends." is said. way: which wording. server: who serves
    /// the game now beginning (toServe), said last.
    static func announce(_ s: Score, _ events: [Event], _ who: Who, ends: Bool = true, way: Int = 0, server: Line? = nil) -> [Line] {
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
        if let w = match {
            let (words, id) = second(way) ? ("Game, set, match", "match_b") : ("Game, set and match", "match")
            out.append(who.about(w, Line("\(words), \(who.names[w]).", id, "@\(w)"), Line("\(words).", id)))
            let results = s.sets.map { result($0, w) }
            // where a set lost can't be said, the last of them is: the one that has just been won
            let said = results.allSatisfy { $0.id != nil } ? results : Array(results.suffix(1))
            out.append(Line(words: cap(results.map { $0.words }.joined(separator: ", ")) + ".", say: said.compactMap { $0.id }))
            return out
        }
        if let w = set, let last = s.sets.last {
            let n = s.sets.count
            let words = "Game and \(ordinal[min(n, 3) - 1]) set"
            out.append(who.about(w, Line("\(words), \(who.names[w]).", "set_\(n)", "@\(w)"), Line("\(words).", "set_\(n)")))
            let x = last.games[w], y = last.games[1 - w]
            out.append(Line("\(cap(number(x))) games to \(love(y)).", "games_\(x)_\(y)"))
            out.append(setsLine(s, who))
            if tiebreak { out.append(Line("Match tie-break. First to ten.", "tiebreak_match")) }
        } else if let w = game {
            out.append(who.about(w, Line("Game, \(who.names[w]).", "game_to", "@\(w)"), Line("Game.", "game")))
            out.append(gamesLine(s, who, way: tiebreak ? 0 : way))
            if tiebreak { out.append(Line("Tie-break.", "tiebreak")) }
        } else if point, let now = standing(s, who, fromLove: false, way: way) {
            out.append(now)
        }
        if ends && change { out.append(second(way) ? Line("Change ends, please.", "ends_b") : Line("Change ends.", "ends")) }
        if let server, game != nil { out.append(server) }
        return out
    }

    /// Before the first point: "Best of three sets. Ana to serve. Play." server: toServe's.
    static func opening(_ s: Score, _ server: Line?, way: Int = 0) -> [Line] {
        [s.format.games == 0 ? Line("Match tie-break. First to ten.", "tiebreak_match") : s.format.sets == 1 ? Line("One set.", "one_set") : Line("Best of three sets.", "best_of_three"), server,
         second(way) ? Line("Ready? Play.", "play_b") : Line("Play.", "play")].compactMap { $0 }
    }

    /// With 30 seconds of a change of ends or a set's rest to go: "Time. Priya to serve."
    static func time(_ server: Line?) -> [Line] { [Line("Time.", "time"), server].compactMap { $0 } }

    private static func pick<T>(_ list: [T], _ way: Int) -> T { list[((way % list.count) + list.count) % list.count] }
    /// As many as bring every way of calling a toss round.
    static let tossWays = 60

    /// Who has won the toss, as the coin settles. A side with no name, or none recorded, is named as the scoreboard has it,
    /// so a winner is always called.
    static func tossWon(_ won: Int, _ who: Who, way: Int = 0, doubles: Bool = false) -> [Line] {
        let name = who.names[won], two = name.contains(" & ")
        let nameless: [(String, String)] = won == 0
            ? [("You win the toss.", "toss_you"), ("The toss is yours.", "toss_yours"), ("You have won the toss.", "toss_you_have"), ("The toss goes to you.", "toss_to_you")]
            : doubles
            ? [("Your opponents win the toss.", "toss_opponents"), ("The toss goes to your opponents.", "toss_to_opponents"), ("Your opponents have won the toss.", "toss_opponents_have")]
            : [("Your opponent wins the toss.", "toss_opponent"), ("The toss goes to your opponent.", "toss_to_opponent"), ("Your opponent has won the toss.", "toss_opponent_has")]
        let plain = pick(nameless, way)
        if name.isEmpty { return [Line(plain.0, plain.1)] }
        let ways: [(String, [String])] = [
            ("\(name) \(two ? "win" : "wins") the toss.", ["@\(won)+", two ? "toss_win" : "toss_wins"]),
            ("The toss goes to \(name).", ["toss_goes", "@\(won)"]),
            ("\(name) \(two ? "have" : "has") won the toss.", ["@\(won)+", two ? "toss_have" : "toss_has"]),
            ("And it’s \(name).", ["toss_its", "@\(won)"]),
            ("The toss is won by \(name).", ["toss_by", "@\(won)"]),
        ]
        let named = pick(ways, way)
        return [Line(words: named.0, say: who.said[won] ? named.1 : [plain.1])]
    }

    /// What they chose: "Ana elected to serve." once the winner has been named (called), else "Ana won the toss and elected
    /// to serve."
    static func tossed(_ won: Int, serve: Bool, _ who: Who, way: Int = 0, called: Bool = false) -> [Line] {
        guard !who.names[won].isEmpty else { return [] }
        let ways = [("elected to serve.", "elected to receive.", ""), ("chose to serve.", "chose to receive.", "_b"), ("will serve first.", "will receive.", "_c")]
        let chose = called ? pick(ways, way) : ways[second(way) ? 1 : 0]
        let id = "\(called ? "pick" : "toss")_\(serve ? "serve" : "receive")\(chose.2)"
        return [Line(words: "\(who.names[won]) \(called ? "" : "won the toss and ")\(serve ? chose.0 : chose.1)", say: who.said[won] ? ["@\(won)+", id] : [])]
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
    static func correction(_ s: Score, _ who: Who, way: Int = 0) -> [Line] {
        [second(way) ? Line("Correction. The score is,", "correction_is") : Line("Correction.", "correction"), standing(s, who, fromLove: true)].compactMap { $0 }
    }

    /// The sentences that can be said with these recordings, each whole or not at all, as one list of recordings a
    /// sentence. A name's is there when `said` put it in.
    static func sayable(_ call: [Line], _ have: (String) -> Bool) -> [[String]] {
        call.map { $0.say }.filter { say in !say.isEmpty && say.allSatisfy { $0.hasPrefix("@") || have($0) } }
    }

    /// Read as one: after a comma the next goes on ("The score is, fifteen–all.").
    static func words(_ call: [Line]) -> String {
        call.enumerated().map { i, line in
            i > 0 && call[i - 1].words.hasSuffix(",") ? line.words.prefix(1).lowercased() + line.words.dropFirst() : line.words
        }.joined(separator: " ")
    }
}

/// Which take of a recording is said next. The same words are recorded several times, each said differently
/// ("score_deuce", "score_deuce_t2"…): of those there, each is said once before any comes round again, in an order
/// shuffled each time round, and the one just said never opens the next.
struct Takes {
    /// The most any recording has (calls.js takesOf).
    static let most = 5
    private var left: [String: [String]] = [:]
    private var last: [String: String] = [:]

    mutating func next(_ id: String, _ have: (String) -> Bool) -> String {
        let all = (1...Takes.most).map { $0 == 1 ? id : "\(id)_t\($0)" }.filter(have)
        guard all.count > 1 else { return all.first ?? id }
        if left[id, default: []].isEmpty {
            var order = all.shuffled()
            if order[0] == last[id] { order.append(order.removeFirst()) }
            left[id] = order
        }
        let take = left[id]!.removeFirst()
        last[id] = take
        return take
    }
}
