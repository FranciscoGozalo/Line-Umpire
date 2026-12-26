/* What moves behind the reel (Francisco, 26 December 2026: "just a blurred abstract animation in the background to give it motion"):
   light, far out of focus, in the look's own two colours. Each is worked out small, a cell for every 18 pixels, and laid over the
   whole page, which is what blurs it and what makes it quick enough to film on an iPhone as it plays.

     court   the court, its lines and its net, from one place and then another as the pages turn
     rally   the ball struck from end to end, as the umpire sees it, with its light after it
     lights  floodlights on their masts, near ones and far ones, going by

   Words are read against all of it: however the light falls, the smallest of them keep 4.5 to 1 (strengths; test/looks.test.mjs). */
import { contrast } from '../src/core/looks.js';

const [COLS, ROWS] = [60, 107]; // of a page of 1080 by 1920
const TALL = 16 / 9;
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const smooth = (x) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
const bell = (d2, r) => Math.exp(-d2 / (r * r));

/* As far as each of the lights can go towards its own colour with small words still clear on it: [the accent, the deeper one, the lines']. */
export function strengths(look) {
  const flat = rgbOf(look.flat);
  const inks = [look.dim, ...(look.stripes || [look.accent])];
  const reads = (at) => [...inks, at.map((v) => 255 * 0.64 + v * 0.36)].every((ink) => contrast(ink, at) >= 4.6); // C.soft last
  const most = (to, a) => { while (a > 0 && !reads(flat.map((v, i) => v + (to[i] - v) * a))) a -= 0.005; return a; };
  return [Math.min(...accents(look).map((to) => most(to, 0.42))), most(look.lights[1][0].split(',').map(Number), 0.8), most(chalk(look), 0.6)];
}
// What the lines are marked in: white, with a little of the court in it.
export const chalk = (look) => look.lights[1][0].split(',').map((v) => Math.round(Number(v) * 0.4 + 255 * 0.6));
// The accent's light, from one side of the page to the other: one colour, or all of Pride's.
const accents = (look) => (look.stripes ? look.stripes.map(rgbOf) : [rgbOf(look.accent)]);
export function lit(look, x) {
  const all = accents(look);
  const at = Math.max(0, Math.min(1, x)) * (all.length - 1);
  const [i, part] = [Math.min(all.length - 1, Math.floor(at)), at - Math.floor(at)];
  return all[i].map((v, k) => v + ((all[i + 1] || all[i])[k] - v) * part);
}

const vary = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const mix = (a, b, k) => a + (b - a) * k;

/* ---------- the court, as a camera sees it: metres, x across it, y along it from the net, z up ---------- */

const [LONG, DEEP, WIDE, SINGLES] = [11.885, 6.4, 5.485, 4.115];
// what runs along the court: [x, from y, to y]; and what runs across it: [y, from x, to x]
const ALONG = [[-WIDE, -LONG, LONG], [WIDE, -LONG, LONG], [-SINGLES, -LONG, LONG], [SINGLES, -LONG, LONG], [0, -DEEP, DEEP]];
const ACROSS = [[-LONG, -WIDE, WIDE], [LONG, -WIDE, WIDE], [-DEEP, -SINGLES, SINGLES], [DEEP, -SINGLES, SINGLES]];
const HIGH = 1; // the net

// Where a camera is, what it looks at, how it is turned, and how far it drifts while it looks: [x, y, z, x, y, z, turn, dx, dy, dz]
const VIEWS = [
  [-3.4, -12.2, 5, 0.5, -5.7, 0, -0.22, 1.9, 0.6, -0.3],
  [-0.6, -15.4, 4.9, 3.5, -8.7, 0, 0.2, 1.5, 1.3, 0],
  [-4.8, -5, 3.3, -0.4, 0.8, 0.3, 0.1, 1.8, 0.2, 0.2],
  [4.2, 2.6, 8.8, 4.5, 4.1, 0, 0.72, -0.5, 1.7, -0.5],
  [2, -17, 3.7, -0.8, -10.8, 0, -0.14, -2, 0.5, 0.2],
  [3.8, 12, 5.6, -0.1, 5.4, 0, 0.3, -1.6, -1, -0.3],
];
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const LENS = 0.58; // how wide it sees: half the page's width, a metre away
function camera(view, k) {
  const at = [0, 1, 2].map((i) => view[i] + view[7 + i] * k);
  const ahead = unit(less([view[3], view[4], view[5]], at));
  const right = unit(cross(ahead, [0, 0, 1]));
  const up = cross(right, ahead);
  const [c, s] = [Math.cos(view[6]), Math.sin(view[6])];
  return { at, ahead, sharp: Math.hypot(view[3] - at[0], view[4] - at[1], view[5] - at[2]), right: right.map((v, i) => v * c + up[i] * s), up: up.map((v, i) => v * c - right[i] * s) };
}
// A place on the page of something in the air, and how large a metre is there: [x, y, metre], null behind the camera.
function seen(cam, p) {
  const d = less(p, cam.at);
  const far = dot(d, cam.ahead);
  if (far < 0.4) return null;
  const metre = 0.5 / (LENS * far);
  return [0.5 + dot(d, cam.right) * metre, TALL / 2 - dot(d, cam.up) * metre, metre];
}

/* The court's own light on every cell, and its lines', out of focus: how far each line is from a cell is measured on the page, so
   that it is as soft near as far. ground: the deeper light's; lines: their own. */
const [SOFT, THICK] = [1.9, 0.07]; // cells; metres
const N = COLS * ROWS;
const [gx, gy, nz, nx] = [0, 0, 0, 0].map(() => new Float32Array(N));
const line = (d, slope, soft) => { const q = d / Math.hypot(slope * soft, THICK); return q > 3 || q < -3 ? 0 : Math.exp(-q * q); };
const inside = (v, from, to, slope, soft) => { const w = (slope + 1e-4) * soft; return smooth((v - from) / (2 * w) + 0.5) * smooth((to - v) / (2 * w) + 0.5); };
function court(cam, ground, lines, sharp) {
  for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) {
    const [u, v] = [(2 * (c + 0.5)) / COLS - 1, (2 * (r + 0.5) - ROWS) / COLS];
    const ray = [0, 1, 2].map((k) => cam.ahead[k] + LENS * (u * cam.right[k] - v * cam.up[k]));
    const down = ray[2] < -0.02 ? -cam.at[2] / ray[2] : NaN;
    gx[i] = cam.at[0] + ray[0] * down;
    gy[i] = cam.at[1] + ray[1] * down;
    const net = -cam.at[1] / ray[1];
    const there = net > 0 && !(net > down);
    nz[i] = there ? cam.at[2] + ray[2] * net : NaN;
    nx[i] = there ? cam.at[0] + ray[0] * net : NaN;
  }
  // how fast a value changes from one cell to the next, either way
  const slope = (of, i, r, c) => {
    const h = of[c < COLS - 1 ? i + 1 : i - 1] - of[i];
    const v = of[r < ROWS - 1 ? i + COLS : i - COLS] - of[i];
    const both = Math.hypot(h || 0, v || 0);
    return both || 1;
  };
  for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) {
    ground[i] = 0;
    lines[i] = 0;
    const [x, y] = [gx[i], gy[i]];
    if (x === x) {
      const [sx, sy] = [slope(gx, i, r, c), slope(gy, i, r, c)];
      const far = Math.hypot(x - cam.at[0], y - cam.at[1], cam.at[2]);
      const soft = SOFT * (1 + 0.9 * Math.abs(1 - far / sharp)); // out of focus, and further out of it before and beyond
      const fades = Math.exp(-((far / (2.4 * sharp)) ** 2));
      // a pool of light on it, brightest up and to the right, as the ground's own is
      const pool = 0.6 + 0.4 * bell((c / COLS - 0.85) ** 2 * 0.8 + (r / COLS - 0.45) ** 2, 1);
      ground[i] = (0.26 + 0.62 * inside(x, -WIDE, WIDE, sx, soft) * inside(y, -LONG, LONG, sy, soft)) * fades * pool;
      let on = 0;
      for (const [at, from, to] of ALONG) { const l = line(x - at, sx, soft); if (l > 0.01) on = Math.max(on, l * inside(y, from, to, sy, soft)); }
      for (const [at, from, to] of ACROSS) { const l = line(y - at, sy, soft); if (l > 0.01) on = Math.max(on, l * inside(x, from, to, sx, soft)); }
      lines[i] = on * fades * (0.3 + 0.7 * pool);
    }
    // the net: a shade over what is behind it, and its white tape
    if (nz[i] === nz[i] && nz[i] < HIGH * 1.6 && Math.abs(nx[i]) < WIDE + 1.4) {
      const [sz, sx] = [slope(nz, i, r, c), slope(nx, i, r, c)];
      const wide = inside(nx[i], -WIDE - 0.9, WIDE + 0.9, sx, SOFT);
      const mesh = inside(nz[i], -9, HIGH, sz, SOFT) * wide;
      ground[i] *= 1 - 0.6 * mesh;
      lines[i] = Math.max(lines[i] * (1 - 0.55 * mesh), line(nz[i] - HIGH, sz, SOFT) * wide);
    }
  }
  soften(ground);
  soften(lines);
}

// Softer still: each cell a share of those round it, twice over, so that nothing on the page has an edge.
const spare = new Float32Array(N);
function soften(of, times = 2) {
  for (let n = 0; n < times; n++) {
    for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) spare[i] = (of[c ? i - 1 : i] + 2 * of[i] + of[c < COLS - 1 ? i + 1 : i]) / 4;
    for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) of[i] = (spare[r ? i - COLS : i] + 2 * spare[i] + spare[r < ROWS - 1 ? i + COLS : i]) / 4;
  }
}

/* ---------- each fills in how much of the accent's light, the deeper one and white falls on every cell ---------- */

// The strokes: one as every page turns and, on a long one, others between, about two seconds apart.
export function strokes(turns, end) {
  const out = [];
  turns.forEach((at, i) => {
    const next = i + 1 < turns.length ? turns[i + 1] : end + 3;
    const n = Math.max(1, Math.round((next - at) / 2.1));
    for (let k = 0; k < n; k++) out.push(at + ((next - at) * k) / n);
  });
  return out;
}

// The court from one place and then another: across to the next as a page turns, and never quite still there.
function flight(t, { turns }) {
  let n = 0;
  while (n + 1 < turns.length && turns[n + 1] - 0.5 <= t) n++;
  const since = t - turns[n] + (n ? 0.5 : 0);
  const [from, to] = [VIEWS[(n + VIEWS.length - 1) % VIEWS.length], VIEWS[n % VIEWS.length]];
  const k = n ? 1 - (1 - Math.min(1, since / 2.4)) ** 3 : 1;
  const drift = since / 6;
  return camera(to.map((v, i) => (i < 7 ? mix(from[i] + (i < 3 ? from[7 + i] * 0.6 : 0), v, k) : v)), drift);
}
function overCourt(t, when, near, deep, white) {
  const cam = flight(t, when);
  court(cam, deep, white, cam.sharp);
  near.fill(0);
}

/* A rally as the umpire sees it, from beside the net: the ball struck from one end to the other, over the net, off the ground and
   away, each end out of sight, with its shadow under it and its light after it, as a long exposure has it. */
function ballAt(t, hits) {
  let n = 0;
  while (n + 1 < hits.length && hits[n + 1] <= t) n++;
  const [from, to] = [hits[n], n + 1 < hits.length ? hits[n + 1] : hits[n] + 2.1];
  const p = Math.max(0, Math.min(1, (t - from) / (to - from)));
  const place = (k) => [-3.6 + 6.4 * vary(k), k % 2 ? 12 : -12];
  const [a, b] = [place(n), place(n + 1)];
  const LANDS = 0.78;
  const [up, down] = [p / LANDS, (p - LANDS) / (1 - LANDS)];
  const z = p < LANDS ? 1 - up + 4 * (1.5 + 1.5 * vary(n + 60)) * up * (1 - up) : down + 4 * 0.9 * down * (1 - down);
  return [mix(a[0], b[0], p), mix(a[1], b[1], p), z];
}
function rally(t, { hits }, near, deep, white) {
  const cam = camera([-9.8 + 0.6 * Math.sin(t * 0.17), -3 + 1.6 * Math.sin(t * 0.12), 8.4 + 0.5 * Math.sin(t * 0.1), 0.2, 0.9 * Math.sin(t * 0.12), 0.8, 0.05 * Math.sin(t * 0.09), 0, 0, 0], 0);
  court(cam, deep, white, cam.sharp);
  near.fill(0);
  const glow = (p, size, much, shadow) => {
    const at = seen(cam, p);
    if (!at) return;
    const rad = Math.min(0.3, Math.max(0.06, size * at[2]));
    for (let r = Math.max(0, Math.floor((at[1] - 1.8 * rad) * COLS)); r < Math.min(ROWS, (at[1] + 1.8 * rad) * COLS + 1); r++) for (let c = Math.max(0, Math.floor((at[0] - 1.8 * rad) * COLS)); c < Math.min(COLS, (at[0] + 1.8 * rad) * COLS + 1); c++) {
      const i = r * COLS + c;
      const d = Math.hypot((c + 0.5) / COLS - at[0], ((r + 0.5) / COLS - at[1]) * (shadow ? 1.8 : 1)) / rad;
      const v = much * (1 - smooth((d - 0.35) / 1.1));
      if (shadow) { deep[i] *= 1 - v; white[i] *= 1 - v; } else near[i] = 1 - (1 - near[i]) * (1 - v);
    }
  };
  const now = ballAt(t, hits);
  glow([now[0] + 0.5, now[1] - 0.2, 0], 1.1, 0.8 * Math.exp(-now[2] / 2), true);
  for (let i = 18; i >= 0; i--) glow(ballAt(t - i * 0.036, hits), 0.95 - i * 0.03, i ? 0.32 * (1 - i / 19) : 1, false);
}

// Floodlights far out of focus: [across, down, how large, how near (nearer goes by faster), whose light, how bright]
const LAMPS = Array.from({ length: 15 }, (_, i) => { const close = 0.3 + 0.7 * vary(i + 1); return [vary(i + 20), vary(i + 50), 0.07 + 0.15 * close, close, i % 3, 0.35 + 0.5 * vary(i + 80)]; });
function lights(t0, { turns }, near, deep, white) {
  const t = turns.reduce((sum, at) => sum + 1.6 * smooth((t0 - at + 0.35) / 1.4), t0);
  near.fill(0);
  white.fill(0);
  for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) deep[i] = 0.45 * bell(((c / COLS - 0.5) * 0.5) ** 2 + (r / COLS - TALL) ** 2, 0.7);
  LAMPS.forEach(([x, y, rad, close, whose, bright], n) => {
    const at = (((x + t * 0.055 * close) % 1) + 1) % 1;
    const [lx, ly] = [at * (1.3 + 2 * rad) - rad - 0.15, (y * 1.25 - 0.1) * TALL + 0.05 * Math.sin(t * 0.3 + n)];
    const much = bright * (0.8 + 0.2 * Math.sin(t * 0.7 + n * 2.1));
    const on = [near, deep, white][whose];
    for (let r = Math.max(0, Math.floor((ly - rad * 1.25) * COLS)); r < Math.min(ROWS, (ly + rad * 1.25) * COLS + 1); r++) for (let c = Math.max(0, Math.floor((lx - rad * 1.25) * COLS)); c < Math.min(COLS, (lx + rad * 1.25) * COLS + 1); c++) {
      const d = Math.hypot((c + 0.5) / COLS - lx, (r + 0.5) / COLS - ly) / rad;
      const v = much * (1 - smooth((d - 0.72) / 0.5)) * (0.72 + 0.28 * Math.min(1, d * d));
      const i = r * COLS + c;
      if (v > 0) on[i] = 1 - (1 - on[i]) * (1 - v);
    }
  });
}
const KINDS = { court: overCourt, rally, lights };
export const moves = (kind) => !!KINDS[kind];

/* How much falls on every cell of [the accent's light, the deeper one, the lines'], each 0 to 1. The accent's covers the lines', and theirs
   the deeper one, so no cell is lighter than the lightest of the three alone. */
const held = [0, 0, 0].map(() => new Float32Array(N));
export function amounts(kind, t, when) {
  KINDS[kind](t, when, ...held);
  return held;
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
  const paper = chalk(look).map((v, i) => (v - flat[i]) * reach[2]);
  const [accent, deeper, white] = amounts(kind, ms / 1000, when);
  for (let i = 0; i < N; i++) {
    const [a, w, d] = [accent[i], white[i] * (1 - accent[i]), deeper[i] * (1 - white[i]) * (1 - accent[i])];
    const side = near[i % COLS];
    for (let k = 0; k < 3; k++) image.data[i * 4 + k] = flat[k] + side[k] * a + paper[k] * w + deep[k] * d;
    image.data[i * 4 + 3] = 255;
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
