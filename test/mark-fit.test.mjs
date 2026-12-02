/* Mark's refinement (src/core/markFit.js): the court from your four marks, sharpened by the line finder where it can
   be trusted. Tried here on rendered courts (tools/court-picture.mjs) through the line finder's twin
   (tools/line-finder.mjs), from the places the five real courts were filmed (2.2 to 2.4 m up, 6.2 to 6.5 m behind the
   baseline; and a 0.5× lens 1.75 m up), with the marks as far off as the real ones were by eye: on those, Mark used to
   keep the marks alone every time. The real courts' own pictures can't be kept here; what they gave is in the README
   ("Mark on real courts"). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURT, KEYPOINTS, calibrateFromCorners, cornerPoints, intrinsics, predictKeypoints, refineCalibration } from '../src/core/geometry.js';
import { POINTS, cameraOf, lensOf, poseCam, project as projectPose } from '../src/core/findCourt.js';
import { MARK, refineMarks, trusted } from '../src/core/markFit.js';
import { gravityFor, makeCamera, makePicture, project } from '../tools/court-picture.mjs';
import { LineFinder, findCrossings } from '../tools/line-finder.mjs';
import { howWrong } from '../tools/find-court.mjs';

// the places (from the real courts' own lines): height, back, off the middle, turned, roll, lens, where the far
// baseline sits down the picture
const REAL = {
  'first, 2.26 m up': { height: 2.26, back: 6.2, x: 0.3, yaw: 0.2, roll: -0.25, hfov: 74.2, aim: 0.45 },
  'second, 2.39 m up and turned': { height: 2.39, back: 6.43, x: 0.03, yaw: -4.4, roll: 1.28, hfov: 72.2, aim: 0.43 },
  'third, 2.2 m up, looking down': { height: 2.2, back: 6.29, x: 0.2, yaw: -0.9, roll: -0.5, hfov: 73.1, aim: 0.25 },
  'fifth, a 0.5× lens 1.75 m up': { height: 1.75, back: 6.47, x: -0.43, yaw: -0.3, roll: -0.6, hfov: 94.5, aim: 0.38 },
};
// how far the real marks by eye were from the corners (pixels: far left, far right, near right, near left)
const BY_EYE = [[1.2, 0.5], [0.4, 0.8], [-3, -1.1], [3, -0.8]];
const CORNERS = ['farLeft', 'farRight', 'nearRight', 'nearLeft'];

function scene(place, more = {}) {
  const pic = makePicture({ size: [1920, 1080], noise: 2, blur: 1.6, seed: 3, ...place, ...more });
  const c = cornerPoints('singles');
  const marks = CORNERS.map((k, j) => { const p = pic.truth(c[k][0], c[k][1]); return { u: Math.min(pic.w, p.u + BY_EYE[j][0]), v: p.v + BY_EYE[j][1] }; });
  const finder = new LineFinder(pic, pic.w, pic.h);
  return { pic, marks, ask: async (pts) => findCrossings(finder, pts), gravity: gravityFor(pic.cam, 'back', { tilt: 0.4, roll: -0.4 }) };
}

test('each crossing counts along the line that runs on through it; a line that ends there only where they meet square', () => {
  const cam = cameraOf({ x: 0.3, back: 6.2, height: 2.3, yaw: 0, pitch: 7, roll: 0, f: 1300, cx: 960, cy: 540 });
  const at = (X, Y) => POINTS.findIndex((P) => P.ground && Math.abs(P.at[0] - X) < 0.03 && Math.abs(P.at[1] - Y) < 0.03);
  const sight = (k) => {
    const P = POINTS[k];
    const [X, Y, Z] = P.at;
    return { p: projectPose(cam, X, Y, Z), a: projectPose(cam, X + P.a[0], Y + P.a[1], Z + P.a[2]), b: projectPose(cam, X + P.b[0], Y + P.b[1], Z + P.b[2]) };
  };
  // the service line meeting a sideline at a shallow angle: the sideline only (it runs on); the service line ends there
  const svcT = at(COURT.halfS, -COURT.svc);
  assert.deepEqual(trusted(sight(svcT), svcT), [false, true]);
  // a sideline meeting the baseline: the baseline only
  const base = at(-COURT.halfS, -COURT.halfL);
  assert.deepEqual(trusted(sight(base), base), [true, false]);
  // the centre T, nearly square in the picture: both
  const centre = at(0, -COURT.svc);
  assert.deepEqual(trusted(sight(centre), centre), [true, true]);
});

test('from where the real courts were filmed, Mark now refines from marks by eye, where it used to keep the marks alone', async () => {
  for (const [name, place] of Object.entries(REAL)) {
    const { pic, marks, ask, gravity } = scene(place);
    const K = intrinsics(pic.w, pic.h, place.hfov);
    const cal0 = calibrateFromCorners(marks, K, 'singles');
    // the old way: the crossings as they came, a court fitted freely to them
    const pred = predictKeypoints(cal0);
    const res = await ask(pred.map((p) => [p.u, p.v, p.e1[0], p.e1[1], p.e2[0], p.e2[1]]));
    const old = refineCalibration(cal0, pred.map((p, i) => ({ X: p.X, Y: p.Y, u: res[i][0], v: res[i][1], ok: res[i][2] >= 5 })));
    assert.equal(old.refined, false, `${name}: the old way`);
    const cal = await refineMarks({ marks, w: pic.w, h: pic.h, fov: place.hfov, gravity, camera: 'back', ask });
    assert.equal(cal.refined, true, `${name}: ${cal.why}`);
    // the far baseline sits on the net's band from these places: it isn't measured, so the far half rests on the marks
    assert.equal(cal.farRough, true, name);
    assert.ok(cal.found >= MARK.near && cal.found <= cal.expected, `${name}: ${cal.found} of ${cal.expected}`);
    const was = howWrong(pic, cal0);
    const now = howWrong(pic, cal);
    // the near half: as good as the marks or better, to a centimetre; the far half no worse
    assert.ok(now.near <= Math.max(was.near, 1) + 1.5, `${name}: near ${now.near.toFixed(1)} cm, the marks ${was.near.toFixed(1)}`);
    assert.ok(now.far <= was.far * 1.2 + 3, `${name}: far ${now.far.toFixed(0)} cm, the marks ${was.far.toFixed(0)}`);
  }
});

test('marks placed carelessly are sharpened on the near half to a few centimetres', async () => {
  const place = REAL['first, 2.26 m up'];
  const { pic, ask, gravity } = scene(place);
  const c = cornerPoints('singles');
  const off = [[6, -3], [-5, 2], [9, 6], [-8, 5]];
  const marks = CORNERS.map((k, j) => { const p = pic.truth(c[k][0], c[k][1]); return { u: Math.min(pic.w, p.u + off[j][0]), v: p.v + off[j][1] }; });
  const was = howWrong(pic, calibrateFromCorners(marks, intrinsics(pic.w, pic.h, place.hfov), 'singles'));
  const cal = await refineMarks({ marks, w: pic.w, h: pic.h, fov: place.hfov, gravity, camera: 'back', ask });
  assert.equal(cal.refined, true, cal.why);
  const now = howWrong(pic, cal);
  assert.ok(was.near > 8, `the marks: ${was.near.toFixed(1)} cm`);
  assert.ok(now.near < 5, `refined: ${now.near.toFixed(1)} cm`);
  assert.ok(now.far < was.far, `far ${now.far.toFixed(0)} cm, the marks ${was.far.toFixed(0)}`);
});

// A line finder that answers every crossing exactly, where the court really is (as the browser preview's stand-in).
function exactFinder(cam, w, h) {
  return async (pts) => pts.map(([u, v]) => {
    let best = null;
    for (const [X, Y] of KEYPOINTS) {
      const p = project(cam, [X, Y, 0]);
      const d = p ? Math.hypot(p.u - u, p.v - v) : Infinity;
      if (p && p.u > 0 && p.v > 0 && p.u < w && p.v < h && (!best || d < best.d)) best = { d, p };
    }
    return best && best.d < 30 ? [best.p.u, best.p.v, 9] : [u, v, 0];
  });
}

test('where every crossing is found exactly and the far baseline shows clear of the net, the whole court is refined', async () => {
  const cam = makeCamera({ hfov: 72, back: 4, height: 3.2, x: 0.3, aim: 0.25 });
  const c = cornerPoints('singles');
  const off = (p) => Math.max(...KEYPOINTS.map(([X, Y]) => {
    const t = project(cam, [X, Y, 0]);
    const w = p.H[2][0] * X + p.H[2][1] * Y + p.H[2][2];
    return Math.hypot(t.u - (p.H[0][0] * X + p.H[0][1] * Y + p.H[0][2]) / w, t.v - (p.H[1][0] * X + p.H[1][1] * Y + p.H[1][2]) / w);
  }));
  for (const [by, within] of [[BY_EYE, 1.5], [BY_EYE.map(() => [0, 0]), 0.01]]) {
    const marks = CORNERS.map((k, j) => { const p = project(cam, [c[k][0], c[k][1], 0]); return { u: p.u + by[j][0], v: p.v + by[j][1] }; });
    const cal = await refineMarks({ marks, w: 1920, h: 1080, fov: 72, gravity: gravityFor(cam, 'back'), camera: 'back', ask: exactFinder(cam, 1920, 1080) });
    assert.equal(cal.refined, true, cal.why);
    assert.ok(!cal.farRough, 'the far half counts: its far baseline is found');
    // marks by eye: every crossing within a pixel and a half; exact marks: the marks' own court, which the lines confirm
    assert.ok(off(cal) < within, `${off(cal).toFixed(2)} px`);
    assert.ok(Math.abs(cal.height - 3.2) < 0.05 && Math.abs(cal.back - 4) < 0.08, `${cal.height} m up, ${cal.back} m back`);
  }
});

test('the marks are kept when the line finder finds nothing, fails, or answers rubbish, or lines that aren’t this court’s', async () => {
  const place = REAL['first, 2.26 m up'];
  const { pic, marks, gravity } = scene(place);
  const run = (ask) => refineMarks({ marks, w: pic.w, h: pic.h, fov: place.hfov, gravity, camera: 'back', ask });
  const none = await run(async (pts) => pts.map(([u, v]) => [u, v, 0]));
  assert.equal(none.refined, false);
  assert.equal(none.why, 'too few crossings agree on the near half');
  const failed = await run(async () => { throw new Error('the camera stopped'); });
  assert.equal(failed.refined, false);
  assert.equal(failed.why, 'the line finder did not answer');
  // answers scattered round where each was asked: nothing agrees with any court
  let seed = 7;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const rubbish = await run(async (pts) => pts.map(([u, v]) => [u + (rand() - 0.5) * 24, v + (rand() - 0.5) * 24, 9]));
  assert.equal(rubbish.refined, false, 'rubbish');
  // a court's lines, exactly, but another court's: half a metre to the side and 40 cm nearer (a neighbour, a stencil)
  const other = makeCamera({ ...place, x: place.x + 0.5, back: place.back - 0.4 });
  const elsewhere = await run(exactFinder(other, pic.w, pic.h));
  assert.equal(elsewhere.refined, false, `another court's lines: ${elsewhere.why}`);
  // and whatever was kept is the marks' own court
  for (const r of [none, failed, rubbish, elsewhere]) assert.deepEqual(r.H, calibrateFromCorners(marks, intrinsics(pic.w, pic.h, place.hfov), 'singles').H);
});

test('without the motion sensor, the marks’ own tilt holds the court, and it still refines', async () => {
  const place = REAL['third, 2.2 m up, looking down'];
  const { pic, marks, ask } = scene(place);
  const cal = await refineMarks({ marks, w: pic.w, h: pic.h, fov: place.hfov, gravity: null, camera: 'back', ask });
  assert.equal(cal.refined, true, cal.why);
  const was = howWrong(pic, calibrateFromCorners(marks, intrinsics(pic.w, pic.h, place.hfov), 'singles'));
  assert.ok(howWrong(pic, cal).near <= was.near + 1.5);
});

test('a refinement asks the line finder a few hundred questions, in three calls', async () => {
  const place = REAL['second, 2.39 m up and turned'];
  const { pic, marks, ask, gravity } = scene(place);
  let calls = 0;
  let points = 0;
  await refineMarks({ marks, w: pic.w, h: pic.h, fov: place.hfov, gravity, camera: 'back', ask: async (pts) => { calls++; points += pts.length; return ask(pts); } });
  assert.equal(calls, MARK.rounds.length);
  assert.ok(points > 200 && points < 1500, `${points} spots`);
  // the K and lens of a court kept are the phone's (with the lens as fitted)
  const K = lensOf(pic.w, pic.h, place.hfov);
  assert.ok(K.f > 0 && poseCam({ x: 0, back: 5, height: 2.5, yaw: 0, pitch: 8, roll: 0, fs: 1 }, K));
});
