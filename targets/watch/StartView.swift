// Before a match. It is set up as the last one was, so the next is one tap; who plays and the format
// are below, and who serves first is said once it has begun, by the coin or by hand (Opening.swift). With no names typed the sides are Us and Them, and the umpire calls the score without names.

import SwiftUI

struct StartView: View {
    @EnvironmentObject private var umpire: Umpire
    @State private var path: [String] = []

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                VStack(spacing: 8) {
                    VStack(alignment: .leading, spacing: 5) {
                        name(1)
                        Color.line.frame(height: 1)
                        name(0)
                        Text(format)
                            .font(.system(size: 13))
                            .foregroundStyle(Color.soft)
                            .lineLimit(2)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 6)
                    .padding(.bottom, 4)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(umpire.setup.labels[0]) against \(umpire.setup.labels[1]). \(format)")
                    MainButton(title: "Start Match") { umpire.start() }
                    row("Players", "person.2.fill", "players")
                    row("Format", "list.number", "format")
                    NavigationLink(value: "court") { line("Court Time", "clock", umpire.booked.map { "Until \(CourtTimeView.words($0))" } ?? "Off") }
                    row("Options", "gearshape.fill", "options")
                }
                .buttonBorderShape(.capsule)
                .tint(Color.soft)
            }
            .navigationTitle("New Match")
            .navigationDestination(for: String.self) { page in
                switch page {
                case "players": PlayersView()
                case "format": FormatView()
                case "court": CourtTimeView { path.removeLast() }
                case "practise": PractiseTwistView()
                case "practisearm": PractiseArmView()
                case "practisetap", "practisetapoff": PractiseTapView()
                case let page where page.hasPrefix("calibrat"): CalibrateArmView()
                default: OptionsView()
                }
            }
        }
        .onAppear { if let shown = umpire.shown, ["players", "format", "options", "faults", "arm", "armown", "twist", "deuce", "warmup", "warmon"].contains(shown) || shown.hasPrefix("practise") || shown.hasPrefix("calibrat") {
            // a page where one is tried, before and after (practisearm, practisedarm)
            path = shown.hasPrefix("calibrat") ? ["options", "calibrate"] : shown.hasPrefix("practise") ? ["options", shown.replacingOccurrences(of: "practised", with: "practise")] : [["faults": "options", "arm": "options", "armown": "options", "twist": "options", "deuce": "format", "warmup": "format", "warmon": "format"][shown] ?? shown]
        } }
    }

    private var format: String { umpire.setup.formatWords + (umpire.setup.format.warm ? " · warm-up" : "") }

    private func name(_ side: Int) -> some View {
        Text(umpire.setup.labels[side])
            .font(.system(size: 23, weight: .semibold))
            .foregroundStyle(Color.side(side))
            .lineLimit(1)
            .minimumScaleFactor(0.6)
    }

    private func row(_ title: String, _ symbol: String, _ page: String) -> some View {
        NavigationLink(value: page) { line(title, symbol, nil) }
    }

    private func line(_ title: String, _ symbol: String, _ value: String?) -> some View {
        HStack(spacing: 10) {
            Image(systemName: symbol).frame(width: 24).foregroundStyle(Color.soft)
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(.system(size: 17, weight: .medium)).foregroundStyle(Color.white).lineLimit(1).minimumScaleFactor(0.7)
                if let value { Text(value).font(.system(size: 13)).foregroundStyle(Color.soft).lineLimit(1) }
            }
            Spacer(minLength: 0)
        }
    }
}

struct PlayersView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        List {
            Toggle("Doubles", isOn: $umpire.setup.doubles)
            Section("Your Side") { names(0) }
            Section("Other Side") { names(1) }
        }
        .navigationTitle("Players")
    }

    @ViewBuilder private func names(_ side: Int) -> some View {
        ForEach(0..<(umpire.setup.doubles ? 2 : 1), id: \.self) { i in
            NavigationLink {
                NameView(name: Binding(get: { umpire.setup.players[side][i] }, set: { umpire.setup.players[side][i] = Setup.clean($0) }))
            } label: {
                let name = umpire.setup.short[side][i]
                Text(name.isEmpty ? "Add a Name" : name).foregroundStyle(name.isEmpty ? Color.soft : Color.white)
            }
        }
    }
}

/// One of the players, who are iPhone's own list too, A to Z; or someone new, their first name said, written or typed.
struct NameView: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.dismiss) private var dismiss
    @Binding var name: String

    var body: some View {
        List {
            // a whole name, on two lines where it is a long one
            ForEach(others, id: \.self) { person in Button { name = person; dismiss() } label: { Text(person).lineLimit(2).minimumScaleFactor(0.85) } }
            Section {
                TextField("Name", text: $name)
                    .textInputAutocapitalization(.words)
                if !name.isEmpty { Button("Nobody") { name = ""; dismiss() } }
            } header: {
                if !others.isEmpty { Text("Someone Else") }
            }
        }
        .navigationTitle("Who’s Playing?")
    }

    // those not in the match already
    private var others: [String] {
        umpire.people
            .filter { person in !umpire.setup.players.contains { $0.contains(person) } }
            .sorted { $0.localizedCaseInsensitiveCompare($1) == .orderedAscending }
    }
}

/// How it is played: how long it is, and what goes with that. Before a match, and in it (RulesView), where what comes of it is said under its length,
/// in sight as it is chosen (line).
struct FormatRows: View {
    @Binding var format: Format
    var line: String?

    var body: some View {
        let length = format.length
        if let line {
            Section { picker } footer: { Text(line) }
        } else {
            picker
        }
        if length == .three || length == .one {
            Toggle(isOn: $format.short) { words("Short Sets", "First to four games, with a tie-break at four all.") }
        }
        if length == .three {
            Toggle(isOn: $format.finalTiebreak) { words("Match Tie-Break", "First to ten, instead of a final set.") }
        }
        if length != .tiebreak {
            Toggle(isOn: $format.deciding) { words("Sudden-Death\nDeuce", "At deuce, the next point wins the game.") }
                .id("deuce")
            Toggle(isOn: $format.timed) {
                words("Timed Change of Ends", "90 seconds, two minutes between sets. A tap on the wrist with 30 seconds to go.")
            }
        }
    }

    private var picker: some View {
        Picker("Length", selection: $format.length) {
            Text("Best of Three").tag(Format.Length.three)
            Text("One Set").tag(Format.Length.one)
            Text("Pro Set to 8").tag(Format.Length.pro)
            Text("Match Tie-Break to 10").tag(Format.Length.tiebreak)
        }
    }
}

struct FormatView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        ScrollViewReader { page in
            list
                .onAppear { if let to = ["deuce": "deuce", "warmup": "length"][umpire.shown ?? ""] { page.scrollTo(to, anchor: .top) } }
                // how long it is opens at the foot of the page, out of sight on a small Watch: it is brought up, once it is there
                .onChange(of: umpire.setup.format.warm) { _, on in
                    if on { DispatchQueue.main.async { withAnimation { page.scrollTo("length", anchor: .center) } } }
                }
        }
        .navigationTitle("Format")
    }

    private var list: some View {
        List {
            FormatRows(format: $umpire.setup.format)
            Toggle(isOn: $umpire.setup.format.warm) { words("Warm-Up", "A tap on the wrist when it’s over.") }
            if umpire.setup.format.warm {
                let minutes = umpire.setup.format.warmFor
                // the number by itself, and what it counts under it: between the two buttons "5 min" was cut to "5…" on every Watch
                Stepper(value: $umpire.setup.format.warmFor, in: Format.warmUps) {
                    VStack(spacing: 0) {
                        Text("\(minutes)").font(.system(size: 26, weight: .semibold)).monospacedDigit()
                        Text(minutes == 1 ? "minute" : "minutes").font(.system(size: 12)).foregroundStyle(Color.soft)
                    }
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                }
                .id("length")
                .accessibilityLabel("Warm-Up Length")
                .accessibilityValue(minutes == 1 ? "1 minute" : "\(minutes) minutes")
            }
        }
    }
}

struct OptionsView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        ScrollViewReader { page in
            list.onAppear { if let shown = umpire.shown, ["faults", "arm", "armown", "twist"].contains(shown) { page.scrollTo(shown == "armown" ? "arm" : shown, anchor: .top) } }
        }
        .navigationTitle("Options")
    }

    private var list: some View {
        List {
            Toggle(isOn: Binding(get: { umpire.settings.faults }, set: { on in umpire.change { $0.faults = on } })) {
                words("Record Faults", "Tap Fault when a serve misses, and Let when it’s played again.")
            }
            .id("faults")
            if umpire.settings.faults {
                if #available(watchOS 11.0, *) {
                    Toggle(isOn: Binding(get: { umpire.settings.pinch }, set: { on in umpire.change { $0.pinch = on } })) {
                        words("Double Tap", (umpire.armFaults ? "Tap your index finger and thumb together twice for Fault when you serve, and for Let when you don’t."
                            : "Tap your index finger and thumb together twice for Fault. With Raised Arm on, it’s Let when you’re not serving.") + " Requires Apple Watch Series 9, SE 3, Ultra 2 or later.")
                    }
                    if umpire.settings.pinch { NavigationLink(value: "practisetap") { Text("Practise Double Tap") } }
                }
                Toggle(isOn: Binding(get: { umpire.settings.arm }, set: { on in umpire.change { $0.arm = on } })) {
                    words("Raised Arm", "Raise the arm you wear Apple Watch on, and hold it straight up and still until you feel a tap. It’s ignored while you serve."
                        + (umpire.canArm ? "" : " Requires Match as a Workout."))
                }
                .id("arm")
                // only a workout keeps the Watch awake to an arm that hangs
                if umpire.settings.arm, umpire.canArm {
                    NavigationLink(value: "calibrate") { words("Calibrate Raised Arm", CalibrateArmView.stands(umpire.taught)) }
                    NavigationLink(value: "practisearm") { Text("Practise Raised Arm") }
                }
            }
            Toggle(isOn: Binding(get: { umpire.settings.shots }, set: { on in umpire.change { $0.shots = on } })) {
                words("Aces and Winners", "Touch and hold whoever won the point until it shows Ace or Winner, then let go.")
            }
            if umpire.settings.shots {
                Toggle(isOn: Binding(get: { umpire.settings.twist }, set: { on in umpire.change { $0.twist = on } })) {
                    words("Double Twist", "When a serve is an ace, twist your wrist over and back twice, quickly. The point goes to whoever is serving. Wear Apple Watch on the arm that doesn’t hold the racquet."
                        + (umpire.canArm ? "" : " Requires Match as a Workout."))
                }
                .id("twist")
                if umpire.settings.twist { NavigationLink(value: "practise") { Text("Practise Double Twist") } }
            }
            Toggle(isOn: Binding(get: { umpire.settings.workout }, set: { on in umpire.change { $0.workout = on } })) {
                words("Match as a Workout", Workout.shared.refused && umpire.settings.workout
                    ? "Umpire can’t add workouts. On iPhone, go to Settings, Privacy & Security, Health, then Tennis Umpire."
                    : "Keeps the score on screen and adds your match to Fitness.")
            }
        }
    }
}

/// A title that says where it breaks has each of its lines shrink to fit, rather than break again on a small Watch.
private func words(_ title: String, _ detail: String) -> some View {
    let lines = title.components(separatedBy: "\n")
    return VStack(alignment: .leading, spacing: 1) {
        if lines.count == 1 {
            Text(title)
        } else {
            VStack(alignment: .leading, spacing: 0) {
                // only for want of width: a list’s row, asked how tall it is, would shrink them for want of height too
                ForEach(lines, id: \.self) { Text($0).lineLimit(1).minimumScaleFactor(0.7).fixedSize(horizontal: false, vertical: true) }
            }
            .accessibilityRepresentation { Text(lines.joined(separator: " ")) } // once, and as one
        }
        Text(detail).font(.system(size: 12)).foregroundStyle(Color.soft)
    }
}
