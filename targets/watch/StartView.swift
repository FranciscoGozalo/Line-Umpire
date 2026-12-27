// Before a match. It is set up as the last one was, so the next is one tap; the coin toss, who plays, who serves and the
// format are below. With no names typed the sides are Us and Them, and the umpire calls the score without names.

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
                    .accessibilityLabel("\(umpire.setup.labels[0]) against \(umpire.setup.labels[1]). \(umpire.setup.labels[umpire.setup.server]) to serve. \(format)")
                    MainButton(title: "Start Match") { umpire.start() }
                    row("Coin Toss", "circle.lefthalf.filled", "toss")
                    row("Players", "person.2.fill", "players")
                    Button { umpire.setup.server = 1 - umpire.setup.server } label: {
                        line("Serves First", "tennisball.fill", umpire.setup.labels[umpire.setup.server])
                    }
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
                case "toss": TossView()
                case "players": PlayersView()
                case "format": FormatView()
                case "court": CourtTimeView { path.removeLast() }
                default: OptionsView()
                }
            }
        }
        .onAppear { if let shown = umpire.shown, ["players", "format", "options", "faults", "arm", "deuce", "warmup", "toss", "tossing", "tossed"].contains(shown) { path = [["tossed": "toss", "tossing": "toss", "faults": "options", "arm": "options", "deuce": "format", "warmup": "format"][shown] ?? shown] } }
    }

    private var format: String { umpire.setup.formatWords + (umpire.setup.format.warm ? " · warm-up" : "") }

    private func name(_ side: Int) -> some View {
        HStack(spacing: 6) {
            Text(umpire.setup.labels[side])
                .font(.system(size: 23, weight: .semibold))
                .foregroundStyle(Color.side(side))
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            if umpire.setup.server == side { Ball(size: 9) }
        }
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
                let name = umpire.setup.players[side][i]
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
            ForEach(others, id: \.self) { person in Button(person) { name = person; dismiss() } }
            Section {
                TextField("First Name", text: $name)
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

struct FormatView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        ScrollViewReader { page in
            list.onAppear { if let shown = umpire.shown, ["deuce", "warmup"].contains(shown) { page.scrollTo(shown, anchor: .top) } }
        }
        .navigationTitle("Format")
    }

    private var list: some View {
        List {
            let length = umpire.setup.format.length
            Picker("Length", selection: $umpire.setup.format.length) {
                Text("Best of Three").tag(Format.Length.three)
                Text("One Set").tag(Format.Length.one)
                Text("Pro Set to 8").tag(Format.Length.pro)
                Text("Match Tie-Break to 10").tag(Format.Length.tiebreak)
            }
            if length == .three || length == .one {
                Toggle(isOn: $umpire.setup.format.short) { words("Short Sets", "First to four games, with a tie-break at four all.") }
            }
            if length == .three {
                Toggle(isOn: $umpire.setup.format.finalTiebreak) { words("Match Tie-Break", "First to ten, in place of a final set.") }
            }
            if length != .tiebreak {
                Toggle(isOn: $umpire.setup.format.deciding) { words("Sudden-Death\nDeuce", "At deuce, the next point wins the game.") }
                    .id("deuce")
                Toggle(isOn: $umpire.setup.format.timed) {
                    words("Timed Change of Ends", "90 seconds, two minutes between sets. A tap on the wrist with 30 seconds to go.")
                }
            }
            Toggle(isOn: $umpire.setup.format.warm) { words("Warm-Up", "Five minutes on the clock, then Time.") }
                .id("warmup")
        }
    }
}

struct OptionsView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        ScrollViewReader { page in
            list.onAppear { if let shown = umpire.shown, ["faults", "arm"].contains(shown) { page.scrollTo(shown, anchor: .top) } }
        }
        .navigationTitle("Options")
    }

    private var list: some View {
        List {
            Toggle(isOn: Binding(get: { umpire.settings.faults }, set: { on in umpire.change { $0.faults = on } })) {
                words("Record Faults", "Tap Fault when a serve misses, and Let when it’s to be played again.")
            }
            .id("faults")
            if umpire.settings.faults {
                if #available(watchOS 11.0, *) {
                    Toggle(isOn: Binding(get: { umpire.settings.pinch }, set: { on in umpire.change { $0.pinch = on } })) {
                        words("Double Pinch", "Pinch finger and thumb together twice in place of tapping Fault. Series 9, SE 3, Ultra 2 or later.")
                    }
                }
                Toggle(isOn: Binding(get: { umpire.settings.arm }, set: { on in umpire.change { $0.arm = on } })) {
                    words("Raised Arm", "Raise the arm with your Watch quickly, and hold it straight up for a second, until you feel a tap."
                        + (umpire.settings.workout && !Workout.shared.refused ? "" : " Needs Match as a Workout."))
                }
                .id("arm")
            }
            Toggle(isOn: Binding(get: { umpire.settings.shots }, set: { on in umpire.change { $0.shots = on } })) {
                words("Aces and Winners", "Touch and hold whoever won the point until it says Ace or Winner, then let go.")
            }
            Toggle(isOn: Binding(get: { umpire.settings.workout }, set: { on in umpire.change { $0.workout = on } })) {
                words("Match as a Workout", Workout.shared.refused && umpire.settings.workout
                    ? "Umpire can’t add workouts. On iPhone, open Settings, Privacy & Security, Health, then Umpire."
                    : "Keeps the score on screen, and adds the match to Fitness.")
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
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(lines.joined(separator: " "))
        }
        Text(detail).font(.system(size: 12)).foregroundStyle(Color.soft)
    }
}
