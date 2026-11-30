import CoreML
import CoreVideo
import Foundation

/* BallNet: a neural network's opinion on where the ball is. The camera view (LineUmpireCameraView.swift) asks it
   only while JavaScript's switch is on (src/tuning.js BALL_NET, null: off), so a build with it changes nothing
   until it has proved itself on Francisco's court. The hand-made finder (BallFinderCore.swift) still does all the
   finding; this is a second opinion on its spots, and a follower of the ball where the finder loses it.

   The network is WASB (Tarashima et al., "Widely Applicable Strong Baseline for Sports Ball Detection and
   Tracking", BMVC 2023; MIT licence: BallNet/LICENSE-WASB.txt), with the tennis weights its authors trained on
   broadcast matches (the TrackNet dataset), converted to Core ML in float16 by tools/ball-net/convert.py:
   1.48 million weights. docs/ball-net.md says why this one, and what it did on real courts.

   It ships as one model a size, each fixed (BallNet/BallNet128, BallNet96 and BallNet288x512 .mlpackage, 2.6 MB
   each): a single model offering the three sizes to choose from (Core ML's "enumerated shapes") traps inside
   Core ML's CPU engine at its first prediction on macOS 26.7, whatever its precision, and the iPhone shares that
   engine (found on GitHub's Macs, 30 November 2026; docs/ball-net.md).

   What it takes: three frames, each red, green and blue from 0 to 1, stacked as 9 channels, oldest first, cut to
   one of the sizes it was built for: 128 x 128 or 96 x 96 (a crop) or 288 x 512 (the whole picture shrunk, as it
   was trained). What it gives: a heatmap per frame, the same size, each pixel the chance that the ball's centre is
   there. A spot is where the middle frame's map is above `threshold`, placed at the map's centre of weight there.
   It sees a ball best at about 4 of its pixels across, so a crop is shrunk to that (`ballPixels`): a far ball is
   seen at the camera's own pixels, a near one from a wider patch.

   It learnt from frames 1/30 of a second apart, so at 120 frames a second it is shown every fourth frame
   (`spacing` 4): the frame judged, and the frames 4 before and 4 after it. A frame is judged once the frame
   `spacing` after it has arrived: 33 ms later at 120 a second, well inside the time the umpire waits to see a
   bounce anyway.

   How to call it, all from one serial queue of its own (never the camera's video queue, which must not wait):
     let net = BallNet()     // finds the models (.mlmodelc, else .mlpackage) in the app's bundles
     net.load()              // compiles each package at first use (seconds, once) and keeps the result
     // every camera frame while calling (a copy of the frame, about 3 MB):
     net.remember(pixelBuffer, time: t)
     // places to look in the frame `spacing` frames ago: the hand-made finder's spots near the ball's path, or
     // where the ball should be by now, each with how big a ball would look there (from the court):
     if let seen = net.check(around: [(u: x, v: y, across: d)]) { /* seen.windows[i].spots */ }
   How often: as a second opinion, a crop or two for each frame judged; judging every fourth frame (30 a second,
   the rate it learnt at) is enough to confirm a ball, and `history` can keep the frames around a bounce so they
   are all checked before a call. Estimated 1.5 to 3 ms a 128 x 128 crop on the Neural Engine of an iPhone 15 or
   later, 1 to 2 ms at 96 x 96 (`lastMs` measures it; docs/ball-net.md has the reasoning). `lookAtWholePicture()`
   (512 x 288) is about 15 to 30 ms, and a far ball is under a pixel across at that size: not for every frame.

   What it is good for: telling the ball from the other yellow things the hand-made finder picks up, and following
   a ball it has been shown into the far half, where the hand-made finder loses it. What it is not: a line judge.
   It learnt from television, has never seen this camera's picture, and was tried on only a few amateur clips (all
   in docs/ball-net.md); so the umpire should use it to drop false candidates and to hold back any call whose
   bounce it doesn't confirm, never to make a call on its own. If in doubt, it's in.

   It builds and runs on macOS too: tools/ball-net/swift-check runs it on GitHub's Macs against Apple's own Core ML
   (.github/workflows/ball-net.yml). */
final class BallNet {
  struct Spot {
    var u: Double          // full-frame pixels
    var v: Double
    var confidence: Double // the heatmap's highest value in the spot, 0 to 1
    var mass: Double       // the heatmap summed over the spot (WASB's own score)
  }

  struct Window {
    var x0: Double         // where the window starts, full-frame pixels
    var y0: Double
    var side: Double       // how much of the frame it covers across, full-frame pixels
    var spots: [Spot]      // biggest mass first
  }

  enum State: Equatable { case idle, loading, ready, failed(String) }

  // one model a size: its name, and the height and width it takes
  static let models: [(name: String, h: Int, w: Int)] = [("BallNet128", 128, 128), ("BallNet96", 96, 96),
                                                          ("BallNet288x512", 288, 512)]
  // a new model gets a new version here, so a phone never keeps using an old compiled copy
  static let modelVersion = "wasb-tennis-2"

  // MARK: settings (JavaScript sends them through configure)

  /// frames between the three the network sees: 4 at 120 a second, 8 at 240, 2 at 60 (1/30 of a second apart)
  private(set) var spacing = 4
  /// frames kept: at least 2 x spacing + 1; more lets a frame further back be judged (check's framesAgo)
  private(set) var history = 9
  /// a crop's side in the network's pixels: 128 or 96 (the model's sizes)
  private(set) var crop = 128
  /// how many network pixels across the ball should be: a crop is shrunk until it is about this (see check)
  private(set) var ballPixels = 4.0
  /// a heatmap pixel above this is part of a spot (WASB's own threshold)
  private(set) var threshold: Float = 0.5
  /// which processors may run it; .all lets Core ML use the Neural Engine. Takes effect at load.
  private(set) var computeUnits: MLComputeUnits = .all

  /// how long the last prediction took, ms (for the status line)
  private(set) var lastMs: Double = 0

  // MARK: state

  // `lock` guards the frames and settings, held only for copying; `busy` keeps predictions one at a time.
  private let lock = NSLock()
  private let busy = NSLock()
  private var _state: State = .idle
  var state: State { lock.lock(); defer { lock.unlock() }; return _state }
  private var loaded: [String: MLModel] = [:]  // by name
  private let modelFolder: URL?

  /// modelFolder: where the models are (BallNet128.mlpackage or .mlmodelc, and so on); nil looks for them in the
  /// app's bundles.
  init(modelFolder: URL? = nil) {
    self.modelFolder = modelFolder
  }

  /// Settings from JavaScript: spacing and history (frames), crop (96 or 128), ballPixels (2 to 12), threshold
  /// (0 to 1), units ("all", "cpu", "cpuAndGPU", "cpuAndNeuralEngine"). Anything missing, or not a number in range,
  /// is left as it was.
  func configure(_ s: [String: Any]) {
    lock.lock(); defer { lock.unlock() }
    if let v = s["spacing"] as? NSNumber, (1...16).contains(v.intValue) { spacing = v.intValue }
    if let v = s["history"] as? NSNumber, (1...64).contains(v.intValue) { history = v.intValue }
    history = max(history, 2 * spacing + 1)
    if let v = s["crop"] as? NSNumber, [96, 128].contains(v.intValue) { crop = v.intValue }
    if let v = s["ballPixels"] as? NSNumber, v.doubleValue >= 2, v.doubleValue <= 12 { ballPixels = v.doubleValue }
    if let v = s["threshold"] as? NSNumber, v.doubleValue > 0, v.doubleValue < 1 { threshold = v.floatValue }
    if let u = s["units"] as? String {
      switch u {
      case "cpu": computeUnits = .cpuOnly
      case "cpuAndGPU": computeUnits = .cpuAndGPU
      case "cpuAndNeuralEngine": computeUnits = .cpuAndNeuralEngine
      default: computeUnits = .all
      }
    }
  }

  // MARK: loading

  /// Starts loading in the background; does nothing if loading or loaded. Every model found is loaded; a size whose
  /// model isn't there is simply not offered (check or lookAtWholePicture then answer nil). `done` is called on a
  /// background thread with the state reached: ready if any model loaded.
  func load(_ done: ((State) -> Void)? = nil) {
    lock.lock()
    if _state == .loading || _state == .ready { let s = _state; lock.unlock(); done?(s); return }
    _state = .loading
    let units = computeUnits
    lock.unlock()
    Task.detached(priority: .utility) { [self] in
      var got: [String: MLModel] = [:]
      var problems: [String] = []
      for m in BallNet.models {
        do {
          guard let url = try await self.compiledModelURL(m.name) else { continue }
          let config = MLModelConfiguration()
          config.computeUnits = units
          got[m.name] = try await MLModel.load(contentsOf: url, configuration: config)
        } catch {
          problems.append("\(m.name): \(error.localizedDescription)")
        }
      }
      let result: State = got.isEmpty
        ? .failed(problems.isEmpty ? "The ball network isn't in this build." : problems.joined(separator: "; "))
        : .ready
      self.lock.lock(); self.loaded = got; self._state = result; self.lock.unlock()
      done?(result)
    }
  }

  private static func find(_ name: String, in bundle: Bundle) -> URL? {
    if let u = bundle.url(forResource: name, withExtension: "mlmodelc") { return u }
    if let u = bundle.url(forResource: name, withExtension: "mlpackage") { return u }
    // shipped in a resource bundle of its own (the podspec's resource_bundles)
    if let b = bundle.url(forResource: "LineUmpireBallNet", withExtension: "bundle"), let inner = Bundle(url: b) {
      return find(name, in: inner)
    }
    return nil
  }

  // A model ready to load (nil if it isn't there): as it is if Xcode compiled it; else compiled here once and kept
  // in Application Support under its version, so later launches load it at once.
  private func compiledModelURL(_ name: String) async throws -> URL? {
    let fm = FileManager.default
    var source: URL?
    if let folder = modelFolder {
      source = [folder.appendingPathComponent("\(name).mlmodelc"), folder.appendingPathComponent("\(name).mlpackage")]
        .first { fm.fileExists(atPath: $0.path) }
    } else {
      for b in [Bundle.main, Bundle(for: BallNet.self)] + Bundle.allBundles + Bundle.allFrameworks {
        if let u = BallNet.find(name, in: b) { source = u; break }
      }
    }
    guard let src = source else { return nil }
    if src.pathExtension == "mlmodelc" { return src }
    let support = try fm.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      .appendingPathComponent("BallNet", isDirectory: true)
    try fm.createDirectory(at: support, withIntermediateDirectories: true)
    let kept = support.appendingPathComponent("\(name)-\(BallNet.modelVersion)-\(BallNet.stamp(src)).mlmodelc")
    if fm.fileExists(atPath: kept.appendingPathComponent("coremldata.bin").path) { return kept }
    let compiled = try await MLModel.compileModel(at: src)
    // this model's older copies go (the other sizes' stay)
    let olds = ((try? fm.contentsOfDirectory(at: support, includingPropertiesForKeys: nil)) ?? [])
      .filter { $0.lastPathComponent.hasPrefix("\(name)-") }
    for old in olds { try? fm.removeItem(at: old) }
    try fm.moveItem(at: compiled, to: kept)
    return kept
  }

  // A short fingerprint of the package: its manifest names the files of each conversion uniquely.
  private static func stamp(_ package: URL) -> String {
    guard let data = FileManager.default.contents(atPath: package.appendingPathComponent("Manifest.json").path) else { return "0" }
    var h: UInt64 = 0xcbf29ce484222325
    for b in data { h = (h ^ UInt64(b)) &* 0x100000001b3 }
    return String(h, radix: 16)
  }

  // MARK: frames

  // A copy of one camera frame: brightness at full size, colour (blue and red side by side) at half each way.
  private final class Frame {
    var time = 0.0
    var w = 0, h = 0, cw = 0, ch = 0
    var y: [UInt8] = []
    var c: [UInt8] = []
    var videoRange = false
    var bt709 = true
  }
  private var ring: [Frame] = []
  private var newest = -1   // the newest frame's place in the ring
  private var count = 0     // frames remembered since the ring was made

  /// Keeps a copy of the frame (the camera's two-plane 4:2:0 kind, full or video range). Call it for every frame
  /// while the net may be asked; the last `history` are kept.
  func remember(_ pb: CVPixelBuffer, time: Double) {
    let fmt = CVPixelBufferGetPixelFormatType(pb)
    guard CVPixelBufferGetPlaneCount(pb) >= 2,
          fmt == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange || fmt == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
    else { return }
    lock.lock(); defer { lock.unlock() }
    if ring.count != history { ring = (0..<history).map { _ in Frame() }; newest = -1; count = 0 }
    let slot = (newest + 1) % history
    let f = ring[slot]
    CVPixelBufferLockBaseAddress(pb, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
    guard let yb = CVPixelBufferGetBaseAddressOfPlane(pb, 0)?.assumingMemoryBound(to: UInt8.self),
          let cb = CVPixelBufferGetBaseAddressOfPlane(pb, 1)?.assumingMemoryBound(to: UInt8.self) else { return }
    f.w = CVPixelBufferGetWidthOfPlane(pb, 0)
    f.h = CVPixelBufferGetHeightOfPlane(pb, 0)
    f.cw = CVPixelBufferGetWidthOfPlane(pb, 1)
    f.ch = CVPixelBufferGetHeightOfPlane(pb, 1)
    let ys = CVPixelBufferGetBytesPerRowOfPlane(pb, 0)
    let cs = CVPixelBufferGetBytesPerRowOfPlane(pb, 1)
    if f.y.count != f.w * f.h { f.y = [UInt8](repeating: 0, count: f.w * f.h) }
    if f.c.count != 2 * f.cw * f.ch { f.c = [UInt8](repeating: 0, count: 2 * f.cw * f.ch) }
    let (w, h, cw, ch) = (f.w, f.h, f.cw, f.ch)
    f.y.withUnsafeMutableBufferPointer { d in
      for r in 0..<h { memcpy(d.baseAddress! + r * w, yb + r * ys, w) }
    }
    f.c.withUnsafeMutableBufferPointer { d in
      for r in 0..<ch { memcpy(d.baseAddress! + r * 2 * cw, cb + r * cs, 2 * cw) }
    }
    f.videoRange = fmt == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
    if let m = CVBufferCopyAttachment(pb, kCVImageBufferYCbCrMatrixKey, nil) as? String {
      f.bt709 = m != (kCVImageBufferYCbCrMatrix_ITU_R_601_4 as String)
    } else {
      f.bt709 = h >= 720
    }
    f.time = time
    newest = slot
    count += 1
  }

  /// Lets go of every frame remembered (calling paused, or the camera changed), so that a frame from before is
  /// never judged beside one from after. The next frame remembered starts afresh.
  func forget() {
    lock.lock(); defer { lock.unlock() }
    ring = []
    newest = -1
    count = 0
  }

  // How many frames before the newest the one remembered at `time` is (camera times are exact, so to within half a
  // millisecond), or nil if it is no longer kept. Called with `lock` held.
  private func framesBack(at time: Double) -> Int? {
    let n = ring.count
    guard newest >= 0, n > 0 else { return nil }
    for back in 0..<min(n, count) where abs(ring[((newest - back) % n + n) % n].time - time) < 0.0005 { return back }
    return nil
  }

  // The three frames the net sees when judging the frame `ago` frames before the newest, oldest first.
  // Called with `lock` held.
  private func window(ago: Int) -> [Frame]? {
    let n = ring.count
    guard newest >= 0, ago >= spacing, ago + spacing < n, count > ago + spacing else { return nil }
    let at = { (back: Int) in self.ring[((self.newest - back) % n + n) % n] }
    let frames = [at(ago + spacing), at(ago), at(ago - spacing)]
    guard frames.allSatisfy({ $0.w == frames[0].w && $0.h == frames[0].h && $0.w > 0 }) else { return nil }
    return frames
  }

  // MARK: asking the network

  /// Looks at a crop around each point and says what it saw there. Each point is in full-frame pixels of the frame
  /// judged (`framesAgo` frames before the newest remembered; nil: `spacing`, the newest it can judge), with how
  /// many frame pixels across a ball would look there (the umpire knows this from the court; 0 if not known). The
  /// crop is shrunk so that ball is about `ballPixels` across, the size the network learnt (never enlarged): a far
  /// ball is seen at the camera's own pixels, a near one from a wider patch shrunk to the crop. Returns the judged
  /// frame's time and, for each point in order, the window looked at and the spots in it. nil while loading, before
  /// enough frames have been remembered, or if Core ML refused. `at`, in place of `framesAgo`: the frame remembered
  /// at that time (the camera's), wherever it now is among those kept; nil if it is no longer kept.
  func check(around points: [(u: Double, v: Double, across: Double)], framesAgo: Int? = nil, at time: Double? = nil) -> (time: Double, windows: [Window])? {
    lock.lock()
    var ago = framesAgo ?? spacing
    if let t = time {
      guard let back = framesBack(at: t) else { lock.unlock(); return nil }
      ago = back
    }
    guard let m = loaded["BallNet\(crop)"], !points.isEmpty, let frames = window(ago: ago) else { lock.unlock(); return nil }
    let s = crop, t = threshold, target = ballPixels
    let fw = Double(frames[0].w), fh = Double(frames[0].h)
    var inputs: [MLFeatureProvider] = []
    var windows: [Window] = []
    var scales: [Double] = []
    for p in points {
      var scale = p.across > 0 ? min(1, target / p.across) : 1
      scale = max(scale, Double(s) / min(fw, fh), 0.2)
      let side = Double(s) / scale
      var x0 = min(max(0, p.u - side / 2), fw - side), y0 = min(max(0, p.v - side / 2), fh - side)
      if scale == 1 { x0 = x0.rounded(); y0 = y0.rounded() }
      guard let input = BallNet.tensor(frames, x0: x0, y0: y0, scale: scale, width: s, height: s) else { lock.unlock(); return nil }
      inputs.append(input)
      windows.append(Window(x0: x0, y0: y0, side: side, spots: []))
      scales.append(scale)
    }
    let time = frames[1].time
    lock.unlock()

    busy.lock(); defer { busy.unlock() }
    let start = CFAbsoluteTimeGetCurrent()
    guard let out = try? m.predictions(from: MLArrayBatchProvider(array: inputs), options: MLPredictionOptions()),
          out.count == windows.count else { return nil }
    lastMs = (CFAbsoluteTimeGetCurrent() - start) * 1000
    for i in 0..<out.count {
      guard let hm = out.features(at: i).featureValue(for: "heatmaps")?.multiArrayValue else { continue }
      windows[i].spots = BallNet.spots(hm, frame: 1, x0: windows[i].x0, y0: windows[i].y0, scale: scales[i], threshold: t)
    }
    return (time, windows)
  }

  /// The whole frame shrunk to 512 x 288, as the network was trained (a 16:9 frame only). Returns the judged
  /// frame's time (`spacing` before the newest) and its spots, in full-frame pixels.
  func lookAtWholePicture() -> (time: Double, spots: [Spot])? {
    lock.lock()
    guard let m = loaded["BallNet288x512"], let frames = window(ago: spacing) else { lock.unlock(); return nil }
    let scale = 512.0 / Double(frames[0].w)
    let t = threshold
    guard Int((Double(frames[0].h) * scale).rounded()) == 288,
          let input = BallNet.tensor(frames, x0: 0, y0: 0, scale: scale, width: 512, height: 288) else { lock.unlock(); return nil }
    let time = frames[1].time
    lock.unlock()

    busy.lock(); defer { busy.unlock() }
    let start = CFAbsoluteTimeGetCurrent()
    guard let out = try? m.prediction(from: input), let hm = out.featureValue(for: "heatmaps")?.multiArrayValue else { return nil }
    lastMs = (CFAbsoluteTimeGetCurrent() - start) * 1000
    return (time, BallNet.spots(hm, frame: 1, x0: 0, y0: 0, scale: scale, threshold: t))
  }

  // MARK: pixels in, spots out

  // The network's input: for each of the three frames, red, green and blue from 0 to 1, where network pixel (i, j)
  // is frame pixel (x0 + i / scale, y0 + j / scale): WASB's own resize, bilinear with no smoothing first. At scale 1
  // a crop is the camera's own pixels, the colour taken from the half-size plane as the camera gives it.
  private static func tensor(_ frames: [Frame], x0: Double, y0: Double, scale: Double, width: Int, height: Int) -> MLFeatureProvider? {
    guard let arr = try? MLMultiArray(shape: [1, 9, NSNumber(value: height), NSNumber(value: width)], dataType: .float32) else { return nil }
    let exact = scale == 1 && x0 == x0.rounded() && y0 == y0.rounded()
    arr.withUnsafeMutableBufferPointer(ofType: Float.self) { buf, strides in
      guard let out = buf.baseAddress, strides.count == 4 else { return }
      let cstep = strides[1], rstep = strides[2], xstep = strides[3]
      for (k, f) in frames.enumerated() {
        let r = out + (3 * k) * cstep, g = r + cstep, b = g + cstep
        // full range: Y 0 to 255, colour about 128; video range: Y 16 to 235, colour 16 to 240
        let ys: Float = f.videoRange ? 255.0 / 219.0 : 1, yo: Float = f.videoRange ? 16 : 0
        let cs: Float = f.videoRange ? 255.0 / 224.0 : 1
        let (rv, gu, gv, bu): (Float, Float, Float, Float) = f.bt709 ? (1.5748, 0.1873, 0.4681, 1.8556) : (1.402, 0.344136, 0.714136, 1.772)
        let w = f.w, h = f.h, cw = f.cw, ch = f.ch
        f.y.withUnsafeBufferPointer { Y in
          f.c.withUnsafeBufferPointer { C in
            guard let yp = Y.baseAddress, let cp = C.baseAddress else { return }
            for j in 0..<height {
              for i in 0..<width {
                let yy: Float, cb: Float, cr: Float
                if exact {
                  let sx = min(w - 1, Int(x0) + i), sy = min(h - 1, Int(y0) + j)
                  yy = Float(yp[sy * w + sx])
                  let ci = (min(ch - 1, sy >> 1) * cw + min(cw - 1, sx >> 1)) * 2
                  cb = Float(cp[ci]); cr = Float(cp[ci + 1])
                } else {
                  let sx = x0 + Double(i) / scale, sy = y0 + Double(j) / scale
                  yy = bilinear(yp, w, h, 1, 0, sx, sy)
                  let cx = sx * 0.5 - 0.25, cy = sy * 0.5 - 0.25
                  cb = bilinear(cp, cw, ch, 2, 0, cx, cy)
                  cr = bilinear(cp, cw, ch, 2, 1, cx, cy)
                }
                let L = (yy - yo) * ys, U = (cb - 128) * cs, V = (cr - 128) * cs
                let o = j * rstep + i * xstep
                r[o] = min(1, max(0, (L + rv * V) / 255))
                g[o] = min(1, max(0, (L - gu * U - gv * V) / 255))
                b[o] = min(1, max(0, (L + bu * U) / 255))
              }
            }
          }
        }
      }
    }
    return try? MLDictionaryFeatureProvider(dictionary: ["frames": MLFeatureValue(multiArray: arr)])
  }

  // One plane's value at (x, y), between its pixels; `step` and `at` pick one of interleaved values.
  private static func bilinear(_ p: UnsafePointer<UInt8>, _ w: Int, _ h: Int, _ step: Int, _ at: Int, _ x: Double, _ y: Double) -> Float {
    let xc = min(max(0, x), Double(w - 1)), yc = min(max(0, y), Double(h - 1))
    let ix = Int(xc), iy = Int(yc)
    let fx = Float(xc - Double(ix)), fy = Float(yc - Double(iy))
    let i00 = (iy * w + ix) * step + at
    let dx = ix + 1 < w ? step : 0, dy = iy + 1 < h ? w * step : 0
    let a = Float(p[i00]), b = Float(p[i00 + dx]), c = Float(p[i00 + dy]), d = Float(p[i00 + dy + dx])
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy
  }

  // Spots in one frame's heatmap: pixels above the threshold joined to each other (all eight neighbours), each
  // placed at its centre of weight, in full-frame pixels; biggest mass first.
  private static func spots(_ hm: MLMultiArray, frame k: Int, x0: Double, y0: Double, scale: Double, threshold t: Float) -> [Spot] {
    let shape = hm.shape.map { $0.intValue }
    let strides = hm.strides.map { $0.intValue }
    guard shape.count == 4, k < shape[1] else { return [] }
    let h = shape[2], w = shape[3]
    var map = [Float](repeating: 0, count: w * h)
    // read through the strides: the Neural Engine's rows can be padded
    if hm.dataType == .float32 {
      hm.withUnsafeBufferPointer(ofType: Float.self) { p in
        for j in 0..<h { for i in 0..<w { map[j * w + i] = p[k * strides[1] + j * strides[2] + i * strides[3]] } }
      }
    } else {
      for j in 0..<h { for i in 0..<w { map[j * w + i] = hm[[0, NSNumber(value: k), NSNumber(value: j), NSNumber(value: i)]].floatValue } }
    }
    var seen = [Bool](repeating: false, count: w * h)
    var stack: [Int] = []
    var found: [Spot] = []
    for start in 0..<(w * h) where map[start] > t && !seen[start] {
      seen[start] = true
      stack.append(start)
      var sum = 0.0, sx = 0.0, sy = 0.0
      var top: Float = 0
      while let q = stack.popLast() {
        let qx = q % w, qy = q / w, v = map[q]
        sum += Double(v); sx += Double(qx) * Double(v); sy += Double(qy) * Double(v); top = max(top, v)
        for dy in -1...1 {
          for dx in -1...1 where dx != 0 || dy != 0 {
            let nx = qx + dx, ny = qy + dy
            guard nx >= 0, ny >= 0, nx < w, ny < h else { continue }
            let n = ny * w + nx
            if !seen[n] && map[n] > t { seen[n] = true; stack.append(n) }
          }
        }
      }
      found.append(Spot(u: x0 + (sx / sum) / scale, v: y0 + (sy / sum) / scale, confidence: Double(top), mass: sum))
    }
    return found.sorted { $0.mass > $1.mass }
  }
}
