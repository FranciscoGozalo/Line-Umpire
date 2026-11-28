/* What the umpire says and how (src/core/calls.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lineCall, Takes, clipName, recordingList, doubtAt, LINE_CALLS, LEVELS, CHAIR_LINES } from '../src/core/calls.js';
import { intrinsics, calibrateFromCorners, cornerPoints } from '../src/core/geometry.js';
import { createRequire } from 'node:module';

const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');
const out = (by, line = 'baseline') => ({ out: true, margin: -by, line });

test('a ball that is in gets no call', () => {
  assert.equal(lineCall({ out: false, margin: 0.02, line: 'baseline' }), null);
  assert.equal(lineCall(null), null);
});

test('the closer the ball, the firmer the call', () => {
  assert.deepEqual(lineCall(out(0.03)), { said: true, id: 'out', level: 'tight', words: 'Out', by: 0.03 });
  assert.equal(lineCall(out(0.2)).level, 'firm');
  assert.equal(lineCall(out(0.9)).level, 'clear');
});

test('a serve is a fault; the other style says where a rally ball missed', () => {
  assert.equal(lineCall(out(0.2), { serve: true }).words, 'Fault');
  assert.equal(lineCall(out(0.2, 'baseline'), { style: 'where' }).words, 'Long');
  assert.equal(lineCall(out(0.2, 'sideline'), { style: 'where' }).words, 'Wide');
  assert.equal(lineCall(out(0.2, 'sideline'), { style: 'where', serve: true }).words, 'Fault');
});

test('if in doubt, it is in', () => {
  assert.deepEqual(lineCall(out(0.03), { doubt: 0.05 }), { said: false, why: 'doubt', by: 0.03 });
  assert.equal(lineCall(out(0.06), { doubt: 0.05 }).said, true);
});

test('the doubt is small near the phone and larger at the far baseline', () => {
  const cam = SIM.makeCamera({ lens: 'front', height: 2.6, back: 4, offsetX: 0 });
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const marks = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u, v: p.v }; });
  const cal = { ...calibrateFromCorners(marks, K, 'singles'), refined: true };
  const near = doubtAt(cal, 0, -11.885);
  const far = doubtAt(cal, 0, 11.885);
  assert.ok(near >= 0.015 && near < 0.03, `near ${near}`);
  assert.ok(far > near && far <= 0.15, `far ${far}`);
  assert.ok(doubtAt({ ...cal, refined: false }, 0, 11.885) > far);
});

test('every take is heard before any comes back, and never twice running', () => {
  const takes = new Takes(7);
  const heard = [];
  for (let i = 0; i < 60; i++) heard.push(takes.next('out:tight', 6));
  for (let r = 0; r < 10; r++) assert.deepEqual(heard.slice(r * 6, r * 6 + 6).sort(), [0, 1, 2, 3, 4, 5]);
  for (let i = 1; i < heard.length; i++) assert.notEqual(heard[i], heard[i - 1]);
  // the same seed, the same order; one take is always that take
  const again = new Takes(7);
  assert.deepEqual(heard.slice(0, 12), Array.from({ length: 12 }, () => again.next('out:tight', 6)));
  assert.equal(new Takes(3).next('x', 1), 0);
});

test('a call gets its take and its clip', () => {
  const takes = new Takes(1);
  const c = takes.forCall(lineCall(out(0.03)));
  assert.match(c.clip, /^line_out_tight_[1-6]$/);
  assert.equal(takes.forCall(null), null);
  assert.equal(takes.forCall({ said: false, why: 'doubt', by: 0.01 }).said, false);
  assert.equal(clipName('ready', null, 0), 'chair_ready_1');
});

test('the list of clips to record names each once', () => {
  const list = recordingList();
  const names = list.map((c) => c.name);
  assert.equal(new Set(names).size, names.length);
  const lineCount = ['out', 'fault'].reduce((n, id) => n + LEVELS.reduce((m, l) => m + LINE_CALLS[id].takes[l], 0), 0);
  assert.equal(list.filter((c) => c.voice === 'line').length, lineCount);
  assert.equal(list.filter((c) => c.voice === 'chair').length, Object.keys(CHAIR_LINES).length * 2);
  assert.ok(recordingList({ style: 'where', serves: false }).every((c) => c.voice === 'chair' || /Long|Wide/.test(c.words)));
});
