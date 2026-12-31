// What needs no hand on the screen, tried without a match (Options): Double Twist, Raised Arm and Double Tap, each on a page of its own, and Raised
// Arm calibrated to the arm it is on, CalibrateArmView (Francisco, 30 December 2026: "On the watch add practice for the let and also the fault like you have for the wrist"). What the Watch made of each try is said
// and felt as it is in a match, why one didn't count, and, of a twist or an arm, how quick and how far it was, so that how it has to move can be set
// from a real one (Twist.Feel and Raise.Feel, src/core/arm.js). Nothing of it is kept but what a calibration comes to, and no score changes.

import SwiftUI
import WatchKit

/// One look for them all: what was made of the last try, what to do next, and how it has gone so far.
private struct Tried: View {
    let title: String
    let detail: String
    let counts: Bool
    let soFar: [String]
    var page = "Practise"
    /// How many of ten there have been, where they are counted.
    var done: Int? = nil
    /// A button is over the foot of it: closer together, for three lines to clear it on the smallest Watch.
    var close = false

    var body: some View {
        ScrollView {
            VStack(spacing: 4) {
                Text(title)
                    .font(.system(size: close ? 26 : 30, weight: .bold))
                    .foregroundStyle(counts ? Color.lime : Color.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .padding(.horizontal, 10)
                    .accessibilityAddTraits(.isHeader)
                if let done { Ten(done: done).padding(.vertical, close ? 2 : 6) }
                Text(detail)
                    .font(.system(size: 15))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                if !soFar.isEmpty {
                    VStack(spacing: 1) { ForEach(soFar, id: \.self) { Text($0) } }
                        .font(.system(size: 13).monospacedDigit())
                        .foregroundStyle(Color.soft)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, close ? 0 : 6)
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.top, close ? 0 : 8)
        }
        .navigationTitle(page)
    }
}

/// Ten dots, lime one by one.
private struct Ten: View {
    let done: Int

    var body: some View {
        HStack(spacing: 5) {
            ForEach(0..<Calibration.times, id: \.self) { n in
                Circle().fill(n < done ? Color.lime : Color(white: 0.28)).frame(width: 10, height: 10)
            }
        }
        .animation(.easeOut(duration: 0.3), value: done)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(done) of \(Calibration.times)")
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
        Tried(title: title(seen), detail: detail(seen), counts: seen?.made == .ace, soFar: soFar)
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

/// The arm raised for a fault, and kept up. It hangs with the wrist down, when watchOS lets no app go on but one with a workout: the page
/// has one of its own while it is open, which measures nothing and isn't added to Fitness (Workout.practise).
struct PractiseArmView: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.scenePhase) private var phase
    @Environment(\.dismiss) private var dismiss
    @State private var seen: Raise.Seen? = nil
    @State private var tried = 0
    @State private var counted = 0
    @State private var able = true

    var body: some View {
        Tried(title: title(seen), detail: detail(seen), counts: able && seen?.made == .fault, soFar: able ? soFar : [])
            .onAppear {
                // for its photograph (Sample)
                if umpire.shown == "practisedarm" { (seen, tried, counted) = (Raise.Seen(made: .fault, quick: 10.2, took: 0.34), 5, 4) }
                guard umpire.shown == nil else { return }
                Workout.shared.lost = { dismiss() }
                begin()
                Arm.shared.lifted = { made in
                    // with the wrist up it is seen without a workout, but not with the arm down
                    guard able else { return }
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
            // allowed on iPhone meanwhile
            .onChange(of: phase) { _, now in if now == .active, !able, umpire.shown == nil { begin() } }
            .onDisappear {
                Arm.shared.lifted = nil
                Workout.shared.lost = nil
                Workout.shared.practised()
            }
    }

    private func begin() {
        Workout.shared.practise { can in
            let could = able
            able = can
            if could, !can { say(title(nil), detail(nil)) }
        }
    }

    private var soFar: [String] {
        guard let seen else { return [] }
        // one that didn't begin with the arm by the side has no start to be timed from
        return ["\(counted) of \(tried) counted"] + (seen.made != .start && seen.took > 0 ? [String(format: "Speed %.1f · Up in %.2f s", seen.quick, seen.took)] : [])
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
        case .dropped: return "Not Held"
        }
    }
    private func detail(_ seen: Raise.Seen?) -> String {
        guard able else { return "Raised Arm needs Umpire to add workouts. On iPhone, go to Settings, Privacy & Security, Health, then Tennis Umpire." }
        guard let seen else { return "Raise it straight up, and hold it there, still, until you feel a tap." }
        switch seen.made {
        case .fault: return "That counts."
        case .slow: return "Raise your arm a little faster."
        case .start: return "Lower your arm first."
        case .round: return "Raise it straight up, without swinging it round."
        case .low: return "Point your hand straight up."
        case .dropped: return "Hold it straight up, and still, until you feel a tap."
        }
    }
}

/// Raised Arm set to their own arm (Calibration.swift; Francisco, 31 December 2026: "set a calibration for the raised arm to increase accuracy and be
/// set to the user's preference", then "Make it 10"): ten raised arms, each felt as it is in a match, then ten serves, and what they come to. It is
/// done with the wrist down for the most part, so each one is felt, and the tenth more strongly, to say it is time to look.
struct CalibrateArmView: View {
    private enum Step: Equatable { case first, raising, next, serving, over(Calibration.Outcome) }
    /// What is being learnt, outside the page: it changes thirty times a second, and the page only as one is counted.
    private final class Lesson { var arms = Calibration() }

    @EnvironmentObject private var umpire: Umpire
    @Environment(\.dismiss) private var dismiss
    @State private var step = Step.first
    @State private var lesson = Lesson()
    @State private var raised = 0
    @State private var served = 0
    @State private var short = false
    @State private var waited = false
    @State private var able = true
    @State private var waiting: Task<Void, Never>? = nil
    @State private var resets = false

    var body: some View {
        Tried(title: title, detail: detail, counts: found != nil, soFar: soFar, page: "Calibrate", done: done, close: button != nil)
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if let on = button {
                    MainButton(title: on, action: pressed)
                        .padding(.top, 10)
                        .padding(.horizontal, 4)
                        // the words go out under it as they are scrolled
                        .background { LinearGradient(colors: [.black.opacity(0), .black], startPoint: .top, endPoint: .center).ignoresSafeArea() }
                }
            }
            .toolbar {
                if step == .first, umpire.taught != nil, able {
                    ToolbarItem(placement: .topBarTrailing) {
                        // a small button's own grey, or its arrow is lime on the page's lime
                        Button { resets = true } label: { Image(systemName: "arrow.counterclockwise").foregroundStyle(Color.white) }
                            .tint(Color.key)
                            .accessibilityLabel("Reset Calibration")
                    }
                }
            }
            .confirmationDialog("Reset the calibration?", isPresented: $resets, titleVisibility: .visible) {
                Button("Reset", role: .destructive) { umpire.calibrated(nil) }
            } message: {
                Text("Raised Arm goes back to Umpire’s own settings.")
            }
            .onAppear(perform: sampled)
            .onDisappear { stop() }
    }

    /// Where it stands, for its row in Options.
    static func stands(_ own: Taught?) -> String {
        guard let own else { return "Raise your arm ten times, then serve ten times. Umpire learns to tell them apart." }
        guard own.left == Arm.onLeft else { return "Set for your \(own.left ? "left" : "right") wrist. Calibrate again for this one." }
        return "Set to your arm. Hold it up for \(Taught.words(own.feel.held))."
    }

    // MARK: What it says

    private var found: Calibration.Found? { if case .over(.found(let found)) = step { return found } else { return nil } }
    private var done: Int? {
        switch step {
        case .raising: return raised
        case .serving: return served
        default: return nil
        }
    }
    private var title: String {
        guard able else { return "Not Available" }
        switch step {
        case .first: return "Your Arm"
        case .raising: return short ? "Hold It Up" : "Raise Your Arm"
        case .next: return "Now Serve"
        case .serving: return "Serve"
        case .over(.found): return "All Set"
        case .over(.unlike): return "Try Again"
        case .over(.alike): return "Too Alike"
        }
    }
    private var detail: String {
        guard able else { return "Raised Arm needs Umpire to add workouts. On iPhone, go to Settings, Privacy & Security, Health, then Tennis Umpire." }
        switch step {
        // two lines of each at most over a button, and one under the dots, on the smallest Watch too
        case .first:
            guard let own = umpire.taught, own.left == Arm.onLeft else { return "Ten raised arms, then ten serves." }
            return "Hold it up for \(Taught.short(own.feel.held))."
        case .raising: return short ? "Lower it once you feel a tap." : "As for a fault. Hold it up until you feel a tap."
        case .next: return "Ten, as in a match. You’ll feel each one."
        case .serving: return waited ? "None seen for a while." : "As in a match."
        case .over(.found(let found)): return "Hold it up for \(Taught.short(found.feel.held))."
        case .over(.unlike): return "Raise your arm the same way each time."
        case .over(.alike): return "Your arm stays up as long in your serve."
        }
    }
    private var soFar: [String] {
        guard let found else { return [] }
        return [found.serve > 0 ? "Your serve: up to \(Taught.short(found.serve))" : "No serve looks like it."]
    }
    private var button: String? {
        guard able else { return nil }
        switch step {
        case .first: return umpire.taught == nil ? "Start" : "Calibrate Again"
        case .raising: return nil
        case .next: return "Start Serving"
        // no way on but serves the Watch can't see would be none
        case .serving: return waited ? "Finish Now" : nil
        case .over(.found): return "Done"
        case .over: return "Start Again"
        }
    }

    // MARK: What it does

    private func pressed() {
        // the Watch is being read, so which way up it is now is the way it is worn
        Arm.shared.tapped()
        switch step {
        case .first, .over(.unlike), .over(.alike): raise()
        case .next: serve()
        case .serving: finish()
        case .over(.found): dismiss()
        case .raising: break
        }
    }

    private func raise() {
        lesson.arms = Calibration()
        (raised, served, short) = (0, 0, false)
        go(.raising)
        Workout.shared.lost = { dismiss() }
        awake()
        Arm.shared.followed = { at, hand, turn in
            guard able, let seen = lesson.arms.raising(at, hand: hand, turn: turn) else { return }
            awake()
            short = seen == .short
            guard seen == .raised else {
                WKInterfaceDevice.current().play(.click)
                return say(title, detail)
            }
            raised = lesson.arms.raises.count
            let more = raised < Calibration.times
            WKInterfaceDevice.current().play(more ? .notification : .success)
            if more { return say("\(raised) of \(Calibration.times)", "") }
            Arm.shared.followed = nil
            go(.next)
        }
        // which way up the Watch is worn is known once it is being followed
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { Arm.shared.tapped() }
    }

    private func serve() {
        lesson.arms.begin()
        go(.serving)
        awake()
        wait()
        Arm.shared.followed = { at, hand, turn in
            guard able, lesson.arms.serving(at, hand: hand, turn: turn) != nil else { return }
            awake()
            wait()
            served = lesson.arms.serves.count
            let more = served < Calibration.times
            WKInterfaceDevice.current().play(more ? .click : .success)
            if more { return say("\(served) of \(Calibration.times)", "") }
            finish()
        }
    }

    private func finish() {
        Arm.shared.followed = nil
        waiting?.cancel()
        let outcome = lesson.arms.outcome
        if case .found(let found) = outcome { umpire.calibrated(Taught(found, left: Arm.onLeft)) }
        // the arms themselves are let go of here
        lesson.arms = Calibration()
        Workout.shared.lost = nil
        Workout.shared.practised()
        go(.over(outcome))
    }

    private func go(_ on: Step) {
        step = on
        say(title, detail)
    }

    /// No serve seen for a while: what counts as one is said, and there is a way on without.
    private func wait() {
        waited = false
        waiting?.cancel()
        waiting = Task {
            guard (try? await Task.sleep(nanoseconds: 60_000_000_000)) != nil, step == .serving else { return }
            waited = true
            say(title, detail)
        }
    }

    /// With the wrist down it is seen only while a workout runs (Workout.practise).
    private func awake() {
        Workout.shared.practise(for: Workout.calibrates) { can in
            let could = able
            able = can
            if could, !can { say(title, detail) }
        }
    }

    private func stop() {
        waiting?.cancel()
        Arm.shared.followed = nil
        Workout.shared.lost = nil
        Workout.shared.practised()
    }

    /// For its photographs (Sample).
    private func sampled() {
        guard let shown = umpire.shown else { return }
        let found = Calibration.Found(feel: Raise.Feel(["held": 0.85]), serve: 0.65)
        switch shown {
        case "calibrating": (raised, step) = (4, .raising)
        case "calibratenext": step = .next
        case "calibrateserving": (served, step, waited) = (7, .serving, true)
        case "calibrated": step = .over(.found(found))
        case "calibratealike": step = .over(.alike)
        default: break
        }
    }
}

/// The index finger and thumb tapped together twice, Apple's Double Tap: the match's own button, Let while a raised arm is for faults and Fault
/// otherwise (Umpire.pinchLets), pressed with no hand on the screen. watchOS presses a button for it and says nothing else, so there is no
/// reading, and nothing of a miss; and only one that is on the screen, so the button keeps to the foot of it, whatever the words over it take. A
/// finger on the button is said to be one, and isn't counted.
struct PractiseTapView: View {
    private enum Felt { case pinched, touched }

    @EnvironmentObject private var umpire: Umpire
    @State private var last: Felt? = nil
    @State private var waited = false
    @State private var counted = 0
    @State private var lit = 0
    @State private var finger = Date.distantPast

    private var word: String { umpire.pinchLets ? "Let" : "Fault" }

    var body: some View {
        Tried(title: title(last), detail: detail(last), counts: last == .pinched, soFar: [])
            .safeAreaInset(edge: .bottom, spacing: 0) {
                // whether a finger pressed it is known only once the touch has been heard of too
                Press(tall: 40, lit: lit > 0, tap: { DispatchQueue.main.async { felt(Date().timeIntervalSince(finger) > 0.5 ? .pinched : .touched) } }) {
                    Text(word)
                        .font(.system(size: 17, weight: .semibold))
                        .foregroundStyle(lit > 0 ? Color.onLime : Color.white)
                }
                .modifier(Pinch(on: true))
                .simultaneousGesture(TapGesture().onEnded { finger = Date() })
                .padding(.top, 10)
                .padding(.horizontal, 4)
                // the words go out under it as they are scrolled
                .background { LinearGradient(colors: [.black.opacity(0), .black], startPoint: .top, endPoint: .center).ignoresSafeArea() }
            }
            .onAppear {
                // for its photographs (Sample)
                if umpire.shown == "practisedtap" { (last, counted) = (.pinched, 3) }
                if umpire.shown == "practisetapoff" { waited = true }
            }
            // nothing after a while: the Watch has it turned off, most likely, which an app can't ask it
            .task {
                guard umpire.shown == nil, (try? await Task.sleep(nanoseconds: 10_000_000_000)) != nil, last == nil else { return }
                waited = true
                say(title(nil), detail(nil))
            }
    }

    private func title(_ felt: Felt?) -> String {
        switch felt {
        case nil: return waited ? "Nothing Yet?" : "Double Tap"
        case .pinched?: return word
        case .touched?: return "Touched"
        }
    }
    private func detail(_ felt: Felt?) -> String {
        switch felt {
        // two lines of each at most, clear of the button on the smallest Watch too: how many have counted is said with the words, not under them
        case nil: return waited ? "Turn on Double Tap in Settings, Gestures." : "Tap your finger and thumb together twice."
        case .pinched?: return counted > 1 ? "That counts. \(counted) so far." : "That counts."
        case .touched?: return "Tap finger and thumb, not the screen."
        }
    }

    private func felt(_ how: Felt) {
        last = how
        if how == .pinched {
            counted += 1
            lit += 1
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { lit -= 1 }
        }
        // felt as it is in a match
        WKInterfaceDevice.current().play(how == .pinched && umpire.pinchLets ? .retry : .click)
        say(title(how), detail(how))
    }
}
