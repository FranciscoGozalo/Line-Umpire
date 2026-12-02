/* Simulated points through the real umpire, with a made-up ball network answering as the camera asks it to
   (LineUmpireCameraView.swift netFrame, netGuess and netFollowOn; BallNet.check; docs/ball-net.md): one frame in
   `spacing` kept (1/30 of a second apart), the one before the newest judged at up to `perFrame` places (where the
   network followed the ball to, straight on from its last two finds, then the finder's spots nearest it), each a
   square of 128 network pixels shrunk so the ball there would be about 4 of them across; its answer arriving two
   camera frames after the frame that let it be judged. The frames the umpire asks about (netAsks) are judged too,
   where they are still kept. No network runs here.

   What the network says of a square it looked at: the ball, where it really was (0.8 pixels out), with chance
   `see` when the ball is in the square; and, with chance `falseRate`, a spot of low confidence (0.5 to 0.6, just
   over its cut-off) somewhere in the square where there is no ball.

   The standard finder (sim.js detectFrame, as test/helpers/live.mjs uses it), with two ways of making it worse:
     finder.far 0.2     it sees the ball over the far half in only this share of the frames (false: never; on a real
                        clip, 23%), so the network, which looks where the finder's spots are and where it followed the
                        ball to, has to take the ball from it and carry it;
     finder.shirt true  a yellow top on the player at the phone's end: two big spots a frame on it, which the
                        finder takes for balls (99.6% of its false spots on the real clip were on one).

   Returns every event, the calls, what was let go, the umpire, the bounces and racket hits played, and how many
   squares the network looked at. The random draws of play are the same whatever the network does, so runs compare
   call by call (the network's own draws are separate). */
import { createRequire } from 'node:module';
import { intrinsics, calibrateFromCorners, predictKeypoints, refineCalibration } from '../../src/core/geometry.js';
import { LiveUmpire } from '../../src/core/umpire.js';
import { markCorners } from './live.mjs';

const SIM = createRequire(import.meta.url)('./sim.cjs');

/* A ball's spot as a real finder measures it: the finder takes the smaller side of the yellow it finds, on a picture
   half the camera's size (so in steps of 2 pixels, 2 at least), and a ball in flight leaves its yellow along its way
   for as long as the shutter is open. blur: { exposure: the share of a frame the shutter is open (1: all of it),
   soft: pixels of soft yellow edge added (a picture squeezed, as a video is; 0 by default), step: 2 }. A ball moving
   across the picture along a slant is longer across both sides of what the finder draws round it. */
export function blurSize(cam, pos, prev, d, fps, { exposure = 1, soft = 0, step = 2 } = {}) {
  const p = pos ? SIM.project(cam, pos) : null;
  const q = prev ? SIM.project(cam, prev) : null;
  const smear = p && q ? exposure * Math.min(Math.abs(p.u - q.u), Math.abs(p.v - q.v)) : 0;
  return Math.max(step, step * Math.round((d + soft + smear) / step));
}

export function courtFor(cfg, rand) {
  const cam = SIM.makeCamera(cfg);
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  let cal = calibrateFromCorners(markCorners(cam, rand, 'singles', 1.5), K, 'singles');
  const found = predictKeypoints(cal).map((p) => {
    const q = SIM.project(cam, [p.X, p.Y, 0]);
    const ok = !!q && Math.hypot(q.u - p.u, q.v - p.v) < 40;
    return { X: p.X, Y: p.Y, u: q.u + rand.gauss() * 0.3, v: q.v + rand.gauss() * 0.3, ok };
  });
  cal = refineCalibration(cal, found);
  return { cam, cal };
}

/* opts:
     net        the umpire's ballNet option (none: switched off)
     ready      whether the camera says the network is ready as the umpire is made (left out: ready)
     see        chance the network finds the ball in a square it looks at (0.85)
     falseRate  chance of a false spot of low confidence in a square it looks at (0.02)
     answers    false: the network says nothing at all (it has stopped answering)
     finder     { far: 0.2, shirt: true } (above)
     perFrame   places the camera looks at in each frame judged (2, as src/tuning.js BALL_NET)
     blur       the finder's spots measured as a real finder measures a moving ball, softened and smeared (blurSize)
     params     the umpire's params (UMPIRE_DEFAULTS where left out) */
export function playNet(cfg, nPoints, seed, opts = {}) {
  const { net, ready, see = 0.85, falseRate = 0.02, answers = true, finder = {}, perFrame = 2, blur = null, params } = opts;
  const rand = SIM.makeRand(seed);
  const nr = SIM.makeRand(seed + 5000);
  const { cam, cal } = courtFor(cfg, rand);
  const ump = new LiveUmpire(cal, cfg.fps, { lines: cfg.lines, ...(params ? { params } : null), ...(net !== undefined ? { ballNet: net } : null), ...(ready !== undefined ? { netReady: ready } : null) });
  const match = new SIM.Match(seed + 7, { closeProb: cfg.closeProb, lines: cfg.lines, ...(cfg.play || {}) });
  const fps = cfg.fps;
  const spacing = Math.round(fps / 30);
  const events = [];
  const bounces = [];
  const hits = [];
  let looks = 0;
  let inbox = [];
  const kept = new Map(); // camera frame → the finder's spots in it
  let finds = []; // the network's last two finds: { t, u, v }
  let across = 0;
  let pt = null;
  // a square around (u, v) where a ball would be `d` pixels across, shrunk so it is about 4 network pixels
  const square = (u, v, d) => {
    const side = Math.min(128 * Math.max(1, (d || 0) / 4), 640, cam.H);
    const x0 = Math.min(Math.max(0, u - side / 2), cam.W - side);
    const y0 = Math.min(Math.max(0, v - side / 2), cam.H - side);
    return [x0, y0, side];
  };
  // what the network says of frame k, looking at these squares
  const judge = (k, squares, asked) => {
    const pos = SIM.ballAt(pt, k / fps);
    const p = pos ? SIM.project(cam, pos) : null;
    const spots = [];
    for (const w of squares) {
      looks++;
      const inside = p && p.u >= w[0] && p.u <= w[0] + w[2] && p.v >= w[1] && p.v <= w[1] + w[2];
      if (inside && nr() < see && !spots.some((s) => s.ball)) spots.push({ u: p.u + nr.gauss() * 0.8, v: p.v + nr.gauss() * 0.8, c: 0.6 + 0.35 * nr(), ball: true });
      if (nr() < falseRate) spots.push({ u: w[0] + nr() * w[2], v: w[1] + nr() * w[2], c: 0.5 + 0.1 * nr() });
    }
    spots.sort((a, b) => b.c - a.c);
    const row = { t: k / fps, looked: squares, spots: spots.map((s) => [s.u, s.v, s.c]) };
    if (asked) row.asked = true;
    return { row, spots };
  };
  const guessAt = (t) => {
    const last = finds[finds.length - 1];
    if (!last || !(t > last.t) || t - last.t > 0.15) return null;
    if (finds.length < 2) return { u: last.u, v: last.v };
    const k = (t - last.t) / (last.t - finds[0].t);
    return { u: last.u + (last.u - finds[0].u) * k, v: last.v + (last.v - finds[0].v) * k };
  };
  let t0 = 1;
  for (let i = 0; i < nPoints; i++) {
    pt = match.next(t0);
    if (cfg.match) ump.serveFrom({ end: pt.server, court: pt.side, point: i });
    for (const b of pt.bounces) bounces.push(b);
    for (const h of pt.hits) hits.push(h);
    const f0 = Math.ceil(pt.t0 * fps);
    const f1 = Math.floor((pt.end + 0.1) * fps);
    for (let k = f0; k <= f1; k++) {
      const t = k / fps;
      if (opts.each) opts.each(t, ump);
      const pos = SIM.ballAt(pt, t);
      const prev = SIM.ballAt(pt, t - 1 / fps);
      let cands = SIM.detectFrame(cam, pos, prev, rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D * (1 + 0.15 * rand.gauss()), fp: !!c.fp }));
      if (blur) cands = cands.map((c) => (c.fp ? c : { ...c, d: blurSize(cam, pos, prev, c.d, fps, blur) }));
      if (finder.far != null && finder.far !== true && pos && pos[1] > 0 && !(rand() < Number(finder.far))) cands = cands.filter((c) => c.fp);
      if (finder.shirt) {
        const pl = SIM.playerAt(pt, 'near', t);
        const q = pl ? SIM.project(cam, [pl[0], pl[1], 1.2]) : null;
        if (q) for (const [du, dv] of [[-7, 2], [6, -3]]) if (rand() < 0.8) cands.push({ u: q.u + du + rand.gauss(), v: q.v + dv + rand.gauss(), d: 10 + 4 * rand(), shirt: true });
      }
      // biggest first, as the finder gives them (BallFinderCore.swift): the camera, with no ball to follow, looks at the first
      const seenHere = cands.map(({ u, v, d }) => ({ u, v, d })).sort((a, b) => b.d - a.d);
      kept.set(k, seenHere);
      kept.delete(k - 16 * spacing);
      // the frame before the newest kept one, judged once this one is kept
      const kj = k - spacing;
      if (net && answers && k % spacing === 0 && kept.has(kj)) {
        const tj = kj / fps;
        const g = guessAt(tj);
        const places = [];
        if (g) places.push({ u: g.u, v: g.v, d: across });
        const spots = (kept.get(kj) || []).slice();
        if (g) spots.sort((a, b) => Math.hypot(a.u - g.u, a.v - g.v) - Math.hypot(b.u - g.u, b.v - g.v));
        for (const s of spots) {
          if (places.length >= perFrame) break;
          if (places.some((p) => Math.hypot(p.u - s.u, p.v - s.v) < 24)) continue;
          places.push(s);
        }
        if (places.length) {
          const { row, spots: found } = judge(kj, places.map((p) => square(p.u, p.v, p.d)), false);
          // the ball followed on: nearest where it should be, or until it has the ball, the spot it is surest of
          const pick = g ? found.filter((s) => Math.hypot(s.u - g.u, s.v - g.v) < 64).sort((a, b) => Math.hypot(a.u - g.u, a.v - g.v) - Math.hypot(b.u - g.u, b.v - g.v))[0] : found[0];
          if (pick) {
            finds = finds.concat([{ t: tj, u: pick.u, v: pick.v }]).slice(-2);
            const under = (kept.get(kj) || []).filter((b) => Math.hypot(b.u - pick.u, b.v - pick.v) < Math.max(4, b.d)).sort((a, b) => Math.hypot(a.u - pick.u, a.v - pick.v) - Math.hypot(b.u - pick.u, b.v - pick.v))[0];
            if (under) across = under.d;
            row.ball = [pick.u, pick.v, pick.c];
          }
          inbox.push({ at: k + 2, row });
        }
      }
      const due = inbox.filter((m) => m.at <= k);
      inbox = inbox.filter((m) => m.at > k);
      if (due.length) ump.netSaid(due.map((m) => m.row));
      const ev = ump.frame(t, cands.map(({ u, v, d }) => ({ u, v, d })));
      if (ev) events.push(ev);
      if (net) {
        for (const path of ump.netAsks()) {
          if (!answers) continue;
          for (const [tt, u, v, d] of path) {
            const kk = Math.round(tt * fps);
            if (kk % spacing !== 0 || Math.abs(kk / fps - tt) > 0.5 / fps || kk < k - 6 * spacing || kk > k - spacing) continue;
            const { row } = judge(kk, [square(u, v, d)], true);
            inbox.push({ at: Math.max(k, kk + spacing) + 3, row });
          }
        }
      }
    }
    t0 = pt.end + (cfg.rest == null ? 2.4 : cfg.rest);
  }
  return { events, calls: events.filter((e) => e.type === 'call'), letGo: ump.letGo, ump, bounces, hits, looks };
}

/* The calls scored against where each ball landed: each call matched to the bounce it was about (within 0.06 s), the
   bounces in the picture found (called), how many of those called right where the ball missed or caught the line by
   more than the doubt, "Out" (or "Fault") said of a good ball, and calls on no bounce at all (at a racket hit, or on
   something that wasn't the ball). half: 'near', 'far' or neither. */
export function score(r, cam, { half } = {}) {
  const said = (c) => c.out && -c.margin > c.doubt;
  const inHalf = (y) => !half || (half === 'far' ? y > 0 : y < 0);
  const shots = r.bounces.filter((b) => b.kind === 'shot' && inHalf(b.y) && (!cam || SIM.inFrame(cam, SIM.project(cam, [b.x, b.y, SIM.BALL_R]), 0)));
  const used = new Set();
  const matched = [];
  const stray = [];
  for (const c of r.calls) {
    let bi = -1;
    let bd = 0.06;
    r.bounces.forEach((b, i) => { const d = Math.abs(b.t - c.tb); if (d < bd && !used.has(i)) { bd = d; bi = i; } });
    if (bi < 0) { stray.push(c); continue; }
    used.add(bi);
    matched.push({ c, b: r.bounces[bi] });
  }
  const rally = matched.filter(({ c, b }) => !c.serve && b.kind === 'shot' && inHalf(b.y));
  const clear = rally.filter(({ b }) => Math.abs(b.margin) > 0.1);
  const nearHit = (c) => r.hits.some((h) => Math.abs(h.t - c.tb) < 0.08);
  return {
    bounces: shots.length,
    found: rally.length,
    right: clear.filter(({ c, b }) => said(c) === b.out).length,
    clear: clear.length,
    goodCalledOut: rally.filter(({ c, b }) => !b.out && said(c)).length,
    stray: stray.filter((c) => inHalf(c.y)).length,
    strayOut: stray.filter((c) => inHalf(c.y) && said(c)).length,
    atHits: stray.filter((c) => inHalf(c.y) && nearHit(c)).length,
    err: (() => { const e = rally.map(({ c, b }) => Math.hypot(c.x - b.x, c.y - b.y) * 100).sort((a, b) => a - b); return e.length ? e[e.length >> 1] : null; })(),
  };
}

export { SIM };
