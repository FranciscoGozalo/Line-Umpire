// Umpire on the Apple Watch: the umpire itself. It keeps the score of a tennis match (Score.swift) and calls it out
// loud in The Tennis Broker voice (Calls.swift, Voice.swift), with no iPhone needed. The score is kept here alone:
// iPhone is a scoreboard for it, and keeps the matches and makes their reels (Umpire.swift talks to it).

import SwiftUI

@main
struct UmpireWatchApp: App {
    @StateObject private var umpire = Umpire.shared

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(umpire)
                .tint(Color.lime)
        }
        .backgroundTask(.watchConnectivity) {
            await Umpire.shared.finishPendingTransfers()
        }
    }
}
