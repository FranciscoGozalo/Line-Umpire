/* Reading back what the phone keeps (tools/replay-lib.mjs): a clip's note made from simulated play, played through
   the umpire again, gives the calls the live umpire made. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { intrinsics, calibrateFromCorners, cornerPoints, calibrationFrom, calProject } from '../src/core/geometry.js';
import { LiveUmpire } from '../src/core/umpire.js';
import { eventLine, framesSummary, replayNote } from '../tools/replay-lib.mjs';

const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');

function play(seed = 5, points = 12) {
  const cfg = { lens: 'front', fps: 120, height: 2.6, back: 4, offsetX: 0, closeProb: 0.5, lines: 'singles' };
  const rand = SIM.makeRand(seed);
  const cam = SIM.makeCamera(cfg);
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const marks = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u, v: p.v }; });
  const cal = { ...calibrateFromCorners(marks, K, 'singles'), refined: true };
  const ump = new LiveUmpire(cal, cfg.fps, { lines: 'singles' });
  const match = new SIM.Match(seed + 7, { closeProb: cfg.closeProb, lines: 'singles' });
  const frames = [];
  const live = [];
  let t0 = 1;
  for (let i = 0; i < points; i++) {
    const pt = match.next(t0);
    for (let k = Math.ceil(pt.t0 * cfg.fps); k <= Math.floor((pt.end + 0.1) * cfg.fps); k++) {
      const t = k / cfg.fps;
      const cands = SIM.detectFrame(cam, SIM.ballAt(pt, t), SIM.ballAt(pt, t - 1 / cfg.fps), rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D }));
      const row = [t, cands.length];
      for (const c of cands) row.push(c.u, c.v, c.d);
      frames.push(row);
      const ev = ump.frame(t, cands);
      if (ev) live.push(ev);
    }
    t0 = pt.end + 2.4;
  }
  const note = { app: 'test', fps: cfg.fps, width: cam.W, height: cam.H, lines: 'singles', calibration: { H: cal.H, K: cal.K, refined: true }, ballFinder: frames };
  return { cal, note, live };
}

test('a calibration put back together from H and K places things where the first one did', () => {
  const { cal } = play(3, 1);
  const again = calibrationFrom(cal.H, cal.K, { refined: true });
  for (const X of [[0, 0, 1], [3, -9, 0.03], [-4, 11, 0.5]]) {
    const a = calProject(cal, X);
    const b = calProject(again, X);
    assert.ok(Math.hypot(a.u - b.u, a.v - b.v) < 1e-6);
  }
  assert.ok(Math.abs(again.height - cal.height) < 1e-9);
});

test('a note played back gives the calls the phone made', () => {
  const { note, live } = play(5, 12);
  // as the app keeps it: JSON, with positions to a tenth of a pixel
  const kept = JSON.parse(JSON.stringify({ ...note, ballFinder: note.ballFinder.map((r) => r.map((v, i) => (i === 0 ? Math.round(v * 10000) / 10000 : Math.round(v * 10) / 10))) }));
  const r = replayNote(kept);
  assert.equal(r.error, undefined);
  const liveCalls = live.filter((e) => e.type === 'call');
  const again = r.events.filter((e) => !e.notCalled);
  assert.ok(liveCalls.length >= 5, `${liveCalls.length} calls in the simulated play`);
  /* Each call is matched to the phone's by when the ball bounced. The umpire picks the bounce's moment from a few
     candidates, and a far-side bounce can sit between two that fit equally well, so the tiny rounding in what is
     kept can move such a bounce by centimetres: nearly all calls must come back, and most of them to the centimetre. */
  const apart = [];
  for (const e of again) {
    const m = liveCalls.find((l) => Math.abs(l.tb - e.bounce) < 0.02);
    if (m) apart.push(Math.hypot(e.x - m.x, e.y - m.y));
  }
  apart.sort((a, b) => a - b);
  assert.ok(apart.length >= 0.9 * liveCalls.length, `${apart.length} of ${liveCalls.length} calls came back`);
  assert.ok(Math.abs(again.length - liveCalls.length) <= 1, `${again.length} calls played back, ${liveCalls.length} live`);
  assert.ok(apart[apart.length >> 1] < 0.01, `half the calls within ${(apart[apart.length >> 1] * 100).toFixed(1)} cm`);
  assert.ok(apart[Math.floor(apart.length * 0.8)] < 0.05, `four in five within ${(apart[Math.floor(apart.length * 0.8)] * 100).toFixed(1)} cm`);
  assert.match(eventLine(again[0], kept.ballFinder[0][0]), /(OUT by|in by|too close to call)/);
});

test('the frames are summed up: how many, how fast, how full', () => {
  const { note } = play(5, 3);
  const s = framesSummary(note.ballFinder);
  assert.equal(s.frames, note.ballFinder.length);
  assert.ok(Math.abs(s.fps - 120) < 1);
  assert.equal(s.spots.reduce((a, b) => a + b, 0), s.frames);
  assert.equal(framesSummary([]).frames, 0);
});

test('a note with no court, or nothing from the finder, says so', () => {
  assert.match(replayNote({ calibration: null, ballFinder: [] }).error, /no court/);
  const { note } = play(5, 1);
  assert.match(replayNote({ ...note, ballFinder: null }).error, /nothing from the ball finder/);
});
