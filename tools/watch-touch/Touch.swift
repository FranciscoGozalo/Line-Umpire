// The Watch app touched as a finger touches it, on a Mac's simulator (tools/watch-touch/add.rb puts this in the Xcode project;
// .github/workflows/ios-simulator.yml, only: touch): a tap, a half held, a half held with the finger drifting as a real one does, a
// finger that slides away, and a swipe to the page below and back. The app begins a match by itself (-umpireTouch), you to serve,
// and says in its log what it made of each touch; what is read back from the screen is printed here, each line beginning TOUCH.
//
// It was written to find why a hold only sometimes took (Francisco, 28 December 2026): with each half a button, a finger that
// drifted 16 points gave neither the shot nor the point, here as on a wrist. Each of yours is followed by one of theirs, so that
// the game stays at deuce and you serve throughout: held, your half says Ace, and held for longer, Winner.
import XCTest

final class Touch: XCTestCase {
    private var app: XCUIApplication!
    private var mine: XCUIElement { app.descendants(matching: .any).matching(identifier: "half0").firstMatch }
    private var theirs: XCUIElement { app.descendants(matching: .any).matching(identifier: "half1").firstMatch }

    /// What is printed begins with it, where the app was asked to hand a swipe to the page another way.
    private var tag = ""

    override func setUp() { continueAfterFailure = true }

    // The same swipes with the app handing them to the page in other ways: nothing asserted, only told.
    func testSwipesLate() { another("late") }
    func testSwipesNative() { another("native") }
    func testSwipesPlain() { another("plain") }

    private func another(_ how: String) {
        tag = "[\(how)] "
        app = XCUIApplication()
        app.launchArguments = ["-umpireTouch", "YES", "-umpireSwipe", how]
        app.launch()
        guard mine.waitForExistence(timeout: 40) else { return print("TOUCH \(tag)no court") }
        wait(2)
        mine.tap(); says("a tap, to 15")
        theirs.tap(); says("theirs, to 15")
        held(mine, 0, -16); says("held, drifting 16 up, to 30")
        theirs.tap(); says("theirs, to 30")
        held(mine, 0, -26); says("held, drifting 26 up, to 40")
        theirs.tap(); says("theirs, to 40")
        held(mine, 17, 17); says("held, drifting 24 down and across, to advantage")
        theirs.tap(); says("theirs, to 40")
        swipes(strict: false)
        mine.tap(); says("and a tap, to advantage")
        app.terminate()
    }

    func testTouches() {
        app = XCUIApplication()
        app.launchArguments = ["-umpireTouch", "YES"]
        app.launch()
        guard mine.waitForExistence(timeout: 40) else { return XCTFail("no court") }
        wait(2)
        stands("begun", "love", "love")
        mine.tap(); stands("a tap", "15", "love")
        theirs.tap(); stands("a tap on theirs", "15", "15")
        mine.press(forDuration: 0.8); stands("held still, for an ace", "30", "15")
        theirs.tap(); stands("theirs", "30", "30")
        held(mine, 0, -6); stands("held, drifting 6 up", "40", "30")
        theirs.tap(); stands("theirs", "40", "40")
        held(mine, 0, -16); stands("held, drifting 16 up", "advantage", "40")
        theirs.tap(); stands("theirs", "40", "40")
        held(mine, 16, 0); stands("held, drifting 16 across", "advantage", "40")
        theirs.tap(); stands("theirs", "40", "40")
        held(mine, 17, 17); stands("held, drifting 24 down and across", "advantage", "40")
        theirs.tap(); stands("theirs", "40", "40")
        held(mine, 45, 0); stands("slid 45 across: nothing", "40", "40")
        mine.press(forDuration: 1.9); stands("held longer, for a winner", "advantage", "40")
        theirs.press(forDuration: 0.8); stands("theirs held, for a winner", "40", "40")

        swipes(strict: true)
        mine.tap(); stands("and a tap still gives the point", "advantage", "40")
        app.terminate()
    }

    /// The page below, and back. A quick swipe upwards from either half turns to it. A slow drag that stops before it lifts may
    /// turn to it or not, as the page itself would have it: either way one swipe down, or none, is the court again.
    private func swipes(strict: Bool) {
        theirs.swipeUp(); back("swiped up from the upper half", below("swiped up from the upper half", must: strict), strict)
        drag(theirs, 60); back("dragged 60 up from the upper half", below("dragged 60 up from the upper half", must: false), strict)
        drag(mine, 60); back("dragged 60 up from the lower half", below("dragged 60 up from the lower half", must: false), strict)
        drag(mine, 120); back("dragged 120 up from the lower half", below("dragged 120 up from the lower half", must: false), strict)
        mine.swipeUp(); back("swiped up from the lower half", below("swiped up from the lower half", must: strict), strict)
        says("back on the court")
    }

    /// A finger down on a half, dragged slowly upwards, and stopped before it lifts.
    private func drag(_ half: XCUIElement, _ up: CGFloat) {
        let from = half.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: 0, dy: -up)), withVelocity: XCUIGestureVelocity(rawValue: 150), thenHoldForDuration: 0.1)
    }

    /// Whether the page below the court is on screen.
    private func below(_ what: String, must: Bool) -> Bool {
        wait(2)
        let more = app.buttons["Set Score"]
        let there = more.exists && more.isHittable
        print("TOUCH \(tag)\(what): the page below in reach \(there)")
        if must { XCTAssertTrue(there, "\(what): the page below") }
        return there
    }

    /// From the page below one swipe down is the court again, and from the court none is needed: how many it took is said, and
    /// what is on screen if it never came.
    private func back(_ what: String, _ wasBelow: Bool, _ strict: Bool) {
        var swipes = 0
        while swipes < 3 && !(mine.exists && mine.isHittable) {
            app.swipeDown(); wait(2)
            swipes += 1
        }
        let there = mine.exists && mine.isHittable
        print("TOUCH \(tag)\(what), then back: the court \(there ? "after \(swipes)" : "not after \(swipes)")\(there ? "" : "; on screen \(app.buttons.allElementsBoundByIndex.map { "\($0.label) \(Int($0.frame.minY))" })")")
        if strict { XCTAssertTrue(there && swipes == (wasBelow ? 1 : 0), "\(what): the court again in \(wasBelow ? 1 : 0), not \(swipes)") }
    }

    /// What each half now shows, told and not judged.
    private func says(_ what: String) {
        wait()
        print("TOUCH \(tag)\(what): \(mine.exists ? mine.label : "no half") | \(theirs.exists ? theirs.label : "no half")")
    }

    /// A finger down in the middle of a half, then drifting that far as it stays down: about a second in all, which is an ace's hold.
    private func held(_ half: XCUIElement, _ across: CGFloat, _ down: CGFloat) {
        let from = half.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        from.press(forDuration: 0.3, thenDragTo: from.withOffset(CGVector(dx: across, dy: down)), withVelocity: XCUIGestureVelocity(rawValue: 80), thenHoldForDuration: 0.4)
    }

    /// The points each half now shows, once the touch has been taken.
    private func stands(_ what: String, _ yours: String, _ theirs: String) {
        wait()
        let now = (mine.exists ? mine.label : "no half", self.theirs.exists ? self.theirs.label : "no half")
        print("TOUCH \(what): \(now.0) | \(now.1)")
        XCTAssertTrue(now.0.contains(", \(yours), "), "\(what): yours \(now.0), not \(yours)")
        XCTAssertTrue(now.1.contains(", \(theirs), "), "\(what): theirs \(now.1), not \(theirs)")
    }

    private func wait(_ seconds: TimeInterval = 1.3) { Thread.sleep(forTimeInterval: seconds) }
}
