// Keeping the score of a tennis match, on the Watch itself, with no iPhone needed. The twin of src/core/score.js: told
// who won each point, it works out the games, the sets, the tie-breaks, who serves and when the players change ends.
// The two are held together by test/golden.json (tools/swift-check), so a rule changed in one is changed in both.
//
// Foundation only: it is also built and checked on a computer without a Watch.

import Foundation

struct Format: Equatable {
    static let usual = 6           // games to win a set, two clear; a tie-break at as many all
    static let tiebreakTo = 7
    static let matchTiebreakTo = 10
    static let warmUsual = 5       // minutes of warm-up until they set it, and how short or long it can be (src/core/score.js WARM)
    static let warmUps = 1...20

    var sets: Int = 3              // 3 (best of three) or 1
    var games: Int = usual         // 6, or 4 for short sets; with one set 8 too, a pro set, and 0: a match tie-break on its own
    var finalTiebreak: Bool = false // a match tie-break to ten in place of the final set
    var deciding: Bool = false     // at deuce the next point wins the game (Sudden-Death Deuce)
    var timed: Bool = false        // the change of ends is timed (Score.rest), which changes nothing in the score
    var warm: Bool = false         // a warm-up before it begins, which changes nothing in it either
    var warmFor: Int = warmUsual   // how many minutes of it

    var setsToWin: Int { sets == 1 ? 1 : 2 }

    /// How long it is, one of four, as iPhone's menu has them (src/core/setup.js); with sets to play, they can be short ones too.
    enum Length: Hashable { case three, one, pro, tiebreak }
    var length: Length {
        get { sets != 1 ? .three : games == 0 ? .tiebreak : games == 8 ? .pro : .one }
        set {
            let set = short ? 4 : Format.usual
            sets = newValue == .three ? 3 : 1
            games = newValue == .tiebreak ? 0 : newValue == .pro ? 8 : set
        }
    }
    var short: Bool {
        get { games == 4 }
        set { games = newValue ? 4 : Format.usual }
    }
}

/// What of a format the score follows, as a match's earlier rules are kept (src/core/match.js ruleOf).
struct Rule: Equatable {
    var sets: Int, games: Int, finalTiebreak: Bool, deciding: Bool

    init(_ f: Format) {
        sets = f.sets == 1 ? 1 : 3
        games = f.games
        finalTiebreak = f.sets != 1 && f.finalTiebreak
        deciding = f.games > 0 && f.deciding
    }
    init(_ dict: [String: Any]) {
        self.init(Setup(["format": dict]).format)
    }
    var plain: [String: Any] { ["sets": sets, "games": games, "final": finalTiebreak ? "tiebreak" : "set", "deciding": deciding] }
}
extension Format {
    /// This one, played by those rules.
    func by(_ rule: Rule) -> Format {
        var f = self
        f.sets = rule.sets
        f.games = rule.games
        f.finalTiebreak = rule.finalTiebreak
        f.deciding = rule.deciding
        return f
    }
}
/// How a match was played before its rules were changed, as far as so many points (match.js earlier).
struct Span: Equatable {
    var to: Int
    var rule: Rule
}

enum Event: Equatable {
    case point(Int), game(Int), set(Int), match(Int), tiebreak(match: Bool), ends
}

struct FinishedSet: Equatable {
    var games: [Int]
    var tiebreak: [Int]?
    var match: Bool
    /// What a scoreboard shows of it: its games, or a match tie-break's points.
    var shown: [Int] { match ? (tiebreak ?? games) : games }
}

struct Score: Equatable {
    struct Tiebreak: Equatable {
        var to: Int
        var first: Int
        var end: Int
        var match: Bool
    }

    var format = Format()
    var server = 0
    var end = 0
    var points = [0, 0]
    var games = [0, 0]
    var sets: [FinishedSet] = []
    var won = [0, 0]
    var tiebreak: Tiebreak? = nil
    var over = false
    var winner: Int? = nil
    /// How many games in a row have ended with the short call, the last among them (score.js QUIET): never more than three,
    /// and never at eight games to seven, which has no recording.
    private(set) var quiet = 0
    static let mostQuiet = 3
    /// The rules still to come, each after so many points, and how many there have been: only of a match whose rules were changed.
    private var later: [Span] = []
    private var played = 0

    /// earlier: how it was played before its rules were changed, the first of them first (score.js newScore).
    init(server: Int = 0, format: Format = Format(), earlier: [Span] = []) {
        self.server = server
        self.format = earlier.first.map { format.by($0.rule) } ?? format
        if self.format.games == 0 { tiebreak = matchTiebreak }
        later = earlier.enumerated().map { i, x in Span(to: x.to, rule: i + 1 < earlier.count ? earlier[i + 1].rule : Rule(format)) }
    }

    /// Played by other rules from here. What the next game is follows from them, where it hasn't begun (score.js nowUnder).
    mutating func now(under rule: Rule) {
        format = format.by(rule)
        if over || format.games == 0 || points[0] + points[1] > 0 {
            // deuce is deuce, however often they have been there, where the next point now wins the game
            if !over && tiebreak == nil && format.deciding && points[0] == points[1] && points[0] > 3 { points = [3, 3] }
            return
        }
        tiebreak = nil
        if format.sets != 1 && won == [1, 1] && format.finalTiebreak && games == [0, 0] {
            tiebreak = matchTiebreak
        } else if games[0] == games[1] && games[0] >= format.games {
            tiebreak = Tiebreak(to: Format.tiebreakTo, first: server, end: end, match: false)
        }
    }

    private var matchTiebreak: Tiebreak { Tiebreak(to: Format.matchTiebreakTo, first: server, end: end, match: true) }

    /// Who serves the point about to be played. In a tie-break: one point, then two each.
    var serverNow: Int {
        guard let tb = tiebreak else { return server }
        let n = points[0] + points[1]
        return ((n + 1) / 2) % 2 == 0 ? tb.first : 1 - tb.first
    }

    /// A point to side 0 or 1, and what happened, in order. A match that is over takes no more.
    mutating func point(_ side: Int) -> [Event] {
        guard !over, side == 0 || side == 1 else { return [] }
        var events: [Event] = [.point(side)]
        points[side] += 1
        let mine = points[side]
        let theirs = points[1 - side]
        if let tb = tiebreak {
            if mine >= tb.to && mine - theirs >= 2 {
                endGame(side, &events)
            } else if (mine + theirs) % 6 == 0 {
                end = 1 - end
                events.append(.ends)
            }
        } else if mine >= 4 && (mine - theirs >= 2 || format.deciding) {
            endGame(side, &events)
        }
        if !later.isEmpty {
            played += 1
            while let next = later.first, next.to <= played {
                now(under: next.rule)
                later.removeFirst()
            }
            if later.isEmpty { played = 0 }
        }
        return events
    }

    private mutating func endGame(_ side: Int, _ events: inout [Event]) {
        games[side] += 1
        events.append(.game(side))
        if let tb = tiebreak {
            // a tie-break counts as one game: the next set starts from the ends opposite to those it started at
            let next = 1 - tb.end
            let moved = next != end
            let played = points
            server = 1 - tb.first
            // played at four all, in a set that has since become one to six: it was a game like the others
            if !tb.match && games[side] <= format.games {
                points = [0, 0]
                tiebreak = nil
                end = next
                if moved { events.append(.ends) }
                return
            }
            endSet(side, played, match: tb.match, &events)
            tiebreak = nil
            end = next
            startFinal(&events)
            if moved && !over { events.append(.ends) }
            return
        }
        points = [0, 0]
        quiet = side == server && games[0] + games[1] > 1 && games[side] < 8 && quiet < Score.mostQuiet ? quiet + 1 : 0
        server = 1 - server
        let odd = (games[0] + games[1]) % 2 == 1
        if odd { end = 1 - end }
        if games[side] >= format.games && games[side] - games[1 - side] >= 2 {
            quiet = 0
            endSet(side, nil, match: false, &events)
            startFinal(&events)
        } else if games[0] == games[1] && games[0] >= format.games {
            quiet = 0
            tiebreak = Tiebreak(to: Format.tiebreakTo, first: server, end: end, match: false)
            events.append(.tiebreak(match: false))
        }
        if odd && !over { events.append(.ends) }
    }

    private mutating func endSet(_ side: Int, _ played: [Int]?, match: Bool, _ events: inout [Event]) {
        sets.append(FinishedSet(games: games, tiebreak: played, match: match))
        won[side] += 1
        events.append(.set(side))
        points = [0, 0]
        if won[side] >= format.setsToWin {
            over = true
            winner = side
            events.append(.match(side))
            return
        }
        games = [0, 0]
    }

    private mutating func startFinal(_ events: inout [Event]) {
        guard !over, format.sets != 1, won == [1, 1], format.finalTiebreak else { return }
        tiebreak = matchTiebreak
        events.append(.tiebreak(match: true))
    }

    /// Whose turn it is to serve: the side, and how many games of this set it has served before this one, a tie-break's
    /// turns counted on from them. In doubles that says which of the pair it is (Match.server).
    var turnNow: (side: Int, n: Int) {
        guard let tb = tiebreak else { return (server, (games[0] + games[1]) / 2) }
        let turns = (points[0] + points[1] + 1) / 2
        return (serverNow, (tb.match ? 0 : games[0]) + turns / 2)
    }

    /// The rest a point is followed by, in seconds: 90 at a change of ends, two minutes between sets, and none after a
    /// set's first game or in a tie-break, where the players change ends and play on.
    func rest(after events: [Event]) -> Int {
        var game = false, set = false
        for event in events {
            if case .game = event { game = true }
            if case .set = event { set = true }
        }
        guard !over, game else { return 0 }
        if set { return 120 }
        return events.contains(.ends) && games[0] + games[1] > 1 ? 90 : 0
    }
    /// How much of a rest is left as the umpire says "Time."
    static let time = 30

    /// Whether the point about to be played decides its game: deuce, where the next point wins it.
    var isDecider: Bool { !over && tiebreak == nil && format.deciding && points == [3, 3] }

    // MARK: What a scoreboard shows, side 0's first

    /// "0" "15" "30" "40" "Ad" ("" for the side without the advantage), or a tie-break's points.
    var shownPoints: [String] {
        if over { return ["", ""] }
        let a = points[0], b = points[1]
        if tiebreak != nil { return ["\(a)", "\(b)"] }
        if a >= 3 && b >= 3 { return a == b ? ["40", "40"] : a > b ? ["Ad", ""] : ["", "Ad"] }
        let names = ["0", "15", "30", "40"]
        return [names[a], names[b]]
    }

    /// This set's games; nil in a match tie-break, and once the match is over.
    var shownGames: [Int]? { over || tiebreak?.match == true ? nil : games }
}
