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
  }

  func route() -> [String: String] {
    let out = AVAudioSession.sharedInstance().currentRoute.outputs.first
    return ["name": out?.portName ?? "", "type": out?.portType.rawValue ?? ""]
  }

  func say(_ text: String, options: [String: Double] = [:]) {
    prepare()
    stop()
    let utterance = AVSpeechUtterance(string: text)
    utterance.voice = AVSpeechSynthesisVoice(language: "en-GB")
    let rate = AVSpeechUtteranceDefaultSpeechRate * 1.05 * Float(options["rate"] ?? 1)
    utterance.rate = max(AVSpeechUtteranceMinimumSpeechRate, min(AVSpeechUtteranceMaximumSpeechRate, rate))
    utterance.pitchMultiplier = Float(max(0.5, min(2, options["pitch"] ?? 1)))
    utterance.volume = Float(max(0, min(1, options["volume"] ?? 1)))
    utterance.preUtteranceDelay = 0
    synth.speak(utterance)
  }

  func stop() {
    if synth.isSpeaking { synth.stopSpeaking(at: .immediate) }
  }
}

// Recorded calls: each clip is read and made ready when it is loaded, so playing one starts at once. A new call
// cuts off whatever was being said, as an umpire's does.
final class Calls {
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
      player.prepareToPlay()
      players[name] = player
      loaded.append(name)
    }
    return loaded.sorted()
  }

  func play(_ name: String, volume: Double) -> Bool {
    guard let player = players[name] else { return false }
    Speaker.shared.stop()
    if let l = last, l !== player, l.isPlaying { l.stop() }
    player.currentTime = 0
    player.volume = Float(max(0, min(1, volume)))
    last = player
    return player.play()
  }

  func unload() {
    last?.stop()
    last = nil
    players.removeAll()
  }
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

  init(url: URL, fps: Int, bitRate: Int = 45_000_000) {
    self.url = url
    self.fps = fps
    self.bitRate = bitRate
  }

  func append(_ sample: CMSampleBuffer) {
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
        guard w.canAdd(i) else { return }
        w.add(i)
        writer = w
        input = i
      } catch {
        return
      }
    }
    guard let w = writer, let i = input else { return }
    if !started {
      guard w.startWriting() else { return }
      w.startSession(atSourceTime: CMSampleBufferGetPresentationTimeStamp(sample))
      started = true
    }
    if i.isReadyForMoreMediaData { i.append(sample) }
  }

  func finish(_ done: @escaping (URL?) -> Void) {
    guard let w = writer, let i = input, started else { done(nil); return }
    i.markAsFinished()
    let url = self.url
    w.finishWriting {
      done(w.status == .completed ? url : nil)
    }
  }
}
