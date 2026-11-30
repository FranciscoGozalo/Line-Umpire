/* A tennis court as the phone's camera would see it, for tests only: the brightness of a picture, drawn from where
   the phone is (how far behind the baseline, how high, off the middle, turned, tilted, not quite level) and its lens.
   It is what the search that finds the court without marks (src/core/findCourt.js) is tried on, through the line
   finder's twin (tools/line-finder.mjs).

   What is in the picture: the court and its surround (two colours or one), the painted lines at their real width
   (5 cm: a fraction of a pixel thick at the far baseline, which is the hard part), the net (its mesh, its white band
   sagging to the middle, the centre strap, the posts), shadows lying across the lines, the far fence with its posts
   and rail, trees and sky behind it, courts either side, things standing on the court, the camera's blur and its
   noise. A picture with `court: false` has the ground but no court; `lines` puts other lines on it (parking bays, a
   smaller court).

   Only the pixels that are looked at are drawn, each once: a search looks at a small part of a picture. */
import { COURT, STRIPS } from '../src/core/geometry.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(a[0], a[1], a[2]); return [a[0] / n, a[1] / n, a[2] / n]; };
const rad = (d) => (d * Math.PI) / 180;

export function makeRand(seed) {
  let a = seed >>> 0;
  const u = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  u.range = (lo, hi) => lo + (hi - lo) * u();
  u.gauss = () => { let x = 0; while (x === 0) x = u(); return Math.sqrt(-2 * Math.log(x)) * Math.cos(2 * Math.PI * u()); };
  u.pick = (list) => list[Math.floor(u() * list.length)];
  return u;
}

// a number from 0 to 1 that depends only on where (and the seed)
function hash2(x, y, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// smooth unevenness: 0 to 1, changing over about one unit of x and y
function valueNoise(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/* The camera: where it is and which way it looks.
     back     metres behind the near baseline          height  metres up
     x        metres right of the court's middle       yaw     degrees turned to the right
     tilt     degrees looking down; or leave it out and give `aim`, the far baseline's place down the picture (0 to 1)
     roll     degrees turned clockwise about the way it looks (seen from behind it)
     hfov     the lens, degrees across                 size    the picture, [1920, 1080] */
export function makeCamera({ size = [1920, 1080], hfov = 72, back = 6, height = 2.6, x = 0.3, yaw = 0, tilt = null, aim = 0.2, roll = 0 }) {
  const [width, H] = size;
  const f = (width / 2) / Math.tan(rad(hfov) / 2);
  const C = [x, -COURT.halfL - back, height];
  const far = Math.atan2(height, back + 2 * COURT.halfL);
  const pitch = tilt == null ? far - Math.atan((aim * H - H / 2) / f) : rad(tilt);
  const fwd = [Math.sin(rad(yaw)) * Math.cos(pitch), Math.cos(rad(yaw)) * Math.cos(pitch), -Math.sin(pitch)];
  const right0 = unit([fwd[1], -fwd[0], 0]);
  const down0 = cross(fwd, right0);
  const cr = Math.cos(rad(roll));
  const sr = Math.sin(rad(roll));
  const right = [cr * right0[0] + sr * down0[0], cr * right0[1] + sr * down0[1], cr * right0[2] + sr * down0[2]];
  const down = [-sr * right0[0] + cr * down0[0], -sr * right0[1] + cr * down0[1], -sr * right0[2] + cr * down0[2]];
  return { W: width, H, f, cx: width / 2, cy: H / 2, C, right, down, fwd, hfov, tilt: (pitch * 180) / Math.PI, roll, yaw, back, height, x };
}

// A point of the world in the picture (null behind the camera).
export function project(cam, X) {
  const d = [X[0] - cam.C[0], X[1] - cam.C[1], X[2] - cam.C[2]];
  const z = dot(cam.fwd, d);
  if (z <= 0.05) return null;
  return { u: (cam.f * dot(cam.right, d)) / z + cam.cx, v: (cam.f * dot(cam.down, d)) / z + cam.cy };
}

/* Gravity as the phone's motion sensor would report it for this camera (in g, the phone's own axes, on its side),
   so that src/core/guide.js reads back the tilt and how far off level it is. which: 'front' or 'back'. */
export function gravityFor(cam, which = 'front', err = { tilt: 0, roll: 0 }) {
  const t = rad(cam.tilt + (err.tilt || 0));
  // off level as the app means it (the screen's right end lower): the same turn seen from the screen's side
  const a = rad((which === 'front' ? -cam.roll : cam.roll) + (err.roll || 0));
  return { gx: -Math.cos(a) * Math.cos(t), gy: -Math.sin(a) * Math.cos(t), gz: which === 'front' ? Math.sin(t) : -Math.sin(t) };
}

// The part of a convex polygon (flat [x0, y0, x1, y1, …]) inside a rectangle: its area.
function clippedArea(poly, x0, x1, y0, y1) {
  let p = poly;
  for (let side = 0; side < 4 && p.length >= 6; side++) {
    const out = [];
    const axis = side < 2 ? 0 : 1;
    const lim = side === 0 ? x0 : side === 1 ? x1 : side === 2 ? y0 : y1;
    const keepAbove = side === 0 || side === 2;
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length;
      const a = p[i + axis];
      const b = p[j + axis];
      const ain = keepAbove ? a >= lim : a <= lim;
      const bin = keepAbove ? b >= lim : b <= lim;
      if (ain) out.push(p[i], p[i + 1]);
      if (ain !== bin) {
        const t = (lim - a) / (b - a);
        out.push(p[i] + t * (p[j] - p[i]), p[i + 1] + t * (p[j + 1] - p[i + 1]));
      }
    }
    p = out;
  }
  if (p.length < 6) return 0;
  let s = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    s += p[i] * p[j + 1] - p[j] * p[i + 1];
  }
  return Math.abs(s) / 2;
}

/* A tennis court's lines moved dx across: the court itself, or the one beside it. */
function courtStrips(dx = 0) {
  return STRIPS.map(([x0, x1, y0, y1]) => [x0 + dx, x1 + dx, y0, y1]);
}

/* Other lines to put on the ground instead of a court, each a strip [x0, x1, y0, y1] in metres. */
export const OTHER_LINES = {
  // parking bays: one long line across, and bays 2.4 m wide running back from it
  bays: () => {
    const s = [[-14, 14, 8, 8.1]];
    for (let x = -14; x <= 14; x += 2.4) s.push([x - 0.05, x + 0.05, 8, 13]);
    s.push([-14, 14, -6, -5.9]);
    for (let x = -14; x <= 14; x += 2.4) s.push([x - 0.05, x + 0.05, -11, -6]);
    return s;
  },
  // a pickleball court (6.1 by 13.4 m): the same kind of crossings as a tennis court, at other distances
  pickleball: () => {
    const w = 0.05;
    const hw = 3.05;
    const hl = 6.7;
    const k = 2.13;
    return [
      [-hw, hw, hl - w, hl], [-hw, hw, -hl, -hl + w], [-hw, hw, k - w, k], [-hw, hw, -k, -k + w],
      [-hw, -hw + w, -hl, hl], [hw - w, hw, -hl, hl], [-w / 2, w / 2, k, hl], [-w / 2, w / 2, -hl, -k],
    ];
  },
  // a grid of lines every 3 m: crossings everywhere, none of them a tennis court's
  grid: () => {
    const s = [];
    for (let x = -12; x <= 12; x += 3) s.push([x - 0.04, x + 0.04, -14, 14]);
    for (let y = -12; y <= 12; y += 3) s.push([-12, 12, y - 0.04, y + 0.04]);
    return s;
  },
  // a tennis court seen from its side fence: the same lines, turned a quarter
  sideways: () => STRIPS.map(([x0, x1, y0, y1]) => [y0 * 0.6 - 0, y1 * 0.6 - 0, x0, x1]).map(([a, b, c, d]) => [Math.min(a, b), Math.max(a, b), c, d]),
};

/* The picture. Options, beyond the camera's (makeCamera):
     court      false: no tennis court on the ground          lines   other strips to paint (OTHER_LINES…)
     inner, outer, line    how bright the court, its surround and the paint are (0 to 255)
     net        false: no net                                  mesh    how much the net's mesh lets through (0.8)
     beside     [dx, …] courts either side, their middles dx metres across from this one's
     shadows    [{ a, b, c, soft, dark }] a shadow over the ground where a·x + b·y + c > 0; or { x, y, r, dark } round
     things     [{ x, y, w, h, bright }] something standing on the ground (a bench, a basket, a player)
     fence      'posts' (a mesh fence with pale posts and a rail), 'screen' (a dark windscreen) or false
     noise      the camera's noise, standard deviation (1.5)   blur    how many pixels across a point is spread (1.6)
     gain       how bright the whole picture is (1)            seed
   Returns { w, h, at(i), cam, truth(X, Y) → { u, v }, drawn() } */
export function makePicture(options = {}) {
  const o = {
    court: true, inner: 100, outer: 86, line: 238, net: true, mesh: 0.8, beside: [], shadows: [], things: [],
    fence: 'posts', noise: 1.5, blur: 1.6, gain: 1, seed: 1, lines: null, ...options,
  };
  const cam = options.cam || makeCamera(o);
  const { W, H, f, cx, cy, C, right, down, fwd } = cam;
  const strips = [];
  if (o.court) strips.push(...courtStrips(0));
  for (const dx of o.beside) strips.push(...courtStrips(dx));
  if (o.lines) strips.push(...o.lines);
  // where the court's own colour is painted: each court, to the outside of its lines
  const insides = [];
  if (o.court) insides.push([-COURT.halfD, COURT.halfD, -COURT.halfL, COURT.halfL]);
  for (const dx of o.beside) insides.push([dx - COURT.halfD, dx + COURT.halfD, -COURT.halfL, COURT.halfL]);
  const nets = [];
  if (o.net && o.court) nets.push(0);
  if (o.net) for (const dx of o.beside) nets.push(dx);
  const fenceY = COURT.halfL + 6.4;
  const fenceH = 3.2;
  const half = o.blur / 2;
  const cache = new Int16Array(W * H).fill(-1);
  let drawn = 0;

  const ray = (u, v) => {
    const a = (u - cx) / f;
    const b = (v - cy) / f;
    return [right[0] * a + down[0] * b + fwd[0], right[1] * a + down[1] * b + fwd[1], right[2] * a + down[2] * b + fwd[2]];
  };

  function shade(X, Y) {
    let s = 1;
    for (const sh of o.shadows) {
      let inside;
      if (sh.r != null) inside = (sh.r - Math.hypot(X - sh.x, Y - sh.y)) / (sh.soft || 0.15);
      else inside = (sh.a * X + sh.b * Y + sh.c) / (sh.soft || 0.15);
      const t = Math.max(0, Math.min(1, 0.5 + inside));
      s *= 1 - (1 - (sh.dark == null ? 0.55 : sh.dark)) * t * t * (3 - 2 * t);
    }
    return s;
  }

  // the ground, for the patch of it one pixel covers
  function ground(u, v) {
    const quad = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [du, dv] of [[-half, -half], [half, -half], [half, half], [-half, half]]) {
      const r = ray(u + du, v + dv);
      if (r[2] > -1e-5) return null;
      const t = -C[2] / r[2];
      const X = C[0] + t * r[0];
      const Y = C[1] + t * r[1];
      quad.push(X, Y);
      if (X < minX) minX = X;
      if (X > maxX) maxX = X;
      if (Y < minY) minY = Y;
      if (Y > maxY) maxY = Y;
    }
    const area = clippedArea(quad, -1e9, 1e9, -1e9, 1e9);
    if (!(area > 0)) return null;
    const mx = (quad[0] + quad[2] + quad[4] + quad[6]) / 4;
    const my = (quad[1] + quad[3] + quad[5] + quad[7]) / 4;
    let inner = 0;
    for (const [x0, x1, y0, y1] of insides) {
      if (maxX < x0 || minX > x1 || maxY < y0 || minY > y1) continue;
      inner += clippedArea(quad, x0, x1, y0, y1) / area;
    }
    let bare = 1;
    for (const [x0, x1, y0, y1] of strips) {
      if (maxX < x0 || minX > x1 || maxY < y0 || minY > y1) continue;
      bare *= 1 - Math.min(1, clippedArea(quad, x0, x1, y0, y1) / area);
    }
    inner = Math.min(1, inner);
    // a court's surface is never quite even
    const mottle = (valueNoise(mx * 1.7, my * 1.7, o.seed + 11) - 0.5) * 5 + (valueNoise(mx * 9, my * 9, o.seed + 12) - 0.5) * 2;
    const surface = o.inner * inner + o.outer * (1 - inner) + mottle;
    return { value: (o.line * (1 - bare) + surface * bare) * shade(mx, my), y: my };
  }

  // behind and above the ground: the far fence, then trees, then sky
  function behind(u, v) {
    const r = ray(u, v);
    let value;
    const up = r[2] / Math.hypot(r[0], r[1]);
    if (up > 0.16 + 0.05 * valueNoise(u / 90, 3, o.seed + 5) + 0.03 * valueNoise(u / 23, 7, o.seed + 6)) {
      value = 205 - 260 * Math.min(0.2, up) + 6 * valueNoise(u / 300, v / 200, o.seed + 7);
    } else {
      // trees: dark, and anything but even
      value = 48 + 60 * valueNoise(u / 14, v / 14, o.seed + 1) * valueNoise(u / 5, v / 5, o.seed + 2) + 18 * valueNoise(u / 2.2, v / 2.2, o.seed + 3);
    }
    if (o.fence && r[1] > 1e-6) {
      const t = (fenceY - C[1]) / r[1];
      const x = C[0] + t * r[0];
      const z = C[2] + t * r[2];
      if (z >= 0 && z <= fenceH) {
        if (o.fence === 'screen' && z < 2) value = 34 + 4 * valueNoise(x * 3, z * 3, o.seed + 4);
        else value = value * 0.55 + 22;
        if (o.fence === 'posts') {
          const m = Math.abs(((x % 3) + 3) % 3 - 1.5);
          if (m > 1.5 - 0.04) value = 150;
          if (z > fenceH - 0.07 || (z > 1.5 && z < 1.56)) value = 158;
        }
      }
    }
    return value;
  }

  // the net across a court whose middle is dx across: what it does to the brightness behind it
  function throughNet(u, v, value, dx) {
    const r = ray(u, v);
    if (!(r[1] > 1e-6) || C[1] >= 0) return value;
    const t = -C[1] / r[1];
    const x = C[0] + t * r[0] - dx;
    const post = 6.4;
    if (Math.abs(x) > post + 0.3) return value;
    const z = C[2] + t * r[2];
    const top = COURT.netC + (COURT.netP - COURT.netC) * Math.min(1, Math.abs(x) / post);
    if (z > top + 0.4 || z < -0.2) return value;
    // how much of this pixel's height, and width, at the net
    const zs = (t / f) * o.blur;
    const xs = (t / f) * o.blur;
    const z0 = z - zs / 2;
    const z1 = z + zs / 2;
    const part = (lo, hi) => Math.max(0, Math.min(z1, hi) - Math.max(z0, lo)) / (z1 - z0);
    const xpart = (lo, hi) => Math.max(0, Math.min(x + xs / 2, hi) - Math.max(x - xs / 2, lo)) / xs;
    const across = xpart(-post, post);
    const band = part(top - 0.055, top) * across;
    // the mesh: a little darker, with the weave just showing
    const weave = 1 + 0.07 * Math.cos((2 * Math.PI * x) / 0.045) * Math.cos((2 * Math.PI * z) / 0.045);
    const mesh = part(0, top - 0.055) * across;
    let out = value * (1 - band - mesh) + 236 * band + (value * o.mesh * weave + 22 * (1 - o.mesh)) * mesh;
    // the strap down the middle, and the posts
    const strap = xpart(-0.025, 0.025) * part(0, top);
    out = out * (1 - strap) + 232 * strap;
    for (const px of [-post, post]) {
      const p = xpart(px - 0.05, px + 0.05) * part(0, COURT.netP + 0.03);
      out = out * (1 - p) + 28 * p;
    }
    return out;
  }

  function thing(u, v, value, th) {
    const r = ray(u, v);
    if (!(r[1] > 1e-6)) return value;
    const t = (th.y - C[1]) / r[1];
    if (t <= 0) return value;
    const x = C[0] + t * r[0];
    const z = C[2] + t * r[2];
    if (Math.abs(x - th.x) <= th.w / 2 && z >= 0 && z <= th.h) return th.bright == null ? 40 : th.bright;
    return value;
  }

  function pixel(ix, iy) {
    const g = ground(ix, iy);
    let value;
    let beyondNet = true;
    if (g && g.y < fenceY) { value = g.value; beyondNet = g.y > 0; } else value = behind(ix, iy);
    if (beyondNet) for (const dx of nets) value = throughNet(ix, iy, value, dx);
    for (const th of o.things) value = thing(ix, iy, value, th);
    value *= o.gain;
    if (o.noise) {
      const a = Math.max(1e-9, hash2(ix, iy, o.seed + 101));
      const b = hash2(ix, iy, o.seed + 202);
      value += o.noise * Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);
    }
    return Math.max(0, Math.min(255, Math.round(value)));
  }

  return {
    w: W,
    h: H,
    cam,
    at(i) {
      let v = cache[i];
      if (v < 0) {
        v = pixel(i % W, (i / W) | 0);
        cache[i] = v;
        drawn++;
      }
      return v;
    },
    truth: (X, Y) => project(cam, [X, Y, 0]),
    drawn: () => drawn,
    // the whole picture, for looking at (tools/find-court.mjs --picture)
    whole() {
      const out = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) out[i] = this.at(i);
      return out;
    },
  };
}
