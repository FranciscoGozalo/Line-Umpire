import CoreVideo
import Foundation

// The ball finder itself is in BallFinderCore.swift (it needs nothing of the camera's, so it can be run and checked
// on its own). Here it is handed a frame as the camera delivers it: brightness, and colour at half the size.
extension BallFinder {
  func find(_ pb: CVPixelBuffer) -> [Blob] {
    guard CVPixelBufferGetPlaneCount(pb) >= 2 else { return [] }
    CVPixelBufferLockBaseAddress(pb, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
    guard let yBase = CVPixelBufferGetBaseAddressOfPlane(pb, 0)?.assumingMemoryBound(to: UInt8.self),
          let cBase = CVPixelBufferGetBaseAddressOfPlane(pb, 1)?.assumingMemoryBound(to: UInt8.self) else { return [] }
    return find(
      luma: yBase,
      lumaStride: CVPixelBufferGetBytesPerRowOfPlane(pb, 0),
      lumaWidth: CVPixelBufferGetWidthOfPlane(pb, 0),
      lumaHeight: CVPixelBufferGetHeightOfPlane(pb, 0),
      chroma: cBase,
      chromaStride: CVPixelBufferGetBytesPerRowOfPlane(pb, 1),
      width: CVPixelBufferGetWidthOfPlane(pb, 1),
      height: CVPixelBufferGetHeightOfPlane(pb, 1)
    )
  }
}

/* The line finder: near where a crossing of two painted lines is expected, it finds each line's centre every few
   pixels along it, fits a straight line through those, and crosses the two lines. That pins the crossing down to a
   fraction of a pixel, far better than a finger can. It works on the brightness of one still frame. */
final class LineFinder {
  private let luma: [UInt8]
  private let w: Int
  private let h: Int

  init(luma: [UInt8], width: Int, height: Int) {
    self.luma = luma
    self.w = width
    self.h = height
  }

  private func sample(_ x: Double, _ y: Double) -> Double? {
    // written so that a number that isn't one (NaN) is turned away too
    guard x >= 0, y >= 0, x < Double(w - 1), y < Double(h - 1) else { return nil }
    let ix = Int(x), iy = Int(y)
    let fx = x - Double(ix), fy = y - Double(iy)
    let i = iy * w + ix
    let a = Double(luma[i]), b = Double(luma[i + 1]), c = Double(luma[i + w]), d = Double(luma[i + w + 1])
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy
  }

  // A straight line through the centre of the painted line that runs through (u, v) along direction e.
  private func fitLine(_ u: Double, _ v: Double, _ e: (Double, Double)) -> (px: Double, py: Double, dx: Double, dy: Double, n: Int)? {
    let nx = -e.1, ny = e.0
    var pts: [(Double, Double)] = []
    var k = -44.0
    while k <= 44.0 {
      defer { k += 2.0 }
      if abs(k) < 7 { continue }
      let cx = u + k * e.0, cy = v + k * e.1
      var prof: [Double] = []
      prof.reserveCapacity(25)
      var inside = true
      for j in -12...12 {
        guard let s = sample(cx + Double(j) * nx, cy + Double(j) * ny) else { inside = false; break }
        prof.append(s)
      }
      guard inside, let lo = prof.min(), let hi = prof.max(), hi - lo >= 10 else { continue }
      let thr = lo + 0.5 * (hi - lo)
      var sw = 0.0, sj = 0.0
      for (idx, val) in prof.enumerated() where val > thr {
        let wt = val - thr
        sw += wt
        sj += wt * Double(idx - 12)
      }
      if sw <= 0 { continue }
      let off = sj / sw
      pts.append((cx + off * nx, cy + off * ny))
    }
    var keep = pts
    for _ in 0..<2 {
      guard keep.count >= 4 else { return nil }
      let mx = keep.map { $0.0 }.reduce(0, +) / Double(keep.count)
      let my = keep.map { $0.1 }.reduce(0, +) / Double(keep.count)
      var sxx = 0.0, sxy = 0.0, syy = 0.0
      for p in keep { let dx = p.0 - mx, dy = p.1 - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy }
      let angle = 0.5 * atan2(2 * sxy, sxx - syy)
      let dx = cos(angle), dy = sin(angle)
      let dist: ((Double, Double)) -> Double = { p in abs(-(p.0 - mx) * dy + (p.1 - my) * dx) }
      let next = keep.filter { dist($0) < 1.5 }
      if next.count == keep.count || next.count < 4 { return (mx, my, dx, dy, keep.count) }
      keep = next
    }
    guard keep.count >= 4 else { return nil }
    let mx = keep.map { $0.0 }.reduce(0, +) / Double(keep.count)
    let my = keep.map { $0.1 }.reduce(0, +) / Double(keep.count)
    var sxx = 0.0, sxy = 0.0, syy = 0.0
    for p in keep { let dx = p.0 - mx, dy = p.1 - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy }
    let angle = 0.5 * atan2(2 * sxy, sxx - syy)
    return (mx, my, cos(angle), sin(angle), keep.count)
  }

  // The crossing near (u, v) of the two lines running along e1 and e2, or nil if it can't be found.
  func crossing(u: Double, v: Double, e1: (Double, Double), e2: (Double, Double)) -> (u: Double, v: Double, quality: Double)? {
    guard let a = fitLine(u, v, e1), let b = fitLine(u, v, e2) else { return nil }
    // a.p + s * a.d = b.p + t * b.d
    let det = a.dx * (-b.dy) - a.dy * (-b.dx)
    if abs(det) < 0.05 { return nil }
    let rx = b.px - a.px, ry = b.py - a.py
    let s = (rx * (-b.dy) - ry * (-b.dx)) / det
    let cx = a.px + s * a.dx, cy = a.py + s * a.dy
    if hypot(cx - u, cy - v) > 30 { return nil }
    return (cx, cy, Double(min(a.n, b.n)))
  }
}
