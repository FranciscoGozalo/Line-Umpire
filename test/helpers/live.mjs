/* Plays simulated points through the real umpire, as the phone would see them, and scores its calls against
   where each ball really landed. The simulator (sim.cjs) is the one behind the line-calling mock. */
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
  const match = new SIM.Match(seed + 7, { closeProb: cfg.closeProb, lines: cfg.lines });
  let t0 = 1;
  const truth = [];
  const calls = [];
  const silent = [];
  for (let i = 0; i < nPoints; i++) {
    const pt = match.next(t0);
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
    for (const b of pt.bounces) truth.push({ ...b, seen: SIM.inFrame(cam, SIM.project(cam, [b.x, b.y, SIM.BALL_R]), 0) });
    t0 = pt.end + 2.4;
  }
  // match each call to the bounce it was about
  const used = new Set();
  const rows = [];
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
  const rallyCalls = matched.filter((r) => r.b.kind === 'shot');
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
    serveCalls: matched.filter((r) => r.b.kind === 'serve').length,
    phantom: rows.filter((r) => !r.b).length,
    wrongOut: rallyCalls.filter((r) => r.c.out && !r.b.out).length,
    errNear: err(rallyCalls.filter((r) => r.b.y < 0)),
    errFar: err(rallyCalls.filter((r) => r.b.y > 0)),
    delay: (() => { const d = rallyCalls.map((r) => (r.c.t - r.b.t) * 1000).sort((a, b) => a - b); return d.length ? d[d.length >> 1] : null; })(),
    silent: silent.length,
    letGo: ump.letGo,
  };
}
