// The app's hand-made ball finder (the JavaScript twin of BallFinderCore.swift) over raw frames:
// node hand_finder.mjs frames.yuv w h n > spots.json   (each frame: Y w*h, then Cb and Cr (w/2)*(h/2), full range)
import { openSync, readSync } from 'node:fs';
import { BallFinder, FINDER_DEFAULTS } from '../../ball-finder.mjs';

const [file, ws, hs, ns] = process.argv.slice(2);
const w = Number(ws), h = Number(hs), n = Number(ns);
const cw = w >> 1, ch = h >> 1;
const size = w * h + 2 * cw * ch;
const fd = openSync(file, 'r');
const buf = Buffer.alloc(size);
const finder = new BallFinder({ ...FINDER_DEFAULTS });
const out = [];
for (let i = 0; i < n; i++) {
  readSync(fd, buf, 0, size, i * size);
  const o = 0;
  const frame = {
    w, h, cw, ch,
    y: new Uint8Array(buf.buffer, buf.byteOffset + o, w * h),
    cb: new Uint8Array(buf.buffer, buf.byteOffset + o + w * h, cw * ch),
    cr: new Uint8Array(buf.buffer, buf.byteOffset + o + w * h + cw * ch, cw * ch),
  };
  out.push(finder.find(frame).map((s) => [s.u, s.v, s.d]));
}
process.stdout.write(JSON.stringify(out));
