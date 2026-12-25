// The umpire's voice on the Watch: recordings, played one after another through the Watch's own speaker or the
// headphones it is connected to. The score's words are built into the app (assets/voice); a player's name comes from
// the iPhone, where it is recorded, and is kept here (Documents/names). Nothing here speaks in any other voice: what
// has no recording is left out by whoever asks (Calls.sayable).

import AVFoundation

final class Voice {
    static let shared = Voice()

    // between two sentences, and between the pieces of one (each recording ends with a breath of its own)
    private static let pause = 0.28
    private var players: [AVAudioPlayer] = []
    private var after: DispatchWorkItem? = nil
    private var until = Date.distantPast

    /// How much of what is being said is still to come, in seconds.
    var left: TimeInterval { max(0, until.timeIntervalSinceNow) }

    static let names: URL = {
        let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("names", isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
    }()

    /// A name's recordings by the name's own words, worked out the same way on the iPhone (src/core/names.js nameId; "2:" is how it was asked for):
    /// "name_1a2b3c4d", with "_on" for the one said when the sentence goes on, and "_t2" and "_t3" for its other takes.
    static func id(_ spoken: String, on: Bool) -> String {
        "name_" + String(format: "%08x", Match.fnv("2:" + spoken.lowercased())) + (on ? "_on" : "")
    }

    private func url(_ id: String) -> URL? {
        if id.hasPrefix("name_") {
            let file = Voice.names.appendingPathComponent(id + ".m4a")
            return FileManager.default.fileExists(atPath: file.path) ? file : nil
        }
        return Bundle.main.url(forResource: id, withExtension: "m4a", subdirectory: "voice") ?? Bundle.main.url(forResource: id, withExtension: "m4a")
    }

    func has(_ id: String) -> Bool { url(id) != nil }
    func hasName(_ spoken: String) -> Bool { !spoken.isEmpty && has(Voice.id(spoken, on: false)) && has(Voice.id(spoken, on: true)) }

    /// Sentences, each a list of recordings, said in order; whatever was being said stops. Answers whether it started.
    @discardableResult
    func play(_ call: [[String]]) -> Bool {
        stop()
        var made: [(AVAudioPlayer, Double)] = []
        var at = 0.0
        for (n, sentence) in call.enumerated() {
            if n > 0 { at += Voice.pause }
            for id in sentence {
                guard let url = url(id), let player = try? AVAudioPlayer(contentsOf: url) else { continue }
                made.append((player, at))
                at += player.duration
            }
        }
        // other sound is lowered while a call is said, and comes back up after it
        let session = AVAudioSession.sharedInstance()
        guard !made.isEmpty, (try? session.setCategory(.playback, mode: .default, options: [.duckOthers])) != nil,
              (try? session.setActive(true)) != nil else { return false }
        for (player, _) in made { player.prepareToPlay() }
        let clock = made[0].0.deviceCurrentTime + 0.03
        for (player, offset) in made { player.play(atTime: clock + offset) }
        players = made.map { $0.0 }
        let done = DispatchWorkItem { [weak self] in
            self?.players = []
            try? session.setActive(false, options: .notifyOthersOnDeactivation)
        }
        after = done
        until = Date().addingTimeInterval(at + 0.3)
        DispatchQueue.main.asyncAfter(deadline: .now() + at + 0.3, execute: done)
        return true
    }

    func stop() {
        after?.cancel()
        after = nil
        until = .distantPast
        for player in players { player.stop() }
        players = []
    }
}
