import Foundation

/// A finger on a half of the court (CourtView's Row), from the moment it comes down. A half takes the finger itself, where it was a
/// button (Francisco, 28 December 2026: "the tap and hold for winner/ace seems to sometimes trigger"): the court is a page that
/// swipes, and a button on one loses a finger that drifts as it holds, by as little as 16 points on a Mac's simulator, giving neither
/// the shot nor the point (tools/watch-touch). So it is the half that says what a touch is: still on it, a tap or a hold; slid
/// off it, nothing; and swiped upwards, the page below, as the swipe it stands in for would have turned to.
struct Finger: Equatable {
    enum Touch: Equatable { case on, off, swiped }

    let began: Date
    private(set) var touch = Touch.on

    /// Held down, it drifts, and may by this much.
    static let drift: CGFloat = 28
    /// In its first moments it may move less: a swipe is already moving then, and a hold is not.
    static let soon: TimeInterval = 0.3, nudge: CGFloat = 14
    /// A swipe has gone this far upwards, whenever it began: a finger dragged upwards from a half always turned the page.
    static let swipe: CGFloat = 32

    init(at began: Date) { self.began = began }

    /// It is now this far from where it came down.
    mutating func moved(_ by: CGSize, at: Date) {
        let after = at.timeIntervalSince(began)
        if touch == .on, (by.width * by.width + by.height * by.height).squareRoot() > (after < Finger.soon ? Finger.nudge : Finger.drift) { touch = .off }
        if touch == .off, by.height <= -Finger.swipe, abs(by.height) > abs(by.width) * 1.5 { touch = .swiped }
    }
}
