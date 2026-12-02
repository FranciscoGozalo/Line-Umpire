/* A smeared spot, the turn, a second bounce and a ball off the net (src/core/umpire.js, 2 December 2026). Francisco's
   clips (60 frames a second, filmed by another app) showed real bounces let go as "too big to be on the ground there":
   the finder's spot of the ball measured 1.4 to 3.7 times a ground ball's size, softened by the video and smeared by
   the ball's speed. The size check now allows for both, and a racket hit is told by the turn itself: how the ball
   leaves it. Played on the simulator through the real umpire, with the finder's spots measured as a real finder
   measures a moving ball (test/helpers/net-play.mjs blurSize). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { LiveUmpire, UMPIRE_DEFAULTS } from '../src/core/umpire.js';
import * as NP from './helpers/net-play.mjs';

const SIM = NP.SIM;
const FRONT = { height: 2.5, back: 5.5, lens: 'front', res: '1080', fps: 120, closeProb: 0.3, lines: 'singles', match: true };
const BACK = { height: 2.0, back: 6, lens: '1', res: '1080', fps: 240, closeProb: 0.3, lines: 'singles', match: true, offsetX: -1 };
// a phone low and far back with the wide lens, as on Francisco's first clip
const LOW = { height: 1.8, back: 6.2, lens: '0.5', res: '1080', fps: 120, closeProb: 0.3, lines: 'singles', match: true, offsetX: -0.4 };
// as his three SwingVision clips were filmed: 2.3 m up, 6.3 m behind the baseline, at 60 frames a second
const CLIP = { height: 2.3, back: 6.3, lens: '1', res: '1080', fps: 60, closeProb: 0.3, lines: 'singles', match: true, offsetX: 0.3 };
// the app's own camera: the shutter open at most 1/500 of a second (LineUmpireCameraView.swift); a 60 fps video: open
// all frame, and the yellow bleeding three pixels past the ball
const PHONE = (fps) => ({ exposure: Math.min(1, fps / 500) });
const VIDEO = { exposure: 1, soft: 3 };

const inPicture = (cam, b) => SIM.inFrame(cam, SIM.project(cam, [b.x, b.y, SIM.BALL_R]), 0);
const near = (b, t, w = 0.06) => Math.abs(b.t - t) < w;
const said = (c) => c.out && -c.margin > c.doubt;
function found(r, cfg, kind = 'shot') {
  const cam = SIM.makeCamera(cfg);
  const shots = r.bounces.filter((b) => b.kind === kind && inPicture(cam, b));
  return { shots: shots.length, called: shots.filter((b) => r.calls.some((c) => near(b, c.tb))).length };
}

test('a spot smeared by the ball\'s speed or softened by a video is still a ball on the ground: at 60, 120 and 240 a second', () => {
  for (const [cfg, blur, what] of [[CLIP, VIDEO, '60 a second, a video'], [FRONT, PHONE(120), 'the front camera'], [BACK, PHONE(240), 'the back camera']]) {
    for (const net of [undefined, {}]) {
      const r = NP.playNet(cfg, 60, 37, { net, blur });
      const f = found(r, cfg);
      assert.ok(f.called >= 0.95 * f.shots, `${what}, ${net ? 'with' : 'without'} the network: ${f.called} of ${f.shots}`);
      assert.equal(r.letGo.filter((l) => /too big/.test(l.why)).length, 0, what);
      assert.ok(r.calls.filter((c) => !r.bounces.some((b) => near(b, c.tb))).filter(said).length === 0, `${what}: an "Out" on no bounce`);
    }
  }
  // with the size check as it was (no smear or soft edge allowed for, 35% bigger at most), the video's bounces go
  const old = NP.playNet(CLIP, 30, 37, { blur: VIDEO, params: { sizeTolerance: 0.35, blur: 0, soft: 0 } });
  const f = found(old, CLIP);
  assert.ok(f.called <= 0.1 * f.shots, `the old check: ${f.called} of ${f.shots}`);
  assert.ok(old.letGo.filter((l) => /too big/.test(l.why)).length >= 0.8 * f.shots);
});

test('a racket hit is still never a bounce with the spots smeared: told by how the ball leaves the turn', () => {
  for (const [cfg, blur] of [[{ ...LOW, fps: 60 }, VIDEO], [LOW, PHONE(120)], [CLIP, VIDEO]]) {
    for (const net of [undefined, {}]) {
      const r = NP.playNet(cfg, 100, 35, { net, blur });
      const what = `${cfg.fps} a second, ${cfg.lens} lens, ${net ? 'with' : 'without'} the network`;
      const atHit = r.calls.filter((c) => !r.bounces.some((b) => near(b, c.tb)) && r.hits.some((h) => Math.abs(h.t - c.tb) < 0.08));
      assert.ok(r.hits.length > 300, what);
      assert.ok(atHit.length <= 1, `${what}: ${atHit.length} hits called`);
      assert.equal(atHit.filter(said).length, 0, what);
      // the hits are let go for what the turn showed, not for their size
      const turned = r.letGo.filter((l) => /racket hit/.test(l.why) && r.hits.some((h) => Math.abs(h.t - l.bounce) < 0.08));
      assert.ok(turned.length >= 20, `${what}: ${turned.length} hits told by the turn`);
      const f = found(r, cfg);
      assert.ok(f.called >= 0.8 * f.shots, `${what}: ${f.called} of ${f.shots} bounces called`);
    }
  }
});

test('what a bounce can do to the ball: real bounces pass every check of the turn, at every camera', () => {
  for (const [cfg, blur] of [[FRONT, PHONE(120)], [BACK, PHONE(240)], [LOW, PHONE(120)], [CLIP, VIDEO]]) {
    const r = NP.playNet(cfg, 60, 41, { blur });
    const turnWhy = /racket hit|not a bounce|come to rest|off the net/;
    const lost = r.letGo.filter((l) => turnWhy.test(l.why) && r.bounces.some((b) => (b.kind === 'shot' || b.kind === 'serve') && near(b, l.bounce, 0.03)));
    assert.ok(lost.length <= 1, `${cfg.fps} a second, ${cfg.lens}: ${lost.map((l) => l.why).join('; ')}`);
  }
});

test('a second bounce is never called: the ball coming down again from the last one', () => {
  // the ball left to bounce on after each point's last bounce (sim.js Match: after)
  let toldAll = 0;
  for (const [cfg, blur] of [[BACK, PHONE(240)], [CLIP, VIDEO], [LOW, PHONE(120)]]) {
    const play = { ...cfg, play: { after: 1.5 } };
    const r = NP.playNet(play, 120, 52, { blur });
    const cam = SIM.makeCamera(play);
    const seconds = r.bounces.filter((b) => b.kind === 'second' && inPicture(cam, b));
    const called = r.calls.filter((c) => seconds.some((b) => near(b, c.tb)));
    const what = `${cfg.fps} a second, ${cfg.lens}`;
    assert.ok(seconds.length > 80, what);
    // (before 2 December 2026: 6 of 288 at the back camera's 240 a second, 2 to 6 of 320 with the wide lens, each an
    // "Out" or a call on a ball already dead); one may still be, where the flight between the two couldn't be fitted
    assert.ok(called.length <= 1, `${what}: ${called.length} second bounces called`);
    // those whose first was taken and the ball followed between them are told for what they are (the rest are let
    // go, or have no net crossing since the last bounce), and nothing else is taken for one
    const told = r.events.filter((e) => e.type === 'bounce' && /a second bounce/.test(e.why));
    toldAll += told.length;
    assert.ok(told.every((e) => seconds.some((b) => near(b, e.tb))), `${what}: a bounce that wasn't a second one taken for one`);
    // and the rally is called as before
    const f = found(r, play);
    assert.ok(f.called >= 0.8 * f.shots, `${what}: ${f.called} of ${f.shots}`);
  }
  assert.ok(toldAll >= 5, `${toldAll} told as second bounces`);
});

test('a ball that hits the net and drops at its foot is not called', () => {
  // the front camera; a ball coming over from the far end clips the net's top and drops at its foot, wide of the
  // singles sideline (where, called, it would be "Out")
  const cfg = { ...FRONT, offsetX: 0.3 };
  const rand = SIM.makeRand(5);
  const { cam, cal } = NP.courtFor(cfg, rand);
  const fps = cfg.fps;
  const ump = new LiveUmpire(cal, fps, { lines: 'singles' });
  const G = 9.81;
  const path = [];
  // across from the far baseline at 14 m/s, coming down at 4 m/s as it reaches the net's top, 0.95 m up
  const x = -4.6;
  for (let tau = 0.7; tau > 0; tau -= 1 / fps) path.push([x, 14 * tau, 0.95 + 4 * tau - 0.5 * G * tau * tau]);
  // off the tape: nearly straight down, a little towards the phone, bouncing at the net's foot and again
  let p = [x, -0.02, 0.95];
  let v = [0, -0.4, 0.5];
  for (let t = 0; t <= 1.2; t += 1 / fps) {
    v = [v[0], v[1], v[2] - G / fps];
    p = [p[0] + v[0] / fps, p[1] + v[1] / fps, p[2] + v[2] / fps];
    if (p[2] < SIM.BALL_R && v[2] < 0) { p[2] = SIM.BALL_R; v = [v[0] * 0.6, v[1] * 0.6, -0.7 * v[2]]; }
    path.push(p.slice());
  }
  let k = 0;
  const events = [];
  for (const q of path) {
    const s = SIM.project(cam, q);
    const t = 1 + k++ / fps;
    const ev = ump.frame(t, s ? [{ u: s.u, v: s.v, d: (2 * cam.f * SIM.BALL_R) / s.z }] : []);
    if (ev) events.push(ev);
  }
  assert.equal(events.filter((e) => e.type === 'call').length, 0, JSON.stringify(events));
  assert.ok(ump.letGo.some((l) => /off the net/.test(l.why) && Math.abs(l.y) < UMPIRE_DEFAULTS.netFoot), JSON.stringify(ump.letGo));
});
