// A match in play: the screen is the court from above the net, the other side at the top and yours at the bottom. Tap a
// side to give it the point. Undo is at the top left, where a tap meant for the court never lands.

import SwiftUI

struct CourtView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        if let match = umpire.match {
            VStack(spacing: 4) {
                Half(match: match, side: 1)
                Half(match: match, side: 0)
            }
            .overlay { Caption() }
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    // the app's lime would fill the button, and draw the arrow in lime on it
                    Button { umpire.undo() } label: { Image(systemName: "arrow.uturn.backward").foregroundStyle(match.canTakeBack ? Color.white : Color.soft.opacity(0.6)) }
                        .tint(Color(white: 0.25))
                        .disabled(!match.canTakeBack)
                        .accessibilityLabel("Undo the Last Point")
                }
            }
            .ignoresSafeArea(edges: .bottom)
            .padding(.horizontal, 2)
        }
    }
}

/// One side of the net, all of it a button: the name, the ball when it serves, its sets and games, and its points.
private struct Half: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.isLuminanceReduced) private var dimmed
    @Environment(\.accessibilityReduceMotion) private var still
    let match: Match
    let side: Int

    var body: some View {
        let score = match.score
        let lit = umpire.lit == side && !dimmed
        let ink = lit ? Color.limeInk : Color.white
        Button { umpire.point(side) } label: {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 6) {
                    if score.serverNow == side { Circle().fill(lit ? Color.limeInk : Color.lime).frame(width: 9, height: 9) }
                    Text(match.setup.labels[side])
                        .font(.system(size: 17, weight: .semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.65)
                    Spacer(minLength: 0)
                }
                .foregroundStyle(ink)
                // the call takes this line's place, for the moment it is there (Caption)
                .opacity(side == 0 && umpire.caption != nil ? 0 : 1)
                HStack(alignment: .firstTextBaseline, spacing: 9) {
                    ForEach(Array(score.sets.enumerated()), id: \.offset) { _, set in
                        Text("\(set.shown[side])")
                            .font(.system(size: 20, weight: .medium, design: .rounded))
                            .foregroundStyle(ink.opacity(0.6))
                    }
                    if let games = score.shownGames {
                        Text("\(games[side])")
                            .font(.system(size: 28, weight: .semibold, design: .rounded))
                            .foregroundStyle(ink)
                    }
                    Spacer(minLength: 0)
                    // with an advantage the other side shows nothing, in the same room, so its games stay where they were
                    Text(score.shownPoints[side].isEmpty ? " " : score.shownPoints[side])
                        .font(.system(size: 50, weight: .bold, design: .rounded))
                        .foregroundStyle(lit ? Color.limeInk : Color.lime)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .contentTransition(still ? .identity : .numericText())
                }
                .monospacedDigit()
            }
            .padding(.horizontal, 13)
            .padding(.vertical, 6)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(ground(lit))
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .animation(still ? nil : .easeOut(duration: 0.25), value: umpire.lit)
        .accessibilityLabel(label)
        .accessibilityHint("Gives the point to \(match.setup.labels[side]).")
    }

    private var shape: UnevenRoundedRectangle {
        side == 0
            ? UnevenRoundedRectangle(topLeadingRadius: 14, bottomLeadingRadius: 34, bottomTrailingRadius: 34, topTrailingRadius: 14, style: .continuous)
            : UnevenRoundedRectangle(topLeadingRadius: 20, bottomLeadingRadius: 14, bottomTrailingRadius: 14, topTrailingRadius: 20, style: .continuous)
    }

    @ViewBuilder private func ground(_ lit: Bool) -> some View {
        if dimmed {
            shape.strokeBorder(Color.court, lineWidth: 1)
        } else if lit {
            shape.fill(Color.lime)
        } else {
            shape.fill(LinearGradient(colors: side == 0 ? [.courtTop, .court] : [.court, .courtTop.opacity(0.75)], startPoint: .top, endPoint: .bottom))
        }
    }

    private var label: String {
        let score = match.score
        var parts = [match.setup.labels[side]]
        if score.serverNow == side { parts.append("serving") }
        let points = score.shownPoints[side]
        parts.append(points == "Ad" ? "advantage" : points.isEmpty ? "40" : points == "0" && score.tiebreak == nil ? "love" : points)
        if let games = score.shownGames { parts.append("\(games[side]) \(games[side] == 1 ? "game" : "games")") }
        return parts.joined(separator: ", ")
    }
}

/// What has just been called, along the net for a moment, where your own name is the rest of the time.
struct Caption: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.accessibilityReduceMotion) private var still

    var body: some View {
        ZStack {
            if let words = umpire.caption {
                Text(words)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(Color.limeInk)
                    .lineLimit(1)
                    .minimumScaleFactor(0.55)
                    .padding(.horizontal, 12)
                    .frame(maxWidth: .infinity, minHeight: 28)
                    .background(Capsule().fill(Color.lime))
                    .padding(.horizontal, 3)
                    .offset(y: 10)
                    .transition(still ? .opacity : .scale(scale: 0.92).combined(with: .opacity))
            }
        }
        .animation(.easeOut(duration: 0.2), value: umpire.caption)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
