import test from 'node:test';
import assert from 'node:assert/strict';
import { Steady } from '../src/core/steady.js';

const rad = (d) => (d * Math.PI) / 180;
// gravity for a phone on its side, tipped by `deg` degrees from where it started
const tipped = (deg) => ({ gx: -Math.cos(rad(deg)), gy: 0, gz: -Math.sin(rad(deg)) });
function play(angleAt, seconds, step = 0.2) {
  const s = new Steady(tipped(0));
  const seen = [];
  for (let t = 0; t <= seconds + 1e-9; t += step) seen.push({ t: +t.toFixed(2), state: s.read(t, tipped(angleAt(t))) });
  return seen;
}
const last = (seen) => seen[seen.length - 1].state;
const firstAt = (seen, state) => (seen.find((x) => x.state === state) || {}).t;

test('a still phone, with the sensor\'s own small noise, stays steady', () => {
  const seen = play((t) => 0.08 * Math.sin(t * 9), 20);
  assert.ok(seen.every((x) => x.state === 'steady'));
});

test('a ball into the fence: it shakes, calls are held, and it is steady again once it has been still a second', () => {
  // rocks by up to 2.5 degrees for a second and a half, dying away, and ends where it began
  const seen = play((t) => (t >= 3 && t < 4.5 ? 2.5 * Math.cos((t - 3) * 14) * (1 - (t - 3) / 1.5) : 0), 12);
  assert.equal(firstAt(seen, 'shaking'), 3);
  assert.ok(!seen.some((x) => x.state === 'moved'), 'it never says the phone moved');
  const back = seen.find((x) => x.t > 3 && x.state === 'steady');
  assert.ok(back && back.t <= 6.2, `steady again by about a second after it stops (was ${back && back.t})`);
  assert.equal(last(seen), 'steady');
});

test('a mount that slips: after the shake it rests a degree away, and that is moved', () => {
  const seen = play((t) => (t < 3 ? 0 : t < 4 ? 1 + 1.5 * Math.cos((t - 3) * 14) * (4 - t) : 1), 12);
  const moved = firstAt(seen, 'moved');
  assert.ok(moved > 4 && moved <= 6, `said moved once it had settled (at ${moved})`);
  assert.equal(last(seen), 'moved');
});

test('a phone lifted off the fence is moved within a second', () => {
  const seen = play((t) => (t < 2 ? 0 : Math.min(60, (t - 2) * 90)), 6);
  const moved = firstAt(seen, 'moved');
  assert.ok(moved >= 2 && moved <= 3.2, `at ${moved}`);
});

test('shaking that never stops is moved after about eight seconds', () => {
  const seen = play((t) => (t < 1 ? 0 : 2 * Math.sin(t * 11)), 14);
  const moved = firstAt(seen, 'moved');
  assert.ok(moved > 8 && moved < 10.5, `at ${moved}`);
});

test('with no motion sensor it never says anything but steady', () => {
  const s = new Steady(null);
  assert.equal(s.read(1, { gx: 0, gy: -1, gz: 0 }), 'steady');
  const t = new Steady(tipped(0));
  assert.equal(t.read(1, {}), 'steady');
});

test('setting up: still once a second of readings agree; moving starts it again', async () => {
  const { StillWatch } = await import('../src/core/steady.js');
  const w = new StillWatch();
  const level = { gx: -0.95, gy: 0.01, gz: 0.3 };
  const tilted = (deg) => { const a = (deg * Math.PI) / 180; return { gx: -0.95 * Math.cos(a), gy: 0.01, gz: 0.3 + 0.95 * Math.sin(a) }; };
  let held = 0;
  for (let i = 0; i <= 20; i++) held = w.read(i * 0.1, i % 2 ? tilted(0.05) : level);
  assert.ok(held > 1.1 && held < 2.1, `still for ${held}`);
  // a nudge of a degree: no longer still
  assert.equal(w.read(2.1, tilted(1)), 0);
  for (let i = 1; i <= 6; i++) w.read(2.1 + i * 0.1, tilted(1));
  // still again only once the readings of a second agree
  assert.ok(w.read(2.8, tilted(1)) < 0.5);
  for (let i = 9; i <= 30; i++) held = w.read(2.0 + i * 0.1, tilted(1));
  assert.ok(held > 1.2, `still again for ${held}`);
});
