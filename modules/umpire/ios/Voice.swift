// The umpire's voice on iPhone: recordings played one after another, through whatever iPhone's sound goes to. The twin
// of the Watch's (targets/watch/Voice.swift). The score's words are built in (voice/); a name's recordings are kept in
// Documents/names once made.
//
// iPhone speaks for a match once its scoreboard has been opened (Link.swift), wherever it is by then: locked, in a bag beside
// the speaker, or with another app in front (Francisco, 26 December 2026: "1 is critical"). Other sound is lowered while a
// call is said; between calls the session starts again beside it, with a tone too low and too quiet to hear. That keeps a
// Bluetooth speaker from going to sleep and swallowing the start of the next call, and the app running, as iOS lets one that
// is playing (UIBackgroundModes, app.json), so that the next is said at once. After a quarter of an hour without a call it
// stops, and both may sleep: the next thing the Watch asks for wakes the app again, and the tone with it. A warm-up is called as it
// starts and once it is over, which may be longer than that: the tone goes on until then.
//
// Every session here is one that mixes with other sound: iOS lets an app behind another, or behind the lock, start no other.

import AVFoundation
import UIKit

final class Voice {
  static let shared = Voice()

  // between two sentences
  private static let pause = 0.28
  // no call for this long: the speaker may sleep, and so may the app
  private static let quiet = 15.0 * 60
  private var players: [AVAudioPlayer] = []
  private var hum: AVAudioPlayer? = nil
  // a match is being called: between its calls the tone goes on
  private var awake = false
  /// When the next call is known to come, as a warm-up ends (Link.swift); nil for no warm-up. Read and set on the main thread.
  var next: Date? = nil
  private var after: DispatchWorkItem? = nil
  private var rest: DispatchWorkItem? = nil
  // the moment between a call and the tone, when nothing plays, is still iPhone's to finish
  private var busy = UIBackgroundTaskIdentifier.invalid

  private init() {
    let heard = NotificationCenter.default
    let session = AVAudioSession.sharedInstance()
    // a phone call, Siri or an alarm took the sound, and gives it back
    heard.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: .main) { [weak self] news in
      let kind = (news.userInfo?[AVAudioSessionInterruptionTypeKey] as? NSNumber).flatMap { AVAudioSession.InterruptionType(rawValue: $0.uintValue) }
      NSLog("[Umpire] iPhone’s sound was %@", kind == .ended ? "given back" : "taken")
      if kind == .ended { self?.resume() } else { self?.stopPlayers() }
    }
    heard.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: session, queue: .main) { [weak self] _ in
      self?.stopPlayers()
      self?.hum = nil
      self?.resume()
    }
    // a speaker that went, or came: the tone goes on through whatever there is now
    heard.addObserver(forName: AVAudioSession.routeChangeNotification, object: session, queue: .main) { [weak self] _ in
      guard let self, self.rest != nil, self.hum?.isPlaying == false else { return }
      self.resume()
    }
    heard.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
      if self?.hum?.isPlaying != true { self?.resume() }
    }
  }

  /// The tone taken up again, unless a call is being said, which it follows by itself.
  private func resume() {
    if awake && players.isEmpty { settle() }
  }

  private let built: Bundle? = {
    for bundle in [Bundle(for: UmpireModule.self), Bundle.main] {
      if let url = bundle.url(forResource: "UmpireVoice", withExtension: "bundle") { return Bundle(url: url) }
    }
    return nil
  }()

  // a sentence recorded whole for the players, by its words (src/core/lines.js lineId)
  private static let lineForm = "^line_[0-9a-f]{16}$"

  private let lines: URL = {
    let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    let folder = documents.appendingPathComponent("lines", isDirectory: true)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    // until 1.4.0 a name was recorded by itself, for the middle and the end of a sentence
    try? FileManager.default.removeItem(at: documents.appendingPathComponent("names", isDirectory: true))
    return folder
  }()

  private func file(_ id: String) -> URL? {
    return id.range(of: Voice.lineForm, options: .regularExpression) == nil ? nil : lines.appendingPathComponent(id + ".m4a")
  }

  private func url(_ id: String) -> URL? {
    guard id.hasPrefix("line_") else { return built?.url(forResource: id, withExtension: "m4a") }
    return file(id).flatMap { FileManager.default.fileExists(atPath: $0.path) ? $0 : nil }
  }

  func has(_ id: String) -> Bool { url(id) != nil }

  func bytes(_ id: String) -> Data? {
    let from = id.hasPrefix("music_") ? built?.url(forResource: id, withExtension: "mp3") : url(id)
    return from.flatMap { try? Data(contentsOf: $0) }
  }

  /// Each sentence of a call has its own recording first, where it may have one, then those built in that are said until it does:
  /// what is heard is the one, or the others with a pause between them, and never any put together (src/core/lines.js heardOf).
  private func heard(_ call: [[String]]) -> [URL] {
    return call.flatMap { ids -> [URL] in
      if let own = ids.first, own.hasPrefix("line_"), let whole = url(own) { return [whole] }
      return ids.filter { !$0.hasPrefix("line_") }.compactMap(url)
    }
  }

  @discardableResult
  func play(_ call: [[String]]) -> Bool {
    stopPlayers()
    var made: [(AVAudioPlayer, Double)] = []
    var at = 0.0
    for url in heard(call) {
      guard let player = try? AVAudioPlayer(contentsOf: url) else { continue }
      if !made.isEmpty { at += Voice.pause }
      made.append((player, at))
      at += player.duration
    }
    guard !made.isEmpty else { return false }
    hold()
    guard begin([.duckOthers]) else { settle(); return false }
    for (player, _) in made { player.prepareToPlay() }
    let clock = made[0].0.deviceCurrentTime + 0.03
    var started = false
    for (player, offset) in made { started = player.play(atTime: clock + offset) || started }
    players = made.map { $0.0 }
    let done = DispatchWorkItem { [weak self] in self?.settle() }
    after = done
    DispatchQueue.main.asyncAfter(deadline: .now() + at + 0.25, execute: done)
    return started
  }

  func stop() {
    stopPlayers()
    settle()
  }

  /// A match is being called, or no longer is. Told again what it knows, it changes nothing.
  func keepAwake(_ on: Bool) {
    guard on != awake else { return }
    awake = on
    if players.isEmpty { settle() }
  }

  private func hold() {
    guard busy == .invalid else { return }
    busy = UIApplication.shared.beginBackgroundTask(withName: "A call") { [weak self] in self?.letGo() }
  }
  private func letGo() {
    guard busy != .invalid else { return }
    UIApplication.shared.endBackgroundTask(busy)
    busy = .invalid
  }

  private func stopPlayers() {
    after?.cancel()
    after = nil
    for player in players { player.stop() }
    players = []
  }

  private func begin(_ options: AVAudioSession.CategoryOptions) -> Bool {
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playback, mode: .default, options: options)
      try session.setActive(true)
      return true
    } catch {
      NSLog("[Umpire] iPhone’s sound could not start: %@", error.localizedDescription)
      return false
    }
  }

  /// Nothing more to say for now: other sound comes back up, and in a match the speaker is kept awake beside it.
  private func settle() {
    players = []
    rest?.cancel()
    rest = nil
    hum?.stop()
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    defer { letGo() }
    guard awake, begin([.mixWithOthers]) else { return }
    if hum == nil {
      hum = try? AVAudioPlayer(data: Voice.tone(), fileTypeHint: AVFileType.wav.rawValue)
      hum?.numberOfLoops = -1
    }
    let on = hum?.play() ?? false
    if !on { NSLog("[Umpire] the tone between calls did not start") }
    doze(in: Voice.quiet)
  }

  private func doze(in seconds: TimeInterval) {
    let sleep = DispatchWorkItem { [weak self] in self?.doze() }
    rest = sleep
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: sleep)
  }

  /// Nothing has been called for a while: iPhone and the speaker may sleep, until the next call.
  private func doze() {
    rest = nil
    guard players.isEmpty else { return }
    // but one is still to come, and a moment after it: the warm-up's end
    if let left = next?.timeIntervalSinceNow, left > 0 { return doze(in: left + 60) }
    hum?.stop()
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  /// What the voice is doing, for a line in the log.
  var state: String { "\(players.isEmpty ? "between calls" : "calling"), the tone \(hum?.isPlaying == true ? "on" : "off")" }

  /// One second of a 20 Hz tone at a five-hundredth of full level, in memory: 8,000 samples a second, 16-bit.
  private static func tone() -> Data {
    let rate = 8000
    var data = Data(capacity: 44 + rate * 2)
    func le32(_ v: UInt32) { withUnsafeBytes(of: v.littleEndian) { data.append(contentsOf: $0) } }
    func le16(_ v: UInt16) { withUnsafeBytes(of: v.littleEndian) { data.append(contentsOf: $0) } }
    data.append(contentsOf: Array("RIFF".utf8)); le32(UInt32(36 + rate * 2))
    data.append(contentsOf: Array("WAVEfmt ".utf8)); le32(16); le16(1); le16(1)
    le32(UInt32(rate)); le32(UInt32(rate * 2)); le16(2); le16(16)
    data.append(contentsOf: Array("data".utf8)); le32(UInt32(rate * 2))
    for n in 0..<rate { le16(UInt16(bitPattern: Int16(sin(2 * Double.pi * 20 * Double(n) / Double(rate)) * 0.002 * 32767))) }
    return data
  }

  // MARK: The players' own lines

  func forget(_ ids: [String]) {
    for id in ids { if let kept = file(id) { try? FileManager.default.removeItem(at: kept) } }
  }

  /// A sentence as it was recorded has silence round it and a level of its own: what is kept starts on its first word, ends just
  /// after its last, and is as loud as those built in, so that a call is one voice at one distance.
  func keepLine(_ id: String, from recorded: URL) -> URL? {
    guard let kept = file(id),
          let source = try? AVAudioFile(forReading: recorded),
          let buffer = AVAudioPCMBuffer(pcmFormat: source.processingFormat, frameCapacity: AVAudioFrameCount(source.length)),
          (try? source.read(into: buffer)) != nil, let samples = buffer.floatChannelData?[0] else { return nil }
    let count = Int(buffer.frameLength)
    let rate = source.processingFormat.sampleRate
    let step = max(1, Int(rate / 100))
    var level: [Float] = []
    var i = 0
    while i + step <= count {
      var sum: Float = 0
      for n in i..<(i + step) { sum += samples[n] * samples[n] }
      level.append((sum / Float(step)).squareRoot())
      i += step
    }
    guard let loudest = level.max(), loudest > 0.01 else { return nil }
    let heard = loudest * 0.05
    guard let first = level.firstIndex(where: { $0 > heard }), let last = level.lastIndex(where: { $0 > heard }) else { return nil }
    let from = max(0, first * step - Int(rate * 0.02))
    let to = min(count, (last + 1) * step + Int(rate * 0.09))
    // the voiced part at -16.7 dB, as the score's words are, never clipping
    let voiced = level[first...last].filter { $0 > loudest * 0.3 }
    let rms = (voiced.reduce(0) { $0 + $1 * $1 } / Float(max(1, voiced.count))).squareRoot()
    var peak: Float = 0
    for n in from..<to { peak = max(peak, abs(samples[n])) }
    let gain = min(0.146 / max(rms, 0.0001), 0.84 / max(peak, 0.0001))

    let length = to - from
    guard length > 0, let format = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: 1, interleaved: false),
          let out = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(length)), let into = out.floatChannelData?[0] else { return nil }
    let edge = Int(rate * 0.008)
    for n in 0..<length {
      let fade = min(1, Float(min(n, length - 1 - n)) / Float(max(1, edge)))
      into[n] = samples[from + n] * gain * fade
    }
    out.frameLength = AVAudioFrameCount(length)
    try? FileManager.default.removeItem(at: kept)
    let settings: [String: Any] = [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: rate, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 64000]
    guard let writer = try? AVAudioFile(forWriting: kept, settings: settings), (try? writer.write(from: out)) != nil else { return nil }
    return kept
  }
}
