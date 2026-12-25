// The Watch app's pages: before a match, setting it up (StartView); in one, the court, and below it (turn the Digital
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
                        CourtView(front: page == 0).tag(0)
                        MoreView(page: $page).tag(1)
                    }
                    .tabViewStyle(.verticalPage)
                }
            }
            .onAppear { page = ["more", "server"].contains(umpire.shown) ? 1 : 0 }
        } else {
            StartView()
        }
    }
}

/// In a match, what isn't a point.
struct MoreView: View {
    @EnvironmentObject private var umpire: Umpire
    @Binding var page: Int
    @State private var asking = false
    @State private var choosing = false

    var body: some View {
        ScrollView {
            VStack(spacing: 6) {
                row("Say It Again", "megaphone.fill") { umpire.sayAgain() }
                Button { umpire.change { $0.calls.toggle() } } label: {
                    label(umpire.settings.calls ? "Calls On" : "Calls Off", umpire.settings.calls ? "speaker.wave.2.fill" : "speaker.slash.fill")
                }
                .accessibilityLabel("Calls")
                .accessibilityValue(umpire.settings.calls ? "On" : "Off")
                // in singles there is only the other one; in doubles, whoever it is by name
                row("Change Server", "tennisball.fill") {
                    guard let match = umpire.match else { return }
                    if match.setup.isPair(0) || match.setup.isPair(1) { choosing = true } else { umpire.serves(1 - match.score.turnNow.side); page = 0 }
                }
                Button(role: .destructive) { asking = true } label: { label("End Match", "flag.checkered") }
            }
            .buttonBorderShape(.roundedRectangle(radius: 16))
        }
        .sheet(isPresented: $choosing) { ServerView { choosing = false; page = 0 } }
        .onAppear { if umpire.shown == "server" { choosing = true } }
        .confirmationDialog("End this match?", isPresented: $asking, titleVisibility: .visible) {
            Button("End Match", role: .destructive) { umpire.endMatch() }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("The score as it stands is kept.")
        }
    }

    private func row(_ title: String, _ symbol: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { label(title, symbol) }
    }

    private func label(_ title: String, _ symbol: String) -> some View {
        HStack(spacing: 10) {
            Image(systemName: symbol).frame(width: 24)
            Text(title).lineLimit(1).minimumScaleFactor(0.7)
            Spacer(minLength: 0)
        }
        .font(.system(size: 17, weight: .medium))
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

/// A match won, or ended: who, and the sets.
struct ResultView: View {
    @EnvironmentObject private var umpire: Umpire
    let match: Match

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                VStack(spacing: 2) {
                    Text(title)
                        .font(.system(size: 22, weight: .bold))
                        .multilineTextAlignment(.center)
                        .minimumScaleFactor(0.7)
                    Text(match.sets(from: match.score.winner ?? 0))
                        .font(.system(size: 26, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(Color.lime)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 12)
                .padding(.horizontal, 10)
                .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(LinearGradient(colors: [.courtTop, .court], startPoint: .top, endPoint: .bottom)))
                .accessibilityElement(children: .combine)
                Text("Its numbers and its reel are on iPhone.")
                    .font(.system(size: 13))
                    .foregroundStyle(Color.soft)
                    .multilineTextAlignment(.center)
                MainButton(title: "Done") { umpire.done() }
                if match.canTakeBack {
                    Button { umpire.undo() } label: { Label("Undo", systemImage: "arrow.uturn.backward").font(.system(size: 16, weight: .medium)) }
                        .accessibilityLabel("Undo the Last Point")
                }
            }
        }
    }

    private var title: String {
        guard let w = match.score.winner else { return "Match Ended" }
        let name = match.setup.names[w]
        if name.isEmpty { return w == 0 ? "You Win" : "They Win" }
        return match.setup.doubles && name.contains("&") ? "\(name) Win" : "\(name) Wins"
    }
}
