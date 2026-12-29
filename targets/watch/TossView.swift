// The coin toss, as a match opens: one tap flicks the coin up, and it comes down and settles on one side. Each side's initials are on it, so nobody
// has to call heads or tails. It is felt as it goes, iPhone names whoever won where it is calling, and the winner chooses
// to serve or to receive, as in any match. Coin.swift has how it flies.

import Accessibility
import SwiftUI
import WatchKit

struct TossView: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.accessibilityReduceMotion) private var still
    let done: () -> Void
    // when it was tossed, the face it was on and the one it settles on
    @State private var began: Date? = nil
    @State private var from = 0
    @State private var side = 0
    @State private var winner: Int? = nil

    private var tossing: Bool { began != nil && winner == nil }
    private var setup: Setup { umpire.match?.setup ?? umpire.setup }

    var body: some View {
        VStack(spacing: 6) {
            // the coin's own room, and the coin drawn over it and over the page's title and time: it flies up past them, half out at the
            // top of the screen, as it does on an iPhone on its side. Drawn over, never given the room: with more than its own, watchOS
            // takes the page for a longer one and shows a scroll bar beside it
            Color.clear
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .overlay {
                    GeometryReader { room in
                        TimelineView(.animation(minimumInterval: 1 / 60, paused: began == nil)) { now in
                            CoinView(spot: spot(now.date), from: began == nil ? side : from, letters: Coin.letters(setup.players, doubles: setup.doubles))
                        }
                        .frame(width: room.size.width, height: room.size.height + CoinView.sky)
                        .offset(y: -CoinView.sky)
                    }
                }
                .contentShape(Rectangle())
                .onTapGesture { toss() }
                .accessibilityHidden(true)
            Text(title)
                .font(.system(size: 17, weight: .semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .opacity(tossing ? 0 : 1)
            if winner != nil {
                HStack(spacing: 6) {
                    choice("Serve", main: true) { choose(serve: true) }
                    choice("Receive", main: false) { choose(serve: false) }
                }
            } else {
                MainButton(title: "Toss") { toss() }
                    .opacity(tossing ? 0.4 : 1)
                    .disabled(tossing)
            }
        }
        .padding(.horizontal, 4)
        .navigationTitle("Coin Toss")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            if umpire.shown == "tossed" { side = 1; winner = 1 }
            // photographed as it turns, at the top of its flight
            if umpire.shown == "tossing" { side = 1 }
            // filmed for the website (.github/workflows/ios-simulator.yml, tossfilm): it tosses by itself, and the second side wins
            if umpire.shown == "tossfilm" { DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { toss(to: 1) } }
            umpire.tossOpen(true)
        }
        .onDisappear { umpire.tossOpen(false) }
    }

    private func spot(_ now: Date) -> Coin.Spot {
        if umpire.shown == "tossing" { return Coin.flick(0.62, from: 0, to: 1) }
        var rest = Coin.Spot()
        rest.lean = 0
        guard let began, !still else { return rest }
        return Coin.flick(now.timeIntervalSince(began), from: from, to: side)
    }

    private var title: String {
        guard let winner else { return "The winner chooses." }
        // as iPhone's toss has it, whoever it is: "Sam won the toss."
        let name = setup.labels[winner]
        return "\(name == "Us" ? "We" : name == "Them" ? "They" : name) won the toss."
    }

    private func choice(_ words: String, main: Bool, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(words)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(main ? Color.onLime : Color.white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, minHeight: 46)
                .background { if main { Capsule().fill(Color.lime) } else { Color.clear.modifier(Glassy(shape: Capsule())) } }
        }
        .buttonStyle(.plain)
    }

    private func toss(to fixed: Int? = nil) {
        guard began == nil else { return }
        let now = Date()
        from = side
        side = fixed ?? (Bool.random() ? 1 : 0)
        winner = nil
        began = now
        umpire.flicked(to: side)
        // off the thumb, down on the floor, and whoever won
        feel(.click, after: still ? 0 : Coin.dip, of: now)
        if !still { feel(.click, after: Coin.land, of: now) }
        DispatchQueue.main.asyncAfter(deadline: .now() + (still ? 0.4 : Coin.named)) {
            guard began == now else { return }
            winner = side
            WKInterfaceDevice.current().play(.success)
            umpire.won(toss: side)
            AccessibilityNotification.Announcement(title).post()
        }
        // at rest on that side, and nothing drawn again until it is tossed once more
        DispatchQueue.main.asyncAfter(deadline: .now() + Coin.end + 0.1) { if began == now { began = nil } }
    }

    private func feel(_ kind: WKHapticType, after seconds: TimeInterval, of toss: Date) {
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { if began == toss { WKInterfaceDevice.current().play(kind) } }
    }

    private func choose(serve: Bool) {
        guard let winner else { return }
        umpire.tossed(winner, serve: serve)
        done()
    }
}

/// The silver coin, drawn as iPhone draws it (src/core/coin.js drawn and around): flat, two pale tones whose line moves as it
/// turns, a thin line inside the rim and a milled edge, each side's letters in its own colour.
struct CoinView: View {
    let spot: Coin.Spot
    let from: Int
    let letters: [String]

    /// How far over its own room it may be drawn: more than the title takes on any Watch.
    static let sky = 64.0

    private static func grey(_ r: Double, _ g: Double, _ b: Double) -> Color { Color(red: r / 255, green: g / 255, blue: b / 255) }
    private static let rim = grey(127, 139, 133), face = grey(220, 226, 223), light = grey(241, 244, 242), line = grey(169, 179, 174), milled = grey(165, 174, 169)
    private static let ink = [grey(36, 116, 79), Color.onLime]
    private static let dashes: [(Double, Double, Double)] = [(-0.34, 0.05, 1), (0.42, 0.62, 0.72), (-0.7, 1.12, 0.5), (0.1, 1.5, 0.9)]

    var body: some View {
        GeometryReader { at in
            Canvas { g, room in
                // the coin rests low, as large as its own room allows, and rises until its middle is at the top of the screen
                let r = min(room.width * 0.4, (room.height - Self.sky) * 0.39), rests = room.height - r * 1.17
                g.translateBy(x: room.width / 2, y: rests)
                draw(&g, r, max(0, at.frame(in: .global).minY + rests))
            }
        }
    }

    private func draw(_ g: inout GraphicsContext, _ r: Double, _ rise: Double) {
        let o = spot, y = -rise * o.up - r * 0.5 * o.hop + r * 0.07 * o.dip, high = min(1, -y / r)
        let p = Coin.pose(turned: o.turned, lean: o.lean, side: from), u = p.u, v = p.v, n = p.n
        // the floor: a flat shadow, smaller and fainter as the coin leaves it
        let wide = max(0, (hypot(u[0], v[0]) * r * (1 - 0.45 * high) + r * 0.09) * 0.86), deep = r * 0.085
        g.fill(Path(ellipseIn: CGRect(x: -wide, y: r * 1.05 - deep, width: wide * 2, height: deep * 2)), with: .color(.white.opacity(0.16 * max(0, 1 - 0.95 * high))))
        streaks(&g, o, y, r, rise)

        var c = g
        c.translateBy(x: 0, y: y + (r - y) * 0.07 * o.squash)
        c.scaleBy(x: 1 + 0.05 * o.squash, y: 1 - 0.07 * o.squash)
        // round the coin's middle: a circle in its plane, moved along to one of its two faces
        func ring(_ q: Double, _ off: CGPoint) -> Path { Path(ellipseIn: CGRect(x: -1, y: -1, width: 2, height: 2)).applying(CGAffineTransform(a: u[0] * q, b: u[1] * q, c: v[0] * q, d: v[1] * q, tx: off.x, ty: off.y)) }
        let h = r * 0.1485, near = n[2] >= 0 ? 1.0 : -1.0, flat = hypot(n[0], n[1])
        for f in [1.0, -1.0] { c.fill(ring(r, CGPoint(x: n[0] * h * f, y: n[1] * h * f)), with: .color(Self.rim)) }
        if flat > 0.001 {
            let e = CGPoint(x: -n[1] / flat * r, y: n[0] / flat * r)
            func corner(_ a: Double, _ b: Double) -> CGPoint { CGPoint(x: n[0] * h * a + e.x * b, y: n[1] * h * a + e.y * b) }
            var band = Path()
            band.addLines([corner(1, 1), corner(1, -1), corner(-1, -1), corner(-1, 1)])
            band.closeSubpath()
            c.fill(band, with: .color(Self.rim))
        }
        if flat > 0.06 {
            var lines = Path()
            for i in 0..<40 {
                let a = cos(Double(i) / 20 * .pi), b = sin(Double(i) / 20 * .pi)
                guard u[2] * a + v[2] * b >= 0.04 else { continue }
                let x = (u[0] * a + v[0] * b) * r, z = (u[1] * a + v[1] * b) * r
                lines.move(to: CGPoint(x: x - n[0] * h * 0.94, y: z - n[1] * h * 0.94))
                lines.addLine(to: CGPoint(x: x + n[0] * h * 0.94, y: z + n[1] * h * 0.94))
            }
            c.stroke(lines, with: .color(Self.milled), lineWidth: max(0.8, r * 0.024))
        }
        guard abs(n[2]) * r >= 0.5 else { return }
        let q = r * 0.922, off = CGPoint(x: n[0] * near * h, y: n[1] * near * h), up = near > 0 ? 0 : 1
        c.fill(ring(q, off), with: .color(Self.face))
        // the light's side of a slanted line across it, which moves as the coin turns
        var lit = c
        lit.clip(to: ring(q, off))
        lit.translateBy(x: off.x, y: off.y)
        lit.rotate(by: .radians(0.62))
        lit.fill(Path(CGRect(x: -r * 3 + (n[0] - n[1]) * near * 1.2 * r, y: -r * 3, width: r * 3, height: r * 6)), with: .color(Self.light))
        c.stroke(ring(r * 0.8, off), with: .color(Self.line), lineWidth: max(0.8, r * 0.022))
        // the letters, as large as the face allows, in the middle by a capital's own height
        var words = c
        words.concatenate(CGAffineTransform(a: near * u[0], b: near * u[1], c: v[0], d: v[1], tx: off.x, ty: off.y))
        let text = words.resolve(Text(letters[up]).font(.system(size: 100, weight: .bold)).foregroundStyle(Self.ink[up]))
        let size = text.measure(in: CGSize(width: 2000, height: 400)), base = text.firstBaseline(in: size)
        let z = min(0.78 / 70.5, 1.32 / max(1, size.width)) * q
        words.scaleBy(x: z, y: z)
        words.draw(text, in: CGRect(x: -size.width / 2, y: 35.25 - base, width: size.width, height: size.height))
    }

    /// What it leaves in the air, where it lands, and the light it catches at the top.
    private func streaks(_ g: inout GraphicsContext, _ o: Coin.Spot, _ y: Double, _ r: Double, _ rise: Double) {
        let pen = StrokeStyle(lineWidth: max(1.5, r * 0.042), lineCap: .round)
        func line(_ a: CGPoint, _ b: CGPoint, _ opacity: Double) {
            var path = Path()
            path.move(to: a)
            path.addLine(to: b)
            g.stroke(path, with: .color(.lime.opacity(opacity)), style: pen)
        }
        if o.air > 0 {
            let fast = pow(abs(o.speed), 0.7), gone = 5.2 * (1 - o.speed * o.speed)
            for (a, b, l) in Self.dashes {
                let s = (b + gone).truncatingRemainder(dividingBy: 1.9), top = y + r * (o.speed > 0 ? 0.6 + s : -0.4 - (1.9 - s) * 0.75)
                let opacity = sin(s / 1.9 * .pi) * min(1, fast * 1.5) * min(1, o.air * 9) * 0.85
                if opacity > 0.03, top > -rise - r * 1.05 { line(CGPoint(x: a * r, y: top), CGPoint(x: a * r, y: top + r * 0.62 * l * fast), opacity) }
            }
        }
        if o.hit >= 0, o.hit < 0.22 {
            let u = o.hit / 0.22, i = r * (0.5 + 0.55 * (1 - pow(1 - u, 3)))
            for f in [-1.0, 1.0] {
                for (q, l) in [(8.0, 0.3), (38.0, 0.22)] {
                    let j = i + r * l * (1 - u * 0.8), a = cos(q * .pi / 180) * f, b = -sin(q * .pi / 180)
                    line(CGPoint(x: a * i, y: r + b * i), CGPoint(x: a * j, y: r + b * j), 1 - u * u)
                }
            }
        }
        if o.glint > 0 {
            let z = r * 0.56 * o.glint, k = z * 0.096
            var star = Path()
            star.move(to: CGPoint(x: 0, y: -z))
            star.addQuadCurve(to: CGPoint(x: z, y: 0), control: CGPoint(x: k, y: -k))
            star.addQuadCurve(to: CGPoint(x: 0, y: z), control: CGPoint(x: k, y: k))
            star.addQuadCurve(to: CGPoint(x: -z, y: 0), control: CGPoint(x: -k, y: k))
            star.addQuadCurve(to: CGPoint(x: 0, y: -z), control: CGPoint(x: -k, y: -k))
            g.fill(star.applying(CGAffineTransform(translationX: -r * 0.86, y: y - r * 0.74).rotated(by: (1 - o.glint) * 0.7)), with: .color(.white))
        }
    }
}
