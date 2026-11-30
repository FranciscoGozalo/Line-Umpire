// A call seen from above, as a professional line-call replay shows it: the painted line at its true width (5 cm),
// the ball's mark where it landed (an oval about 4.5 cm long, along the ball's path), how far it was from the line,
// and the measurement's doubt as a faint band round the mark. The previous and next calls with the Digital Crown.
// A serve is drawn against the line of its service box it was judged by (the iPhone sends the box with it).
//
// The plan is as seen standing at the iPhone's end: away from the iPhone is up the screen. The mark is placed as
// the iPhone judged it: the umpire takes the mark as 3 cm wide (src/core/geometry.js FOOT), so where the oval's
// length points at the line it sits that much further back, and the gap drawn between the mark and the line is
// always the call's own. The band reaching the line is what "too close to call" means.

import SwiftUI
import WatchKit

struct ReplayView: View {
    @EnvironmentObject private var link: WatchLink
    @State private var index: Int
    @State private var crown: Double
    @FocusState private var focused: Bool

    init(start: Int) {
        _index = State(initialValue: start)
        _crown = State(initialValue: Double(start))
    }

    var body: some View {
        let s = link.state
        let i = min(max(0, index), max(0, s.calls.count - 1))
        VStack(spacing: 4) {
            if s.calls.indices.contains(i) {
                let call = s.calls[i]
                HStack(alignment: .firstTextBaseline) {
                    Text(call.name.uppercased())
                        .font(.system(size: 22, weight: .heavy, design: .rounded))
                        .foregroundStyle(call.colour)
                    Spacer(minLength: 4)
                    Text("\(call.id) of \(s.total)")
                        .font(.system(size: 13))
                        .foregroundStyle(Color.luDim)
                        .monospacedDigit()
                }
                Text(call.doubt > 0 ? "\(call.detail) · ±\(CallInfo.distance(call.doubt))" : call.detail)
                    .font(.system(size: 13, weight: .medium))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .frame(maxWidth: .infinity, alignment: .leading)
                CallPlan(call: call, court: s.court, play: s.play)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
            } else {
                Text("No calls yet.")
                    .foregroundStyle(Color.luDim)
            }
        }
        .padding(.horizontal, 2)
        .focusable(true)
        .focused($focused)
        .focusEffectDisabled()
        .digitalCrownRotation($crown, from: 0, through: Double(max(1, s.calls.count - 1)), by: 1, sensitivity: .low,
                              isContinuous: false, isHapticFeedbackEnabled: true)
        .onChange(of: crown) { _, value in
            index = min(max(0, Int(value.rounded())), max(0, link.state.calls.count - 1))
        }
        .onAppear {
            focused = true
        }
        // VoiceOver: swipe up for the next call, down for the one before
        .accessibilityElement(children: .combine)
        .accessibilityAdjustableAction { direction in
            let last = max(0, link.state.calls.count - 1)
            var next = i
            switch direction {
            case .increment: next = min(last, i + 1)
            case .decrement: next = max(0, i - 1)
            @unknown default: break
            }
            index = next
            crown = Double(next)
        }
    }
}

/// Where things go on the plan: court metres to points, the middle of the view at `centre`, `k` points to a metre,
/// away from the iPhone up the screen.
struct PlanFrame {
    let centre: CGPoint
    let k: Double
    let size: CGSize

    func at(_ x: Double, _ y: Double) -> CGPoint {
        let px = Double(size.width) / 2 + (x - Double(centre.x)) * k
        let py = Double(size.height) / 2 - (y - Double(centre.y)) * k
        return CGPoint(x: px, y: py)
    }
}

/// The call drawn from above, with SwiftUI's Canvas.
struct CallPlan: View {
    let call: CallInfo
    let court: [[Double]]
    let play: [Double]

    /// half the mark's length along the ball's path (a mark about 4.5 cm long) and half its width: the umpire's own
    /// (src/core/geometry.js FOOT)
    static let markLong = 0.0225
    static let markWide = 0.015
    /// the painted lines' width
    static let lineWidth = 0.05
    /// the least the plan shows across the line, metres
    static let leastSpan = 0.25

    var body: some View {
        Canvas { context, size in
            draw(&context, size)
        }
        .accessibilityLabel("Seen from above: \(call.spoken).")
    }

    /// The line the call was judged against: a point on its outer edge level with the ball, and the way into the
    /// court from it (unit, court metres). nil for a line the plan doesn't know.
    private func judged() -> (edge: CGPoint, inward: CGVector)? {
        if call.box.count == 4 { return boxEdge(call.box) }
        let halfWidth = play.count > 0 ? play[0] : 4.115
        let halfLength = play.count > 1 ? play[1] : 11.885
        switch call.line {
        case "baseline":
            let side: Double = call.y >= 0 ? 1 : -1
            return (CGPoint(x: call.x, y: side * halfLength), CGVector(dx: 0, dy: -side))
        case "sideline":
            let side: Double = call.x >= 0 ? 1 : -1
            return (CGPoint(x: side * halfWidth, y: call.y), CGVector(dx: -side, dy: 0))
        default:
            return nil
        }
    }

    /// A serve's box: the edge the call was about, as the umpire chose it (src/core/geometry.js judge): out of the
    /// box, the edge it is furthest past; in it, the nearest. On its outer edge level with the ball, and the way into
    /// the box.
    private func boxEdge(_ b: [Double]) -> (edge: CGPoint, inward: CGVector) {
        let x = call.x
        let y = call.y
        // how far into the box from each edge: x0, x1, y0, y1
        let d = [x - b[0], b[1] - x, y - b[2], b[3] - y]
        let outX = max(-d[0], 0, -d[1])
        let outY = max(-d[2], 0, -d[3])
        var key = 0
        if outX > 0 || outY > 0 {
            key = outX >= outY ? (d[0] < 0 ? 0 : 1) : (d[2] < 0 ? 2 : 3)
        } else {
            for k in 1..<4 where d[k] < d[key] { key = k }
        }
        switch key {
        case 0: return (CGPoint(x: b[0], y: y), CGVector(dx: 1, dy: 0))
        case 1: return (CGPoint(x: b[1], y: y), CGVector(dx: -1, dy: 0))
        case 2: return (CGPoint(x: x, y: b[2]), CGVector(dx: 0, dy: 1))
        default: return (CGPoint(x: x, y: b[3]), CGVector(dx: 0, dy: -1))
        }
    }

    /// The ball's way across the ground at the bounce (unit): along its path where the iPhone sent one, else along
    /// the court, as most balls travel.
    private func direction() -> CGVector {
        if call.path.count >= 2, let a = call.path.first, let b = call.path.last {
            let dx = Double(b.x - a.x)
            let dy = Double(b.y - a.y)
            let length = (dx * dx + dy * dy).squareRoot()
            if length > 0.001 { return CGVector(dx: dx / length, dy: dy / length) }
        }
        return CGVector(dx: 0, dy: 1)
    }

    private func draw(_ context: inout GraphicsContext, _ size: CGSize) {
        guard size.width > 0, size.height > 0 else { return }
        let along = direction()
        let across = CGVector(dx: -along.dy, dy: along.dx)
        let line = judged()

        // The mark's centre: the ball's, moved back from the line by as much as the oval reaches past the umpire's
        // 1.5 cm towards it, so its edge nearest the line is where the umpire measured it.
        var mark = CGPoint(x: call.x, y: call.y)
        var reach = CallPlan.markWide
        if let line = line {
            let n = line.inward
            let a = CallPlan.markLong * Double(along.dx * n.dx + along.dy * n.dy)
            let b = CallPlan.markWide * Double(across.dx * n.dx + across.dy * n.dy)
            reach = (a * a + b * b).squareRoot()
            let shift = max(0, reach - CallPlan.markWide)
            mark = CGPoint(x: Double(mark.x) - shift * Double(n.dx), y: Double(mark.y) - shift * Double(n.dy))
        }

        // What the plan shows: across the line, from beyond the mark and its band to inside the painted line, at
        // least 25 cm; the line's direction fills the rest.
        let frame: PlanFrame
        if let line = line {
            let n = line.inward
            // distances along the way into the court, from the line's outer edge
            let t = Double((mark.x - line.edge.x) * n.dx + (mark.y - line.edge.y) * n.dy)
            let room = reach + call.doubt + 0.02
            let low = min(-0.03, t - room)
            let high = max(CallPlan.lineWidth + 0.03, t + room)
            let span = max(CallPlan.leastSpan, high - low)
            let middle = (low + high) / 2
            let centre = CGPoint(x: Double(line.edge.x) + middle * Double(n.dx), y: Double(line.edge.y) + middle * Double(n.dy))
            // a baseline runs across the screen, so the way into the court is up or down it; a sideline the other way
            let extent = n.dx == 0 ? Double(size.height) : Double(size.width)
            frame = PlanFrame(centre: centre, k: 0.9 * extent / span, size: size)
        } else {
            frame = PlanFrame(centre: mark, k: 0.9 * Double(min(size.width, size.height)) / CallPlan.leastSpan, size: size)
        }

        // the court's ground
        context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(Color.luGround))

        // the painted lines, at their true width
        for strip in court where strip.count >= 4 {
            let a = frame.at(strip[0], strip[3])
            let b = frame.at(strip[1], strip[2])
            let rect = CGRect(x: min(a.x, b.x), y: min(a.y, b.y), width: abs(b.x - a.x), height: abs(b.y - a.y))
            context.fill(Path(rect), with: .color(Color.white.opacity(0.92)))
        }

        // the ball's way across the ground, where the iPhone sent it
        if call.path.count >= 2 {
            var way = Path()
            way.move(to: frame.at(Double(call.path[0].x), Double(call.path[0].y)))
            for p in call.path.dropFirst() {
                way.addLine(to: frame.at(Double(p.x), Double(p.y)))
            }
            context.stroke(way, with: .color(Color.luBall.opacity(0.7)),
                           style: StrokeStyle(lineWidth: 1.5, lineCap: .round, lineJoin: .round, dash: [3, 3]))
        }

        // the mark: an oval along the ball's way, in points
        let centre = frame.at(Double(mark.x), Double(mark.y))
        let long = CallPlan.markLong * frame.k
        let wide = CallPlan.markWide * frame.k
        // on the screen y runs down, so the way's angle turns the other way
        let angle = atan2(-Double(along.dy), Double(along.dx))
        let oval = Path(ellipseIn: CGRect(x: -long, y: -wide, width: 2 * long, height: 2 * wide))
            .applying(CGAffineTransform(rotationAngle: CGFloat(angle)).concatenating(CGAffineTransform(translationX: centre.x, y: centre.y)))

        // the doubt: a faint band round the mark, as wide as the measurement may be off
        if call.doubt > 0 {
            context.stroke(oval, with: .color(call.colour.opacity(0.28)), lineWidth: CGFloat(2 * call.doubt * frame.k))
        }
        context.fill(oval, with: .color(call.colour))
        context.stroke(oval, with: .color(Color.black.opacity(0.45)), lineWidth: 1)
    }
}
