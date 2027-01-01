// A match played on the Watch's own code, tapped as a finger or a double pinch does it, with iPhone listening. The tap at each second is
// the program's first word: "f.f" Fault, a second's wait, and Fault again; l Let; d a double pinch, which presses whichever
// of the two has it (CourtView's Middle); r an arm raised; v a wrist twisted twice; 0 and 1 the point to a side; u Undo; n
// Ana's name changed to Anna on iPhone; s the score put at three games to two and 40–15; c the court booked for one more second; e the match
// ended on iPhone, as side 1 couldn't go on; a and o Raised Arm turned on and off among a match's rules on iPhone, q as iPhone had it long
// ago, O and F it and Record Faults turned off on the Watch; U Raised Arm calibrated, and V its calibration reset. As it opens: w the warm-up ended; A and B who serves first, by hand; x and y which of the pair; D and C the deuce or the ad
// court they receive in, and + and - the warm-up made a minute longer or shorter on the Watch, m and i on iPhone, I there a moment before now, and J there to have been over
// three seconds ago; and z x with a second tap straight after, where the deuce court has come up under the finger; g iPhone gone out of
// reach and h here again, and G gone, or back, with the Watch not knowing of it; t the
// coin settled on side 1, S and R what they chose; p Play; and said on iPhone, W, T (the toss) and P each told of with what went before, or b
// for side 1. The second is what is on: faults called, arm watched for, twist too, workout for a match that is
// one, named for Ana and Ben playing, pairs for
// two each; theirs for side 1 to serve first; opening not to have it opened already, warm to have a warm-up, warming to be opened again with one it kept, a second and a
// half before it is over, calibrated to have been before it was last closed, and far to begin with iPhone out of reach.
// What iPhone was asked to say comes back a line at a time: which tap was the last before it, how long after it, and which recordings. (From
// that tap, as a Mac lets every timer run up to a tenth late.)
import Foundation

setvbuf(stdout, nil, _IONBF, 0)
let taps = Array(CommandLine.arguments[1]), says = CommandLine.arguments[2]
let phone = WCSession.default
phone.receivedApplicationContext = ["board": true, "says": ["ends": true, "server": false, "faults": says.contains("faults")] as [String: Any]]
phone.isReachable = !says.contains("far")
let warming = says.contains("warming")
if warming {
    let kept = Match(Setup(["kind": "singles", "format": ["warm": true, "warmFor": 12] as [String: Any]]), waits: .server)
    Kept.standard.set(["match": kept.plain, "warm": Date().timeIntervalSince1970 + 2.7] as [String: Any], forKey: "umpire")
}
// calibrated before it was last closed
if says.contains("calibrated") { Kept.standard.set(["taught": Taught(Calibration.Found(feel: Raise.Feel(["held": 0.85]), serve: 0.65), left: true).plain] as [String: Any], forKey: "umpire") }
let umpire = Umpire.shared
DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
    umpire.change { $0.workout = says.contains("workout"); $0.arm = says.contains("arm"); $0.twist = says.contains("twist") }
    if says.contains("named") { umpire.setup.players = [["Ana", ""], ["Ben", ""]] }
    if says.contains("pairs") { umpire.setup.players = [["Ana", "Ben"], ["Cat", "Dan"]]; umpire.setup.doubles = true }
    umpire.setup.format.warm = says.contains("warm")
    if !warming { umpire.start() }
    if !says.contains("opening") { umpire.first(says.contains("theirs") ? 1 : 0) }
    play(0) // the first tap is a second after this too, whenever it was that a busy machine got to it
}
var tapped: [Date] = []
// what iPhone says of how it opens, all of it so far each time
var opens: [String: Any] = [:]
func told(_ more: [String: Any], ago: Double = 0) {
    opens.merge(more) { $1 }
    opens["id"] = umpire.match?.id
    opens["at"] = Match.now() - ago
    var told = phone.receivedApplicationContext
    told["opens"] = opens
    umpire.session(phone, didReceiveApplicationContext: told)
}
/* A second from one tap to the next, counted from when the last was made and never from when it was due: on a busy machine a tap made
   late would have the next come straight after it, which the Watch rightly takes for the same finger (GitHub's Mac, 29 December 2026). */
func play(_ n: Int, waited: TimeInterval = 0) {
    DispatchQueue.main.asyncAfter(deadline: .now() + (waited > 0 ? 0.1 : 1)) {
        guard n < taps.count else { return DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { tell() } }
        let tap = taps[n]
        // which of a pair serves is answered once it is asked, as a finger does: on a busy machine what is lit before it may stay up longer
        if "xyz".contains(tap), umpire.asks == nil, waited < 5 { return play(n, waited: waited + 0.1) }
        defer { play(n + 1) }
        guard tap != "." else { return }
        tapped.append(Date())
        switch tap {
        case "f": umpire.pressed()
        case "l": umpire.replay()
        case "d": if umpire.rest == nil && umpire.pinchLets { umpire.replay() } else { umpire.pressed() }
        case "r": umpire.raised()
        case "v": umpire.twisted()
        case "U": umpire.calibrated(Taught(Calibration.Found(feel: Raise.Feel(["held": 0.95]), serve: 0.75), left: true))
        case "V": umpire.calibrated(nil)
        case "u": umpire.undo()
        case "n":
            var told = phone.receivedApplicationContext
            told["renames"] = [["from": "Zoe", "to": "Ben", "at": 1000.0], ["from": "Ana", "to": "Anna", "at": Match.now()]] as [[String: Any]]
            told["dropped"] = ["Ana"]
            umpire.session(phone, didReceiveApplicationContext: told)
        case "w": umpire.warmed()
        case "+", "-": umpire.nudge(tap == "+" ? 1 : -1)
        case "m", "i", "I": if let warm = umpire.warm { told(["until": (warm.until.timeIntervalSince1970 + (tap == "m" ? 60 : -60)) * 1000], ago: tap == "I" ? 1500 : 0) }
        case "J": told(["until": Match.now() - 3000])
        case "g", "h": phone.isReachable = tap == "h"
        case "G": phone.lost.toggle()
        case "A", "B": umpire.first(tap == "B" ? 1 : 0)
        case "x", "y": if let side = umpire.asks { umpire.serves(side, tap == "y" ? 1 : 0) }
        case "D", "C": umpire.takes(tap == "D" ? .deuce : .ad)
        case "z": if let side = umpire.asks { umpire.serves(side, 0); umpire.takes(.deuce) }
        case "t": umpire.won(toss: 1)
        case "S", "R": umpire.tossed(1, serve: tap == "S")
        case "p": umpire.play()
        case "W": told(["warm": true])
        case "?": umpire.question = umpire.warm == nil ? .match : .warmUp
        case "T": told(["toss": ["won": 1, "serve": true] as [String: Any]])
        case "P": told(["play": true])
        case "b": told(["server": 1])
        case "s": umpire.put(games: [3, 2], points: [3, 1])
        case "c": umpire.court(until: Date().addingTimeInterval(1))
        case "a", "o", "q":
            var told = phone.receivedApplicationContext
            told["arm"] = ["on": tap != "o", "at": tap == "q" ? 1000.0 : Match.now()] as [String: Any]
            umpire.session(phone, didReceiveApplicationContext: told)
        case "O": umpire.change { $0.arm = false }
        // Double Twist turned on or off on iPhone, and the aces it is for turned off on the Watch
        case "k", "j":
            var told = phone.receivedApplicationContext
            told["twist"] = ["on": tap == "k", "at": Match.now()] as [String: Any]
            umpire.session(phone, didReceiveApplicationContext: told)
        case "H": umpire.change { $0.shots = false }
        case "F": umpire.change { $0.faults = false }
        case "e":
            var told = phone.receivedApplicationContext
            if let match = umpire.match { told["ended"] = ["id": match.id, "at": Match.now(), "retired": 1] as [String: Any] }
            umpire.session(phone, didReceiveApplicationContext: told)
        default: umpire.point(tap == "1" ? 1 : 0)
        }
    }
}
func tell() -> Never {
    for (say, at) in phone.asked {
        guard let n = tapped.lastIndex(where: { $0 <= at }) else { continue }
        print(n + 1, String(format: "%.1f", at.timeIntervalSince(tapped[n])), say.joined(separator: " "))
    }
    // what was said before the first tap: as it began
    print("begins", phone.asked.filter { asked in tapped.first.map { asked.1 < $0 } ?? true }.flatMap { $0.0 }.joined(separator: " "))
    if Arm.shared.on != says.contains("arm") { print("the arm is", Arm.shared.on ? "watched for" : "not watched for") }
    if Arm.shared.twists != says.contains("twist") { print("a twist is", Arm.shared.twists ? "watched for" : "not watched for") }
    if says.contains("twist"), let match = umpire.match { print("shots", match.shots) }
    print("match", umpire.match?.won ?? "", umpire.match?.second == true ? "second serve" : "first serve")
    // Double Twist and Raised Arm as the Watch has them, and as it last told iPhone
    let turned = phone.told["twist"] as? [String: Any]
    print("wrist", umpire.settings.twist ? "on" : "off", umpire.settings.shots ? "aces" : "no aces", "told", (turned?["on"] as? Bool).map { $0 ? "on" : "off" } ?? "nothing", (turned?["at"] as? Double ?? 0) > 1000 ? "since" : "as it was")
    let arm = phone.told["arm"] as? [String: Any]
    print("arm", umpire.settings.arm ? "on" : "off", umpire.settings.faults ? "faults" : "no faults", "told", (arm?["on"] as? Bool).map { $0 ? "on" : "off" } ?? "nothing", (arm?["at"] as? Double ?? 0) > 1000 ? "since" : "as it was", arm?["can"] as? Bool == false ? "cannot" : "can")
    if let match = umpire.match, match.isOver { print("over", match.result) }
    // Raised Arm as their own arm does it: what an arm goes by, what is kept of it, and whether iPhone was ever told
    func held(_ own: Taught?) -> String { own.map { String($0.feel.held) } ?? "everybody’s" }
    print("calibrated", held(Arm.shared.own), "kept", held(Taught(Kept.standard.dictionary(forKey: "umpire")?["taught"] as? [String: Any])), phone.told.description.contains("held") ? "told" : "not told")
    if let question = umpire.question { print("asking", question) }
    if says.contains("opening"), let match = umpire.match { print("opens", umpire.warm == nil ? "" : "warm", match.waits?.rawValue ?? "play begun", match.setup.server, match.server.map { "\($0)" } ?? "", match.toss.map { "toss \($0.won) \($0.serve)" } ?? "") }
    // whether iPhone was last told that the warm-up has been called as over
    if let warm = phone.told["warm"] as? [String: Any] {
        print("told", warm["called"] as? Bool == true ? "called" : "not called")
        // how long it has to go, in minutes, and how many longer or shorter it has been made
        print("ends in", Int((((warm["until"] as? Double ?? 0) - Match.now()) / 60000).rounded(.up)), "added", warm["added"] as? Int ?? 0)
    }
    // the court they receive in, whether it is being asked, and what iPhone was last told of it and of the heart
    if says.contains("sides"), let match = umpire.match {
        let beats = phone.match["beats"] as? String ?? ""
        print("sides", match.receives.isEmpty ? "none" : match.receives, umpire.asksCourt ? "asked" : "not asked", "told", phone.match["receives"] as? String ?? "none", beats.isEmpty ? "no heart" : beats.replacingOccurrences(of: "00", with: "").replacingOccurrences(of: "78", with: "") == "" ? "heart" : beats)
    }
    if says.contains("named") { print("named", umpire.match?.setup.players.map { $0[0] } ?? [], umpire.setup.players.map { $0[0] }, umpire.people) }
    exit(0)
}
RunLoop.main.run()
