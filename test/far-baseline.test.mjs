/* The far baseline and the net (src/core/guide.js farBaseline, callableAt; src/core/calls.js doubtFor): from a phone
   too low the net hides the far baseline, from far back with a wide lens a pixel covers too much of it, and either
   way it isn't called, Checks and Aim say so and by how much to raise the phone, and the umpire lets a ball measured
   there go, whatever it measured. The courts here are the simulator's and the rendered ones (tools/court-picture.mjs),
   at the places the five real courts were filmed from (2.2 to 2.4 m up, 6.2 to 6.5 m behind the baseline). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { COURT, KEYPOINTS, calibrateFromPoints, intrinsics } from '../src/core/geometry.js';
import { FAR, callableAt, expectations, farBaseline, farWords } from '../src/core/guide.js';
import { FAR_NOT_CALLED, NOT_CALLED, doubtFor, lineCall, uncalled } from '../src/core/calls.js';
import { makeCamera, project } from '../tools/court-picture.mjs';
import { runLive } from './helpers/live.mjs';

const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');

// The court as a phone at this place would have it, every crossing exact (a picture 1920 by 1080).
function courtFrom({ height, back, x = 0.3, hfov = 72, yaw = 0, aim = 0.4, roll = 0 }) {
  const cam = makeCamera({ hfov, back, height, x, yaw, aim, roll });
  const K = intrinsics(1920, 1080, hfov);
  const corr = KEYPOINTS.map(([X, Y]) => { const p = project(cam, [X, Y, 0]); return { X, Y, u: p.u, v: p.v }; });
  return { ...calibrateFromPoints(corr, K, { which: 'singles', refined: true }), cam };
}

test('the far baseline shows over the net only from high enough: its middle needs 0.914 × (23.77 + d) / 11.885 m', () => {
  for (const back of [3, 5, 6.2, 8]) {
    const needed = (COURT.netC * (2 * COURT.halfL + back)) / COURT.halfL;
    // just below it the middle is behind the tape, so the far baseline is hidden; well above it, it shows
    assert.equal(farBaseline(courtFrom({ height: needed - 0.05, back })).hidden, true, `${back} m back, ${(needed - 0.05).toFixed(2)} m up`);
    const high = farBaseline(courtFrom({ height: needed + 0.6, back }));
    assert.equal(high.hidden, false, `${back} m back, ${(needed + 0.6).toFixed(2)} m up`);
    assert.ok(high.clear >= FAR.clear);
  }
  // the corners are seen over a higher part of the net (it sags to its middle): 0.1 m above the middle's height isn't
  // enough for them
  const needed = (COURT.netC * (2 * COURT.halfL + 6.2)) / COURT.halfL;
  assert.equal(farBaseline(courtFrom({ height: needed + 0.1, back: 6.2 })).hidden, true);
});

test('from where the five real courts were filmed, the far baseline is hidden; from the simulator’s mounts it shows', () => {
  // the real places (from each court's own lines): height, back, lens
  const real = [[2.26, 6.2, 74.2], [2.39, 6.43, 72.2], [2.39, 6.44, 72.1], [2.2, 6.29, 73.1], [1.75, 6.47, 94.5]];
  for (const [height, back, hfov] of real) {
    const fb = farBaseline(courtFrom({ height, back, hfov }));
    assert.equal(fb.callable, false, `${height} m up, ${back} m back`);
    assert.equal(fb.hidden, true);
    assert.ok(fb.clear < 0, `${fb.clear} px over the tape`);
    // raising the phone by what it says is enough, and 20 cm less isn't (to the 10 cm it says)
    assert.ok(fb.raise >= 0.1 && fb.raise <= 1, `raise ${fb.raise}`);
    assert.equal(farBaseline(courtFrom({ height: height + fb.raise, back, hfov })).callable, true);
    assert.equal(farBaseline(courtFrom({ height: height + fb.raise - 0.2, back, hfov })).callable, false);
  }
  // the simulator's mounts (2.5 m up 5.5 back, 2.6 m up 4 to 6 back, 2.8 m) and the preview's (2.6 m up, 6 back)
  for (const [height, back] of [[2.5, 5.5], [2.6, 5], [2.6, 4], [2.6, 6], [2.8, 5.5]]) {
    const cam = SIM.makeCamera({ lens: 'front', height, back, res: '1080' });
    const corr = KEYPOINTS.map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { X, Y, u: p.u, v: p.v }; });
    const fb = farBaseline(calibrateFromPoints(corr, intrinsics(cam.W, cam.H, cam.hfov)));
    assert.equal(fb.callable, true, `${height} m up, ${back} m back: ${fb.clear} px clear`);
  }
});

test('a wide lens from far back: clear of the net, but a pixel covers too much of the far baseline to call it', () => {
  const fb = farBaseline(courtFrom({ height: 3, back: 8, hfov: 106 }));
  assert.equal(fb.hidden, false);
  assert.equal(fb.coarse, true);
  assert.ok(fb.pixel > FAR.pixel && fb.pixel < 0.6, `${fb.pixel} m a pixel`);
  assert.equal(fb.callable, false);
  const w = farWords(fb);
  assert.match(w.text, /^From here a pixel covers \d+ cm of the far baseline, too much to call it, so it won’t be called\. Raise the phone about /);
  assert.equal(w.short, 'Too far to call');
});

test('what Checks and Aim say: plainly, and by how much to raise the phone', () => {
  const fb = farBaseline(courtFrom({ height: 2.26, back: 6.2, hfov: 74.2 }));
  const w = farWords(fb);
  assert.equal(w.text, `The net hides the far baseline from here, so it won’t be called. Raise the phone about ${Math.round(fb.raise * 100)} cm to call it.`);
  assert.equal(w.short, 'Hidden by the net');
  assert.equal(w.brief, `Far baseline not called: raise the phone about ${Math.round(fb.raise * 100)} cm.`);
  // a lens wide enough to keep the court in the picture nearer the baseline: that is offered too (the wide lens, too
  // far back to call the far baseline, from 7 m back; at 5.4 m it would be)
  const wide = farBaseline(courtFrom({ height: 3, back: 7, hfov: 106 }));
  assert.ok(wide.nearer > 1 && wide.nearer < 2, `nearer ${wide.nearer}`);
  assert.equal(farBaseline(courtFrom({ height: 3, back: 7 - wide.nearer, hfov: 106 })).callable, true);
  assert.match(farWords(wide).text, /Raise the phone about \d+ cm, or move it about \d\.\d m nearer the baseline, to call it\.$/);
  // and never where the court would no longer fit the picture: the front camera's lens, too low
  assert.equal(farBaseline(courtFrom({ height: 2.26, back: 6.2, hfov: 74.2 })).nearer, null);
  // nothing to say where it can be called
  assert.equal(farWords(farBaseline(courtFrom({ height: 3, back: 5 }))), null);
  // Checks' advice says it, and leaves out the height's own (which says less)
  const ex = expectations({ ...courtFrom({ height: 1.75, back: 6.47, hfov: 94.5 }), x: 0.4 });
  assert.equal(ex.advice[0], farWords(farBaseline(courtFrom({ height: 1.75, back: 6.47, hfov: 94.5 }))).text);
  assert.ok(!ex.advice.some((a) => /Higher would help/.test(a)));
});

test('where the far baseline can’t be called, a ball at it or beyond is never called; everywhere else as before', () => {
  const low = courtFrom({ height: 2.2, back: 6.3 });
  const high = courtFrom({ height: 3, back: 5 });
  const at = (y) => [0.5, y];
  for (const y of [COURT.halfL - 0.9, COURT.halfL, COURT.halfL + 0.4, COURT.halfL + 3]) {
    assert.equal(callableAt(low, ...at(y)), false, `${y}`);
    const d = doubtFor(low, ...at(y), { v: [0, 20], n: [0, 1], fps: 120 });
    assert.equal(d.doubt, NOT_CALLED);
    // however far out it was measured, it is not said
    assert.equal(lineCall({ out: true, margin: -2.5, line: 'baseline' }, { doubt: d.doubt }).said, false);
    assert.equal(uncalled({ type: 'call', doubt: d.doubt }), FAR_NOT_CALLED);
    assert.equal(callableAt(high, ...at(y)), true);
    assert.ok(doubtFor(high, ...at(y)).doubt < 0.2);
  }
  // the far service line, the near half, the far half's middle: called as ever
  for (const y of [COURT.svc, 9, 0.5, -COURT.halfL, -COURT.svc]) {
    assert.equal(callableAt(low, 0, y), true, `${y}`);
    assert.ok(doubtFor(low, 0, y).doubt < 0.2);
    assert.equal(uncalled({ type: 'call', doubt: doubtFor(low, 0, y).doubt }), null);
  }
});

test('played on the simulator from a phone too low: nothing at the far baseline is called; from the usual mount, all is', () => {
  const FRONT = { lens: 'front', res: '1080', fps: 120, closeProb: 0.3, lines: 'singles' };
  const low = runLive({ ...FRONT, height: 2.0, back: 6 }, 40, 5);
  assert.equal(farBaseline(low.cal).callable, false);
  const atFar = low.rows.filter((r) => r.c.y > COURT.halfL - FAR.zone);
  assert.ok(atFar.length >= 3, `${atFar.length} balls at the far baseline`);
  for (const r of atFar) {
    assert.equal(r.c.doubt, NOT_CALLED);
    const said = lineCall(r.c, { serve: !!r.c.serve, doubt: r.c.doubt });
    assert.ok(!said || !said.said);
  }
  // a serve there is never a fault (the umpire judges it in), and the rest of the court is called as ever
  assert.equal(low.rows.filter((r) => r.c.serve && r.c.doubt === NOT_CALLED && r.c.out && -r.c.margin > r.c.doubt).length, 0);
  assert.ok(low.rows.some((r) => r.c.y < COURT.halfL - FAR.zone && r.c.out && -r.c.margin > r.c.doubt), 'outs elsewhere are still called');
  const usual = runLive({ ...FRONT, height: 2.5, back: 5.5 }, 40, 5);
  assert.equal(usual.rows.filter((r) => r.c.doubt === NOT_CALLED).length, 0);
});
