// The score on the Lock Screen and in the Dynamic Island, while a match is played (modules/umpire/ios/Live.swift tells it): the scoreboard's own
// two rows, the other side's in white and yours in lime. On Apple Watch's Smart Stack it is the same, smaller.

import ActivityKit
import SwiftUI
import WidgetKit

// as in modules/umpire/ios/Live.swift
struct UmpireScore: ActivityAttributes {
    struct Row: Codable, Hashable {
        var side: Int
        var name: String
        var sets: [Int]
        var games: Int
        var points: String
        var behind: Bool
        var serves: Bool
        var won: Bool
    }
    struct ContentState: Codable, Hashable {
        var over: Bool
        var title: String
        var words: String
        var rows: [Row]
    }
    var id: String
}

private extension Color {
    static let lime = Color(red: 215 / 255, green: 242 / 255, blue: 74 / 255)
    static let ground = Color(red: 15 / 255, green: 42 / 255, blue: 30 / 255)
    static func side(_ side: Int) -> Color { side == 0 ? .lime : .white }
}

@main
struct UmpireLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: UmpireScore.self) { context in
            Banner(state: context.state, stale: context.isStale)
                .activityBackgroundTint(Color.ground.opacity(0.62))
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 4) {
                        Title(state: context.state)
                        Rows(state: context.state, size: 21)
                    }
                    .padding(.horizontal, 10)
                    .padding(.bottom, 6)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(context.state.words)
                }
            } compactLeading: {
                Side(row: context.state.rows.last, over: context.state.over)
            } compactTrailing: {
                Side(row: context.state.rows.first, over: context.state.over)
            } minimal: {
                Mark().frame(width: 13, height: 18)
            }
            .keylineTint(.lime)
        }
        .small()
    }
}

private extension WidgetConfiguration {
    /// A layout of its own for Apple Watch's Smart Stack and CarPlay, where iOS has one (18 on).
    func small() -> some WidgetConfiguration {
        if #available(iOS 18.0, *) { return supplementalActivityFamilies([.small]) } else { return self }
    }
}

/// The Lock Screen's; and the Smart Stack's, less than half as wide.
private struct Banner: View {
    let state: UmpireScore.ContentState
    let stale: Bool

    var body: some View {
        Group {
            if #available(iOS 18.0, *) { Sized(state: state) } else { Large(state: state) }
        }
        .opacity(stale ? 0.6 : 1)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(state.words)
    }
}

@available(iOS 18.0, *)
private struct Sized: View {
    @Environment(\.activityFamily) private var family
    let state: UmpireScore.ContentState

    var body: some View {
        if family == .small { Rows(state: state, size: 16).padding(.horizontal, 10).padding(.vertical, 6) } else { Large(state: state) }
    }
}

private struct Large: View {
    let state: UmpireScore.ContentState

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 7) {
                Mark().frame(width: 11, height: 16)
                Title(state: state)
                Spacer(minLength: 0)
            }
            Rows(state: state, size: 25)
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 13)
    }
}

private struct Title: View {
    let state: UmpireScore.ContentState

    var body: some View {
        Text(state.title).font(.system(size: 14, weight: .medium)).foregroundStyle(Color.white.opacity(0.72)).lineLimit(1)
    }
}

/// The two sides, one above the other, their figures in columns: the sets played, this one's games, and the points.
private struct Rows: View {
    @Environment(\.isLuminanceReduced) private var dimmed
    let state: UmpireScore.ContentState
    let size: CGFloat

    var body: some View {
        Grid(alignment: .trailing, horizontalSpacing: size * 0.42, verticalSpacing: size * 0.12) {
            ForEach(state.rows, id: \.side) { row in
                GridRow {
                    HStack(spacing: size * 0.28) {
                        Text(row.name).font(.system(size: size * 0.8, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.6)
                        if row.serves { Circle().fill(Color.lime).frame(width: size * 0.34, height: size * 0.34) }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .gridColumnAlignment(.leading)
                    .layoutPriority(-1)
                    ForEach(Array(row.sets.enumerated()), id: \.offset) { n, games in
                        figure(games, faint: beaten(n, row))
                    }
                    if row.games >= 0 { figure(row.games, faint: false) }
                    if !state.over {
                        Text(row.points)
                            .font(.system(size: size * 1.12, weight: .bold))
                            .monospacedDigit()
                            .lineLimit(1)
                            .opacity(row.behind ? 0.4 : 1)
                            .frame(minWidth: size * 1.5, alignment: .trailing)
                            .contentTransition(.numericText())
                    }
                }
                .foregroundStyle(Color.side(row.side).opacity(dimmed ? 0.8 : state.over && !row.won ? 0.7 : 1))
            }
        }
    }

    private func figure(_ n: Int, faint: Bool) -> some View {
        Text("\(n)").font(.system(size: size * 0.92, weight: .semibold)).monospacedDigit().opacity(faint ? 0.6 : 1).fixedSize()
    }

    /// A set the other side took is fainter, as on the scoreboard.
    private func beaten(_ n: Int, _ row: UmpireScore.Row) -> Bool {
        guard let other = state.rows.first(where: { $0.side != row.side }), n < other.sets.count else { return false }
        return row.sets[n] < other.sets[n]
    }
}

/// The small Island's: a side's games and points, "3 · 40", or over, the sets it won; yours at the left.
private struct Side: View {
    let row: UmpireScore.Row?
    let over: Bool

    var body: some View {
        if let row {
            Text(words(row))
                .font(.system(size: 14, weight: .semibold))
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .foregroundStyle(Color.side(row.side))
                .accessibilityLabel("\(row.name), \(words(row))")
        }
    }

    private func words(_ row: UmpireScore.Row) -> String {
        if over { return row.sets.map(String.init).joined(separator: " ") }
        return row.games >= 0 ? "\(row.games)  \(row.points)" : row.points
    }
}

/// The umpire's chair (assets/icon.svg), as on Apple Watch's face.
private struct Mark: View {
    var body: some View {
        GeometryReader { room in
            let size = min(room.size.width / Chair.wide, room.size.height / Chair.tall)
            Chair()
                .stroke(Color.lime, style: StrokeStyle(lineWidth: 56 * size, lineCap: .round, lineJoin: .round))
                .frame(width: room.size.width, height: room.size.height)
        }
        .accessibilityLabel("Umpire")
    }
}

private struct Chair: Shape {
    static let wide: CGFloat = 526
    static let tall: CGFloat = 766
    private static let lines: [[(CGFloat, CGFloat)]] = [
        [(290, 150), (290, 868)], [(290, 424), (600, 424)], [(290, 286), (560, 286), (560, 424)],
        [(600, 424), (768, 868)], [(290, 606), (669, 606)], [(290, 756), (726, 756)],
    ]

    func path(in rect: CGRect) -> Path {
        let size = min(rect.width / Chair.wide, rect.height / Chair.tall)
        let left = rect.midX - Chair.wide * size / 2, top = rect.midY - Chair.tall * size / 2
        var path = Path()
        for line in Chair.lines {
            path.addLines(line.map { CGPoint(x: left + ($0.0 - 266) * size, y: top + ($0.1 - 126) * size) })
        }
        return path
    }
}
