// What iPhone asks of the Watch: a match set up there and to be begun here, and what it wants called. And what it can
// say, so that a call is only ever put together from recordings it has.

import Foundation

/// A match set up on iPhone (src/core/state.js startOf). It is told again each time the Watch opens, so that it is there
/// whichever of the two is opened first; its id, which the match then has, is what makes it begin once.
struct Start: Equatable {
    /// It begins by itself for this long after Start was tapped on iPhone; after that somebody opened the Watch for another reason.
    static let fresh: Double = 10 * 60 * 1000
    /// A match nobody has scored in for this long was left, and makes way for one asked for on iPhone (src/core/state.js LEFT).
    static let left: Double = 3 * 60 * 60 * 1000

    let id: String
    let at: Double
    let setup: Setup
    /// When the court is booked to (ms), where iPhone said.
    let until: Double?

    enum What { case leave, refuse, setUp, begin }

    init?(_ dict: [String: Any]?) {
        guard let dict, let id = dict["id"] as? String, !id.isEmpty, let at = (dict["at"] as? NSNumber)?.doubleValue,
              let setup = dict["setup"] as? [String: Any] else { return nil }
        self.id = id
        self.at = at
        self.setup = Setup(setup)
        until = (dict["until"] as? NSNumber)?.doubleValue
    }

    /// last: the one taken in before; playing: a match is in play here, which nothing from iPhone puts away.
    func what(now: Double, last: String, playing: Bool) -> What {
        if id <= last { return .leave }
        if playing { return .refuse }
        return now - at < Start.fresh ? .begin : .setUp
    }
}

/// How a match opens, where that is said on iPhone (src/core/state.js opens): each thing said since it last heard from here, all of it
/// together, as only the latest word reaches a Watch that was away. It is done once, and iPhone told so.
struct Opens: Equatable {
    let id: String
    let at: Double
    /// When its warm-up is to be over, made longer or shorter as it runs.
    let until: Date?
    /// Its warm-up is over, which who serves first says too.
    let warm: Bool
    private let toss: Toss?
    private let server: Int?
    private let player: Int?
    private let play: Bool

    init?(_ dict: [String: Any]?) {
        guard let dict, let id = dict["id"] as? String, !id.isEmpty, let at = (dict["at"] as? NSNumber)?.doubleValue else { return nil }
        self.id = id
        self.at = at
        until = (dict["until"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) }
        toss = Toss(dict["toss"] as? [String: Any])
        server = (dict["server"] as? NSNumber).flatMap { [0, 1].contains($0.intValue) ? $0.intValue : nil }
        player = (dict["player"] as? NSNumber).flatMap { [0, 1].contains($0.intValue) ? $0.intValue : nil }
        play = (dict["play"] as? NSNumber)?.boolValue ?? false
        warm = (dict["warm"] as? NSNumber)?.boolValue ?? false || toss != nil || server != nil
    }

    /// The match once it is done (asOpened).
    func done(_ match: Match, at time: Double = Match.now()) -> Match {
        guard match.id == id, match.waits != nil else { return match }
        var next = match
        if let toss { next.toss(toss, at: time) }
        if let server { next.servesFirst(server, player, at: time) }
        if play, next.waits == .play { next.plays(at: time) }
        return next
    }
}

/// The rules of a match changed on iPhone as it is played, or, with the match, one that is over taken up again there to be played on here
/// (src/core/state.js). Told again each time the Watch opens, and done once.
struct NewRules {
    let id: String
    let at: Double
    let format: Format
    /// Its court booked to (ms), where that was changed too; none for a court that isn't booked any more.
    let until: Double??
    let match: Match?

    init?(_ dict: [String: Any]?) {
        guard let dict, let id = dict["id"] as? String, !id.isEmpty, let at = (dict["at"] as? NSNumber)?.doubleValue, let format = dict["format"] as? [String: Any] else { return nil }
        self.id = id
        self.at = at
        self.format = Setup(["format": format]).format
        // 0 for a court not booked any more: nothing empty reaches the Watch
        until = dict["until"].map { ($0 as? NSNumber).flatMap { $0.doubleValue > 0 ? $0.doubleValue : nil } }
        match = Match(dict["match"] as? [String: Any]).flatMap { $0.id == id && $0.isOver && !$0.won.isEmpty ? $0 : nil }
    }

    /// What the Watch says of it where it can't be, for another match in play (src/core/state.js askOf). Not by way of Int, which is 32 bits
    /// long on a Watch up to Series 8.
    var refusal: String { "\(id) " + String(format: "%.0f", at) }
}

/// A match ended on iPhone (src/core/state.js letGo), told again each time the Watch opens. One that has gone on here since
/// is still being played.
struct Ended: Equatable {
    let id: String
    let at: Double
    /// The side that couldn't go on, where that is why.
    let retired: Int?

    init?(_ dict: [String: Any]?) {
        guard let dict, let id = dict["id"] as? String, !id.isEmpty, let at = (dict["at"] as? NSNumber)?.doubleValue else { return nil }
        self.id = id
        self.at = at
        retired = (dict["retired"] as? NSNumber).flatMap { [0, 1].contains($0.intValue) ? $0.intValue : nil }
    }

    func ends(_ match: Match?) -> Bool {
        guard let match else { return false }
        return match.id == id && !match.isOver && match.at <= at
    }
}

/// A player's name changed on iPhone (src/core/rename.js): the last forty are told each time, and each is done here once.
struct Renamed: Equatable {
    let from: String
    let to: String
    let at: Double

    init?(_ dict: [String: Any]) {
        guard let from = dict["from"] as? String, let to = dict["to"] as? String, !from.isEmpty, !to.isEmpty, let at = (dict["at"] as? NSNumber)?.doubleValue, at > 0 else { return nil }
        self.from = from
        self.to = to
        self.at = at
    }

    private func same(_ name: String, _ other: String) -> Bool { name.lowercased() == other.lowercased() }

    /// The names of a match, the two that are one by now kept to one seat where it is still to be played.
    func names(_ players: [[String]], toCome: Bool = false) -> [[String]] {
        let both = toCome && !same(from, to) && players.joined().contains { same($0, to) }
        return players.map { $0.map { !$0.isEmpty && same($0, from) ? (both ? "" : to) : $0 } }
    }
    func people(_ list: [String]) -> [String] {
        guard list.contains(where: { same($0, from) }) else { return list }
        return list.filter { same($0, from) || !same($0, to) }.map { same($0, from) ? to : $0 }
    }
}

/// What iPhone calls besides the score: a change of ends, who serves as a game begins, and faults.
struct Says: Equatable {
    var ends = true
    var server = true
    var faults = false

    init() {}
    init(_ dict: [String: Any]) {
        ends = (dict["ends"] as? NSNumber)?.boolValue ?? true
        server = (dict["server"] as? NSNumber)?.boolValue ?? true
        faults = (dict["faults"] as? NSNumber)?.boolValue ?? false
    }
    var plain: [String: Any] { ["ends": ends, "server": server, "faults": faults] }
}
