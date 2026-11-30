/* The looks (src/ui/looks.js): the one shipped and the three being mocked. Each must be complete, so a screen never
   reads a colour a look lacks, and its words must read where they sit. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, lookFor } from '../src/ui/looks.js';

const hex = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const rgb = (c, under) => {
  const m = /rgba?\(([^)]*)\)/.exec(c);
  if (!m) return hex(c);
  const [r, g, b, a = 1] = m[1].split(',').map(Number);
  return [r, g, b].map((v, i) => v * a + under[i] * (1 - a));
};
const lum = (c) => {
  const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (fg, bg) => { const B = hex(bg); const F = rgb(fg, B); const a = lum(F); const b = lum(B); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
const keys = (o) => Object.keys(o).sort();
const OWN = ['a', 'b', 'c'];

test('the shipped look is the one used when none is asked for', () => {
  assert.equal(lookFor(undefined).id, 'release');
  assert.equal(lookFor('').id, 'release');
  assert.equal(lookFor('nonsense').id, 'release');
  assert.equal(lookFor(' B ').id, 'b');
});

test('every look has every colour the shipped one has', () => {
  const R = LOOKS.release;
  for (const id of OWN) {
    const L = LOOKS[id];
    for (const part of ['brand', 'light', 'dark', 'court', 'feature']) assert.deepEqual(keys(L[part]), keys(R[part]), `${id} ${part}`);
    assert.deepEqual(keys(L.court.dot), keys(R.court.dot), `${id} court.dot`);
    for (const s of ['light', 'dark']) {
      assert.deepEqual(keys(L.lit[s]), keys(R.lit[s]), `${id} lit.${s}`);
      assert.ok(L.ground[s].lights.length > 0 && L.ground[s].line && L.ground[s].arc, `${id} ground.${s}`);
    }
    assert.ok(['fence', 'scale', 'flight'].includes(L.ground.motif), `${id} has a motif of its own`);
    assert.ok(L.icon, `${id} has an icon idea`);
  }
});

test('no look of its own is The Tennis Broker’s green and lime', () => {
  for (const id of OWN) {
    const { green, lime } = LOOKS[id].brand;
    assert.notEqual(green.toUpperCase(), '#2F6B4F', id);
    assert.notEqual(lime.toUpperCase(), '#D7F24A', id);
    assert.notEqual(LOOKS[id].light.bg.toUpperCase(), '#F7F7F3', id);
    assert.notEqual(LOOKS[id].dark.bg.toUpperCase(), '#0F1512', id);
  }
});

test('words read at 4.5:1 where they sit, in every look of its own, light and dark', () => {
  for (const id of OWN) {
    const L = LOOKS[id];
    for (const s of ['light', 'dark']) {
      const C = L[s];
      const at = `${id} ${s}`;
      for (const ground of [C.bg, C.card]) {
        for (const ink of ['ink', 'dim', 'greenInk', 'out', 'in', 'close', 'dangerInk']) {
          assert.ok(ratio(C[ink], ground) >= 4.5, `${at}: ${ink} ${C[ink]} on ${ground} is ${ratio(C[ink], ground).toFixed(2)}`);
        }
      }
      // the main button's words, the chosen segment's, and the words on the accent
      assert.ok(ratio(C.onGreen, C.green) >= 4.5, `${at}: the main button`);
      assert.ok(ratio(L.brand.limeInk, L.brand.lime) >= 4.5, `${at}: words on the accent`);
      // the hero card: its words at its lightest (the top) and its plain colour
      for (const card of [L.lit[s].top, L.feature.green]) {
        for (const k of ['ink', 'dim', 'caps', 'lime', 'in', 'close']) assert.ok(ratio(L.feature[k], card) >= 4.5, `${at}: hero ${k} on ${card}`);
        // OUT on the hero is large and heavy: 3:1, as large words need
        assert.ok(ratio(L.feature.out, card) >= 3, `${at}: hero out on ${card}`);
      }
    }
  }
});

test('the calls stand apart on the court drawn from above', () => {
  for (const id of OWN) {
    const { surface, dot } = LOOKS[id].court;
    // every dot has a dark edge too (ui/plan.js); in and too close must also stand out by lightness alone
    assert.ok(ratio(dot.in, surface) >= 3, `${id}: in`);
    assert.ok(ratio(dot.close, surface) >= 3, `${id}: too close`);
    assert.ok(ratio(dot.out, surface) >= 2.5, `${id}: out`);
  }
});
