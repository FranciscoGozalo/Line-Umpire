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

extension Umpire {
    /// Whether a question is open, for the page that asks it.
    func asking(_ one: Question) -> Binding<Bool> { Binding(get: { self.question == one }, set: { self.question = $0 ? one : nil }) }
}

extension View {
    /// A page over the match (Set Score, the toss): on a ground of its own, or the lime under it glows through watchOS's glass.
    func sheetLook() -> some View { modifier(OverTheMatch()) }
}

private struct OverTheMatch: ViewModifier {
    @EnvironmentObject private var umpire: Umpire

    func body(content: Content) -> some View {
        content
            .tint(Color.key)
            .presentationBackground(Color.black)
            // its own, where it has more than fits: only the match's are away while it is over them (RootView)
            .scrollIndicators(.automatic)
            .onAppear { umpire.covers += 1 }
            .onDisappear { umpire.covers = max(0, umpire.covers - 1) }
    }
}
