// The Watch's own sight of the arm it is on, for Raise.swift and Twist.swift: thirty times a second, and only while a match is in play with
// Raised Arm or Double Twist on, or while one of them is being practised. With the wrist down it goes on for as long as there is a workout,
// a match's or the one an arm is practised in.
// Nothing of it is kept, or leaves the Watch: a calibration keeps the numbers it comes to, here (Calibration.swift).

import CoreMotion
import Foundation
import WatchKit

final class Arm {
    static let shared = Arm()
    /// What an arm can say.
    enum Said { case raised, twisted }

    private let motion = CMMotionManager()
    private var raise = Raise()
    private var twist = Twist()
    private var worn = Worn()
    /// How it has to move: the Watch's own, or as iPhone says (Umpire.feels).
    var feel = Raise.Feel() { didSet { raise.feel = asked } }
    /// Or as their own arm does, once it has been calibrated (Umpire.taught), on the wrist it was calibrated on: on the other it is the other arm.
    var own: Taught? = nil { didSet { raise.feel = asked } }
    private var asked: Raise.Feel { own.flatMap { $0.left == Arm.onLeft ? $0.feel : nil } ?? feel }
    static var onLeft: Bool { WKInterfaceDevice.current().wristLocation == .left }
    var turn = Twist.Feel() { didSet { twist.feel = turn } }
    private var left = true
    // which of the two are watched for, and who hears of it
    private var raises = false, twists = false
    private var then: ((Said) -> Void)? = nil
    /// Where a twist or a raised arm is practised (Practise.swift): what was made of each, whether it would do or not. A match in play comes
    /// first: begun from iPhone, it can take the page they are practised on away.
    var practised: ((Twist.Seen) -> Void)? = nil { didSet { look() } }
    var lifted: ((Raise.Seen) -> Void)? = nil { didSet { look() } }
    /// Where a raised arm is calibrated: every moment of it (seconds, how far up the hand points, how fast the forearm swings).
    var followed: ((TimeInterval, Double, Double) -> Void)? = nil { didSet { look() } }

    /// Watches for a raised arm and for a wrist twisted twice, for either, or no longer.
    func watch(raise raises: Bool, twist twists: Bool, then: @escaping (Said) -> Void) {
        self.then = then
        if raises != self.raises { raise = Raise(asked) }
        if twists != self.twists { twist = Twist(turn) }
        self.raises = raises
        self.twists = twists
        look()
    }

    private func look() {
        let on = raises || twists || practised != nil || lifted != nil || followed != nil
        guard on != motion.isDeviceMotionActive, motion.isDeviceMotionAvailable else { return }
        guard on else { return motion.stopDeviceMotionUpdates() }
        raise = Raise(asked)
        twist = Twist(turn)
        left = Arm.onLeft
        motion.deviceMotionUpdateInterval = 1 / 30
        motion.startDeviceMotionUpdates(to: .main) { [weak self] seen, _ in
            guard let self, let seen else { return }
            let swing = (seen.rotationRate.y * seen.rotationRate.y + seen.rotationRate.z * seen.rotationRate.z).squareRoot()
            if !self.raises, let followed = self.followed { return followed(seen.timestamp, self.worn.hand(seen.gravity.x, left: self.left), swing) }
            if self.raises || self.lifted != nil, let made = self.raise.sees(seen.timestamp, hand: self.worn.hand(seen.gravity.x, left: self.left), turn: swing) {
                if self.raises { if made.made == .fault { self.then?(.raised) } } else { self.lifted?(made) }
            }
            // along the forearm is across the screen
            guard self.twists || self.practised != nil, let made = self.twist.sees(seen.timestamp, roll: seen.rotationRate.x, swing: swing) else { return }
            if self.twists { if made.made == .ace { self.then?(.twisted) } } else { self.practised?(made) }
        }
    }

    /// A half was tapped, so the Watch is being read: which way up it is then is the way it is worn.
    func tapped() {
        if let seen = motion.deviceMotion { worn.tapped(side: seen.gravity.y) }
    }
}
