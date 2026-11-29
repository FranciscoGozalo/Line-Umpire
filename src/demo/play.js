/* Try It Here: a made-up rally, played through the real umpire, so the calls can be heard and the Calling screen
   seen without a court. The play, and what a camera's ball finder would report of it, come from the simulator the
   tests use (sim.js); everything after that is the app's own: the court found from its corners, the umpire, the
   calls, the voice.

   The made-up camera is a phone 2.6 m up the back fence, 5 m behind the baseline, a little off the middle. */
import SIM from './sim.js';
import { calibrateFromCorners, cornerPoints, intrinsics, predictKeypoints, refineCalibration } from '../core/geometry.js';

export const DEMO_FPS = 120;
const MOUNT = { lens: 'front', res: '1080', height: 2.6, back: 5, offsetX: 0.3 };

export const demoCamera = SIM.makeCamera(MOUNT);
export const demoProject = (X) => SIM.project(demoCamera, X);

// What the camera would report of itself.
export const DEMO_STATUS = {
  w: demoCamera.W, h: demoCamera.H, fps: DEMO_FPS, measuredFps: DEMO_FPS, procMs: 0, fov: demoCamera.hfov, position: 'front', mirrored: false, demo: true,
};

// The court as the app would find it: from the four corners, then sharpened on the line crossings.
export function demoCourt() {
  const K = intrinsics(demoCamera.W, demoCamera.H, demoCamera.hfov);
  const corners = cornerPoints('singles');
  const marks = Object.values(corners).map(([X, Y]) => { const p = demoProject([X, Y, 0]); return { u: p.u, v: p.v }; });
  const cal0 = calibrateFromCorners(marks, K, 'singles');
  const pred = predictKeypoints(cal0);
  const found = pred.map((p) => { const q = demoProject([p.X, p.Y, 0]); return { X: p.X, Y: p.Y, u: q.u, v: q.v, ok: true }; });
  const cal = refineCalibration(cal0, found);
  cal.expected = pred.length;
  return cal;
}

/* The play itself: point after point with a pause between, close balls often. step(dt) moves it on by dt seconds
   and returns the frames a 120-a-second camera would have reported in that time, as the phone's ball finder reports
   them ([time, how many spots, then x, y and size of each]). */
export class DemoPlay {
  constructor({ lines = 'singles', seed = 42, closeProb = 0.75 } = {}) {
    this.rand = SIM.makeRand(seed);
    this.match = new SIM.Match(seed + 7, { closeProb, lines });
    this.t = 1;
    this.frame = Math.ceil(this.t * DEMO_FPS);
    this.point = null;
    this.next = 5.5; // when the first point starts: after the opening words, which the first call would cut off
  }

  step(dt) {
    const rows = [];
    const until = this.t + Math.max(0, Math.min(dt, 0.5));
    while (this.frame / DEMO_FPS <= until) {
      const t = this.frame / DEMO_FPS;
      if (!this.point && t >= this.next) this.point = this.match.next(t);
      let cands = [];
      if (this.point) {
        const pt = this.point;
        cands = SIM.detectFrame(demoCamera, SIM.ballAt(pt, t), SIM.ballAt(pt, t - 1 / DEMO_FPS), this.rand, 0.01);
        if (t > pt.end + 0.1) { this.point = null; this.next = t + 2.4; }
      }
      const row = [t, cands.length];
      for (const c of cands) row.push(c.u, c.v, c.D);
      rows.push(row);
      this.frame++;
    }
    this.t = until;
    return rows;
  }
}
