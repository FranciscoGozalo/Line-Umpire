// Runs the app's ball finder (modules/line-umpire-camera/ios/BallFinderCore.swift) over frames from a file, and
// prints what it finds in each: for comparing it with its JavaScript twin (tools/finder-check.mjs).
//
//   check frames.nv12 <width> <height> [cbMax=104 crMin=104 … lag=2 grow=1 roi=x0,y0,x1,y1]
//
// The file holds frames one after another, each a brightness plane (width × height) and then a colour plane at half
// the size, blue and red side by side for each pixel.
import Foundation

let args = CommandLine.arguments
guard args.count >= 4, let w = Int(args[2]), let h = Int(args[3]) else {
  FileHandle.standardError.write("usage: check frames.nv12 width height [setting=value ...]\n".data(using: .utf8)!)
  exit(2)
}
let finder = BallFinder()
for pair in args.dropFirst(4) {
  let parts = pair.split(separator: "=", maxSplits: 1).map(String.init)
  guard parts.count == 2 else { continue }
  if parts[0] == "roi" {
    finder.roi = parts[1].split(separator: ",").compactMap { Int($0) }
    continue
  }
  guard let value = Int(parts[1]) else { continue }
  switch parts[0] {
  case "cbMax": finder.cbMax = value
  case "crMin": finder.crMin = value
  case "crMax": finder.crMax = value
  case "yMin": finder.yMin = value
  case "motionMin": finder.motionMin = value
  case "maxArea": finder.maxArea = value
  case "keep": finder.keep = value
  case "lag": finder.lag = value
  case "grow": finder.grow = value != 0
  default: break
  }
}

guard let data = FileManager.default.contents(atPath: args[1]) else {
  FileHandle.standardError.write("cannot read \(args[1])\n".data(using: .utf8)!)
  exit(1)
}
let cw = w / 2
let ch = h / 2
let size = w * h + 2 * cw * ch
let count = data.count / size
var out = ""
data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) in
  guard let base = raw.bindMemory(to: UInt8.self).baseAddress else { return }
  for n in 0..<count {
    let frame = base + n * size
    let blobs = finder.find(
      luma: frame, lumaStride: w, lumaWidth: w, lumaHeight: h,
      chroma: frame + w * h, chromaStride: 2 * cw, width: cw, height: ch
    )
    let spots = blobs.map { String(format: "%.3f,%.3f,%.3f", $0.u, $0.v, $0.d) }
    out += "\(n)" + spots.map { ";" + $0 }.joined() + "\n"
  }
}
print(out, terminator: "")
