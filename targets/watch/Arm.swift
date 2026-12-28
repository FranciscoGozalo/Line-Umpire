// The Watch's own sight of the arm it is on, for Raise.swift: thirty times a second, and only while a match is in play with Raised Arm
// on. With the wrist down it goes on for as long as the match is a workout. Nothing of it is kept, or leaves the Watch.

import CoreMotion
import Foundation
import WatchKit

final class Arm {
    static let shared = Arm()
    private let motion = CMMotionManager()
    private var raise = Raise()
    private var worn = Worn()
    /// How it has to move: the Watch's own, or as iPhone says (Umpire.feels).
    var feel = Raise.Feel() { didSet { raise.feel = feel } }
    private var left = true

    /// Watches for a raised arm, or no longer.
    func watch(_ on: Bool, then: @escaping () -> Void) {
        guard on != motion.isDeviceMotionActive, motion.isDeviceMotionAvailable else { return }
        guard on else { return motion.stopDeviceMotionUpdates() }
        raise = Raise(feel)
        left = WKInterfaceDevice.current().wristLocation == .left
        motion.deviceMotionUpdateInterval = 1 / 30
        motion.startDeviceMotionUpdates(to: .main) { [weak self] seen, _ in
            guard let self, let seen else { return }
            let turn = (seen.rotationRate.y * seen.rotationRate.y + seen.rotationRate.z * seen.rotationRate.z).squareRoot()
            if self.raise.sees(seen.timestamp, hand: self.worn.hand(seen.gravity.x, left: self.left), turn: turn) { then() }
        }
    }

    /// A half was tapped, so the Watch is being read: which way up it is then is the way it is worn.
    func tapped() {
        if let seen = motion.deviceMotion { worn.tapped(side: seen.gravity.y) }
    }
}
