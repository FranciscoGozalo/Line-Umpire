import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { END, LAND, NAMED, SILVER, around, drawn, flick, lettersOf, pose } from '../src/core/coin.js';
import { goldenCoin } from '../tools/golden.mjs';

const letters = (a, b, kind = 'singles') => lettersOf({ kind, players: [a, b] }).join(' · ');

test('the coin has the players’ initials, and never the same on both sides', () => {
  assert.equal(letters(['Morag', ''], ['Sam', '']), 'M · S');
  assert.equal(letters(['Morag Duff', ''], ['Sam', '']), 'MD · S');
  assert.equal(letters(['Mo', ''], ['Ma', '']), 'Mo · Ma');
  assert.equal(letters(['Sam', ''], ['Sally', '']), 'Sam · Sal');
  assert.equal(letters(['Priya', 'Lewis'], ['Callum', 'Rhona'], 'doubles'), 'P&L · C&R');
  assert.equal(letters(['Priya', 'Lewis'], ['Paul', 'Lea'], 'doubles'), 'Pr&Le · Pa&Le');
  assert.equal(letters(['', ''], ['', '']), 'You · Them');
  assert.equal(letters(['', ''], ['', ''], 'doubles'), 'Us · Them');
});

test('the coin comes to rest facing whoever won, and has shown them before they are named', () => {
  for (const from of [0, 1]) {
    for (const to of [0, 1]) {
      for (const t of [NAMED, END, END + 1]) {
        const o = flick(t, from, to);
        assert.equal(drawn(pose(o.turned, o.lean, from), 64).face.side, to, `${from} to ${to} at ${t}`);
      }
      const { u, v, n } = pose(flick(END, from, to).turned, 0, from);
      assert.ok(Math.abs(Math.abs(u[0]) - 1) < 1e-9 && Math.abs(v[1] - 1) < 1e-9 && Math.abs(Math.abs(n[2]) - 1) < 1e-9);
      // its letters the right way round
      const [a, b, c, d] = drawn({ u, v, n }, 64).face.matrix;
      assert.ok(a > 0 && d > 0 && Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6);
    }
  }
});

test('the coin never jumps, goes through the floor or draws what can’t be drawn', () => {
  for (const to of [0, 1]) {
    let was = null;
    for (let t = 0; t <= END + 0.1; t += 1 / 120) {
      const o = flick(t, 0, to);
      const a = around(o, 0, 64, 112);
      assert.ok(a.y <= 64 * 0.07 + 1e-9, `below the floor at ${t}`);
      if (was) {
        assert.ok(Math.abs(a.y - was.y) < 6, `${Math.abs(a.y - was.y)} points in a frame at ${t}`);
        assert.ok(Math.abs(o.turned - was.turned) < 9.5, `turned ${o.turned - was.turned} at ${t}`);
      }
      was = { y: a.y, turned: o.turned };
      const all = JSON.stringify([drawn(a.pose, 64), a]);
      assert.ok(!/NaN|Infinity|null,null/.test(all) && !/NaN/.test(String(a.glint)), `at ${t}`);
      for (const s of drawn(a.pose, 64).shapes) assert.ok(/^M/.test(s.d) && !/NaN|Infinity/.test(s.d) && (s.fill || s.stroke));
    }
  }
  assert.ok(LAND < NAMED && NAMED < END && SILVER.ink.length === 2);
});

test('test/coin.json, which the Watch’s coin is held to, is current', () => {
  assert.equal(readFileSync(new URL('./coin.json', import.meta.url), 'utf8'), goldenCoin(), 'npm run golden');
});
