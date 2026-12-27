// The Watch app's pages: before a match, setting it up (StartView); its warm-up, if it has one; in it, the court, and below it (turn the Digital
// Crown, or swipe up) the few things that aren't a point (MoreView); after it, the result.

import SwiftUI
import WatchKit

struct RootView: View {
    @EnvironmentObject private var umpire: Umpire
    @State private var page = 0

    var body: some View {
        if let match = umpire.match {
            NavigationStack {
                if umpire.isOver {
                    ResultView(match: match)
                } else {
                    TabView(selection: $page) {
                        if let warm = umpire.warm { WarmView(warm: warm).tag(0) } else { CourtView(front: page == 0).tag(0) }
                        MoreView(page: $page).tag(1)
                    }
                    .tabViewStyle(.verticalPage)
                }
            }
            .onAppear { page = ["more", "server", "put", "court", "ending"].contains(umpire.shown) ? 1 : 0 }
        } else {
            StartView()
        }
    }
}

/// The warm-up: what is left of its five minutes, as large as it goes, then Time; and at any moment the way on.
struct WarmView: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.isLuminanceReduced) private var dimmed
    let warm: Warm

    var body: some View {
        VStack(spacing: 4) {
            Spacer(minLength: 0)
            TimelineView(.periodic(from: warm.from, by: 1)) { clock in
                let left = max(0, Int(warm.until.timeIntervalSince(clock.date).rounded(.up)))
                VStack(spacing: 0) {
                    if left > 0 { Text("Warm-Up").font(.system(size: 16, weight: .medium)).foregroundStyle(Color.soft) }
                    // with the wrist down it may be drawn too seldom for seconds
                    Text(left == 0 ? "Time" : dimmed ? "\((left + 59) / 60) min" : "\(left / 60):\(left % 60 < 10 ? "0" : "")\(left % 60)")
                        .font(.system(size: 64, weight: .semibold))
                        .monospacedDigit()
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(left == 0 ? "Time" : "Warm-up, \(left / 60) minutes \(left % 60) seconds left")
            }
            Spacer(minLength: 0)
            MainButton(title: "Start Match") { umpire.play() }
        }
    }
}

/// In a match, what isn't a point.
struct MoreView: View {
    @EnvironmentObject private var umpire: Umpire
    @Binding var page: Int
    @State private var asking = false
    @State private var choosing = false
    @State private var putting = false
    @State private var booking = false

    var body: some View {
        ScrollView {
            VStack(spacing: 6) {
                PulseView()
                // from iPhone, where it is calling: the Watch itself never makes a sound
                if umpire.warm == nil && (umpire.board || umpire.shown != nil) { row("Say It Again", "megaphone.fill") { umpire.sayAgain() } }
                if umpire.warm == nil { row("Set Score", "plusminus") { putting = true } }
                // in singles there is only the other one; in doubles, whoever it is by name
                row("Change Server", "tennisball.fill") {
                    guard let match = umpire.match else { return }
                    if match.setup.isPair(0) || match.setup.isPair(1) { choosing = true } else { umpire.serves(1 - match.score.turnNow.side); page = 0 }
                }
                Button { booking = true } label: { label("Court Time", "clock", value: umpire.courtUntil.map { "Until \(CourtTimeView.words($0))" }) }
                Button(role: .destructive) { asking = true } label: { label("End Match", "flag.checkered", .red) }
            }
            .buttonBorderShape(.capsule)
            .tint(Color.soft)
        }
        // each sheet's own ✕ in grey: the app's lime would fill it, with its cross in white
        .sheet(isPresented: $choosing) { ServerView { choosing = false; page = 0 }.tint(Color.key) }
        .sheet(isPresented: $putting) { if let match = umpire.match { SetScoreView(match: match) { putting = false; page = 0 }.tint(Color.key) } }
        .sheet(isPresented: $booking) { NavigationStack { CourtTimeView { booking = false } }.tint(Color.key) }
        .onAppear {
            switch umpire.shown {
            case "server": choosing = true
            case "put", "putting": putting = true
            case "court": booking = true
            case "ending": asking = true
            default: break
            }
        }
        .confirmationDialog("End this match?", isPresented: $asking, titleVisibility: .visible) {
            Button(played ? "Not Finished" : "End Match", role: .destructive) { umpire.endMatch() }
            if played, let labels = umpire.match?.setup.labels {
                // if somebody couldn't go on, the other side wins
                Button("\(ResultView.whole(labels[0])) Retired") { umpire.endMatch(retired: 0) }
                Button("\(ResultView.whole(labels[1])) Retired") { umpire.endMatch(retired: 1) }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(played ? "The score as it stands is kept." : "No point has been played, so it isn’t kept.")
        }
    }

    private var played: Bool { umpire.match?.won.isEmpty == false }

    private func row(_ title: String, _ symbol: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { label(title, symbol) }
    }

    private func label(_ title: String, _ symbol: String, _ colour: Color? = nil, value: String? = nil) -> some View {
        HStack(spacing: 8) {
            Image(systemName: symbol).frame(width: 21).foregroundStyle(colour ?? Color.soft)
            VStack(alignment: .leading, spacing: 0) {
                Text(title).foregroundStyle(colour ?? Color.white).lineLimit(1).minimumScaleFactor(0.7)
                if let value { Text(value).font(.system(size: 13)).foregroundStyle(Color.soft).lineLimit(1) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .font(.system(size: 17, weight: .medium))
    }
}

/// The heart rate now, beside its heart as in Apple's Workout, and the calories so far, while the match is a workout. A
/// little smaller on the smallest watches, where four figures of calories would not fit, and clear of the Crown's bar.
private struct PulseView: View {
    @ObservedObject private var pulse = Pulse.shared

    var body: some View {
        if pulse.heart > 0 || pulse.kcal > 0 {
            ViewThatFits(in: .horizontal) {
                line(26)
                line(21)
                line(18)
            }
            .padding(.leading, 6)
            .padding(.trailing, 14)
            .padding(.bottom, 4)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel([pulse.heart > 0 ? "\(pulse.heart) beats a minute" : nil, pulse.kcal > 0 ? "\(pulse.kcal) kilocalories" : nil].compactMap { $0 }.joined(separator: ", "))
        }
    }

    private func line(_ size: CGFloat) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
            if pulse.heart > 0 {
                Image(systemName: "heart.fill").font(.system(size: size * 0.6)).foregroundStyle(Color.red).padding(.trailing, 5)
                Text("\(pulse.heart)").font(.system(size: size, weight: .semibold)).monospacedDigit().fixedSize()
            }
            Spacer(minLength: 8)
            if pulse.kcal > 0 {
                Text("\(pulse.kcal)").font(.system(size: size, weight: .semibold)).monospacedDigit().fixedSize()
                Text("kcal").font(.system(size: 13)).foregroundStyle(Color.soft).padding(.leading, 3).fixedSize()
            }
        }
    }
}

/// What was measured during a match, two figures to a line.
private struct MeasuredView: View {
    let of: Measured

    private var figures: [(String, String)] {
        [(of.kcal > 0 ? "\(of.kcal)" : "", "kcal"), (of.metres >= 100 ? String(format: "%.1f", Double(of.metres) / 1000) : "", "km"),
         (of.heart > 0 ? "\(of.heart)" : "", "avg bpm"), (of.peak > 0 ? "\(of.peak)" : "", "max bpm")].filter { !$0.0.isEmpty }
    }

    var body: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)], spacing: 6) {
            ForEach(figures, id: \.1) { value, unit in
                VStack(alignment: .leading, spacing: 0) {
                    Text(value).font(.system(size: 21, weight: .semibold)).monospacedDigit()
                    Text(unit).font(.system(size: 12)).foregroundStyle(Color.soft)
                }
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.control))
                .accessibilityElement(children: .combine)
            }
        }
    }
}

/// Whoever is serving now, by name: for a match set up the wrong way round, or a pair that changed its order between sets.
/// The points stay as they are.
struct ServerView: View {
    @EnvironmentObject private var umpire: Umpire
    let done: () -> Void

    var body: some View {
        NavigationStack {
            List {
                if let match = umpire.match {
                    ForEach([0, 1], id: \.self) { side in
                        if match.setup.isPair(side) {
                            ForEach(0..<2, id: \.self) { i in name(match.setup.players[side][i], side, i, match) }
                        } else {
                            name(match.setup.labels[side], side, nil, match)
                        }
                    }
                }
            }
            .navigationTitle("Serving Now")
        }
    }

    private func name(_ name: String, _ side: Int, _ player: Int?, _ match: Match) -> some View {
        let now = match.score.serverNow == side && match.server == player
        return Button { umpire.serves(side, player); done() } label: {
            HStack {
                Text(name).lineLimit(1).minimumScaleFactor(0.7)
                Spacer(minLength: 0)
                if now { Image(systemName: "checkmark").foregroundStyle(Color.lime) }
            }
        }
        .accessibilityAddTraits(now ? .isSelected : [])
    }
}

/// A match won, or ended: who, the sets, and what was measured, which comes a few seconds after, as the workout is saved.
struct ResultView: View {
    @EnvironmentObject private var umpire: Umpire
    let match: Match

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                VStack(spacing: 2) {
                    Text(title)
                        .font(.system(size: 20, weight: .semibold))
                        .multilineTextAlignment(.center)
                        .minimumScaleFactor(0.7)
                    Text(match.sets(from: match.winner ?? 0))
                        .font(.system(size: 34, weight: .semibold))
                        .monospacedDigit()
                        .foregroundStyle(Color.side(match.winner ?? 1))
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                    if !match.score.over, let gone = match.retired { Text("\(ResultView.whole(match.setup.labels[gone])) retired").font(.system(size: 14)).foregroundStyle(Color.soft).lineLimit(1).minimumScaleFactor(0.7) }
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 6)
                .accessibilityElement(children: .combine)
                if let measured = match.body {
                    MeasuredView(of: measured)
                } else if umpire.settings.workout && Workout.shared.refused {
                    note("Heart rate and calories weren’t measured. On iPhone, open Settings, Privacy & Security, Health, then Umpire.")
                }
                note("Its numbers and its reel are on iPhone.")
                MainButton(title: "Done") { umpire.done() }
                if umpire.canUndo {
                    Button { umpire.undo() } label: { Label("Undo", systemImage: "arrow.uturn.backward").font(.system(size: 16, weight: .medium)) }
                        .accessibilityLabel(umpire.canPutBack ? "Undo" : "Undo the Last Point")
                }
            }
        }
    }

    private func note(_ words: String) -> some View {
        Text(words)
            .font(.system(size: 13))
            .foregroundStyle(Color.soft)
            .multilineTextAlignment(.center)
    }

    /// "We" and "They" where a side has no name (iPhone's retiredWords, src/ui/end.js).
    static func whole(_ label: String) -> String { ["Us": "We", "Them": "They"][label] ?? label }

    private var title: String {
        guard let w = match.winner else { return "Match Ended" }
        let name = match.setup.names[w]
        if name.isEmpty { return w == 0 ? "You Win" : "They Win" }
        return match.setup.doubles && name.contains("&") ? "\(name) Win" : "\(name) Wins"
    }
}
