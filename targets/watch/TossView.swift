// The coin toss: one tap, and the coin comes down for one side. Whoever wins it chooses to serve or to receive, as in any
// match, and the umpire says so. Each face is a side, its own name on it, so nobody has to call heads or tails.

import Accessibility
import SwiftUI
import WatchKit

struct TossView: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var still
    // how far the coin has turned, in half turns: an even number shows side 0's face, an odd one side 1's
    @State private var turned = 0.0
    @State private var flight = 0.0
    @State private var spinning = false
    @State private var winner: Int? = nil

    var body: some View {
        VStack(spacing: 6) {
            Coin(turned: turned, flight: flight, names: umpire.setup.labels)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .opacity(still && spinning ? 0.25 : 1)
                .contentShape(Rectangle())
                .onTapGesture { toss() }
                .accessibilityHidden(true)
            Text(title)
                .font(.system(size: 17, weight: .semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .opacity(spinning ? 0 : 1)
            if winner != nil {
                HStack(spacing: 6) {
                    choice("Serve", main: true) { choose(serve: true) }
                    choice("Receive", main: false) { choose(serve: false) }
                }
            } else {
                MainButton(title: "Toss") { toss() }
                    .opacity(spinning ? 0.4 : 1)
                    .disabled(spinning)
            }
        }
        .padding(.horizontal, 4)
        .navigationTitle("Coin Toss")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { if umpire.shown == "tossed" { turned = 1; winner = 1 } }
    }

    private var title: String {
        guard let winner else { return "The winner chooses." }
        let name = umpire.setup.labels[winner]
        let several = name == "You" || name == "Us" || name == "Them" || name.contains("&")
        return name == "Us" ? "We win the toss" : name == "Them" ? "They win the toss" : "\(name) \(several ? "win" : "wins") the toss"
    }

    private func choice(_ words: String, main: Bool, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(words)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(main ? Color.limeInk : Color.white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, minHeight: 46)
                .background(Capsule().fill(main ? Color.lime : Color(white: 0.2)))
        }
        .buttonStyle(.plain)
    }

    private func toss() {
        guard !spinning else { return }
        let side = Bool.random() ? 1 : 0
        winner = nil
        spinning = true
        let device = WKInterfaceDevice.current()
        device.play(.start)
        // four whole turns, then as many halves as bring up the winner's face
        let now = turned.rounded()
        let odd = Int(now) % 2 != side ? 1.0 : 0.0
        let length = still ? 0.6 : 1.7
        if still {
            turned = now + odd
        } else {
            withAnimation(.timingCurve(0.15, 0.6, 0.35, 1, duration: length)) { turned = now + 8 + odd }
            withAnimation(.easeOut(duration: length * 0.45)) { flight = 1 }
            withAnimation(.easeIn(duration: length * 0.4).delay(length * 0.45)) { flight = 0 }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + length) {
            spinning = false
            winner = side
            device.play(.success)
            AccessibilityNotification.Announcement(title).post()
        }
    }

    private func choose(serve: Bool) {
        guard let winner else { return }
        umpire.tossed(winner, serve: serve)
        dismiss()
    }
}

/// The coin in the air: turning end over end, and a little nearer at the top of its flight.
struct Coin: View, Animatable {
    var turned: Double
    var flight: Double
    let names: [String]

    var animatableData: AnimatablePair<Double, Double> {
        get { AnimatablePair(turned, flight) }
        set { turned = newValue.first; flight = newValue.second }
    }

    var body: some View {
        // past a quarter turn the other face is up, and is turned the right way round again
        let side = Int(turned.rounded()) % 2
        let lean = (turned - turned.rounded()) * 180
        GeometryReader { room in
            let size = min(room.size.width, room.size.height) * 0.94
            Face(name: names[side], lime: side == 0)
                .frame(width: size, height: size)
                .rotation3DEffect(.degrees(lean), axis: (x: 1, y: 0, z: 0), perspective: 0.35)
                .scaleEffect(1 + flight * 0.1)
                .offset(y: -flight * 10)
                .frame(width: room.size.width, height: room.size.height)
        }
    }

    private struct Face: View {
        let name: String
        let lime: Bool

        var body: some View {
            GeometryReader { room in
                let size = room.size.width
                ZStack {
                    Circle().fill(lime
                        ? LinearGradient(colors: [Color(red: 0.93, green: 0.99, blue: 0.55), .lime], startPoint: .top, endPoint: .bottom)
                        : LinearGradient(colors: [Color(red: 0.24, green: 0.52, blue: 0.38), .courtTop], startPoint: .top, endPoint: .bottom))
                    Circle().strokeBorder((lime ? Color.limeInk : Color.lime).opacity(0.35), lineWidth: 1.5).padding(size * 0.055)
                    Text(name.replacingOccurrences(of: " & ", with: "\n"))
                        .font(.system(size: size * 0.24, weight: .bold, design: .rounded))
                        .multilineTextAlignment(.center)
                        .foregroundStyle(lime ? Color.limeInk : Color.white)
                        .lineLimit(2)
                        .minimumScaleFactor(0.35)
                        .padding(size * 0.13)
                }
            }
        }
    }
}
