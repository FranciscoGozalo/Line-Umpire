/* Setup guidance: levelling the phone, whether the court sits well in the picture, what the calibration says about
   where the phone is, and how close its calls should be. */

import { COURT, applyH, poseFromHomography } from './geometry.js';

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
   could as easily be in. With marks alone (no line crossings found) the court itself is rough, so three times it; and
   on the far half of a court whose far half rests on the marks (farRough). */
export function missAt(cal, x, y) {
  const cm = typical(cmPerPx(cal, x, y));
  if (cm == null) return 0.1;
  // a court refined on its near half only (Mark's, markFit.js farRough) is the marks' on its far half
  const rough = !cal.refined || (cal.farRough && y > 0);
  return (rough ? 3 * cm : cm) / 100;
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
  const fb = farBaseline(cal);
  // the far baseline's own advice says what to do about the height, and more exactly
  if (!fb.callable) advice.push(farWords(fb).text);
  else if (cal.height < 1.8) advice.push(`It’s ${cal.height.toFixed(1)} m up. Higher would help the far side.`);
  if (Math.abs(cal.x) > 1.5) advice.push(`It’s ${Math.abs(cal.x).toFixed(1)} m off the middle. That works; nearer the middle is better.`);
  if (!cal.refined) advice.push('Only your marks were used: the phone could not find the line crossings, so far-side calls will be rough.');
  else if (cal.farRough) advice.push('The phone could not measure the far baseline’s lines, so far-side calls will be rough.');
  return { nearCm: typical(near), farCm: cal.refined && !cal.farRough ? typical(far) : null, advice };
}

/* ---------- the far baseline and the net ----------

   From the back fence the phone looks over the net at the far half. The far baseline shows above the net's top in the
   picture only if the sight line from the phone to it passes over the net's white tape: with the phone h metres up and
   d behind the near baseline, the sight line to the far baseline's middle crosses the net (11.885 m from either
   baseline) at h × 11.885 / (23.77 + d) metres up, and the tape there is 0.914 m up (higher towards the posts: 1.07 m
   at them, so the far corners, seen over a higher part of the net, need more). So at the middle the phone must be more
   than 0.914 × (23.77 + d) / 11.885 metres up: 2.31 m at 6.2 m back, 2.21 m at 5 m, 2.05 m at 3 m. On the five real
   courts this was tried on (2.2 to 2.4 m up, 6.2 to 6.5 m back) the far baseline's corners were 2 to 8 pixels behind
   the tape, its middle at most 2 pixels above it; on the simulator's usual mount (2.5 m up, 5.5 m back) the corners are
   3 pixels clear of it and the middle 8.

   Behind the tape the far baseline can't be seen, nor measured: its crossings come back as the tape's edge, and a ball
   landing on it is behind the tape too. And where one pixel covers too much of the far baseline (a wide lens from low
   down: 45 to 60 cm), it can't be placed well enough to call either. Either way the far baseline isn't called: the
   umpire lets a ball measured there go (calls.js doubtFor), whatever it measured; the rest of the court is called as
   ever. */
export const FAR = {
  clear: 1, // pixels the far baseline must show above the net's tape, at its middle and at the singles corners: the
  // picture's blur, so a ball landing on the line is seen whole above the net
  pixel: 0.4, // metres of court along the far baseline's middle that one pixel may cover (findCourt.js SEARCH.farPx)
  zone: 1, // metres: where the far baseline isn't called, nothing is within this of it on the far half, or beyond it
  margin: 2, // degrees: room kept either side of the court in the picture, when moving the phone nearer is suggested
};

const netTop = (x) => COURT.netC + (COURT.netP - COURT.netC) * Math.min(1, Math.abs(x) / 6.4);

// The phone's place (metres: x across, y along, z up) for a calibration, whether or not it was kept with it.
function placeOf(cal) {
  if (Array.isArray(cal.Cw) && cal.Cw.every(Number.isFinite)) return cal.Cw;
  const p = poseFromHomography(cal.H, cal.K);
  return p.Cw;
}

/* How far, in pixels, the far baseline at court x shows above the net's tape, seen from C with a lens of f pixels
   (negative: behind the tape). Worked out from the angles alone: the ground point and the tape where the sight line to
   it crosses the net lie straight above one another as the phone sees them, so their gap in the picture is f times the
   angle between them (near enough, in the middle of the picture where the far baseline is). */
function overTape(C, f, x, y = COURT.halfL) {
  const t = -C[1] / (y - C[1]);
  if (!(t > 0 && t < 1)) return Infinity;
  const xn = C[0] + t * (x - C[0]);
  const dGround = Math.hypot(x - C[0], y - C[1]);
  const dNet = Math.hypot(xn - C[0], -C[1]);
  const ground = Math.atan2(-C[2], dGround);
  const tape = Math.atan2(netTop(xn) - C[2], dNet);
  return f * (ground - tape);
}

// Metres of court along it that one pixel covers at the far baseline's middle, seen from C with a lens of f pixels.
function pixelFrom(C, f) {
  const D = Math.hypot(C[0], COURT.halfL - C[1]);
  return (D * D + C[2] * C[2]) / (f * C[2]);
}

const XS = [-COURT.halfS, 0, COURT.halfS];
const clearFrom = (C, f) => Math.min(...XS.map((x) => overTape(C, f, x)));
const okFrom = (C, f) => clearFrom(C, f) >= FAR.clear && pixelFrom(C, f) <= FAR.pixel;

const farKept = new WeakMap();
/* Whether the far baseline can be called from where the phone is, and if not, what would let it be:
     callable  true where it shows clear above the net's tape and a pixel there covers little enough of it
     hidden    it is at or behind the tape (clear below FAR.clear)
     coarse    a pixel covers more than FAR.pixel of it
     clear     pixels it shows above the tape, at the worst of its middle and the singles corners (negative: behind)
     pixel     metres of court a pixel covers along its middle
     raise     metres the phone would have to go up, as it stands, for it to be callable (to the next 10 cm), or null
     nearer    metres nearer the near baseline that would do it at the same height, keeping the whole court in the
               picture (to the next 10 cm down), or null where no place nearer would */
export function farBaseline(cal) {
  if (!cal || !Array.isArray(cal.H) || !cal.K) return { callable: true, hidden: false, coarse: false, clear: null, pixel: null, raise: null, nearer: null };
  if (farKept.has(cal)) return farKept.get(cal);
  const C = placeOf(cal);
  const f = cal.K.f;
  const clear = clearFrom(C, f);
  const pixel = pixelAt(cal, 0, COURT.halfL);
  const hidden = !(clear >= FAR.clear);
  const coarse = pixel != null && pixel > FAR.pixel;
  let raise = null;
  let nearer = null;
  if (hidden || coarse) {
    for (let up = 0.1; up <= 4.001; up += 0.1) if (okFrom([C[0], C[1], C[2] + up], f)) { raise = Math.round(up * 10) / 10; break; }
    // nearer the baseline, the picture must still hold the court: its near corners across, and from the near baseline
    // to the far one down
    const hfov = 2 * Math.atan(cal.K.w / 2 / f);
    const vfov = 2 * Math.atan(cal.K.h / 2 / f);
    const room = (back) => {
      const across = Math.atan2(COURT.halfS + Math.abs(C[0]), back) + Math.atan2(COURT.halfS - Math.abs(C[0]), back);
      const down = Math.atan2(C[2], back) - Math.atan2(C[2], back + 2 * COURT.halfL);
      return across <= hfov - 2 * FAR.margin * (Math.PI / 180) && down <= vfov - 2 * FAR.margin * (Math.PI / 180);
    };
    const back0 = -C[1] - COURT.halfL;
    for (let by = 0.1; by <= back0 - 0.5 + 1e-9; by += 0.1) {
      const back = back0 - by;
      if (!room(back)) break;
      if (okFrom([C[0], C[1] + by, C[2]], f)) { nearer = Math.round(by * 10) / 10; break; }
    }
  }
  const out = { callable: !hidden && !coarse, hidden, coarse, clear, pixel, raise, nearer };
  farKept.set(cal, out);
  return out;
}

const cmOrM = (m) => (m >= 1 ? `${m.toFixed(1)} m` : `${Math.round(m * 100)} cm`);

/* The far baseline's advice, in words: text (a sentence or two, for Checks and Aim), short (a few words, for a row's
   value) and brief (where there is little room); null where it can be called. */
export function farWords(fb) {
  if (!fb || fb.callable) return null;
  const why = fb.hidden
    ? 'The net hides the far baseline from here, so it won’t be called.'
    : `From here a pixel covers ${Math.round(fb.pixel * 100)} cm of the far baseline, too much to call it, so it won’t be called.`;
  const what = fb.raise != null && fb.nearer != null
    ? `Raise the phone about ${cmOrM(fb.raise)}, or move it about ${cmOrM(fb.nearer)} nearer the baseline, to call it.`
    : fb.raise != null
      ? `Raise the phone about ${cmOrM(fb.raise)} to call it.`
      : fb.nearer != null ? `Move the phone about ${cmOrM(fb.nearer)} nearer the baseline to call it.` : 'Raise the phone as high as the fence allows to call it.';
  const brief = fb.raise != null ? `Far baseline not called: raise the phone about ${cmOrM(fb.raise)}.` : 'Far baseline not called from here.';
  return { text: `${why} ${what}`, short: fb.hidden ? 'Hidden by the net' : 'Too far to call', brief };
}

/* Whether a ball at (x, y) on the court can be called: everywhere, except, where the far baseline can't be called
   (farBaseline), within FAR.zone of it on the far half or beyond it. */
export function callableAt(cal, x, y) {
  if (!(y > COURT.halfL - FAR.zone)) return true;
  return farBaseline(cal).callable;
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
