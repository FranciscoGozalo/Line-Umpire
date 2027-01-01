// The iPhone app touched as a finger touches it, on a Mac's simulator (tools/phone-touch/add.rb makes the Xcode project it runs from;
// .github/workflows/ios-simulator.yml, pages: touch). What a browser can't tell of (tools/walk.mjs): iOS's own switch, a key held down, and
// a page that scrolls by itself, with real frames on a real screen. Each thing looked at is a line beginning TOUCH, and a photograph.
import XCTest

final class PhoneTouch: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "com.franciscogozalo.lineumpire")
    private var misses: [String] = []

    override func setUp() { continueAfterFailure = true }

    private func wait(_ seconds: TimeInterval) { RunLoop.current.run(until: Date().addingTimeInterval(seconds)) }
    private func holds(_ ok: Bool, _ what: String) {
        print("TOUCH \(ok ? "yes" : "NO "): \(what)")
        if !ok { misses.append(what) }
    }
    // a simulator's app writes to the Mac it runs on
    private func photograph(_ name: String) {
        do { try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/phone-touch/\(name).png")) } catch { print("TOUCH no photograph \(name): \(error)") }
    }
    private func open(_ page: String) {
        app.terminate()
        app.launchArguments = ["-umpireShow", page]
        app.launch()
    }
    private func named(_ label: String) -> XCUIElement { app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch }

    /// New Match's Rules: a warm-up turned on, and how long it is.
    func testWarmUp() {
        for (page, name) in [("screen=new&step=1", "three"), ("screen=new&step=1&length=tiebreak", "tiebreak")] {
            open(page)
            let on = app.switches["Warm-Up"].firstMatch, go = app.buttons["Start on Apple Watch"].firstMatch, length = named("Warm-Up Length")
            guard on.waitForExistence(timeout: 60) else {
                photograph("warm-\(name)-nothing")
                holds(false, "\(name): Warm-Up is on the page")
                continue
            }
            wait(2)
            holds(!length.exists, "\(name): how long isn’t there while it is off")
            on.tap()
            wait(1.5)
            photograph("warm-\(name)-on")
            holds(length.exists, "\(name): it is there once it is on")
            guard length.exists else { continue }
            let clear = go.frame.minY - length.frame.maxY
            holds(clear >= 8, "\(name): clear of Start by \(Int(clear)) points (\(length.frame), Start \(go.frame))")
            holds(on.frame.minY > 60, "\(name): and what it opened from is in view, at \(Int(on.frame.minY))")
            func minutes() -> Int { Int((length.value as? String ?? "").split(separator: " ").first ?? "") ?? 0 }
            func key(_ more: Bool) -> XCUICoordinate { length.coordinate(withNormalizedOffset: CGVector(dx: more ? 1 - 22 / length.frame.width : 22 / length.frame.width, dy: 0.5)) }
            holds(minutes() == 5, "\(name): five to begin with: \(length.value ?? "nothing")")
            key(true).tap()
            wait(0.4)
            holds(minutes() == 6, "\(name): a touch of + is one more: \(length.value ?? "nothing")")
            key(true).press(forDuration: 1.2)
            let was = minutes()
            wait(0.8)
            holds(was >= 9 && was < 20 && minutes() == was, "\(name): held, it goes on, and stops as the finger lifts: \(was), then \(minutes())")
            key(true).press(forDuration: 3)
            wait(0.4)
            holds(minutes() == 20, "\(name): and no further than twenty: \(length.value ?? "nothing")")
            photograph("warm-\(name)-twenty")
            key(false).press(forDuration: 4)
            wait(0.4)
            holds(minutes() == 1, "\(name): nor under one: \(length.value ?? "nothing")")
            on.tap()
            wait(1.2)
            holds(!length.exists, "\(name): and gone again as it is turned off")
        }
        XCTAssertTrue(misses.isEmpty, "\(misses)")
    }

    /// Its Court Time: the times open under the row, clear of the button or as far as the row stays in view.
    func testCourtTime() {
        open("screen=new&step=1")
        let row = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Court Time'")).firstMatch
        guard row.waitForExistence(timeout: 60) else { return XCTFail("no Court Time") }
        wait(2)
        row.tap()
        wait(1.5)
        photograph("court-open")
        holds(row.frame.minY > 60, "Court Time: the row is in view, at \(Int(row.frame.minY)) (\(row.frame))")
        XCTAssertTrue(misses.isEmpty, "\(misses)")
    }

    /// History: a match swiped right is archived, and put back from Archived; short of half way it goes back, and a list still scrolls.
    func testArchive() {
        open("screen=matches&past=trend")
        let latest = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Morag beat Sam 2'")).firstMatch
        let archived = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Archived'")).firstMatch
        guard latest.waitForExistence(timeout: 60) else { photograph("archive-nothing"); return XCTFail("no matches") }
        wait(2)
        func drag(_ by: CGFloat, from: CGFloat = 0.3) {
            let at = latest.coordinate(withNormalizedOffset: CGVector(dx: from, dy: 0.5))
            at.press(forDuration: 0.05, thenDragTo: at.withOffset(CGVector(dx: by, dy: 0)), withVelocity: XCUIGestureVelocity(rawValue: 500), thenHoldForDuration: 0.15)
            wait(1)
        }
        let home = latest.frame.minX
        holds(!archived.exists, "nothing is archived to begin with")
        drag(30)
        holds(abs(latest.frame.minX - home) < 2, "a little to the right, and it is back: \(latest.frame.minX - home)")
        drag(100)
        photograph("archive-open")
        let open = latest.frame.minX - home
        holds(open > 70 && open < 110, "swiped right, it rests open: \(open)")
        latest.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0.5)).withOffset(CGVector(dx: -40, dy: 0)).tap()
        wait(1.5)
        photograph("archive-done")
        holds(!latest.exists, "Archive touched, it is gone from the list")
        holds(archived.exists, "and Archived is there: \(archived.exists ? archived.label : "nothing")")
        guard archived.exists else { return XCTFail("\(misses)") }
        archived.tap()
        wait(1.5)
        photograph("archive-page")
        holds(latest.exists, "it is on the page of them")
        if latest.exists { drag(300, from: 0.15) }
        wait(1)
        photograph("archive-back")
        // with none left there it goes back to History, where the match is again
        holds(latest.exists && !archived.exists, "swiped all the way, it is put back: in History, and nothing archived")
        XCTAssertTrue(misses.isEmpty, "\(misses)")
    }
}
