/* Plays simulated points through the real umpire, as the phone would see them, and scores its calls against
   where each ball really landed. The simulator (sim.cjs) is the one behind the line-calling mock.

   cfg.play: more for the simulator's play (where the server stands, the ball bounced before serving, a ball sent to
   the server, a short pause after a fault: sim.js Match). cfg.match: the umpire is told each serve's end and court,
   as Calling tells it from a match's scoreboard. */
import { createRequire } from 'node:module';
import { intrinsics, calibrateFromCorners, cornerPoints, predictKeypoints, refineCalibration } from '../../src/core/geometry.js';
import { LiveUmpire } from '../../src/core/umpire.js';

const require = createRequire(import.meta.url);
const SIM = require('./sim.cjs');

export function markCorners(cam, rand, which = 'singles', px = 1.5) {
  const c = cornerPoints(which);
  return Object.values(c).map(([X, Y]) => {
    const p = SIM.project(cam, [X, Y, 0]);
    return { u: p.u + rand.gauss() * px, v: p.v + rand.gauss() * px };
  });
}

export function runLive(cfg, nPoints, seed, params) {
  const rand = SIM.makeRand(seed);
  const cam = SIM.makeCamera(cfg);
  const K = intrinsics(cam.W, cam.H, SIM.makeCamera(cfg).hfov * (1 + (cfg.fovErr || 0)));
  let cal = calibrateFromCorners(markCorners(cam, rand, 'singles', cfg.markPx == null ? 1.5 : cfg.markPx), K, 'singles');
  if (!cal.ok) return { fail: cal.why };
  if (cfg.refine) {
    // what the phone's line finder does: each expected crossing, found to a fraction of a pixel when near enough
    const found = predictKeypoints(cal).map((p) => {
      const q = SIM.project(cam, [p.X, p.Y, 0]);
      const ok = !!q && Math.hypot(q.u - p.u, q.v - p.v) < 40;
      return { X: p.X, Y: p.Y, u: q.u + rand.gauss() * cfg.refinePx, v: q.v + rand.gauss() * cfg.refinePx, ok };
    });
    cal = refineCalibration(cal, found);
  }
  const ump = new LiveUmpire(cal, cfg.fps, { lines: cfg.lines, params });
  const match = new SIM.Match(seed + 7, { closeProb: cfg.closeProb, lines: cfg.lines, ...(cfg.play || {}) });
  let t0 = 1;
  const truth = [];
  const calls = [];
  const silent = [];
  for (let i = 0; i < nPoints; i++) {
    const pt = match.next(t0);
    if (cfg.match) ump.serveFrom({ end: pt.server, court: pt.side, point: i });
    const f0 = Math.ceil(pt.t0 * cfg.fps);
    const f1 = Math.floor((pt.end + 0.1) * cfg.fps);
    for (let k = f0; k <= f1; k++) {
      const t = k / cfg.fps;
      const pos = SIM.ballAt(pt, t);
      const prev = SIM.ballAt(pt, t - 1 / cfg.fps);
      const cands = SIM.detectFrame(cam, pos, prev, rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D * (1 + 0.15 * rand.gauss()) }));
      const ev = ump.frame(t, cands);
      if (ev && ev.type === 'call') calls.push(ev);
      else if (ev) silent.push(ev);
    }
    for (const b of pt.bounces) truth.push({ ...b, point: i, server: pt.server, side: pt.side, seen: SIM.inFrame(cam, SIM.project(cam, [b.x, b.y, SIM.BALL_R]), 0) });
    t0 = pt.end + (cfg.rest == null ? 2.4 : cfg.rest);
  }
  // match each call, and each bounce not called, to the bounce it was about
  const used = new Set();
  const rows = [];
  const quiet = [];
  for (const c of silent) {
    let bi = -1;
    let bd = 0.06;
    truth.forEach((b, i) => { const d = Math.abs(b.t - c.tb); if (d < bd) { bd = d; bi = i; } });
    quiet.push({ c, b: bi < 0 ? null : truth[bi] });
  }
  const silentRows = (kind) => quiet.filter((r) => r.b && r.b.kind === kind).map((r) => r.c.why);
  for (const c of calls) {
    let bi = -1;
    let bd = 0.06;
    truth.forEach((b, i) => { const d = Math.abs(b.t - c.tb); if (d < bd && !used.has(i)) { bd = d; bi = i; } });
    if (bi < 0) { rows.push({ c, b: null }); continue; }
    used.add(bi);
    rows.push({ c, b: truth[bi] });
  }
  const rally = truth.filter((b) => b.kind === 'shot' && b.seen);
  const matched = rows.filter((r) => r.b);
  const rallyCalls = matched.filter((r) => r.b.kind === 'shot' && !r.c.serve);
  // the serves: each seen, judged (a call with `serve`) or not, and what was said of it
  const fault = (c) => !!c.serve && c.out && -c.margin > c.doubt;
  const serves = truth.filter((b) => b.kind === 'serve' && b.seen);
  const serveCalls = matched.filter((r) => r.b.kind === 'serve' && r.c.serve);
  const right = rallyCalls.filter((r) => r.c.out === r.b.out);
  const close = rallyCalls.filter((r) => Math.abs(r.b.margin) < 0.1);
  const err = (rs) => { const e = rs.map((r) => Math.hypot(r.c.x - r.b.x, r.c.y - r.b.y) * 100).sort((a, b) => a - b); return e.length ? e[e.length >> 1] : null; };
  return {
    cal,
    rallyBounces: rally.length,
    called: rallyCalls.length,
    right: right.length,
    close: close.length,
    closeRight: close.filter((r) => r.c.out === r.b.out).length,
    serveBounces: serves.length,
    servesOut: serves.filter((b) => b.out).length,
    serveCalls: serveCalls.length,
    serveRows: serveCalls,
    // every call matched to the bounce it was about: { c (the umpire's call), b (where the ball really landed) }
    rows: matched,
    // a box told (in a match, or from the way in) that wasn't the one served to
    wrongBox: serveCalls.filter((r) => r.c.serve !== 'either' && r.c.serve !== r.b.side).length,
    boxes: { deuce: serveCalls.filter((r) => r.c.serve === 'deuce').length, ad: serveCalls.filter((r) => r.c.serve === 'ad').length, either: serveCalls.filter((r) => r.c.serve === 'either').length },
    faults: serveCalls.filter((r) => fault(r.c)).length,
    // "Fault" said of a serve that was in, or of a bounce that wasn't a serve at all
    falseFaults: serveCalls.filter((r) => fault(r.c) && !r.b.out).length,
    notServes: rows.filter((r) => fault(r.c) && (!r.b || r.b.kind !== 'serve')).map((r) => (r.b ? r.b.kind : 'none')),
    // serves out by more than 10 cm, each a serve the umpire judged, that weren't called Fault
    faultsMissed: serveCalls.filter((r) => r.b.out && r.b.margin < -0.1 && !fault(r.c)).length,
    // what the umpire said of the bounces before the serve: the server's own bounces, and balls sent to the server
    before: (kind) => silentRows(kind),
    // how many bounces of a kind were judged at all (a call, said or not)
    callsOn: (kind) => rows.filter((r) => r.b && r.b.kind === kind).length,
    phantom: rows.filter((r) => !r.b).length,
    wrongOut: rallyCalls.filter((r) => r.c.out && !r.b.out).length,
    errNear: err(rallyCalls.filter((r) => r.b.y < 0)),
    errFar: err(rallyCalls.filter((r) => r.b.y > 0)),
    delay: (() => { const d = rallyCalls.map((r) => (r.c.t - r.b.t) * 1000).sort((a, b) => a - b); return d.length ? d[d.length >> 1] : null; })(),
    silent: silent.length,
    letGo: ump.letGo,
  };
}
