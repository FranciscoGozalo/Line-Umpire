// A match played on the Watch's own code, tapped as a finger or a double pinch does it, with iPhone listening. The tap at each second is
// the program's first word: "f.f" Fault, a second's wait, and Fault again; l Let; r an arm raised; 0 and 1 the point to a side; u Undo; n
// Ana's name changed to Anna on iPhone; s the score put at three games to two and 40–15; c the court booked for one more second; e the match
// ended on iPhone, as side 1 couldn't go on. The second is what is on: faults called, arm watched for, named for Ana and Ben playing.
// What iPhone was asked to say comes back a line at a time: which tap was the last before it, how long after it, and which recordings. (From
// that tap, as a Mac lets every timer run up to a tenth late.)
import Foundation

setvbuf(stdout, nil, _IONBF, 0)
for key in ["umpire"] { UserDefaults.standard.removeObject(forKey: key) }
let taps = Array(CommandLine.arguments[1]), says = CommandLine.arguments[2]
let phone = WCSession.default
phone.receivedApplicationContext = ["board": true, "says": ["ends": true, "server": false, "faults": says.contains("faults")] as [String: Any]]
let umpire = Umpire.shared
DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
    umpire.change { $0.workout = false; $0.arm = says.contains("arm") }
    if says.contains("named") { umpire.setup.players = [["Ana", ""], ["Ben", ""]] }
    umpire.start()
}
var tapped: [Date] = []
for (n, tap) in taps.enumerated() where tap != "." {
    DispatchQueue.main.asyncAfter(deadline: .now() + 1 + Double(n)) {
        tapped.append(Date())
        switch tap {
        case "f": umpire.pressed()
        case "l": umpire.replay()
        case "r": umpire.raised()
        case "u": umpire.undo()
        case "n":
            var told = phone.receivedApplicationContext
            told["renames"] = [["from": "Zoe", "to": "Ben", "at": 1000.0], ["from": "Ana", "to": "Anna", "at": Match.now()]] as [[String: Any]]
            told["dropped"] = ["Ana"]
            umpire.session(phone, didReceiveApplicationContext: told)
        case "s": umpire.put(games: [3, 2], points: [3, 1])
        case "c": umpire.court(until: Date().addingTimeInterval(1))
        case "e":
            var told = phone.receivedApplicationContext
            if let match = umpire.match { told["ended"] = ["id": match.id, "at": Match.now(), "retired": 1] as [String: Any] }
            umpire.session(phone, didReceiveApplicationContext: told)
        default: umpire.point(tap == "1" ? 1 : 0)
        }
    }
}
DispatchQueue.main.asyncAfter(deadline: .now() + 1 + Double(taps.count) + 0.4) {
    for (say, at) in phone.asked {
        guard let n = tapped.lastIndex(where: { $0 <= at }) else { continue }
        print(n + 1, String(format: "%.1f", at.timeIntervalSince(tapped[n])), say.joined(separator: " "))
    }
    if Arm.shared.on != says.contains("arm") { print("the arm is", Arm.shared.on ? "watched for" : "not watched for") }
    print("match", umpire.match?.won ?? "", umpire.match?.second == true ? "second serve" : "first serve")
    if let match = umpire.match, match.isOver { print("over", match.result) }
    if says.contains("named") { print("named", umpire.match?.setup.players.map { $0[0] } ?? [], umpire.setup.players.map { $0[0] }, umpire.people) }
    exit(0)
}
RunLoop.main.run()
