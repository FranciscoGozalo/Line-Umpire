// What the umpire says, in The Tennis Broker voice, and which recordings say it: the twin of src/core/calls.js, where
// the words and the reasons for them are set out. Held to it by test/golden.json.

import Foundation

/// A sentence of a call: the words for the screen, and the recordings that say them, one after another. "@0" is side
/// 0's name where a sentence ends on it, "@0+" where the sentence goes on.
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
    private static let ordinal = ["first", "second", "third"]

    static func number(_ n: Int) -> String { n >= 0 && n < ones.count ? ones[n] : "\(n)" }
    private static func love(_ n: Int) -> String { n == 0 ? "love" : number(n) }
    private static func cap(_ t: String) -> String { t.prefix(1).uppercased() + t.dropFirst() }

    /// "Fifteen–love", "Deuce", "Advantage Ana", or a tie-break's "Four–three, Ana". fromLove: "Love–all" is said too.
    private static func standing(_ s: Score, _ who: Who, fromLove: Bool) -> Line? {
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
            if a == b { return s.format.deciding ? Line("Deuce. Deciding point.", "score_deuce_deciding") : Line("Deuce.", "score_deuce") }
            let lead = a > b ? 0 : 1
            let at = lead == server ? "server" : "receiver"
            return who.about(lead, Line("Advantage \(who.names[lead]).", "advantage", "@\(lead)"), Line("Advantage, \(at).", "advantage_\(at)"))
        }
        let mine = score[s.points[server]], theirs = score[s.points[1 - server]]
        if mine == theirs { return a > 0 || fromLove ? Line("\(cap(mine))–all.", "score_\(mine)_all") : nil }
        return Line("\(cap(mine))–\(theirs).", "score_\(mine)_\(theirs)")
    }

    private static func gamesLine(_ s: Score, _ who: Who) -> Line {
        let a = s.games[0], b = s.games[1]
        if a + b == 1 { return Line("\(first[min(s.sets.count, 2)]).", "first_\(s.sets.count + 1)") }
        if a == b { return Line("\(cap(number(a))) \(a == 1 ? "game" : "games") all.", "games_all_\(a)") }
        let lead = a > b ? 0 : 1
        let hi = s.games[lead], lo = s.games[1 - lead]
        let words = "\(number(hi)) games to \(love(lo))."
        return who.about(lead, Line("\(who.names[lead]) leads \(words)", "@\(lead)+", "leads_\(hi)_\(lo)"), Line(cap(words), "games_\(hi)_\(lo)"))
    }

    private static func setsLine(_ s: Score, _ who: Who) -> Line {
        if s.won[0] == s.won[1] { return Line("One set all.", "sets_all") }
        let lead = s.won[0] > s.won[1] ? 0 : 1
        return who.about(lead, Line("\(who.names[lead]) leads one set to love.", "@\(lead)+", "leads_set"), Line("One set to love.", "sets_1_0"))
    }

    /// What the umpire says after a point. ends: whether "Change ends." is said.
    static func announce(_ s: Score, _ events: [Event], _ who: Who, ends: Bool = true) -> [Line] {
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
            out.append(who.about(w, Line("Game, set and match, \(who.names[w]).", "match", "@\(w)"), Line("Game, set and match.", "match")))
            let results = s.sets.map { one -> (String, String) in
                let x = one.shown[w], y = one.shown[1 - w]
                return one.match ? ("\(number(x))–\(number(y))", "result_\(x)_\(y)") : ("\(love(x))–\(love(y))", "result_\(x)_\(y)")
            }
            out.append(Line(words: cap(results.map { $0.0 }.joined(separator: ", ")) + ".", say: results.map { $0.1 }))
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
            out.append(gamesLine(s, who))
            if tiebreak { out.append(Line("Tie-break.", "tiebreak")) }
        } else if point, let now = standing(s, who, fromLove: false) {
            out.append(now)
        }
        if ends && change { out.append(Line("Change ends.", "ends")) }
        return out
    }

    /// Before the first point: "Best of three sets. Ana to serve. Play."
    static func opening(_ s: Score, _ who: Who) -> [Line] {
        let side = s.serverNow
        var out = [s.format.sets == 1 ? Line("One set.", "one_set") : Line("Best of three sets.", "best_of_three")]
        if !who.names[side].isEmpty {
            out.append(Line(words: "\(who.names[side]) to serve.", say: who.said[side] ? ["@\(side)+", "to_serve"] : []))
        }
        out.append(Line("Play.", "play"))
        return out
    }

    /// Say It Again: the score as it stands, or a finished match's result.
    static func say(_ s: Score, _ who: Who) -> [Line] {
        if s.over, let w = s.winner { return announce(s, [.match(w)], who) }
        if let now = standing(s, who, fromLove: false) { return [now] }
        if let tb = s.tiebreak { return [tb.match ? Line("Match tie-break. First to ten.", "tiebreak_match") : Line("Tie-break.", "tiebreak")] }
        if s.games[0] + s.games[1] > 0 { return [gamesLine(s, who)] }
        if !s.sets.isEmpty { return [setsLine(s, who)] }
        return opening(s, who)
    }

    /// A point taken back: "Correction. Fifteen–all."
    static func correction(_ s: Score, _ who: Who) -> [Line] {
        [Line("Correction.", "correction"), standing(s, who, fromLove: true)].compactMap { $0 }
    }

    /// The sentences that can be said with these recordings, each whole or not at all, as one list of recordings a
    /// sentence. A name's is there when `said` put it in.
    static func sayable(_ call: [Line], _ have: (String) -> Bool) -> [[String]] {
        call.map { $0.say }.filter { say in !say.isEmpty && say.allSatisfy { $0.hasPrefix("@") || have($0) } }
    }

    static func words(_ call: [Line]) -> String { call.map { $0.words }.joined(separator: " ") }
}
