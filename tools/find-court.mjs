/* Trying the search that finds the court by itself (src/core/findCourt.js) on rendered pictures, through the line
   finder's JavaScript twin: many phone positions, heights, turns and lenses, with noise, shadows, players, the courts
   either side, and pictures with no court at all. It says how often the court was found, how often a wrong one was
   found (far worse than none), how wrong, and what each attempt cost in questions to the line finder.

     node tools/find-court.mjs [--n 60] [--seed 1] [--empty 0.2] [--budget 10000] [--only <index>] [--png <folder>]

   A court found is right when every crossing of the singles court in the picture is where it really is, to 10 cm on
   the near half and 50 cm on the far half (at the far baseline a pixel spans 15 to 30 cm along the court, and the line finder is a pixel or two off there). The
   distances are measured on the court: the true crossing's pixel, put on the court by the court found. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { gravityFor, makePicture, makeRand, OTHER_LINES } from './court-picture.mjs';
import { LineFinder, findCrossings } from './line-finder.mjs';
import { findCourt, SEARCH } from '../src/core/findCourt.js';
import { COURT, KEYPOINTS, applyH, lineSegments } from '../src/core/geometry.js';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };

// The lenses: the front camera at 120 fps, the back main camera, the back wide one.
export const LENSES = [{ name: 'front', hfov: 72, camera: 'front' }, { name: 'back', hfov: 66, camera: 'back' }, { name: 'wide', hfov: 104, camera: 'back' }];

/* One made-up setup: where the phone is, the lens, what else is in the picture, how far gravity is off. */
export function setup(seed, empty = 0.2) {
  const r = makeRand(seed * 7919 + 13);
  const lens = r() < 0.5 ? LENSES[0] : r.pick(LENSES.slice(1));
  const court = r() >= empty;
  const s = {
    seed,
    lens: lens.name,
    camera: lens.camera,
    hfov: lens.hfov,
    height: r.range(1.5, 3.5),
    back: r.range(2, 8),
    x: r.range(-1.5, 1.5),
    yaw: r.range(-12, 12),
    aim: r.range(0.08, 0.4),
    roll: r.gauss() * 1.2,
    court,
    inner: r.range(80, 140),
    line: r.range(205, 245),
    noise: r.range(1, 3),
    blur: r.range(1.2, 2.2),
    gain: r.range(0.85, 1.15),
    seed2: Math.floor(r() * 1e6),
    // how far gravity is off, degrees
    err: { tilt: r.gauss() * 0.6, roll: r.gauss() * 0.6 },
  };
  s.outer = s.inner + r.range(-25, 15);
  s.beside = r() < 0.5 ? [r.pick([-1, 1]) * r.range(11, 14)] : [];
  s.fence = r.pick(['posts', 'posts', 'screen', false]);
  s.shadows = [];
  if (r() < 0.6) s.shadows.push({ a: r.range(-1, 1), b: r.range(-0.4, 0.4), c: r.range(-4, 4), dark: r.range(0.45, 0.75), soft: r.range(0.05, 0.4) });
  if (r() < 0.4) s.shadows.push({ x: r.range(-5, 5), y: r.range(-10, 10), r: r.range(1, 3), dark: r.range(0.5, 0.8) });
  s.things = [];
  const players = Math.floor(r() * 3);
  for (let i = 0; i < players; i++) s.things.push({ x: r.range(-5, 5), y: r.pick([-1, 1]) * r.range(2, 13), w: 0.5, h: r.range(1.6, 1.9), bright: r.range(30, 160) });
  if (!court && r() < 0.7) s.lines = r.pick(Object.keys(OTHER_LINES));
  return s;
}

export function pictureOf(s) {
  return makePicture({
    size: [1920, 1080], hfov: s.hfov, back: s.back, height: s.height, x: s.x, yaw: s.yaw, aim: s.aim, roll: s.roll,
    court: s.court, inner: s.inner, outer: s.outer, line: s.line, noise: s.noise, blur: s.blur, gain: s.gain, seed: s.seed2,
    beside: s.beside, fence: s.fence, shadows: s.shadows, things: s.things, lines: s.lines ? OTHER_LINES[s.lines]() : null,
  });
}

// How wrong a court found is, in centimetres on the court: each crossing of the singles court in the picture.
export function howWrong(pic, cal) {
  const inv = invert(cal.H);
  let near = 0;
  let far = 0;
  for (const [X, Y] of KEYPOINTS) {
    if (Math.abs(X) > COURT.halfS) continue;
    const t = pic.truth(X, Y);
    if (!t || t.u < 0 || t.v < 0 || t.u > pic.w || t.v > pic.h) continue;
    const g = applyH(inv, t.u, t.v);
    const cm = 100 * Math.hypot(g.u - X, g.v - Y);
    if (Y < 0) near = Math.max(near, cm); else far = Math.max(far, cm);
  }
  return { near, far, right: near <= 10 && far <= 50 };
}

function invert(M) {
  const [a, b, c] = M[0];
  const [d, e, f] = M[1];
  const [g, h, i] = M[2];
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}

// One attempt on one picture.
export async function attempt(s, options = {}) {
  const pic = pictureOf(s);
  const finder = new LineFinder(pic, pic.w, pic.h);
  const gravity = gravityFor(pic.cam, s.camera, s.err);
  const res = await findCourt({
    w: pic.w, h: pic.h, fov: s.hfov, gravity, camera: s.camera,
    ask: async (points) => findCrossings(finder, points),
    budget: options.budget || SEARCH.budget,
  });
  const wrong = res.ok ? (s.court ? howWrong(pic, res.cal) : { near: Infinity, far: Infinity, right: false }) : null;
  return { pic, res, wrong };
}

// A picture to look at: the brightness, and the court found drawn over it (green where right, red where wrong).
export function picturePng(pic, cal, file, ok) {
  const W = pic.w;
  const H = pic.h;
  const g = pic.whole();
  const rgb = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    rgb[y * (W * 3 + 1)] = 0;
    for (let x = 0; x < W; x++) { const v = g[y * W + x]; const o = y * (W * 3 + 1) + 1 + x * 3; rgb[o] = v; rgb[o + 1] = v; rgb[o + 2] = v; }
  }
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const o = y * (W * 3 + 1) + 1 + x * 3; rgb[o] = c[0]; rgb[o + 1] = c[1]; rgb[o + 2] = c[2]; };
  if (cal) {
    const c = ok ? [40, 230, 90] : [240, 50, 50];
    for (const [a, b] of lineSegments()) {
      const p = applyH(cal.H, a[0], a[1]);
      const q = applyH(cal.H, b[0], b[1]);
      const n = Math.ceil(Math.hypot(q.u - p.u, q.v - p.v));
      for (let i = 0; i <= n && n < 1e5; i++) put(p.u + ((q.u - p.u) * i) / n, p.v + ((q.v - p.v) * i) / n, c);
    }
  }
  const crc32 = (buf) => { let crc = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) { crc ^= buf[i]; for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xEDB88320 ^ (crc >>> 1) : crc >>> 1; } return (crc ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(rgb)), chunk('IEND', Buffer.alloc(0))]));
}

async function main() {
  const n = +arg('n', 60);
  const seed = +arg('seed', 1);
  const empty = +arg('empty', 0.2);
  const only = arg('only', null);
  const png = arg('png', null);
  if (png) mkdirSync(png, { recursive: true });
  const rows = [];
  for (let i = 0; i < n; i++) {
    if (only != null && i !== +only) continue;
    const s = setup(seed + i, empty);
    const t0 = Date.now();
    const { pic, res, wrong } = await attempt(s, { budget: +arg('budget', SEARCH.budget) });
    const what = !res.ok ? `not found (${res.why})` : !s.court ? 'FOUND A COURT THAT ISN\'T THERE' : wrong.right ? `found, off by ${wrong.near.toFixed(1)} cm near, ${wrong.far.toFixed(1)} cm far` : `FOUND A WRONG COURT: ${wrong.near.toFixed(0)} cm near, ${wrong.far.toFixed(0)} cm far`;
    const where = s.court ? `${s.height.toFixed(1)} m up, ${s.back.toFixed(1)} m back, ${s.x.toFixed(1)} m off, turned ${s.yaw.toFixed(0)}°, ${s.lens}` : `no court${s.lines ? ` (${s.lines})` : ''}, ${s.lens}`;
    console.log(`${String(i).padStart(3)} ${where}: ${what}; ${res.stats.calls} calls, ${res.stats.points} points, ${Date.now() - t0} ms here`);
    rows.push({ s, res, wrong });
    if (png) picturePng(pic, res.ok ? res.cal : null, `${png}/trial-${i}.png`, res.ok && wrong && wrong.right);
  }
  const courts = rows.filter((r) => r.s.court);
  const none = rows.filter((r) => !r.s.court);
  const right = courts.filter((r) => r.res.ok && r.wrong.right);
  const wrongs = rows.filter((r) => r.res.ok && !(r.wrong && r.wrong.right));
  const pts = rows.map((r) => r.res.stats.points).sort((a, b) => a - b);
  const calls = rows.map((r) => r.res.stats.calls).sort((a, b) => a - b);
  const foundPts = right.map((r) => r.res.stats.points).sort((a, b) => a - b);
  const med = (a) => (a.length ? a[a.length >> 1] : 0);
  const high = courts.filter((r) => r.s.height >= 2.8);
  console.log('');
  console.log(`courts: ${courts.length}, found right ${right.length} (${((100 * right.length) / Math.max(1, courts.length)).toFixed(0)}%); phones 2.8 m up or more: ${high.filter((r) => r.res.ok && r.wrong.right).length} of ${high.length}`);
  console.log(`wrong courts found: ${wrongs.length} of ${rows.length} attempts (${courts.filter((r) => r.res.ok && !r.wrong.right).length} on a court, ${none.filter((r) => r.res.ok).length} of ${none.length} with no court)`);
  if (right.length) console.log(`off by, near half: median ${med(right.map((r) => r.wrong.near).sort((a, b) => a - b)).toFixed(1)} cm; far half: median ${med(right.map((r) => r.wrong.far).sort((a, b) => a - b)).toFixed(1)} cm`);
  console.log(`an attempt: median ${med(calls)} calls and ${med(pts)} points (most ${pts[pts.length - 1]}); when found, median ${med(foundPts)} points`);
}

if (process.argv[1] && process.argv[1].endsWith('find-court.mjs')) main();
