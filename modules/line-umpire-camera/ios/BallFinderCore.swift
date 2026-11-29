import Foundation

struct Blob {
  var u: Double
  var v: Double
  var d: Double
}

/* The ball finder (no machine learning yet): a small spot of tennis-ball yellow with movement in it. It works on
   the colour half of the picture (half the width and height of the full frame), inside the part of the picture
   around the court.

   A pixel has moved when its brightness differs from what was there `lag` frames ago. A spot starts from yellow
   pixels that moved and, with `grow`, takes in all the yellow joined to them, so it is the whole ball: a ball that
   is large in the picture or slow across it covers part of where it was a moment ago, and that part hasn't moved.
   (The first build counted only the moved pixels, and saw such a ball as slivers: too small, and off centre.)
   Yellow that doesn't move at all (a ball lying by the fence, a painted line) is never a spot.

   tools/ball-finder.mjs is this, line for line, in JavaScript, for trying settings on test clips; the two are run
   on the same frames and compared (.github/workflows/ball-finder.yml). Change one, change the other. */
final class BallFinder {
  // the part of the picture to search, in full-frame pixels: x0, y0, x1, y1 (nil: all of it)
  var roi: [Int]?
  // tennis-ball yellow in the camera's own colour terms (full range): low blue, middling red, bright
  var cbMax = 104
  var crMin = 104
  var crMax = 156
  var yMin = 90
  // how much a pixel's brightness must differ from `lag` frames ago to have moved
  var motionMin = 14
  var lag = 2
  // whether a spot takes in all the yellow joined to what moved
  var grow = true
  // the biggest spot still taken for a ball (in colour-plane pixels), and how many spots a frame may report
  var maxArea = 900
  var keep = 6

  // the last `lag` frames' brightness: before[at] is the frame `lag` frames ago, and is overwritten by this one
  private var before: [[UInt8]] = []
  private var at = 0
  private var mask: [UInt8] = []
  private var stack: [Int32] = []
  private var cw = 0
  private var ch = 0

  /* luma: the brightness plane (lumaWidth by lumaHeight, its rows lumaStride apart). chroma: the colour plane
     (width by height), blue then red for each pixel, its rows chromaStride apart. */
  func find(luma yBase: UnsafePointer<UInt8>, lumaStride yStride: Int, lumaWidth yw: Int, lumaHeight yh: Int,
            chroma cBase: UnsafePointer<UInt8>, chromaStride cStride: Int, width w: Int, height h: Int) -> [Blob] {
    guard w > 4, h > 4, yw >= w, yh >= h else { return [] }
    let sx = max(1, yw / w)
    let sy = max(1, yh / h)
    let back = max(1, min(12, lag))
    if w != cw || h != ch || before.count != back {
      cw = w
      ch = h
      before = [[UInt8]](repeating: [UInt8](repeating: 0, count: w * h), count: back)
      at = 0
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
    // in the mask: 1 yellow that moved (a spot starts there), 3 yellow that didn't (joined on only when growing),
    // 2 already part of a spot, 0 neither
    let still: UInt8 = grow ? 3 : 0
    let slot = at
    at = (at + 1) % back
    before[slot].withUnsafeMutableBufferPointer { old in
      mask.withUnsafeMutableBufferPointer { m in
        for y in y0..<y1 {
          let cRow = cBase + y * cStride
          let yRow = yBase + (y * sy) * yStride
          let base = y * w
          for x in x0..<x1 {
            let i = base + x
            let luma = Int(yRow[x * sx])
            let moved = abs(luma - Int(old[i])) >= motionMin
            old[i] = UInt8(luma)
            let cb = Int(cRow[2 * x])
            let cr = Int(cRow[2 * x + 1])
            let yellow = cb <= cbMax && cr >= crMin && cr <= crMax && luma >= yMin
            m[i] = yellow ? (moved ? 1 : still) : 0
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
            if jx > x0, m[j - 1] == 1 || m[j - 1] == 3 { m[j - 1] = 2; stack.append(Int32(j - 1)) }
            if jx + 1 < x1, m[j + 1] == 1 || m[j + 1] == 3 { m[j + 1] = 2; stack.append(Int32(j + 1)) }
            if jy > y0, m[j - w] == 1 || m[j - w] == 3 { m[j - w] = 2; stack.append(Int32(j - w)) }
            if jy + 1 < y1, m[j + w] == 1 || m[j + w] == 3 { m[j + w] = 2; stack.append(Int32(j + w)) }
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
    // biggest first; equal ones in a set order (down the picture, then across), so this and its twin keep the same
    blobs.sort { a, b in
      if a.d != b.d { return a.d > b.d }
      if a.v != b.v { return a.v < b.v }
      return a.u < b.u
    }
    return Array(blobs.prefix(max(1, keep)))
  }
}
