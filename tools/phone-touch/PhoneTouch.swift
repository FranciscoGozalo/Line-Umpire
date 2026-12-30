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
}
