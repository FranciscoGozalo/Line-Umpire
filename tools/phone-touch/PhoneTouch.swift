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

    /// The app opened for the first time: its first screen, the steps of making an account up to the passkey (which is never made here, so
    /// nothing is sent), and on without one, which is remembered. Run first, by its name: nothing has been kept yet.
    func testAFirstOpening() {
        app.terminate()
        app.launchArguments = []
        app.launch()
        let create = app.buttons["Create Account"].firstMatch, later = app.buttons["Not Now"].firstMatch, start = app.buttons["New Match"].firstMatch
        guard create.waitForExistence(timeout: 90) else {
            photograph("first-nothing")
            return XCTFail("the first screen isn’t there")
        }
        wait(3)
        photograph("first")
        holds(app.buttons["Sign In"].firstMatch.isHittable && later.isHittable, "Sign In and Not Now can be touched")
        holds(!start.isHittable, "and nothing of the app behind them")
        create.tap()
        let field = app.textFields["Your first name"].firstMatch
        guard field.waitForExistence(timeout: 10) else { photograph("first-no-name"); return XCTFail("no field for a name") }
        wait(1.5)
        photograph("first-name")
        // a new iPhone has a word about its keyboard over it, with a Continue of its own, as narrow as its word: read, and gone
        let every = app.buttons.matching(NSPredicate(format: "label == 'Continue'"))
        func wide(_ ours: Bool) -> XCUIElement? { every.allElementsBoundByIndex.first { ($0.frame.width > 280) == ours } }
        if let tip = wide(false) { tip.tap(); wait(1) }
        guard let on = wide(true) else { photograph("first-no-way-on"); return XCTFail("no Continue") }
        holds(!on.isEnabled, "it doesn’t go on without a name")
        field.tap()
        field.typeText("Ailsa")
        wait(1)
        photograph("first-typed")
        let keys = app.keyboards.firstMatch
        holds(on.isEnabled && (!keys.exists || on.frame.maxY <= keys.frame.minY), "Continue is clear of the keyboard: \(on.frame), \(keys.exists ? "\(keys.frame)" : "no keyboard")")
        on.tap()
        wait(1.5)
        photograph("first-terms")
        holds(named("Terms of Service").exists, "the Terms are there to read")
        app.buttons["Agree"].firstMatch.tap()
        wait(1.5)
        photograph("first-passkey")
        holds(named("Made for Ailsa. Your first name is all we ask for.").exists, "the passkey is for the name typed")
        for _ in 0..<2 { app.buttons["Back"].firstMatch.tap(); wait(1) }
        holds((field.value as? String) == "Ailsa", "back at the name, it is as it was left: \(field.value ?? "nothing")")
        app.buttons["Close"].firstMatch.tap()
        wait(1.5)
        photograph("first-again")
        later.tap()
        wait(0.25)
        photograph("first-parting")
        holds(start.waitForExistence(timeout: 5), "Not Now, and it is the app’s own first page")
        wait(1.5)
        photograph("first-home")
        app.terminate()
        app.launch()
        holds(start.waitForExistence(timeout: 60) && !later.exists, "opened again, it isn’t asked again")
        photograph("first-reopened")
        XCTAssertTrue(misses.isEmpty, "\(misses)")
    }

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

    /// The patch that is given: its page says how, three taps sew it on, and it can then be shared. Filmed with the rest (phone-touch.mov).
    func testPride() {
        open("screen=patch&past=patches&about=pride&sew=1")
        let patch = app.buttons["The Pride patch"].firstMatch, share = app.buttons["Share Patch"].firstMatch
        guard patch.waitForExistence(timeout: 60) else { photograph("pride-nothing"); return XCTFail("no patch") }
        let hint = named("Tap the patch three times to sew it on")
        holds(hint.exists, "its page says how to have it")
        photograph("pride-open")
        wait(6)
        photograph("pride-waits")
        patch.tap()
        photograph("pride-tapped")
        patch.tap()
        wait(4)
        holds(patch.exists && !share.exists, "two taps are not three")
        patch.tap()
        let began = Date()
        for n in 1...8 { wait(0.35); photograph("pride-sewing-\(n)") }
        holds(share.waitForExistence(timeout: 15), "sewn on, there is Share Patch, \(String(format: "%.1f", Date().timeIntervalSince(began))) seconds after the last tap")
        photograph("pride-sewn")
        wait(2)
        photograph("pride-after")
        holds(named("Sewn on your bag").exists && !hint.exists, "and it says so, in the hint’s place")
        guard share.exists else { return XCTFail("\(misses)") }
        share.tap()
        for n in 1...4 { wait(8); photograph("pride-share-\(n)") } // soft until its photograph is ready, which takes a simulator longer
        holds(named("Shape").exists && !named("Names").exists, "its picture to share, with nobody’s name to choose")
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
