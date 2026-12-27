// Two things put in by hand from the page under the court: the score, where a game went by unseen (Set Score), and when the court is booked
// to (Court Time, before a match too).

import SwiftUI

/// The games of the set being played and the points of the game, each turned with the Digital Crown: yours in lime, the other side's in
/// white. The tick is there for a score there can be, and Undo takes the whole of it back.
struct SetScoreView: View {
    @EnvironmentObject private var umpire: Umpire
    let match: Match
    let done: () -> Void
    @State private var games: [Int]
    @State private var points: [Int]

    init(match: Match, done: @escaping () -> Void) {
        self.match = match
        self.done = done
        _games = State(initialValue: match.score.games)
        _points = State(initialValue: SetScoreView.counted(match.score))
    }

    /// Deuce and what follows it are counted on and on: here they are three all, or four to three.
    private static func counted(_ s: Score) -> [Int] {
        guard s.tiebreak == nil, s.points.min()! >= 3 else { return s.points }
        let d = s.points[0] - s.points[1]
        return d == 0 ? [3, 3] : d > 0 ? [4, 3] : [3, 4]
    }

    /// The games as they were, the points are the game's in play; other games begin one, or a tie-break at as many all.
    private var tiebreak: Bool {
        if match.score.tiebreak?.match == true { return true }
        return games == [match.setup.format.games, match.setup.format.games]
    }
    private var changed: Bool { games != match.score.games }
    /// Where the match's own points stand past deuce, and nothing of them is turned, they are what they were.
    private var stand: Bool { match.takes(games: games, points: points) }

    var body: some View {
        NavigationStack {
            VStack(spacing: 3) {
                HStack(spacing: 6) { name(0); name(1) }
                if match.score.tiebreak?.match != true { wheels("Games", $games, Array(0...(match.setup.format.games + 1))) { "\($0)" } }
                wheels("Points", $points, tiebreak ? Array(0...30) : match.setup.format.deciding ? [0, 1, 2, 3] : [0, 1, 2, 3, 4]) { tiebreak ? "\($0)" : ["0", "15", "30", "40", "Ad"][min(4, $0)] }
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(action: done) { Image(systemName: "xmark") }.accessibilityLabel("Cancel") }
                ToolbarItem(placement: .confirmationAction) {
                    Button { umpire.put(games: games, points: points); done() } label: { Image(systemName: "checkmark").foregroundStyle(stand ? Color.onLime : Color.soft) }
                        .tint(stand ? Color.lime : Color.key)
                        .disabled(!stand)
                        .accessibilityLabel("Save")
                }
            }
            .onAppear { if umpire.shown == "putting" { points = [3, 1] } }
            .onChange(of: games) { _, _ in if changed || points.max()! > 4 { points = changed ? [0, 0] : SetScoreView.counted(match.score) } }
            // an advantage is over forty, and there is only one
            .onChange(of: points) { was, now in
                guard !tiebreak else { return }
                if now[0] == 4 && now[1] != 3 { points = was[1] != now[1] ? [3, now[1]] : [4, 3] } else if now[1] == 4 && now[0] != 3 { points = was[0] != now[0] ? [now[0], 3] : [3, 4] }
            }
        }
    }

    private func name(_ side: Int) -> some View {
        Text(match.setup.labels[side])
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(Color.side(side))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .frame(maxWidth: .infinity)
            .accessibilityHidden(true)
    }

    private func wheels(_ what: String, _ of: Binding<[Int]>, _ all: [Int], _ words: @escaping (Int) -> String) -> some View {
        HStack(spacing: 6) {
            ForEach(0..<2, id: \.self) { side in
                Picker(what, selection: Binding(get: { of.wrappedValue[side] }, set: { of.wrappedValue[side] = $0 })) {
                    ForEach(all, id: \.self) { n in
                        Text(words(n)).font(.system(size: 26, weight: .semibold)).monospacedDigit().foregroundStyle(Color.side(side)).tag(n)
                    }
                }
                .pickerStyle(.wheel)
                .labelsHidden()
                .accessibilityLabel("\(what), \(match.setup.labels[side])")
            }
        }
    }
}

/// Until when, by the quarter of an hour; Off, first.
struct CourtTimeView: View {
    @EnvironmentObject private var umpire: Umpire
    let done: () -> Void
    @State private var times = Match.courtTimes().map { Date(timeIntervalSince1970: $0 / 1000) }

    static func words(_ time: Date) -> String { time.formatted(date: .omitted, time: .shortened) }

    var body: some View {
        List {
            Section {
                choice("Off", nil)
                ForEach(all, id: \.self) { time in choice(CourtTimeView.words(time), time) }
            } footer: {
                Text("Apple Watch taps your wrist with 10 minutes left, with 5, and when time’s up.")
            }
        }
        .navigationTitle("Court Time")
    }

    private var all: [Date] {
        guard let now = umpire.courtUntil, now > Date(), !times.contains(now) else { return times }
        return (times + [now]).sorted()
    }

    private func choice(_ words: String, _ time: Date?) -> some View {
        let on = umpire.courtUntil == time
        return Button { umpire.court(until: time); done() } label: {
            HStack {
                Text(words)
                Spacer(minLength: 0)
                if on { Image(systemName: "checkmark").foregroundStyle(Color.lime) }
            }
        }
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}
