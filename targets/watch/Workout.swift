// A match is a tennis workout, if you say so: while it runs, Umpire stays in front on the Watch and goes on with the wrist
// down, and the match is added to Fitness when it ends. What the Watch measured of its wearer meanwhile (calories, heart rate,
// distance) is shown on the page under the court while it is played, and kept with the match, for its result here, its page on
// iPhone and, only if they choose it there, its reel. Nothing else is read from Health.
//
// A match nobody ended isn't hours of tennis: with no tap for a quarter of an hour the workout pauses, and after an hour
// it ends. The next tap takes it up again. A warm-up has nothing to tap, and can be longer than that: both are counted from its end.
//
// Practising Raised Arm, or calibrating it (Practise.swift), needs one too, as an arm that hangs has the wrist down: nothing is read of it, or saved.

import Combine
import Foundation
import HealthKit

/// The heart rate now and the calories so far, for what shows them alone: they change every few seconds, and the court
/// isn't drawn again for it. Zeros while nothing is measured.
final class Pulse: ObservableObject {
    static let shared = Pulse()
    @Published private(set) var heart = 0
    @Published private(set) var kcal = 0
    // every reading since the last point, with when it was made: a point takes them with it (Match.heard)
    private var line: [Match.Reading] = []

    func read(_ heart: Int, at date: Date) {
        let one = Match.Reading(at: (date.timeIntervalSince1970 * 1000).rounded(), beat: heart)
        if heart > 0, one != line.last { line.append(one) }
    }
    func drain() -> [Match.Reading] {
        defer { line = [] }
        return line
    }

    func set(heart: Int, kcal: Int) {
        if heart != self.heart { self.heart = heart }
        if kcal != self.kcal { self.kcal = kcal }
    }
}

final class Workout: NSObject, HKWorkoutSessionDelegate, HKLiveWorkoutBuilderDelegate {
    static let shared = Workout()
    static let pauses: TimeInterval = 15 * 60
    static let ends: TimeInterval = 60 * 60
    static let practises: TimeInterval = 3 * 60
    /// Ten serves have balls to be picked up between them.
    static let calibrates: TimeInterval = 10 * 60

    private let store = HKHealthStore()
    private var session: HKWorkoutSession? = nil
    private var builder: HKLiveWorkoutBuilder? = nil
    // those told to stop, until Health has them: what was measured goes to whoever asked
    private var closing: [ObjectIdentifier: (HKWorkoutSession, HKLiveWorkoutBuilder, ((Measured?) -> Void)?)] = [:]
    private var idle: [DispatchWorkItem] = []
    // another app's workout took this one's place: it isn't taken back until the next match
    private var gaveWay = false
    // the one an arm is practised in, and when it is given up if none goes up
    private var practice: HKWorkoutSession? = nil
    private var practising = false
    private var given: DispatchWorkItem? = nil
    /// That one has ended, and not because its page was left: no arm went up for a while, or another app's workout took its place. The page
    /// closes with it (PractiseArmView), rather than begin another the next time it is looked at, which would end the other app's.
    var lost: (() -> Void)? = nil

    private static let energy = HKQuantityType(.activeEnergyBurned)
    private static let heart = HKQuantityType(.heartRate)
    private static let distance = HKQuantityType(.distanceWalkingRunning)
    private static let beats = HKUnit.count().unitDivided(by: .minute())

    var running: Bool { session != nil }
    /// Whether adding workouts has been refused, in the question asked before the first.
    var refused: Bool { HKHealthStore.isHealthDataAvailable() && store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingDenied }

    func start() {
        guard HKHealthStore.isHealthDataAvailable(), session == nil else { return }
        gaveWay = false
        practised()
        store.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [Workout.energy, Workout.heart, Workout.distance]) { [weak self] _, error in
            if let error { NSLog("[Umpire] Health: %@", String(describing: error)) }
            DispatchQueue.main.async { self?.begin() }
        }
    }

    private func begin() {
        guard session == nil, Umpire.shared.wantsWorkout, store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized else { return }
        let what = HKWorkoutConfiguration()
        what.activityType = .tennis
        what.locationType = .unknown
        guard let made = try? HKWorkoutSession(healthStore: store, configuration: what) else { return }
        let live = take(made)
        let now = Date()
        made.startActivity(with: now)
        live.beginCollection(withStart: now) { _, error in
            if let error { NSLog("[Umpire] the workout isn't collecting: %@", String(describing: error)) }
        }
        tapped()
    }

    /// Raised Arm is being practised, or an arm has just gone up there: with the wrist down the Watch goes on seeing it only while a workout runs.
    /// This one collects nothing, so there is nothing to save, and it ends once no arm has gone up for a while. then: whether one may be had.
    func practise(for time: TimeInterval = Workout.practises, then: @escaping (Bool) -> Void) {
        practising = true
        given?.cancel()
        let over = DispatchWorkItem { [weak self] in self?.practised(); self?.lost?() }
        given = over
        DispatchQueue.main.asyncAfter(deadline: .now() + time, execute: over)
        guard practice == nil, session == nil else { return }
        guard HKHealthStore.isHealthDataAvailable() else { return then(false) }
        store.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [Workout.energy, Workout.heart, Workout.distance]) { [weak self] _, error in
            if let error { NSLog("[Umpire] Health: %@", String(describing: error)) }
            DispatchQueue.main.async {
                guard let self, self.practising, self.practice == nil, self.session == nil else { return }
                guard self.store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized else { return then(false) }
                let what = HKWorkoutConfiguration()
                what.activityType = .tennis
                what.locationType = .unknown
                guard let made = try? HKWorkoutSession(healthStore: self.store, configuration: what) else { return then(false) }
                made.delegate = self
                self.practice = made
                made.startActivity(with: Date())
                then(true)
            }
        }
    }

    /// The page is left, or left alone. Ended with nothing collected, it isn't added to Fitness.
    func practised() {
        practising = false
        given?.cancel()
        given = nil
        let was = practice
        practice = nil
        was?.end()
    }

    /// The session, and what it collects: set again on one watchOS gives back, too.
    @discardableResult private func take(_ made: HKWorkoutSession) -> HKLiveWorkoutBuilder {
        let live = made.associatedWorkoutBuilder()
        live.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: made.workoutConfiguration)
        live.dataSource?.enableCollection(for: Workout.distance, predicate: nil)
        made.delegate = self
        live.delegate = self
        session = made
        builder = live
        return live
    }

    /// The app opens with a match in play: the workout that was running is given back by watchOS if the app stopped by
    /// itself, and started afresh if there is none.
    func recover() {
        guard HKHealthStore.isHealthDataAvailable(), session == nil else { return }
        store.recoverActiveWorkoutSession { [weak self] found, _ in
            DispatchQueue.main.async {
                guard let self, self.session == nil else { return }
                guard let found else { self.start(); return }
                self.take(found)
                if Umpire.shared.wantsWorkout { self.tapped() } else { Umpire.shared.left() }
            }
        }
    }

    /// The app stopped by itself with no match in play: what watchOS gives back is the one an arm was practised in, and nobody is there. With
    /// nothing collected, it isn't added to Fitness.
    func forget() {
        store.recoverActiveWorkoutSession { [weak self] found, _ in
            // unless a match, or an arm being practised again, has one of its own by then: what is given back is that one
            DispatchQueue.main.async { if let self, self.session == nil, self.practice == nil { found?.end() } }
        }
    }

    /// Something was tapped in the match: it is being played, so its workout goes on, or is taken up again.
    func tapped() {
        idle.forEach { $0.cancel() }
        idle = []
        guard let session else {
            if !gaveWay && !refused { start() }
            return
        }
        if session.state == .paused { session.resume() }
        let rest = DispatchWorkItem { [weak self] in self?.session?.pause() }
        let over = DispatchWorkItem { Umpire.shared.left() }
        idle = [rest, over]
        let from = DispatchTime.now() + Umpire.shared.warming
        DispatchQueue.main.asyncAfter(deadline: from + Workout.pauses, execute: rest)
        DispatchQueue.main.asyncAfter(deadline: from + Workout.ends, execute: over)
    }

    /// The match is over, or left: the workout ends and is kept in Fitness. then: what was measured, nil when there was no
    /// workout or nothing may be read. The order is Apple's: stopped, its collection ended, saved, and only then let go.
    func stop(then: ((Measured?) -> Void)? = nil) {
        idle.forEach { $0.cancel() }
        idle = []
        guard let session, let builder else { then?(nil); return }
        self.session = nil
        self.builder = nil
        Pulse.shared.set(heart: 0, kcal: 0)
        closing[ObjectIdentifier(session)] = (session, builder, then)
        session.stopActivity(with: Date())
        // should the news that it has stopped never come
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in self?.close(session) }
    }

    private func close(_ stopped: HKWorkoutSession) {
        guard let (session, builder, then) = closing.removeValue(forKey: ObjectIdentifier(stopped)) else { return }
        builder.endCollection(withEnd: Date()) { _, error in
            if let error { NSLog("[Umpire] the workout's end: %@", String(describing: error)) }
            func sum(_ type: HKQuantityType, _ unit: HKUnit) -> Int { Int((builder.statistics(for: type)?.sumQuantity()?.doubleValue(for: unit) ?? 0).rounded()) }
            let beats = Workout.beats
            let heart = builder.statistics(for: Workout.heart)
            let body = Measured(kcal: sum(Workout.energy, .kilocalorie()),
                                heart: Int((heart?.averageQuantity()?.doubleValue(for: beats) ?? 0).rounded()),
                                peak: Int((heart?.maximumQuantity()?.doubleValue(for: beats) ?? 0).rounded()),
                                metres: sum(Workout.distance, .meter()))
            NSLog("[Umpire] measured %d kcal, %d bpm, %d m", body.kcal, body.heart, body.metres)
            DispatchQueue.main.async { then?(body.isEmpty ? nil : body) }
            builder.finishWorkout { made, error in
                if made == nil { NSLog("[Umpire] the workout wasn't saved: %@", String(describing: error)) }
                session.end()
            }
        }
    }

    func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

    func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
        guard collectedTypes.contains(Workout.heart) || collectedTypes.contains(Workout.energy) else { return }
        let heart = Int((workoutBuilder.statistics(for: Workout.heart)?.mostRecentQuantity()?.doubleValue(for: Workout.beats) ?? 0).rounded())
        let read = collectedTypes.contains(Workout.heart) ? workoutBuilder.statistics(for: Workout.heart)?.mostRecentQuantityDateInterval()?.end : nil
        let kcal = Int((workoutBuilder.statistics(for: Workout.energy)?.sumQuantity()?.doubleValue(for: .kilocalorie()) ?? 0).rounded())
        DispatchQueue.main.async {
            // one that has just ended says nothing more
            guard self.builder === workoutBuilder else { return }
            Pulse.shared.set(heart: heart, kcal: kcal)
            if let read { Pulse.shared.read(heart, at: read) }
        }
    }

    func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
        guard toState == .stopped || toState == .ended else { return }
        DispatchQueue.main.async { self.gone(workoutSession) }
    }

    /// Another app's workout began, as there is only ever one, or this one couldn't go on: what there is of it is saved.
    func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        NSLog("[Umpire] the workout stopped: %@", String(describing: error))
        DispatchQueue.main.async {
            if self.session === workoutSession, (error as? HKError)?.code == .errorAnotherWorkoutSessionStarted { self.gaveWay = true }
            self.gone(workoutSession)
        }
    }

    private func gone(_ stopped: HKWorkoutSession) {
        if practice === stopped {
            practice = nil
            practised()
            lost?()
        }
        // not told to from here
        if session === stopped { Umpire.shared.left() }
        close(stopped)
    }
}
