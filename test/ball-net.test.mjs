/* The ball network as the umpire's second opinion (src/core/umpire.js, opts.ballNet; docs/ball-net.md), and how it
   is wired to the camera. No network runs here: simulated play goes through the real umpire, and made-up answers
   stand in for the network's, judged as the phone judges them (one frame in 4 at 120 a second, each arriving a few
   frames after it, and the frames the umpire asks about around each bounce it holds). With the switch off the umpire
   is exactly as it was; with it on, a call goes out only when the network saw the ball either side of the bounce. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { intrinsics, calibrateFromCorners, predictKeypoints, refineCalibration } from '../src/core/geometry.js';
import { BALL_NET_DEFAULTS, LiveUmpire } from '../src/core/umpire.js';
import { BALL_NET } from '../src/tuning.js';
import { markCorners } from './helpers/live.mjs';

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
   phone keeps 8). The random draws of play are the same whatever the network does, so runs compare call by call. */
function play(cfg, nPoints, seed, { net, sees = () => 'ball', answerAsks = true } = {}) {
  const rand = SIM.makeRand(seed);
  const noise = SIM.makeRand(seed + 1000);
  const { cam, cal } = courtFor(cfg, rand);
  const ump = new LiveUmpire(cal, cfg.fps, { lines: cfg.lines, ...(net !== undefined ? { ballNet: net } : null) });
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
  // and src/tuning.js leaves it off
  assert.equal(BALL_NET, null);
});

test('when the network sees the ball, the calls are the ones made without it, a moment later', () => {
  const without = play(FRONT, 25, 31);
  const r = play(FRONT, 25, 31, { net: {} });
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

test('at 240 frames a second on the back camera too (the network shown every 8th frame)', () => {
  const BACK = { ...FRONT, lens: '1', fps: 240 };
  const without = play(BACK, 20, 12);
  assert.ok(without.calls.length >= 15, `${without.calls.length} calls`);
  const r = play(BACK, 20, 12, { net: {} });
  const got = new Set(r.calls.map(key));
  const kept = without.calls.filter((c) => got.has(key(c)));
  assert.ok(kept.length >= 0.95 * without.calls.length, `${kept.length} of ${without.calls.length} confirmed`);
  assert.equal(r.calls.length, kept.length);
  // far and near alike
  assert.ok(kept.some((c) => c.half === 'far') && kept.some((c) => c.half === 'near'));
});

test('a bounce the network did not see is not called, and is kept with why', () => {
  const without = play(FRONT, 25, 31);
  const r = play(FRONT, 25, 31, { net: {}, sees: () => 'nothing' });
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

test('a spot away from where the umpire put the ball is not the ball', () => {
  const r = play(FRONT, 15, 31, { net: {}, sees: () => 'elsewhere' });
  assert.equal(r.calls.length, 0);
  assert.ok(r.letGo.some((l) => l.why === 'the ball network did not see the ball either side of the bounce'));
});

test('no answers from the network: nothing is called, and the notes say it did not look', () => {
  const without = play(FRONT, 15, 31);
  const r = play(FRONT, 15, 31, { net: {}, sees: () => 'none' });
  assert.equal(r.calls.length, 0);
  const held = r.letGo.filter((l) => NET_WHY.test(l.why));
  assert.equal(held.length, without.calls.length);
  for (const l of held) assert.equal(l.why, 'the ball network did not look at the ball either side of the bounce');
});

test('seen before the bounce only: held back, saying which side', () => {
  const r = play(FRONT, 15, 31, {
    net: {},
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

test('the frames asked about around a bounce are enough on their own, and so are the frames judged anyway', () => {
  const without = play(FRONT, 15, 31);
  // every 4th frame unanswered: only the frames the umpire asks about are judged
  const asksOnly = play(FRONT, 15, 31, { net: {}, sees: (t, { asked }) => (asked ? 'ball' : 'none') });
  assert.ok(asksOnly.calls.length >= 0.95 * without.calls.length, `${asksOnly.calls.length} of ${without.calls.length}`);
  // nothing asked (ask: false): the frames judged every 4th are enough
  const noAsks = play(FRONT, 15, 31, { net: { ask: false } });
  assert.equal(noAsks.asks.length, 0);
  assert.ok(noAsks.calls.length >= 0.95 * without.calls.length, `${noAsks.calls.length} of ${without.calls.length}`);
  // asks left unanswered, the rest seeing nothing: nothing confirmed
  const neither = play(FRONT, 15, 31, { net: {}, sees: (t, { asked }) => (asked ? 'ball' : 'nothing'), answerAsks: false });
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
  // App.js sends it only when it is on and the build can take it, made once
  const app = read('src/App.js');
  assert.match(app, /const BALL_NET_PROP = BALL_NET && BALL_NET\.on !== false \? \{ \.\.\.BALL_NET, on: true \} : null;/);
  assert.match(app, /\.\.\.\(BALL_NET_PROP && can\('ballNet'\) \? \{ ballNet: BALL_NET_PROP \} : null\)/);
  // Calling asks the umpire for it the same way, never for the made-up rally, and the camera only where it has it
  const calling = read('src/screens/Calling.js');
  assert.match(calling, /!demo && BALL_NET && BALL_NET\.on !== false && can\('ballNet'\) \? BALL_NET : null/);
  assert.match(calling, /cam\.current\.ballNetLook\) cam\.current\.ballNetLook\(path\)/);
  // the browser preview's stand-in has nothing (as 0.2.0)
  assert.match(read('modules/line-umpire-camera/index.web.js'), /export const can = \(\) => false;/);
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
