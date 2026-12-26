// Umpire on the Watch's face: one tap, and the match can begin. It shows the app's mark, the umpire's chair, and nothing that
// changes, so it never has to be drawn again.

import SwiftUI
import WidgetKit

@main
struct UmpireFace: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "UmpireFace", provider: Always()) { _ in FaceView().containerBackground(.clear, for: .widget) }
            .configurationDisplayName("Umpire")
            .description("Opens Umpire.")
            .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline, .accessoryRectangular])
    }
}

private struct Now: TimelineEntry { let date: Date }

private struct Always: TimelineProvider {
    func placeholder(in context: Context) -> Now { Now(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (Now) -> Void) { completion(Now(date: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Now>) -> Void) { completion(Timeline(entries: [Now(date: Date())], policy: .never)) }
}

private struct FaceView: View {
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryInline:
            Label("Umpire", systemImage: "tennis.racket")
        case .accessoryCorner:
            Mark().padding(3).widgetLabel("Umpire")
        case .accessoryRectangular:
            HStack(spacing: 10) {
                Mark().frame(width: 34, height: 44)
                VStack(alignment: .leading, spacing: 0) {
                    Text("Umpire").font(.headline)
                    Text("Keep the score").font(.subheadline).foregroundStyle(.secondary)
                }
                Spacer(minLength: 0)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Umpire")
        default:
            ZStack {
                AccessoryWidgetBackground()
                Mark().padding(9)
            }
        }
    }
}

/// The chair, in lime where the face is in colour and in the face's own accent where it isn't.
private struct Mark: View {
    var body: some View {
        GeometryReader { room in
            let size = min(room.size.width / Chair.wide, room.size.height / Chair.tall)
            Chair()
                .stroke(Color(red: 215 / 255, green: 242 / 255, blue: 74 / 255), style: StrokeStyle(lineWidth: 48 * size, lineCap: .round, lineJoin: .round))
                .frame(width: room.size.width, height: room.size.height)
        }
        .widgetAccentable()
        .accessibilityLabel("Umpire")
    }
}

/// assets/icon.svg's own lines, as large as they fit.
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
