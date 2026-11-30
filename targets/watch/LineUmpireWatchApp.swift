// Line Umpire on the Apple Watch: calling on the iPhone started and stopped from the wrist, the latest call large,
// the session's calls seen from above, the match's score, and a tap for each "Out". Everything happens on the
// iPhone; this shows it and sends what's tapped (WatchLink). When the iPhone sends something while the app isn't
// open, the system wakes it in the background to take it in.

import SwiftUI

@main
struct LineUmpireWatchApp: App {
    @StateObject private var link = WatchLink.shared

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(link)
        }
        .backgroundTask(.watchConnectivity) {
            await WatchLink.shared.finishPendingTransfers()
        }
    }
}
