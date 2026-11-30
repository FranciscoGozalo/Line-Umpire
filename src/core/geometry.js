/* The court, the camera and the maths between them.
   Image coordinates are the camera's own pixels, upright and not mirrored (the front camera's preview is
   mirrored for you, but nothing here is). Court coordinates are metres: x across (right as seen from the
   phone), y along (away from the phone), z up; the middle of the net is the origin. */

export const COURT = { halfL: 11.885, halfS: 4.115, halfD: 5.485, svc: 6.4, lw: 0.05, netC: 0.914, netP: 1.07 };
export const BALL_R = 0.0335;
// half the width of the mark a ball leaves: the ball is in if that mark touches the line
export const FOOT = 0.015;

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => Math.hypot(a[0], a[1], a[2]);
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a) => scale(a, 1 / norm(a));

export function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    if (p !== c) { const tmp = M[p]; M[p] = M[c]; M[c] = tmp; }
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

export function lstsq(rows, ys, ridge) {
  const m = rows[0].length;
  const A = [];
  const b = new Array(m).fill(0);
  for (let i = 0; i < m; i++) A.push(new Array(m).fill(0));
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let i = 0; i < m; i++) {
      if (row[i] === 0) continue;
      b[i] += row[i] * ys[r];
      for (let j = 0; j < m; j++) A[i][j] += row[i] * row[j];
    }
  }
  if (ridge) for (const [i, l] of ridge) A[i][i] += l;
  const x = solveLinear(A, b);
  if (!x) return null;
  let rss = 0;
  for (let r = 0; r < rows.length; r++) {
    let p = 0;
    for (let i = 0; i < m; i++) p += rows[r][i] * x[i];
    rss += (ys[r] - p) * (ys[r] - p);
  }
  return { x, rss };
}

function mul3(A, B) {
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) C[i][j] += A[i][k] * B[k][j];
  return C;
}

// The homography from court (X, Y on the ground) to image (u, v), from 4 or more matched points.
export function fitHomography(corr) {
  const normOf = (pts) => {
    let mx = 0;
    let my = 0;
    for (const p of pts) { mx += p[0]; my += p[1]; }
    mx /= pts.length; my /= pts.length;
    let md = 0;
    for (const p of pts) md += Math.hypot(p[0] - mx, p[1] - my);
    md /= pts.length;
    return { s: Math.SQRT2 / md, mx, my };
  };
  const A = corr.map((c) => [c.X, c.Y]);
  const B = corr.map((c) => [c.u, c.v]);
  const na = normOf(A);
  const nb = normOf(B);
  const rows = [];
  const ys = [];
  for (let i = 0; i < corr.length; i++) {
    const X = (A[i][0] - na.mx) * na.s;
    const Y = (A[i][1] - na.my) * na.s;
    const u = (B[i][0] - nb.mx) * nb.s;
    const v = (B[i][1] - nb.my) * nb.s;
    rows.push([X, Y, 1, 0, 0, 0, -u * X, -u * Y]); ys.push(u);
    rows.push([0, 0, 0, X, Y, 1, -v * X, -v * Y]); ys.push(v);
  }
  const r = lstsq(rows, ys);
  if (!r) return null;
  const h = r.x;
  const Hn = [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
  const Ta = [[na.s, 0, -na.s * na.mx], [0, na.s, -na.s * na.my], [0, 0, 1]];
  const TbInv = [[1 / nb.s, 0, nb.mx], [0, 1 / nb.s, nb.my], [0, 0, 1]];
  const H = mul3(TbInv, mul3(Hn, Ta));
  const k = H[2][2];
  return H.map((row) => row.map((x) => x / k));
}

export function applyH(H, X, Y) {
  const w = H[2][0] * X + H[2][1] * Y + H[2][2];
  return { u: (H[0][0] * X + H[0][1] * Y + H[0][2]) / w, v: (H[1][0] * X + H[1][1] * Y + H[1][2]) / w };
}

// The camera's focal length in pixels, from the width of the picture and the lens's field of view.
export function intrinsics(width, height, hfovDeg) {
  return { f: (width / 2) / Math.tan((hfovDeg * Math.PI) / 360), cx: width / 2, cy: height / 2, w: width, h: height };
}

// Where the phone is and which way it points, from the homography and the lens.
export function poseFromHomography(H, K) {
  const kinv = (c) => [(c[0] - K.cx * c[2]) / K.f, (c[1] - K.cy * c[2]) / K.f, c[2]];
  const m1 = kinv([H[0][0], H[1][0], H[2][0]]);
  const m2 = kinv([H[0][1], H[1][1], H[2][1]]);
  const m3 = kinv([H[0][2], H[1][2], H[2][2]]);
  let l = 2 / (norm(m1) + norm(m2));
  if (m3[2] * l < 0) l = -l;
  const r1 = unit(scale(m1, l));
  let r2 = scale(m2, l);
  r2 = unit(sub(r2, scale(r1, dot(r1, r2))));
  const r3 = cross(r1, r2);
  const t = scale(m3, l);
  const Cw = [-dot(r1, t), -dot(r2, t), -dot(r3, t)];
  return { r1, r2, r3, t, Cw };
}

// The four corners you mark: the singles court's (or the doubles court's), measured to the outside of the lines.
export function cornerPoints(which) {
  const hw = which === 'doubles' ? COURT.halfD : COURT.halfS;
  return { farLeft: [-hw, COURT.halfL], farRight: [hw, COURT.halfL], nearRight: [hw, -COURT.halfL], nearLeft: [-hw, -COURT.halfL] };
}

// Name four marked image points by corner: the two higher in the picture are the far ones, and left is
// left in the camera's own (unmirrored) picture.
export function sortCorners(pts) {
  const byV = pts.slice().sort((a, b) => a.v - b.v);
  const far = byV.slice(0, 2).sort((a, b) => a.u - b.u);
  const near = byV.slice(2).sort((a, b) => a.u - b.u);
  return { farLeft: far[0], farRight: far[1], nearLeft: near[0], nearRight: near[1] };
}

// Calibrate from matched points ({X, Y} on the court, {u, v} in the picture) and the lens.
export function calibrateFromPoints(corr, K, extra = {}) {
  const H = fitHomography(corr);
  if (!H) return { ok: false, why: 'The marks do not make a court shape. Mark the corners again.' };
  const pose = poseFromHomography(H, K);
  const cal = { ok: true, H, K, ...pose, ...extra, points: corr.length };
  const height = pose.Cw[2];
  if (!(height > 0.3 && height < 12)) return { ok: false, why: 'Those marks don’t fit a court seen from a fence. Check each one sits on its corner.' };
  cal.height = height;
  cal.x = pose.Cw[0];
  cal.back = -pose.Cw[1] - COURT.halfL;
  let se = 0;
  for (const c of corr) { const q = applyH(H, c.X, c.Y); se += (q.u - c.u) ** 2 + (q.v - c.v) ** 2; }
  cal.rms = Math.sqrt(se / corr.length);
  return cal;
}

/* A calibration put back together from what a test clip's note or a session's calls keep of it: the court-to-picture
   mapping (H) and the lens (K). Enough to replay what the phone saw through the umpire (tools/replay.mjs). */
export function calibrationFrom(H, K, extra = {}) {
  const pose = poseFromHomography(H, K);
  return { ok: true, H, K, ...pose, ...extra, height: pose.Cw[2], x: pose.Cw[0], back: -pose.Cw[1] - COURT.halfL };
}

// Calibrate from the four corners you marked. Returns what the app needs to map the ball onto the court.
export function calibrateFromCorners(marked, K, which = 'singles') {
  const named = sortCorners(marked);
  const court = cornerPoints(which);
  const corr = Object.keys(court).map((k) => ({ X: court[k][0], Y: court[k][1], u: named[k].u, v: named[k].v }));
  return calibrateFromPoints(corr, K, { which, marks: named, refined: false });
}

/* Where the painted lines cross (their centres). The app finds these in the picture to a fraction of a pixel,
   which pins the court down far better than marks made with a finger. */
export const KEYPOINTS = (() => {
  const w = COURT.lw / 2;
  const b = COURT.halfL - w;
  const sd = COURT.halfD - w;
  const ss = COURT.halfS - w;
  const sv = COURT.svc - w;
  const k = [];
  for (const sy of [-1, 1]) {
    for (const sx of [-1, 1]) k.push([sx * sd, sy * b], [sx * ss, sy * b], [sx * ss, sy * sv]);
    k.push([0, sy * sv], [0, sy * b]);
  }
  return k;
})();

// The crossings the calibration expects to see, where, and which way the two lines run there in the picture.
export function predictKeypoints(cal, margin = 24) {
  const out = [];
  for (const [X, Y] of KEYPOINTS) {
    const p = applyH(cal.H, X, Y);
    if (!(p.u > margin && p.v > margin && p.u < cal.K.w - margin && p.v < cal.K.h - margin)) continue;
    const ex = applyH(cal.H, X + 0.3, Y);
    const ey = applyH(cal.H, X, Y + 0.3);
    const e1 = [ex.u - p.u, ex.v - p.v];
    const e2 = [ey.u - p.u, ey.v - p.v];
    const n1 = Math.hypot(e1[0], e1[1]);
    const n2 = Math.hypot(e2[0], e2[1]);
    if (n1 < 1e-6 || n2 < 1e-6) continue;
    out.push({ X, Y, u: p.u, v: p.v, e1: [e1[0] / n1, e1[1] / n1], e2: [e2[0] / n2, e2[1] / n2] });
  }
  return out;
}

/* Calibrate again from the crossings the phone found near where they were expected ([{X, Y, u, v, ok}]).
   Keeps the marks' calibration when too few were found, and says so (refined: false). */
export function refineCalibration(cal0, found, minPoints = 6) {
  const good = found.filter((p) => p.ok);
  if (good.length < minPoints) return { ...cal0, refined: false, found: good.length };
  const corr = good.map((p) => ({ X: p.X, Y: p.Y, u: p.u, v: p.v }));
  const cal = calibrateFromPoints(corr, cal0.K, { which: cal0.which, marks: cal0.marks, refined: true, found: good.length });
  if (!cal.ok || cal.rms > 2.5) return { ...cal0, refined: false, found: good.length };
  return cal;
}

function inv3(M) {
  const [a, b, c] = M[0];
  const [d, e, f] = M[1];
  const [g, h, i] = M[2];
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const Cc = d * h - e * g;
  const det = a * A + b * B + c * Cc;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [Cc / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}

/* Where on the court a pixel lands, at height z: the ground point comes straight from the homography (fitted to
   the lines you can see, so it doesn't depend on knowing the lens exactly), then it is slid along the ray up to
   height z using where the phone is. */
export function toCourt(cal, u, v, z = BALL_R) {
  const { d } = pixelRay(cal, u, v);
  if (d[2] >= -1e-6) return null;
  const Hi = cal.Hinv || (cal.Hinv = inv3(cal.H));
  const w = Hi[2][0] * u + Hi[2][1] * v + Hi[2][2];
  const gx = (Hi[0][0] * u + Hi[0][1] * v + Hi[0][2]) / w;
  const gy = (Hi[1][0] * u + Hi[1][1] * v + Hi[1][2]) / w;
  const C = cal.Cw;
  const k = (C[2] - z) / C[2];
  return [C[0] + (gx - C[0]) * k, C[1] + (gy - C[1]) * k];
}

export function pixelRay(cal, u, v) {
  const dc = [(u - cal.K.cx) / cal.K.f, (v - cal.K.cy) / cal.K.f, 1];
  return { C: cal.Cw, d: [dot(cal.r1, dc), dot(cal.r2, dc), dot(cal.r3, dc)] };
}

// Where a pixel's ray meets the level plane at height z (the ball's centre is BALL_R up when it bounces).
export function rayToPlane(cal, u, v, z) {
  const { C, d } = pixelRay(cal, u, v);
  if (d[2] >= -1e-6) return null;
  const lam = (z - C[2]) / d[2];
  return [C[0] + lam * d[0], C[1] + lam * d[1]];
}

// A court point (x, y, z) in the picture, using what the calibration knows.
export function calProject(cal, X) {
  const Xc = [cal.r1[0] * X[0] + cal.r2[0] * X[1] + cal.r3[0] * X[2] + cal.t[0],
    cal.r1[1] * X[0] + cal.r2[1] * X[1] + cal.r3[1] * X[2] + cal.t[1],
    cal.r1[2] * X[0] + cal.r2[2] * X[1] + cal.r3[2] * X[2] + cal.t[2]];
  if (Xc[2] <= 0.05) return null;
  return { u: (cal.K.f * Xc[0]) / Xc[2] + cal.K.cx, v: (cal.K.f * Xc[1]) / Xc[2] + cal.K.cy };
}

// The painted lines as strips: [x0, x1, y0, y1] in metres.
export const STRIPS = (() => {
  const L = COURT.halfL;
  const D = COURT.halfD;
  const Sg = COURT.halfS;
  const V = COURT.svc;
  const w = COURT.lw;
  const s = [];
  for (const sy of [-1, 1]) {
    s.push([-D, D, sy > 0 ? L - w : -L, sy > 0 ? L : -L + w]);
    s.push([-Sg, Sg, sy > 0 ? V - w : -V, sy > 0 ? V : -V + w]);
    s.push([-w / 2, w / 2, sy > 0 ? L - 0.1 : -L, sy > 0 ? L : -L + 0.1]);
  }
  for (const sx of [-1, 1]) {
    s.push([sx > 0 ? D - w : -D, sx > 0 ? D : -D + w, -L, L]);
    s.push([sx > 0 ? Sg - w : -Sg, sx > 0 ? Sg : -Sg + w, -L, L]);
  }
  s.push([-w / 2, w / 2, -V, V]);
  return s;
})();

// The centre line of each painted line, as segments to draw over the picture.
export function lineSegments() {
  return STRIPS.map((r) => {
    const cx = (r[0] + r[1]) / 2;
    const cy = (r[2] + r[3]) / 2;
    const horiz = r[1] - r[0] > r[3] - r[2];
    return horiz ? [[r[0], cy], [r[1], cy]] : [[cx, r[2]], [cx, r[3]]];
  });
}

// ---------- the call ----------
export function rallyRect(hitter, lines) {
  const hw = lines === 'doubles' ? COURT.halfD : COURT.halfS;
  if (hitter === 'near') return { x0: -hw, x1: hw, y0: -100, y1: COURT.halfL, n: { x0: 'sideline', x1: 'sideline', y0: 'net', y1: 'baseline' } };
  return { x0: -hw, x1: hw, y0: -COURT.halfL, y1: 100, n: { x0: 'sideline', x1: 'sideline', y0: 'baseline', y1: 'net' } };
}

/* The service box a serve must land in: diagonally opposite the server. `end` is the server's ('near': the phone's),
   `court` the side of the centre mark it serves from ('deuce': the server's right; 'ad': their left), which is the
   receiver's court of the same name. A serve's box is always the singles court's, in doubles too. The centre service
   line is in both boxes, so a box reaches across it to its far edge.

   court null: both boxes as one, for a serve whose box can't be told. Then only what the two boxes share is judged
   (the service line, the singles sideline on the side the ball landed, the net), never the centre line: a ball out
   of both is out of either, and a ball in the other box is never called. */
export function serveRect(end, court = null, lines = 'singles') {
  const S = COURT.halfS;
  const w = COURT.lw / 2;
  const side = lines === 'doubles' ? 'singles sideline' : 'sideline';
  // the near server's deuce court is the phone's right (+x), and its serve goes to the far box on the left (−x); the
  // far server faces the phone, so their right is the phone's left
  const left = court === 'deuce' || court === 'ad' ? (end === 'near') === (court === 'deuce') : null;
  const x0 = left === false ? -w : -S;
  const x1 = left === true ? w : S;
  const n = { x0: left === false ? 'centre line' : side, x1: left === true ? 'centre line' : side };
  if (end === 'near') return { x0, x1, y0: 0, y1: COURT.svc, n: { ...n, y0: 'net', y1: 'service line' } };
  return { x0, x1, y0: -COURT.svc, y1: 0, n: { ...n, y0: 'service line', y1: 'net' } };
}

// margin > 0: the ball's mark touches the area, so it is in. Measured to the outside edge of the lines.
export function judge(rect, x, y) {
  const d = { x0: x - rect.x0, x1: rect.x1 - x, y0: y - rect.y0, y1: rect.y1 - y };
  const outX = Math.max(-d.x0, 0, -d.x1);
  const outY = Math.max(-d.y0, 0, -d.y1);
  let m;
  let key;
  if (outX > 0 || outY > 0) {
    m = FOOT - Math.hypot(outX, outY);
    key = outX >= outY ? (d.x0 < 0 ? 'x0' : 'x1') : (d.y0 < 0 ? 'y0' : 'y1');
  } else {
    m = FOOT + Math.min(d.x0, d.x1, d.y0, d.y1);
    key = 'x0';
    for (const k of ['x1', 'y0', 'y1']) if (d[k] < d[key]) key = k;
  }
  return { margin: m, out: m < 0, line: rect.n[key] };
}
