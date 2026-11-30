// The match being scored on the iPhone: the score as a scoreboard shows it, a Point button for each side by its name
// (a first name, or both in doubles), and Undo and Let. They do what the iPhone's own buttons do: the iPhone keeps the
// score and announces it through its speaker; this page only says who won the point, or that the last serve was a let
// (it touched the net and landed in, which the iPhone can't see), to be played again: the chair says "Let. First
// service." or "Let. Second service.", and so does this page for a moment. Let waits while a rally is on (the iPhone
// says when it can be given: canLet). Shown only while the iPhone is calling with a match on.

import SwiftUI

struct ScoreView: View {
    @EnvironmentObject private var link: WatchLink

    var body: some View {
        if let m = link.state.match {
            ScrollView {
                VStack(spacing: 8) {
                    board(m)
                    if m.over {
                        Text("Game, set and match, \(m.names[m.winner == 1 ? 1 : 0]).")
                            .font(.system(size: 14, weight: .semibold))
                            .multilineTextAlignment(.center)
                    } else {
                        HStack(spacing: 6) {
                            pointButton(m, player: 0)
                            pointButton(m, player: 1)
                        }
                    }
                    HStack(spacing: 6) {
                        Button {
                            link.undoPoint()
                        } label: {
                            Label("Undo", systemImage: "arrow.uturn.backward")
                                .font(.system(size: 15, weight: .medium))
                                .lineLimit(1)
                                .minimumScaleFactor(0.8)
                                .frame(maxWidth: .infinity, minHeight: 36)
                        }
                        .disabled(!m.canUndo || link.busy != nil)
                        .accessibilityLabel("Undo the Last Point")
                        if !m.over {
                            Button {
                                link.giveLet()
                            } label: {
                                Label("Let", systemImage: "tennisball")
                                    .font(.system(size: 15, weight: .medium))
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.8)
                                    .frame(maxWidth: .infinity, minHeight: 36)
                            }
                            .disabled(!m.canLet || link.busy != nil)
                            .accessibilityLabel(m.second ? "Let: Play the Second Serve Again" : "Let: Play the First Serve Again")
                        }
                    }
                }
                .padding(.horizontal, 2)
            }
        } else {
            Text("No match is being scored.")
                .font(.system(size: 15))
                .foregroundStyle(Color.luDim)
                .multilineTextAlignment(.center)
        }
    }

    /// The scoreboard: each side's finished sets, the set in play and the game in play, the server marked.
    private func board(_ m: MatchInfo) -> some View {
        VStack(spacing: 3) {
            row(m, player: 0)
            row(m, player: 1)
        }
        .padding(.vertical, 6)
        .padding(.horizontal, 8)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.white.opacity(0.10)))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(m.line.isEmpty ? "The score" : "The score: \(m.line)")
    }

    private func row(_ m: MatchInfo, player: Int) -> some View {
        HStack(spacing: 6) {
            Circle()
                .fill(Color.luBall)
                .frame(width: 6, height: 6)
                .opacity(!m.over && m.server == player ? 1 : 0)
            Text(m.names[player])
                .font(.system(size: 15, weight: .semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, alignment: .leading)
            ForEach(Array(m.sets.indices), id: \.self) { i in
                Text("\(m.sets[i][player])")
                    .font(.system(size: 15))
                    .foregroundStyle(Color.luDim)
                    .monospacedDigit()
            }
            Text("\(m.games[player])")
                .font(.system(size: 15, weight: .semibold))
                .monospacedDigit()
            Text(m.points[player])
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(Color.luBall)
                .monospacedDigit()
                .frame(minWidth: 24, alignment: .trailing)
        }
    }

    /// A point to this side, by its name: one large button each.
    private func pointButton(_ m: MatchInfo, player: Int) -> some View {
        Button {
            link.point(player)
        } label: {
            VStack(spacing: 0) {
                Text("Point")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(Color.luGreenInk.opacity(0.8))
                Text(m.names[player])
                    .font(.system(size: 17, weight: .bold))
                    .foregroundStyle(Color.luGreenInk)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
            }
            .frame(maxWidth: .infinity, minHeight: 60)
            .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Color.luGreen))
        }
        .buttonStyle(.plain)
        .disabled(link.busy != nil)
        .opacity(link.busy != nil ? 0.6 : 1)
        .accessibilityLabel("Point to \(m.names[player])")
    }
}
