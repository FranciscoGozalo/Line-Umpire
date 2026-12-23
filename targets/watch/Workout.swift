// A match is a tennis workout, if you say so: while it runs, Umpire stays in front on the Watch and may speak with the
// wrist down, which watchOS allows an app during a workout, and the match is added to Fitness when it ends. Nothing is
// read from Health.

import Foundation
import HealthKit

final class Workout: NSObject, HKWorkoutSessionDelegate {
    static let shared = Workout()

    private let store = HKHealthStore()
    private var session: HKWorkoutSession? = nil
    private var builder: HKLiveWorkoutBuilder? = nil

    var running: Bool { session != nil }

    func start() {
        guard HKHealthStore.isHealthDataAvailable(), session == nil else { return }
        store.requestAuthorization(toShare: [HKObjectType.workoutType()], read: []) { [weak self] _, _ in
            DispatchQueue.main.async { self?.begin() }
        }
    }

    private func begin() {
        guard session == nil, Umpire.shared.wantsWorkout, store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized else { return }
        let what = HKWorkoutConfiguration()
        what.activityType = .tennis
        what.locationType = .unknown
        guard let made = try? HKWorkoutSession(healthStore: store, configuration: what) else { return }
        let live = made.associatedWorkoutBuilder()
        made.delegate = self
        session = made
        builder = live
        let now = Date()
        made.startActivity(with: now)
        live.beginCollection(withStart: now) { _, _ in }
    }

    /// The match is over, or left: the workout ends, and is kept in Fitness (unless keep is false).
    func stop(keep: Bool = true) {
        guard let session, let builder else { return }
        self.session = nil
        self.builder = nil
        session.end()
        let now = Date()
        builder.endCollection(withEnd: now) { _, _ in
            if keep { builder.finishWorkout { _, _ in } } else { builder.discardWorkout() }
        }
    }

    func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {}
    func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        DispatchQueue.main.async {
            self.session = nil
            self.builder = nil
        }
    }
}
