/* Finding the court without marks: from a still, the lens, gravity and the phone's line finder alone.

   What is known on the phone: the still's size and the lens's field of view; which way down is (the motion sensor: how
   far the camera looks down and how far it is off level, to about a degree each); and the line finder (findCrossings),
   which is told roughly where two painted lines cross and which way each runs, and answers where they really cross,
   to a fraction of a pixel, when it was told within about ten pixels and ten degrees.

   What isn't known: where the phone is (how high, how far behind the baseline, how far off the middle) and which way
   it is turned. Gravity leaves those four numbers to find.

   The search, in four steps, each asking the line finder about a batch of spots at once:
   1. Look. Spots where the crossings that are easiest to find can be in the picture, over every place the phone may
      be, each asked about with the directions its two lines would run there: the near half's T's (the centre service
      line's above all), the far baseline's T's, and the net's centre (its white band over the white centre strap).
      What comes back is every crossing near those spots: the court's, and anything else that looks like one.
   2. Guess. Two crossings found, taken as two of the court's, give the phone's place (with gravity). A place that puts
      the court's other crossings on crossings already found is fitted to them, looked at more closely, and kept if
      it then puts them there to a few pixels.
   3. Ask. Every crossing of the court in the picture is asked about, several ways, where the guess puts it; the
      answers move the guess (a fit that leans on what agrees), and it is asked again.
   4. Decide. A crossing counts only where two ways of asking agree on it, where the court puts it. The court is kept
      only if, on that evidence, it holds as Mark's refined court must and more (decide(), below). Otherwise: not found.

   What the line finder gets wrong, and what is done about it (measured on rendered courts, tools/find-court.mjs):
   - A T seen at a shallow angle (most of them, from a fence): the line that ends is pulled towards the one it meets,
     so the crossing comes back several pixels along the other line. Asked with the ending line turned a little away
     from the other, and with the spot moved a few pixels, some of the ways come back exactly; the fit takes an answer
     only along the line it agrees with.
   - Far lines are a fraction of a pixel wide, and the net is in front of them: where the net's band is within a few
     pixels of a far crossing in the picture, or the crossing is seen through the net, it is not asked about. A far
     baseline can still come back as the edge of something beside it, all its crossings together; the net's centre
     (the only crossing off the ground, so it pins how far the phone looks down) must agree too. */

import { COURT, KEYPOINTS, applyH, calibrateFromPoints, calibrationFrom, cornerPoints, lineSegments } from './geometry.js';
import { FAR, levelFrom } from './guide.js';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(a[0], a[1], a[2]); return [a[0] / n, a[1] / n, a[2] / n]; };

/* How the search goes, and what it takes to keep a court. */
export const SEARCH = {
  gravity: 1, // degrees: how far the sensor's tilt and level may be off (one standard deviation)
  lens: 0.015, // how far the lens's field of view may be off, as a share (one standard deviation)
  priorWeight: 2, // one standard deviation of gravity or the lens weighs as much as this many pixels off
  tiltLimit: 2.5, // degrees: the court kept may not have the phone tilted or off level further from gravity than this
  lensLimit: 0.015, // nor the lens wider or narrower than this share
  tape: 12, // pixels: a far crossing this close to the net's white band in the picture is not used
  throughMesh: true, // a far crossing seen through the net's mesh is asked about (beside its band, it never is)
  spacing: [16, 18], // the spots looked at in step 1, pixels apart across and down
  quality: 5, // the line finder's own measure below which an answer is no answer (as Mark)
  pick: 3, // pixels: how close to where the guess puts it a crossing is looked for
  agree: 1, // pixels: how close to where the court puts it every crossing kept must be
  farCm: 15, // and on the far half, how close along the court (centimetres)
  farPx: FAR.pixel * 100, // centimetres of court along the far baseline's middle that one pixel may span (a wide lens
  // from low down spans 45 to 60: too coarse to call the far baseline; guide.js FAR, which Checks and calling use too)
  minFound: 6, // crossings on the ground that must be kept (Mark's refined court needs 6)
  near: 3, // of them on the near half (the centre T one of them)
  far: 1, // and on the far half (with the net's centre, which ties the far half to the near)
  markRms: 2.5, // pixels: how well Mark's own fit must fit them (what Mark calls refined)
  between: 3, // pixels: how close Mark's fit and the court kept must put every crossing in the picture
  budget: 10000, // spots asked about in an attempt (more only to finish refining a guess)
  looking: 0.65, // the share of them spent looking (step 1); the rest on guesses
  strong: 3, // a guess this strong (crossings it rests on, to a few pixels) is refined before the look is done
  firm: 4, // a crossing found by this many questions in step 1 may not lie inside the court kept, away from its lines,
  clear: 0.3, // metres: how far from every line of the court such a crossing must be to contradict it
  batch: 1500, // spots in one call to the line finder
};

/* ---------- the camera ---------- */

/* The camera, from where it is and which way it looks (as tools/court-picture.mjs draws it):
     x      metres right of the court's middle        back   metres behind the near baseline
     height metres up                                 yaw    degrees turned to the right
     pitch  degrees looking down                      roll   degrees turned clockwise about the way it looks
     f      the focal length in pixels; cx, cy the picture's middle */
export function cameraOf(p) {
  const C = [p.x, -COURT.halfL - p.back, p.height];
  const yaw = p.yaw * RAD;
  const pitch = p.pitch * RAD;
  const fwd = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), -Math.sin(pitch)];
  const right0 = unit([fwd[1], -fwd[0], 0]);
  const down0 = cross(fwd, right0);
  const cr = Math.cos(p.roll * RAD);
  const sr = Math.sin(p.roll * RAD);
  const right = [cr * right0[0] + sr * down0[0], cr * right0[1] + sr * down0[1], cr * right0[2] + sr * down0[2]];
  const down = [-sr * right0[0] + cr * down0[0], -sr * right0[1] + cr * down0[1], -sr * right0[2] + cr * down0[2]];
  return { C, fwd, right, down, f: p.f, cx: p.cx, cy: p.cy };
}

// A point (metres; z up) in the picture, or null behind the camera.
export function project(cam, X, Y, Z = 0) {
  const d = [X - cam.C[0], Y - cam.C[1], Z - cam.C[2]];
  const z = dot(cam.fwd, d);
  if (z <= 0.05) return null;
  return { u: (cam.f * dot(cam.right, d)) / z + cam.cx, v: (cam.f * dot(cam.down, d)) / z + cam.cy };
}

// The court's ground to the picture, as a homography (court X, Y in metres to pixels).
export function homographyOf(cam) {
  const { C, fwd, right, down, f, cx, cy } = cam;
  const row = (a) => [a[0], a[1], -dot(a, C)];
  const r = row(right);
  const d = row(down);
  const w = row(fwd);
  const H = [
    [f * r[0] + cx * w[0], f * r[1] + cx * w[1], f * r[2] + cx * w[2]],
    [f * d[0] + cy * w[0], f * d[1] + cy * w[1], f * d[2] + cy * w[2]],
    [w[0], w[1], w[2]],
  ];
  const k = H[2][2];
  return H.map((rw) => rw.map((v) => v / k));
}

/* The tilt and level gravity gives, as the picture sees them: the front camera looks out of the screen, so its picture
   turns the other way from the screen's level (tools/court-picture.mjs gravityFor). */
export function fromGravity(gravity, camera = 'front') {
  const level = levelFrom(gravity, camera === 'front' ? 'front' : 'back');
  if (!level) return null;
  return { pitch: level.tilt, roll: camera === 'front' ? -level.roll : level.roll };
}

export const lensOf = (w, h, fov) => ({ f: (w / 2) / Math.tan((fov * RAD) / 2), cx: w / 2, cy: h / 2, w, h });
export const poseCam = (pose, K) => cameraOf({ ...pose, f: K.f * (pose.fs || 1), cx: K.cx, cy: K.cy });

/* ---------- the crossings ---------- */

/* Each crossing: where it is (metres), the two lines through it (a step along each), and which way each line runs from
   it: -1 or +1 for a line that ends there (a T's stem, or an arm of an L), 0 for one that runs on both ways. The court's
   sixteen on the ground (geometry.js KEYPOINTS), then the net's centre: the middle of its white band, over the white
   centre strap that holds it down (the band sags from 1.07 m at the posts to 0.914 m in the middle). */
const W2 = COURT.lw / 2;
const BAND = 0.055;
const NET_Z = COURT.netC - BAND / 2;
const sag = (x) => (COURT.netP - COURT.netC) * Math.min(1, Math.abs(x) / 6.4);
export const POINTS = KEYPOINTS.map(([X, Y]) => {
  const L = COURT.halfL - W2;
  const onBase = Math.abs(Math.abs(Y) - L) < 0.01;
  const xmax = onBase ? COURT.halfD - W2 : COURT.halfS - W2;
  const across = X - 0.01 > -xmax && X + 0.01 < xmax ? 0 : X - 0.01 > -xmax ? -1 : 1;
  const along = Math.abs(X) < 0.01 || onBase ? (Y > 0 ? -1 : 1) : 0;
  // the centre marks (where the short mark meets the baseline) are too small for the line finder
  const tiny = Math.abs(X) < 0.01 && onBase;
  return { at: [X, Y, 0], a: [0.3, 0, 0], b: [0, 0.3, 0], arms: [across, along], ground: true, asked: !tiny };
});
export const NET = POINTS.length;
POINTS.push({ at: [0, 0, NET_Z], a: [0.3, 0, sag(0.3)], b: [0, 0, -0.3], arms: [0, 1], ground: false, asked: true });
export const CENTRE_T = KEYPOINTS.findIndex(([X, Y]) => Math.abs(X) < 0.01 && Math.abs(Y + COURT.svc - W2) < 0.01);
const FAR_LEFT_T = KEYPOINTS.findIndex(([X, Y]) => Math.abs(X + COURT.halfS - W2) < 0.01 && Math.abs(Y - COURT.halfL + W2) < 0.01);
const FAR_RIGHT_T = KEYPOINTS.findIndex(([X, Y]) => Math.abs(X - COURT.halfS + W2) < 0.01 && Math.abs(Y - COURT.halfL + W2) < 0.01);
const SVC_LEFT = KEYPOINTS.findIndex(([X, Y]) => Math.abs(X + COURT.halfS - W2) < 0.01 && Math.abs(Y + COURT.svc - W2) < 0.01);
const SVC_RIGHT = KEYPOINTS.findIndex(([X, Y]) => Math.abs(X - COURT.halfS + W2) < 0.01 && Math.abs(Y + COURT.svc - W2) < 0.01);
const BASE_LEFT = KEYPOINTS.findIndex(([X, Y]) => Math.abs(X + COURT.halfS - W2) < 0.01 && Math.abs(Y + COURT.halfL - W2) < 0.01);
const BASE_RIGHT = KEYPOINTS.findIndex(([X, Y]) => Math.abs(X - COURT.halfS + W2) < 0.01 && Math.abs(Y + COURT.halfL - W2) < 0.01);

// A crossing in the picture: where it is, and a step along each of its lines (or null).
function sight(cam, k) {
  const P = POINTS[k];
  const [X, Y, Z] = P.at;
  const p = project(cam, X, Y, Z);
  const a = project(cam, X + P.a[0], Y + P.a[1], Z + P.a[2]);
  const b = project(cam, X + P.b[0], Y + P.b[1], Z + P.b[2]);
  return p && a && b ? { p, a, b } : null;
}

/* Whether a far crossing is seen through the net, or right beside the net's white band: there the band and the line
   merge, and what the line finder answers belongs to neither. */
export function byTheNet(cam, k, px) {
  const [X, Y] = POINTS[k].at;
  if (!POINTS[k].ground || Y <= 0) return false;
  const C = cam.C;
  const t = -C[1] / (Y - C[1]);
  const x = C[0] + t * (X - C[0]);
  const z = C[2] * (1 - t);
  const top = COURT.netC + sag(x);
  if (z < top + 0.02 && !SEARCH.throughMesh) return true;
  const g = project(cam, X, Y, 0);
  const n = project(cam, x, 0, top);
  return !g || !n || Math.hypot(n.u - g.u, n.v - g.v) < px;
}

const turnBy = (e, a) => [e[0] * Math.cos(a) - e[1] * Math.sin(a), e[0] * Math.sin(a) + e[1] * Math.cos(a)];

/* What to ask the line finder about crossing k: [u, v, e1u, e1v, e2u, e2v], or null when it isn't in the picture.
   turn: degrees by which a line that ends here is turned away from the other (0: as it runs). */
export function askFor(cam, k, turn, size, margin = 30) {
  const s = sight(cam, k);
  if (!s) return null;
  const { p } = s;
  if (!(p.u > margin && p.v > margin && p.u < size.w - margin && p.v < size.h - margin)) return null;
  const n = (q) => { const dx = q.u - p.u; const dy = q.v - p.v; const l = Math.hypot(dx, dy); return l > 1e-9 ? [dx / l, dy / l] : null; };
  let e1 = n(s.a);
  let e2 = n(s.b);
  if (!e1 || !e2) return null;
  const [ax, ay] = POINTS[k].arms;
  if (turn) {
    // the arm that ends here, turned away from the other line (but never past square to it)
    const away = (e, arm, other) => {
      const v = [e[0] * arm, e[1] * arm];
      const angle = Math.acos(Math.min(1, Math.abs(v[0] * other[0] + v[1] * other[1]))) * DEG;
      const by = Math.max(0, Math.min(turn, 90 - angle));
      if (!by) return v;
      const c = [turnBy(v, by * RAD), turnBy(v, -by * RAD)];
      const cosTo = (q) => Math.abs(q[0] * other[0] + q[1] * other[1]);
      return cosTo(c[0]) < cosTo(c[1]) ? c[0] : c[1];
    };
    const f1 = ax ? away(e1, ax, e2) : e1;
    const f2 = ay ? away(e2, ay, e1) : e2;
    e1 = f1;
    e2 = f2;
  }
  return [p.u, p.v, e1[0], e1[1], e2[0], e2[1]];
}

/* Each crossing is asked about in several ways: [turn, along its first line, along its second, then across and down],
   pixels moved in the way the line runs from the crossing. The line finder's answer depends on how it is asked where
   it goes wrong, and not where it goes right, so between them the ways find most crossings exactly (on rendered
   courts, with the phone's true place, 7 crossings in 10 setups out of 8, where one way finds 4). */
export const WAYS = [
  [8, 0, 0], [12, 0, 0], [16, 0, 0], [22, 0, 0],
  [8, 0, -5], [12, 0, -5], [16, 0, -5],
  [8, 0, 5], [12, 0, 5], [16, 0, 5],
  [8, 5, 0], [8, -5, 0], [12, 5, 0], [12, -5, 0],
  [0, 0, -5], [0, 0, 0],
];
// a first look around where a guess puts each crossing: two ways, at spots 15 pixels apart
export const WIDE = [];
for (const du of [-15, 0, 15]) for (const dv of [-15, 0, 15]) for (const t of [12, 16]) WIDE.push([t, 0, 0, du, dv]);

// Every crossing of the court in the picture, asked each of those ways; not those the net is in front of.
export function askAll(cam, size, o = SEARCH, ways = WAYS) {
  const out = [];
  for (let k = 0; k < POINTS.length; k++) {
    if (!POINTS[k].asked || byTheNet(cam, k, o.tape)) continue;
    const [ax, ay] = POINTS[k].arms;
    for (const [t, s1, s2, du = 0, dv = 0] of ways) {
      const a = askFor(cam, k, t, size);
      if (!a) break;
      const d1 = s1 * (ax || 1);
      const d2 = s2 * (ay || 1);
      out.push({ ask: [a[0] + d1 * a[2] + d2 * a[4] + du, a[1] + d1 * a[3] + d2 * a[5] + dv, a[2], a[3], a[4], a[5]], type: k });
    }
  }
  return out;
}

// Answers to a batch, with what each question was about: { u, v, q, type }.
function takeAnswers(questions, res, quality) {
  const out = [];
  for (let i = 0; i < questions.length; i++) {
    const r = res[i];
    if (!r || !(r[2] >= quality) || !Number.isFinite(r[0]) || !Number.isFinite(r[1])) continue;
    const a = questions[i].ask;
    if (Math.hypot(r[0] - a[0], r[1] - a[1]) > 31) continue;
    out.push({ u: r[0], v: r[1], q: r[2], type: questions[i].type });
  }
  return out;
}

/* ---------- 1. Look ---------- */

// what is looked for at first: the centre T (found best), the net's centre, the service line's and the near
// baseline's T's at the singles sidelines, and the far baseline's
export const SCANNED = [CENTRE_T, NET, SVC_LEFT, SVC_RIGHT, BASE_LEFT, BASE_RIGHT, FAR_LEFT_T, FAR_RIGHT_T];
const WEIGHT = { [CENTRE_T]: 2, [NET]: 1.5 };

/* Where those crossings land, over every place the phone may be (heights 1.5 to 3.5 m, 2 to 8 m back, 2 m either side
   of the middle, turned up to 14 degrees, with gravity's tilt and level): each spot of a grid, with the directions its
   lines run there, is a question; those landed on most often are asked first. [{ ask, type, weight }] */
function planSlice(bins, K, level, o, height) {
  const [su, sv] = o.spacing;
  const size = { w: K.w, h: K.h };
  for (let back = 2; back <= 8.01; back += 1.5) {
    for (let x = -2; x <= 2.01; x += 0.5) {
      for (let yaw = -14; yaw <= 14.01; yaw += 2) {
        const cam = cameraOf({ x, back, height, yaw, pitch: level.pitch, roll: level.roll, f: K.f, cx: K.cx, cy: K.cy });
        for (const k of SCANNED) {
          if (byTheNet(cam, k, o.tape)) continue;
          const a = askFor(cam, k, 12, size, 24);
          if (!a) continue;
          const a1 = ((Math.atan2(a[3], a[2]) * DEG) % 180 + 180) % 180;
          const a2 = ((Math.atan2(a[5], a[4]) * DEG) % 180 + 180) % 180;
          const key = `${k}:${Math.floor(a[0] / su)}:${Math.floor(a[1] / sv)}:${Math.round(a2 / 16) % 12}:${Math.round(a1 / 10) % 18}`;
          let b = bins.get(key);
          if (!b) { b = { type: k, n: 0, u: 0, v: 0, e1: [0, 0], e2: [0, 0] }; bins.set(key, b); }
          b.n++;
          b.u += a[0];
          b.v += a[1];
          // directions averaged as lines (either way along a line is the same line)
          const s1 = b.e1[0] * a[2] + b.e1[1] * a[3] < 0 ? -1 : 1;
          const s2 = b.e2[0] * a[4] + b.e2[1] * a[5] < 0 ? -1 : 1;
          b.e1 = [b.e1[0] + s1 * a[2], b.e1[1] + s1 * a[3]];
          b.e2 = [b.e2[0] + s2 * a[4], b.e2[1] + s2 * a[5]];
        }
      }
    }
  }
}

function planOf(bins) {
  const out = [];
  for (const b of bins.values()) {
    const l1 = Math.hypot(b.e1[0], b.e1[1]);
    const l2 = Math.hypot(b.e2[0], b.e2[1]);
    out.push({ ask: [b.u / b.n, b.v / b.n, b.e1[0] / l1, b.e1[1] / l1, b.e2[0] / l2, b.e2[1] / l2], type: b.type, weight: b.n * (WEIGHT[b.type] || 1) });
  }
  out.sort((p, q) => q.weight - p.weight);
  return out;
}

const HEIGHTS = [1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5];

export function planScan(K, level, o = SEARCH) {
  const bins = new Map();
  for (const height of HEIGHTS) planSlice(bins, K, level, o, height);
  return planOf(bins);
}

// The same, made a height at a time with a pause between (the phone's screen keeps moving), and kept: gravity read
// again to a quarter of a degree, on the same lens, asks for the same plan.
const plans = new Map();
const pause = () => new Promise((r) => setTimeout(r, 0));
export async function planFor(K, level, o = SEARCH) {
  const q = (v) => Math.round(v * 4) / 4;
  const key = `${K.w}x${K.h}:${K.f.toFixed(1)}:${q(level.pitch)}:${q(level.roll)}`;
  if (plans.has(key)) return plans.get(key);
  const at = { pitch: q(level.pitch), roll: q(level.roll) };
  const bins = new Map();
  for (const height of HEIGHTS) {
    planSlice(bins, K, at, o, height);
    await pause();
  }
  const plan = planOf(bins);
  if (plans.size > 6) plans.clear();
  plans.set(key, plan);
  return plan;
}

// Answers within 2 pixels of each other are one crossing: { u, v, q, types: Set, n (how many questions found it) }
export function gather(answers, near = 2) {
  const groups = [];
  const cell = new Map();
  for (const a of answers) {
    let hit = null;
    const cu = Math.floor(a.u / 8);
    const cv = Math.floor(a.v / 8);
    for (let du = -1; du <= 1 && !hit; du++) {
      for (let dv = -1; dv <= 1 && !hit; dv++) {
        const list = cell.get(`${cu + du}:${cv + dv}`);
        if (!list) continue;
        for (const g of list) if (Math.hypot(g.u - a.u, g.v - a.v) <= near) { hit = g; break; }
      }
    }
    if (hit) {
      hit.types.add(a.type);
      hit.n++;
      if (a.q > hit.q) hit.q = a.q;
    } else {
      const g = { u: a.u, v: a.v, q: a.q, types: new Set([a.type]), n: 1 };
      groups.push(g);
      const k = `${cu}:${cv}`;
      if (!cell.has(k)) cell.set(k, []);
      cell.get(k).push(g);
    }
  }
  return groups;
}

/* ---------- 2. Guess ---------- */

// The ray through a pixel, as where it meets the ground for a camera 1 m up facing straight along the court.
export function groundRay(level0, u, v) {
  const a = (u - level0.cx) / level0.f;
  const b = (v - level0.cy) / level0.f;
  const d = [level0.right[0] * a + level0.down[0] * b + level0.fwd[0], level0.right[1] * a + level0.down[1] * b + level0.fwd[1], level0.right[2] * a + level0.down[2] * b + level0.fwd[2]];
  if (d[2] >= -1e-4) return null;
  return [d[0] / -d[2], d[1] / -d[2]];
}

/* Two crossings seen along rays g1 and g2 (groundRay) that are the court's points P1 and P2 (each with its height):
   with gravity's tilt and level, the camera's height, turn and place follow. Seen from a camera h up, a point z up lies
   (h - z) times along its ray; the court is the picture of the ground turned, moved and scaled by that. Up to two
   answers. */
export function posesFromPair(g1, g2, P1, P2, level) {
  const a = [g1[0] - g2[0], g1[1] - g2[1]];
  const b = [P2[2] * g2[0] - P1[2] * g1[0], P2[2] * g2[1] - P1[2] * g1[1]];
  const dP = [P1[0] - P2[0], P1[1] - P2[1]];
  const A = a[0] * a[0] + a[1] * a[1];
  const B = a[0] * b[0] + a[1] * b[1];
  const C = b[0] * b[0] + b[1] * b[1] - (dP[0] * dP[0] + dP[1] * dP[1]);
  if (A < 1e-9) return [];
  const disc = B * B - A * C;
  if (disc < 0) return [];
  const out = [];
  for (const sgn of [1, -1]) {
    const height = (-B + sgn * Math.sqrt(disc)) / A;
    if (!(height > Math.max(P1[2], P2[2]) + 0.3)) continue;
    const v = [height * a[0] + b[0], height * a[1] + b[1]];
    const yaw = Math.atan2(v[1], v[0]) - Math.atan2(dP[1], dP[0]);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const r = height - P1[2];
    const fx = P1[0] - r * (g1[0] * c + g1[1] * s);
    const fy = P1[1] - r * (-g1[0] * s + g1[1] * c);
    let yd = (yaw * DEG) % 360;
    if (yd > 180) yd -= 360;
    if (yd < -180) yd += 360;
    out.push({ x: fx, back: -fy - COURT.halfL, height, yaw: yd, pitch: level.pitch, roll: level.roll, fs: 1 });
    if (disc === 0) break;
  }
  return out;
}

const plausible = (p) => p && p.height > 1 && p.height < 4.6 && p.back > 0.5 && p.back < 11 && Math.abs(p.x) < 3.6 && Math.abs(p.yaw) < 20;

// The pairs tried: the centre T or the net's centre with each of the others, and the others' left and right.
const PAIRS = [
  [CENTRE_T, NET], [CENTRE_T, SVC_LEFT], [CENTRE_T, SVC_RIGHT], [CENTRE_T, BASE_LEFT], [CENTRE_T, BASE_RIGHT],
  [CENTRE_T, FAR_LEFT_T], [CENTRE_T, FAR_RIGHT_T], [NET, SVC_LEFT], [NET, SVC_RIGHT], [NET, FAR_LEFT_T], [NET, FAR_RIGHT_T],
  [SVC_LEFT, SVC_RIGHT], [BASE_LEFT, BASE_RIGHT], [FAR_LEFT_T, FAR_RIGHT_T], [SVC_LEFT, FAR_LEFT_T], [SVC_RIGHT, FAR_RIGHT_T],
];

/* Every place that two crossings found make (each found by two questions or more: one found by a single question is
   as often something that merely looks like a crossing), scored by how many of the crossings looked for it puts on a
   crossing found by questions about them, within `reach` pixels. The most promising are grown: fitted to what they
   rest on, looked at again more closely, fitted again, and scored within `tight` pixels. A place that is the court's
   sharpens, as every crossing it rests on is the court's to a fraction of a pixel; one that rests on crossings that
   only happened to be near doesn't. Returns the best few, each { pose, score }, best first. */
export function guesses(groups, K, level, opts = {}) {
  const o = { ...SEARCH, reach: 30, grow: [15, 8], tight: 4, keep: 8, shortlist: 60, support: 2, many: 5, most: 40, ...opts };
  const size = { w: K.w, h: K.h };
  const level0 = cameraOf({ x: 0, back: 0, height: 1, yaw: 0, pitch: level.pitch, roll: level.roll, f: K.f, cx: K.cx, cy: K.cy });
  const byType = new Map();
  const cell = new Map();
  for (const g of groups) {
    if (g.n < o.support) continue;
    g.ray = g.ray || groundRay(level0, g.u, g.v);
    for (const t of g.types) {
      if (g.ray) {
        if (!byType.has(t)) byType.set(t, []);
        byType.get(t).push(g);
      }
      const k = `${t}:${Math.floor(g.u / 32)}:${Math.floor(g.v / 32)}`;
      if (!cell.has(k)) cell.set(k, []);
      cell.get(k).push(g);
    }
  }
  const nearest = (t, u, v, reach) => {
    let best = null;
    let bd = reach;
    const cu = Math.floor(u / 32);
    const cv = Math.floor(v / 32);
    for (let du = -1; du <= 1; du++) {
      for (let dv = -1; dv <= 1; dv++) {
        const list = cell.get(`${t}:${cu + du}:${cv + dv}`);
        if (!list) continue;
        for (const g of list) { const d = Math.hypot(g.u - u, g.v - v); if (d < bd) { bd = d; best = g; } }
      }
    }
    return best ? { g: best, d: bd } : null;
  };
  // the crossings looked for that a pose puts in the picture, each with what was found near it
  const support = (pose, reach) => {
    const cam = poseCam(pose, K);
    let score = 0;
    let seen = 0;
    const by = [];
    for (const k of SCANNED) {
      if (byTheNet(cam, k, o.tape)) continue;
      const s = sight(cam, k);
      if (!s || s.p.u < 24 || s.p.v < 24 || s.p.u > size.w - 24 || s.p.v > size.h - 24) continue;
      seen++;
      const n = nearest(k, s.p.u, s.p.v, reach);
      // a crossing found by more questions counts for more: the court's come back from many, strays from few
      if (n) { score += (1 - n.d / reach) * Math.min(1, n.g.n / o.many); by.push({ type: k, u: n.g.u, v: n.g.v }); }
    }
    return { score, seen, by };
  };
  const found = [];
  // the crossings found by the most questions first, and not too many: the pairs grow as their square
  for (const list of byType.values()) list.sort((p, q) => q.n - p.n).splice(o.most);
  for (const [ka, kb] of PAIRS) {
    const A = byType.get(ka);
    const B = byType.get(kb);
    if (!A || !B) continue;
    for (const a of A) {
      for (const b of B) {
        if (a === b) continue;
        for (const pose of posesFromPair(a.ray, b.ray, POINTS[ka].at, POINTS[kb].at, level)) {
          if (!plausible(pose)) continue;
          const sup = support(pose, o.reach);
          if (sup.seen >= 3 && sup.by.length >= 3) found.push({ pose, score: sup.score, by: sup.by });
        }
      }
    }
  }
  found.sort((p, q) => q.score - p.score);
  const sharp = [];
  for (const f of found.slice(0, o.shortlist)) {
    let pose = f.pose;
    let by = f.by;
    for (const reach of o.grow) {
      pose = fitPose(pose, by, K, level, { ...o, scales: [1e6] }, true);
      if (!plausible(pose)) break;
      by = support(pose, reach).by;
      if (by.length < 3) break;
    }
    if (!plausible(pose) || by.length < 3) continue;
    pose = fitPose(pose, by, K, level, { ...o, scales: [1e6] }, true);
    const sup = support(pose, o.tight);
    if (sup.seen >= 3 && sup.score >= 1.2) sharp.push({ pose, score: sup.score });
  }
  sharp.sort((p, q) => q.score - p.score);
  // the same guess reached from different pairs is one guess
  const out = [];
  for (const f of sharp) {
    const c = project(poseCam(f.pose, K), 0, -COURT.svc);
    const same = out.some((g) => {
      const d = project(poseCam(g.pose, K), 0, -COURT.svc);
      return c && d && Math.hypot(c.u - d.u, c.v - d.v) < 6 && Math.abs(g.pose.height - f.pose.height) / f.pose.height < 0.04;
    });
    if (!same) out.push(f);
    if (out.length >= o.keep) break;
  }
  return out;
}

/* ---------- 3. Ask, and fit ---------- */

const VEC = ['x', 'back', 'height', 'yaw', 'pitch', 'roll', 'fs'];
const STEP = [1e-3, 1e-3, 1e-3, 1e-3, 1e-3, 1e-3, 1e-5];
const toPose = (q) => ({ x: q[0], back: q[1], height: q[2], yaw: q[3], pitch: q[4], roll: q[5], fs: q[6] });

/* How far each answer is from the two lines of its crossing, for a pose: two numbers an answer, pixels. An answer that
   is right along one line and wrong along the other (the line finder's weak spot) is near the first only. */
function lineResiduals(q, answers, K) {
  const cam = poseCam(toPose(q), K);
  const out = new Array(answers.length * 2);
  const at = new Map();
  for (let i = 0; i < answers.length; i++) {
    const a = answers[i];
    let g = at.get(a.type);
    if (!g) {
      const s = sight(cam, a.type);
      if (s) {
        const n1 = [-(s.a.v - s.p.v), s.a.u - s.p.u];
        const n2 = [-(s.b.v - s.p.v), s.b.u - s.p.u];
        const l1 = Math.hypot(n1[0], n1[1]);
        const l2 = Math.hypot(n2[0], n2[1]);
        g = { p: s.p, n1: [n1[0] / l1, n1[1] / l1], n2: [n2[0] / l2, n2[1] / l2] };
      } else g = { p: null };
      at.set(a.type, g);
    }
    if (!g.p) { out[2 * i] = 1e3; out[2 * i + 1] = 1e3; continue; }
    const du = a.u - g.p.u;
    const dv = a.v - g.p.v;
    out[2 * i] = du * g.n1[0] + dv * g.n1[1];
    out[2 * i + 1] = du * g.n2[0] + dv * g.n2[1];
  }
  return out;
}

// How far each crossing found is from where a pose puts it: across and down, pixels.
function pointResiduals(q, points, K) {
  const cam = poseCam(toPose(q), K);
  const out = new Array(points.length * 2);
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const [X, Y, Z] = POINTS[a.type].at;
    const p = project(cam, X, Y, Z);
    out[2 * i] = p ? a.u - p.u : 1e3;
    out[2 * i + 1] = p ? a.v - p.v : 1e3;
  }
  return out;
}

// what gravity and the lens say, as residuals beside the picture's
function priorResiduals(q, level, o) {
  const w = o.priorWeight;
  return [(w * (q[4] - level.pitch)) / o.gravity, (w * (q[5] - level.roll)) / o.gravity, (w * (q[6] - 1)) / o.lens];
}

function solve(A, b) {
  const n = b.length;
  const M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    if (p !== c) { const t = M[p]; M[p] = M[c]; M[c] = t; }
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x.every(Number.isFinite) ? x : null;
}

/* The pose that best fits the answers, gravity and the lens: a damped Gauss-Newton fit whose weights leave out what
   doesn't fit, ever more strictly (opts.scales, pixels). points: the answers are crossings found (both directions
   count); otherwise each answer counts only along the line it agrees with, each crossing has one say however many
   ways it was asked, and the lens is the phone's own (the picture's scale and the phone's distance trade off there). */
export function fitPose(start, answers, K, level, opts = {}, points = false) {
  const o = { ...SEARCH, ...opts };
  const residuals = points ? pointResiduals : lineResiduals;
  let q = VEC.map((k) => (k === 'fs' ? start.fs || 1 : start[k]));
  if (!answers.length) return toPose(q);
  const free = points ? q.length : q.length - 1;
  if (!points) q[6] = 1;
  const share = new Map();
  for (const a of answers) share.set(a.type, (share.get(a.type) || 0) + 1);
  const tukey = (r, c) => { const t = r / c; return Math.abs(t) >= 1 ? 0 : (1 - t * t) * (1 - t * t); };
  for (const c of o.scales || [6, 3, 1.5]) {
    let lambda = 1e-3;
    for (let it = 0; it < 6; it++) {
      const r0 = residuals(q, answers, K);
      const w = r0.map((r, i) => tukey(r, c) / (points ? 1 : share.get(answers[i >> 1].type)));
      if (!points) {
        for (let i = 0; i < w.length; i += 2) {
          const a = Math.abs(r0[i]);
          const b = Math.abs(r0[i + 1]);
          if (b > 3 * a + 1) w[i + 1] = 0;
          else if (a > 3 * b + 1) w[i] = 0;
        }
      }
      const p0 = priorResiduals(q, level, o);
      const cost = (r, p) => { let s = 0; for (let i = 0; i < r.length; i++) s += w[i] * r[i] * r[i]; for (const v of p) s += v * v; return s; };
      const c0 = cost(r0, p0);
      const all = r0.concat(p0);
      const wAll = w.concat(p0.map(() => 1));
      const J = [];
      for (let j = 0; j < free; j++) {
        const qa = q.slice();
        qa[j] += STEP[j];
        const ra = residuals(qa, answers, K).concat(priorResiduals(qa, level, o));
        J.push(ra.map((v, i) => (v - all[i]) / STEP[j]));
      }
      const A = [];
      const g = new Array(free).fill(0);
      for (let a = 0; a < free; a++) {
        A.push(new Array(free).fill(0));
        for (let i = 0; i < all.length; i++) g[a] -= wAll[i] * J[a][i] * all[i];
        for (let b = 0; b <= a; b++) { let s = 0; for (let i = 0; i < all.length; i++) s += wAll[i] * J[a][i] * J[b][i]; A[a][b] = s; A[b][a] = s; }
      }
      let improved = false;
      for (let tries = 0; tries < 6 && !improved; tries++) {
        const M = A.map((row, a) => row.map((v, b) => (a === b ? v * (1 + lambda) + 1e-9 : v)));
        const d = solve(M, g);
        if (!d) { lambda *= 10; continue; }
        const qn = q.map((v, j) => (j < free ? v + d[j] : v));
        const c1 = cost(residuals(qn, answers, K), priorResiduals(qn, level, o));
        if (c1 < c0) { q = qn; lambda = Math.max(1e-6, lambda / 4); improved = true; } else lambda *= 10;
      }
      if (!improved) break;
    }
  }
  return toPose(q);
}

/* ---------- 4. Decide ---------- */

// four court points of which no three lie on one line: the court is pinned down by them, not just a line of it
function spread(points) {
  const n = points.length;
  const col = (a, b, c) => Math.abs((b.X - a.X) * (c.Y - a.Y) - (b.Y - a.Y) * (c.X - a.X)) < 1e-3;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    if (col(points[i], points[j], points[k])) continue;
    for (let l = k + 1; l < n; l++) {
      if (!col(points[i], points[j], points[l]) && !col(points[i], points[k], points[l]) && !col(points[j], points[k], points[l])) return true;
    }
  }
  return false;
}

// how far the camera looks down and is off level, from a calibration (to set against gravity)
export function tiltOf(cal) {
  const pitch = Math.asin(Math.max(-1, Math.min(1, -cal.r3[2]))) * DEG;
  const roll = Math.asin(Math.max(-1, Math.min(1, -cal.r3[0] / Math.cos(pitch * RAD)))) * DEG;
  return { pitch, roll };
}

/* The court, or why not.
   1. A crossing is a candidate where two of the ways it was asked agree on it, to 0.6 px, within `pick` pixels of
      where the pose puts it (the line finder's wrong answers depend on how it was asked; and only answers near the
      pose are looked at, so a crossing elsewhere is never taken for this one).
   2. The pose is fitted again to the candidates alone, held to gravity and the lens, and the one furthest from it let
      go, again and again, until every one left is within `agree` pixels. The pose has four numbers of its own
      (gravity and the lens hold the rest), so a few answers that are off can't bend it to fit them, as they can bend
      a homography's eight.
   3. The court is kept only if:
      - at least minFound crossings on the ground are left, `near` of them on the near half (the centre T one of them)
        and `far` on the far half, spread over the court (four with no three on a line); and the net's centre;
      - Mark's own fit to them (calibrateFromPoints) is refined by Mark's standard (rms within markRms), and it and the
        pose put every crossing of the court in the picture within `between` pixels of each other;
      - every crossing of the near half in the picture was answered on at least one of its lines where the court puts
        it (the near half is large and has no net in front: a court with nothing found on its lines there isn't this
        court);
      - the pose has the camera tilted and level within tiltLimit of gravity, so does Mark's fit, the lens is within
        lensLimit of the phone's, and the phone is somewhere it can be.
   The court kept is the pose's (as calibrationFrom makes a court from a homography): it is held to the court's true
   shape by gravity and the lens, where Mark's fit, from crossings alone, bends to the ones a fraction of a pixel off. */
export function decide(pose0, answers, K, level, opts = {}) {
  const o = { ...SEARCH, ...opts };
  const size = { w: K.w, h: K.h };
  const inPicture = (p) => p && p.u > 30 && p.v > 30 && p.u < size.w - 30 && p.v < size.h - 30;
  const cam0 = poseCam(pose0, K);
  const cands = [];
  for (let k = 0; k < POINTS.length; k++) {
    if (!POINTS[k].asked || byTheNet(cam0, k, o.tape)) continue;
    const s = sight(cam0, k);
    if (!s || !inPicture(s.p)) continue;
    const { p } = s;
    const close = answers.filter((a) => a.type === k && Math.hypot(a.u - p.u, a.v - p.v) <= o.pick + 0.6);
    let best = null;
    for (const a of close) {
      const with_ = close.filter((b) => Math.hypot(b.u - a.u, b.v - a.v) <= 0.6);
      if (with_.length < 2) continue;
      const u = with_.reduce((sum, b) => sum + b.u, 0) / with_.length;
      const v = with_.reduce((sum, b) => sum + b.v, 0) / with_.length;
      const d = Math.hypot(u - p.u, v - p.v);
      if (d <= o.pick && (!best || with_.length > best.n || (with_.length === best.n && d < best.d))) best = { u, v, d, n: with_.length };
    }
    if (best) cands.push({ type: k, u: best.u, v: best.v });
  }
  let pts = cands.slice();
  let pose = pose0;
  while (pts.length >= o.minFound) {
    pose = fitPose(pose, pts, K, level, { ...o, scales: [1e6] }, true);
    const cam = poseCam(pose, K);
    let worst = -1;
    let wd = o.agree;
    pts.forEach((q, i) => {
      const [X, Y, Z] = POINTS[q.type].at;
      const p = project(cam, X, Y, Z);
      // how far off it may be: `agree` pixels, and on the far half no more than farCm along the court, where a pixel
      // spans up to half a metre (a wide lens, from low down)
      let tol = o.agree;
      if (Y > 0 && Z === 0 && p) {
        const q2 = project(cam, X, Y + 0.1, 0);
        if (q2) tol = Math.min(tol, (o.farCm / 10) * Math.hypot(q2.u - p.u, q2.v - p.v));
      }
      const d = p ? Math.hypot(p.u - q.u, p.v - q.v) : 1e9;
      if (d > tol && d - tol > wd - o.agree) { wd = d - tol + o.agree; worst = i; }
    });
    if (worst < 0) break;
    pts.splice(worst, 1);
  }
  const cam = poseCam(pose, K);
  // what was found on the near half's lines, where the court puts its crossings
  let expected = 0;
  let nearSeen = 0;
  let nearLined = 0;
  for (let k = 0; k < POINTS.length; k++) {
    if (!POINTS[k].asked || !POINTS[k].ground) continue;
    const s = sight(cam, k);
    if (!s || !inPicture(s.p)) continue;
    expected++;
    if (POINTS[k].at[1] >= 0) continue;
    nearSeen++;
    const { p } = s;
    const onLine = (a, e) => { const n = [-(e.v - p.v), e.u - p.u]; const l = Math.hypot(n[0], n[1]); return Math.abs(((a.u - p.u) * n[0] + (a.v - p.v) * n[1]) / l) <= 1; };
    if (answers.some((a) => a.type === k && Math.hypot(a.u - p.u, a.v - p.v) <= 20 && (onLine(a, s.a) || onLine(a, s.b)))) nearLined++;
  }
  const ground = pts.filter((q) => POINTS[q.type].ground);
  const stats = { expected, candidates: cands.length, kept: ground.length, net: pts.some((q) => q.type === NET), near: `${nearLined}/${nearSeen}`, types: pts.map((q) => q.type).join(',') };
  const no = (why) => ({ ok: false, why, pose, ...stats });
  if (ground.length < o.minFound) return no('too few crossings agree');
  if (!pts.some((q) => q.type === CENTRE_T)) return no('the centre T is not among them');
  if (!pts.some((q) => q.type === NET)) return no('the net does not agree');
  if (ground.filter((q) => POINTS[q.type].at[1] < 0).length < o.near || ground.filter((q) => POINTS[q.type].at[1] > 0).length < o.far) return no('too few crossings agree on one half');
  const corr = ground.map((q) => ({ X: POINTS[q.type].at[0], Y: POINTS[q.type].at[1], u: q.u, v: q.v }));
  if (!spread(corr)) return no('the crossings found lie along one line');
  const mark = calibrateFromPoints(corr, K, { which: 'singles', refined: true });
  if (!mark.ok || !(mark.rms <= o.markRms)) return no('the crossings fit no court well');
  const H = homographyOf(cam);
  for (let k = 0; k < KEYPOINTS.length; k++) {
    const p = applyH(H, KEYPOINTS[k][0], KEYPOINTS[k][1]);
    if (!inPicture(p)) continue;
    const r = applyH(mark.H, KEYPOINTS[k][0], KEYPOINTS[k][1]);
    if (Math.hypot(r.u - p.u, r.v - p.v) > o.between) return no('the fit holds only at the crossings found');
  }
  if (nearLined < nearSeen) return no('a crossing of the near half has nothing found on its lines');
  const off = (a) => Math.max(Math.abs(a.pitch - level.pitch), Math.abs(a.roll - level.roll));
  if (off(tiltOf(mark)) > o.tiltLimit || off(pose) > o.tiltLimit) return no('the court found does not match how the phone is tilted');
  if (Math.abs((pose.fs || 1) - 1) > o.lensLimit) return no('the court found needs another lens');
  // where a pixel spans too much of the far half, the far baseline can't be pinned down well enough to call it
  const f0 = applyH(H, 0, COURT.halfL);
  const f1 = applyH(H, 0, COURT.halfL - 0.1);
  if (10 / Math.hypot(f1.u - f0.u, f1.v - f0.v) > o.farPx) return no('from here a pixel spans too much of the far baseline');
  let se = 0;
  for (const q of corr) { const r = applyH(H, q.X, q.Y); se += (r.u - q.u) ** 2 + (r.v - q.v) ** 2; }
  const cal = calibrationFrom(H, K, { which: 'singles', refined: true, points: corr.length, rms: Math.sqrt(se / corr.length) });
  if (!(cal.height > 0.8 && cal.height < 6 && cal.back > -0.5 && cal.back < 14 && Math.abs(cal.x) < 5)) return no('the court found would put the phone somewhere it cannot be');
  // the four corners Mark starts from, if the court is adjusted by hand
  const c = cornerPoints('singles');
  const marks = {};
  for (const name of Object.keys(c)) marks[name] = applyH(H, c[name][0], c[name][1]);
  return { ok: true, pose, cal: { ...cal, marks, found: corr.length, expected, auto: true, foundPoints: corr }, ...stats };
}

// The share of the court's crossings in the picture with an answer on one of their lines, within 1.5 px, near the
// crossing.
function lined(pose, answers, K, size, o) {
  const cam = poseCam(pose, K);
  let seen = 0;
  let on = 0;
  for (let k = 0; k < POINTS.length; k++) {
    if (!POINTS[k].asked || byTheNet(cam, k, o.tape)) continue;
    const s = sight(cam, k);
    if (!s || s.p.u < 30 || s.p.v < 30 || s.p.u > size.w - 30 || s.p.v > size.h - 30) continue;
    seen++;
    const { p } = s;
    const onLine = (a, e) => { const n = [-(e.v - p.v), e.u - p.u]; const l = Math.hypot(n[0], n[1]); return Math.abs(((a.u - p.u) * n[0] + (a.v - p.v) * n[1]) / l) <= 1.5; };
    if (answers.some((a) => a.type === k && Math.hypot(a.u - p.u, a.v - p.v) <= 20 && (onLine(a, s.a) || onLine(a, s.b)))) on++;
  }
  return seen ? on / seen : 0;
}

/* Whether what the look found contradicts a court: a crossing found by many questions (`firm`), which on that court
   lies on the ground in the court, a metre beside it or up to four metres behind its near baseline, more than `clear`
   metres from any of its lines, and not by the net in the picture. A court with a firm crossing in the middle of a
   service box, or on the ground just behind its baseline, is not the court in the picture: it has put its lines on
   other things (seen on rendered courts: a court shrunk into the band by the net, and one shrunk inside the real one).
   Answers the contradicting crossings. */
export function contradictions(cal, pose, groups, K, o = SEARCH) {
  const H = cal.H;
  const [a, b, c] = H[0];
  const [d, e, f] = H[1];
  const [g, h, i] = H[2];
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const Cc = d * h - e * g;
  const det = a * A + b * B + c * Cc;
  const inv = [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [Cc / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
  const cam = poseCam(pose, K);
  const segs = lineSegments();
  const out = [];
  for (const gr of groups) {
    if (gr.n < o.firm) continue;
    const w = inv[2][0] * gr.u + inv[2][1] * gr.v + inv[2][2];
    if (!(w > 0) && !(w < 0)) continue;
    const X = (inv[0][0] * gr.u + inv[0][1] * gr.v + inv[0][2]) / w;
    const Y = (inv[1][0] * gr.u + inv[1][1] * gr.v + inv[1][2]) / w;
    // on the ground in front of the camera: in the court, a metre beside it, or up to four behind its near baseline
    if (!(Math.abs(X) < COURT.halfD + 1 && Y > -COURT.halfL - 4 && Y < COURT.halfL - 0.1)) continue;
    const p = project(cam, X, Y, 0);
    if (!p || Math.hypot(p.u - gr.u, p.v - gr.v) > 1) continue;
    // how far from the nearest of the court's lines
    let near = Infinity;
    for (const [[x0, y0], [x1, y1]] of segs) {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const t = Math.max(0, Math.min(1, ((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy)));
      near = Math.min(near, Math.hypot(X - x0 - t * dx, Y - y0 - t * dy));
    }
    if (near <= o.clear) continue;
    // the net, its posts and what is seen through it are not on the ground
    const top = project(cam, X, 0, COURT.netP + 0.1);
    const base = project(cam, X, 0, 0);
    if (top && base && gr.v > Math.min(top.v, base.v) - 15 && gr.v < Math.max(top.v, base.v) + 15) continue;
    if (Y > 0 && base && gr.v < base.v) continue;
    out.push({ u: gr.u, v: gr.v, X, Y, n: gr.n });
  }
  return out;
}

/* From a guess: every crossing asked about where the pose puts it (first a wider look, then the ways above), the pose
   fitted to all the answers so far, and again; after each round, the court is decided on. Answers the decision. */
export async function refine(start, K, level, size, call, cancelled, o = SEARCH) {
  let pose = start;
  let answers = [];
  let verdict = { ok: false, why: 'nothing asked' };
  // two wide looks while the guess may be some pixels out, then the exact ways
  const rounds = [[WIDE, [10, 5, 2.5]], [WIDE, [5, 2.5, 1.5]], [WAYS, [3, 1.5]], [WAYS, [2, 1]]];
  for (let round = 0; round < rounds.length; round++) {
    if (cancelled()) return { ok: false, why: 'cancelled' };
    const [ways, scales] = rounds[round];
    const qs = askAll(poseCam(pose, K), size, o, ways);
    if (qs.length < o.minFound) break;
    const got = takeAnswers(qs, await call(qs), o.quality);
    // the wide looks are left behind once the exact ways have been asked
    answers = round === 2 ? got : answers.concat(got);
    pose = fitPose(pose, answers, K, level, { ...o, scales });
    if (!plausible(pose)) break;
    // after the wide looks, a guess whose crossings mostly have nothing found on their lines is let go
    if (round === 1 && lined(pose, answers, K, size, o) < 0.6) return { ok: false, why: 'its crossings have nothing on their lines', pose };
    if (round < 2) continue;
    verdict = decide(pose, answers, K, level, o);
    if (verdict.ok) return verdict;
  }
  return verdict;
}

/* ---------- the search ---------- */

/* Finds the court in a still. Takes:
     w, h       the still's size in pixels             fov      the lens's field of view across, degrees
     gravity    { gx, gy, gz } as the still was taken   camera   'front' or 'back'
     ask        async (points) => answers: the line finder (the camera's findCrossings)
     cancelled  () => true to stop between calls to the line finder
     budget     the most spots to look at in this attempt (SEARCH.budget)
     start      where in the plan to start looking: an earlier attempt's `next`, to go on where it stopped
     plan       the plan (planScan), if it is already made for this lens and tilt
   Answers { ok: true, cal, pose, stats } or { ok: false, why, next, covered, stats }; stats: { calls, points, ms }.
   covered: the whole plan has been looked at, from `start` round to where it stopped. */
export async function findCourt({ w, h, fov, gravity, camera = 'front', ask, cancelled = () => false, budget, batch, start = 0, plan: given, options = {} }) {
  const o = { ...SEARCH, ...options };
  if (budget) o.budget = budget;
  if (batch) o.batch = batch;
  const began = Date.now();
  const stats = { calls: 0, points: 0, ms: 0 };
  const done = (r) => ({ ...r, stats: { ...stats, ms: Date.now() - began } });
  if (!(w > 0 && h > 0 && fov > 10 && fov < 170) || typeof ask !== 'function') return done({ ok: false, why: 'no picture' });
  const level = fromGravity(gravity, camera);
  if (!level) return done({ ok: false, why: 'no gravity' });
  const K = lensOf(w, h, fov);
  const size = { w, h };
  const plan = given || await planFor(K, level, o);
  const call = async (qs) => {
    stats.calls++;
    stats.points += qs.length;
    const res = await ask(qs.map((x) => x.ask));
    return Array.isArray(res) ? res : [];
  };
  let answers = [];
  const tried = [];
  let at = plan.length ? start % plan.length : 0;
  let asked = 0;
  // refine a guess: once, and only while the budget lasts
  const attempt = async (g) => {
    if (tried.some((t) => Math.abs(t.height - g.pose.height) < 0.04 * g.pose.height && Math.abs(t.x - g.pose.x) < 0.25 && Math.abs(t.yaw - g.pose.yaw) < 1 && Math.abs(t.back - g.pose.back) < 0.4)) return null;
    tried.push(g.pose);
    let verdict = await refine(g.pose, K, level, size, call, cancelled, o);
    // what the look found must not contradict it
    if (verdict.ok && contradictions(verdict.cal, verdict.pose, gather(answers), K, o).length) verdict = { ok: false, why: 'a crossing found lies inside it, off its lines', pose: verdict.pose };
    if (o.trace) o.trace(g, verdict);
    return verdict;
  };
  // look over the plan in batches; a guess as strong as they come is refined at once, the others once the look is done
  const look = Math.min(plan.length, Math.round(o.budget * o.looking));
  while (asked < look) {
    if (cancelled()) return done({ ok: false, why: 'cancelled', next: at });
    const n = Math.min(o.batch, look - asked);
    const qs = [];
    for (let i = 0; i < n; i++) qs.push(plan[(at + i) % plan.length]);
    at = (at + n) % plan.length;
    asked += n;
    answers = answers.concat(takeAnswers(qs, await call(qs), 8));
    if (asked >= look) break;
    // half-way through the look, a guess as strong as they come is refined at once
    if (asked < look / 2 || asked - n >= look / 2) continue;
    for (const g of guesses(gather(answers), K, level, { ...o, keep: 1 })) {
      if (g.score < o.strong) continue;
      const verdict = await attempt(g);
      if (verdict && verdict.why === 'cancelled') return done({ ok: false, why: 'cancelled', next: at });
      if (verdict && verdict.ok) return done({ ok: true, cal: verdict.cal, pose: verdict.pose });
    }
  }
  for (const g of guesses(gather(answers), K, level, o)) {
    if (stats.points >= o.budget) break;
    const verdict = await attempt(g);
    if (verdict && verdict.why === 'cancelled') return done({ ok: false, why: 'cancelled', next: at });
    if (verdict && verdict.ok) return done({ ok: true, cal: verdict.cal, pose: verdict.pose });
  }
  return done({ ok: false, why: 'no court found', next: at, covered: asked >= plan.length });
}
