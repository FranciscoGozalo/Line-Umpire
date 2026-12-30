// What needs no hand on the screen, tried without a match (Options): Double Twist, Raised Arm and Double Tap, each on a page of its own (Francisco,
// 30 December 2026: "On the watch add practice for the let and also the fault like you have for the wrist"). What the Watch made of each try is said
// and felt as it is in a match, why one didn't count, and, of a twist or an arm, how quick and how far it was, so that how it has to move can be set
// from a real one (Twist.Feel and Raise.Feel, src/core/arm.js). Nothing of it is kept, and no score changes.

import SwiftUI
import WatchKit

/// One look for the three: what was made of the last try, what to do next, and how it has gone so far.
private struct Tried<More: View>: View {
    let title: String
    let detail: String
    let counts: Bool
    let soFar: [String]
    @ViewBuilder let more: More

    var body: some View {
        ScrollView {
            VStack(spacing: 4) {
                Text(title)
                    .font(.system(size: 30, weight: .bold))
                    .foregroundStyle(counts ? Color.lime : Color.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .accessibilityAddTraits(.isHeader)
                Text(detail)
                    .font(.system(size: 15))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                more
                if !soFar.isEmpty {
                    VStack(spacing: 1) { ForEach(soFar, id: \.self) { Text($0) } }
                        .font(.system(size: 13).monospacedDigit())
                        .foregroundStyle(Color.soft)
                        .padding(.top, 6)
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 8)
        }
        .navigationTitle("Practise")
    }
}

/// Said to VoiceOver as it changes, since nobody is looking for it.
private func say(_ title: String, _ detail: String) { AccessibilityNotification.Announcement("\(title). \(detail)").post() }

/// The wrist twisted over and back twice, for an ace.
struct PractiseTwistView: View {
    @EnvironmentObject private var umpire: Umpire
    @State private var seen: Twist.Seen? = nil
    @State private var tried = 0
    @State private var counted = 0

    var body: some View {
        Tried(title: title(seen), detail: detail(seen), counts: seen?.made == .ace, soFar: soFar) { EmptyView() }
            .onAppear {
                // for its photograph (Sample)
                if umpire.shown == "practised" { (seen, tried, counted) = (Twist.Seen(made: .ace, turns: 4, quick: 9.4, far: 1.08), 5, 4) }
                guard umpire.shown == nil else { return }
                Arm.shared.practised = { made in
                    seen = made
                    tried += 1
                    if made.made == .ace { counted += 1 }
                    // felt as it is in a match
                    WKInterfaceDevice.current().play(made.made == .ace ? .notification : .click)
                    say(title(made), detail(made))
                }
            }
            .onDisappear { Arm.shared.practised = nil }
    }

    private var soFar: [String] {
        guard let seen else { return [] }
        return ["\(counted) of \(tried) counted", String(format: "Speed %.1f · Turn %d°", seen.quick, Int((seen.far * 180 / .pi).rounded()))]
    }
    private func title(_ seen: Twist.Seen?) -> String {
        guard let seen else { return "Twist Twice" }
        switch seen.made {
        case .ace: return "Ace"
        case .once: return "Once"
        case .more: return "Too Many"
        case .slow: return seen.quick < Arm.shared.turn.turn ? "Too Slow" : "Too Short"
        case .arm: return "Arm Moved"
        }
    }
    private func detail(_ seen: Twist.Seen?) -> String {
        guard let seen else { return "Turn your wrist over and back, twice, quickly." }
        switch seen.made {
        case .ace: return "That counts."
        case .once: return "Twist again straight after."
        case .more: return "Twist twice, then stop."
        case .slow: return seen.quick < Arm.shared.turn.turn ? "Twist more quickly." : "Turn your wrist further over."
        case .arm: return "Keep your arm still, and turn only your wrist."
        }
    }
}

/// The arm raised sharply from the side, for a fault. It hangs with the wrist down, when watchOS lets no app go on but one with a workout: the page
/// has one of its own while it is open, which measures nothing and isn't added to Fitness (Workout.practise).
struct PractiseArmView: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.scenePhase) private var phase
    @State private var seen: Raise.Seen? = nil
    @State private var tried = 0
    @State private var counted = 0
    @State private var able = true

    var body: some View {
        Tried(title: title(seen), detail: detail(seen), counts: able && seen?.made == .fault, soFar: soFar) { EmptyView() }
            .onAppear {
                // for its photograph (Sample)
                if umpire.shown == "practisedarm" { (seen, tried, counted) = (Raise.Seen(made: .fault, quick: 10.2, took: 0.34), 5, 4) }
                guard umpire.shown == nil else { return }
                begin()
                Arm.shared.lifted = { made in
                    seen = made
                    tried += 1
                    if made.made == .fault { counted += 1 }
                    // felt as it is in a match
                    WKInterfaceDevice.current().play(made.made == .fault ? .notification : .click)
                    say(title(made), detail(made))
                    begin()
                }
                // the Watch has just been tapped, so it is being read: which way up it is then is the way it is worn
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { Arm.shared.tapped() }
            }
            // looked at again after it had been left alone
            .onChange(of: phase) { _, now in if now == .active, umpire.shown == nil { begin() } }
            .onDisappear {
                Arm.shared.lifted = nil
                Workout.shared.practised()
            }
    }

    private func begin() { Workout.shared.practise { able = $0 } }

    private var soFar: [String] {
        guard let seen else { return [] }
        // one that didn't begin with the arm by the side has no start to be timed from
        return ["\(counted) of \(tried) counted"] + (seen.took > 0 ? [String(format: "Speed %.1f · Up in %.2f s", seen.quick, seen.took)] : [])
    }
    private func title(_ seen: Raise.Seen?) -> String {
        guard able else { return "Not Available" }
        guard let seen else { return "Raise Your Arm" }
        switch seen.made {
        case .fault: return "Fault"
        case .slow: return "Too Slow"
        case .start: return "Start Lower"
        case .round: return "Not Straight"
        case .low: return "Too Low"
        case .dropped: return "Too Short"
        }
    }
    private func detail(_ seen: Raise.Seen?) -> String {
        guard able else { return "Raised Arm needs Umpire to add workouts. On iPhone, go to Settings, Privacy & Security, Health, then Umpire." }
        guard let seen else { return "Let it hang by your side, then raise it sharply, straight up, until you feel a tap." }
        switch seen.made {
        case .fault: return "That counts."
        case .slow: return "Raise your arm more sharply."
        case .start: return "Let your arm hang by your side first."
        case .round: return "Raise it straight up, without swinging it round."
        case .low: return "Point your hand straight up."
        case .dropped: return "Keep it up until you feel a tap."
        }
    }
}

/// The index finger and thumb tapped together twice, Apple's Double Tap: the match's own button, Let while a raised arm is for faults and Fault
/// otherwise (Umpire.pinchLets), pressed with no hand on the screen. watchOS says only when it felt one, so there is no reading, and nothing of a miss.
struct PractiseTapView: View {
    @EnvironmentObject private var umpire: Umpire
    @State private var counted = 0
    @State private var lit = false

    private var word: String { umpire.pinchLets ? "Let" : "Fault" }

    var body: some View {
        Tried(title: counted > 0 ? word : "Tap Twice", detail: counted > 0 ? "That counts." : "With your wrist raised, tap your index finger and thumb together twice.",
              counts: counted > 0, soFar: counted > 0 ? ["\(counted) counted"] : []) {
            Press(tall: 40, lit: lit, tap: felt) {
                Text(word)
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(lit ? Color.onLime : Color.white)
            }
            .modifier(Pinch(on: true))
            .padding(.top, 8)
            .padding(.horizontal, 4)
            if counted == 0 {
                Text("If nothing happens, make sure Double Tap is on. On Apple Watch, go to Settings, then Gestures.")
                    .font(.system(size: 13))
                    .foregroundStyle(Color.soft)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 8)
            }
        }
        .onAppear { if umpire.shown == "practisedtap" { counted = 3 } }
    }

    private func felt() {
        let this = counted + 1
        counted = this
        lit = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { if counted == this { lit = false } }
        // felt as it is in a match
        WKInterfaceDevice.current().play(umpire.pinchLets ? .retry : .click)
        say(word, "That counts.")
    }
}
