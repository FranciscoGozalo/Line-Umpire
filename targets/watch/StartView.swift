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
                    VStack(alignment: .leading, spacing: 3) {
                        ForEach([1, 0], id: \.self) { side in
                            HStack(spacing: 6) {
                                if umpire.setup.server == side { Ball(size: 9) }
                                Text(umpire.setup.labels[side])
                                    .font(.system(size: 19, weight: .semibold))
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.7)
                            }
                        }
                        Text(umpire.setup.formatWords)
                            .font(.system(size: 13))
                            .foregroundStyle(Color.white.opacity(0.75))
                            .lineLimit(2)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(12)
                    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(LinearGradient(colors: [.courtTop, .court], startPoint: .top, endPoint: .bottom)))
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(umpire.setup.labels[0]) against \(umpire.setup.labels[1]). \(umpire.setup.labels[umpire.setup.server]) to serve. \(umpire.setup.formatWords)")
                    MainButton(title: "Start Match") { umpire.start() }
                    row("Coin Toss", "circle.lefthalf.filled", "toss")
                    row("Players", "person.2.fill", "players")
                    Button { umpire.setup.server = 1 - umpire.setup.server } label: {
                        line("Serves First", "tennisball.fill", umpire.setup.labels[umpire.setup.server])
                    }
                    row("Format", "list.number", "format")
                    row("Options", "gearshape.fill", "options")
                }
                .buttonBorderShape(.roundedRectangle(radius: 16))
            }
            .navigationTitle("Umpire")
            .navigationDestination(for: String.self) { page in
                switch page {
                case "toss": TossView()
                case "players": PlayersView()
                case "format": FormatView()
                default: OptionsView()
                }
            }
        }
        .onAppear { if let shown = umpire.shown, ["players", "format", "options", "faults", "deuce", "toss", "tossed"].contains(shown) { path = [["tossed": "toss", "faults": "options", "deuce": "format"][shown] ?? shown] } }
    }

    private func row(_ title: String, _ symbol: String, _ page: String) -> some View {
        NavigationLink(value: page) { line(title, symbol, nil) }
    }

    private func line(_ title: String, _ symbol: String, _ value: String?) -> some View {
        HStack(spacing: 10) {
            Image(systemName: symbol).frame(width: 24).foregroundStyle(Color.lime)
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(.system(size: 17, weight: .medium)).lineLimit(1).minimumScaleFactor(0.7)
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

/// A first name: said, written or typed, or one used lately.
struct NameView: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.dismiss) private var dismiss
    @Binding var name: String

    var body: some View {
        List {
            TextField("First Name", text: $name)
                .textInputAutocapitalization(.words)
            if !name.isEmpty { Button("No Name") { name = ""; dismiss() } }
            let others = umpire.people.filter { person in !umpire.setup.players.contains { $0.contains(person) } }
            if !others.isEmpty {
                Section("Recent") {
                    ForEach(others, id: \.self) { person in Button(person) { name = person; dismiss() } }
                }
            }
        }
        .navigationTitle("Name")
    }
}

struct FormatView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        ScrollViewReader { page in
            list.onAppear { if umpire.shown == "deuce" { page.scrollTo("deuce", anchor: .top) } }
        }
        .navigationTitle("Format")
    }

    private var list: some View {
        List {
            Picker("Sets", selection: $umpire.setup.format.sets) {
                Text("Best of Three").tag(3)
                Text("One Set").tag(1)
            }
            if umpire.setup.format.sets == 3 {
                Toggle(isOn: $umpire.setup.format.finalTiebreak) { words("Match Tie-Break", "First to ten, in place of a final set.") }
            }
            Toggle(isOn: $umpire.setup.format.deciding) { words("Sudden-Death\nDeuce", "At deuce, the next point wins the game.") }
                .id("deuce")
            Toggle(isOn: $umpire.setup.format.timed) {
                words("Timed Change of Ends", "90 seconds, two minutes between sets. The umpire says “Time” with 30 seconds to go.")
            }
        }
    }
}

struct OptionsView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        ScrollViewReader { page in
            list.onAppear { if umpire.shown == "faults" { page.scrollTo("faults", anchor: .top) } }
        }
        .navigationTitle("Options")
    }

    private var list: some View {
        List {
            Toggle(isOn: Binding(get: { umpire.settings.calls }, set: { on in umpire.change { $0.calls = on } })) {
                words("Call the Score", "From iPhone while its scoreboard is on, otherwise from Apple Watch.")
            }
            Toggle(isOn: Binding(get: { umpire.settings.server }, set: { on in umpire.change { $0.server = on } })) {
                words("Say Who Serves", "As each game begins, for names recorded on iPhone.")
            }
            Toggle("Call Change of Ends", isOn: Binding(get: { umpire.settings.ends }, set: { on in umpire.change { $0.ends = on } }))
            Toggle(isOn: Binding(get: { umpire.settings.faults }, set: { on in umpire.change { $0.faults = on } })) {
                words("Record Faults", "Tap Fault when a serve misses, and again within four seconds for a let.")
            }
            .id("faults")
            if umpire.settings.faults {
                if #available(watchOS 11.0, *) {
                    Toggle(isOn: Binding(get: { umpire.settings.pinch }, set: { on in umpire.change { $0.pinch = on } })) {
                        words("Double Pinch", "Pinch finger and thumb together twice in place of tapping Fault. Series 9, SE 3, Ultra 2 or later.")
                    }
                }
                Toggle(isOn: Binding(get: { umpire.settings.callFaults }, set: { on in umpire.change { $0.callFaults = on } })) {
                    words("Call Faults", "Says “Fault” and “Let” out loud.")
                }
            }
            Toggle(isOn: Binding(get: { umpire.settings.workout }, set: { on in umpire.change { $0.workout = on } })) {
                words("Match as a Workout", Workout.shared.refused && umpire.settings.workout
                    ? "Umpire can’t add workouts. On iPhone, open Settings, Privacy & Security, Health, then Umpire."
                    : "Keeps the score on screen, lets the umpire speak with your wrist down, and adds the match to Fitness.")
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
