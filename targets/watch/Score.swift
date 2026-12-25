// Keeping the score of a tennis match, on the Watch itself, with no iPhone needed. The twin of src/core/score.js: told
// who won each point, it works out the games, the sets, the tie-breaks, who serves and when the players change ends.
// The two are held together by test/golden.json (tools/swift-check), so a rule changed in one is changed in both.
//
// Foundation only: it is also built and checked on a computer without a Watch.

import Foundation

struct Format: Equatable {
    static let games = 6           // games to win a set, two clear; a tie-break at six all
    static let tiebreakTo = 7
    static let matchTiebreakTo = 10

    var sets: Int = 3              // 3 (best of three) or 1
    var finalTiebreak: Bool = false // a match tie-break to ten in place of the final set
    var deciding: Bool = false     // at deuce the next point wins the game (Sudden-Death Deuce)
    var timed: Bool = false        // the change of ends is timed (Score.rest), which changes nothing in the score

    var setsToWin: Int { sets == 1 ? 1 : 2 }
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

    init(server: Int = 0, format: Format = Format()) {
        self.server = server
        self.format = format
    }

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
            endSet(side, played, match: tb.match, &events)
            tiebreak = nil
            end = next
            startFinal(&events)
            if moved && !over { events.append(.ends) }
            return
        }
        points = [0, 0]
        server = 1 - server
        let odd = (games[0] + games[1]) % 2 == 1
        if odd { end = 1 - end }
        if games[side] >= Format.games && games[side] - games[1 - side] >= 2 {
            endSet(side, nil, match: false, &events)
            startFinal(&events)
        } else if games[0] == Format.games && games[1] == Format.games {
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
        tiebreak = Tiebreak(to: Format.matchTiebreakTo, first: server, end: end, match: true)
        events.append(.tiebreak(match: true))
    }

    /// Whose turn it is to serve: the side, and how many games of this set it has served before this one, a tie-break's
    /// turns counted on from them. In doubles that says which of the pair it is (Match.server).
    var turnNow: (side: Int, n: Int) {
        guard let tb = tiebreak else { return (server, (games[0] + games[1]) / 2) }
        let turns = (points[0] + points[1] + 1) / 2
        return (serverNow, (tb.match ? 0 : Format.games) + turns / 2)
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
