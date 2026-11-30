/* Finding the court without marks (src/core/findCourt.js). The fast part: the camera and gravity agree with the
   renderer's, two crossings give the phone's place, the search finds the court through a line finder that is always
   right and finds none through one that finds only noise, and on rendered pictures it finds a court that is there and
   none where there is none. The long trial is tools/find-court.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gravityFor, makeCamera, makePicture, project as renderProject } from '../tools/court-picture.mjs';
import { LineFinder, findCrossings } from '../tools/line-finder.mjs';
import { setup, pictureOf, howWrong } from '../tools/find-court.mjs';
import {
  CENTRE_T, NET, POINTS, askFor, byTheNet, cameraOf, contradictions, decide, findCourt, fromGravity, groundRay, homographyOf, lensOf,
  posesFromPair, project, refine, SEARCH,
} from '../src/core/findCourt.js';
import { applyH, KEYPOINTS } from '../src/core/geometry.js';

const W = 1920;
const H = 1080;

// the renderer's camera, as findCourt describes it
const poseOf = (cam) => ({ x: cam.x, back: cam.back, height: cam.height, yaw: cam.yaw, pitch: cam.tilt, roll: cam.roll, fs: 1 });

// A line finder that is always right: the court's true crossing nearest each spot asked about, within 12 px.
function exactFinder(cam) {
  const truth = POINTS.map((P) => renderProject(cam, P.at)).filter(Boolean);
  return async (points) => points.map(([u, v]) => {
    let best = null;
    for (const t of truth) { const d = Math.hypot(t.u - u, t.v - v); if (d < 12 && (!best || d < best.d)) best = { d, t }; }
    return best ? [best.t.u, best.t.v, 19] : [u, v, 0];
  });
}

test('the camera, and what gravity says of it, agree with the renderer', () => {
  for (const which of ['front', 'back']) {
    const cam = makeCamera({ hfov: 72, back: 5, height: 2.7, x: 0.6, yaw: 7, aim: 0.25, roll: 1.3 });
    const level = fromGravity(gravityFor(cam, which), which);
    assert.ok(Math.abs(level.pitch - cam.tilt) < 1e-9 && Math.abs(level.roll - cam.roll) < 1e-9, `${which}: ${JSON.stringify(level)}`);
    const K = lensOf(W, H, 72);
    const mine = cameraOf({ ...poseOf(cam), f: K.f, cx: K.cx, cy: K.cy });
    const Hm = homographyOf(mine);
    for (const P of POINTS) {
      const a = renderProject(cam, P.at);
      const b = project(mine, ...P.at);
      assert.ok(Math.hypot(a.u - b.u, a.v - b.v) < 1e-6);
      if (P.ground) { const c = applyH(Hm, P.at[0], P.at[1]); assert.ok(Math.hypot(a.u - c.u, a.v - c.v) < 1e-6); }
    }
  }
});

test('two crossings and gravity give the phone back: the centre T with a service T, and with the net', () => {
  const cam = makeCamera({ hfov: 72, back: 4, height: 3.1, x: -0.7, yaw: -5, aim: 0.2, roll: -0.8 });
  const level = fromGravity(gravityFor(cam, 'front'), 'front');
  const K = lensOf(W, H, 72);
  const level0 = cameraOf({ x: 0, back: 0, height: 1, yaw: 0, pitch: level.pitch, roll: level.roll, f: K.f, cx: K.cx, cy: K.cy });
  for (const other of [2, NET]) {
    const a = renderProject(cam, POINTS[CENTRE_T].at);
    const b = renderProject(cam, POINTS[other].at);
    const poses = posesFromPair(groundRay(level0, a.u, a.v), groundRay(level0, b.u, b.v), POINTS[CENTRE_T].at, POINTS[other].at, level);
    const right = poses.find((p) => Math.abs(p.height - 3.1) < 1e-6);
    assert.ok(right, `${other}: ${JSON.stringify(poses)}`);
    assert.ok(Math.abs(right.back - 4) < 1e-6 && Math.abs(right.x + 0.7) < 1e-6 && Math.abs(right.yaw + 5) < 1e-6);
  }
});

test('a line that ends at a crossing is asked about turned away from the other, never past square', () => {
  const cam = makeCamera({ hfov: 72, back: 6, height: 2.6, x: 0.3, aim: 0.2 });
  const K = lensOf(W, H, 72);
  const mine = cameraOf({ ...poseOf(cam), f: K.f, cx: K.cx, cy: K.cy });
  const angle = (a) => Math.acos(Math.abs(a[2] * a[4] + a[3] * a[5])) * (180 / Math.PI);
  // the service line's T at the right sideline: the service line ends there, at a shallow angle
  const k = KEYPOINTS.findIndex(([X, Y]) => X > 4 && X < 4.2 && Y > -6.5 && Y < -6.3);
  const plain = askFor(mine, k, 0, { w: W, h: H });
  const turned = askFor(mine, k, 15, { w: W, h: H });
  assert.ok(Math.abs(angle(turned) - angle(plain) - 15) < 1e-6, `${angle(plain)} then ${angle(turned)}`);
  // the centre T is nearly square already: it is turned only as far as square
  const c = askFor(mine, CENTRE_T, 30, { w: W, h: H });
  assert.ok(angle(c) <= 90 + 1e-6 && angle(c) > 89.9);
});

test('a far crossing beside the net in the picture is left alone; seen from higher up it is not', () => {
  const K = lensOf(W, H, 72);
  const farT = KEYPOINTS.findIndex(([X, Y]) => X > 4 && X < 4.2 && Y > 11);
  const low = cameraOf({ ...poseOf(makeCamera({ back: 6, height: 2.2, aim: 0.2 })), f: K.f, cx: K.cx, cy: K.cy });
  const high = cameraOf({ ...poseOf(makeCamera({ back: 4, height: 3.5, aim: 0.2 })), f: K.f, cx: K.cx, cy: K.cy });
  assert.equal(byTheNet(low, farT, SEARCH.tape), true);
  assert.equal(byTheNet(high, farT, SEARCH.tape), false);
  assert.equal(byTheNet(low, CENTRE_T, SEARCH.tape), false);
});

test('through a line finder that is always right, it finds the court, wherever the phone is', async () => {
  const setups = [
    { hfov: 72, back: 6, height: 2.6, x: 0.3, yaw: 0, aim: 0.2, roll: 0.4 },
    { hfov: 72, back: 3, height: 3.3, x: -1.2, yaw: 9, aim: 0.3, roll: -1.5 },
    { hfov: 104, back: 4, height: 3.2, x: 1, yaw: -10, aim: 0.15, roll: 0.8 },
  ];
  for (const s of setups) {
    const cam = makeCamera(s);
    const res = await findCourt({ w: W, h: H, fov: s.hfov, gravity: gravityFor(cam, 'front', { tilt: 0.6, roll: -0.5 }), camera: 'front', ask: exactFinder(cam) });
    assert.ok(res.ok, `${JSON.stringify(s)}: ${res.why}`);
    for (const [X, Y] of KEYPOINTS) {
      const t = renderProject(cam, [X, Y, 0]);
      if (!t || t.u < 0 || t.v < 0 || t.u > W || t.v > H) continue;
      const q = applyH(res.cal.H, X, Y);
      assert.ok(Math.hypot(q.u - t.u, q.v - t.v) < 0.5, `${JSON.stringify(s)}: ${X},${Y} off by ${Math.hypot(q.u - t.u, q.v - t.v)}`);
    }
    assert.ok(res.cal.refined && res.cal.found >= 6 && res.cal.auto && res.cal.marks.farLeft);
    assert.ok(Math.abs(res.cal.height - s.height) < 0.02, `height ${res.cal.height}`);
    assert.ok(res.stats.points <= SEARCH.budget * 1.3, `${res.stats.points} points`);
  }
});

test('from where a pixel spans too much of the far baseline (a wide lens, low down), no court is kept', async () => {
  const cam = makeCamera({ hfov: 104, back: 7, height: 1.8, x: 1, yaw: -10, aim: 0.15, roll: 0.8 });
  const res = await findCourt({ w: W, h: H, fov: 104, gravity: gravityFor(cam, 'front'), camera: 'front', ask: exactFinder(cam) });
  assert.equal(res.ok, false);
});

test('through a line finder that finds nothing, or only noise, it finds no court', async () => {
  const cam = makeCamera({ hfov: 72, back: 5, height: 2.6, aim: 0.2 });
  const gravity = gravityFor(cam, 'front');
  const none = await findCourt({ w: W, h: H, fov: 72, gravity, camera: 'front', ask: async (pts) => pts.map(([u, v]) => [u, v, 0]) });
  assert.equal(none.ok, false);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const noise = await findCourt({
    w: W, h: H, fov: 72, gravity, camera: 'front',
    ask: async (pts) => pts.map(([u, v]) => (rnd() < 0.4 ? [u + (rnd() - 0.5) * 24, v + (rnd() - 0.5) * 24, 8 + Math.floor(rnd() * 12)] : [u, v, 0])),
  });
  assert.equal(noise.ok, false, 'a court made of noise');
});

test('it stops when told to', async () => {
  const cam = makeCamera({ hfov: 72, back: 5, height: 2.6, aim: 0.2 });
  let calls = 0;
  const res = await findCourt({ w: W, h: H, fov: 72, gravity: gravityFor(cam, 'front'), camera: 'front', ask: async (pts) => { calls++; return pts.map(([u, v]) => [u, v, 0]); }, cancelled: () => calls >= 1 });
  assert.equal(res.ok, false);
  assert.equal(res.why, 'cancelled');
  assert.equal(calls, 1);
});

test('the decision wants six crossings agreeing, and the net', () => {
  const cam = makeCamera({ hfov: 72, back: 4, height: 3.3, aim: 0.2 });
  const K = lensOf(W, H, 72);
  const level = fromGravity(gravityFor(cam, 'front'), 'front');
  const pose = poseOf(cam);
  const answers = [];
  for (let k = 0; k < POINTS.length; k++) {
    const p = renderProject(cam, POINTS[k].at);
    if (p) answers.push({ type: k, u: p.u, v: p.v, q: 19 }, { type: k, u: p.u + 0.1, v: p.v, q: 19 });
  }
  assert.ok(decide(pose, answers, K, level).ok);
  assert.equal(decide(pose, answers.filter((a) => a.type !== NET), K, level).why, 'the net does not agree');
  const few = answers.filter((a) => [CENTRE_T, NET, 2, 5, 12].includes(a.type));
  assert.equal(decide(pose, few, K, level).ok, false);
  // a court that needs the phone tilted 4 degrees from what gravity says is not kept
  assert.equal(decide(pose, answers, K, { ...level, pitch: level.pitch + 4 }).ok, false);
});

test('on rendered pictures: a court that is there is found from near its place; none where there is none', async () => {
  // a phone 3.5 m up, 4.9 m back, turned 10 degrees, the back camera (the long trial's picture 34)
  const s = setup(35, 0.2);
  const pic = pictureOf(s);
  const finder = new LineFinder(pic, pic.w, pic.h);
  const level = fromGravity(gravityFor(pic.cam, s.camera, s.err), s.camera);
  const K = lensOf(pic.w, pic.h, s.hfov);
  const c = pic.cam;
  // where a guess fitted to the crossings the scan found would start: the tilt right, the place a little off
  const near = { x: c.x + 0.08, back: c.back - 0.1, height: c.height * 1.01, yaw: c.yaw - 0.3, pitch: c.tilt - 0.06, roll: c.roll + 0.06, fs: 1 };
  const found = await refine(near, K, level, { w: pic.w, h: pic.h }, async (qs) => findCrossings(finder, qs.map((q) => q.ask)), () => false);
  assert.ok(found.ok, found.why);
  const off = howWrong(pic, found.cal);
  assert.ok(off.near < 5 && off.far < 25, JSON.stringify(off));

  const empty = makePicture({ court: false, back: 5, height: 2.6, aim: 0.2, seed: 3 });
  const blank = new LineFinder(empty, empty.w, empty.h);
  const res = await findCourt({ w: empty.w, h: empty.h, fov: 72, gravity: gravityFor(empty.cam, 'front'), camera: 'front', ask: async (pts) => findCrossings(blank, pts), budget: 3000 });
  assert.equal(res.ok, false);
});

test('a crossing found firmly in the middle of a service box, off every line, contradicts the court', () => {
  const cam = makeCamera({ hfov: 72, back: 5, height: 2.6, x: 0.2, aim: 0.2 });
  const K = lensOf(W, H, 72);
  const pose = poseOf(cam);
  const cal = { H: homographyOf(cameraOf({ ...pose, f: K.f, cx: K.cx, cy: K.cy })) };
  const at = (X, Y, Z = 0, n = 6) => { const p = renderProject(cam, [X, Y, Z]); return { u: p.u, v: p.v, n }; };
  // on lines, on the net, or found by few questions: no contradiction
  const fine = [at(0, -6.375), at(4.09, -11.86), at(-4.11, -2), at(0, 0, 0.9), at(-2, -3, 0, 2)];
  assert.deepEqual(contradictions(cal, pose, fine, K), []);
  // in the middle of the near left service box, and between the service line and the baseline
  const odd = contradictions(cal, pose, [at(-2, -3), at(1, -9)], K);
  assert.equal(odd.length, 2);
});

test('a court found by Aim is set exactly as a marked one is: for calling, for keeping and for the Apple Watch', async () => {
  const { readFileSync } = await import('node:fs');
  const { calibrateFromCorners, cornerPoints, predictKeypoints, refineCalibration } = await import('../src/core/geometry.js');
  const { callForWatch, watchState } = await import('../src/core/watch.js');
  const cam = makeCamera({ hfov: 72, back: 5, height: 2.8, x: 0.4, yaw: 3, aim: 0.2, roll: 0.5 });
  const res = await findCourt({ w: W, h: H, fov: 72, gravity: gravityFor(cam, 'front'), camera: 'front', ask: exactFinder(cam) });
  assert.ok(res.ok, res.why);
  const found = res.cal;
  // the same court marked by hand, at its true corners, and refined on its true crossings
  const K = lensOf(W, H, 72);
  const c = cornerPoints('singles');
  const corners = ['farLeft', 'farRight', 'nearRight', 'nearLeft'].map((n) => renderProject(cam, [c[n][0], c[n][1], 0]));
  let marked = calibrateFromCorners(corners, { ...K }, 'singles');
  marked = refineCalibration(marked, predictKeypoints(marked).map((p) => { const t = renderProject(cam, [p.X, p.Y, 0]); return { X: p.X, Y: p.Y, u: t.u, v: t.v, ok: true }; }));
  assert.ok(marked.ok && marked.refined);
  // everything a marked court carries, a found one carries too, and as it is kept (store.js saveCourt) it is still set
  for (const key of Object.keys(marked)) assert.ok(key in found, `a found court has no ${key}`);
  const { foundPoints, ...kept } = found;
  assert.ok(Array.isArray(foundPoints));
  assert.equal(JSON.parse(JSON.stringify(kept)).ok, true);
  // the Watch: the app says a court is set from cal.ok alone (App.js), and a call's doubt comes from the court
  const app = readFileSync(new URL('../src/App.js', import.meta.url), 'utf8');
  assert.ok(app.includes('ready: !!(realCal && realCal.ok)'));
  assert.equal(watchState({ app: { ready: !!(found && found.ok), hint: '' } }).ready, true);
  const call = { x: 1, y: 11.95, out: true, margin: -0.03, line: 'baseline', said: true, n: 1 };
  const a = callForWatch(call, found);
  const b = callForWatch(call, marked);
  assert.ok(a && b && a.doubt > 0 && Math.abs(a.doubt - b.doubt) < 0.005, `${a && a.doubt} and ${b && b.doubt}`);
  // Aim keeps it through the same setCal as Mark (App.js keepCal: remembered, and sent to the Watch), then calls
  const aim = readFileSync(new URL('../src/screens/Aim.js', import.meta.url), 'utf8');
  assert.ok(aim.includes('keep(r.found);') && aim.includes('setCal(found);'));
});
