// A match in play, to be read at a glance and used without looking (Francisco, 25 December 2026: "pragmatic one; it's for a
// sport so needs to be easy to read and use on the watch"): a scoreboard of two halves, the other side's on top in white
// and yours below in lime, as on iPhone. Each half is a button: tap whoever won the point. Between them are two more: Fault, for a serve that misses, and
// Let, for one that is played again. Neither needs a hand on the screen: a raised arm (Raise.swift) is a fault and a double pinch
// (Double Tap) a let, or a fault too while no arm is watched for. While a change of ends is timed, the time left is shown there. Held down rather than tapped, a half says how the point was won (Held). Undo is at the top left, where a tap meant for the score never lands.
// A half takes the finger itself, so that one that drifts as it holds is still holding (Finger.swift).
//
// In doubles the server is asked for by name, once for each pair, as its first game begins (WhoServes); after that the
// ball is beside the name serving. The court they receive in themselves is asked for too, once a set, as a pair may change courts when
// a set begins (ReceivingSide). Before any of it, who serves first at all (Opening.swift).

import SwiftUI
import UIKit
import WatchKit

/// Sizes by the Watch's own width: from the smallest there is, 158 points inside its margins, to a 46 mm one.
struct Fit {
    let t: CGFloat
    let width: CGFloat
    init(_ width: CGFloat) { self.width = width; t = min(1.1, max(0, (width - 158) / 40)) }
    func callAsFunction(_ small: CGFloat, _ large: CGFloat) -> CGFloat { small + (large - small) * t }
}

struct CourtView: View {
    @EnvironmentObject private var umpire: Umpire
    /// Whether this page is the one on screen: the double pinch is Fault's, or Let's, only then.
    let front: Bool
    @State private var tossing = false

    var body: some View {
        if let match = umpire.match {
            // A toolbar's button made the bar above the page deeper, by 15 points on the smallest Watch and 17.5 on the largest
            // (photographs of the two, run 52353431826). Undo is the court's own now, so the page keeps that room itself and
            // everything on it stands where it stood; before the first server is chosen there was no button, and is no room.
            let whole = Fit(WKInterfaceDevice.current().screenBounds.width - 8)
            let deeper: CGFloat = match.waits == .server ? 0 : whole(15, 17.3)
            GeometryReader { room in
                let fit = Fit(room.size.width)
                ZStack(alignment: .top) {
                    if match.waits == .server {
                        FirstView(match: match, fit: fit) { tossing = true }
                    } else if let side = umpire.asks {
                        WhoServes(match: match, side: side, fit: fit)
                    } else if umpire.asksCourt {
                        ReceivingSide(match: match, fit: fit)
                    } else if match.waits == .play {
                        ReadyView(match: match, fit: fit)
                    } else {
                        board(match, fit, room.size.height)
                        Strip(match: match, fit: fit)
                    }
                }
                .animation(.easeOut(duration: 0.2), value: umpire.asks)
                .animation(.easeOut(duration: 0.2), value: umpire.asksCourt)
                .animation(.easeOut(duration: 0.2), value: match.waits)
                // Undo, above the court's left where a toolbar's button would stand: the court's own (UndoButton)
                .overlay(alignment: .topLeading) { if match.waits != .server { UndoButton(match: match, fit: fit) } }
            }
            // up to the foot of the Undo button, and down to the end of the screen
            .padding(.top, deeper - 8)
            .padding(.horizontal, 2)
            .ignoresSafeArea(edges: .bottom)
            // its own ✕ in grey, as the others' (RootView's)
            .sheet(isPresented: Binding(get: { tossing && !["i", "j"].contains(Bar.way) }, set: { tossing = $0 })) { NavigationStack { TossView { tossing = false }.modifier(OwnCrown()) }.sheetLook() }
            .fullScreenCover(isPresented: Binding(get: { tossing && Bar.way == "i" }, set: { tossing = $0 })) { NavigationStack { TossView { tossing = false } }.sheetLook() }
            // tossed on iPhone meanwhile, or said there who serves
            .onChange(of: match.waits) { _, waits in if waits != .server { tossing = false } }
            // for its photograph (Sample): opened a moment after the page, as a finger opens it
            .onAppear { if let shown = umpire.shown, ["toss", "tossing", "tossed", "tossfilm"].contains(shown) { DispatchQueue.main.asyncAfter(deadline: .now() + 2.2) { if ["j", "l"].contains(Bar.way) { umpire.coin = true } else { tossing = true }; umpire.covered = true } } }
        }
    }

    private func board(_ match: Match, _ fit: Fit, _ height: CGFloat) -> some View {
        let apart: CGFloat = fit(1.5, 2.5)
        let button = fit(28, 34)
        let middle = umpire.settings.faults || umpire.rest != nil
        let tall = max(40, (height - (middle ? button : 1) - 2 * apart) / 2)
        let long = Row.isLong(match, fit)
        return VStack(spacing: apart) {
            Row(match: match, side: 1, fit: fit, tall: tall, long: long)
            if middle { Middle(match: match, fit: fit, tall: button, front: front).zIndex(1) } else { Color.line.frame(height: 1).padding(.horizontal, fit(8, 12)) }
            Row(match: match, side: 0, fit: fit, tall: tall, long: long)
        }
        .overlay { if !middle { Caption(tall: fit(28, 32), size: fit(15, 17)).padding(.horizontal, 3) } }
    }
}

/// Undo, above the court's left where a toolbar's button would stand, and looking as one. It is the court's own because a
/// toolbar's button there, with a page below that scrolls, kept the largest Watch from swiping back to the court after its
/// first visit to that page: on a Mac's simulator, and with 1.5.0 (16) as it was (tools/watch-touch, runs 52320582827 and
/// 52325354861, where the Digital Crown still brought the court back). No page of the match has a toolbar now.
private struct UndoButton: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.isLuminanceReduced) private var dimmed
    let match: Match
    let fit: Fit

    var body: some View {
        // as a toolbar's was, measured on photographs of both (runs 52299466563 and 52353431826): 30 points across on the
        // smallest Watch and 35 on the largest, 9.5 and 15 points in from the left, its middle level with the sets'
        let across = fit(30, 34.65)
        Button { umpire.undo() } label: {
            Image(systemName: "arrow.uturn.backward")
                .font(.system(size: fit(15, 17.9), weight: .semibold))
                .foregroundStyle(umpire.canUndo ? Color.white : Color.soft.opacity(0.6))
                .frame(width: across, height: across)
                .background(Circle().fill(Color(white: 0.25)))
                .overlay(Circle().strokeBorder(Color.white.opacity(0.14), lineWidth: 1))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!umpire.canUndo)
        .opacity(dimmed ? 0.6 : 1)
        .offset(x: fit(20.5, 27.9) - across / 2, y: 10 + fit(-24.5, -28.3) - across / 2)
        .accessibilityLabel(umpire.canPutBack ? "Undo" : match.second ? "Undo the Fault" : "Undo the Last Point")
        // for the test that touches it (tools/watch-touch)
        .accessibilityIdentifier("undo")
        .accessibilitySortPriority(1)
    }
}

/// Between Undo and the clock: the sets played, yours first; at a deuce that decides the game, that it does.
private struct Strip: View {
    @Environment(\.isLuminanceReduced) private var dimmed
    let match: Match
    let fit: Fit

    var body: some View {
        let sudden = match.score.isDecider
        Text(sudden ? "Sudden Death" : sets.map { "\($0[0])–\($0[1])" }.joined(separator: " "))
            .font(.system(size: sudden ? fit(12, 14) : fit(14, 16.5), weight: .semibold))
            .monospacedDigit()
            .foregroundStyle(sudden ? Color.lime : Color.white.opacity(dimmed ? 0.55 : 0.75))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .frame(width: fit(72, 92), height: 20)
            .offset(y: fit(-24, -29))
            .allowsHitTesting(false)
            .accessibilityLabel(sudden ? "Sudden-death deuce: the next point wins the game" : "Sets, " + sets.map { "\($0[0]) \($0[1])" }.joined(separator: ", "))
            .accessibilityHidden(!sudden && sets.isEmpty)
    }

    /// Those before the one the rows show, which with the match over is the last.
    private var sets: [[Int]] {
        let all = match.score.sets.map { $0.shown }
        return match.score.over ? Array(all.dropLast()) : all
    }
}

/// A finger on a half as of its latest move (Row.last).
private final class Last { var finger: Finger? = nil }

/// One half of the scoreboard, all of it to be tapped or held: who they are, its games, and its points, the largest thing there is.
private struct Row: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.isLuminanceReduced) private var dimmed
    @Environment(\.accessibilityReduceMotion) private var still
    let match: Match
    let side: Int
    let fit: Fit
    let tall: CGFloat
    /// A name in the match is too long for its room: the points give it some of theirs, on both sides alike.
    let long: Bool

    /// It is held down, and this is what letting go will say of the point.
    private var held: Shot? { umpire.held?.side == side ? umpire.held?.shot : nil }
    /// It has just been given the point.
    private var lit: Bool { umpire.lit == side && !dimmed }
    private var serving: Bool { !match.score.over && match.score.serverNow == side }
    private var points: String { match.score.shownPoints[side] }
    /// A finger on this half (Finger.swift): nil with none on it, and back to nil by itself if the touch is taken away.
    @GestureState private var finger: Finger? = nil
    /// The same as of its latest move, for the moment it lifts: a gesture's own state has gone by then.
    @State private var last = Last()

    var body: some View {
        face
            .opacity(finger?.touch == .on && held == nil ? 0.75 : 1)
            .gesture(touch)
            // what it is held for is counted from the moment a finger is on it, and dropped when it has gone, lifted or slid off
            .onChange(of: finger?.touch) { _, touch in
                if Sample.touching { NSLog("[Umpire] touch: half %d %@", side, touch.map { "\($0)" } ?? "gone") }
                umpire.press(side, touch == .on)
                // taken from the half before it lifted, a flick upwards is still one
                if touch == nil, let was = last.finger, was.touch == .swiped { last.finger = nil; below(was, at: Date()) }
            }
            // taken away with a finger still on it, what it was held for goes with it (and only then: a half that comes and goes
            // as the page is laid out has nothing of its own to drop)
            .onDisappear { if last.finger != nil { last.finger = nil; umpire.press(side, false) } }
            .animation(still ? nil : .easeOut(duration: 0.2), value: umpire.lit)
            .animation(still ? nil : .easeOut(duration: 0.12), value: held)
            .accessibilityElement(children: .ignore)
            .accessibilityAddTraits(.isButton)
            .accessibilityLabel(label)
            .accessibilityAction { umpire.point(side) }
            .accessibilityActions {
                if umpire.settings.shots && !match.isOver {
                    if serving { Button("Ace") { umpire.point(side, .ace) } }
                    Button("Winner") { umpire.point(side, .winner) }
                }
            }
            .accessibilityHint("Gives the point to \(match.setup.labels[side]).")
            // for the test that touches it (tools/watch-touch)
            .accessibilityIdentifier("half\(side)")
    }

    /// The finger itself, from the moment it comes down. Lifted while still on the half, it gives the point, as whatever it was
    /// held for; lifted from a flick upwards, it turns to the page below (only then: turned under a finger still down, that page
    /// took the rest of the swipe for its own). The page can't follow the finger by itself: a half that takes the finger keeps
    /// it from the page, alongside it or not (tools/watch-touch, run 52282715429).
    private var touch: some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .global)
            .updating($finger) { now, finger, _ in
                var moved = finger ?? Finger(at: now.time)
                moved.moved(now.translation, at: now.time)
                finger = moved
                last.finger = moved
            }
            .onEnded { now in
                var lifted = last.finger ?? Finger(at: now.time)
                last.finger = nil
                lifted.moved(now.translation, at: now.time)
                if Sample.touching { NSLog("[Umpire] touch: lifted %d %@ after %.2f at %.0f, %.0f", side, "\(lifted.touch)", now.time.timeIntervalSince(lifted.began), Double(now.translation.width), Double(now.translation.height)) }
                if lifted.touch == .on { umpire.point(side) }
                if lifted.touch == .swiped { below(lifted, at: now.time) }
            }
    }

    /// The page below the court, as a flick upwards turns to.
    private func below(_ finger: Finger, at lifted: Date) {
        guard finger.turns(at: lifted) || Sample.swipe.contains("slow"), !Sample.swipe.contains("plain") else { return }
        withAnimation { umpire.page = 1 }
    }

    private var face: some View {
        HStack(spacing: 0) {
            who.frame(maxWidth: .infinity, alignment: .leading)
            Text(games.map { "\($0)" } ?? "")
                .font(.system(size: fit(24, 32), weight: .semibold))
                .foregroundStyle(Color.side(side))
                .frame(minWidth: fit(15, 20))
                .padding(.horizontal, long ? fit(2, 3) : fit(3, 5))
            // with an advantage the other side is still at 40, fainter
            Text(points.isEmpty ? "40" : points)
                .font(.system(size: size, weight: .semibold))
                .tracking(-size * 0.035)
                .foregroundStyle(Color.side(side).opacity(points.isEmpty ? 0.4 : 1))
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .contentTransition(still ? .identity : .numericText())
                .frame(width: Row.forPoints(fit) * (long ? Row.less : 1), alignment: .trailing)
        }
        .monospacedDigit()
        .padding(.leading, fit(9, 13))
        .padding(.trailing, fit(9, 12))
        // the figures' own line is taller than they are, and a row has no room for that air
        .frame(height: tall)
        .frame(maxWidth: .infinity)
        .opacity(held == nil ? 1 : 0)
        .background { shape.fill(Color.side(side).opacity(held != nil ? 1 : lit ? 0.26 : 0)) }
        // all of it, as a finger is over most of it
        .overlay {
            if let held {
                Text(held.words)
                    .font(.system(size: fit(36, 46), weight: .semibold))
                    .foregroundStyle(Color.onLime)
                    .lineLimit(1)
            }
        }
        .contentShape(shape)
    }

    private var size: CGFloat { (points == "Ad" ? fit(45, 60) : fit(52, 69)) * (long ? Row.less : 1) }

    /// A pair's two one above the other; a side with one name, or none, as it is called. The ball is beside whoever serves.
    private var who: some View {
        VStack(alignment: .leading, spacing: fit(0, 1)) {
            ForEach(Array(names.enumerated()), id: \.offset) { i, name in
                let now = serving && (names.count == 1 || match.server == i)
                HStack(spacing: fit(4, 5)) {
                    Text(name)
                        .font(.system(size: Row.nameSize(names.count, fit), weight: .semibold))
                        .foregroundStyle(Color.side(side).opacity(serving && !now ? 0.6 : 1))
                        .lineLimit(1)
                        .minimumScaleFactor(0.55)
                    if now { Ball(size: fit(7, 8.5)) }
                }
            }
        }
    }

    private var names: [String] { Row.names(match, side) }

    private static func names(_ match: Match, _ side: Int) -> [String] {
        let two = match.setup.doubles ? match.setup.short[side].filter { !$0.isEmpty } : []
        return two.count == 2 ? two : [match.setup.labels[side]]
    }

    private static let less: CGFloat = 0.85
    private static func forPoints(_ fit: Fit) -> CGFloat { fit(66, 85) }
    private static func nameSize(_ count: Int, _ fit: Fit) -> CGFloat { count == 1 ? fit(16.5, 20.5) : fit(14.5, 18.5) }

    /// Whether a name would have to shrink by a fifth or more to fit beside full-sized points. Measured with room for the
    /// ball, so that nothing changes size as the serve does.
    static func isLong(_ match: Match, _ fit: Fit) -> Bool {
        let room = fit.width - fit(18, 25) - fit(21, 30) - forPoints(fit) - fit(11, 13.5)
        return [0, 1].contains { side in
            let all = names(match, side)
            let font = UIFont.systemFont(ofSize: nameSize(all.count, fit), weight: .semibold)
            return all.contains { ($0 as NSString).size(withAttributes: [.font: font]).width * 0.8 > room }
        }
    }

    /// This set's games; in a match tie-break none, and with the match over the last set's.
    private var games: Int? {
        match.score.over ? match.score.sets.last?.shown[side] : match.score.shownGames?[side]
    }

    /// Your half ends with the screen, and turns its corners as it does.
    private var shape: UnevenRoundedRectangle {
        let near = fit(16, 20), far = side == 0 ? fit(27, 36) : near
        return UnevenRoundedRectangle(topLeadingRadius: near, bottomLeadingRadius: far, bottomTrailingRadius: far, topTrailingRadius: near, style: .continuous)
    }

    private var label: String {
        var parts = [match.setup.labels[side]]
        if serving {
            let name = match.server.map { match.setup.short[side][$0] + " " } ?? ""
            parts.append(name + (match.second ? "on second serve" : "serving"))
        }
        parts.append(points == "Ad" ? "advantage" : points.isEmpty ? "40" : points == "0" && match.score.tiebreak == nil ? "love" : points)
        if let games { parts.append("\(games) \(games == 1 ? "game" : "games")") }
        return parts.joined(separator: ", ")
    }
}

/// Between the halves: Fault, which on a second serve is Double Fault and gives the point away, and Let, which plays the serve
/// again. While a change of ends is timed there is one button in their place: it counts that down, and a tap plays on.
private struct Middle: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.isLuminanceReduced) private var dimmed
    @Environment(\.accessibilityReduceMotion) private var still
    let match: Match
    let fit: Fit
    let tall: CGFloat
    let front: Bool

    var body: some View {
        HStack(spacing: fit(5, 6)) {
            if let rest = umpire.rest {
                Press(tall: tall, tap: umpire.pressed) {
                    ZStack {
                        Shrinking(from: rest.from, until: rest.until)
                        Left(rest: rest, size: fit(15.5, 18))
                    }
                }
                .modifier(Pinch(on: front && umpire.settings.pinch))
                .accessibilityLabel(rest.set ? "Between sets" : "Change of ends")
                .accessibilityHint("Plays on now.")
            } else {
                Press(tall: tall, lit: umpire.lit == Umpire.missed, tint: match.second ? Color.lime.opacity(0.3) : nil, tap: umpire.pressed) {
                    word(match.second ? "Double Fault" : "Fault", match.second ? Color.lime : Color.white, lit: umpire.lit == Umpire.missed)
                }
                .modifier(Pinch(on: front && umpire.settings.pinch && !umpire.pinchLets))
                .accessibilityHint(match.second ? "Gives the point to \(match.setup.labels[1 - match.score.serverNow])." : "For a first serve that misses.")
                Press(tall: tall, lit: umpire.lit == Umpire.again, tap: umpire.replay) {
                    word("Let", Color.white, lit: umpire.lit == Umpire.again)
                }
                .modifier(Pinch(on: front && umpire.settings.pinch && umpire.pinchLets))
                .frame(width: fit.width * 0.36)
                .accessibilityHint("The serve is played again. The score stays as it is.")
            }
        }
        .overlay { Caption(tall: tall, size: fit(15.5, 18)) }
        .animation(still ? nil : .easeOut(duration: 0.2), value: umpire.lit)
    }

    private func word(_ words: String, _ colour: Color, lit: Bool) -> some View {
        Text(words)
            .font(.system(size: fit(16.5, 19), weight: .semibold))
            .foregroundStyle(lit && !dimmed ? Color.onLime : colour.opacity(dimmed ? 0.7 : 1))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .padding(.horizontal, fit(5, 7))
    }
}

/// One of the buttons between the halves: white for a moment once it is pressed, however it was, and only outlined with the wrist down.
struct Press<Words: View>: View {
    @Environment(\.isLuminanceReduced) private var dimmed
    let tall: CGFloat
    var lit = false
    var tint: Color? = nil
    let tap: () -> Void
    @ViewBuilder let words: Words
    // it takes a tap a little above and below itself too
    private let reach: CGFloat = 6

    var body: some View {
        Button(action: tap) {
            ground(words.frame(maxWidth: .infinity).frame(height: tall).clipShape(Capsule()))
                .padding(.vertical, reach)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.vertical, -reach)
    }

    @ViewBuilder private func ground(_ words: some View) -> some View {
        if dimmed {
            words.overlay { Capsule().strokeBorder(Color.line, lineWidth: 1) }
        } else if lit {
            words.background(Capsule().fill(Color.white))
        } else {
            words.modifier(Glassy(shape: Capsule(), tint: tint))
        }
    }
}

/// The double pinch, Apple's Double Tap, presses Fault, or Let while a raised arm is for faults (Umpire.pinchLets), with no hand on the
/// screen: watchOS 11, on Series 9, SE 3, Ultra 2 and later. One control to a screen may have it.
struct Pinch: ViewModifier {
    let on: Bool

    func body(content: Content) -> some View {
        if #available(watchOS 11.0, *) {
            content.handGestureShortcut(.primaryAction, isEnabled: on)
        } else {
            content
        }
    }
}

/// "Change Ends 1:24", then "Time 0:28".
private struct Left: View {
    @Environment(\.isLuminanceReduced) private var dimmed
    let rest: Rest
    let size: CGFloat

    var body: some View {
        TimelineView(.periodic(from: rest.from, by: 1)) { clock in
            let left = max(0, Int(rest.until.timeIntervalSince(clock.date).rounded()))
            let time = left <= Score.time
            let words = time ? "Time" : rest.set ? "Set Break" : "Change Ends"
            // with the wrist down it is drawn too seldom for seconds
            Text(dimmed ? words : "\(words)  \(left / 60):\(left % 60 < 10 ? "0" : "")\(left % 60)")
                .font(.system(size: size, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(time ? Color.lime : Color.white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .padding(.horizontal, 6)
        }
    }
}

/// How long is left: the button empties from the right.
private struct Shrinking: View {
    @Environment(\.isLuminanceReduced) private var dimmed
    let from: Date
    let until: Date

    var body: some View {
        GeometryReader { room in
            TimelineView(.animation(minimumInterval: 1 / 20, paused: dimmed)) { clock in
                let left = until.timeIntervalSince(clock.date) / until.timeIntervalSince(from)
                Rectangle()
                    .fill(Color.white.opacity(0.2))
                    .frame(width: room.size.width * min(1, max(0, left)))
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .opacity(dimmed ? 0 : 1)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// The score as it now stands, over the middle for a moment. A tap goes through it.
struct Caption: View {
    @EnvironmentObject private var umpire: Umpire
    @Environment(\.accessibilityReduceMotion) private var still
    let tall: CGFloat
    let size: CGFloat

    var body: some View {
        ZStack {
            if let words = umpire.caption {
                Text(words)
                    .font(.system(size: size, weight: .semibold))
                    .foregroundStyle(Color.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .padding(.horizontal, 10)
                    .frame(maxWidth: .infinity)
                    .frame(height: tall)
                    .background(Capsule().fill(Color.black).overlay(Capsule().fill(Color.control)))
                    .transition(still ? .opacity : .scale(scale: 0.94).combined(with: .opacity))
            }
        }
        .animation(.easeOut(duration: 0.2), value: umpire.caption)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Asked once for each pair, as its first game begins: which of the two serves. After that they serve in turn.
private struct WhoServes: View {
    @EnvironmentObject private var umpire: Umpire
    let match: Match
    let side: Int
    let fit: Fit

    var body: some View {
        VStack(spacing: fit(4, 5)) {
            Text("Who Serves?")
                .font(.system(size: fit(17, 20), weight: .semibold))
                .lineLimit(1)
                .frame(height: fit(22, 27))
                .accessibilityAddTraits(.isHeader)
            ForEach(0..<2, id: \.self) { i in
                Button { umpire.serves(side, i) } label: {
                    Text(match.setup.short[side][i])
                        .font(.system(size: fit(24, 30), weight: .semibold))
                        .foregroundStyle(Color.side(side))
                        .lineLimit(1)
                        .minimumScaleFactor(0.5)
                        .padding(.horizontal, 14)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .modifier(Glassy(shape: shape(i)))
                        .contentShape(shape(i))
                }
                .buttonStyle(.plain)
                .accessibilityHint("Serves this game.")
            }
        }
    }

    private func shape(_ i: Int) -> UnevenRoundedRectangle {
        let small: CGFloat = fit(18, 22), foot: CGFloat = i == 1 ? fit(27, 36) : small
        return UnevenRoundedRectangle(topLeadingRadius: small, bottomLeadingRadius: foot, bottomTrailingRadius: foot, topTrailingRadius: small, style: .continuous)
    }
}

/// Asked in doubles as their pair's first receiving game of a set begins (Francisco, 29 December 2026: "when doubles, add a button on the
/// watch that asks the user which side he'll be taking… at the end of a set technically a user can switch"): which court they
/// receive in. The court they had in the set before is lit, so that staying is one tap, and changing is one tap too.
private struct ReceivingSide: View {
    @EnvironmentObject private var umpire: Umpire
    let match: Match
    let fit: Fit

    var body: some View {
        VStack(spacing: fit(4, 5)) {
            Text("Receiving Side?")
                .font(.system(size: fit(17, 20), weight: .semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .frame(height: fit(22, 27))
                .accessibilityAddTraits(.isHeader)
            CourtHalves(fit: fit, lit: match.receivedLast, note: "Last Set") { umpire.takes($0) }
        }
    }
}

/// The two halves of the court somebody receives in, side by side as they are when facing the net: ad on the left, deuce on the right.
/// lit: the one they have, or had, in lime. note: what is said under that one in place of its side.
struct CourtHalves: View {
    let fit: Fit
    let lit: Court?
    var note: String? = nil
    let choose: (Court) -> Void

    var body: some View {
        HStack(spacing: fit(4, 5)) {
            ForEach(Court.allCases, id: \.self) { court in
                let on = court == lit
                Button { choose(court) } label: {
                    VStack(spacing: 2) {
                        Text(court.words)
                            .font(.system(size: fit(24, 29), weight: .semibold))
                            .foregroundStyle(on ? Color.onLime : Color.white)
                        Text(on ? note ?? court.side : court.side)
                            .font(.system(size: fit(14, 16), weight: .medium))
                            .foregroundStyle(on ? Color.onLime : Color.soft)
                    }
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .padding(.horizontal, 6)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .modifier(Glassy(shape: shape(court), tint: on ? Color.lime : nil))
                    .contentShape(shape(court))
                }
                .buttonStyle(.plain)
                .accessibilityLabel("\(court.words) court, on your \(court.side.lowercased())")
                .accessibilityHint("You receive there in this set.")
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
    }

    private func shape(_ court: Court) -> UnevenRoundedRectangle {
        let small: CGFloat = fit(18, 22), foot: CGFloat = fit(27, 36), left = court == .ad
        return UnevenRoundedRectangle(topLeadingRadius: small, bottomLeadingRadius: left ? foot : small, bottomTrailingRadius: left ? small : foot, topTrailingRadius: small, style: .continuous)
    }
}
