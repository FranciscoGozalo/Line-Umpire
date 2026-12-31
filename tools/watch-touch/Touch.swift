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
    /// What came out other than it should have. Only the app's own way is judged; the others are told.
    private var misses: [String] = []
    private var strict = true

    override func setUp() { continueAfterFailure = true }

    /// Which of the things done on the page below keep a swipe from bringing the court back after them, and what would mend it (-umpireSwipe).
    func testBack() {
        strict = false
        for (way, cases) in [("now", ["looked", "scrolled", "court time", "server", "score", "format"]), ("top", ["scrolled", "score", "format"]), ("late", ["score", "format"]), ("out", ["format"])] {
            for one in cases { back(way, one) }
        }
    }
    private func back(_ way: String, _ what: String) {
        app = XCUIApplication()
        app.launchArguments = ["-umpireTouch", "YES", "-umpireSwipe", way]
        app.launch()
        guard mine.waitForExistence(timeout: 40) else { return print("TOUCH [back] \(way), \(what): no court") }
        wait(2)
        tap(mine); wait()
        func below() { (app.buttons["Let"].exists ? app.buttons["Let"] : app.buttons["Fault"]).swipeUp(); wait(2) }
        func top() -> String { app.buttons["Set Score"].firstMatch.exists ? "\(Int(app.buttons["Set Score"].firstMatch.frame.minY))" : "-" }
        func press(_ name: String) -> Bool {
            func last() -> XCUIElement? { app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", name)).allElementsBoundByIndex.last { $0.isHittable } }
            for _ in 1...6 where last() == nil { app.swipeUp(); wait() }
            guard let it = last() else { print("TOUCH [back] \(way), \(what): no \(name)"); return false }
            tap(it); wait(2); return true
        }
        below()
        var told: [String] = []
        switch what {
        case "scrolled": app.swipeUp(); wait(); app.swipeUp(); wait()
        case "court time":
            guard press("Court Time") else { return }
            told.append("buttons \(app.buttons.allElementsBoundByIndex.prefix(3).map(\.label))")
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.14, dy: 0.14)).tap(); wait(2)
        case "server": guard press("Change Server") else { return }
        case "score": guard press("Set Score") else { return }; app.buttons["Save"].firstMatch.tap(); wait(2)
        case "format":
            guard press("Format") else { return }
            let short = app.switches.matching(NSPredicate(format: "label BEGINSWITH %@", "Short Sets")).firstMatch
            for _ in 1...6 where !(short.exists && short.frame.midY < app.frame.height - 45) {
                app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.8)).press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.6)), withVelocity: .slow, thenHoldForDuration: 0.4); wait()
            }
            guard short.exists else { return print("TOUCH [back] \(way), \(what): no Short Sets") }
            short.coordinate(withNormalizedOffset: CGVector(dx: 0.88, dy: 0.5)).tap(); wait(2)
            for _ in 1...5 { app.swipeUp(); wait() }
            guard press("Change Format") else { return }
        default: break
        }
        if ["server", "score", "format"].contains(what) { told.append(court ? "the court" : "NO COURT"); below() }
        told.append(court ? "STILL THE COURT" : "below")
        var tops = [top()]
        var swipes = 0
        while swipes < 4 && !court { app.swipeDown(); wait(2); swipes += 1; tops.append(top()) }
        var crown = ""
        if !court {
            for turn in [-1.0, 2.0] where !court { XCUIDevice.shared.rotateDigitalCrown(delta: turn); wait(2); if court { crown = ", the Crown by \(turn) brought it" } }
            if !court { crown = ", nor the Crown" }
        }
        print("TOUCH [back] \(way), \(what): \(told.joined(separator: ", ")); \(swipes < 4 || (crown.isEmpty) ? "back after \(swipes)" : "NOT BACK after \(swipes)")\(crown); Set Score at \(tops.joined(separator: " "))")
        app.terminate()
    }

    // The same swipes with the app doing otherwise with them (Sample.swipe in the Watch app), each told with its verdict: never
    // turning the page itself, where the page's own swipe, from Fault, is tried after each; and turning it after a slow drag too.
    func testSwipesPlain() { another("plain") }
    func testSwipesSlow() { another("slow") }

    private func another(_ how: String) {
        tag = "[\(how)] "
        strict = false
        app = XCUIApplication()
        app.launchArguments = ["-umpireTouch", "YES", "-umpireSwipe", how]
        app.launch()
        guard mine.waitForExistence(timeout: 40) else { return print("TOUCH \(tag)VERDICT no court") }
        wait(2)
        tap(mine); wait(); tap(theirs); wait()
        held(mine, 0, -16); wait(); tap(theirs); wait()
        held(mine, 0, -26); wait(); tap(theirs); wait()
        held(mine, 17, 17); says("a tap and three drifting holds, each answered: advantage")
        hold(mine.label.contains(", advantage, "), "a tap and three drifting holds: \(mine.label)")
        tap(theirs); wait()
        if swipes(how) {
            tap(mine); says("and a tap: advantage")
            hold(mine.label.contains(", advantage, "), "and a tap: \(mine.label)")
        }
        print("TOUCH \(tag)VERDICT \(misses.isEmpty ? "as it should be" : "not: \(misses)")")
        app.terminate()
    }

    // The page below and back, five times over, by the page's own swipe from Let and no half touched: on the largest Watch's
    // simulator a later visit would not swipe back while the court had a toolbar's button for Undo, with the halves as 1.5.0
    // (16)'s buttons too (runs 52311209433, 52320582827). Where a swipe does not bring the court back, the Digital Crown is tried.
    func testVisits() { visits("visits") }

    private func visits(_ how: String) {
        tag = "[\(how)] "
        strict = false
        app = XCUIApplication()
        app.launchArguments = ["-umpireTouch", "YES", "-umpireSwipe", how]
        app.launch()
        guard mine.waitForExistence(timeout: 40) else { return print("TOUCH \(tag)VERDICT no court") }
        wait(2)
        var told: [String] = []
        for visit in 1...5 {
            let from = app.buttons["Let"].exists ? app.buttons["Let"] : app.buttons["Fault"]
            from.swipeUp(); wait(2)
            let came = !court
            var swipes = 0
            while swipes < 3 && !court { app.swipeDown(); wait(2); swipes += 1 }
            var crown = ""
            if !court {
                XCUIDevice.shared.rotateDigitalCrown(delta: -1); wait(2)
                if court { crown = ", the Crown turned one way brought it" } else {
                    XCUIDevice.shared.rotateDigitalCrown(delta: 2); wait(2)
                    crown = court ? ", the Crown turned the other way brought it" : ", nor the Crown"
                }
            }
            told.append("\(visit) \(came ? "came" : "did not come"), back \(court ? "after \(swipes)" : "not after \(swipes)")\(crown)")
            if !court { break }
        }
        print("TOUCH \(tag)\(told.joined(separator: "; "))")
        XCTAssertTrue(told.count == 5 && told.allSatisfy { $0.hasSuffix("came, back after 1") }, "the page below and back, five times over: \(told)")
        app.terminate()
    }

    /// A warm-up under way (-umpireShow warm, 4:32 of it left): + and − move its end by a minute each, however quickly they are tapped; End
    /// Warm-Up asks first, and can be let be; and two quick taps on it either end the warm-up or leave the question open, never close it with
    /// nothing done. They leave it open: watchOS 26.5 gives no finger to a question still coming up (run 52749002467).
    func testWarmUp() {
        tag = "[warm-up] "
        app = XCUIApplication()
        app.launchArguments = ["-umpireShow", "warm"]
        app.launch()
        let end = app.buttons["End Warm-Up"].firstMatch, more = app.buttons["Add a Minute"], less = app.buttons["Take Off a Minute"]
        guard end.waitForExistence(timeout: 40), more.exists, less.exists else { return XCTFail("no warm-up: \(app.buttons.allElementsBoundByIndex.map(\.label))") }
        wait(2)
        // how long is left of it, and when that was read: what a tap adds is what is left over what there would have been
        func left() -> (Double, Date) {
            let said = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "Warm-up, ")).firstMatch
            guard said.exists else { return (0, Date()) }
            let words = said.label.split(whereSeparator: { " ,".contains($0) }).map(String.init), now = Date()
            func of(_ what: String) -> Double { words.firstIndex { $0.hasPrefix(what) }.flatMap { $0 > 0 ? Double(words[$0 - 1]) : nil } ?? 0 }
            return (of("minute") * 60 + of("second"), now)
        }
        func added(_ was: (Double, Date), _ what: String, _ minutes: Double) {
            wait()
            let now = left(), by = now.0 - was.0 + now.1.timeIntervalSince(was.1)
            print("TOUCH \(tag)\(what): \(Int(was.0)) s, then \(Int(now.0)) s, \(Int(by.rounded())) more than it would have been")
            hold(abs(by - minutes * 60) < 6, "\(what): \(Int(by.rounded())) s more, not \(Int(minutes * 60))")
        }
        var was = left()
        for _ in 1...3 { tap(more) }
        added(was, "+ tapped three times", 3)
        was = left()
        tap(less)
        added(was, "− tapped once", -1)

        let question = app.staticTexts["End the warm-up?"], first = app.staticTexts["Who Serves First?"]
        tap(end); wait(2)
        print("TOUCH \(tag)End Warm-Up tapped once: the question \(question.exists ? "is open" : "is not open"), with \(app.buttons.allElementsBoundByIndex.map(\.label))")
        hold(question.exists, "End Warm-Up tapped once: no question")
        // the question's own ✕, which watchOS has twice over, one inside the other
        let away = ["Close", "Cancel"].map { app.buttons[$0].firstMatch }.first { $0.exists }
        if let away { tap(away) } else { XCTFail("nothing to let it be with") }
        wait(2)
        print("TOUCH \(tag)let be: \(question.exists ? "still asked" : first.exists ? "ended" : end.exists ? "the warm-up goes on" : "neither")")
        hold(!question.exists && !first.exists && end.exists, "the question let be: the warm-up does not go on")

        let middle = end.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)), twice = Selector(("doubleTap"))
        if middle.responds(to: twice) { middle.perform(twice) } else { middle.tap(); middle.tap() }
        wait(2)
        print("TOUCH \(tag)End Warm-Up tapped twice, quickly: \(first.exists ? "ended" : question.exists ? "the question is open" : "the warm-up goes on, with nothing asked")")
        hold(first.exists || question.exists, "two quick taps on End Warm-Up: nothing done, and nothing asked")
        // answered, where it is still asked: its own button comes before the page's
        if question.exists { tap(app.buttons["End Warm-Up"].firstMatch); wait(2) }
        print("TOUCH \(tag)and then: \(first.exists ? "Who Serves First?" : "\(app.buttons.allElementsBoundByIndex.map(\.label))")")
        hold(first.exists, "the warm-up ended: not who serves first")
        app.terminate()
    }

    /// At one set all (-umpireOneAll), on the page below: a match tie-break in place of the final set, the set after all, and Undo, each the
    /// court again with it done; gone once a point has been played; and the match ended there, closed aloud and with its result on screen.
    func testSettle() {
        tag = "[settle] "
        app = XCUIApplication()
        app.launchArguments = ["-umpireTouch", "YES", "-umpireOneAll", "YES"]
        app.launch()
        guard mine.waitForExistence(timeout: 40) else { return XCTFail("no court") }
        wait(2)
        func row(_ name: String) -> XCUIElement { app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", name)).firstMatch }
        func below() { (app.buttons["Let"].exists ? app.buttons["Let"] : app.buttons["Fault"]).swipeUp(); wait(2) }
        /// Each half's points, "love" of a game and "0" of a tie-break.
        func points(_ what: String, _ yours: String, _ theirs: String) {
            wait()
            let now = [mine, self.theirs].map { $0.exists ? $0.label : "no half" }
            print("TOUCH \(tag)\(what): \(now[0]) | \(now[1])")
            for (label, want) in zip(now, [yours, theirs]) { hold(label.components(separatedBy: ", ").contains(want), "\(what): \(label), not \(want)") }
        }
        points("one set all", "love", "love")
        below()
        print("TOUCH \(tag)the page below: \(app.buttons.allElementsBoundByIndex.map(\.label))")
        guard row("Match Tie-Break").exists else { return XCTFail("no Match Tie-Break at one set all") }
        tap(row("Match Tie-Break")); points("a match tie-break instead", "0", "0")
        below(); hold(row("Final Set").exists && !row("Match Tie-Break").exists, "once it is a tie-break: not Final Set alone")
        tap(row("Final Set")); points("the set after all", "love", "love")
        app.buttons["undo"].coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        // which of the two it is again is said, as it was when it was chosen
        let again = app.staticTexts.allElementsBoundByIndex.map(\.label)
        print("TOUCH \(tag)as it is undone: \(again)")
        hold(again.contains { $0.localizedCaseInsensitiveContains("match tie-break") }, "Undo: doesn't say which it is again")
        points("Undo", "0", "0")
        tap(mine); points("a point of it", "1", "0")
        below(); hold(!row("Final Set").exists && !row("Match Tie-Break").exists, "with a point of it played: it can still be changed")
        let end = row("End Match")
        for _ in 1...4 where !(end.exists && end.isHittable) { app.swipeUp(); wait() }
        tap(end); wait(2)
        let left = app.buttons["Not Finished"].firstMatch
        guard left.waitForExistence(timeout: 6) else { return XCTFail("End Match asks nothing: \(app.buttons.allElementsBoundByIndex.map(\.label))") }
        tap(left); wait(3)
        print("TOUCH \(tag)ended: \(app.staticTexts.allElementsBoundByIndex.map(\.label))")
        hold(!court && app.staticTexts.allElementsBoundByIndex.contains { $0.label.contains("6–4") }, "ended: no result on screen")
        app.terminate()
    }

    /// A match stopped, and played on from its result as it stood; then its format changed on the page below, to short sets, and Undo.
    func testRules() {
        tag = "[rules] "
        app = XCUIApplication()
        app.launchArguments = ["-umpireTouch", "YES", "-umpireOneAll", "YES"]
        app.launch()
        guard mine.waitForExistence(timeout: 40) else { return XCTFail("no court") }
        wait(2)
        func row(_ name: String) -> XCUIElement { app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", name)).firstMatch }
        func below() { (app.buttons["Let"].exists ? app.buttons["Let"] : app.buttons["Fault"]).swipeUp(); wait(2) }
        func points(_ what: String, _ yours: String, _ theirs: String) {
            wait()
            let now = [mine, self.theirs].map { $0.exists ? $0.label : "no half" }
            print("TOUCH \(tag)\(what): \(now[0]) | \(now[1])")
            for (label, want) in zip(now, [yours, theirs]) { hold(label.components(separatedBy: ", ").contains(want), "\(what): \(label), not \(want)") }
        }
        /// The last button of that name in reach: a sheet's own, over the page it was opened from.
        func press(_ name: String) {
            func last() -> XCUIElement? { app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", name)).allElementsBoundByIndex.last { $0.isHittable } }
            for _ in 1...6 where last() == nil { app.swipeUp(); wait() }
            guard let it = last() else { return XCTFail("no \(name): \(app.buttons.allElementsBoundByIndex.map(\.label))") }
            tap(it); wait(2)
        }
        func words() -> [String] { app.staticTexts.allElementsBoundByIndex.map(\.label) }
        tap(mine); points("a point of the final set", "15", "love")
        below(); press("End Match"); press("Not Finished"); wait(2)
        print("TOUCH \(tag)ended: \(words())")
        press("Play On")
        print("TOUCH \(tag)the rules it goes on by: \(words()) \(app.switches.allElementsBoundByIndex.map(\.label))")
        hold(words().contains { $0.hasPrefix("It goes on from here.") }, "nothing says where it goes on from: \(words())")
        // the page's own button is at its foot, and the row behind it out of reach
        for _ in 1...5 { app.swipeUp(); wait() }
        press("Play On")
        guard court else { return XCTFail("not played on: \(words())") }
        points("played on", "15", "love")
        // short sets instead, the row under its length: brought clear of the foot by a slow drag, as a swipe carries a row past the top, where a
        // tap falls on nothing (runs 53013754534 and 53019128675)
        func format() -> String {
            for _ in 1...3 where !row("Format, ").exists { app.swipeUp(); wait() }
            return row("Format, ").exists ? row("Format, ").label : "no Format"
        }
        below(); press("Format")
        let tall = app.frame.height
        let short = app.switches.matching(NSPredicate(format: "label BEGINSWITH %@", "Short Sets")).firstMatch
        for _ in 1...6 where !(short.exists && short.frame.midY < tall - 45) {
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.8)).press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.6)), withVelocity: .slow, thenHoldForDuration: 0.4)
            wait()
        }
        guard short.exists else { return XCTFail("no Short Sets: \(words())") }
        print("TOUCH \(tag)short sets \(short.value ?? "?"), \(Int(short.frame.midY)) down of \(Int(tall))")
        short.coordinate(withNormalizedOffset: CGVector(dx: 0.88, dy: 0.5)).tap(); wait(2)
        print("TOUCH \(tag)and touched \(short.exists ? "\(short.value ?? "?")" : "out of sight")")
        for _ in 1...5 { app.swipeUp(); wait() }
        let change = app.buttons.matching(NSPredicate(format: "label == %@", "Change Format")).firstMatch
        hold(change.exists && change.isEnabled, "Change Format \(change.exists ? "can’t be used" : "isn’t there") with a rule changed")
        press("Change Format")
        guard court else { return XCTFail("its format changed, and no court: \(words())") }
        points("short sets from here", "15", "love")
        below()
        print("TOUCH \(tag)the row: \(format())")
        hold(format() == "Format, Best of three short sets", "the page below says \(format())")
        for _ in 1...3 where !court { app.swipeDown(); wait(2) }
        // Undo takes the whole of it back, and no point with it
        app.buttons["undo"].coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); wait(2)
        points("the change taken back", "15", "love")
        below()
        print("TOUCH \(tag)and the row: \(format())")
        hold(format() == "Format, Best of three", "the page below still says \(format())")
        print("TOUCH \(tag)VERDICT \(misses.isEmpty ? "as it should be" : "not: \(misses)")")
        app.terminate()
    }

    func testTouches() {
        app = XCUIApplication()
        app.launchArguments = ["-umpireTouch", "YES"]
        app.launch()
        guard mine.waitForExistence(timeout: 40) else { return XCTFail("no court") }
        wait(2)
        stands("begun", "love", "love")
        // Undo is the court's own, drawn where a toolbar's button would be: it has to take a finger there
        tap(mine); stands("a tap, to be undone", "15", "love")
        // (a finger where it is drawn, and what the score then shows: the test's own "hittable" says no of a button drawn above
        // its page's frame, which takes the finger all the same, run 52331031951)
        let undo = app.buttons["undo"]
        XCTAssertTrue(undo.exists, "Undo is not there to touch")
        if undo.exists { undo.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
        stands("Undo", "love", "love")
        tap(mine); stands("a tap", "15", "love")
        tap(theirs); stands("a tap on theirs", "15", "15")
        press(mine, 0.8); stands("held still, for an ace", "30", "15")
        tap(theirs); stands("theirs", "30", "30")
        held(mine, 0, -6); stands("held, drifting 6 up", "40", "30")
        tap(theirs); stands("theirs", "40", "40")
        held(mine, 0, -16); stands("held, drifting 16 up", "advantage", "40")
        tap(theirs); stands("theirs", "40", "40")
        held(mine, 16, 0); stands("held, drifting 16 across", "advantage", "40")
        tap(theirs); stands("theirs", "40", "40")
        held(mine, 17, 17); stands("held, drifting 24 down and across", "advantage", "40")
        tap(theirs); stands("theirs", "40", "40")
        held(mine, 45, 0); stands("slid 45 across: nothing", "40", "40")
        press(mine, 1.9); stands("held longer, for a winner", "advantage", "40")
        press(theirs, 0.8); stands("theirs held, for a winner", "40", "40")

        if swipes("") { tap(mine); stands("and a tap still gives the point", "advantage", "40") }
        app.terminate()
    }

    /// The page below, and back. A flick upwards from either half turns to it; a slow drag upwards is a hold taken back, and
    /// turns nothing. From the page below one swipe down is the court again. how: another way the app was asked to do it, where
    /// what should come of each differs ("plain": the app turns no page, and the page's own swipe, from Fault, is tried after each).
    private func swipes(_ how: String) -> Bool {
        let plain = how.contains("plain"), slow = how.contains("slow")
        let touches: [(String, Bool, () -> Void)] = [
            ("flicked up from the upper half", true, { self.drag(self.theirs, 66, 1000, 0) }),
            ("dragged 60 up from the upper half in 0.6 s", false, { self.drag(self.theirs, 60, 150, 0.1) }),
            ("dragged 60 up from the upper half in 0.3 s", true, { self.drag(self.theirs, 60, 300, 0) }),
            ("dragged 60 up from the lower half in 0.6 s", false, { self.drag(self.mine, 60, 150, 0.1) }),
            ("dragged 120 up from the lower half in 1 s", false, { self.drag(self.mine, 120, 150, 0.1) }),
            ("flicked up from the lower half", true, { self.drag(self.mine, 66, 1000, 0) }),
            ("flicked up from the lower half again", true, { self.drag(self.mine, 66, 1000, 0) }),
        ]
        for (what, flick, touch) in touches {
            touch()
            guard turned(what, !plain && (flick || slow)) else { return false }
            if plain {
                app.buttons["Fault"].swipeUp()
                guard turned("\(what), then swiped up from Fault", true) else { return false }
            }
        }
        return true
    }

    /// A finger down on a half, dragged upwards at that many points a second, and stopped for that long before it lifts.
    private func drag(_ half: XCUIElement, _ up: CGFloat, _ speed: CGFloat, _ stop: TimeInterval) {
        let from = half.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: 0, dy: -up)), withVelocity: XCUIGestureVelocity(rawValue: speed), thenHoldForDuration: stop)
    }

    /// The page below is on screen, or not, as it should be; and from it one swipe down is the court again, from the court
    /// none. Whether the court is there to go on with.
    private func turned(_ what: String, _ should: Bool) -> Bool {
        wait(2)
        let more = app.buttons["Set Score"]
        let below = more.exists && more.isHittable
        var swipes = 0
        while swipes < 3 && !court {
            app.swipeDown(); wait(2)
            swipes += 1
        }
        let there = court
        print("TOUCH \(tag)\(what): the page below \(below ? "came" : "did not come"), the court \(there ? "after \(swipes)" : "not after \(swipes)")\(there ? "" : "; on screen \(app.buttons.allElementsBoundByIndex.map { "\($0.label) \(Int($0.frame.minY))" })")")
        hold(below == should, "\(what): the page below \(below ? "came" : "did not come")")
        hold(there && swipes == (below ? 1 : 0), "\(what): the court \(there ? "after \(swipes)" : "not after \(swipes)")")
        return there
    }

    /// The court is on screen: told by Fault, a button of its own in the page.
    private var court: Bool {
        let fault = app.buttons["Fault"]
        return fault.exists && fault.isHittable
    }

    /// A finger on the middle of a half, as a finger is: by where it is, whatever is drawn over or under it there.
    private func tap(_ half: XCUIElement) { half.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
    private func press(_ half: XCUIElement, _ seconds: TimeInterval) { half.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).press(forDuration: seconds) }

    /// It is as it should be: judged for the app's own way, noted for the others.
    private func hold(_ right: Bool, _ what: String) {
        if !right { misses.append(what) }
        if strict { XCTAssertTrue(right, what) }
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
