/* The ball's way into a bounce, over the court: kept with each judged call so the call can be looked back on from
   above (src/screens/CallView.js, and the Apple Watch). Plain JavaScript: no React, no Expo.

   Why it is not simply the frames before the bounce put on the court. The picture-to-court mapping places a ball
   correctly only when it is on the ground. A ball h metres up, R metres from the foot of a phone H metres up, lands
   about R·h/H too far away along the line from the phone: at the far baseline (R near 28 m, H 2.6 m) every centimetre
   of height is ten centimetres of court. A rally ball comes down at about 6 m/s and goes on at 20, so even the frame
   just before the bounce (8 ms at 120 a second, 5 cm up) lands half a metre beyond it, further than the ball moved:
   the frames before and after a far bounce both land beyond it, as if the ball came from behind the baseline (seen on
   the simulator; near the phone they are only shortened). One camera can't tell height from distance on its own.

   What it can use is gravity. The flight into the bounce is fitted as one throw under gravity that ends at the
   bounce (the umpire's own bounce point, the ball's centre one radius up): x(s) = bounce + v·s − ½·g·s²·up, where s
   is the time to the bounce (negative before it). Each frame's picture position gives two straight-line equations in
   the ball's velocity v, and over the last quarter of a second the fall under gravity is large enough to fix what one
   picture can't. Drag and spin are left out: over that time they bend the way in by a degree or two. On the
   simulator the direction comes out within 1.3 degrees half the time, and within 5 at worst (test/path.test.mjs).

   After the bounce nothing is kept: the ball climbs away steeply, only a few frames are seen before the call is made,
   and those can't be placed (the same fit over them is wrong one time in ten). The view draws the way on along the
   way in, as a bounce keeps the ball's direction across the court. */

import { BALL_R, calProject, lstsq } from './geometry.js';

const G = 9.81;
// the flight fitted: the last quarter second before the bounce
export const SPAN = 0.25;
// the moments kept (seconds before the bounce), where the fit has frames that far back
export const KEEP = [-0.15, -0.1, -0.05];
// what a fit must have and be to be kept
const LEAST_FRAMES = 8;
const LEAST_SPAN = 0.06;
const MOST_MISS = 3; // pixels: how far, on average, the fitted flight may pass from where the ball was seen
const SPEED = [4, 70]; // metres a second across the court

const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

// One throw under gravity ending at B, s seconds before it ends: where the ball is.
const at = (B, v, s) => [B[0] + v[0] * s, B[1] + v[1] * s, B[2] + v[2] * s - 0.5 * G * s * s];

function fit(cal, B, frames) {
  const K = cal.K;
  // the camera's rotation, row by row: its picture's x, y and depth from a court point
  const rows3 = [0, 1, 2].map((k) => [cal.r1[k], cal.r2[k], cal.r3[k]]);
  const depth = rows3[2][0] * B[0] + rows3[2][1] * B[1] + rows3[2][2] * B[2] + cal.t[2];
  if (!(depth > 0.1)) return null;
  const rows = [];
  const ys = [];
  for (const { s, u, v } of frames) {
    const known = at(B, [0, 0, 0], s);
    for (const [seen, centre, k] of [[u, K.cx, 0], [v, K.cy, 1]]) {
      // (seen − centre)·depth − f·across = 0 for the point on the throw, divided by the bounce's depth so it reads
      // roughly in pixels
      const e = [0, 1, 2].map((j) => (seen - centre) * rows3[2][j] - K.f * rows3[k][j]);
      const c = (seen - centre) * cal.t[2] - K.f * cal.t[k];
      rows.push(e.map((x) => (x * s) / depth));
      ys.push(-(e[0] * known[0] + e[1] * known[1] + e[2] * known[2] + c) / depth);
    }
  }
  const r = lstsq(rows, ys);
  if (!r || !r.x.every(Number.isFinite)) return null;
  const v = r.x;
  // how far the fitted flight passes from each frame, in the picture
  const misses = frames.map(({ s, u, v: vv }) => {
    const p = calProject(cal, at(B, v, s));
    return p ? Math.hypot(p.u - u, p.v - vv) : Infinity;
  });
  return { v, misses };
}

/* The flight into a bounce, fitted as one throw under gravity: { v, earliest } (v the ball's velocity at the bounce,
   metres a second, z up; earliest the seconds before the bounce of the first frame fitted, negative), or null where it
   can't be fitted well enough (too few frames, too short a stretch of them, or ones that don't fit one throw). Nothing
   is asked of where it came from or how fast: wayIn asks that of a rally ball, and the umpire asks its own of a serve
   and of a ball bounced by hand (src/core/umpire.js).
     cal   the court and camera (its pose: r1, r2, r3, t and K)
     pts   the umpire's track: [{t, u, v}], picture pixels, on the camera's clock
     tb    when the ball bounced, on the same clock; x, y where (metres)
     span  how long before the bounce the frames fitted may be (seconds) */
export function flightInto(cal, pts, { tb, x, y }, span = SPAN) {
  if (!cal || !cal.r1 || !cal.r2 || !cal.r3 || !cal.t || !cal.K || !Array.isArray(pts)) return null;
  if (![tb, x, y].every(Number.isFinite)) return null;
  const B = [x, y, BALL_R];
  let frames = pts
    .filter((p) => p && Number.isFinite(p.t) && Number.isFinite(p.u) && Number.isFinite(p.v) && p.t - tb >= -span && p.t - tb <= -0.002)
    .map((p) => ({ s: p.t - tb, u: p.u, v: p.v }));
  if (frames.length < LEAST_FRAMES) return null;
  let f = fit(cal, B, frames);
  if (!f) return null;
  // a spot the track took that wasn't the ball: fitted again without the frames furthest off
  const mean = (m) => m.reduce((a, b) => a + b, 0) / m.length;
  if (mean(f.misses) > MOST_MISS) {
    const sorted = f.misses.slice().sort((a, b) => a - b);
    const cut = Math.max(2 * sorted[sorted.length >> 1], 1.5);
    frames = frames.filter((_, i) => f.misses[i] <= cut);
    if (frames.length < LEAST_FRAMES) return null;
    f = fit(cal, B, frames);
    if (!f || mean(f.misses) > MOST_MISS) return null;
  }
  const earliest = Math.min(...frames.map((q) => q.s));
  if (-earliest < LEAST_SPAN) return null;
  return { v: f.v, earliest };
}

/* The way in to a bounce, as kept with its call: [[s, x, y], ...], s the seconds before the bounce (negative) and x, y
   the point on the court under the ball then (metres, as the bounce's own), oldest first; or null where it can't be
   told well enough (too few frames, a flight that doesn't fit one throw, or one that makes no sense for a rally ball).
     cal   the court and camera (its pose: r1, r2, r3, t and K)
     pts   the umpire's track: [{t, u, v}], picture pixels, on the camera's clock
     tb    when the ball bounced, on the same clock
     x, y  where it bounced (metres)
     half  'near' or 'far': which half it landed in, so which way a rally ball must have been going */
export function wayIn(cal, pts, { tb, x, y, half }) {
  const f = flightInto(cal, pts, { tb, x, y });
  if (!f) return null;
  const [vx, vy, vz] = f.v;
  const speed = Math.hypot(vx, vy);
  // a rally ball comes down into its bounce, across the net from where it was hit
  if (!(speed >= SPEED[0] && speed <= SPEED[1]) || !(vz < 0)) return null;
  if (half === 'far' ? !(vy > 0) : half === 'near' ? !(vy < 0) : false) return null;
  const keep = KEEP.filter((s) => s >= f.earliest - 0.01);
  if (!keep.length) return null;
  return keep.map((s) => [r3(s), r2(x + vx * s), r2(y + vy * s)]);
}

/* A way in as a file keeps it, checked: points [s, x, y] with s before the bounce, in order; anything else gives
   null. A later version may keep points after the bounce too (s > 0): they are kept here, in order. */
export function pathOf(path) {
  if (!Array.isArray(path)) return null;
  const out = [];
  for (const p of path) {
    if (!Array.isArray(p) || p.length < 3 || !p.slice(0, 3).every(Number.isFinite) || p[0] === 0) return null;
    out.push([p[0], p[1], p[2]]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return out.length ? out : null;
}

/* Which way the ball was going as it came down, over the court: a unit vector [x, y], from the way in (the point kept
   nearest the bounce towards the bounce); null without one. */
export function headingOf(path, x, y) {
  const p = pathOf(path);
  if (!p || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const before = p.filter((q) => q[0] < 0);
  if (!before.length) return null;
  const q = before[before.length - 1];
  const dx = x - q[1];
  const dy = y - q[2];
  const n = Math.hypot(dx, dy);
  return n > 1e-6 ? [dx / n, dy / n] : null;
}
