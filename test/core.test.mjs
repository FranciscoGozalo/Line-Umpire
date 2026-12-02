import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { intrinsics, calibrateFromCorners, cornerPoints, sortCorners, toCourt, judge, rallyRect, BALL_R } from '../src/core/geometry.js';
import { levelFrom, levelAdvice, expectations, turnedBy, framing } from '../src/core/guide.js';
import { makeMapping } from '../src/ui/mapping.js';
import { runLive, markCorners } from './helpers/live.mjs';

const require = createRequire(import.meta.url);
const SIM = require('./helpers/sim.cjs');
const FRONT = { height: 2.5, back: 5.5, lens: 'front', res: '1080', fps: 120, closeProb: 0.3, lines: 'singles' };

test('four exact corners give back where the phone is', () => {
  const cam = SIM.makeCamera(FRONT);
  const cal = calibrateFromCorners(markCorners(cam, SIM.makeRand(1), 'singles', 0), intrinsics(cam.W, cam.H, cam.hfov), 'singles');
  assert.ok(cal.ok);
  assert.ok(Math.abs(cal.height - 2.5) < 0.02, `height ${cal.height}`);
  assert.ok(Math.abs(cal.x - 0.35) < 0.02, `off the middle ${cal.x}`);
  assert.ok(Math.abs(cal.back - 5.5) < 0.03, `behind the baseline ${cal.back}`);
});

test('the marks are named by corner whatever order they come in', () => {
  const n = sortCorners([{ u: 1700, v: 1000 }, { u: 700, v: 200 }, { u: 200, v: 1000 }, { u: 1200, v: 210 }]);
  assert.deepEqual([n.farLeft.u, n.farRight.u, n.nearLeft.u, n.nearRight.u], [700, 1200, 200, 1700]);
});

test('a ball on the ground maps back onto the court', () => {
  const cam = SIM.makeCamera(FRONT);
  const cal = calibrateFromCorners(markCorners(cam, SIM.makeRand(1), 'singles', 0), intrinsics(cam.W, cam.H, cam.hfov), 'singles');
  for (const [x, y] of [[0, 11.5], [4.1, -11.8], [-3, 6], [2, -3]]) {
    const p = SIM.project(cam, [x, y, BALL_R]);
    const g = toCourt(cal, p.u, p.v, BALL_R);
    assert.ok(Math.hypot(g[0] - x, g[1] - y) < 0.01, `${x},${y} came back as ${g}`);
  }
});

test('in if the mark touches the line, out if it misses', () => {
  const far = rallyRect('near', 'singles');
  assert.equal(judge(far, 0, 11.885 + 0.01).out, false);
  assert.equal(judge(far, 0, 11.885 + 0.02).out, true);
  assert.equal(judge(far, 4.2, 5).line, 'sideline');
  assert.equal(judge(rallyRect('far', 'doubles'), 5.0, -8).out, false);
});

test('rally balls are called, and serves against their box (front camera, 120 fps, simulator)', () => {
  const r = runLive({ ...FRONT, markPx: 3, refine: true, refinePx: 0.3 }, 30, 31);
  assert.ok(r.cal.refined, 'the line crossings were used');
  assert.ok(r.called >= 0.95 * r.rallyBounces, `called ${r.called} of ${r.rallyBounces}`);
  assert.ok(r.right >= 0.95 * r.called, `right ${r.right} of ${r.called}`);
  // the serves are judged now (test/serve.test.mjs has them in full): never against a box they weren't served to
  assert.ok(r.serveCalls >= 0.9 * r.serveBounces, `${r.serveCalls} serves judged of ${r.serveBounces}`);
  assert.equal(r.wrongBox, 0);
  assert.deepEqual(r.notServes, []);
  assert.ok(r.phantom <= 2, `phantom calls ${r.phantom}`);
  assert.ok(r.errNear < 3 && r.errFar < 10, `typical miss near ${r.errNear} cm, far ${r.errFar} cm`);
});

test('level and tilt from gravity, on either side', () => {
  // on its side, right end low by 3 degrees
  const a = (3 * Math.PI) / 180;
  const l1 = levelFrom({ gx: -Math.cos(a), gy: -Math.sin(a), gz: 0 });
  assert.ok(Math.abs(l1.roll - 3) < 0.01 && l1.sideways);
  const l2 = levelFrom({ gx: Math.cos(a), gy: Math.sin(a), gz: 0 });
  assert.ok(Math.abs(l2.roll - 3) < 0.01);
  assert.match(levelAdvice(l1).text, /raise the right end/);
  assert.equal(levelAdvice(levelFrom({ gx: -1, gy: 0.005, gz: 0 })).ok, true);
  assert.equal(levelAdvice(levelFrom({ gx: 0, gy: -1, gz: 0 })).short, 'On its side');
  assert.ok(Math.abs(turnedBy({ gx: -1, gy: 0, gz: 0 }, { gx: -Math.cos(a), gy: 0, gz: Math.sin(a) }) - 3) < 0.01);
});

test('what the checks say about a good spot', () => {
  const cam = SIM.makeCamera({ ...FRONT, height: 2.8 });
  const cal = calibrateFromCorners(markCorners(cam, SIM.makeRand(1), 'singles', 0), intrinsics(cam.W, cam.H, cam.hfov), 'singles');
  const ex = expectations({ ...cal, refined: true });
  assert.ok(ex.nearCm < 3 && ex.farCm < 8, JSON.stringify(ex));
  assert.equal(framing(cal).ok, true);
});

test('screen and picture points map both ways, mirrored or not', () => {
  for (const mirrored of [false, true]) {
    const m = makeMapping(844, 390, 1920, 1080, mirrored);
    const p = m.toView(300, 200);
    const q = m.toImage(p.x, p.y);
    assert.ok(Math.abs(q.u - 300) < 1e-9 && Math.abs(q.v - 200) < 1e-9);
  }
  assert.ok(makeMapping(844, 390, 1920, 1080, true).toView(0, 0).x > 400);
});

test('what the umpire looks at and lets go is kept, with why', () => {
  const r = runLive({ ...FRONT, refine: true, refinePx: 0.3 }, 20, 77);
  assert.ok(Array.isArray(r.letGo));
  for (const l of r.letGo) {
    assert.match(l.why, /off the court|too gentle|racket hit|not a bounce|too big|too small|off the net/);
    assert.ok(Number.isFinite(l.bounce) && Number.isFinite(l.x) && Number.isFinite(l.y));
  }
});
