/* Mark's refinement: the court from your four marks, sharpened by the phone's line finder.

   Your marks are close, not exact: by eye a corner is a few centimetres off by the phone and 10 to 40 at the far
   baseline. The line finder (findCrossings) is told where two painted lines should cross and answers where they do, to
   a fraction of a pixel where it can see them. Mark used to take its answers as they came and fit a court to them
   (geometry.js refineCalibration): on the five real courts it was tried on, filmed from behind the baseline 2.2 to 2.4
   metres up, that never once came out "refined", so every court was the marks alone. Two things went wrong:
   - A T seen at a shallow angle (the service line meeting a sideline, a sideline meeting the baseline): the line that
     ends there is pulled towards the one it meets, and the crossing comes back up to 20 pixels along the other line.
     The other line, the one that runs on through the crossing, comes back right.
   - The far baseline sits on the net's white band from there: its crossings come back as the band's edge, 2 to 25
     pixels off.
   A single answer 20 pixels off is enough to bend a court fitted freely to the answers, and then it fits none of them.

   So, as the court finder does (findCourt.js, which this shares its camera and its questions with):
   1. The phone's place is worked out from your marks (a camera: where it is, which way it looks, its lens), held to
      gravity where the motion sensor gives it.
   2. Every crossing of the court in the picture is asked about several ways (the line that ends there turned a little,
      the spot moved a few pixels), first widely, then closely; never those on or by the net's band (findCourt.js
      byTheNet), and the net's centre too (its band over the centre strap: the only crossing off the ground).
   3. The camera is fitted to the answers, where each answer counts only along the lines it can be trusted on: the line
      that runs on through the crossing always, and a line that ends there only where the two meet nearly square (the
      centre T). Your marks count too, softly, so a corner nothing was found near stays where you put it. What doesn't
      fit is let go, ever more strictly.
   4. The court is kept only if it explains what the line finder saw better than your marks' court does, puts no corner
      far from your mark, and enough crossings agree with it on the near half. The far half counts as refined only
      where crossings there agree too; otherwise it is the near half's and your marks' (farRough), and calls there are
      given the marks' doubt.
   Otherwise, your marks alone, as before. */

import { COURT, applyH, calProject, calibrateFromCorners, calibrationFrom, cornerPoints, sortCorners } from './geometry.js';
import { NET, POINTS, WAYS, WIDE, askAll, fromGravity, homographyOf, lensOf, poseCam, project, tiltOf } from './findCourt.js';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export const MARK = {
  steep: 60, // degrees: a line that ends at a crossing counts there only where the two lines meet at least this square
  tape: 12, // pixels: a far crossing this near the net's band in the picture, or seen through it, is not asked about
  throughMesh: true, // (findCourt.js SEARCH: crossings seen through the net's mesh, away from its band, are asked about)
  quality: 5, // the line finder's own measure below which an answer is no answer
  gravity: 2, // degrees: how far the motion sensor's tilt and level are taken to be off (one standard deviation)
  loose: 6, // and without the motion sensor: how far the court's tilt may be from what the marks say
  lens: 0.015, // how far the lens's field of view may be off, as a share (one standard deviation)
  priorWeight: 1, // one standard deviation of gravity or the lens weighs as much as this many pixels off
  markPx: [4, 2], // pixels: how far a mark by the phone, and a far one, is taken to be off (one standard deviation; by
  // eye, with the magnifier, on the five real courts: the far ones within 2.4 pixels, the near ones 2 to 9)
  markLetGo: 3, // a mark further than this many of its own standard deviations from the court counts for less and
  // less (by 1 / (1 + (d / 3)²)): marks placed carelessly don't hold the court away from its lines
  edge: 15, // pixels: a mark this near the picture's edge may be a corner out of the picture, held there
  edgeWeak: 5, // and is taken to be this many times further off
  linePx: 0.5, // pixels: how far off a crossing's line on the near half is taken to be, once asked all the ways
  farLinePx: 1, // and beyond the net: seen through it, the lines a fraction of a pixel wide (the marks there are
  // as good: the far half rests on them as much as on the lines)
  agree: 1.5, // pixels: a crossing agrees with the court where its answers sit within this of its lines
  near: 3, // crossings on the near half that must agree, to keep the court at all
  far: 2, // and beyond the net (the net's centre among them), for the far half to count as refined, one of them on
  // the far baseline (so the far half is measured to its end, not carried on from the near half)
  stray: 30, // pixels: no corner of the court kept may be further than this from its mark
  cut: 3, // pixels: in comparing the court with the marks', an answer off by more than this counts as this
  // each round: how the crossings are asked about (findCourt.js), and how strictly the fit lets go of answers (pixels)
  rounds: [[WIDE, [12, 6, 3]], [WAYS, [4, 3]], [WAYS, [3, 2]]],
};

const VEC = ['x', 'back', 'height', 'yaw', 'pitch', 'roll', 'fs'];
const STEP = [1e-3, 1e-3, 1e-3, 1e-3, 1e-3, 1e-3, 1e-5];
const toPose = (q) => ({ x: q[0], back: q[1], height: q[2], yaw: q[3], pitch: q[4], roll: q[5], fs: q[6] });
const fromPose = (p) => VEC.map((k) => (k === 'fs' ? p.fs || 1 : p[k]));

// A crossing in the picture, and a step along each of its lines; null when it isn't in front of the camera.
function sight(cam, k) {
  const P = POINTS[k];
  const [X, Y, Z] = P.at;
  const p = project(cam, X, Y, Z);
  const a = project(cam, X + P.a[0], Y + P.a[1], Z + P.a[2]);
  const b = project(cam, X + P.b[0], Y + P.b[1], Z + P.b[2]);
  return p && a && b ? { p, a, b } : null;
}

/* Which of a crossing's two lines its answers count along: one that runs on through it always; one that ends there
   only where the two meet at least `steep` degrees apart in the picture. [first line, second line]. */
export function trusted(s, k, steep = MARK.steep) {
  const [ax, ay] = POINTS[k].arms;
  const e1 = [s.a.u - s.p.u, s.a.v - s.p.v];
  const e2 = [s.b.u - s.p.u, s.b.v - s.p.v];
  const c = Math.abs(e1[0] * e2[0] + e1[1] * e2[1]) / (Math.hypot(e1[0], e1[1]) * Math.hypot(e2[0], e2[1]));
  const square = Math.acos(Math.min(1, c)) * DEG >= steep;
  return [ax === 0 || square, ay === 0 || square];
}

// A crossing's two lines in the picture, as a point and the unit normal of each, and which of them count.
function linesAt(s, k, steep) {
  const n1 = [-(s.a.v - s.p.v), s.a.u - s.p.u];
  const n2 = [-(s.b.v - s.p.v), s.b.u - s.p.u];
  const l1 = Math.hypot(n1[0], n1[1]);
  const l2 = Math.hypot(n2[0], n2[1]);
  return { p: s.p, n1: [n1[0] / l1, n1[1] / l1], n2: [n2[0] / l2, n2[1] / l2], use: trusted(s, k, steep) };
}

// How far each answer is from the lines it counts along (two numbers an answer, 0 for a line it doesn't count on).
function lineResiduals(lines, answers) {
  const out = new Array(answers.length * 2);
  for (let i = 0; i < answers.length; i++) {
    const a = answers[i];
    const g = lines(a.type);
    if (!g) { out[2 * i] = 1e3; out[2 * i + 1] = 1e3; continue; }
    const du = a.u - g.p.u;
    const dv = a.v - g.p.v;
    out[2 * i] = g.use[0] ? du * g.n1[0] + dv * g.n1[1] : 0;
    out[2 * i + 1] = g.use[1] ? du * g.n2[0] + dv * g.n2[1] : 0;
  }
  return out;
}

// The lines of each crossing for a pose (cached per call).
function poseLines(pose, K, steep) {
  const cam = poseCam(pose, K);
  const at = new Map();
  return (k) => {
    if (!at.has(k)) { const s = sight(cam, k); at.set(k, s ? linesAt(s, k, steep) : null); }
    return at.get(k);
  };
}

// The four singles corners, as the court of a pose puts them in the picture.
function cornersOf(pose, K) {
  const cam = poseCam(pose, K);
  const c = cornerPoints('singles');
  return ['farLeft', 'farRight', 'nearRight', 'nearLeft'].map((n) => project(cam, c[n][0], c[n][1], 0));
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

/* The pose that best fits: the answers along the lines they count on (each crossing one say however many ways it was
   asked; what doesn't fit let go, more strictly at each of `scales`, pixels), the marks softly (marks: the four corners
   as named, each with how far off it is taken to be, sigma pixels), and gravity and the lens (level: { pitch, roll } and
   how far each may be off, o.tilt degrees). A damped Gauss-Newton fit, as findCourt.js fitPose. */
export function fitToMarks(start, answers, marks, K, level, o) {
  let q = fromPose(start);
  const share = new Map();
  for (const a of answers) share.set(a.type, (share.get(a.type) || 0) + 1);
  const resid = (qq) => {
    const pose = toPose(qq);
    const r = lineResiduals(poseLines(pose, K, o.steep), answers);
    const c = cornersOf(pose, K);
    for (let i = 0; i < 4; i++) {
      const m = marks[i];
      if (!m || !c[i]) { r.push(0, 0); continue; }
      r.push((c[i].u - m.u) / m.sigma, (c[i].v - m.v) / m.sigma);
    }
    const w = o.priorWeight;
    r.push((w * (qq[4] - level.pitch)) / o.tilt, (w * (qq[5] - level.roll)) / o.tilt, (w * (qq[6] - 1)) / o.lens);
    return r;
  };
  const nA = answers.length * 2;
  // the near half's crossings are seen clearly, the far half's through the net and a fraction of a pixel wide
  const beyond = (k) => !POINTS[k].ground || POINTS[k].at[1] > 0;
  const lineW = (k) => { const px = (beyond(k) ? o.farLinePx : o.linePx) || 1; return 1 / (px * px); };
  const markWeight = (ru, rv, oo) => { const d = Math.hypot(ru, rv) / oo.markLetGo; return oo.markLetGo ? 1 / (1 + d * d) : 1; };
  const tukey = (r, c) => { const t = r / c; return Math.abs(t) >= 1 ? 0 : (1 - t * t) * (1 - t * t); };
  for (const c of o.scales) {
    let lambda = 1e-3;
    for (let it = 0; it < 8; it++) {
      const r0 = resid(q);
      // a mark the court can't be brought near is let go too, gently: the rest decide where the court is
      const w = r0.map((r, i) => (i < nA ? (tukey(r, c) * lineW(answers[i >> 1].type)) / share.get(answers[i >> 1].type) : i < nA + 8 ? markWeight(r0[i - (i - nA) % 2], r0[i - (i - nA) % 2 + 1], o) : 1));
      const cost = (r) => { let s = 0; for (let i = 0; i < r.length; i++) s += w[i] * r[i] * r[i]; return s; };
      const c0 = cost(r0);
      const J = [];
      for (let j = 0; j < q.length; j++) {
        const qa = q.slice();
        qa[j] += STEP[j];
        const ra = resid(qa);
        J.push(ra.map((v, i) => (v - r0[i]) / STEP[j]));
      }
      const n = q.length;
      const A = [];
      const g = new Array(n).fill(0);
      for (let a = 0; a < n; a++) {
        A.push(new Array(n).fill(0));
        for (let i = 0; i < r0.length; i++) g[a] -= w[i] * J[a][i] * r0[i];
        for (let b = 0; b <= a; b++) { let s = 0; for (let i = 0; i < r0.length; i++) s += w[i] * J[a][i] * J[b][i]; A[a][b] = s; A[b][a] = s; }
      }
      let improved = false;
      for (let tries = 0; tries < 6 && !improved; tries++) {
        const M = A.map((row, a) => row.map((v, b) => (a === b ? v * (1 + lambda) + 1e-9 : v)));
        const d = solve(M, g);
        if (!d) { lambda *= 10; continue; }
        const qn = q.map((v, j) => v + d[j]);
        if (cost(resid(qn)) < c0) { q = qn; lambda = Math.max(1e-6, lambda / 4); improved = true; } else lambda *= 10;
      }
      if (!improved) break;
    }
  }
  return toPose(q);
}

/* The pose a calibration from marks stands for: a camera fitted to where its homography puts the court's crossings,
   held to gravity where it is known (else to the marks' own tilt, loosely). */
export function poseOfMarks(cal0, K, level, o = MARK) {
  const t = tiltOf(cal0);
  const fwd = [cal0.r1[2], cal0.r2[2], cal0.r3[2]];
  const start = { x: cal0.Cw[0], back: -cal0.Cw[1] - COURT.halfL, height: cal0.Cw[2], yaw: Math.atan2(fwd[0], fwd[1]) * DEG, pitch: t.pitch, roll: t.roll, fs: 1 };
  const named = sortCorners(cornerList(cal0));
  const marks = ['farLeft', 'farRight', 'nearRight', 'nearLeft'].map((n) => ({ ...named[n], sigma: 1 }));
  return fitToMarks(start, [], marks, K, level || t, { ...o, tilt: level ? o.gravity : o.loose, scales: [1e6] });
}

function cornerList(cal) {
  const c = cornerPoints('singles');
  return Object.keys(c).map((n) => applyH(cal.H, c[n][0], c[n][1]));
}

function takeAnswers(questions, res, quality) {
  const out = [];
  for (let i = 0; i < questions.length; i++) {
    const r = res[i];
    if (!r || !(r[2] >= quality) || !Number.isFinite(r[0]) || !Number.isFinite(r[1])) continue;
    const a = questions[i].ask;
    if (Math.hypot(r[0] - a[0], r[1] - a[1]) > 31) continue;
    out.push({ u: r[0], v: r[1], type: questions[i].type });
  }
  return out;
}

const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); const n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };

/* What the answers say about a court (lines: a crossing's lines for that court, as poseLines gives): for each crossing
   answered, the median of its answers' distances from each line they count on. [{ type, n, off: [d1|null, d2|null] }] */
export function evidence(lines, answers) {
  const by = new Map();
  for (const a of answers) {
    if (!by.has(a.type)) by.set(a.type, []);
    by.get(a.type).push(a);
  }
  const out = [];
  for (const [type, list] of by) {
    const g = lines(type);
    if (!g) continue;
    const d1 = list.map((a) => (a.u - g.p.u) * g.n1[0] + (a.v - g.p.v) * g.n1[1]);
    const d2 = list.map((a) => (a.u - g.p.u) * g.n2[0] + (a.v - g.p.v) * g.n2[1]);
    out.push({ type, n: list.length, at: g.p, off: [g.use[0] ? median(d1) : null, g.use[1] ? median(d2) : null] });
  }
  return out;
}

// How badly a court explains the evidence: each line's distance squared, at most `cut` pixels' worth.
const misfit = (ev, cut) => ev.reduce((s, e) => s + e.off.reduce((t, d) => t + (d == null ? 0 : Math.min(d * d, cut * cut)), 0), 0);

// The lines of each crossing for the marks' own court (its homography on the ground; its pose for the net).
function calLines(cal, steep) {
  const at = new Map();
  return (k) => {
    if (!at.has(k)) {
      const P = POINTS[k];
      const [X, Y, Z] = P.at;
      const put = (x, y, z) => (z ? calProject(cal, [x, y, z]) : applyH(cal.H, x, y));
      const p = put(X, Y, Z);
      const a = put(X + P.a[0], Y + P.a[1], Z + P.a[2]);
      const b = put(X + P.b[0], Y + P.b[1], Z + P.b[2]);
      at.set(k, p && a && b ? linesAt({ p, a, b }, k, steep) : null);
    }
    return at.get(k);
  };
}

/* Your marks, and then the court refined, or why not.
     marks    the four marks in the still's pixels (any order: sortCorners names them)
     w, h     the still's size; fov the lens's field of view across (degrees)
     gravity  { gx, gy, gz } from the motion sensor as the still was taken, or null; camera 'front' or 'back'
     ask      async (points) => answers: the line finder (the camera's findCrossings)
   Answers the calibration Mark keeps: refined (with found, expected, foundPoints, farRough) or the marks' alone
   (refined: false, found, expected, why). Never throws for the line finder: a failure there keeps the marks. */
export async function refineMarks({ marks, w, h, fov, gravity = null, camera = 'front', ask, options = {} }) {
  const o = { ...MARK, ...options };
  const K = lensOf(w, h, fov);
  const cal0 = calibrateFromCorners(marks, { f: K.f, cx: K.cx, cy: K.cy, w, h }, 'singles');
  if (!cal0.ok) return cal0;
  const keep = (why, extra = {}) => ({ ...cal0, refined: false, found: 0, why, ...extra });
  let level = gravity ? fromGravity(gravity, camera) : null;
  if (level && !(Number.isFinite(level.pitch) && Number.isFinite(level.roll))) level = null;
  const tilt = level ? o.gravity : o.loose;
  const lv = level || tiltOf(cal0);
  const named = sortCorners(marks);
  // a mark at the picture's edge may be where the corner is out of the picture: it counts for little
  const edge = (p) => Math.min(p.u, p.v, w - p.u, h - p.v) < o.edge;
  const soft = ['farLeft', 'farRight', 'nearRight', 'nearLeft'].map((n, i) => ({ u: named[n].u, v: named[n].v, sigma: o.markPx[i < 2 ? 1 : 0] * (edge(named[n]) ? o.edgeWeak : 1) }));
  let pose = poseOfMarks(cal0, K, level, o);
  const size = { w, h };
  const search = { ...o, tape: o.tape, throughMesh: o.throughMesh };
  let answers = [];
  let asked = 0;
  try {
    for (let round = 0; round < o.rounds.length; round++) {
      const [ways, scales] = o.rounds[round];
      const qs = askAll(poseCam(pose, K), size, search, ways);
      if (!qs.length) break;
      const res = await ask(qs.map((q) => q.ask));
      const got = takeAnswers(qs, Array.isArray(res) ? res : [], o.quality);
      // each round's answers replace the last's: the wide look is left behind once the crossings are asked closely
      answers = got;
      if (round === o.rounds.length - 1) asked = new Set(qs.map((q) => q.type)).size;
      pose = fitToMarks(pose, answers, soft, K, lv, { ...o, tilt, scales });
    }
  } catch (e) {
    return keep('the line finder did not answer');
  }
  // what the answers say of a court: the crossings that agree with it, on each half, and whether that is enough
  const agrees = (e) => e.n >= 2 && e.off.some((d) => d != null) && e.off.every((d) => d == null || Math.abs(d) <= o.agree);
  const isNear = (e) => POINTS[e.type].ground && POINTS[e.type].at[1] < 0;
  const onFarBaseline = (e) => POINTS[e.type].ground && Math.abs(POINTS[e.type].at[1] - (COURT.halfL - COURT.lw / 2)) < 0.01 && e.off[0] != null;
  const verdict = (ev) => {
    const good = ev.filter(agrees);
    const nearGood = good.filter(isNear);
    const farGood = good.filter((e) => !isNear(e));
    // the near half: enough crossings, with lines that run both ways among those they agree on
    const ok = nearGood.length >= o.near && nearGood.some((e) => e.off[0] != null) && nearGood.some((e) => e.off[1] != null);
    // the far half counts only where it is measured to its end: a far baseline crossing among those that agree
    const farRough = farGood.length < o.far || !farGood.some(onFarBaseline);
    const points = good.map((e) => ({ X: POINTS[e.type].at[0], Y: POINTS[e.type].at[1], u: e.at.u, v: e.at.v }));
    return { good, ok, farRough, extra: { found: good.length, expected: asked, foundPoints: points } };
  };
  const ev = evidence(poseLines(pose, K, o.steep), answers);
  const ours = verdict(ev);
  if (o.debug) o.debug({ pose, answers, ev, good: ours.good, K });
  const evMarks = evidence(calLines(cal0, o.steep), answers);
  const theirs = misfit(ev, o.cut);
  const mine = misfit(evMarks, o.cut);
  // where the marks' own court explains what the line finder saw as well, it is kept: the lines confirm it
  if (!(theirs < mine)) {
    const m = verdict(evMarks);
    if (!m.ok) return keep('too few crossings agree on the near half', m.extra);
    return { ...cal0, refined: true, ...m.extra, ...(m.farRough ? { farRough: true } : null), misfit: { court: mine, marks: mine } };
  }
  if (!ours.ok) return keep('too few crossings agree on the near half', ours.extra);
  const { good, extra } = ours;
  // and stay with the marks: no corner far from its mark
  const c = cornersOf(pose, K);
  const order = ['farLeft', 'farRight', 'nearRight', 'nearLeft'];
  if (order.some((n, i) => !c[i] || Math.hypot(c[i].u - named[n].u, c[i].v - named[n].v) > o.stray)) return keep('the court found strays from the marks', extra);
  const K2 = { ...K, f: K.f * (pose.fs || 1) };
  const H = homographyOf(poseCam(pose, K));
  const cal = calibrationFrom(H, K2, { which: 'singles', marks: named, refined: true, ...extra });
  if (!(cal.height > 0.3 && cal.height < 12)) return keep('the court found would put the phone somewhere it cannot be', extra);
  if (ours.farRough) cal.farRough = true;
  cal.rms = Math.sqrt(misfit(good, o.cut) / Math.max(1, good.length));
  cal.misfit = { court: theirs, marks: mine };
  return cal;
}
