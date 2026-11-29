import AVFoundation
import AVKit
import CoreMotion
import ExpoModulesCore
import UIKit

// The voice: calls go wherever the phone's sound goes (the Bluetooth speaker once it is connected), and they
// play even with the phone on silent.
final class Speaker {
  static let shared = Speaker()
  private let synth = AVSpeechSynthesizer()
  private var prepared = false
  private var watching = false

  func prepare() {
    if prepared { return }
    prepared = true
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
      try session.setActive(true)
    } catch {
      prepared = false
    }
    watch()
  }

  // After a phone call or an alarm has taken the sound, take it back, and carry on keeping the speaker awake.
  private func watch() {
    if watching { return }
    watching = true
    NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { note in
      guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
            AVAudioSession.InterruptionType(rawValue: raw) == .ended else { return }
      try? AVAudioSession.sharedInstance().setActive(true)
      Hum.shared.resume()
    }
  }

  func route() -> [String: String] {
    let out = AVAudioSession.sharedInstance().currentRoute.outputs.first
    return ["name": out?.portName ?? "", "type": out?.portType.rawValue ?? ""]
  }

  func say(_ text: String, options: [String: Any] = [:]) {
    prepare()
    stop()
    Calls.shared.stop()
    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = AVSpeechSynthesisVoice(language: "en-GB")
    let rate = AVSpeechUtteranceDefaultSpeechRate * 1.05 * Float(number(options["rate"]) ?? 1)
    utterance.rate = max(AVSpeechUtteranceMinimumSpeechRate, min(AVSpeechUtteranceMaximumSpeechRate, rate))
    utterance.pitchMultiplier = Float(max(0.5, min(2, number(options["pitch"]) ?? 1)))
    utterance.volume = Float(max(0, min(1, number(options["volume"]) ?? 1)))
    utterance.preUtteranceDelay = 0
    synth.speak(utterance)
  }

  func stop() {
    if synth.isSpeaking { synth.stopSpeaking(at: .immediate) }
  }
}

// Recorded calls: each clip is read and made ready when it is loaded, and made ready again each time it ends or is
// cut off (stopping, or finishing, undoes it), so playing one always starts at once. A new call cuts off whatever
// was being said, as an umpire's does.
final class Calls: NSObject, AVAudioPlayerDelegate {
  static let shared = Calls()
  private var players: [String: AVAudioPlayer] = [:]
  private var last: AVAudioPlayer?

  // name → the clip's file (a path or a file URL). Returns the names that loaded.
  func load(_ clips: [String: String]) -> [String] {
    Speaker.shared.prepare()
    var loaded: [String] = []
    for (name, file) in clips {
      let url = file.hasPrefix("file:") ? URL(string: file) : URL(fileURLWithPath: file)
      guard let u = url, let player = try? AVAudioPlayer(contentsOf: u) else { continue }
      player.delegate = self
      player.prepareToPlay()
      players[name] = player
      loaded.append(name)
    }
    return loaded.sorted()
  }

  func play(_ name: String, volume: Double) -> Bool {
    guard let player = players[name] else { return false }
    Speaker.shared.stop()
    if let l = last, l !== player { rest(l) }
    if player.isPlaying { player.currentTime = 0 }
    player.volume = Float(volume.isFinite ? max(0, min(1, volume)) : 1)
    last = player
    return player.play()
  }

  // Whatever call is playing stops (the iPhone voice is about to speak instead).
  func stop() {
    if let l = last { rest(l) }
  }

  func unload() {
    last?.stop()
    last = nil
    players.removeAll()
  }

  private func rest(_ player: AVAudioPlayer) {
    guard player.isPlaying else { return }
    player.stop()
    player.currentTime = 0
    player.prepareToPlay()
  }

  func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    player.prepareToPlay()
  }
}

/* A sound too quiet and too low to hear, played round and round while calling. A Bluetooth speaker left in silence
   goes to sleep, and then loses the start of the next sound: with a word as short as "Out", most of it. `level` is
   how loud (0 is pure silence, which keeps the link open but may not keep every speaker awake), `hz` how low. */
final class Hum {
  static let shared = Hum()
  private var player: AVAudioPlayer?
  private var made: [Double] = []

  func set(_ on: Bool, level: Double?, hz: Double?) {
    guard on else {
      player?.stop()
      player = nil
      made = []
      return
    }
    let l = max(0, min(0.05, number(level) ?? 0.002))
    let f = (max(10, min(200, number(hz) ?? 20))).rounded()
    if let p = player, made == [l, f] {
      if !p.isPlaying { p.play() }
      return
    }
    Speaker.shared.prepare()
    player?.stop()
    player = nil
    made = []
    guard let p = try? AVAudioPlayer(data: Hum.wav(level: l, hz: f), fileTypeHint: AVFileType.wav.rawValue) else { return }
    p.numberOfLoops = -1
    p.volume = 1
    p.prepareToPlay()
    p.play()
    player = p
    made = [l, f]
  }

  func resume() {
    if let p = player, !p.isPlaying { p.play() }
  }

  var isOn: Bool { player?.isPlaying ?? false }

  // One second of the tone as a sound file in memory (16-bit, one channel, 8,000 samples a second). A whole number
  // of waves fits in the second, so it joins up with itself as it goes round.
  static func wav(level: Double, hz: Double) -> Data {
    let rate = 8000
    var data = Data(capacity: 44 + rate * 2)
    func le32(_ v: UInt32) { withUnsafeBytes(of: v.littleEndian) { data.append(contentsOf: $0) } }
    func le16(_ v: UInt16) { withUnsafeBytes(of: v.littleEndian) { data.append(contentsOf: $0) } }
    data.append(contentsOf: Array("RIFF".utf8))
    le32(UInt32(36 + rate * 2))
    data.append(contentsOf: Array("WAVEfmt ".utf8))
    le32(16)
    le16(1)
    le16(1)
    le32(UInt32(rate))
    le32(UInt32(rate * 2))
    le16(2)
    le16(16)
    data.append(contentsOf: Array("data".utf8))
    le32(UInt32(rate * 2))
    for n in 0..<rate {
      let s = sin(2 * Double.pi * hz * Double(n) / Double(rate)) * level * 32767
      le16(UInt16(bitPattern: Int16(max(-32767, min(32767, s.rounded())))))
    }
    return data
  }
}

// A number that arrived from JavaScript, if it is one that can be used (not missing, not text, not infinite).
func number(_ value: Any?) -> Double? {
  if let d = value as? Double { return d.isFinite ? d : nil }
  if let n = value as? NSNumber { let d = n.doubleValue; return d.isFinite ? d : nil }
  return nil
}

// The same as a whole number, safely: Int(Double) stops the app on a number that isn't finite or is too big.
func whole(_ value: Double) -> Int {
  return value.isFinite ? Int(max(-1e9, min(1e9, value)).rounded()) : 0
}

// The motion sensor: which way is down (to level the phone) and any jolt (to notice a knock).
final class Motion {
  static let shared = Motion()
  private let manager = CMMotionManager()
  private let queue = OperationQueue()
  private let lock = NSLock()
  private var gravity = CMAcceleration(x: 0, y: 0, z: 0)
  private var peak: Double = 0
  private var seen = false

  func start() {
    guard manager.isDeviceMotionAvailable, !manager.isDeviceMotionActive else { return }
    manager.deviceMotionUpdateInterval = 1.0 / 60.0
    queue.maxConcurrentOperationCount = 1
    manager.startDeviceMotionUpdates(to: queue) { [weak self] motion, _ in
      guard let self = self, let m = motion else { return }
      let a = m.userAcceleration
      let jolt = (a.x * a.x + a.y * a.y + a.z * a.z).squareRoot()
      self.lock.lock()
      self.gravity = m.gravity
      if jolt > self.peak { self.peak = jolt }
      self.seen = true
      self.lock.unlock()
    }
  }

  // The latest gravity, and the biggest jolt since the last read (both in g).
  func read() -> [String: Double] {
    lock.lock()
    defer { lock.unlock() }
    guard seen else { return [:] }
    let out: [String: Double] = ["gx": gravity.x, "gy": gravity.y, "gz": gravity.z, "peak": peak]
    peak = 0
    return out
  }
}

// Apple's button that lists the speakers the phone can play to.
final class RoutePickerView: ExpoView {
  private let picker = AVRoutePickerView()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    picker.tintColor = .white
    picker.activeTintColor = .systemGreen
    picker.prioritizesVideoDevices = false
    addSubview(picker)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    picker.frame = bounds
  }
}

// A test clip, written straight from the camera's frames at their full rate.
final class ClipWriter {
  let url: URL
  private let fps: Int
  private let bitRate: Int
  private var writer: AVAssetWriter?
  private var input: AVAssetWriterInput?
  private(set) var started = false
  // the file could not be started, or stopped taking frames (the app left the screen): the clip is over
  private(set) var failed = false

  init(url: URL, fps: Int, bitRate: Int = 45_000_000) {
    self.url = url
    self.fps = fps
    self.bitRate = bitRate
  }

  func append(_ sample: CMSampleBuffer) {
    if failed { return }
    if writer == nil {
      guard let pixels = CMSampleBufferGetImageBuffer(sample) else { return }
      let width = CVPixelBufferGetWidth(pixels)
      let height = CVPixelBufferGetHeight(pixels)
      do {
        let w = try AVAssetWriter(outputURL: url, fileType: .mov)
        let settings: [String: Any] = [
          AVVideoCodecKey: AVVideoCodecType.hevc,
          AVVideoWidthKey: width,
          AVVideoHeightKey: height,
          AVVideoCompressionPropertiesKey: [
            AVVideoAverageBitRateKey: bitRate,
            AVVideoExpectedSourceFrameRateKey: max(fps, 30),
          ],
        ]
        let i = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
        i.expectsMediaDataInRealTime = true
        guard w.canAdd(i) else { failed = true; return }
        w.add(i)
        writer = w
        input = i
      } catch {
        failed = true
        return
      }
    }
    guard let w = writer, let i = input else { return }
    if !started {
      guard w.status == .unknown, w.startWriting() else { failed = true; return }
      w.startSession(atSourceTime: CMSampleBufferGetPresentationTimeStamp(sample))
      started = true
    }
    guard w.status == .writing else { failed = true; return }
    if i.isReadyForMoreMediaData { i.append(sample) }
  }

  func finish(_ done: @escaping (URL?) -> Void) {
    // a file that never started, or that stopped taking frames, is no clip: nothing more is asked of its writer
    guard let w = writer, let i = input, started, w.status == .writing else {
      try? FileManager.default.removeItem(at: url)
      done(nil)
      return
    }
    i.markAsFinished()
    let url = self.url
    w.finishWriting {
      done(w.status == .completed ? url : nil)
    }
  }
}
