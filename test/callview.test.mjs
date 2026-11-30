/* Looking at one call from above (src/core/path.js, src/core/closeup.js): the ball's way in, kept as calling judges
   each bounce, and the close-up drawn from it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { BALL_R, COURT, FOOT, calibrateFromCorners, cornerPoints, intrinsics, judge, rallyRect, toCourt } from '../src/core/geometry.js';
import { LiveUmpire } from '../src/core/umpire.js';
import { doubtAt, lineCall } from '../src/core/calls.js';
import { KEEP, headingOf, pathOf, wayIn } from '../src/core/path.js';
import { MARK, closeUp, closeUpArea, edgeNearest, outline, scaleBar } from '../src/core/closeup.js';
import { doubtWords, judgedCalls, readCall } from '../src/core/review.js';
import { liveCall, readLiveCall } from '../src/core/live.js';

const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');
const CALLING = readFileSync(new URL('../src/screens/Calling.js', import.meta.url), 'utf8');
const deg = (a) => (a * 180) / Math.PI;
const turn = (e) => { let d = e; while (d > 180) d -= 360; while (d < -180) d += 360; return Math.abs(d); };

// Simulated play through the real umpire; for each call, the way in as Calling keeps it, and where the ball really was.
function played({ seed = 31, points = 40, mount = { lens: 'front', fps: 120, height: 2.6, back: 4, offsetX: 0.3 } } = {}) {
  const rand = SIM.makeRand(seed);
  const cam = SIM.makeCamera(mount);
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const marks = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u, v: p.v }; });
  const cal = { ...calibrateFromCorners(marks, K, 'singles'), refined: true };
  const ump = new LiveUmpire(cal, mount.fps, { lines: 'singles' });
  const match = new SIM.Match(seed + 7, { closeProb: 0.6, lines: 'singles' });
  const out = [];
  let t0 = 1;
  for (let i = 0; i < points; i++) {
    const pt = match.next(t0);
    for (let k = Math.ceil(pt.t0 * mount.fps); k <= Math.floor((pt.end + 0.1) * mount.fps); k++) {
      const t = k / mount.fps;
      const cands = SIM.detectFrame(cam, SIM.ballAt(pt, t), SIM.ballAt(pt, t - 1 / mount.fps), rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D }));
      const ev = ump.frame(t, cands);
      if (!ev || ev.type !== 'call') continue;
      const truth = pt.bounces.reduce((a, b) => (Math.abs(b.t - ev.tb) < Math.abs(a.t - ev.tb) ? b : a));
      out.push({ ev, truth, path: wayIn(cal, ump.pts, ev), pts: ump.pts.slice(), cal, cam });
    }
    t0 = pt.end + 2.4;
  }
  return out;
}

test('the frames before a far bounce, put on the court as if on the ground, land beyond it: why the way in is fitted', () => {
  const calls = played({ points: 16 });
  const far = calls.find((c) => c.ev.half === 'far' && c.ev.y > 8);
  assert.ok(far, 'a call on the far half');
  const { ev, pts, cal } = far;
  const before = pts.filter((p) => p.t < ev.tb && p.t > ev.tb - 0.03);
  assert.ok(before.length >= 2);
  // a far ball comes towards the far baseline (y growing), so a frame before it should be nearer the phone. It isn't:
  for (const p of before) assert.ok(toCourt(cal, p.u, p.v, BALL_R)[1] > ev.y, 'placed beyond the bounce');
});

test('the way in points where the ball was really going, at three different mounts', () => {
  for (const mount of [
    { lens: 'front', fps: 120, height: 2.6, back: 4, offsetX: 0.3 },
    { lens: '1', fps: 240, height: 2.0, back: 6, offsetX: -1 },
    { lens: '0.5', fps: 120, height: 3, back: 2.5, offsetX: 0.3 },
  ]) {
    const calls = played({ mount, points: 30 });
    const kept = calls.filter((c) => c.path);
    assert.ok(calls.length >= 40, `${calls.length} calls`);
    assert.ok(kept.length >= 0.95 * calls.length, `${kept.length} of ${calls.length} have a way in`);
    const errs = kept.map((c) => {
      const h = headingOf(c.path, c.ev.x, c.ev.y);
      return turn(deg(Math.atan2(h[0], h[1])) - deg(Math.atan2(c.truth.vin[0], c.truth.vin[1])));
    }).sort((a, b) => a - b);
    assert.ok(errs[errs.length >> 1] < 2.5, `median ${errs[errs.length >> 1]}°`);
    assert.ok(errs[errs.length - 1] < 10, `worst ${errs[errs.length - 1]}°`);
    for (const c of kept) {
      // small: three points, before the bounce, oldest first, to the centimetre
      assert.ok(c.path.length >= 1 && c.path.length <= KEEP.length);
      assert.ok(c.path.every(([s]) => s < 0) && c.path.every((p, i) => i === 0 || p[0] > c.path[i - 1][0]));
      assert.ok(JSON.stringify(c.path).length < 80);
      // a far ball came from the near side, and the other way round
      assert.ok(c.ev.half === 'far' ? c.path[0][2] < c.ev.y : c.path[0][2] > c.ev.y);
    }
  }
});

test('no way in where it can’t be told', () => {
  const [{ ev, pts, cal }] = played({ points: 4 });
  assert.equal(wayIn(null, pts, ev), null);
  assert.equal(wayIn({ H: cal.H, K: cal.K }, pts, ev), null, 'a court without the camera’s pose');
  assert.equal(wayIn(cal, pts.filter((p) => p.t < ev.tb - 0.2), ev), null, 'too few frames');
  assert.equal(wayIn(cal, pts, { ...ev, half: ev.half === 'far' ? 'near' : 'far' }), null, 'going the wrong way for a rally ball');
  assert.equal(wayIn(cal, pts.map((p) => ({ ...p, u: p.u + 40 * Math.sin(p.t * 300), v: p.v + 30 * Math.cos(p.t * 170) })), ev), null, 'a track that isn’t one flight');
});

test('a way in as a file keeps it is read with care', () => {
  assert.deepEqual(pathOf([[-0.1, 1, 2], [-0.15, 0.5, 1]]), [[-0.15, 0.5, 1], [-0.1, 1, 2]]);
  for (const bad of [null, 3, [], [[1, 2]], [[-0.1, 'a', 2]], [[0, 1, 2]], 'x']) assert.equal(pathOf(bad), null);
  assert.deepEqual(headingOf([[-0.1, 0, 8], [-0.05, 0, 9]], 0, 10), [0, 1]);
  assert.equal(headingOf(null, 0, 10), null);
  assert.equal(headingOf([[0.05, 0, 9]], 0, 10), null, 'only after the bounce: no way in');
});

test('Calling keeps the doubt and the way in with each judged call, and they read back', () => {
  const line = CALLING.split('\n').find((l) => l.includes('called:'));
  assert.ok(line && /\bdoubt: r3\(doubt\)/.test(line) && /\{ path \}/.test(line), 'kept beside `called`');
  assert.ok(CALLING.includes('notes.current.events.push(event)'));
  const e = { x: 1.9, y: 11.942, half: 'far', out: true, margin: -0.042, line: 'baseline', called: 'out', doubt: 0.031, path: [[-0.15, 1.6, 8.9], [-0.1, 1.7, 9.9], [-0.05, 1.8, 10.9]] };
  const c = readCall(e, 12);
  assert.equal(c.n, 12);
  assert.equal(c.doubt, 0.031);
  assert.deepEqual(c.path, e.path);
  // an older file: no way in, and the doubt worked out again from the session's court, as calling did
  const [{ ev, cal }] = played({ points: 3 });
  const old = { x: ev.x, y: ev.y, half: ev.half, out: ev.out, margin: ev.margin, line: ev.line, called: 'in' };
  const [read] = judgedCalls({ calibration: { H: cal.H, K: cal.K, refined: true }, events: [old] });
  assert.equal(read.path, null);
  assert.ok(Math.abs(read.doubt - doubtAt(cal, ev.x, ev.y)) < 1e-12);
  assert.equal(judgedCalls({ events: [old] })[0].doubt, null, 'no court in the file: no doubt');
});

const call = (x, y, lines = 'singles', more = {}) => {
  const half = y > 0 ? 'far' : 'near';
  const j = judge(rallyRect(half === 'far' ? 'near' : 'far', lines), x, y);
  return readCall({ x, y, half, out: j.out, margin: j.margin, line: j.line, called: j.out ? 'out' : 'in', ...more }, 1);
};
const along = (c, p) => (p[0] - c.foot[0]) * c.n[0] + (p[1] - c.foot[1]) * c.n[1];
const nearest = (c, pts) => Math.min(...pts.map((p) => along(c, p)));

test('close up, the gap drawn is the gap measured, whatever the mark’s shape', () => {
  const ways = [null, [[-0.05, 1.9, 10.9]], [[-0.05, 0.9, 11.6]], [[-0.05, 2.9, 11.9]]];
  for (const [x, y] of [[1.9, 11.942], [1.9, COURT.halfL + FOOT + 0.3], [-COURT.halfS - 0.08, 7], [1.9, 11.86], [3.2, 4], [COURT.halfS + 0.05, COURT.halfL + 0.04]]) {
    for (const way of ways) {
      const c0 = call(x, y, 'singles', way ? { path: way.map(([s, px, py]) => [s, px + x - 1.9, py + y - 11]) } : {});
      const c = closeUp(c0);
      assert.ok(Math.abs(c.gap + c0.margin) < 1e-12);
      // the oval's edge nearest the court is where the rule puts the mark's edge
      assert.ok(Math.abs(nearest(c, outline(c, 0, 720)) - c.gap) < 2e-4, `at ${x}, ${y}`);
      assert.ok(Math.abs(along(c, c.edge) - c.gap) < 1e-12);
      assert.equal(c.round, !way);
      // the measured centre is no further from it than the camera can be off: under 2 cm
      const measured = [x, y];
      assert.ok(Math.hypot(c.centre[0] - measured[0], c.centre[1] - measured[1]) < 0.02);
    }
  }
  // the mark's size: 4.4 cm across, longer along its way
  const c = closeUp(call(1.9, 11.942, 'singles', { path: [[-0.05, 1.9, 10.9]] }));
  assert.deepEqual([c.a * 2, c.b * 2], [MARK.along, MARK.across]);
  assert.deepEqual(c.axis, [0, 1]);
});

test('the ring reaches the line exactly when the ball was too close to call', () => {
  for (const by of [0.005, 0.02, 0.029, 0.031, 0.06, 0.2]) {
    const doubt = 0.03;
    const y = COURT.halfL + FOOT + by;
    const c = closeUp(call(-1.2, y, 'singles', { doubt, path: [[-0.05, -1.1, y - 1]] }));
    const ringIn = nearest(c, outline(c, doubt, 720));
    const said = lineCall({ out: true, margin: -by }, { doubt });
    assert.equal(ringIn <= 1e-4, !said.said, `out by ${by}`);
    assert.ok(Math.abs(ringIn - (by - doubt)) < 2e-4);
  }
});

test('with the doubt grown by the ball’s speed, the ring still reaches the line exactly when it was too close to call', () => {
  // the umpire's own calls, kept as Calling keeps them (to the millimetre) and read back
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const outs = played({ seed: 33, points: 60 }).map(({ ev }) => ev).filter((ev) => ev.out);
  let close = 0;
  let said = 0;
  for (const ev of outs) {
    const call = lineCall(ev, { doubt: ev.doubt });
    const kept = { x: r3(ev.x), y: r3(ev.y), half: ev.half, out: true, margin: r3(ev.margin), line: ev.line, called: call.said ? 'out' : 'too close', doubt: r3(ev.doubt), ...(r3(ev.doubtSpeed) > 0 ? { doubtSpeed: r3(ev.doubtSpeed) } : null) };
    const c = closeUp(readCall(kept, 1));
    assert.equal(c.doubt, kept.doubt, 'the ring is the doubt the call was judged with, speed and all');
    const ringIn = nearest(c, outline(c, c.doubt, 720));
    assert.ok(Math.abs(ringIn - (c.gap - c.doubt)) < 2e-4);
    // a millimetre either side of the line between them is left to the rounding
    if (Math.abs(-kept.margin - kept.doubt) < 0.001) continue;
    assert.equal(ringIn <= 1e-4, !call.said, `out by ${-ev.margin}, doubt ${ev.doubt}`);
    if (call.said) said++; else if (kept.doubtSpeed) close++;
  }
  assert.ok(close >= 3 && said >= 3, `${close} too close with a speed's part, ${said} called`);
});

test('a call keeps its doubt’s part from the speed; files from before read as they did', () => {
  // Calling keeps it beside the doubt, where there is one
  const line = CALLING.split('\n').find((l) => l.includes('called:'));
  assert.ok(/\bdoubt: r3\(doubt\), \.\.\.fast\b/.test(line));
  assert.ok(/const fast = Number\.isFinite\(ev\.doubtSpeed\) && r3\(ev\.doubtSpeed\) > 0 \? \{ doubtSpeed: r3\(ev\.doubtSpeed\) \} : null;/.test(CALLING));
  const e = { x: 1.9, y: 11.99, half: 'far', out: true, margin: -0.09, line: 'baseline', called: 'too close', doubt: 0.172, doubtSpeed: 0.134 };
  const c = readCall(e, 3);
  assert.deepEqual([c.verdict, c.doubt, c.doubtSpeed], ['close', 0.172, 0.134]);
  assert.equal(doubtWords(c), 'Out by less than this camera can tell here at that speed (17 cm), so it was played as in.');
  assert.equal(doubtWords(readCall({ ...e, margin: -0.4, called: 'out' }, 3)), 'At that speed, this camera can be off by 17 cm here: the faint ring.');
  // the second phone reads the same
  assert.equal(readLiveCall(liveCall(c)).doubtSpeed, 0.134);
  // a file from before the doubt grew with speed: its doubt alone, and the words it had
  const old = readCall({ ...e, doubt: 0.038, doubtSpeed: undefined }, 3);
  assert.deepEqual([old.doubt, old.doubtSpeed], [0.038, null]);
  assert.equal(doubtWords(old), 'Out by less than this camera can tell here (3.8 cm), so it was played as in.');
  assert.equal(doubtWords({ ...old, verdict: 'out' }), 'This camera is typically within 3.8 cm here: the faint ring.');
  assert.equal(readLiveCall(liveCall(old)).doubtSpeed, null);
  // a speed's part that makes no sense is not read
  assert.equal(readCall({ ...e, doubtSpeed: 0.5 }, 3).doubtSpeed, null);
  assert.equal(readCall({ ...e, doubt: undefined }, 3).doubtSpeed, null);
  // a serve whose box wasn't known says that too
  assert.equal(doubtWords(readCall({ ...e, y: -6.46, half: 'near', line: 'service line', called: 'fault', margin: -0.3, serve: 'either' }, 4)), 'At that speed, this camera can be off by 17 cm here: the faint ring. Which box it was served to wasn’t known, so the centre line wasn’t judged.');
});

test('the edge a call was about: its nearest line, or the corner it went past', () => {
  const rect = rallyRect('near', 'singles');
  assert.deepEqual(edgeNearest(rect, 1, COURT.halfL + 0.2), { foot: [1, COURT.halfL], n: [0, 1] });
  assert.deepEqual(edgeNearest(rect, -COURT.halfS - 0.3, 6), { foot: [-COURT.halfS, 6], n: [-1, 0] });
  assert.deepEqual(edgeNearest(rect, COURT.halfS - 0.1, 6), { foot: [COURT.halfS, 6], n: [1, 0] });
  const corner = edgeNearest(rect, COURT.halfS + 0.3, COURT.halfL + 0.4);
  assert.deepEqual(corner.foot, [COURT.halfS, COURT.halfL]);
  assert.ok(Math.abs(corner.n[0] - 0.6) < 1e-9 && Math.abs(corner.n[1] - 0.8) < 1e-9);
  // doubles: the outer sideline
  assert.deepEqual(edgeNearest(rallyRect('far', 'doubles'), COURT.halfD + 0.1, -6).foot, [COURT.halfD, -6]);
  // nothing drawn where the file doesn't say where it landed
  assert.equal(closeUp(readCall({ called: 'in' }, 1)), null);
});

test('a close-up shows the whole line, the mark and its ring, and a line always reads as one', () => {
  const near = closeUp(call(1.9, 11.942, 'singles', { doubt: 0.031 }));
  const a = closeUpArea(near);
  assert.ok(a.x1 - a.x0 >= 0.24 - 1e-9 && a.y1 - a.y0 >= 0.24 - 1e-9);
  for (const p of [near.foot, [near.foot[0], near.foot[1] - COURT.lw], ...outline(near, near.doubt)]) {
    assert.ok(p[0] > a.x0 && p[0] < a.x1 && p[1] > a.y0 && p[1] < a.y1);
  }
  // a ball well out: the view widens to hold both
  const far = closeUp(call(1.9, COURT.halfL + 1.2));
  const b = closeUpArea(far);
  assert.ok(b.y1 - b.y0 > 1.2 && b.y0 < COURT.halfL - COURT.lw && b.y1 > far.centre[1]);
  assert.equal(scaleBar(1300), 0.05);
  assert.equal(scaleBar(640), 0.1);
  assert.equal(scaleBar(64), 1);
});
