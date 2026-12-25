// The look: The Tennis Broker's family, on black. Lime for what is live, deep green for a surface, white for words.

import SwiftUI

extension Color {
    static let lime = Color(red: 215 / 255, green: 242 / 255, blue: 74 / 255)
    static let limeInk = Color(red: 23 / 255, green: 52 / 255, blue: 4 / 255)
    static let court = Color(red: 29 / 255, green: 72 / 255, blue: 53 / 255)
    static let courtTop = Color(red: 40 / 255, green: 94 / 255, blue: 68 / 255)
    // the scoreboard: a row, the row serving, and the button between them, plain and on a second serve
    static let row = Color(red: 31 / 255, green: 35 / 255, blue: 33 / 255)
    static let serving = Color(red: 31 / 255, green: 90 / 255, blue: 64 / 255)
    static let button = Color(red: 58 / 255, green: 64 / 255, blue: 61 / 255)
    static let second = Color(red: 70 / 255, green: 82 / 255, blue: 15 / 255)
    static let soft = Color(white: 0.68)
}

/// The step on: a lime capsule across the screen.
struct MainButton: View {
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(Color.limeInk)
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
