// Umpire on the Apple Watch: the umpire itself. It keeps the score of a tennis match (Score.swift), in silence, with no
// iPhone needed. The score is kept here alone: iPhone can set a match up and begin it here, is a scoreboard for it, calls
// it out loud (Calls.swift has the words), keeps the matches and makes their reels (Umpire.swift talks to it).

import HealthKit
import SwiftUI
import WatchKit

/// watchOS opens the app again by itself if it stopped during a workout: Umpire.shared then takes a match and its workout up where they
/// were, and one with no match, an arm's being practised, is ended.
final class Delegate: NSObject, WKApplicationDelegate {
    func handleActiveWorkoutRecovery() { if Umpire.shared.match == nil { Workout.shared.forget() } }
    /// Start was tapped on iPhone, which has watchOS open the app here. The match itself comes over the link (Start.swift),
    /// and its workout, begun with it, is what brings the app to the front.
    func handle(_ workoutConfiguration: HKWorkoutConfiguration) { _ = Umpire.shared }
}

@main
struct UmpireWatchApp: App {
    @WKApplicationDelegateAdaptor private var delegate: Delegate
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
