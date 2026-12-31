// The Watch app's pages: before a match, setting it up (StartView); as it opens, its warm-up and who serves first (Opening.swift); in it, the court, and below it (turn the Digital
// Crown, or swipe up) the few things that aren't a point (MoreView); after it, the result.

import SwiftUI
import WatchKit

struct RootView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        if let match = umpire.match {
            NavigationStack {
                if umpire.isOver {
                    ResultView(match: match)
                } else {
                    TabView(selection: $umpire.page) {
                        if let warm = umpire.warm { WarmView(warm: warm).tag(0) } else { CourtView(front: umpire.page == 0).tag(0) }
                        MoreView(page: $umpire.page).tag(1)
                    }
                    .tabViewStyle(.verticalPage)
                    // with a page or a question over the match, watchOS made its two dots into a white bar beside it, as if there were more of it below
                    .scrollIndicators(umpire.covers > 0 || umpire.question != nil ? .never : .automatic)
                    .onChange(of: umpire.page) { _, page in if Sample.touching { NSLog("[Umpire] touch: page %d", page) } }
                }
            }
            .sheet(isPresented: $umpire.ruling) { if let match = umpire.match { RulesView(match: match) { umpire.ruling = false; umpire.page = 0 }.sheetLook() } }
            .onAppear { umpire.page = ["more", "morefull", "morearm", "moretwist", "moresettle", "moresettled", "moredoubles", "server", "siding", "put", "court", "ending", "moreformat", "rules", "rulesnot", "rulesfoot"].contains(umpire.shown) ? 1 : 0 }
        } else {
            StartView()
        }
    }
}

/// In a match, what isn't a point.
struct MoreView: View {
    @EnvironmentObject private var umpire: Umpire
    @Binding var page: Int
    @State private var choosing = false
    @State private var siding = false
    @State private var putting = false
    @State private var booking = false
    @State private var ruling = false
    @State private var leaving = false
    private func leave() { if Sample.swipe == "late" { leaving = true } else { page = 0 } }
    private func gone() { if leaving { leaving = false; page = 0 } }

    var body: some View {
        ScrollViewReader { reader in
            ScrollView {
                VStack(spacing: 6) {
                    PulseView().id("top")
                    // at one set all, until a point of the next is played: a match tie-break in its place, as two short of time agree at the net, or
                    // the set after all (Francisco, 30 December 2026, offered it: "Yes")
                    if let match = umpire.match, match.canSettle {
                        let now = match.setup.format.finalTiebreak
                        Button { umpire.settle(tiebreak: !now); page = 0 } label: {
                            label(now ? "Final Set" : "Match Tie-Break", now ? "3.circle.fill" : "10.circle.fill", value: now ? (match.setup.format.short ? "A short set" : "A full set") : "First to ten")
                        }
                    }
                    // from iPhone, where it is calling: the Watch itself never makes a sound
                    if playing && (umpire.board || umpire.shown != nil) { row("Say It Again", "megaphone.fill") { umpire.sayAgain() } }
                    if playing {
                        row("Set Score", "plusminus") { putting = true }
                        // in singles there is only the other one; in doubles, whoever it is by name
                        row("Change Server", "tennisball.fill") {
                            guard let match = umpire.match else { return }
                            if match.setup.isPair(0) || match.setup.isPair(1) { choosing = true } else { umpire.serves(1 - match.score.turnNow.side); page = 0 }
                        }
                        // in doubles, the court they receive in: asked once a set, and put right here
                        if let match = umpire.match, match.setup.doubles {
                            let court = match.receives(in: match.score.sets.count)
                            Button { siding = true } label: { label("Receiving Side", "arrow.left.arrow.right", value: court.map { "\($0.words) Court" }) }
                                .id("side")
                        }
                    }
                    // a fault with no hand on the screen, turned on or off as they play (Francisco, 28 December 2026: "after a match starts,
                    // theres no way to enable/disable it"): only where faults are recorded at all
                    if umpire.settings.faults {
                        // where an arm can't be watched for, what it needs stands in place of a state it couldn't keep to
                        let state = !umpire.canArm ? "Requires Match as a Workout" : umpire.settings.arm ? "On" : "Off"
                        Button { umpire.change { $0.arm.toggle() } } label: { label("Raised Arm", "hand.raised.fill", value: state, lit: umpire.canArm && umpire.settings.arm) }
                            .disabled(!umpire.canArm)
                            .accessibilityLabel("Raised Arm")
                            .accessibilityValue(state)
                            .accessibilityHint("Raise your arm, and hold it up, to record a fault.")
                            .accessibilityAddTraits(.isToggle)
                            .id("arm")
                    }
                    // and an ace with none, where aces are recorded
                    if umpire.settings.shots {
                        let state = !umpire.canArm ? "Requires Match as a Workout" : umpire.settings.twist ? "On" : "Off"
                        Button { umpire.change { $0.twist.toggle() } } label: { label("Double Twist", "arrow.triangle.2.circlepath", value: state, lit: umpire.canArm && umpire.settings.twist) }
                            .disabled(!umpire.canArm)
                            .accessibilityLabel("Double Twist")
                            .accessibilityValue(state)
                            .accessibilityHint("Twist your wrist over and back twice for an ace.")
                            .accessibilityAddTraits(.isToggle)
                            .id("twist")
                    }
                    // how long it is and what goes with that, for the rest of it
                    if let match = umpire.match { Button { if Sample.swipe == "out" { umpire.ruling = true } else { ruling = true } } label: { label("Format", "list.number", value: match.setup.formatWords) }.id("format") }
                    Button { booking = true } label: { label("Court Time", "clock", value: umpire.courtUntil.map { "Until \(CourtTimeView.words($0))" }) }
                    Button(role: .destructive) { umpire.question = .match } label: { label("End Match", "flag.checkered", .red) }
                }
                .buttonBorderShape(.capsule)
                .tint(Color.soft)
            }
            .onChange(of: page) { _, now in if Sample.swipe == "top", now == 0 { reader.scrollTo("top", anchor: .top) } }
            // for its photograph (Sample): the foot of the page, where Raised Arm is, and in doubles the court they receive in
            .onAppear {
                if umpire.shown == "morearm" { reader.scrollTo("arm", anchor: .center) }
                if umpire.shown == "moretwist" { reader.scrollTo("twist", anchor: .center) }
                if umpire.shown == "moredoubles" { reader.scrollTo("side", anchor: .center) }
                if umpire.shown == "moreformat" { reader.scrollTo("format", anchor: .center) }
            }
        }
        // each sheet's own ✕ in grey: the app's lime would fill it, with its cross in white
        .sheet(isPresented: $choosing) { ServerView { choosing = false; page = 0 }.sheetLook() }
        .sheet(isPresented: $siding) { SideView { siding = false; page = 0 }.sheetLook() }
        .sheet(isPresented: $putting, onDismiss: gone) { if let match = umpire.match { SetScoreView(match: match) { putting = false; leave() }.sheetLook() } }
        .sheet(isPresented: $booking) { NavigationStack { CourtTimeView { booking = false } }.sheetLook() }
        .sheet(isPresented: $ruling, onDismiss: gone) { if let match = umpire.match { RulesView(match: match) { ruling = false; leave() }.sheetLook() } }
        .onAppear {
            switch umpire.shown {
            case "rules", "rulesnot", "rulesfoot": ruling = true
            case "server": choosing = true
            case "siding": siding = true
            case "put", "putting": putting = true
            case "court": booking = true
            case "ending": umpire.question = .match
            default: break
            }
        }
        .confirmationDialog("End this match?", isPresented: umpire.asking(.match), titleVisibility: .visible) {
            Button(played ? "Not Finished" : "End Match", role: .destructive) { umpire.stopPlay() }
            if played, let labels = umpire.match?.setup.labels {
                // if somebody couldn't go on, the other side wins
                Button("\(ResultView.whole(labels[0])) Retired") { umpire.stopPlay(retired: 0) }
                Button("\(ResultView.whole(labels[1])) Retired") { umpire.stopPlay(retired: 1) }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(played ? "The score so far is saved." : "No points have been played, so it won’t be saved.")
        }
    }

    private var played: Bool { umpire.match?.won.isEmpty == false }
    /// Not while it opens: there is no score yet, and who serves first is asked on the page above.
    private var playing: Bool { umpire.match?.waits == nil }

    private func row(_ title: String, _ symbol: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { label(title, symbol) }
    }

    /// lit: its value in the app's lime, as something that is on.
    private func label(_ title: String, _ symbol: String, _ colour: Color? = nil, value: String? = nil, lit: Bool = false) -> some View {
        HStack(spacing: 8) {
            Image(systemName: symbol).frame(width: 21).foregroundStyle(colour ?? Color.soft)
            VStack(alignment: .leading, spacing: 0) {
                Text(title).foregroundStyle(colour ?? Color.white).lineLimit(1).minimumScaleFactor(0.7)
                if let value { Text(value).font(.system(size: 13)).foregroundStyle(lit ? Color.lime : Color.soft).lineLimit(2).multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true) }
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
                            ForEach(0..<2, id: \.self) { i in name(match.setup.short[side][i], side, i, match) }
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

/// The court they receive in, in doubles, for the set being played.
struct SideView: View {
    @EnvironmentObject private var umpire: Umpire
    let done: () -> Void

    var body: some View {
        NavigationStack {
            GeometryReader { room in
                if let match = umpire.match {
                    CourtHalves(fit: Fit(room.size.width), lit: match.receives(in: match.score.sets.count)) { umpire.takes($0); done() }
                }
            }
            .padding(.horizontal, 2)
            .ignoresSafeArea(edges: .bottom)
            .navigationTitle("Receiving") // whole beside Close on the smallest Watch, where Receiving Side ran across
        }
    }
}

/// A match won, or ended: who, the sets, and what was measured, which comes a few seconds after, as the workout is saved.
/// How the rest of it is played: its rules changed as it goes, or, once it is over, those it is played on by. Nothing changes until the button, and
/// what stands under it says where it goes on from, or why it can't.
struct RulesView: View {
    @EnvironmentObject private var umpire: Umpire
    let match: Match
    let done: () -> Void
    @State private var format: Format

    init(match: Match, done: @escaping () -> Void) {
        self.match = match
        self.done = done
        _format = State(initialValue: match.longer ?? match.setup.format)
    }

    var body: some View {
        let line = match.line(format)
        NavigationStack {
            ScrollViewReader { reader in
                List {
                    FormatRows(format: $format, line: line.words)
                    Section {
                        MainButton(title: match.isOver ? "Play On" : "Change Format", can: line.can) { umpire.rules(format); done() }
                            .listRowBackground(Color.clear)
                            .listRowInsets(EdgeInsets())
                    }
                    .id("foot")
                }
                .onAppear {
                    if ["rulesnot", "rulesfoot"].contains(umpire.shown) { format.length = .one }
                    if umpire.shown == "rulesfoot" { DispatchQueue.main.async { reader.scrollTo("foot", anchor: .bottom) } }
                }
            }
            .navigationTitle(match.isOver ? "Play On" : "Format")
        }
    }
}

struct ResultView: View {
    @EnvironmentObject private var umpire: Umpire
    let match: Match
    @State private var goingOn = false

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
                    note("Heart rate and calories weren’t measured. On iPhone, go to Settings, Privacy & Security, Health, then Tennis Umpire.")
                }
                note("See its numbers and make a reel on iPhone.")
                MainButton(title: "Done") { umpire.done() }
                if umpire.canUndo {
                    Button { umpire.undo() } label: { Label("Undo", systemImage: "arrow.uturn.backward").font(.system(size: 16, weight: .medium)) }
                        .accessibilityLabel(umpire.canPutBack ? "Undo" : "Undo the Last Point")
                }
                // stopped before its time, or longer after all: the rules it goes on by are chosen first
                if match.longer != nil {
                    Button { goingOn = true } label: { Label("Play On", systemImage: "play.fill").font(.system(size: 16, weight: .medium)) }
                }
            }
        }
        .defaultScrollAnchor(umpire.shown == "playonfoot" ? .bottom : nil)
        .sheet(isPresented: $goingOn) { RulesView(match: match) { goingOn = false }.sheetLook() }
        .onAppear { if umpire.shown == "playon" { goingOn = true } }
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
