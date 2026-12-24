// A match is a tennis workout, if you say so: while it runs, Umpire stays in front on the Watch and may speak with the
// wrist down, which watchOS allows an app during a workout, and the match is added to Fitness when it ends. What the
// Watch measured of its wearer meanwhile (calories, heart rate, distance) is kept with the match, for its page on iPhone
// and, only if they choose it there, its reel. Nothing else is read from Health.

import Foundation
import HealthKit

final class Workout: NSObject, HKWorkoutSessionDelegate {
    static let shared = Workout()

    private let store = HKHealthStore()
    private var session: HKWorkoutSession? = nil
    private var builder: HKLiveWorkoutBuilder? = nil

    private static let energy = HKQuantityType(.activeEnergyBurned)
    private static let heart = HKQuantityType(.heartRate)
    private static let distance = HKQuantityType(.distanceWalkingRunning)

    var running: Bool { session != nil }

    func start() {
        guard HKHealthStore.isHealthDataAvailable(), session == nil else { return }
        store.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [Workout.energy, Workout.heart, Workout.distance]) { [weak self] _, _ in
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
        live.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: what)
        live.dataSource?.enableCollection(for: Workout.distance, predicate: nil)
        made.delegate = self
        session = made
        builder = live
        let now = Date()
        made.startActivity(with: now)
        live.beginCollection(withStart: now) { _, _ in }
    }

    /// The match is over, or left: the workout ends and is kept in Fitness. then: what was measured, nil when there was no
    /// workout or nothing may be read.
    func stop(then: ((Measured?) -> Void)? = nil) {
        guard let session, let builder else { then?(nil); return }
        self.session = nil
        self.builder = nil
        session.end()
        builder.endCollection(withEnd: Date()) { _, _ in
            func sum(_ type: HKQuantityType, _ unit: HKUnit) -> Int { Int((builder.statistics(for: type)?.sumQuantity()?.doubleValue(for: unit) ?? 0).rounded()) }
            let beats = HKUnit.count().unitDivided(by: .minute())
            let heart = builder.statistics(for: Workout.heart)
            let body = Measured(kcal: sum(Workout.energy, .kilocalorie()),
                            heart: Int((heart?.averageQuantity()?.doubleValue(for: beats) ?? 0).rounded()),
                            peak: Int((heart?.maximumQuantity()?.doubleValue(for: beats) ?? 0).rounded()),
                            metres: sum(Workout.distance, .meter()))
            builder.finishWorkout { _, _ in }
            DispatchQueue.main.async { then?(body.isEmpty ? nil : body) }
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
