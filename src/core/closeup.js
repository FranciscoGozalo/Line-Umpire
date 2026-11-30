/* A call seen from above, close up, as a line-call replay shows it: the line the call was about at its true width
   (5 cm), the ball's mark where it landed, the gap or overlap between them, and a faint ring for how far this camera
   can be off there. Plain JavaScript: no React, no Expo. Drawn by src/screens/CallView.js.

   Court metres throughout (geometry.js: x across, right as seen from the phone; y along, away from it).

   The mark. A ball is 6.7 cm across; where it lands it leaves an oval about 4.4 cm wide, longer along its way (6.4 cm
   is drawn). The umpire's rule is simpler (geometry.js judge): a ball is in if its mark reaches the line, the mark
   reaching FOOT (1.5 cm) from the ball's centre, and what it said ("Out by 4.2 cm") is the gap from the outer edge of
   the line to the mark's edge on that rule. So the oval is drawn with its edge nearest the court exactly where the
   rule puts the mark's: the gap drawn is the gap measured, to the millimetre, whatever the oval's shape. (Its centre
   is then up to 2 cm further out than the ball's centre was measured: well inside how far the camera can be off.)

   The ring is the oval grown by the doubt at that spot (calls.js doubtAt): where the mark could as well have been.
   It reaches the line exactly when the ball was out by no more than the doubt, which is when calling let it go as too
   close to call. Without a way in (an older file) the mark is drawn round. */

import { COURT, rallyRect } from './geometry.js';
import { headingOf } from './path.js';

export const MARK = { across: 0.044, along: 0.064 };

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

/* The edge of the court a call was about, nearest the ball: the point on it (the outside of the lines) and the way
   out across it (a unit vector). Out past a corner, it is the corner, and the way out points at the ball. */
export function edgeNearest(rect, x, y) {
  const inside = x >= rect.x0 && x <= rect.x1 && y >= rect.y0 && y <= rect.y1;
  if (!inside) {
    const foot = [Math.min(Math.max(x, rect.x0), rect.x1), Math.min(Math.max(y, rect.y0), rect.y1)];
    const d = [x - foot[0], y - foot[1]];
    const len = Math.hypot(d[0], d[1]);
    return { foot, n: mul(d, 1 / len) };
  }
  const d = { x0: x - rect.x0, x1: rect.x1 - x, y0: y - rect.y0, y1: rect.y1 - y };
  // the same order judge() goes through them in, so a tie is the same line
  let key = 'x0';
  for (const k of ['x1', 'y0', 'y1']) if (d[k] < d[key]) key = k;
  const n = { x0: [-1, 0], x1: [1, 0], y0: [0, -1], y1: [0, 1] }[key];
  const foot = key === 'x0' ? [rect.x0, y] : key === 'x1' ? [rect.x1, y] : key === 'y0' ? [x, rect.y0] : [x, rect.y1];
  return { foot, n };
}

/* A call (review.js readCall) close up, against the lines it was judged by (a serve's, its service box's): null if the
   file doesn't say where it landed or by how much. Otherwise
     foot    the point on the outside of the line nearest the ball, and n the way out across the line there
     gap     metres from that point out to the mark's edge (−margin: positive when out, negative when the mark is
             inside the line's outer edge)
     edge    the mark's edge nearest the court (foot + gap·n)
     centre  the oval's centre; axis its long way (the ball's heading, or [1, 0] for a round mark); a and b half its
             length and half its width
     round   true when the ball's way in isn't known
     doubt   the ring's width in metres, or null */
export function closeUp(call, lines = 'singles') {
  if (!call || !Number.isFinite(call.x) || !Number.isFinite(call.y) || !Number.isFinite(call.margin)) return null;
  const half = call.half === 'near' || call.half === 'far' ? call.half : call.y > 0 ? 'far' : 'near';
  // a serve against the service box it was judged against (review.js readCall's box), a rally ball against its half
  const rect = call.box && [call.box.x0, call.box.x1, call.box.y0, call.box.y1].every(Number.isFinite) ? call.box : rallyRect(half === 'far' ? 'near' : 'far', lines);
  const { foot, n } = edgeNearest(rect, call.x, call.y);
  const heading = headingOf(call.path, call.x, call.y);
  const axis = heading || [1, 0];
  const across = [-axis[1], axis[0]];
  const a = (heading ? MARK.along : MARK.across) / 2;
  const b = MARK.across / 2;
  // how far the oval reaches from its centre across the line's way
  const reach = Math.hypot(a * dot(axis, n), b * dot(across, n));
  const gap = -call.margin;
  const edge = add(foot, mul(n, gap));
  return {
    foot, n, gap, edge, centre: add(edge, mul(n, reach)), axis, a, b, round: !heading,
    doubt: Number.isFinite(call.doubt) && call.doubt > 0 ? call.doubt : null,
  };
}

/* The oval's outline, grown by `grow` metres all round (0: the mark itself; the doubt: its ring), as points [x, y].
   Grown along each point's own normal, so it stays exactly `grow` from the mark everywhere. */
export function outline(c, grow = 0, steps = 72) {
  const across = [-c.axis[1], c.axis[0]];
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const t = (2 * Math.PI * i) / steps;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    const p = add(c.centre, add(mul(c.axis, c.a * cos), mul(across, c.b * sin)));
    const nn = add(mul(c.axis, cos / c.a), mul(across, sin / c.b));
    const len = Math.hypot(nn[0], nn[1]) || 1;
    pts.push(add(p, mul(nn, grow / len)));
  }
  return pts;
}

/* The ground a close-up shows, in court metres ({x0, x1, y0, y1}): the line (both its edges), the mark and its ring,
   with room round them, and never less than `least` metres either way, so a line always reads as a line. */
export function closeUpArea(c, least = 0.24) {
  const r = Math.max(c.a, c.b) + (c.doubt || 0);
  const pts = [c.foot, add(c.foot, mul(c.n, -COURT.lw)), add(c.centre, [r, r]), add(c.centre, [-r, -r])];
  let x0 = Math.min(...pts.map((p) => p[0]));
  let x1 = Math.max(...pts.map((p) => p[0]));
  let y0 = Math.min(...pts.map((p) => p[1]));
  let y1 = Math.max(...pts.map((p) => p[1]));
  const room = 0.35 * Math.max(x1 - x0, y1 - y0);
  x0 -= room; x1 += room; y0 -= room; y1 += room;
  const grow = (lo, hi) => { const m = (lo + hi) / 2; const w = Math.max(hi - lo, least); return [m - w / 2, m + w / 2]; };
  [x0, x1] = grow(x0, x1);
  [y0, y1] = grow(y0, y1);
  return { x0, x1, y0, y1 };
}

// A scale bar's length for a drawing at k points to a metre: the round length nearest `want` points.
export function scaleBar(k, want = 64) {
  const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2];
  let best = steps[0];
  for (const m of steps) if (Math.abs(m * k - want) < Math.abs(best * k - want)) best = m;
  return best;
}
