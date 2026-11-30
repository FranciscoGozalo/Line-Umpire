// Runs the app's BallNet class (modules/line-umpire-camera/ios/BallNet.swift) on a Mac, with Apple's own Core ML,
// over the three test frames, as the phone would: each frame made into the camera's kind of picture (two-plane
// 4:2:0, full range), remembered, then a crop around the ball checked, then the whole picture. It prints what it
// finds and how long each prediction takes, and fails if the ball isn't where the original network put it
// (tools/ball-net/testdata/expected.json, from make_testdata.py) within 2 pixels.
//
//   swiftc -O modules/line-umpire-camera/ios/BallNet.swift tools/ball-net/swift-check/main.swift -o ballnet-check
//   ./ballnet-check modules/line-umpire-camera/ios/BallNet/BallNet.mlpackage tools/ball-net/testdata
import CoreGraphics
import CoreML
import CoreVideo
import Foundation
import ImageIO

func fail(_ s: String) -> Never {
  FileHandle.standardError.write((s + "\n").data(using: .utf8)!)
  exit(1)
}

let args = CommandLine.arguments
guard args.count >= 3 else { fail("usage: ballnet-check BallNet.mlpackage testdata-folder") }
let modelURL = URL(fileURLWithPath: args[1])
let testdata = URL(fileURLWithPath: args[2])

// A JPEG as red, green, blue, unused: 8 bits each.
func pixels(_ url: URL) -> (w: Int, h: Int, px: [UInt8]) {
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
        let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fail("cannot read \(url.path)") }
  let w = img.width, h = img.height
  var px = [UInt8](repeating: 0, count: w * h * 4)
  px.withUnsafeMutableBytes { buf in
    let ctx = CGContext(data: buf.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                        space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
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

let frames = (0..<3).map { k -> CVPixelBuffer in
  let p = pixels(testdata.appendingPathComponent("frame-\(k).jpg"))
  return cameraFrame(p.w, p.h, p.px)
}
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
  print(line)
  if d > 2 || abs(s.confidence - w[2]) > 0.1 { problems.append(line) }
}

func median(_ xs: [Double]) -> Double { let s = xs.sorted(); return s.isEmpty ? 0 : s[s.count / 2] }

for units in ["all", "cpuAndNeuralEngine", "cpuAndGPU", "cpu"] {
  let net = BallNet(modelURL: modelURL)
  net.configure(["spacing": 1, "units": units])  // the three test frames are already 1/30 of a second apart
  let done = DispatchSemaphore(value: 0)
  var state = BallNet.State.idle
  let t0 = Date()
  net.load { s in state = s; done.signal() }
  done.wait()
  guard state == .ready else { fail("\(units): the model didn't load: \(state)") }
  print("\n== \(units): loaded in \(String(format: "%.1f", Date().timeIntervalSince(t0))) s")
  for (k, pb) in frames.enumerated() { net.remember(pb, time: Double(k) / 30) }

  for side in [128, 96] {
    net.configure(["crop": side, "ballPixels": 4])
    let w = want("crop\(side)")
    // the same point and ball size make_testdata.py cut its crop around
    guard let u = w.e["u"] as? Double, let v = w.e["v"] as? Double, let across = w.e["across"] as? Double else {
      fail("expected.json's crop\(side) has no point")
    }
    let point = (u: u, v: v, across: across)
    guard let seen = net.check(around: [point]) else { fail("\(units): check gave nothing") }
    let win = seen.windows[0]
    print(String(format: "  crop %d: window from (%.1f, %.1f), %.0f frame pixels across", side, win.x0, win.y0, win.side))
    compare("\(units) crop \(side)", win.spots, w.spot)
    var ms: [Double] = []
    for _ in 0..<30 { _ = net.check(around: [point]); ms.append(net.lastMs) }
    _ = net.check(around: [point, point, point, point])
    var four: [Double] = []
    for _ in 0..<10 { _ = net.check(around: [point, point, point, point]); four.append(net.lastMs) }
    print(String(format: "  %d x %d: %.2f ms a crop (median of 30); four crops at once %.2f ms", side, side, median(ms), median(four)))
  }
  guard let whole = net.lookAtWholePicture() else { fail("\(units): the whole picture gave nothing") }
  compare("\(units) whole picture", whole.spots, want("whole").spot)
  var ms: [Double] = []
  for _ in 0..<10 { _ = net.lookAtWholePicture(); ms.append(net.lastMs) }
  print(String(format: "  512 x 288: %.2f ms (median of 10)", median(ms)))
}

print()
if !problems.isEmpty {
  print("DIFFERENT from the original network:\n" + problems.joined(separator: "\n"))
  exit(1)
}
print("BallNet.swift finds the ball where the original network does, with every choice of processor.")
