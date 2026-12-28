// Apple's model for a reel's story (modules/umpire/ios/Teller.swift), tried on a Mac by .github/workflows/teller.yml: that it compiles
// with the SDK it needs, how it stands there, that the story's shape is one the framework takes, and what asking comes back with. On one of GitHub's
// Macs there is no Apple Intelligence and no leave from Apple, so what comes back is a refusal: which one is the point.
import Foundation
import FoundationModels

setvbuf(stdout, nil, _IONBF, 0)
print("on this Mac:", Teller.here(), await Teller.summarise(rules: "You write two short paragraphs about a tennis match.", asked: "Alder beat Birch 6–4 6–3 in 58 minutes."))
print("stands:", Teller.stands(), "allowed:", Teller.allowed)
print("a summary from its servers:", await Teller.summariseThere(rules: "You write two short paragraphs about a tennis match.", asked: "Alder beat Birch 6–4 6–3 in 58 minutes."))
let slots = ["meet", "sets", "turn", "turned", "after"]
let shape = try Teller.shape(slots, ["still", "warm", "sharp"])
let json = String(decoding: try JSONEncoder().encode(shape), as: UTF8.self)
print("shape:", json)
for part in ["story", "title", "plan", "lines", "adds", "tone", "turned", "sharp"] where !json.contains("\"\(part)\"") { print("MISSING:", part); exit(1) }
let got = await Teller.write(rules: "You tell the story of a tennis match.", asked: "A match.", slots: slots, tones: ["still", "warm"]) { print("told:", $0.count) }
print("asked:", got)
