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
      if !on { self.batch.removeAll() }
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
      if batch.count >= 3 {
        let rows = batch
        batch.removeAll(keepingCapacity: true)
        DispatchQueue.main.async { self.onFrames(["frames": rows, "w": w, "h": h]) }
      }
    }
    let now = CACurrentMediaTime()
    procTotal += now - start
    frames += 1
    if windowStart == 0 { windowStart = now }
    if now - windowStart >= 1.0 {
      lock.lock()
      let info: [String: Any] = [
        "fps": fps, "measuredFps": Double(frames) / (now - windowStart), "procMs": procTotal / Double(frames) * 1000,
        "w": w, "h": h, "fov": fovDeg, "position": using ?? configured ?? wanted, "mirrored": (using ?? configured ?? wanted) == "front",
        "recording": clip != nil,
      ]
      lock.unlock()
      frames = 0
      procTotal = 0
      windowStart = now
      sendStatus(info)
    }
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
