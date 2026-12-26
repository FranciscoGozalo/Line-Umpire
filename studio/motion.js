/* What moves behind the reel (Francisco, 26 December 2026: "just a blurred abstract animation in the background to give it motion"):
   light, far out of focus, in the look's own two colours. Each is worked out small, a cell for every 18 pixels, and laid over the
   whole page, which is what blurs it and what makes it quick enough to film on an iPhone as it plays.

     silk    folds of light, like cloth in slow air, that quicken as a page turns
     rally   a light struck from side to side, once for every page and in between, with its glow after it
     lights  floodlights out of focus, near ones and far ones, going by

   Words are read against all of it: however the light falls, the smallest of them keep 4.5 to 1 (strengths; test/looks.test.mjs). */
import { contrast } from '../src/core/looks.js';

const [COLS, ROWS] = [60, 107]; // of a page of 1080 by 1920
const TALL = 16 / 9;
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const smooth = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
const bell = (d2, r) => Math.exp(-d2 / (r * r));

/* As far as each of the two lights can go towards its own colour with small words still clear on it: [the accent, the deeper one].
   Where both fall, the accent's covers the other's (amounts), so no mix of them is lighter than the lighter of the two. */
export function strengths(look) {
  const flat = rgbOf(look.flat);
  const inks = [look.dim, ...(look.stripes || [look.accent])];
  const reads = (at) => [...inks, at.map((v) => 255 * 0.64 + v * 0.36)].every((ink) => contrast(ink, at) >= 4.6); // C.soft last
  const most = (to, a) => { while (a > 0 && !reads(flat.map((v, i) => v + (to[i] - v) * a))) a -= 0.005; return a; };
  return [Math.min(...accents(look).map((to) => most(to, 0.42))), most(look.lights[1][0].split(',').map(Number), 0.8)];
}
// The accent's light, from one side of the page to the other: one colour, or all of Pride's.
const accents = (look) => (look.stripes ? look.stripes.map(rgbOf) : [rgbOf(look.accent)]);
export function lit(look, x) {
  const all = accents(look);
  const at = Math.max(0, Math.min(1, x)) * (all.length - 1);
  const [i, part] = [Math.min(all.length - 1, Math.floor(at)), at - Math.floor(at)];
  return all[i].map((v, k) => v + ((all[i + 1] || all[i])[k] - v) * part);
}

// Seconds, with a push at each page's turn: turns are when the pages start, in seconds.
const pushed = (t, turns, by, over) => turns.reduce((sum, at) => sum + by * smooth((t - at + 0.35) / over), t);

/* ---------- each writes how much of either light falls on a cell: x 0 to 1 across, y 0 to 1.78 down ---------- */

// The strokes: one as every page turns and, on a long one, others between, about two and a half seconds apart.
export function strokes(turns, end) {
  const out = [];
  turns.forEach((at, i) => {
    const next = i + 1 < turns.length ? turns[i + 1] : end + 3;
    const n = Math.max(1, Math.round((next - at) / 2.5));
    for (let k = 0; k < n; k++) out.push(at + ((next - at) * k) / n);
  });
  return out;
}
const vary = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
function ballAt(t, hits) {
  let n = 0;
  while (n + 1 < hits.length && hits[n + 1] <= t) n++;
  const [from, to] = [hits[n], n + 1 < hits.length ? hits[n + 1] : hits[n] + 2.5];
  const p = Math.max(-0.2, Math.min(1, (t - from) / (to - from)));
  const place = (k) => [k % 2 ? 1.02 : -0.02, 0.62 + 0.62 * vary(k)];
  const [a, b] = [place(n), place(n + 1)];
  // over the net and down: quick off the strings, slower as it comes
  const q = 1 - (1 - Math.max(0, p)) ** 1.5;
  return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q - (0.3 + 0.2 * vary(n + 40)) * 4 * q * (1 - q)];
}
function rally(t, { hits }) {
  const TRAIL = 6;
  const after = Array.from({ length: TRAIL }, (_, i) => ballAt(t - i * 0.085, hits));
  const slow = ballAt(t - 1.1, hits);
  return (x, y, out) => {
    let a = 0;
    for (let i = 0; i < TRAIL; i++) { const [bx, by] = after[i]; a += bell((x - bx) ** 2 + (y - by) ** 2, 0.17 + i * 0.034) * (1 - i / TRAIL) ** 1.5; }
    out[0] = 0.9 * a;
    out[1] = 0.85 * bell((x - slow[0]) ** 2 * 0.6 + (y - slow[1] - 0.25) ** 2, 0.62) + 0.5 * bell((x - 0.1) ** 2 * 0.5 + (y - 1.9) ** 2, 0.62);
  };
}
function silk(t0, { turns }) {
  const t = 1.6 * pushed(t0, turns, 1.1, 1.5);
  return (x, y, out) => {
    const wx = x + 0.22 * Math.sin(2.1 * y + t * 0.31) + 0.1 * Math.sin(4.3 * y - t * 0.23 + 2.4 * x);
    const wy = y + 0.2 * Math.sin(2.7 * x - t * 0.27) + 0.08 * Math.sin(5.1 * x + t * 0.19 + y);
    const fold = 0.5 + 0.5 * Math.sin(5.2 * wx + 3.1 * wy - t * 0.42);
    const under = 0.5 + 0.5 * Math.sin(3.4 * wx - 2.2 * wy + t * 0.33 + 1.7);
    const near = 0.5 + 0.5 * Math.sin(1.9 * wy - 1.3 * wx + t * 0.21);
    out[0] = 0.95 * fold ** 5 * (0.25 + 0.75 * near);
    out[1] = 1.05 * under ** 2.2;
  };
}
// [across, down, how large, how near (nearer goes by faster), which light, how bright]
const LAMPS = Array.from({ length: 15 }, (_, i) => { const near = 0.3 + 0.7 * vary(i + 1); return [vary(i + 20), vary(i + 50), 0.07 + 0.15 * near, near, i % 3 === 0 ? 0 : 1, 0.35 + 0.5 * vary(i + 80)]; });
function lights(t0, { turns }) {
  const t = pushed(t0, turns, 1.6, 1.4);
  const now = LAMPS.map(([x, y, r, near, light, bright], i) => {
    const wide = 1 + 2 * r + 0.3;
    const at = (((x + t * 0.055 * near) % 1) + 1) % 1;
    return [at * wide - r - 0.15, (y * 1.25 - 0.1) * TALL + 0.05 * Math.sin(t * 0.3 + i), r, light, bright * (0.8 + 0.2 * Math.sin(t * 0.7 + i * 2.1))];
  });
  return (x, y, out) => {
    out[0] = 0;
    out[1] = 0.45 * bell((x - 0.5) ** 2 * 0.3 + (y - 1.75) ** 2, 0.7);
    // a lamp out of focus is a disc, all of it as bright, a little brighter at its edge
    for (const [lx, ly, r, light, bright] of now) {
      const [dx, dy, far] = [x - lx, y - ly, r * 1.25];
      if (dx > far || dx < -far || dy > far || dy < -far) continue;
      const d = Math.sqrt(dx * dx + dy * dy) / r;
      if (d < 1.25) out[light] += bright * (1 - smooth((d - 0.72) / 0.5)) * (0.72 + 0.28 * Math.min(1, d * d));
    }
  };
}
const KINDS = { silk, rally, lights };
export const moves = (kind) => !!KINDS[kind];

/* How much of each light falls on a cell, never more than one between them: [the accent's, the deeper one's]. */
export function amounts(kind, t, when) {
  const at = KINDS[kind](t, when);
  const out = [0, 0];
  return (x, y) => {
    at(x, y, out);
    const [a, b] = [1 - Math.exp(-1.25 * out[0]), 1 - Math.exp(-1.25 * out[1])];
    return [a, b * (1 - a)];
  };
}

let small = null;
let half = null;
let grain = null;
// A shade either way, point by point, always the same: so that no step between two shades shows as a line, in the film too.
function speckled(size = 256) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const image = g.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) { image.data.fill(Math.random() < 0.5 ? 0 : 200, i, i + 3); image.data[i + 3] = Math.random() * 2; }
  g.putImageData(image, 0, 0);
  return c;
}
export function motion(ctx, w, h, look, kind, ms, when) {
  if (!small) {
    small = document.createElement('canvas');
    small.width = COLS;
    small.height = ROWS;
    half = document.createElement('canvas');
    half.width = COLS * 3;
    half.height = ROWS * 3;
  }
  const g = small.getContext('2d');
  const image = g.createImageData(COLS, ROWS);
  const flat = rgbOf(look.flat);
  const reach = strengths(look);
  const deep = look.lights[1][0].split(',').map((v, i) => (Number(v) - flat[i]) * reach[1]);
  const near = Array.from({ length: COLS }, (_, c) => lit(look, c / (COLS - 1)).map((v, i) => (v - flat[i]) * reach[0]));
  const at = amounts(kind, ms / 1000, when);
  for (let r = 0, i = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++, i += 4) {
      const [a, b] = at((c + 0.5) / COLS, (r + 0.5) / COLS);
      for (let k = 0; k < 3; k++) image.data[i + k] = flat[k] + near[c][k] * a + deep[k] * b;
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  const m = half.getContext('2d');
  [m, ctx].forEach((to) => { to.imageSmoothingEnabled = true; to.imageSmoothingQuality = 'high'; });
  m.drawImage(small, 0, 0, half.width, half.height);
  ctx.drawImage(half, 0, 0, w, h);
  if (!grain) grain = ctx.createPattern(speckled(), 'repeat');
  ctx.fillStyle = grain;
  ctx.fillRect(0, 0, w, h);
}
