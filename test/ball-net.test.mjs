/* The ball network as the umpire's second opinion (src/core/umpire.js, opts.ballNet; docs/ball-net.md), and how it
   is wired to the camera. No network runs here: simulated play goes through the real umpire, and made-up answers
   stand in for the network's, judged as the phone judges them (one frame in 4 at 120 a second, each arriving a few
   frames after it, and the frames the umpire asks about around each bounce it holds). With the switch off the umpire
   is exactly as it was; with it on, a call goes out only when the network saw the ball either side of the bounce,
   while the network is working: until it is ready, once it has failed and while it has stopped answering, the
   standard finder calls on its own, and no call is held back. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { intrinsics, calibrateFromCorners, predictKeypoints, refineCalibration } from '../src/core/geometry.js';
import { BALL_NET_DEFAULTS, LiveUmpire } from '../src/core/umpire.js';
import { BALL_NET, ballNetFor } from '../src/tuning.js';
import { markCorners } from './helpers/live.mjs';
import * as NP from './helpers/net-play.mjs';

const root = resolve(new URL('..', import.meta.url).pathname);
const read = (p) => readFileSync(join(root, p), 'utf8');
const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');
const FRONT = { height: 2.5, back: 5.5, lens: 'front', res: '1080', fps: 120, closeProb: 0.3, lines: 'singles' };

function courtFor(cfg, rand) {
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

/* Simulated points through the umpire, with made-up answers from the network. `net`: the umpire's ballNet option
   (none: switched off); `sees(t, { p, bounces, asked })`: what the network says of the frame at time t, given where
   the ball really was, the bounces so far and whether the umpire asked about it: 'ball' (a spot on it), 'nothing' (it
   looked there and saw none), 'elsewhere' (a spot 30 pixels away) or 'none' (no answer for that frame);
   `answerAsks`: whether the frames the umpire asks about are judged (those still kept: 6 kept frames back, as the
   phone keeps 8); `ready`: whether the camera says the network is ready as the umpire is made (Calling's netReady;
   left out, as the umpire takes it: ready); `each(t, ump)`: called before each frame, to change that as play goes.
   The random draws of play are the same whatever the network does, so runs compare call by call. */
function play(cfg, nPoints, seed, { net, sees = () => 'ball', answerAsks = true, ready, each } = {}) {
  const rand = SIM.makeRand(seed);
  const noise = SIM.makeRand(seed + 1000);
  const { cam, cal } = courtFor(cfg, rand);
  const ump = new LiveUmpire(cal, cfg.fps, { lines: cfg.lines, ...(net !== undefined ? { ballNet: net } : null), ...(ready !== undefined ? { netReady: ready } : null) });
  const match = new SIM.Match(seed + 7, { closeProb: cfg.closeProb, lines: cfg.lines });
  const spacing = Math.round(cfg.fps / 30);
  const events = [];
  const asks = [];
  let inbox = []; // answers on their way: { at: frame they arrive with, row }
  let t0 = 1;
  let pt = null;
  const bounces = [];
  // the network's answer for frame k, looking at a square of 128 around (cu, cv)
  const answer = (k, cu, cv, asked) => {
    const t = k / cfg.fps;
    const pos = SIM.ballAt(pt, t);
    const p = pos ? SIM.project(cam, pos) : null;
    const said = sees(t, { p, bounces, asked });
    if (said === 'none') return null;
    const row = { t, looked: [[cu - 64, cv - 64, 128]], spots: [] };
    if (p && said === 'ball') row.spots.push([p.u + noise.gauss() * 0.8, p.v + noise.gauss() * 0.8, 0.9]);
    if (p && said === 'elsewhere') row.spots.push([p.u + 30, p.v, 0.9]);
    if (asked) row.asked = true;
    return row;
  };
  for (let i = 0; i < nPoints; i++) {
    pt = match.next(t0);
    for (const b of pt.bounces) bounces.push(b);
    const f0 = Math.ceil(pt.t0 * cfg.fps);
    const f1 = Math.floor((pt.end + 0.1) * cfg.fps);
    for (let k = f0; k <= f1; k++) {
      const t = k / cfg.fps;
      if (each) each(t, ump);
      const pos = SIM.ballAt(pt, t);
      const prev = SIM.ballAt(pt, t - 1 / cfg.fps);
      const cands = SIM.detectFrame(cam, pos, prev, rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D * (1 + 0.15 * rand.gauss()) }));
      // the frame judged `spacing` frames ago, at the ball (as the finder's spot, or the follower, would put it)
      const kj = k - spacing;
      if (net && kj % spacing === 0) {
        const pj = SIM.ballAt(pt, kj / cfg.fps);
        const q = pj ? SIM.project(cam, pj) : null;
        if (q) { const row = answer(kj, q.u, q.v, false); if (row) inbox.push({ at: k + 2, row }); }
      }
      const due = inbox.filter((m) => m.at <= k);
      inbox = inbox.filter((m) => m.at > k);
      if (due.length) ump.netSaid(due.map((m) => m.row));
      const ev = ump.frame(t, cands);
      if (ev) events.push(ev);
      if (net) {
        for (const path of ump.netAsks()) {
          asks.push(path);
          if (!answerAsks) continue;
          // each kept frame among them (one in `spacing`) judged where the umpire asked, arriving a few frames on
          for (const [tt, u, v] of path) {
            const kk = Math.round(tt * cfg.fps);
            if (kk % spacing !== 0 || Math.abs(kk / cfg.fps - tt) > 0.5 / cfg.fps || kk < k - 6 * spacing) continue;
            const row = answer(kk, u, v, true);
            if (row) inbox.push({ at: Math.max(k, kk + spacing) + 3, row });
          }
        }
      }
    }
    t0 = pt.end + 2.4;
  }
  return { events, calls: events.filter((e) => e.type === 'call'), letGo: ump.letGo, asks, ump };
}

const key = (e) => Math.round(e.tb * 1000);
// the network only confirming the standard finder's bounces (ballNet.finds false), as it did until 1 December 2026: the
// calls are then exactly the standard finder's, those it confirms. The network finding the ball too (the default) is
// played with a camera-like network further down (test/helpers/net-play.mjs)
const CONFIRMS = { finds: false };
const NET_WHY = /^the ball network /;

test('switched off, the umpire is exactly as it was', () => {
  const before = play(FRONT, 25, 31);
  assert.ok(before.calls.length >= 20, `${before.calls.length} calls`);
  for (const off of [null, false, { on: false }]) {
    const r = play(FRONT, 25, 31, { net: off });
    assert.deepEqual(r.events, before.events);
    assert.deepEqual(r.letGo, before.letGo);
    assert.equal(r.ump.bnet, null);
    assert.equal(r.asks.length, 0);
  }
  // and it is off until Neural Ball Finder is switched on, on a build that has the network (src/tuning.js)
  for (const settings of [undefined, null, {}, { camera: 'front', lines: 'singles', voice: true, clipSeconds: 30 }, { ballNet: false }, { ballNet: 'on' }]) {
    assert.equal(ballNetFor(settings, true), null);
  }
  assert.equal(ballNetFor({ ballNet: true }, false), null);
  assert.equal(ballNetFor({ ballNet: true }, true), BALL_NET);
});

test('confirming only: when the network sees the ball, the calls are the ones made without it, a moment later', () => {
  const without = play(FRONT, 25, 31);
  const r = play(FRONT, 25, 31, { net: CONFIRMS });
  const got = new Map(r.calls.map((c) => [key(c), c]));
  const kept = without.calls.filter((c) => got.has(key(c)));
  assert.ok(kept.length >= 0.95 * without.calls.length, `${kept.length} of ${without.calls.length} confirmed`);
  for (const c of kept) {
    const n = got.get(key(c));
    assert.equal(n.out, c.out);
    assert.equal(n.margin, c.margin);
    assert.equal(n.line, c.line);
    assert.deepEqual([n.net.before, n.net.after], ['seen', 'seen']);
    // out no later than the hold allows
    assert.ok(n.net.at - c.t <= BALL_NET_DEFAULTS.hold + 1e-9, `held ${n.net.at - c.t} s`);
  }
  // nothing called that wasn't called before
  assert.equal(r.calls.length, kept.length);
  // the bounces that weren't calls (serves, second bounces) go out as before
  assert.deepEqual(r.events.filter((e) => e.type !== 'call'), without.events.filter((e) => e.type !== 'call'));
  // what the umpire asked about: each camera frame around the bounce, [t, u, v, across], every number a number
  assert.ok(r.asks.length >= without.calls.length);
  for (const path of r.asks) {
    assert.ok(path.length >= 8);
    for (const p of path) assert.ok(p.length === 4 && p.every(Number.isFinite));
  }
});

test('confirming only, at 240 frames a second on the back camera too (the network shown every 8th frame)', () => {
  const BACK = { ...FRONT, lens: '1', fps: 240 };
  const without = play(BACK, 20, 12);
  assert.ok(without.calls.length >= 15, `${without.calls.length} calls`);
  const r = play(BACK, 20, 12, { net: CONFIRMS });
  const got = new Set(r.calls.map(key));
  const kept = without.calls.filter((c) => got.has(key(c)));
  assert.ok(kept.length >= 0.95 * without.calls.length, `${kept.length} of ${without.calls.length} confirmed`);
  assert.equal(r.calls.length, kept.length);
  // far and near alike
  assert.ok(kept.some((c) => c.half === 'far') && kept.some((c) => c.half === 'near'));
});

test('confirming only: a bounce the network did not see is not called, and is kept with why', () => {
  const without = play(FRONT, 25, 31);
  const r = play(FRONT, 25, 31, { net: CONFIRMS, sees: () => 'nothing' });
  assert.equal(r.calls.length, 0);
  const held = r.letGo.filter((l) => NET_WHY.test(l.why));
  assert.equal(held.length, without.calls.length);
  for (const l of held) {
    assert.equal(l.why, 'the ball network did not see the ball either side of the bounce');
    assert.deepEqual([l.before, l.after], ['not seen', 'not seen']);
    assert.ok(['out', 'in'].includes(l.call) && Number.isFinite(l.margin) && Number.isFinite(l.x) && Number.isFinite(l.y));
  }
  // what would have been called is what is kept
  assert.deepEqual(held.map((l) => l.bounce), without.calls.map((c) => Math.round(c.tb * 1000) / 1000));
  assert.deepEqual(held.map((l) => l.call), without.calls.map((c) => (c.out ? 'out' : 'in')));
});

test('confirming only: a spot away from where the umpire put the ball is not the ball', () => {
  const r = play(FRONT, 15, 31, { net: CONFIRMS, sees: () => 'elsewhere' });
  assert.equal(r.calls.length, 0);
  assert.ok(r.letGo.some((l) => l.why === 'the ball network did not see the ball either side of the bounce'));
});

test('no answers from the network at all: it has stopped answering, and the standard finder calls on its own', () => {
  const without = play(FRONT, 15, 31);
  const r = play(FRONT, 15, 31, { net: {}, sees: () => 'none' });
  // every call is made, as without the network: none is held back, none let go for want of an answer
  assert.deepEqual(r.calls.map(key), without.calls.map(key));
  for (const c of r.calls) assert.equal(c.net, undefined);
  assert.equal(r.letGo.filter((l) => NET_WHY.test(l.why)).length, 0);
  assert.deepEqual(r.letGo, without.letGo);
  // the first waited for it, the hold at most; from then on, none waits
  assert.equal(r.ump.netQuiet, true);
  assert.equal(r.ump.netCalling(), false);
  assert.deepEqual(r.ump.netChanges.map((c) => [c.to, c.why]), [['standard', 'the ball network stopped answering']]);
  assert.ok(r.ump.netChanges[0].t - without.calls[0].t <= BALL_NET_DEFAULTS.hold + 0.01);
});

test('confirming only: answers missing for a moment around a bounce: that call is let go (the network is still there)', () => {
  // the network answers all along, but says nothing of the frames around the latest bounce, and isn't asked about them
  const r = play(FRONT, 15, 31, {
    net: CONFIRMS,
    answerAsks: false,
    sees: (t, { bounces }) => (bounces.some((b) => Math.abs(t - b.t) < 0.2) ? 'none' : 'nothing'),
  });
  assert.equal(r.calls.length, 0);
  assert.equal(r.ump.netQuiet, false);
  assert.ok(r.letGo.some((l) => l.why === 'the ball network did not look at the ball either side of the bounce'));
});

test('quiet, then answering again: calls go out without it meanwhile, and wait for it once more after', () => {
  const without = play(FRONT, 25, 31);
  const half = without.calls[Math.floor(without.calls.length / 2)].t;
  const r = play(FRONT, 25, 31, { net: {}, sees: (t) => (t < half ? 'none' : 'ball') });
  assert.deepEqual(r.ump.netChanges.map((c) => c.to), ['standard', 'neural']);
  assert.equal(r.ump.netChanges[1].why, 'the ball network is answering again');
  const got = new Set(r.calls.map(key));
  // before: every call, by the standard finder; after: confirmed by the network
  const before = without.calls.filter((c) => c.t < half - 0.5);
  assert.ok(before.length >= 5);
  for (const c of before) assert.ok(got.has(key(c)));
  const after = r.calls.filter((c) => c.t > half + 1);
  assert.ok(after.length >= 5);
  for (const c of after) assert.deepEqual([c.net.before, c.net.after], ['seen', 'seen']);
});

test('until the camera says the network is ready, and once it has failed, the standard finder calls at once', () => {
  const without = play(FRONT, 25, 31);
  // never ready (still loading, or failed to start): exactly as without it, nothing held and nothing asked
  const loading = play(FRONT, 25, 31, { net: {}, ready: false, sees: () => 'none' });
  assert.deepEqual(loading.events, without.events);
  assert.deepEqual(loading.letGo, without.letGo);
  assert.equal(loading.asks.length, 0);
  assert.deepEqual(loading.ump.netChanges, []);
  // ready a third of the way in (it had been loading): from then on the calls wait for it, and are confirmed
  const from = without.calls[Math.floor(without.calls.length / 3)].t;
  const later = play(FRONT, 25, 31, { net: CONFIRMS, ready: false, each: (t, ump) => { if (t >= from && !ump.netIsReady) ump.netReady(true, 'the ball network is ready'); } });
  assert.deepEqual(later.calls.map(key), without.calls.map(key));
  assert.ok(later.calls.filter((c) => c.t < from - 0.3).every((c) => c.net === undefined));
  assert.ok(later.calls.filter((c) => c.t > from + 0.3).every((c) => c.net && c.net.before === 'seen'));
  assert.deepEqual(later.ump.netChanges.map((c) => [c.to, c.why]), [['neural', 'the ball network is ready']]);
  // failed two thirds of the way in: the calls held then are made, not lost, and the rest go out at once
  const fails = without.calls[Math.floor((2 * without.calls.length) / 3)].t;
  const failed = play(FRONT, 25, 31, {
    net: CONFIRMS,
    // nothing confirmed, so every call is held until it fails
    sees: () => 'nothing',
    each: (t, ump) => { if (t >= fails && ump.netIsReady) ump.netReady(false, 'the ball network is failed: Core ML refused'); },
  });
  assert.deepEqual(failed.calls.map(key), without.calls.filter((c) => c.t >= fails - BALL_NET_DEFAULTS.hold).map(key));
  assert.deepEqual(failed.ump.netChanges.map((c) => [c.to, c.why]), [['standard', 'the ball network is failed: Core ML refused']]);
});

test('calls held when the network stops being ready are made then, in order, not lost', () => {
  const cal = courtFor(FRONT, SIM.makeRand(5)).cal;
  const ump = new LiveUmpire(cal, 120, { ballNet: { ask: false } });
  const held = (t, tb, y) => ({ ev: { type: 'call', t, tb, x: 1, y, out: true, margin: -0.02, line: 'baseline' }, t, tb, cu: [0, 0, 0, 0, 0], cv: [0, 0, 0, 0, 0], d: 4, pre: 0.05, post: 0.04 });
  ump.held.push(held(1, 0.95, 11.9), held(1.1, 1.05, -11.9));
  ump.frame(1.12, []);
  ump.netReady(false, 'the ball network is failed: no model');
  assert.equal(ump.held.length, 0);
  const out = [ump.frame(1.13, []), ump.frame(1.14, []), ump.frame(1.15, [])];
  assert.deepEqual(out.map((e) => e && e.tb), [0.95, 1.05, null]);
  assert.equal(out[0].net, undefined);
  assert.deepEqual(ump.netChanges, [{ t: 1.12, to: 'standard', why: 'the ball network is failed: no model' }]);
  // ready again: calls wait for it once more; told the same twice, nothing new is noted
  ump.netReady(true, 'the ball network is ready');
  ump.netReady(true, 'the ball network is ready');
  assert.equal(ump.netCalling(), true);
  assert.equal(ump.netChanges.length, 2);
  // and switched off, none of it is there to change
  const off = new LiveUmpire(cal, 120, {});
  off.netReady(false, 'x');
  off.netReady(true, 'y');
  assert.deepEqual(off.netChanges, []);
  assert.equal(off.netCalling(), false);
});

test('confirming only: seen before the bounce only, held back, saying which side', () => {
  const r = play(FRONT, 15, 31, {
    net: CONFIRMS,
    // nothing in the frames after the latest bounce, until the next one
    sees: (t, { bounces }) => {
      const last = bounces.filter((b) => b.t <= t).pop();
      return last && t - last.t < 0.2 ? 'nothing' : 'ball';
    },
  });
  assert.equal(r.calls.length, 0);
  const held = r.letGo.filter((l) => NET_WHY.test(l.why));
  assert.ok(held.length > 5);
  for (const l of held) {
    assert.equal(l.why, 'the ball network did not see the ball after the bounce');
    assert.deepEqual([l.before, l.after], ['seen', 'not seen']);
  }
});

test('confirming only: the frames asked about around a bounce are enough on their own, and so are the frames judged anyway', () => {
  const without = play(FRONT, 15, 31);
  // every 4th frame unanswered: only the frames the umpire asks about are judged
  const asksOnly = play(FRONT, 15, 31, { net: CONFIRMS, sees: (t, { asked }) => (asked ? 'ball' : 'none') });
  assert.ok(asksOnly.calls.length >= 0.95 * without.calls.length, `${asksOnly.calls.length} of ${without.calls.length}`);
  // nothing asked (ask: false): the frames judged every 4th are enough
  const noAsks = play(FRONT, 15, 31, { net: { ...CONFIRMS, ask: false } });
  assert.equal(noAsks.asks.length, 0);
  assert.ok(noAsks.calls.length >= 0.95 * without.calls.length, `${noAsks.calls.length} of ${without.calls.length}`);
  // asks left unanswered, the rest seeing nothing: nothing confirmed
  const neither = play(FRONT, 15, 31, { net: CONFIRMS, sees: (t, { asked }) => (asked ? 'ball' : 'nothing'), answerAsks: false });
  assert.equal(neither.calls.length, 0);
});

test('a call held when the track starts again is let go, not called late', () => {
  const cal = courtFor(FRONT, SIM.makeRand(5)).cal;
  const ump = new LiveUmpire(cal, 120, { ballNet: { ask: false } });
  ump.held.push({ ev: { type: 'call', t: 1, tb: 0.95, x: 1, y: 11.9, out: true, margin: -0.02, line: 'baseline' }, t: 1, tb: 0.95, cu: [0, 0, 0, 0, 0], cv: [0, 0, 0, 0, 0], d: 4, pre: 0.05, post: 0.04 });
  ump.ready.push({ type: 'call', t: 1.2, tb: 1.15, x: -1, y: -11.9, out: false, margin: 0.1, line: 'baseline', net: { before: 'seen', after: 'seen', at: 1.21 } });
  ump.reset();
  assert.equal(ump.held.length + ump.ready.length, 0);
  const [a, b] = ump.letGo.slice(-2);
  assert.deepEqual([a.why, a.bounce, a.call], ['the track started again before the ball network answered', 0.95, 'out']);
  assert.deepEqual([b.why, b.bounce, b.call], ['the track started again before the call went out', 1.15, 'in']);
  assert.equal(ump.frame(1.3, []), null);
});

// ---------- the wiring, read (none of it can run here) ----------

const VIEW = read('modules/line-umpire-camera/ios/LineUmpireCameraView.swift');
const MODULE = read('modules/line-umpire-camera/ios/LineUmpireCameraModule.swift');
const NET = read('modules/line-umpire-camera/ios/BallNet.swift');

test('the switch reaches the camera only where the build says it has the network', () => {
  // the build says so
  assert.match(MODULE, /Constant\("features"\)[\s\S]*?"ballNet"/);
  assert.match(MODULE, /Prop\("ballNet"\) \{ \(view: LineUmpireCameraView, value: \[String: Any\]\) in\s*view\.setBallNet\(value\)/);
  assert.match(MODULE, /AsyncFunction\("ballNetLook"\) \{ \(view: LineUmpireCameraView, path: \[\[Double\]\]\) in\s*view\.ballNetLook\(path\)/);
  // App.js sends it only while Neural Ball Finder is on and the build can take it, made again only when that changes
  const app = read('src/App.js');
  assert.match(app, /const ballNet = ballNetFor\(settings, can\('ballNet'\)\);/);
  assert.match(app, /const ballNetProp = useMemo\(\(\) => \(ballNet \? \{ \.\.\.ballNet, on: true \} : null\), \[ballNet\]\);/);
  assert.match(app, /\.\.\.\(ballNetProp \? \{ ballNet: ballNetProp \} : null\)/);
  assert.doesNotMatch(app, /\bBALL_NET\b/);
  // Calling asks the umpire for it the same way, never for the made-up rally, and the camera only where it has it
  const calling = read('src/screens/Calling.js');
  assert.match(calling, /const ballNet = demo \? null : ballNetFor\(settings, can\('ballNet'\)\);/);
  assert.match(calling, /new LiveUmpire\(cal, status\.fps \|\| 120, \{ lines: settings\.lines, \.\.\.\(ballNet \? \{ ballNet, netReady \} : null\) \}\)/);
  assert.match(calling, /cam\.current\.ballNetLook\) cam\.current\.ballNetLook\(path\)/);
  assert.doesNotMatch(calling, /\bBALL_NET\b/);
  // the browser preview's stand-in has nothing (as 0.2.0) unless its address asks for the network
  const web = read('modules/line-umpire-camera/index.web.js');
  assert.match(web, /features: \[\],/);
  assert.match(web, /export const can = \(feature\) => sim\.features\.includes\(feature\);/);
  assert.match(read('src/preview.web.js'), /if \(net && !sim\.features\.includes\('ballNet'\)\) sim\.features\.push\('ballNet'\);/);
  // the Swift turns it on only for on: true
  assert.match(VIEW, /let on = \(value\["on"\] as\? Bool\) == true/);
});

test('the settings the tuning names are the ones the Swift and the umpire read', () => {
  const tuning = read('src/tuning.js');
  const swiftKeys = new Set([...VIEW.slice(VIEW.indexOf('func setBallNet'), VIEW.indexOf('func ballNetLook')).matchAll(/"(\w+)"/g)].map((m) => m[1]));
  for (const k of ['on', 'spacing', 'every', 'perFrame', 'history', 'crop', 'ballPixels', 'threshold', 'units', 'follow']) {
    assert.ok(swiftKeys.has(k), `the Swift reads ${k}`);
    if (k !== 'on') assert.match(tuning, new RegExp(`\\b${k} `), `src/tuning.js names ${k}`);
  }
  for (const k of Object.keys(BALL_NET_DEFAULTS)) assert.match(tuning, new RegExp(`\\b${k}\\b`), `src/tuning.js names ${k}`);
  // BallNet itself takes what the view passes it
  for (const k of ['spacing', 'history', 'crop', 'ballPixels', 'threshold', 'units']) assert.match(NET, new RegExp(`s\\["${k}"\\]`), k);
});

test('what the camera sends of the network is what the umpire and the clip notes read', () => {
  // each row: t, looked, spots, and ball or asked
  const took = VIEW.slice(VIEW.indexOf('private func netTook'), VIEW.indexOf('private func netFollowOn'));
  const sent = new Set([...took.matchAll(/"(\w+)": |row\["(\w+)"\] = /g)].map((m) => m[1] || m[2]));
  assert.deepEqual([...sent].sort(), ['asked', 'ball', 'looked', 'spots', 't']);
  const umpire = read('src/core/umpire.js');
  for (const k of ['t', 'looked', 'spots']) assert.match(umpire.slice(umpire.indexOf('netSaid(rows)')), new RegExp(`r\\.${k}\\b`));
  const app = read('src/App.js');
  for (const k of ['t', 'looked', 'spots', 'ball', 'asked']) assert.match(app.slice(app.indexOf('function netForNote')), new RegExp(`r\\.${k}\\b`));
  // they go with the frames, under `net`, only when there are some; and the status says what they cost
  assert.match(VIEW, /if !netOut\.isEmpty \{\s*payload\["net"\] = netOut/);
  for (const k of ['netState', 'netMs', 'netCoreMs', 'netChecks', 'netSkipped']) assert.match(VIEW, new RegExp(`info\\["${k}"\\]`));
  assert.match(read('src/screens/Calling.js'), /status\.netMs/);
  // the umpire's asks: [t, u, v, across], read by the Swift as four numbers each
  assert.match(VIEW, /\$0\.count >= 4 && \$0\.allSatisfy \{ \$0\.isFinite \}/);
});

test("the model ships in a bundle of the camera's pod, where BallNet.swift looks for it", () => {
  const podspec = read('modules/line-umpire-camera/ios/LineUmpireCamera.podspec');
  const frameworks = /s\.frameworks\s*=\s*(.*)/.exec(podspec)[1];
  assert.match(frameworks, /'CoreML'/);
  const bundles = /s\.resource_bundles\s*=\s*\{\s*'(\w+)'\s*=>\s*\[([^\]]*)\]\s*\}/.exec(podspec);
  assert.ok(bundles, 'resource_bundles');
  const [, name, list] = bundles;
  // the name BallNet.swift looks for
  assert.match(NET, new RegExp(`forResource: "${name}", withExtension: "bundle"`));
  const files = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(files, ['BallNet/*.mlpackage', 'BallNet/LICENSE-WASB.txt']);
  // relative to the podspec's own folder, as CocoaPods reads them: the packages there are the models BallNet.swift
  // loads (one a size), each whole
  const dir = join(root, 'modules/line-umpire-camera/ios');
  assert.ok(existsSync(join(dir, 'BallNet/LICENSE-WASB.txt')));
  const models = [...NET.slice(NET.indexOf('static let models'), NET.indexOf('static let modelVersion')).matchAll(/\("(\w+)", \d+, \d+\)/g)].map((m) => m[1]);
  assert.deepEqual(models.sort(), ['BallNet128', 'BallNet288x512', 'BallNet96']);
  const packages = readdirSync(join(dir, 'BallNet')).filter((f) => f.endsWith('.mlpackage')).map((f) => f.replace(/\.mlpackage$/, ''));
  assert.deepEqual(packages.sort(), models.sort());
  for (const m of models) {
    for (const f of ['Manifest.json', 'Data/com.apple.CoreML/model.mlmodel', 'Data/com.apple.CoreML/weights/weight.bin']) {
      assert.ok(existsSync(join(dir, 'BallNet', `${m}.mlpackage`, f)), `${m}: ${f}`);
    }
  }
  // nothing in the bundle's folder is taken for source by the pod
  assert.match(podspec, /s\.source_files = "\*\*\/\*\.\{h,m,mm,swift\}"/);
  // and BallNet.swift is the pod's: in its folder, compiled with it
  assert.ok(existsSync(join(dir, 'BallNet.swift')));
});

// ---------- the network finding the ball too (the default: ballNet.finds) ----------

/* A camera-like network (test/helpers/net-play.mjs): it looks where the standard finder's spots are and where it
   followed the ball to, one frame in 1/30 of a second, sees the ball in 85% of the squares it is in, and now and then
   puts a spot of low confidence where there is none. */
const NET_FRONT = { ...FRONT, match: true };
const halves = (r, cfg) => {
  const cam = NP.SIM.makeCamera(cfg);
  return { near: NP.score(r, cam, { half: 'near' }), far: NP.score(r, cam, { half: 'far' }), all: NP.score(r, cam) };
};

test('finding: a far half the standard finder hardly sees is followed by the network, and called', () => {
  // the finder sees the ball over the far half in one frame in five (on a real clip, about one in four)
  const off = halves(NP.playNet(NET_FRONT, 80, 31, { finder: { far: 0.2 } }), NET_FRONT);
  const confirms = halves(NP.playNet(NET_FRONT, 80, 31, { net: CONFIRMS, finder: { far: 0.2 } }), NET_FRONT);
  const r = NP.playNet(NET_FRONT, 80, 31, { net: {}, finder: { far: 0.2 } });
  const on = halves(r, NET_FRONT);
  // without the network the far half's bounces go almost all uncalled, and those after them too (no net crossing seen)
  assert.ok(off.far.found <= 0.1 * off.far.bounces, `off: ${off.far.found} of ${off.far.bounces}`);
  assert.ok(confirms.far.found <= off.far.found);
  // with it, most are found, and called right
  assert.ok(on.far.found >= 0.8 * on.far.bounces, `far: ${on.far.found} of ${on.far.bounces}`);
  assert.ok(on.near.found >= 0.8 * on.near.bounces, `near: ${on.near.found} of ${on.near.bounces}`);
  for (const h of [on.near, on.far]) {
    assert.ok(h.right >= h.clear - 1, `${h.right} of ${h.clear} clear calls right`);
    assert.ok(h.goodCalledOut <= 0.02 * h.found, `${h.goodCalledOut} good balls called out`);
  }
  assert.equal(on.all.stray, 0);
  // and every call was seen by the network either side of its bounce
  assert.ok(r.calls.length > 150);
  for (const c of r.calls) assert.deepEqual([c.net && c.net.before, c.net && c.net.after], ['seen', 'seen']);
});

test("finding: a yellow top's spots are dropped where the network looked and saw no ball", () => {
  // the player at the phone's end in a yellow top: two big spots a frame that the finder takes for balls
  const off = halves(NP.playNet(NET_FRONT, 60, 32, { finder: { shirt: true } }), NET_FRONT);
  const plain = halves(NP.playNet(NET_FRONT, 60, 32, { net: {} }), NET_FRONT);
  const on = halves(NP.playNet(NET_FRONT, 60, 32, { net: {}, finder: { shirt: true } }), NET_FRONT);
  // the standard finder follows the top and loses most of the ball
  assert.ok(off.near.found <= 0.4 * off.near.bounces, `off: ${off.near.found} of ${off.near.bounces}`);
  // with the network, as many found as without the top, and nothing called that wasn't a bounce
  for (const h of ['near', 'far']) assert.ok(on[h].found >= plain[h].found - 3, `${h}: ${on[h].found}, without the top ${plain[h].found}`);
  assert.ok(on.near.found >= 0.9 * on.near.bounces);
  assert.equal(on.all.stray, 0);
  assert.equal(on.near.goodCalledOut + on.far.goodCalledOut, 0);
});

test("finding: in a frame it judged, the network's spots are the ball, and the finder's where it saw none are dropped", () => {
  const cal = NP.courtFor(FRONT, SIM.makeRand(5)).cal;
  const ump = new LiveUmpire(cal, 120, { ballNet: {} });
  ump.lastT = 1;
  ump.netSaid([{ t: 1, looked: [[100, 100, 128]], spots: [[150, 150, 0.9], [300, 300, 0.4]] }]);
  const cands = [
    { u: 151, v: 150.5, d: 6 }, // the network's ball: its place, this spot's size
    { u: 120, v: 210, d: 12 }, // where it looked and saw nothing: dropped
    { u: 400, v: 400, d: 4 }, // where it didn't look: kept
    { u: 105, v: 105, d: 4 }, // at the very edge of what it looked at (a tenth in): kept
  ];
  assert.deepEqual(ump.merged(1, cands), [{ u: 150, v: 150, d: 6, net: 0.9 }, { u: 400, v: 400, d: 4 }, { u: 105, v: 105, d: 4 }]);
  // a frame it didn't judge: the finder's spots as they were (the ball may have moved into the square since)
  assert.deepEqual(ump.merged(1 + 2 / 120, cands), cands);
  // unless asked to drop them a few frames either side (ballNet.drop), and the square had no ball in it at all
  const wide = new LiveUmpire(cal, 120, { ballNet: { drop: 0.04 } });
  wide.lastT = 1;
  wide.netSaid([{ t: 1, looked: [[100, 100, 128]], spots: [] }]);
  assert.deepEqual(wide.merged(1 + 2 / 120, cands), [{ u: 400, v: 400, d: 4 }, { u: 105, v: 105, d: 4 }]);
});

test('finding: the track is timed observations, the network alone carrying it at 30 a second, a few frames behind', () => {
  const cal = NP.courtFor(FRONT, SIM.makeRand(5)).cal;
  const ump = new LiveUmpire(cal, 120, { ballNet: {} });
  let inbox = [];
  const at = (k) => ({ u: 900 + 3 * k, v: 300 + 0.5 * k });
  for (let k = 0; k < 120; k++) {
    // the network's answer about every 4th frame arrives 6 frames later; the finder sees nothing
    if (k % 4 === 0) inbox.push({ due: k + 6, row: { t: k / 120, looked: [[at(k).u - 64, at(k).v - 64, 128]], spots: [[at(k).u, at(k).v, 0.8]] } });
    ump.netSaid(inbox.filter((m) => m.due === k).map((m) => m.row));
    inbox = inbox.filter((m) => m.due !== k);
    ump.frame(k / 120, []);
  }
  const P = ump.pts;
  assert.ok(P.length >= 20, `${P.length} frames in the track`);
  for (let i = 1; i < P.length; i++) {
    assert.ok(Math.abs(P[i].t - P[i - 1].t - 4 / 120) < 1e-9, 'one every 1/30 of a second, in order');
    assert.ok(P[i].net === 0.8);
  }
  // followed as far as the answers that have arrived allow: the most an answer took (6 frames), plus one
  assert.ok(ump.lag() <= 7 / 120 + 1e-9 && ump.lag() >= 6 / 120 - 1e-9, `lag ${ump.lag()}`);
  assert.ok(119 / 120 - P[P.length - 1].t <= ump.lag() + 4 / 120);
});

test('a racket hit is never a bounce: near the phone and far from it, with the network or without', () => {
  /* A phone low and far back with a wide lens (as on a real clip: the 0.5× lens, 1.8 m up, 6.2 m behind the
     baseline), where a ball on the ground near the phone is only 3 or 4 pixels across. A hit there, a metre up, comes
     towards the phone, turns and goes up and away as a bounce does; its picture lands well into the court. Before 1
     December 2026 the umpire called about one hit in 15 at 60 frames a second (one in 36 at 120), half of them "Out":
     the size check ran only where a ground ball would be 5 pixels or more, and a crossing of the net's top after the
     hit counted for it. */
  const LOW = { ...NET_FRONT, lens: '0.5', height: 1.8, back: 6.2, offsetX: -0.4 };
  for (const fps of [120, 60]) {
    const cfg = { ...LOW, fps };
    for (const net of [undefined, {}]) {
      const r = NP.playNet(cfg, 150, 35, { net });
      const near = (list, t, w) => list.some((b) => Math.abs(b.t - t) < w);
      const atHit = (side) => r.calls.filter((c) => !near(r.bounces, c.tb, 0.06) && r.hits.some((h) => Math.abs(h.t - c.tb) < 0.08 && (side === 'near' ? h.p[1] < 0 : h.p[1] > 0)));
      const hits = (side) => r.hits.filter((h) => (side === 'near' ? h.p[1] < 0 : h.p[1] > 0)).length;
      const said = (c) => c.out && -c.margin > c.doubt;
      const what = `${fps} a second, ${net ? 'with' : 'without'} the network`;
      assert.ok(hits('near') > 250 && hits('far') > 250, what);
      // near the phone: at most one hit in 200 taken for a bounce, and never more than one "Out"
      assert.ok(atHit('near').length <= hits('near') / 200, `${what}: ${atHit('near').length} of ${hits('near')} hits near the phone called`);
      assert.ok(atHit('near').filter(said).length <= 1, what);
      // far from it, none
      assert.equal(atHit('far').length, 0, what);
      // and the bounces are still called
      assert.ok(r.calls.filter((c) => near(r.bounces, c.tb, 0.06)).length >= 0.8 * r.bounces.filter((b) => b.kind === 'shot').length, what);
    }
  }
});
