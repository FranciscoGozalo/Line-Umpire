// On a Mac, with Apple's own Core ML and no Python: the ball network checked two ways, for one choice of processor.
//
//   1. Core ML on the network's own test inputs (tools/ball-net/testdata/<input>-<frame>.png, exactly what the
//      original network was given): its spots must be the original's (expected.json's "network" spots, from
//      make_testdata.py with PyTorch in float32), each clear spot (peak 0.6 or more) within a pixel and its peak
//      within 0.05.
//   2. The app's own BallNet class (modules/line-umpire-camera/ios/BallNet.swift) as the phone would run it: the three
//      test frames made into the camera's kind of picture (two-plane 4:2:0, full range), remembered, a crop around
//      the ball checked, then the whole picture; the ball must be within 2 pixels of where the original put it.
//
// It says what it is about to do before it does it, unbuffered, so a crash shows where it happened.
//
//   swiftc -O modules/line-umpire-camera/ios/BallNet.swift tools/ball-net/swift-check/main.swift -o ballnet-check
//   ./ballnet-check modules/line-umpire-camera/ios/BallNet tools/ball-net/testdata [units]
// (the folder of the models: BallNet128, BallNet96 and BallNet288x512 .mlpackage)
// units: all, cpu, cpuAndGPU or cpuAndNeuralEngine (all of them one after another if left out). Exit 0: as the
// original; 1: different, or something failed.
import CoreGraphics
import CoreML
import CoreVideo
import Foundation
import ImageIO

setvbuf(stdout, nil, _IONBF, 0)

func fail(_ s: String) -> Never {
  print("FAILED: " + s)
  exit(1)
}

func say(_ s: String) { print(s) }

let args = CommandLine.arguments
guard args.count >= 3 else { fail("usage: ballnet-check models-folder testdata-folder [units]") }
let modelFolder = URL(fileURLWithPath: args[1])
// which model takes which test input
let modelFor = ["whole": "BallNet288x512", "crop128": "BallNet128", "crop96": "BallNet96"]
let testdata = URL(fileURLWithPath: args[2])
let allUnits = ["all", "cpu", "cpuAndGPU", "cpuAndNeuralEngine"]
let unitsToRun = args.count >= 4 ? [args[3]] : allUnits
guard unitsToRun.allSatisfy({ allUnits.contains($0) }) else { fail("units: one of \(allUnits.joined(separator: ", "))") }

func computeUnits(_ name: String) -> MLComputeUnits {
  switch name {
  case "cpu": return .cpuOnly
  case "cpuAndGPU": return .cpuAndGPU
  case "cpuAndNeuralEngine": return .cpuAndNeuralEngine
  default: return .all
  }
}

// A picture as red, green, blue, unused: 8 bits each, in the picture's own colour space (so nothing is converted).
func pixels(_ url: URL) -> (w: Int, h: Int, px: [UInt8]) {
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
        let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fail("cannot read \(url.path)") }
  let w = img.width, h = img.height
  var space = CGColorSpace(name: CGColorSpace.sRGB)!
  if let own = img.colorSpace, own.model == .rgb { space = own }
  var px = [UInt8](repeating: 0, count: w * h * 4)
  px.withUnsafeMutableBytes { buf in
    let ctx = CGContext(data: buf.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                        space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
  }
  return (w, h, px)
}

// The camera's kind of picture: brightness, then blue and red at half size each way (full range, BT.601).
func cameraFrame(_ w: Int, _ h: Int, _ px: [UInt8]) -> CVPixelBuffer {
  var made: CVPixelBuffer?
  let attrs = [kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()] as CFDictionary
  guard CVPixelBufferCreate(nil, w, h, kCVPixelFormatType_420YpCbCr8BiPlanarFullRange, attrs, &made) == kCVReturnSuccess,
        let pb = made else { fail("cannot make a pixel buffer") }
  CVPixelBufferLockBaseAddress(pb, [])
  let yp = CVPixelBufferGetBaseAddressOfPlane(pb, 0)!.assumingMemoryBound(to: UInt8.self)
  let cp = CVPixelBufferGetBaseAddressOfPlane(pb, 1)!.assumingMemoryBound(to: UInt8.self)
  let ys = CVPixelBufferGetBytesPerRowOfPlane(pb, 0), cs = CVPixelBufferGetBytesPerRowOfPlane(pb, 1)
  func luma(_ i: Int) -> Double { 0.299 * Double(px[i]) + 0.587 * Double(px[i + 1]) + 0.114 * Double(px[i + 2]) }
  for y in 0..<h {
    for x in 0..<w { yp[y * ys + x] = UInt8(max(0, min(255, luma((y * w + x) * 4).rounded()))) }
  }
  for y in 0..<(h / 2) {
    for x in 0..<(w / 2) {
      var cb = 0.0, cr = 0.0
      for (dx, dy) in [(0, 0), (1, 0), (0, 1), (1, 1)] {
        let i = ((2 * y + dy) * w + 2 * x + dx) * 4
        let l = luma(i)
        cb += 128 + (Double(px[i + 2]) - l) * 0.564
        cr += 128 + (Double(px[i]) - l) * 0.713
      }
      cp[y * cs + 2 * x] = UInt8(max(0, min(255, (cb / 4).rounded())))
      cp[y * cs + 2 * x + 1] = UInt8(max(0, min(255, (cr / 4).rounded())))
    }
  }
  CVPixelBufferUnlockBaseAddress(pb, [])
  CVBufferSetAttachment(pb, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_601_4, .shouldPropagate)
  return pb
}

say("reading expected.json")
guard let expectedData = FileManager.default.contents(atPath: testdata.appendingPathComponent("expected.json").path),
      let expected = try? JSONSerialization.jsonObject(with: expectedData) as? [String: [String: Any]] else {
  fail("cannot read expected.json")
}
func want(_ name: String) -> (e: [String: Any], spot: [Double]) {
  guard let e = expected[name], let spots = e["spots"] as? [[Double]], let first = spots.first else {
    fail("expected.json has no \(name)")
  }
  return (e, first)
}

var problems: [String] = []
func compare(_ label: String, _ got: [BallNet.Spot], _ w: [Double]) {
  guard let s = got.first else { problems.append("\(label): no spot, expected one at (\(w[0]), \(w[1]))"); return }
  let d = hypot(s.u - w[0], s.v - w[1])
  let line = String(format: "%@: ball at (%.2f, %.2f) confidence %.3f; the original network: (%.2f, %.2f) %.3f; %.2f px apart",
                    label, s.u, s.v, s.confidence, w[0], w[1], w[2], d)
  say("  " + line)
  if d > 2 || abs(s.confidence - w[2]) > 0.1 { problems.append(line) }
}

func median(_ xs: [Double]) -> Double { let s = xs.sorted(); return s.isEmpty ? 0 : s[s.count / 2] }

// Spots in a heatmap (pixels above 0.5 joined, eight neighbours, each at its centre of weight), as
// make_testdata.py finds them: (x, y, peak), biggest mass first.
func heatSpots(_ map: [Float], _ w: Int, _ h: Int) -> [(x: Double, y: Double, peak: Double)] {
  var seen = [Bool](repeating: false, count: w * h)
  var found: [(x: Double, y: Double, peak: Double, mass: Double)] = []
  for start in 0..<(w * h) where map[start] > 0.5 && !seen[start] {
    seen[start] = true
    var stack = [start]
    var sum = 0.0, sx = 0.0, sy = 0.0, top = 0.0
    while let q = stack.popLast() {
      let v = Double(map[q]), qx = q % w, qy = q / w
      sum += v; sx += Double(qx) * v; sy += Double(qy) * v; top = max(top, v)
      for dy in -1...1 {
        for dx in -1...1 where dx != 0 || dy != 0 {
          let nx = qx + dx, ny = qy + dy
          guard nx >= 0, ny >= 0, nx < w, ny < h else { continue }
          let n = ny * w + nx
          if !seen[n] && map[n] > 0.5 { seen[n] = true; stack.append(n) }
        }
      }
    }
    found.append((x: sx / sum, y: sy / sum, peak: top, mass: sum))
  }
  return found.sorted { $0.mass > $1.mass }.map { (x: $0.x, y: $0.y, peak: $0.peak) }
}

// Each model compiled once, as the phone does at first use.
final class Compiled { var result: Result<URL, Error>? }
func compileOnce(_ name: String) -> URL {
  let package = modelFolder.appendingPathComponent("\(name).mlpackage")
  say("compiling \(name) with Core ML (MLModel.compileModel)")
  let done = DispatchSemaphore(value: 0)
  let box = Compiled()
  Task.detached {
    do { box.result = .success(try await MLModel.compileModel(at: package)) } catch { box.result = .failure(error) }
    done.signal()
  }
  done.wait()
  switch box.result {
  case .success(let url)?: say("  compiled to \(url.path)"); return url
  case .failure(let e)?: fail("compiling \(name): \(e)")
  case nil: fail("compiling \(name): no result")
  }
}
var compiled: [String: URL] = [:]
for name in Set(modelFor.values).sorted() { compiled[name] = compileOnce(name) }

for units in unitsToRun {
  say("\n== \(units)")

  // 1. Core ML on the network's own inputs
  let config = MLModelConfiguration()
  config.computeUnits = computeUnits(units)
  let inputNames: [String] = (try? JSONSerialization.jsonObject(with: Data(contentsOf: testdata.appendingPathComponent("inputs.json")))
    as? [String]) ?? []
  for name in inputNames {
    guard let modelName = modelFor[name], let modelURL = compiled[modelName] else { fail("no model for \(name)") }
    say("loading \(modelName) for \(units)")
    let model: MLModel
    do { model = try MLModel(contentsOf: modelURL, configuration: config) } catch { fail("\(units): loading \(modelName): \(error)") }
    say("reading the \(name) input (\(name)-0.png to \(name)-2.png)")
    let frames = (0..<3).map { pixels(testdata.appendingPathComponent("\(name)-\($0).png")) }
    let w = frames[0].w, h = frames[0].h
    guard let arr = try? MLMultiArray(shape: [1, 9, NSNumber(value: h), NSNumber(value: w)], dataType: .float32) else {
      fail("cannot make the input")
    }
    arr.withUnsafeMutableBufferPointer(ofType: Float.self) { buf, strides in
      for (k, f) in frames.enumerated() {
        for c in 0..<3 {
          for y in 0..<h {
            for x in 0..<w {
              buf[(3 * k + c) * strides[1] + y * strides[2] + x * strides[3]] = Float(f.px[(y * w + x) * 4 + c]) / 255
            }
          }
        }
      }
    }
    guard let input = try? MLDictionaryFeatureProvider(dictionary: ["frames": MLFeatureValue(multiArray: arr)]) else {
      fail("cannot make the input")
    }
    say("predicting on \(name) (\(w) x \(h)) with \(units)")
    let out: MLFeatureProvider
    do { out = try model.prediction(from: input) } catch { fail("\(units) \(name): prediction: \(error)") }
    guard let hm = out.featureValue(for: "heatmaps")?.multiArrayValue else { fail("\(units) \(name): no heatmaps") }
    let strides = hm.strides.map { $0.intValue }
    let want = (expected[name]?["network"] as? [[[Double]]]) ?? []
    for k in 0..<3 {
      var map = [Float](repeating: 0, count: w * h)
      if hm.dataType == .float32 {
        hm.withUnsafeBufferPointer(ofType: Float.self) { p in
          for y in 0..<h { for x in 0..<w { map[y * w + x] = p[k * strides[1] + y * strides[2] + x * strides[3]] } }
        }
      } else {
        for y in 0..<h { for x in 0..<w { map[y * w + x] = hm[[0, NSNumber(value: k), NSNumber(value: y), NSNumber(value: x)]].floatValue } }
      }
      let got = heatSpots(map, w, h).filter { $0.peak >= 0.6 }
      let orig = (k < want.count ? want[k] : []).filter { $0.count >= 3 && $0[2] >= 0.6 }
      let fmt = { (s: [(x: Double, y: Double, peak: Double)]) in
        s.map { String(format: "(%.2f, %.2f) peak %.3f", $0.x, $0.y, $0.peak) }.joined(separator: "; ") }
      say("  frame \(k): Core ML \(fmt(got).isEmpty ? "no spot" : fmt(got)); the original \(fmt(orig.map { (x: $0[0], y: $0[1], peak: $0[2]) }))")
      if got.count != orig.count || zip(got, orig).contains(where: { hypot($0.x - $1[0], $0.y - $1[1]) > 1 || abs($0.peak - $1[2]) > 0.05 }) {
        problems.append("\(units) \(name) frame \(k): Core ML's spots differ from the original's")
      }
    }
    say("timing \(name) with \(units)")
    var ms: [Double] = []
    for _ in 0..<20 {
      let t = CFAbsoluteTimeGetCurrent()
      _ = try? model.prediction(from: input)
      ms.append((CFAbsoluteTimeGetCurrent() - t) * 1000)
    }
    say(String(format: "  %d x %d: %.2f ms a prediction (median of 20)", w, h, median(ms)))
  }

  // 2. The app's own class, as the phone would run it
  say("loading BallNet (the app's class) for \(units)")
  let net = BallNet(modelFolder: modelFolder)  // the packages: BallNet compiles them and keeps them, as on the phone
  net.configure(["spacing": 1, "units": units])  // the three test frames are already 1/30 of a second apart
  let done = DispatchSemaphore(value: 0)
  var state = BallNet.State.idle
  net.load { s in state = s; done.signal() }
  done.wait()
  guard state == .ready else { fail("\(units): BallNet didn't load: \(state)") }
  say("making the three test frames into camera frames and remembering them")
  for k in 0..<3 {
    let p = pixels(testdata.appendingPathComponent("frame-\(k).jpg"))
    net.remember(cameraFrame(p.w, p.h, p.px), time: Double(k) / 30)
  }
  for side in [128, 96] {
    net.configure(["crop": side, "ballPixels": 4])
    let w = want("crop\(side)")
    // the same point and ball size make_testdata.py cut its crop around
    guard let u = w.e["u"] as? Double, let v = w.e["v"] as? Double, let across = w.e["across"] as? Double else {
      fail("expected.json's crop\(side) has no point")
    }
    let point = (u: u, v: v, across: across)
    say("BallNet.check around the ball, \(side) x \(side)")
    guard let seen = net.check(around: [point]) else { fail("\(units): check gave nothing") }
    let win = seen.windows[0]
    say(String(format: "  window from (%.1f, %.1f), %.0f frame pixels across", win.x0, win.y0, win.side))
    compare("\(units) crop \(side)", win.spots, w.spot)
    var ms: [Double] = []
    for _ in 0..<30 { _ = net.check(around: [point]); ms.append(net.lastMs) }
    var four: [Double] = []
    for _ in 0..<10 { _ = net.check(around: [point, point, point, point]); four.append(net.lastMs) }
    say(String(format: "  %d x %d: %.2f ms a crop (median of 30); four crops at once %.2f ms", side, side, median(ms), median(four)))
  }
  say("BallNet.lookAtWholePicture")
  guard let whole = net.lookAtWholePicture() else { fail("\(units): the whole picture gave nothing") }
  compare("\(units) whole picture", whole.spots, want("whole").spot)
  var ms: [Double] = []
  for _ in 0..<10 { _ = net.lookAtWholePicture(); ms.append(net.lastMs) }
  say(String(format: "  512 x 288: %.2f ms (median of 10)", median(ms)))
}

say("")
if !problems.isEmpty {
  say("DIFFERENT from the original network:\n" + problems.joined(separator: "\n"))
  exit(1)
}
say("Core ML and BallNet.swift give the original network's answers with \(unitsToRun.joined(separator: ", ")).")
