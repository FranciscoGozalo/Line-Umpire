// The look, iPhone's own on black: lime is your side, white the other. Lime also marks the one button to go on with, and the
// ball. Controls are Liquid Glass where watchOS has it (26 on), a plain grey before.

import SwiftUI

extension Color {
    static let lime = Color(red: 215 / 255, green: 242 / 255, blue: 74 / 255)
    static let onLime = Color(red: 15 / 255, green: 21 / 255, blue: 18 / 255)
    static let soft = Color(white: 0.68)
    static let line = Color(white: 1, opacity: 0.18)
    static let control = Color(white: 0.2)
    /// A small button at the top, its picture in white.
    static let key = Color(white: 0.25)
    /// Yours, and the other side's.
    static func side(_ side: Int) -> Color { side == 0 ? .lime : .white }
}

/// What a control sits on: glass, or its stand-in before watchOS 26. tint colours it, for a state to be told at a glance.
struct Glassy<S: Shape>: ViewModifier {
    let shape: S
    var tint: Color? = nil

    func body(content: Content) -> some View {
        if #available(watchOS 26.0, *) {
            content.glassEffect(.regular.tint(tint), in: shape)
        } else {
            content.background(shape.fill(Color.control).overlay(shape.fill(tint ?? .clear)))
        }
    }
}

/// The step on: a lime capsule across the screen.
struct MainButton: View {
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(Color.onLime)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, minHeight: 46)
                .background(Capsule().fill(Color.lime))
        }
        .buttonStyle(.plain)
    }
}

/// A tennis ball: who serves.
struct Ball: View {
    var size: CGFloat = 10
    var body: some View {
        Circle().fill(Color.lime).frame(width: size, height: size).accessibilityHidden(true)
    }
}

extension View {
    /// A page over the match (Set Score, the toss): on a ground of its own, or the lime under it glows through watchOS's glass.
    func sheetLook() -> some View { tint(Color.key).presentationBackground(Color.black) }
}

/// An experiment (this branch alone): ten ways with the bar the Digital Crown keeps beside a page over the match, chosen by -umpireBar.
enum Bar {
    static let way: String = {
        let way = UserDefaults.standard.string(forKey: "umpireBar") ?? ""
        NSLog("[Umpire] bar way '%@'", way)
        return way
    }()
}

struct OwnCrown: ViewModifier {
    @State private var spin = 0.0
    @FocusState private var here: Bool

    @ViewBuilder func body(content: Content) -> some View {
        switch Bar.way {
        case "a": content.digitalCrownAccessory(.hidden)
        case "b":
            content.focusable().focused($here)
                .digitalCrownRotation($spin, from: 0, through: 1, by: 0.1, sensitivity: .low, isContinuous: true, isHapticFeedbackEnabled: false)
                .digitalCrownAccessory(.hidden)
                .onAppear { here = true }
        case "c": ScrollView { content.containerRelativeFrame([.horizontal, .vertical]) }.scrollBounceBehavior(.basedOnSize)
        case "d": content.focusable().focused($here).onAppear { here = true }
        case "g": content.scrollIndicators(.never)
        case "m": ScrollView { content.containerRelativeFrame([.horizontal, .vertical]).padding(.bottom, 1) }.scrollIndicators(.never)
        case "n":
            content.focusable().focused($here)
                .digitalCrownRotation($spin, from: 0, through: 1, by: 0.1, sensitivity: .low, isContinuous: true, isHapticFeedbackEnabled: false)
                .digitalCrownAccessory(.hidden)
                .onAppear { DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { here = true } }
        case "p": content.persistentSystemOverlays(.hidden)
        case "q": content.focusable().focused($here).onAppear { DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { here = true } }
        case "k": ScrollView { content.containerRelativeFrame([.horizontal, .vertical]) }.scrollBounceBehavior(.basedOnSize).scrollIndicators(.never).scrollClipDisabled()
        default: content
        }
    }
}

/// The same, for the two pages under it.
struct UnderCrown: ViewModifier {
    @EnvironmentObject private var umpire: Umpire
    @ViewBuilder func body(content: Content) -> some View {
        switch Bar.way {
        case "e": content.scrollDisabled(true)
        case "f": content.digitalCrownAccessory(.hidden)
        case "h": content.scrollIndicators(.never)
        case "o": content.disabled(umpire.covered)
        case "r": content.persistentSystemOverlays(.hidden)
        default: content
        }
    }
}
