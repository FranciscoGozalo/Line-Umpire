/* Setup guidance: levelling the phone, whether the court sits well in the picture, what the calibration says about
   where the phone is, and how close its calls should be. */

import { COURT, applyH } from './geometry.js';

const deg = (r) => (r * 180) / Math.PI;
export const amount = (e) => {
  const a = Math.abs(e);
  if (a < 2.5) return 'a touch';
  if (a < 7) return 'a little';
  if (a < 15) return 'a fair bit';
  return 'a lot';
};

/* Level and tilt from gravity (in g, the phone's own axes: x to its right edge held upright, y to its top, z out of
   the screen), with the phone on its side. roll > 0: the screen's right end is lower. tilt > 0: the camera looks
   down. camera: 'front' (looks out of the screen) or 'back'. */
export function levelFrom(g, camera = 'front') {
  if (!g || g.gx == null) return null;
  const { gx, gy, gz } = g;
  // on its side, gravity runs along the phone's x; which way round decides which end is the screen's right
  const right = gx < 0 ? -gy : gy;
  const roll = deg(Math.atan2(right, Math.abs(gx)));
  const len = Math.hypot(gx, gy, gz) || 1;
  const tilt = deg(Math.asin(Math.max(-1, Math.min(1, (camera === 'front' ? gz : -gz) / len))));
  const sideways = Math.abs(gx) > 0.6 * len;
  return { roll, tilt, sideways };
}

// What to say about levelling, from the screen's point of view (you face the screen with the front camera).
export function levelAdvice(level) {
  if (!level) return { ok: false, text: 'Waiting for the motion sensor…', short: 'Waiting' };
  if (!level.sideways) return { ok: false, text: 'Turn the phone on its side.', short: 'On its side' };
  if (Math.abs(level.roll) <= 1) return { ok: true, text: 'Level.', short: 'Level' };
  const end = level.roll > 0 ? 'right' : 'left';
  return { ok: false, text: `Turn it on the mount: raise the ${end} end ${amount(level.roll * 2)}.`, short: `Raise ${end} end` };
}

/* How the court sits in the picture, from the calibration: the far baseline should be clear of the top edge but not
   low in the picture, and all four corners in view. brief says what to do in fewer words, for where there is little
   room. */
export function framing(cal) {
  const w = cal.K.w;
  const h = cal.K.h;
  const hw = COURT.halfD;
  const far = [applyH(cal.H, -hw, COURT.halfL), applyH(cal.H, hw, COURT.halfL)];
  const near = [applyH(cal.H, -hw, -COURT.halfL), applyH(cal.H, hw, -COURT.halfL)];
  const top = Math.min(far[0].v, far[1].v) / h;
  const bottom = 1 - Math.max(near[0].v, near[1].v) / h;
  const inside = (p) => p.u >= 0 && p.u <= w && p.v >= 0 && p.v <= h;
  const cornersIn = far.concat(near).every(inside);
  if (top < 0.03) return { ok: false, text: 'Tilt the camera up a little: the far baseline is at the top edge.', brief: 'Tilt the camera up: the far baseline is at the top.', cornersIn };
  if (bottom < 0.0) return { ok: false, text: 'Tilt the camera down a little: the near baseline is cut off.', brief: 'Tilt the camera down: the near baseline is cut off.', cornersIn };
  if (top > 0.45) return { ok: false, text: 'Tilt the camera down: there is a lot of sky above the court.', brief: 'Tilt the camera down: a lot of sky above the court.', cornersIn };
  return { ok: true, text: cornersIn ? 'The whole court is in the picture.' : 'The doubles alleys’ near corners are out of the picture: no calls there.', cornersIn };
}

// Centimetres per pixel along the court at a point, from the homography.
function cmPerPx(cal, x, y) {
  const a = applyH(cal.H, x, y);
  const b = applyH(cal.H, x, y + 0.1);
  const d = Math.hypot(a.u - b.u, a.v - b.v);
  return d > 0 ? 10 / d : null;
}

// How far off a typical call is where a pixel covers c centimetres of court (from the simulator's results).
const typical = (c) => (c == null ? null : Math.sqrt((0.2 * c) ** 2 + 1.5 ** 2));

/* How far off, in metres, a call at this spot on the court typically is. A ball measured out by less than this
   could as easily be in. With marks alone (no line crossings found) the court itself is rough, so three times it. */
export function missAt(cal, x, y) {
  const cm = typical(cmPerPx(cal, x, y));
  if (cm == null) return 0.1;
  return (cal.refined ? cm : 3 * cm) / 100;
}

// How much court one pixel of the picture covers at this spot, along the court (metres); null where it can't be told.
export function pixelAt(cal, x, y) {
  const cm = cmPerPx(cal, x, y);
  return cm == null || !Number.isFinite(cm) ? null : cm / 100;
}

// How far off a typical call should be on each half (from the simulator's results), and plain advice.
export function expectations(cal) {
  const near = cmPerPx(cal, 0, -COURT.halfL);
  const far = cmPerPx(cal, 0, COURT.halfL);
  const advice = [];
  if (cal.height < 1.8) advice.push(`It’s ${cal.height.toFixed(1)} m up. Higher would help the far side.`);
  if (Math.abs(cal.x) > 1.5) advice.push(`It’s ${Math.abs(cal.x).toFixed(1)} m off the middle. That works; nearer the middle is better.`);
  if (!cal.refined) advice.push('Only your marks were used: the phone could not find the line crossings, so far-side calls will be rough.');
  return { nearCm: typical(near), farCm: cal.refined ? typical(far) : null, advice };
}

// The angle, in degrees, between two gravity readings: how far the phone has turned.
export function turnedBy(g0, g1) {
  if (!g0 || !g1) return 0;
  const a = [g0.gx, g0.gy, g0.gz];
  const b = [g1.gx, g1.gy, g1.gz];
  const na = Math.hypot(...a);
  const nb = Math.hypot(...b);
  if (!na || !nb) return 0;
  const c = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (na * nb);
  return deg(Math.acos(Math.max(-1, Math.min(1, c))));
}

// The part of the picture the ball finder searches: the court and the air above it, with a margin.
export function searchArea(cal) {
  const pts = [];
  const hw = COURT.halfD + 2;
  for (const [x, y] of [[-hw, COURT.halfL + 2], [hw, COURT.halfL + 2], [-hw, -COURT.halfL - 1.5], [hw, -COURT.halfL - 1.5]]) pts.push(applyH(cal.H, x, y));
  const us = pts.map((p) => p.u);
  const vs = pts.map((p) => p.v);
  const h = cal.K.h;
  const x0 = Math.max(0, Math.min(...us));
  const x1 = Math.min(cal.K.w, Math.max(...us));
  // the ball flies up to a few metres high: search well above the far baseline
  const y0 = Math.max(0, Math.min(...vs) - 0.3 * h);
  const y1 = Math.min(h, Math.max(...vs));
  return [Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)];
}
