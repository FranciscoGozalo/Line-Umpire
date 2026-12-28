// A finger on a half of the Watch's court, moved as it is told to and judged by the Watch's own code (targets/watch/Finger.swift): each
// word is "seconds:across:down", how long after it came down and how far it then is from where it did (up is less than nothing).
// What it has come to is printed: on, off or swiped. (test/finger.test.mjs)
import Foundation

let began = Date()
var finger = Finger(at: began)
for move in CommandLine.arguments.dropFirst() {
    let n = move.split(separator: ":").compactMap { Double($0) }
    guard n.count == 3 else { fatalError("not a move: \(move)") }
    finger.moved(CGSize(width: n[1], height: n[2]), at: began.addingTimeInterval(n[0]))
}
print(finger.touch == .on ? "on" : finger.touch == .swiped ? "swiped" : "off")
