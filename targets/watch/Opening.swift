// A match that has begun and has yet to be played (Francisco, 27 December 2026: "Shouldn't toss a coin be part of the match itself?"; "Warm
// up is before toss"): its warm-up, if it has one; then who serves first, by the coin or by a tap on whoever it is; and after a toss, once
// they are in their places, Play. In doubles which of the pair serves is asked between the two, as it always is (CourtView's WhoServes).
// All of it can be said on iPhone instead (src/screens/Opening.js), whichever is nearer.

import Accessibility
import SwiftUI

/// The warm-up: what is left of it, as large as it goes, then Time; when it is over by the clock on the wall, between the two keys that make it a
/// minute shorter or longer as it runs, as on iPhone (src/screens/Opening.js Ends); and at any moment the way on, asked first while there is time
/// left, as The Tennis Broker's Watch does: it is just under the keys, and a tap by mistake can't be taken back.
struct WarmView: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.isLuminanceReduced) private var dimmed
    let warm: Warm
    @State private var stepped = Date.distantPast

    var body: some View {
        GeometryReader { room in
            let fit = Fit(room.size.width)
            // the keys as far from the button under them on either size, being larger on a large one
            VStack(spacing: fit(2, 5)) {
                // each second from a moment that is past however much is added to it (Warm.can): until its start has come, it would stand still
                TimelineView(.periodic(from: warm.until.addingTimeInterval(-6000), by: 1)) { clock in
                    let left = max(0, Int(warm.until.timeIntervalSince(clock.date).rounded(.up)))
                    VStack(spacing: 0) {
                        Spacer(minLength: 0)
                        // with the wrist down it may be drawn too seldom for seconds
                        Text(left == 0 ? "Time" : dimmed ? "\((left + 59) / 60) min" : "\(left / 60):\(left % 60 < 10 ? "0" : "")\(left % 60)")
                            .font(.system(size: fit(54, 68), weight: .semibold))
                            .monospacedDigit()
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                            .accessibilityLabel(left == 0 ? "Time" : "Warm-up, \(spoken(left)) left")
                            .accessibilityValue(left == 0 ? "" : "Ends at \(CourtTimeView.words(warm.until))")
                            // at its time too, though there is nothing left to adjust: one without it would be another Text, and VoiceOver lose its place
                            .accessibilityAdjustableAction { way in umpire.nudge(way == .increment ? 1 : -1) }
                        Spacer(minLength: 0)
                        if left > 0 {
                            HStack(spacing: 0) {
                                key(-1, "minus", "Take Off a Minute", left, fit)
                                VStack(spacing: 0) {
                                    Text("Ends").font(.system(size: fit(12, 14))).foregroundStyle(Color.soft)
                                    Text(CourtTimeView.words(warm.until)).font(.system(size: fit(17, 20), weight: .semibold)).monospacedDigit()
                                }
                                .lineLimit(1)
                                .minimumScaleFactor(0.6)
                                .frame(maxWidth: .infinity)
                                .accessibilityHidden(true) // said with the time left
                                key(1, "plus", "Add a Minute", left, fit)
                            }
                            .frame(height: 44)
                        }
                    }
                }
                MainButton(title: "End Warm-Up") {
                    if umpire.warming > 0 { umpire.question = .warmUp } else { umpire.warmed() }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .onAppear { if umpire.shown == "warmask" { umpire.question = .warmUp } }
        .confirmationDialog("End the warm-up?", isPresented: umpire.asking(.warmUp), titleVisibility: .visible) {
            // not by a low tap in a run of them on +; a second one on End Warm-Up itself is meant
            Button("End Warm-Up") { if Date().timeIntervalSince(stepped) > 1 { umpire.warmed() } }
            Button("Cancel", role: .cancel) {}
        }
    }

    // held down, it goes on by itself
    private func key(_ by: Int, _ symbol: String, _ name: String, _ left: Int, _ fit: Fit) -> some View {
        let can = Warm.can(by, left: left)
        return Button {
            stepped = Date()
            umpire.nudge(by)
            if let warm = umpire.warm { AccessibilityNotification.Announcement("Ends at \(CourtTimeView.words(warm.until))").post() }
        } label: {
            Image(systemName: symbol)
                .font(.system(size: fit(16, 19), weight: .bold))
                .frame(width: fit(36, 42), height: fit(36, 42))
                .background(Circle().fill(Color.white.opacity(0.18)))
                .frame(width: 46, height: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .buttonRepeatBehavior(.enabled)
        .disabled(!can)
        .opacity(can ? 1 : 0.4)
        .accessibilityLabel(name)
    }

    // "1 minute 5 seconds", and "20 seconds" by itself
    private func spoken(_ left: Int) -> String {
        [(left / 60, "minute"), (left % 60, "second")].filter { $0.0 > 0 }.map { "\($0.0) \($0.1)\($0.0 == 1 ? "" : "s")" }.joined(separator: " ")
    }
}

/// Who serves first: the two sides as the scoreboard will have them, theirs on top, each a button; and between them the coin.
struct FirstView: View {
    @EnvironmentObject private var umpire: Umpire
    let match: Match
    let fit: Fit
    let toss: () -> Void

    var body: some View {
        VStack(spacing: fit(4, 5)) {
            Text("Who Serves First?")
                .font(.system(size: fit(17, 20), weight: .semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .frame(height: fit(22, 27))
                .accessibilityAddTraits(.isHeader)
            half(1)
            Button(action: toss) {
                Text("Toss a Coin")
                    .font(.system(size: fit(17, 19), weight: .semibold))
                    .foregroundStyle(Color.onLime)
                    .frame(maxWidth: .infinity)
                    .frame(height: fit(36, 42))
                    .background(Capsule().fill(Color.lime))
            }
            .buttonStyle(.plain)
            half(0)
        }
    }

    private func half(_ side: Int) -> some View {
        let names = match.setup.isPair(side) ? match.setup.short[side] : [match.setup.labels[side]]
        return Button { umpire.first(side) } label: {
            VStack(spacing: 0) {
                ForEach(Array(names.enumerated()), id: \.offset) { _, name in
                    Text(name)
                        .font(.system(size: names.count == 1 ? fit(24, 30) : fit(17, 21), weight: .semibold))
                        .foregroundStyle(Color.side(side))
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                }
            }
            .padding(.horizontal, 14)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .modifier(Glassy(shape: shape(side)))
            .contentShape(shape(side))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(match.setup.labels[side])
        .accessibilityHint("Serves first.")
    }

    private func shape(_ side: Int) -> UnevenRoundedRectangle {
        let small: CGFloat = fit(18, 22), foot: CGFloat = side == 0 ? fit(27, 36) : small
        return UnevenRoundedRectangle(topLeadingRadius: small, bottomLeadingRadius: foot, bottomTrailingRadius: foot, topTrailingRadius: small, style: .continuous)
    }
}

/// The toss has said who serves first, and play begins once they are in their places.
struct ReadyView: View {
    @EnvironmentObject private var umpire: Umpire
    let match: Match
    let fit: Fit

    var body: some View {
        let side = match.setup.server
        VStack(spacing: 4) {
            Spacer(minLength: 0)
            VStack(spacing: 0) {
                Text("Serving first").font(.system(size: 16, weight: .medium)).foregroundStyle(Color.soft)
                HStack(spacing: 8) {
                    Text(match.setup.labels[side])
                        .font(.system(size: fit(34, 42), weight: .semibold))
                        .foregroundStyle(Color.side(side))
                        .lineLimit(1)
                        .minimumScaleFactor(0.45)
                    Ball(size: fit(10, 12))
                }
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Serving first, \(match.setup.labels[side])")
            Spacer(minLength: 0)
            MainButton(title: "Play") { umpire.play() }
        }
        .padding(.horizontal, 4)
        .padding(.bottom, fit(6, 10))
    }
}
