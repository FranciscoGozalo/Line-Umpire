/* The fine lines on the ground every page lies on, and on the website's (Francisco, 28 December 2026: "the background is missing
   some depth… Think about what we have for the tennis broker. Like the abstract lines, but in this case, try to think about
   something more tennis related. Just a subtle but related nonetheless, where you can have an echo both on top as well as at the
   bottom"): a tennis ball's seam.

   A ball far larger than the screen hangs over its top right corner, where the lime light is, so that its lower edge sweeps
   across the top of the page as one long arc. What is drawn of it is that edge, its seam, and the lines that run beside the seam,
   each a little further from it: the lines a turner's tool would leave following the seam round. They are evenly spaced on the
   ball, so on the page they draw together where the ball turns away, and that is the depth. The same lines turned over lie at
   the foot, from the opposite corner, fainter: the echo.

   Pure geometry: each line as the points it passes, for whoever draws them (src/ui/ground.js for the app, web/tools/ground.mjs
   for the website). Nothing fades along a line: the ball's own edge is where they end. */

const A = 0.75;
const B = 0.25;
const C = 2 * Math.sqrt(A * B);
// the seam of a ball one across: once round it for t from 0 to 2π, always on its surface
export const seam = (t) => [A * Math.cos(t) + B * Math.cos(3 * t), A * Math.sin(t) - B * Math.sin(3 * t), C * Math.sin(2 * t)];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const turnX = (p, a) => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)];
const turnY = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
const turnZ = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];

const STEPS = 200; // points round the seam
const OVER = 24; // how far past a screen's edge a line is still followed, so that it leaves the screen rather than stopping at it
export const GROUND = {
  // how the ball is turned towards the eye, in degrees about the eye's own three directions: the seam's bend comes down
  // through the top of the page and goes back up
  turned: [-70, -20, 120],
  // lines beside the seam on each side of it, and how far apart they are on the ball, in degrees
  beside: 11,
  apart: 1.5,
  // how strong the line furthest from the seam is, beside the seam's own
  least: 0.78,
  // the ball's own edge, one line: how strong
  rim: 0.9,
  // the ball, of the screen's own measure: how far its middle is in from the right edge, how far down from the top (above it), and
  // how large it is
  ball: [0.25, -0.55, 1.15],
  // the echo's strength beside the top's
  echo: 0.6,
};

/* A screen's measure: what the ball is sized by, so that it is the same ball on iPhone upright, on its side and on iPhone Duo
   open, and on a wide page no larger than it is on the widest of those. */
export const measure = (w, h) => Math.max(300, Math.min(w, h * 0.62, 560));

/* Where the ball is for a screen: its middle and how large. */
export const ballOn = (w, h, set = GROUND) => { const u = measure(w, h); return { cx: w - set.ball[0] * u, cy: set.ball[1] * u, r: set.ball[2] * u }; };

/* The lines at the top of a screen: [{ points: [[x, y], …], strength }], each a stretch of one line that faces the eye and is on
   the screen. strength is 1 for the seam itself and falls away with each line further from it. */
export function groundLines(w, h, set = GROUND) {
  const { cx, cy, r } = ballOn(w, h, set);
  const [ax, ay, az] = set.turned.map((d) => (d * Math.PI) / 180);
  const eye = (p) => turnZ(turnY(turnX(p, ax), ay), az);
  const on = (x, y) => x > -OVER && x < w + OVER && y > -OVER && y < h + OVER;
  const round = (n) => Math.round(n * 10) / 10;
  const lines = [];
  const follow = (strength, at) => {
    let run = null;
    for (let i = 0; i <= STEPS; i++) {
      const p = at((i / STEPS) * 2 * Math.PI);
      if (p && on(p[0], p[1])) {
        if (!run) { run = { points: [], strength }; lines.push(run); }
        run.points.push([round(p[0]), round(p[1])]);
      } else run = null;
    }
  };
  for (let k = -set.beside; k <= set.beside; k++) {
    const off = (k * set.apart * Math.PI) / 180;
    follow(Math.round((1 - (1 - set.least) * (Math.abs(k) / Math.max(1, set.beside))) * 1000) / 1000, (t) => {
      const p = seam(t);
      const q = seam(t + 1e-4);
      // beside the seam: along the ball's surface, square to the way the seam runs
      const side = unit(cross(p, unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]])));
      const e = eye([0, 1, 2].map((n) => p[n] * Math.cos(off) + side[n] * Math.sin(off)));
      // only what faces the eye
      return e[2] > 0.02 ? [cx + r * e[0], cy - r * e[1]] : null;
    });
  }
  if (set.rim) follow(set.rim, (t) => [cx + r * Math.cos(t), cy + r * Math.sin(t)]);
  return lines.filter((l) => l.points.length > 2);
}

/* The echo: the same lines turned over, from the opposite corner. */
export const echoOf = (lines, w, h, set = GROUND) => lines.map((l) => ({ points: l.points.map(([x, y]) => [Math.round((w - x) * 10) / 10, Math.round((h - y) * 10) / 10]), strength: Math.round(l.strength * set.echo * 1000) / 1000 }));

/* A line as an SVG path, bent through its points (no corners). */
export function linePath(points) {
  const half = (a, b) => Math.round((a + b) * 5) / 10;
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let n = 1; n < points.length - 1; n++) d += `Q${points[n][0]} ${points[n][1]} ${half(points[n][0], points[n + 1][0])} ${half(points[n][1], points[n + 1][1])}`;
  const last = points[points.length - 1];
  return `${d}L${last[0]} ${last[1]}`;
}

/* The box a line lies in: [left, top, right, bottom]. */
export const boxOf = (points) => points.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
