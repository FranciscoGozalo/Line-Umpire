// Umpire on the Apple Watch: the umpire itself. It keeps the score of a tennis match (Score.swift) and calls it out
// loud in The Tennis Broker voice (Calls.swift, Voice.swift), with or without the iPhone near. The iPhone, when it is
// near, is the loudspeaker, the scoreboard and the place matches are kept (Umpire.swift talks to it).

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
