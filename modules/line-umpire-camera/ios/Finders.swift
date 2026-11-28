import CoreVideo
import Foundation

struct Blob {
  var u: Double
  var v: Double
  var d: Double
}

/* The ball finder (version 1, no machine learning yet): a spot that is tennis-ball yellow and has just changed
   from what was there two frames ago. It works on the colour half of the picture (half the width and height of
   the full frame), inside the part of the picture around the court. */
final class BallFinder {
  // the part of the picture to search, in full-frame pixels: x0, y0, x1, y1 (nil: all of it)
  var roi: [Int]?
  // tennis-ball yellow in the camera's own colour terms (full range): low blue, middling red, bright
  var cbMax = 104
  var crMin = 104
  var crMax = 156
  var yMin = 90
  var motionMin = 14
  // the biggest spot still taken for a ball (in colour-plane pixels), and how many spots a frame may report
  var maxArea = 900
  var keep = 6

  private var prev1: [UInt8] = []
  private var prev2: [UInt8] = []
  private var mask: [UInt8] = []
  private var stack: [Int32] = []
  private var cw = 0
  private var ch = 0

  func find(_ pb: CVPixelBuffer) -> [Blob] {
    guard CVPixelBufferGetPlaneCount(pb) >= 2 else { return [] }
    CVPixelBufferLockBaseAddress(pb, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
    let yw = CVPixelBufferGetWidthOfPlane(pb, 0)
    let yh = CVPixelBufferGetHeightOfPlane(pb, 0)
    let w = CVPixelBufferGetWidthOfPlane(pb, 1)
    let h = CVPixelBufferGetHeightOfPlane(pb, 1)
    guard w > 4, h > 4,
          let yBase = CVPixelBufferGetBaseAddressOfPlane(pb, 0)?.assumingMemoryBound(to: UInt8.self),
          let cBase = CVPixelBufferGetBaseAddressOfPlane(pb, 1)?.assumingMemoryBound(to: UInt8.self) else { return [] }
    let yStride = CVPixelBufferGetBytesPerRowOfPlane(pb, 0)
    let cStride = CVPixelBufferGetBytesPerRowOfPlane(pb, 1)
    let sx = max(1, yw / w)
    let sy = max(1, yh / h)
    if w != cw || h != ch {
      cw = w
      ch = h
      prev1 = [UInt8](repeating: 0, count: w * h)
      prev2 = [UInt8](repeating: 0, count: w * h)
      mask = [UInt8](repeating: 0, count: w * h)
    }
    var x0 = 0, y0 = 0, x1 = w, y1 = h
    if let r = roi, r.count == 4 {
      x0 = max(0, r[0] / sx)
      y0 = max(0, r[1] / sy)
      x1 = min(w, r[2] / sx)
      y1 = min(h, r[3] / sy)
    }
    guard x1 > x0 + 2, y1 > y0 + 2 else { return [] }

    let cbMax = self.cbMax, crMin = self.crMin, crMax = self.crMax, yMin = self.yMin, motionMin = self.motionMin
    let maxArea = self.maxArea
    prev1.withUnsafeMutableBufferPointer { p1 in
      prev2.withUnsafeMutableBufferPointer { p2 in
        mask.withUnsafeMutableBufferPointer { m in
          for y in y0..<y1 {
            let cRow = cBase + y * cStride
            let yRow = yBase + (y * sy) * yStride
            let base = y * w
            for x in x0..<x1 {
              let i = base + x
              let luma = Int(yRow[x * sx])
              let moved = abs(luma - Int(p2[i])) >= motionMin
              p2[i] = p1[i]
              p1[i] = UInt8(luma)
              let cb = Int(cRow[2 * x])
              let cr = Int(cRow[2 * x + 1])
              m[i] = (moved && cb <= cbMax && cr >= crMin && cr <= crMax && luma >= yMin) ? 1 : 0
            }
          }
        }
      }
    }

    var blobs: [Blob] = []
    var stack = self.stack
    stack.removeAll(keepingCapacity: true)
    mask.withUnsafeMutableBufferPointer { m in
      for y in y0..<y1 {
        for x in x0..<x1 {
          let start = y * w + x
          if m[start] != 1 { continue }
          var count = 0, sumX = 0, sumY = 0
          var minX = x, maxX = x, minY = y, maxY = y
          m[start] = 2
          stack.append(Int32(start))
          while let top = stack.popLast() {
            let j = Int(top)
            let jx = j % w
            let jy = j / w
            count += 1
            sumX += jx
            sumY += jy
            if jx < minX { minX = jx }
            if jx > maxX { maxX = jx }
            if jy < minY { minY = jy }
            if jy > maxY { maxY = jy }
            if jx > x0, m[j - 1] == 1 { m[j - 1] = 2; stack.append(Int32(j - 1)) }
            if jx + 1 < x1, m[j + 1] == 1 { m[j + 1] = 2; stack.append(Int32(j + 1)) }
            if jy > y0, m[j - w] == 1 { m[j - w] = 2; stack.append(Int32(j - w)) }
            if jy + 1 < y1, m[j + w] == 1 { m[j + w] = 2; stack.append(Int32(j + w)) }
          }
          // a ball is a small spot; a moving yellow shirt is not
          if count >= 1 && count <= maxArea {
            let across = Double(min(maxX - minX + 1, maxY - minY + 1))
            blobs.append(Blob(
              u: (Double(sumX) / Double(count) + 0.5) * Double(sx),
              v: (Double(sumY) / Double(count) + 0.5) * Double(sy),
              d: across * Double(min(sx, sy))
            ))
          }
        }
      }
    }
    self.stack = stack
    blobs.sort { $0.d > $1.d }
    return Array(blobs.prefix(keep))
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
    if x < 0 || y < 0 || x >= Double(w - 1) || y >= Double(h - 1) { return nil }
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
