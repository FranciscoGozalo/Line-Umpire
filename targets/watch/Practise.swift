// Double Twist tried without a match (Options): what the Watch made of each twist, why one didn't count, and how quick and how far it was, so
// that how it has to turn can be set from a real wrist (Twist.Feel, src/core/arm.js). Nothing of it is kept.

import SwiftUI
import WatchKit

struct PractiseView: View {
    @EnvironmentObject private var umpire: Umpire
    @State private var seen: Twist.Seen? = nil
    @State private var tried = 0
    @State private var counted = 0

    var body: some View {
        ScrollView {
            VStack(spacing: 4) {
                Text(title)
                    .font(.system(size: 30, weight: .bold))
                    .foregroundStyle(seen?.made == .ace ? Color.lime : Color.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                Text(detail)
                    .font(.system(size: 15))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                if let seen {
                    VStack(spacing: 1) {
                        Text("\(counted) of \(tried) counted")
                        Text("Speed \(seen.quick, specifier: "%.1f") · Turn \(Int((seen.far * 180 / .pi).rounded()))°")
                    }
                    .font(.system(size: 13).monospacedDigit())
                    .foregroundStyle(Color.soft)
                    .padding(.top, 6)
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 8)
        }
        .navigationTitle("Practise")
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
                AccessibilityNotification.Announcement("\(title). \(detail)").post()
            }
        }
        .onDisappear { Arm.shared.practised = nil }
    }

    private var title: String {
        guard let seen else { return "Twist Twice" }
        switch seen.made {
        case .ace: return "Ace"
        case .once: return "Once"
        case .more: return "Too Many"
        case .slow: return seen.quick < Arm.shared.turn.turn ? "Too Slow" : "Too Short"
        case .arm: return "Arm Moved"
        }
    }
    private var detail: String {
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
