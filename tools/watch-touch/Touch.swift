// The Watch app touched as a finger touches it, on a Mac's simulator (tools/watch-touch/add.rb puts this in the Xcode project;
// .github/workflows/ios-simulator.yml, only: touch): a tap, a half held, a half held with the finger drifting as a real one does, and
// a swipe to the page below. The app begins a match by itself (-umpireTouch), you to serve, and says in its log what it made of
// each touch; what is read back from the screen is printed here, each line beginning TOUCH.
import XCTest

final class Touch: XCTestCase {
    override func setUp() { continueAfterFailure = true }

    func testTouches() {
        let ways = (ProcessInfo.processInfo.environment["UMPIRE_WAYS"] ?? "a b c e").split(separator: " ").map(String.init)
        for way in ways { play(way) }
    }

    private func play(_ way: String) {
        let app = XCUIApplication()
        app.launchArguments = ["-umpireTouch", "YES", "-umpireHold", way]
        app.launch()
        let mine = app.descendants(matching: .any).matching(identifier: "half0").firstMatch
        let theirs = app.descendants(matching: .any).matching(identifier: "half1").firstMatch
        guard mine.waitForExistence(timeout: 30) else {
            print("TOUCH \(way) no court")
            XCTFail("no court, \(way)")
            return app.terminate()
        }
        wait(2)
        func said(_ what: String) { print("TOUCH \(way) \(what): \(mine.label) | \(theirs.label)") }
        said("begun")
        // deuce is kept to, so that you serve throughout: each of yours is followed by one of theirs
        mine.tap(); wait(); said("a tap")
        theirs.tap(); wait(); said("a tap on theirs")
        mine.press(forDuration: 0.9); wait(); said("held still, for an ace")
        theirs.tap(); wait()
        drift(mine, 0, -6); wait(); said("held, drifting 6 up")
        theirs.tap(); wait()
        drift(mine, 0, -16); wait(); said("held, drifting 16 up")
        theirs.tap(); wait()
        drift(mine, 16, 0); wait(); said("held, drifting 16 across")
        theirs.tap(); wait()
        mine.press(forDuration: 1.9); wait(); said("held longer, for a winner")
        theirs.press(forDuration: 0.9); wait(); said("theirs held, for a winner")
        mine.swipeUp(); wait(2)
        let more = app.buttons["End Match"]
        print("TOUCH \(way) swiped up from a half: End Match there \(more.exists), in reach \(more.exists && more.isHittable) | \(mine.exists ? mine.label : "no half")")
        app.terminate()
        wait()
    }

    /// A finger down in the middle of a half, drifting a few points, and staying down: long enough in all for an ace.
    private func drift(_ half: XCUIElement, _ across: CGFloat, _ down: CGFloat) {
        let from = half.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        from.press(forDuration: 0.25, thenDragTo: from.withOffset(CGVector(dx: across, dy: down)), withVelocity: XCUIGestureVelocity(rawValue: 40), thenHoldForDuration: 0.9)
    }

    private func wait(_ seconds: TimeInterval = 1.3) { Thread.sleep(forTimeInterval: seconds) }
}
