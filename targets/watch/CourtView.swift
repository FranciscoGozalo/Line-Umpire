// A match in play: the screen is the court from above the net, the other side at the top and yours at the bottom. Tap a
// side to give it the point. When a serve misses, tap the net first (Francisco, 24 December 2026: "little to no
// intrusive… like an additional tap before the point moves"): forgotten, the score is right all the same. Undo is at the
// top left, where a tap meant for the court never lands.

import SwiftUI

struct CourtView: View {
    @EnvironmentObject private var umpire: Umpire

    var body: some View {
        if let match = umpire.match {
            GeometryReader { room in
                let net = umpire.settings.faults
                let small = room.size.height < 170
                let tall: CGFloat = small ? 24 : 26, apart: CGFloat = net && small ? 3 : 4
                let half = (room.size.height - (net ? tall + 2 * apart : apart)) / 2
                // everything on a side is sized by the room there is, down to the smallest Watch's 62 points beside the net
                let tight = net || half < 92
                let size = tight ? min(1, max(0.8, half / 76)) : 1
                VStack(spacing: apart) {
                    Half(match: match, side: 1, size: size, net: net, tight: tight)
                    if net { Net(match: match, tall: tall).zIndex(1) }
                    Half(match: match, side: 0, size: size, net: net, tight: tight)
                }
                .overlay { if !net { Caption(tall: 28, round: 14).padding(.horizontal, 3).offset(y: 10) } }
            }
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    // the app's lime would fill the button, and draw the arrow in lime on it
                    Button { umpire.undo() } label: { Image(systemName: "arrow.uturn.backward").foregroundStyle(match.canTakeBack ? Color.white : Color.soft.opacity(0.6)) }
                        .tint(Color(white: 0.25))
                        .disabled(!match.canTakeBack)
                        .accessibilityLabel(match.second ? "Undo the Fault" : "Undo the Last Point")
                }
            }
            .ignoresSafeArea(edges: .bottom)
            .padding(.horizontal, 2)
        }
    }
}

/// One side of the net, all of it a button: the name, the ball when it serves ("2nd" on its second serve), its sets and
/// games, and its points.
private struct Half: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.isLuminanceReduced) private var dimmed
    @Environment(\.accessibilityReduceMotion) private var still
    let match: Match
    let side: Int
    let size: CGFloat
    let net: Bool
    let tight: Bool

    var body: some View {
        let score = match.score
        let lit = umpire.lit == side && !dimmed
        let ink = lit ? Color.limeInk : Color.white
        Button { umpire.point(side) } label: {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 6) {
                    if score.serverNow == side {
                        if match.second {
                            Text("2nd")
                                .font(.system(size: 11.5, weight: .bold, design: .rounded))
                                .foregroundStyle(lit ? Color.lime : Color.limeInk)
                                .padding(.horizontal, 6)
                                .frame(height: 17)
                                .background(Capsule().fill(lit ? Color.limeInk : Color.lime))
                                .fixedSize()
                        } else {
                            Circle().fill(lit ? Color.limeInk : Color.lime).frame(width: 9, height: 9)
                        }
                    }
                    Text(match.setup.labels[side])
                        .font(.system(size: max(15, 17 * size), weight: .semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.65)
                    Spacer(minLength: 0)
                }
                .foregroundStyle(ink)
                .frame(height: max(18, 20 * size))
                // with no net the call takes this line's place, for the moment it is there (Caption)
                .opacity(!net && side == 0 && umpire.caption != nil ? 0 : 1)
                HStack(alignment: .firstTextBaseline, spacing: 9) {
                    ForEach(Array(score.sets.enumerated()), id: \.offset) { _, set in
                        Text("\(set.shown[side])")
                            .font(.system(size: 20 * size, weight: .medium, design: .rounded))
                            .foregroundStyle(ink.opacity(0.6))
                    }
                    if let games = score.shownGames {
                        Text("\(games[side])")
                            .font(.system(size: 28 * size, weight: .semibold, design: .rounded))
                            .foregroundStyle(ink)
                    }
                    Spacer(minLength: 0)
                    // with an advantage the other side shows nothing, in the same room, so its games stay where they were
                    Text(score.shownPoints[side].isEmpty ? " " : score.shownPoints[side])
                        .font(.system(size: 50 * size, weight: .bold, design: .rounded))
                        .foregroundStyle(lit ? Color.limeInk : Color.lime)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .contentTransition(still ? .identity : .numericText())
                }
                .monospacedDigit()
                // the figures' own line is much taller than they are: on a small side there is no room for that air
                .fixedSize(horizontal: false, vertical: true)
                .padding(.vertical, tight ? -10 * size : 0)
                // clear of the screen's own round corners
                .padding(.horizontal, side == 0 ? 5 * size : 0)
            }
            .padding(.horizontal, 13 * size)
            .padding(.vertical, 6 * size)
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
        if score.serverNow == side { parts.append(match.second ? "on second serve" : "serving") }
        let points = score.shownPoints[side]
        parts.append(points == "Ad" ? "advantage" : points.isEmpty ? "40" : points == "0" && score.tiebreak == nil ? "love" : points)
        if let games = score.shownGames { parts.append("\(games[side]) \(games[side] == 1 ? "game" : "games")") }
        return parts.joined(separator: ", ")
    }
}

/// The net, a button for a serve that misses: once for a fault, and again for a double fault, which gives the point away.
/// It takes a tap a little above and below itself too. What the umpire calls is shown on it, for a moment.
private struct Net: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.isLuminanceReduced) private var dimmed
    @Environment(\.accessibilityReduceMotion) private var still
    let match: Match
    let tall: CGFloat
    private static let reach: CGFloat = 8
    private static let shape = RoundedRectangle(cornerRadius: 7, style: .continuous)

    var body: some View {
        let lit = umpire.lit == Umpire.net && !dimmed
        let ink = lit ? Color.limeInk : match.second ? Color.lime : Color.white
        Button { umpire.fault() } label: {
            Text(match.second && !lit ? "Double Fault" : "Fault")
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(ink.opacity(dimmed ? 0.7 : 1))
                .lineLimit(1)
                .padding(.horizontal, 10)
                .background(Capsule().fill(lit ? Color.lime : Color.net).blur(radius: 3).opacity(dimmed ? 0 : 1))
                .frame(maxWidth: .infinity)
                .frame(height: tall)
                .background { cords(match.second ? Color.lime : Color.white, lit) }
                .clipShape(Net.shape)
                .padding(.vertical, Net.reach)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.vertical, -Net.reach)
        .padding(.horizontal, 1)
        .overlay { Caption(tall: tall, round: 7).padding(.horizontal, 1) }
        .animation(still ? nil : .easeOut(duration: 0.25), value: umpire.lit)
        .accessibilityLabel(match.second ? "Double Fault" : "Fault")
        .accessibilityHint(match.second ? "Gives the point to \(match.setup.labels[1 - match.score.serverNow])." : "For a first serve that misses.")
    }

    /// The cords, and the white tape along the top.
    @ViewBuilder private func cords(_ colour: Color, _ lit: Bool) -> some View {
        if lit {
            Color.lime
        } else if dimmed {
            VStack { Rectangle().fill(colour.opacity(0.5)).frame(height: 1); Spacer(minLength: 0) }
        } else {
            Canvas { context, size in
                var mesh = Path()
                for x in stride(from: -size.height, through: size.width, by: 7) {
                    mesh.move(to: CGPoint(x: x, y: 0))
                    mesh.addLine(to: CGPoint(x: x + size.height, y: size.height))
                    mesh.move(to: CGPoint(x: x + size.height, y: 0))
                    mesh.addLine(to: CGPoint(x: x, y: size.height))
                }
                context.stroke(mesh, with: .color(colour.opacity(0.22)), lineWidth: 0.8)
                context.fill(Path(CGRect(x: 0, y: 0, width: size.width, height: 2.5)), with: .color(colour))
            }
            .background(Color.net)
        }
    }
}

/// What has just been called, along the net for a moment.
struct Caption: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.accessibilityReduceMotion) private var still
    let tall: CGFloat
    let round: CGFloat

    var body: some View {
        ZStack {
            if let words = umpire.caption {
                Text(words)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(Color.limeInk)
                    .lineLimit(1)
                    .minimumScaleFactor(0.55)
                    .padding(.horizontal, 10)
                    .frame(maxWidth: .infinity)
                    .frame(height: tall)
                    .background(RoundedRectangle(cornerRadius: round, style: .continuous).fill(Color.lime))
                    .transition(still ? .opacity : .scale(scale: 0.92).combined(with: .opacity))
            }
        }
        .animation(.easeOut(duration: 0.2), value: umpire.caption)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
