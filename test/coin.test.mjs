import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { END, LAND, NAMED, SILVER, around, drawn, flick, lettersOf, pose, tossOn, tossRoom } from '../src/core/coin.js';
import { shapeFor } from '../src/ui/shape.js';
import { SHAPES } from '../tools/preview.mjs';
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
      const a = around(o, 0, 64, 350);
      assert.ok(a.y <= 64 * 0.07 + 1e-9, `below the floor at ${t}`);
      if (was) {
        assert.ok(Math.abs(a.y - was.y) < 11.5, `${Math.abs(a.y - was.y)} points in a frame at ${t}`);
        assert.ok(Math.abs(o.turned - was.turned) < 13.5, `turned ${o.turned - was.turned} at ${t}`);
      }
      was = { y: a.y, turned: o.turned };
      const all = JSON.stringify([drawn(a.pose, 64), a]);
      assert.ok(!/NaN|Infinity|null,null/.test(all) && !/NaN/.test(String(a.glint)), `at ${t}`);
      for (const s of drawn(a.pose, 64).shapes) assert.ok(/^M/.test(s.d) && !/NaN|Infinity/.test(s.d) && (s.fill || s.stroke));
    }
  }
  assert.ok(LAND < NAMED && NAMED < END && SILVER.ink.length === 2);
});

// Francisco, 29 December 2026: "The toss animation the coin flies very little and looks to spaced where it lands"
test('on every screen the coin flies high and lands close to what is said and chosen', () => {
  for (const [name, w, h, [top, right, bottom, left]] of SHAPES) {
    const sh = shapeFor(w, h, { top, right, bottom, left });
    for (const words of [82, 108]) { // whoever won and the line under it, the second with Larger Text at its largest
      const { x, y, r, rise, said, go } = tossOn(sh, words);
      const at = `${name}, ${words}`;
      const [foot, saidTop] = [y + r * 1.12, said.top ?? h - said.bottom - words];
      const goTop = go.top ?? h - go.bottom - 56;
      assert.ok(goTop - (saidTop + words) >= 20 && goTop - (saidTop + words) <= 36, `${at}: the buttons ${goTop - (saidTop + words)} under the words`);
      assert.ok(goTop + 56 <= h - sh.pad.b + 0.5 && saidTop > sh.pad.t && tossRoom(sh) >= 260, `${at}: on the page`);
      if (sh.side) {
        assert.ok(said.left - (x + r) >= 36 && said.left - (x + r) <= 64 && x - r > sh.pad.l && x + r < sh.mid, `${at}: beside the words, on its own side of the fold`);
        assert.ok(Math.abs((saidTop + goTop + 56) / 2 - y) < 1 && foot < h - sh.inset.bottom, `${at}: level with them`);
      } else {
        assert.ok(saidTop - foot >= 30 && saidTop - foot <= 36, `${at}: ${saidTop - foot} over the words`);
        assert.equal(x, (said.left + w - said.right) / 2, `${at}: over the middle of the buttons`);
        assert.ok(rise >= r * 2.8 && y - r - rise >= sh.inset.top, `${at}: rises ${rise}, a coin ${2 * r} wide, and stays on the screen`);
      }
      assert.ok(rise >= h * 0.32 && y - rise >= 0, `${at}: rises ${rise} of ${h}`);
    }
  }
});

test('test/coin.json, which the Watch’s coin is held to, is current', () => {
  assert.equal(readFileSync(new URL('./coin.json', import.meta.url), 'utf8'), goldenCoin(), 'npm run golden');
});
