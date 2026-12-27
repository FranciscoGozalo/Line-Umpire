// A match played on the Watch's own code, tapped as a finger or a double pinch does it, with iPhone listening. The tap at each second is
// the program's one word: "f.f" the button between the halves, a second's wait, and the button again; 0 and 1 the point to a side; u Undo.
// What iPhone was asked to say comes back a line at a time: how long after the first tap, and which recordings.
import Foundation

setvbuf(stdout, nil, _IONBF, 0)
for key in ["umpire"] { UserDefaults.standard.removeObject(forKey: key) }
let taps = Array(CommandLine.arguments[1]), says = CommandLine.arguments.count > 2 ? CommandLine.arguments[2] : "faults"
let phone = WCSession.default
phone.receivedApplicationContext = ["board": true, "says": ["ends": true, "server": false, "faults": says == "faults"] as [String: Any]]
let umpire = Umpire.shared
DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
    umpire.change { $0.workout = false }
    umpire.start()
}
let began = Date().addingTimeInterval(1)
for (n, tap) in taps.enumerated() where tap != "." {
    DispatchQueue.main.asyncAfter(deadline: .now() + 1 + Double(n)) {
        switch tap {
        case "f": umpire.pressed()
        case "u": umpire.undo()
        default: umpire.point(tap == "1" ? 1 : 0)
        }
    }
}
DispatchQueue.main.asyncAfter(deadline: .now() + 1 + Double(taps.count) + 0.4) {
    for (say, at) in phone.asked where at >= began { print(String(format: "%.1f", at.timeIntervalSince(began)), say.joined(separator: " ")) }
    print("match", umpire.match?.won ?? "", umpire.match?.second == true ? "second serve" : "first serve")
    exit(0)
}
RunLoop.main.run()
