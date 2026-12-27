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
    let toss: Toss?
    /// Which of a pair serves first, where iPhone said; nil and it is asked here, as it always is for the other pair.
    let first: Int?
    /// When the court is booked to (ms), where iPhone said.
    let until: Double?

    enum What { case leave, refuse, setUp, begin }

    init?(_ dict: [String: Any]?) {
        guard let dict, let id = dict["id"] as? String, !id.isEmpty, let at = (dict["at"] as? NSNumber)?.doubleValue,
              let setup = dict["setup"] as? [String: Any] else { return nil }
        self.id = id
        self.at = at
        self.setup = Setup(setup)
        toss = Toss(dict["toss"] as? [String: Any])
        first = (dict["first"] as? NSNumber).map { $0.intValue == 1 ? 1 : 0 }
        until = (dict["until"] as? NSNumber)?.doubleValue
    }

    /// last: the one taken in before; playing: a match is in play here, which nothing from iPhone puts away.
    func what(now: Double, last: String, playing: Bool) -> What {
        if id <= last { return .leave }
        if playing { return .refuse }
        return now - at < Start.fresh ? .begin : .setUp
    }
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

/// The recordings iPhone has: those built into the app (Recordings.swift), and the names it has said are recorded there.
struct Clips {
    var names: Set<String> = []

    func has(_ id: String) -> Bool { id.hasPrefix("name_") ? names.contains(id) : Recordings.all.contains(id) }
    func hasName(_ spoken: String) -> Bool { !spoken.isEmpty && has(Clips.id(spoken, on: false)) && has(Clips.id(spoken, on: true)) }

    /// A name's recordings by the name's own words, worked out the same way on iPhone (src/core/names.js nameId; "2:" is how
    /// it was asked for): "name_1a2b3c4d", with "_on" for the one said when the sentence goes on, and "_t2" and "_t3" for
    /// its other takes.
    static func id(_ spoken: String, on: Bool) -> String {
        "name_" + String(format: "%08x", Match.fnv("2:" + spoken.lowercased())) + (on ? "_on" : "")
    }
}
