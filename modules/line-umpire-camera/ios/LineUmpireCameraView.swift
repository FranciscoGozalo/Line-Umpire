import AVFoundation
import CoreImage
import ExpoModulesCore
import UIKit

/* The camera on screen, and everything done with its frames: the ball finder (when calling), a still for marking
   the court, the line finder on that still, and test clips. Frames come at the camera's fastest rate for a full HD
   picture: 120 a second on the front camera, up to 240 on the back. The picture handed to the finders is upright
   and never mirrored; only the preview of the front camera is mirrored, like a selfie. */
// The live picture has a plain view of its own, whose layer is the camera's preview layer (Apple's own pattern),
// so nothing React Native does to the camera view's layer can touch it.
final class PreviewHost: UIView {
  override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
  var preview: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
}

final class LineUmpireCameraView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  let onStatus = EventDispatcher()
  let onFrames = EventDispatcher()

  private let session = AVCaptureSession()
  private let sessionQueue = DispatchQueue(label: "lineumpire.session")
  private let videoQueue = DispatchQueue(label: "lineumpire.video", qos: .userInteractive)
  private let output = AVCaptureVideoDataOutput()
  private let host = PreviewHost()
  private var preview: AVCaptureVideoPreviewLayer { host.preview }
  private let ciContext = CIContext()

  // set on the session queue, read on the video queue
  private let lock = NSLock()
  private var wanted = "front"
  private var configured: String?
  private var fps = 30
  private var fovDeg: Double = 0
  // the camera really in use: the front one when the one asked for isn't on this iPhone
  private var using: String?
  private var coordinator: NSObject?
  private var observations: [NSKeyValueObservation] = []

  // the video queue's own
  private let finder = BallFinder()
  private var detecting = false
  private var batch: [[Double]] = []
  private var stillPromise: Promise?
  private var luma: [UInt8] = []
  private var lumaW = 0
  private var lumaH = 0
  private var clip: ClipWriter?
  private var clipPromise: Promise?
  private var clipSeconds: Double = 0
  private var clipEnd: Double = .greatestFiniteMagnitude
  private var clipBitRate = 45_000_000
  private var frames = 0
  private var windowStart: Double = 0
  private var procTotal: Double = 0

  /* The ball network (BallNet.swift, docs/ball-net.md), only while JavaScript has switched it on (the `ballNet` prop,
     from src/tuning.js BALL_NET; null there and none of this runs). While calling, one frame in `spacing` is
     remembered (1/30 of a second apart, as the network learnt: every 4th at 120 a second, every 8th at 240), and the
     one before the newest is judged with its neighbours either side, on a queue of its own: the network looks at the
     hand-made finder's spots in that frame (a second opinion), and once it has the ball, where the ball should be by
     then (following it where the finder loses it). The frames the umpire asks about around a bounce it is holding
     (ballNetLook) are judged too. A check still running when the next frame is due is not waited for: that frame's
     is skipped. What the network said goes to JavaScript with the next frames (`net`), and what it costs with the
     status (`netMs`). All of it is the video queue's own, but the network's queue's work. */
  private let netQueue = DispatchQueue(label: "lineumpire.ballnet", qos: .userInitiated)
  private var net: BallNet?
  private var netOn = false
  private var netSpacing = 0        // camera frames between the three it sees; 0: the camera's rate / 30
  private var netEvery = 1          // judge one remembered frame in this many
  private var netPerFrame = 2       // places looked at in each frame judged (crops), the follower's among them
  private var netFollow = true
  private var netHistory = 8        // frames remembered (each about 3 MB): enough for the umpire's asks to find them
  private var netKept: [(t: Double, blobs: [Blob])] = []  // the frames remembered, oldest first, with the finder's spots
  private var netLastKept = -Double.greatestFiniteMagnitude
  private var netCount = 0
  private var netBusy = false
  private var netWanted: [(t: Double, u: Double, v: Double, d: Double)] = []  // the umpire's asks, not yet judged
  private var netWaiting: [(t: Double, u: Double, v: Double, d: Double)] = [] // asks ready while a check was running
  private var netFinds: [(t: Double, u: Double, v: Double)] = []              // the network's last two finds
  private var netAcross: Double = 0                                           // the ball's size there, in pixels
  private var netOut: [[String: Any]] = []
  private var netChecks = 0
  private var netSkipped = 0
  private var netMsTotal: Double = 0
  private var netCoreMsTotal: Double = 0

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black
    // clear, so that if the live picture ever fails to draw, the still the screen keeps under this view shows
    host.backgroundColor = .clear
    host.isUserInteractionEnabled = false
    host.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    host.frame = bounds
    addSubview(host)
    preview.session = session
    preview.videoGravity = .resizeAspect
    session.automaticallyConfiguresApplicationAudioSession = false
    output.alwaysDiscardsLateVideoFrames = true
    output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
    output.setSampleBufferDelegate(self, queue: videoQueue)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    host.frame = bounds
    CATransaction.commit()
    if host.superview !== self { addSubview(host) }
    sendSubviewToBack(host)
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window == nil {
      sessionQueue.async { if self.session.isRunning { self.session.stopRunning() } }
    } else {
      sessionQueue.async { self.configureIfNeeded() }
    }
  }

  // MARK: - props

  func setPosition(_ value: String) {
    let attached = window != nil
    sessionQueue.async {
      self.lock.lock()
      self.wanted = value
      self.lock.unlock()
      if attached { self.configureIfNeeded() }
    }
  }

  func setDetecting(_ on: Bool) {
    videoQueue.async {
      self.detecting = on
      if !on {
        self.batch.removeAll()
        self.netForget()
      }
    }
  }

  func setRoi(_ value: [Double]) {
    let r = value.count == 4 && value.allSatisfy({ $0.isFinite }) ? value.map { whole($0) } : nil
    videoQueue.async { self.finder.roi = r }
  }

  // Only the settings named are changed; the rest keep their values.
  // A setting that isn't a usable number is left as it was, and the others are still taken.
  func setFinder(_ value: [String: Any]) {
    var given: [String: Int] = [:]
    for key in ["cbMax", "crMin", "crMax", "yMin", "motionMin", "maxArea", "keep", "lag", "grow"] {
      if let v = number(value[key]) { given[key] = whole(v) }
    }
    let set = given
    videoQueue.async {
      let f = self.finder
      if let v = set["cbMax"] { f.cbMax = v }
      if let v = set["crMin"] { f.crMin = v }
      if let v = set["crMax"] { f.crMax = v }
      if let v = set["yMin"] { f.yMin = v }
      if let v = set["motionMin"] { f.motionMin = v }
      if let v = set["maxArea"] { f.maxArea = max(1, v) }
      if let v = set["keep"] { f.keep = max(1, min(20, v)) }
      if let v = set["lag"] { f.lag = max(1, min(12, v)) }
      if let v = set["grow"] { f.grow = v != 0 }
    }
  }

  // The ball network's switch and settings (src/tuning.js BALL_NET): on (only true switches it on), spacing (camera
  // frames between the three it sees), every (judge one remembered frame in this many), perFrame (places looked at
  // in each), follow, history (frames remembered, 3 to 16), and for BallNet itself crop (96 or 128), ballPixels,
  // threshold and units. A setting missing or out of range keeps its value. Off, the network and its frames go.
  func setBallNet(_ value: [String: Any]) {
    let on = (value["on"] as? Bool) == true
    var given: [String: Double] = [:]
    for key in ["spacing", "every", "perFrame", "history", "crop", "ballPixels", "threshold"] {
      if let v = number(value[key]) { given[key] = v }
    }
    let units = value["units"] as? String
    let follow = value["follow"] as? Bool
    let set = given
    videoQueue.async {
      guard on else {
        self.netOn = false
        self.netForget()
        self.net = nil
        return
      }
      if let v = set["spacing"] { self.netSpacing = max(0, min(16, whole(v))) }
      if let v = set["every"] { self.netEvery = max(1, min(30, whole(v))) }
      if let v = set["perFrame"] { self.netPerFrame = max(1, min(6, whole(v))) }
      if let v = set["history"] { self.netHistory = max(3, min(16, whole(v))) }
      if let f = follow { self.netFollow = f }
      // BallNet's own frames are the ones remembered here, so to it they are 1 apart
      var settings: [String: Any] = ["spacing": NSNumber(value: 1), "history": NSNumber(value: self.netHistory)]
      for key in ["crop", "ballPixels", "threshold"] { if let v = set[key] { settings[key] = NSNumber(value: v) } }
      if let u = units { settings["units"] = u }
      let n = self.net ?? BallNet()
      n.configure(settings)
      self.net = n
      self.netOn = true
      n.load()
    }
  }

  // The umpire asks about the frames around a bounce it holds for the network: [t, u, v, across] for each camera
  // frame there, where its curves put the ball and how big it looks (src/core/umpire.js asks()). Each remembered
  // frame among them is judged at the point nearest its time, as soon as the frames either side of it are kept.
  func ballNetLook(_ path: [[Double]]) {
    let points = path.filter { $0.count >= 4 && $0.allSatisfy { $0.isFinite } }.map { (t: $0[0], u: $0[1], v: $0[2], d: $0[3]) }
    guard !points.isEmpty else { return }
    videoQueue.async {
      guard self.netOn else { return }
      self.netWanted.append(contentsOf: points)
      if self.netWanted.count > 400 { self.netWanted.removeFirst(self.netWanted.count - 400) }
    }
  }

  func setClipMegabits(_ value: Double) {
    let bits = whole(max(2, min(100, value.isFinite ? value : 45)) * 1_000_000)
    videoQueue.async { self.clipBitRate = bits }
  }

  // MARK: - the camera

  private func configureIfNeeded() {
    let status = AVCaptureDevice.authorizationStatus(for: .video)
    if status == .notDetermined {
      AVCaptureDevice.requestAccess(for: .video) { _ in
        self.sessionQueue.async { self.configureIfNeeded() }
      }
      return
    }
    guard status == .authorized else {
      sendStatus(["error": "camera-denied"])
      return
    }
    lock.lock()
    let want = wanted
    let have = configured
    lock.unlock()
    if have != want { configure(want) }
    if !session.isRunning { session.startRunning() }
  }

  private func pickDevice(_ which: String) -> AVCaptureDevice? {
    switch which {
    case "back": return AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back)
    case "backWide": return AVCaptureDevice.default(.builtInUltraWideCamera, for: .video, position: .back)
    default: return AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front)
    }
  }

  // The full HD format with the most frames a second, up to maxFps.
  private func bestFormat(_ device: AVCaptureDevice, maxFps: Double) -> (AVCaptureDevice.Format, Int)? {
    var best: AVCaptureDevice.Format?
    var bestRate = 0.0
    var bestFull = false
    for format in device.formats {
      let dims = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
      guard dims.width == 1920, dims.height == 1080 else { continue }
      let sub = CMFormatDescriptionGetMediaSubType(format.formatDescription)
      let full = sub == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange
      guard full || sub == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange else { continue }
      let top = format.videoSupportedFrameRateRanges.map { $0.maxFrameRate }.max() ?? 0
      let rate = min(top, maxFps)
      if best == nil || rate > bestRate || (rate == bestRate && full && !bestFull) {
        best = format
        bestRate = rate
        bestFull = full
      }
    }
    guard let format = best, bestRate >= 30 else { return nil }
    return (format, Int(bestRate.rounded(.down)))
  }

  private func configure(_ which: String) {
    session.beginConfiguration()
    for input in session.inputs { session.removeInput(input) }
    if !session.outputs.contains(output), session.canAddOutput(output) { session.addOutput(output) }
    guard let device = pickDevice(which) ?? pickDevice("front"),
          let input = try? AVCaptureDeviceInput(device: device),
          session.canAddInput(input) else {
      session.commitConfiguration()
      sendStatus(["error": "no-camera"])
      return
    }
    session.addInput(input)
    var rate = 30
    var fov = Double(device.activeFormat.videoFieldOfView)
    if let chosen = bestFormat(device, maxFps: which == "front" ? 120 : 240) {
      let (format, r) = chosen
      do {
        try device.lockForConfiguration()
        device.activeFormat = format
        let frame = CMTime(value: 1, timescale: CMTimeScale(r))
        device.activeVideoMinFrameDuration = frame
        device.activeVideoMaxFrameDuration = frame
        if device.isExposureModeSupported(.continuousAutoExposure) { device.exposureMode = .continuousAutoExposure }
        // short exposures, so a fast ball smears less (only where the light allows)
        let cap = CMTime(value: 1, timescale: 500)
        if CMTimeCompare(cap, format.minExposureDuration) > 0 && CMTimeCompare(cap, format.maxExposureDuration) < 0 {
          device.activeMaxExposureDuration = cap
        }
        if device.isFocusModeSupported(.continuousAutoFocus) { device.focusMode = .continuousAutoFocus }
        if format.isVideoHDRSupported {
          device.automaticallyAdjustsVideoHDREnabled = false
          device.isVideoHDREnabled = false
        }
        device.unlockForConfiguration()
        rate = r
        fov = Double(format.videoFieldOfView)
      } catch {
        sendStatus(["warning": "format: \(error.localizedDescription)"])
      }
    }
    if let c = output.connection(with: .video) {
      if c.isVideoStabilizationSupported { c.preferredVideoStabilizationMode = .off }
      if c.isVideoMirroringSupported {
        c.automaticallyAdjustsVideoMirroring = false
        c.isVideoMirrored = false
      }
    }
    session.commitConfiguration()
    // a configuration change can reset the frame rate: set it again
    do {
      try device.lockForConfiguration()
      let frame = CMTime(value: 1, timescale: CMTimeScale(rate))
      device.activeVideoMinFrameDuration = frame
      device.activeVideoMaxFrameDuration = frame
      device.unlockForConfiguration()
    } catch {}
    lock.lock()
    configured = which
    using = device.position == .front ? "front" : which
    fps = rate
    fovDeg = fov
    lock.unlock()
    DispatchQueue.main.async { self.setUpRotation(device) }
  }

  // Keep the picture upright whichever way round the phone is held.
  private func setUpRotation(_ device: AVCaptureDevice) {
    observations.removeAll()
    if #available(iOS 17.0, *) {
      let c = AVCaptureDevice.RotationCoordinator(device: device, previewLayer: preview)
      coordinator = c
      applyRotation(c)
      observations.append(c.observe(\.videoRotationAngleForHorizonLevelPreview, options: [.new]) { [weak self] rc, _ in
        DispatchQueue.main.async { self?.applyRotation(rc) }
      })
      observations.append(c.observe(\.videoRotationAngleForHorizonLevelCapture, options: [.new]) { [weak self] rc, _ in
        DispatchQueue.main.async { self?.applyRotation(rc) }
      })
    } else {
      preview.connection?.videoOrientation = .landscapeRight
      sessionQueue.async { self.output.connection(with: .video)?.videoOrientation = .landscapeRight }
    }
  }

  @available(iOS 17.0, *)
  private func applyRotation(_ c: AVCaptureDevice.RotationCoordinator) {
    let p = c.videoRotationAngleForHorizonLevelPreview
    if let pc = preview.connection, pc.isVideoRotationAngleSupported(p) { pc.videoRotationAngle = p }
    let cap = c.videoRotationAngleForHorizonLevelCapture
    sessionQueue.async {
      if let oc = self.output.connection(with: .video), oc.isVideoRotationAngleSupported(cap) { oc.videoRotationAngle = cap }
    }
  }

  // With each status goes whether the live picture is really on screen (previewing, and the size it has).
  private func sendStatus(_ payload: [String: Any]) {
    DispatchQueue.main.async {
      var p = payload
      p["previewing"] = self.preview.isPreviewing && self.host.window != nil
        && self.host.bounds.width > 1 && self.host.bounds.height > 1
      p["previewW"] = Double(self.host.bounds.width)
      p["previewH"] = Double(self.host.bounds.height)
      self.onStatus(p)
    }
  }

  // MARK: - frames

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    guard let pb = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    let t = CMSampleBufferGetPresentationTimeStamp(sampleBuffer).seconds
    let w = CVPixelBufferGetWidth(pb)
    let h = CVPixelBufferGetHeight(pb)

    if let promise = stillPromise {
      stillPromise = nil
      makeStill(pb, promise: promise)
    }

    if let c = clip {
      c.append(sampleBuffer)
      if c.started && clipEnd == .greatestFiniteMagnitude { clipEnd = t + clipSeconds }
      if c.failed || t >= clipEnd { finishClip() }
    }

    let start = CACurrentMediaTime()
    if detecting {
      let blobs = finder.find(pb)
      var row: [Double] = [t, Double(blobs.count)]
      for b in blobs { row.append(b.u); row.append(b.v); row.append(b.d) }
      batch.append(row)
      if netOn, let n = net { netFrame(pb, time: t, blobs: blobs, net: n) }
      if batch.count >= 3 {
        var payload: [String: Any] = ["frames": batch, "w": w, "h": h]
        batch.removeAll(keepingCapacity: true)
        // what the network said since the last frames went (only while it is on: otherwise exactly as before)
        if !netOut.isEmpty {
          payload["net"] = netOut
          netOut.removeAll()
        }
        let sent = payload
        DispatchQueue.main.async { self.onFrames(sent) }
      }
    }
    let now = CACurrentMediaTime()
    procTotal += now - start
    frames += 1
    if windowStart == 0 { windowStart = now }
    if now - windowStart >= 1.0 {
      lock.lock()
      var info: [String: Any] = [
        "fps": fps, "measuredFps": Double(frames) / (now - windowStart), "procMs": procTotal / Double(frames) * 1000,
        "w": w, "h": h, "fov": fovDeg, "position": using ?? configured ?? wanted, "mirrored": (using ?? configured ?? wanted) == "front",
        "recording": clip != nil,
      ]
      lock.unlock()
      // the network, only while it is on: whether it is ready, and what its checks cost this last second (netMs:
      // each check, its pixels and the prediction; netCoreMs: Core ML's prediction alone), how many, and how many
      // frames went unjudged because the one before was still running
      if netOn, let n = net {
        switch n.state {
        case .idle: info["netState"] = "idle"
        case .loading: info["netState"] = "loading"
        case .ready: info["netState"] = "ready"
        case .failed(let why): info["netState"] = "failed: \(why)"
        }
        info["netMs"] = netChecks > 0 ? netMsTotal / Double(netChecks) : 0
        info["netCoreMs"] = netChecks > 0 ? netCoreMsTotal / Double(netChecks) : 0
        info["netChecks"] = netChecks
        info["netSkipped"] = netSkipped
        netChecks = 0
        netSkipped = 0
        netMsTotal = 0
        netCoreMsTotal = 0
      }
      frames = 0
      procTotal = 0
      windowStart = now
      sendStatus(info)
    }
  }

  // MARK: - the ball network

  // Everything remembered for the network goes: a pause, or the camera changing, never joins frames from either side.
  private func netForget() {
    net?.forget()
    netKept.removeAll()
    netLastKept = -Double.greatestFiniteMagnitude
    netWanted.removeAll()
    netWaiting.removeAll()
    netFinds.removeAll()
    netOut.removeAll()
  }

  // Each frame while calling with the network on (the video queue): remember one in `spacing`, and judge.
  private func netFrame(_ pb: CVPixelBuffer, time t: Double, blobs: [Blob], net n: BallNet) {
    lock.lock()
    let rate = Double(max(1, fps))
    lock.unlock()
    let spacing = netSpacing > 0 ? netSpacing : max(1, whole(rate / 30))
    let gap = Double(spacing) / rate
    guard t - netLastKept >= gap - 0.5 / rate else { return }
    netLastKept = t
    n.remember(pb, time: t)
    netKept.append((t: t, blobs: blobs))
    if netKept.count > netHistory { netKept.removeFirst(netKept.count - netHistory) }
    netCount += 1
    let k = netKept.count
    guard k >= 3 else { return }

    // a frame can be judged once the frames either side of it are kept, about `gap` apart (none dropped between)
    func even(_ i: Int) -> Bool {
      guard i >= 1, i + 1 < k else { return false }
      let before = netKept[i].t - netKept[i - 1].t
      let after = netKept[i + 1].t - netKept[i].t
      return before < 1.5 * gap && after < 1.5 * gap
    }
    // the umpire's asks: each kept frame that can be judged, at the asked point nearest its time
    let half = 0.6 / rate
    var asked: [(t: Double, u: Double, v: Double, d: Double)] = []
    if !netWanted.isEmpty {
      for i in 1..<(k - 1) where even(i) {
        let ft = netKept[i].t
        if let p = netWanted.filter({ abs($0.t - ft) <= half }).min(by: { abs($0.t - ft) < abs($1.t - ft) }) {
          asked.append((t: ft, u: p.u, v: p.v, d: p.d))
        }
      }
      // what is being looked at, or is too old to be, is no longer wanted
      let oldest = netKept[1].t - half
      netWanted.removeAll { w in w.t < oldest || asked.contains { abs($0.t - w.t) <= half } }
    }

    // every `netEvery` frames remembered: the one before the newest, at the finder's spots and where the ball should be
    let judged = netKept[k - 2]
    var places: [(u: Double, v: Double, across: Double)] = []
    let guess = netGuess(at: judged.t)
    if netCount % netEvery == 0 && even(k - 2) {
      if let g = guess { places.append((u: g.u, v: g.v, across: netAcross)) }
      var spots = judged.blobs
      if let g = guess { spots.sort { hypot($0.u - g.u, $0.v - g.v) < hypot($1.u - g.u, $1.v - g.v) } }
      for b in spots where places.count < netPerFrame {
        if places.contains(where: { hypot($0.u - b.u, $0.v - b.v) < 24 }) { continue }
        places.append((u: b.u, v: b.v, across: b.d))
      }
    }

    if netBusy {
      if !places.isEmpty { netSkipped += 1 }
      netWaiting.append(contentsOf: asked)
      return
    }
    let looks = netWaiting + asked
    netWaiting.removeAll()
    if places.isEmpty && looks.isEmpty { return }
    netBusy = true
    let at = judged.t
    let crops = places
    netQueue.async {
      var answers: [(asked: Bool, time: Double, windows: [BallNet.Window], ms: Double, coreMs: Double)] = []
      for l in looks {
        let s = CACurrentMediaTime()
        if let r = n.check(around: [(u: l.u, v: l.v, across: l.d)], at: l.t) {
          answers.append((asked: true, time: r.time, windows: r.windows, ms: (CACurrentMediaTime() - s) * 1000, coreMs: n.lastMs))
        }
      }
      if !crops.isEmpty {
        let s = CACurrentMediaTime()
        if let r = n.check(around: crops, at: at) {
          answers.append((asked: false, time: r.time, windows: r.windows, ms: (CACurrentMediaTime() - s) * 1000, coreMs: n.lastMs))
        }
      }
      let got = answers
      self.videoQueue.async {
        self.netBusy = false
        self.netTook(got, guess: guess)
      }
    }
  }

  // Where the ball should be at time t: straight on from the network's last two finds (or at its one find), if the
  // last was no more than 0.15 s before.
  private func netGuess(at t: Double) -> (u: Double, v: Double)? {
    guard netFollow, let last = netFinds.last, t > last.t, t - last.t <= 0.15 else { return nil }
    guard netFinds.count >= 2, last.t > netFinds[0].t else { return (u: last.u, v: last.v) }
    let first = netFinds[0]
    let k = (t - last.t) / (last.t - first.t)
    return (u: last.u + (last.u - first.u) * k, v: last.v + (last.v - first.v) * k)
  }

  // The network's answers (the video queue): a row for JavaScript for each frame judged, and the ball followed on.
  private func netTook(_ answers: [(asked: Bool, time: Double, windows: [BallNet.Window], ms: Double, coreMs: Double)], guess: (u: Double, v: Double)?) {
    guard netOn else { return }
    for a in answers {
      netChecks += 1
      netMsTotal += a.ms
      netCoreMsTotal += a.coreMs
      var looked: [[Double]] = []
      var spots: [(u: Double, v: Double, c: Double)] = []
      for w in a.windows {
        looked.append([w.x0, w.y0, w.side])
        for p in w.spots {
          // windows can overlap: the same ball found twice is one spot, at its surest
          if let i = spots.firstIndex(where: { hypot($0.u - p.u, $0.v - p.v) < 2 }) {
            if p.confidence > spots[i].c { spots[i] = (u: p.u, v: p.v, c: p.confidence) }
          } else {
            spots.append((u: p.u, v: p.v, c: p.confidence))
          }
        }
      }
      spots.sort { $0.c > $1.c }
      let found: [[Double]] = spots.map { [$0.u, $0.v, $0.c] }
      var row: [String: Any] = ["t": a.time, "looked": looked, "spots": found]
      if a.asked {
        row["asked"] = true
      } else if let ball = netFollowOn(a.time, spots, guess: guess) {
        row["ball"] = [ball.u, ball.v, ball.c]
      }
      netOut.append(row)
    }
    if netOut.count > 60 { netOut.removeFirst(netOut.count - 60) }
  }

  // The spot taken for the ball in a frame judged: nearest where it should be, or until the network has the ball,
  // the spot it is surest of. Kept as its latest find, with the ball's size from the finder's spot under it.
  private func netFollowOn(_ t: Double, _ spots: [(u: Double, v: Double, c: Double)], guess: (u: Double, v: Double)?) -> (u: Double, v: Double, c: Double)? {
    guard netFollow else { return nil }
    let pick: (u: Double, v: Double, c: Double)?
    if let g = guess {
      pick = spots.filter { hypot($0.u - g.u, $0.v - g.v) < 64 }.min { hypot($0.u - g.u, $0.v - g.v) < hypot($1.u - g.u, $1.v - g.v) }
    } else {
      pick = spots.first
    }
    guard let p = pick else { return nil }
    netFinds.append((t: t, u: p.u, v: p.v))
    if netFinds.count > 2 { netFinds.removeFirst(netFinds.count - 2) }
    if let kept = netKept.first(where: { abs($0.t - t) < 0.0005 }),
       let b = kept.blobs.min(by: { hypot($0.u - p.u, $0.v - p.v) < hypot($1.u - p.u, $1.v - p.v) }),
       hypot(b.u - p.u, b.v - p.v) < max(4, b.d) {
      netAcross = b.d
    }
    return p
  }

  // MARK: - still, line crossings, clips

  func takeStill(_ promise: Promise) {
    videoQueue.async {
      if let old = self.stillPromise { old.reject("E_STILL", "A newer still was asked for") }
      self.stillPromise = promise
    }
  }

  private func makeStill(_ pb: CVPixelBuffer, promise: Promise) {
    // keep the brightness plane for the line finder
    CVPixelBufferLockBaseAddress(pb, .readOnly)
    let w = CVPixelBufferGetWidthOfPlane(pb, 0)
    let h = CVPixelBufferGetHeightOfPlane(pb, 0)
    if let base = CVPixelBufferGetBaseAddressOfPlane(pb, 0)?.assumingMemoryBound(to: UInt8.self) {
      let stride = CVPixelBufferGetBytesPerRowOfPlane(pb, 0)
      var copy = [UInt8](repeating: 0, count: w * h)
      copy.withUnsafeMutableBufferPointer { dst in
        for y in 0..<h {
          (dst.baseAddress! + y * w).update(from: base + y * stride, count: w)
        }
      }
      luma = copy
      lumaW = w
      lumaH = h
    }
    CVPixelBufferUnlockBaseAddress(pb, .readOnly)

    let image = CIImage(cvPixelBuffer: pb)
    guard let cg = ciContext.createCGImage(image, from: image.extent),
          let data = UIImage(cgImage: cg).jpegData(compressionQuality: 0.85) else {
      promise.reject("E_STILL", "The camera gave no picture")
      return
    }
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("still-\(Int(Date().timeIntervalSince1970 * 1000)).jpg")
    do {
      try data.write(to: url)
      promise.resolve(["uri": url.absoluteString, "w": CVPixelBufferGetWidth(pb), "h": CVPixelBufferGetHeight(pb)])
    } catch {
      promise.reject("E_STILL", error.localizedDescription)
    }
  }

  // points: [u, v, e1u, e1v, e2u, e2v] each; answers [u, v, quality] each (quality 0: not found)
  func findCrossings(_ points: [[Double]], _ promise: Promise) {
    videoQueue.async {
      guard self.lumaW > 0 else {
        promise.reject("E_NO_STILL", "Take a still first")
        return
      }
      let finder = LineFinder(luma: self.luma, width: self.lumaW, height: self.lumaH)
      let out: [[Double]] = points.map { p in
        guard p.count >= 6 else { return [0, 0, 0] }
        if let r = finder.crossing(u: p[0], v: p[1], e1: (p[2], p[3]), e2: (p[4], p[5])) { return [r.u, r.v, r.quality] }
        return [p[0], p[1], 0]
      }
      promise.resolve(out)
    }
  }

  func startClip(seconds: Double, promise: Promise) {
    videoQueue.async {
      if self.clip != nil {
        promise.reject("E_BUSY", "Already recording")
        return
      }
      let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("clips", isDirectory: true)
      try? FileManager.default.createDirectory(at: docs, withIntermediateDirectories: true)
      let stamp = ISO8601DateFormatter().string(from: Date()).replacingOccurrences(of: ":", with: "-")
      let url = docs.appendingPathComponent("clip-\(stamp).mov")
      self.lock.lock()
      let rate = self.fps
      self.lock.unlock()
      self.clip = ClipWriter(url: url, fps: rate, bitRate: self.clipBitRate)
      self.clipPromise = promise
      self.clipSeconds = seconds.isFinite ? max(1, min(600, seconds)) : 30
      self.clipEnd = .greatestFiniteMagnitude
    }
  }

  func stopClip() {
    videoQueue.async { self.finishClip() }
  }

  private func finishClip() {
    guard let c = clip else { return }
    clip = nil
    clipEnd = .greatestFiniteMagnitude
    let promise = clipPromise
    clipPromise = nil
    c.finish { url in
      if let url = url { promise?.resolve(["uri": url.absoluteString]) } else { promise?.reject("E_CLIP", "The clip could not be saved") }
    }
  }
}
