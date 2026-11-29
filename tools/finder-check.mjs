/* The app's ball finder is written twice: in Swift for the phone (modules/line-umpire-camera/ios/BallFinderCore.swift)
   and in JavaScript for trying settings on test clips here (tools/ball-finder.mjs). This checks that the two agree,
   on a Mac with the Swift compiler (.github/workflows/ball-finder.yml runs it on one of GitHub's).

     node tools/finder-check.mjs make <folder>       frames to look at (frames.nv12), the settings to try (cases.txt),
                                                      and what the JavaScript finds for each (js-<case>.txt)
     node tools/finder-check.mjs compare <folder>     each swift-<case>.txt against js-<case>.txt

   Between the two, on the Mac:  swiftc -O BallFinderCore.swift tools/swift-check/main.swift -o check, then for
   each line of cases.txt:  ./check frames.nv12 640 360 <settings> > swift-<case>.txt */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BallFinder, toYCbCr } from './ball-finder.mjs';

const W = 640;
const H = 360;
const N = 90;
const CASES = [
  ['as-built', ''],
  ['first-build', 'grow=0'],
  ['four-back', 'lag=4'],
  ['eight-back-moved-only', 'lag=8 grow=0'],
  ['other-colours', 'cbMax=110 crMin=100 crMax=160 yMin=70 motionMin=8'],
  ['small-spots-two-kept', 'maxArea=60 keep=2'],
  ['left-half', 'roi=0,0,320,360'],
];

function frames() {
  const cw = W / 2;
  const ch = H / 2;
  const court = toYCbCr(47, 110, 150);
  const ball = toYCbCr(214, 236, 82);
  const dull = toYCbCr(170, 190, 70);
  const white = toYCbCr(238, 238, 238);
  const green = toYCbCr(46, 105, 78);
  let seed = 11;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const out = [];
  for (let n = 0; n < N; n++) {
    const y = new Uint8Array(W * H);
    const cb = new Uint8Array(cw * ch);
    const cr = new Uint8Array(cw * ch);
    const paint = (x, yy, c) => {
      if (x < 0 || yy < 0 || x >= W || yy >= H) return;
      y[yy * W + x] = c[0];
      const i = (yy >> 1) * cw + (x >> 1);
      cb[i] = c[1];
      cr[i] = c[2];
    };
    for (let yy = 0; yy < H; yy++) for (let x = 0; x < W; x++) paint(x, yy, yy < 90 ? green : court);
    for (let x = 0; x < W; x++) for (let yy = 88; yy < 92; yy++) paint(x, yy, white);
    for (let yy = 90; yy < H; yy++) for (let x = 318; x < 322; x++) paint(x, yy, white);
    const disc = (cx, cy, r, c) => {
      for (let yy = Math.floor(cy - r); yy <= Math.ceil(cy + r); yy++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + (yy - cy) ** 2 <= r * r) paint(x, yy, c);
    };
    // sensor noise in the brightness, so "has it moved" is not a clean question
    for (let i = 0; i < W * H; i++) y[i] = Math.max(0, Math.min(255, y[i] + Math.round((rnd() - 0.5) * 8)));
    disc(60, 300, 6, ball); // a ball lying still
    disc(80 + n * 6, 120 + 200 * Math.abs(Math.sin(n / 14)), 3 + 4 * Math.abs(Math.sin(n / 14)), ball); // a ball in play
    disc(500 - n * 1.5, 250, 9, ball); // a large slow ball
    disc(420 + n * 0.3, 60, 2.5, dull); // a far ball, small, slow and dull
    disc(200 + 3 * n, 330, 40, ball); // a yellow shirt walking past
    out.push({ w: W, h: H, cw, ch, y, cb, cr });
  }
  return out;
}

const line = (n, spots) => [String(n), ...spots.map((s) => `${s.u.toFixed(3)},${s.v.toFixed(3)},${s.d.toFixed(3)}`)].join(';');
// each frame's spots as numbers, in one order whichever order they were printed in
const read = (text) => text.trim().split('\n').map((l) => l.split(';').slice(1).map((s) => s.split(',').map(Number)).sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]));
// the same spots, to within the last figure printed (the two round a number ending in 5 differently)
const same = (a, b) => a.length === b.length && a.every((s, i) => s.every((v, k) => Math.abs(v - b[i][k]) < 0.0015));

const [, , what, dir] = process.argv;
if (what === 'make') {
  mkdirSync(dir, { recursive: true });
  const fs = frames();
  writeFileSync(join(dir, 'frames.nv12'), Buffer.concat(fs.map((f) => {
    const c = Buffer.alloc(f.cw * f.ch * 2);
    for (let i = 0; i < f.cw * f.ch; i++) { c[2 * i] = f.cb[i]; c[2 * i + 1] = f.cr[i]; }
    return Buffer.concat([Buffer.from(f.y), c]);
  })));
  writeFileSync(join(dir, 'cases.txt'), `${CASES.map(([name, set]) => `${name} ${set}`.trim()).join('\n')}\n`);
  for (const [name, set] of CASES) {
    const settings = {};
    let roi = null;
    for (const pair of set.split(' ').filter(Boolean)) { const [k, v] = pair.split('='); if (k === 'roi') roi = v.split(',').map(Number); else settings[k] = Number(v); }
    const finder = new BallFinder(settings);
    finder.roi = roi;
    const lines = fs.map((f, n) => line(n, finder.find(f)));
    writeFileSync(join(dir, `js-${name}.txt`), `${lines.join('\n')}\n`);
    const total = lines.reduce((k, l) => k + l.split(';').length - 1, 0);
    console.log(`${name.padEnd(24)} ${String(total).padStart(4)} spots in ${N} frames`);
  }
  console.log(`${W} ${H}`);
} else if (what === 'compare') {
  let wrong = 0;
  for (const [name] of CASES) {
    const js = read(readFileSync(join(dir, `js-${name}.txt`), 'utf8'));
    const swift = read(readFileSync(join(dir, `swift-${name}.txt`), 'utf8'));
    let differ = js.length !== swift.length ? 1 : 0;
    let first = null;
    for (let i = 0; i < Math.min(js.length, swift.length); i++) if (!same(js[i], swift[i])) { differ++; first = first || `frame ${i}: JavaScript ${JSON.stringify(js[i])} | Swift ${JSON.stringify(swift[i])}`; }
    console.log(`${name.padEnd(24)} ${differ ? `DIFFER in ${differ} frames; ${first}` : `the same in all ${js.length} frames`}`);
    if (differ) wrong++;
  }
  if (wrong) { console.error(`${wrong} of ${CASES.length} settings differ between the Swift and the JavaScript`); process.exit(1); }
  console.log('The Swift finder and its JavaScript twin agree.');
} else {
  console.error('node tools/finder-check.mjs make <folder> | compare <folder>');
  process.exit(2);
}
