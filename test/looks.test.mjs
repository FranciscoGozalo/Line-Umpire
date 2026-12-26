// A reel's colours (src/core/looks.js): in any of them every word can be read, and the two sides told apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COLOURS, LIME, PRIDE, anyColour, colour, colourOf, contrast, hueOf, lookOf } from '../src/core/looks.js';
import { C, H, PAD, W, groundAt } from '../studio/draw.js';

const HUES = Array.from({ length: 24 }, (_, i) => i * 15);
const all = [lookOf('pride'), ...COLOURS.filter((c) => c.id !== 'any').map((c) => lookOf(c.id)), ...HUES.map((h) => lookOf('any', h))];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const over = (alpha, ground) => ground.map((v) => 255 * alpha + v * (1 - alpha));

test('Lime is Umpire’s own, as it was', () => {
  assert.equal(lookOf('lime'), LIME);
  assert.equal(lookOf('no longer there'), LIME);
  assert.deepEqual(LIME, { id: 'lime', accent: '#D7F24A', rgb: '215,242,74', stripes: null, flat: '#0F1512', dim: '#A3AEA7', lights: [['215,242,74', 0.3], ['58,132,97', 0.62], ['215,242,74', 0.16]] });
});

test('every word can be read, wherever it stands and however far the lights have drifted', () => {
  for (const look of all) {
    let least = 99;
    for (const ms of [0, 15000, 60000]) for (let y = 110; y <= 1830; y += 40) for (let x = PAD; x <= W - PAD; x += 74) {
      const ground = groundAt(look, x, y, ms);
      const soft = over(0.64, ground); // C.soft
      for (const ink of [rgb(look.dim), soft, ...(look.stripes || [look.accent]).map(rgb)]) least = Math.min(least, contrast(ink, ground));
    }
    assert.ok(least >= 4.5, `${look.id} ${look.accent}: ${least.toFixed(2)}`);
  }
  assert.match(C.soft, /0\.64\)$/);
  assert.equal(H, 1920);
});

test('Pride is not on offer for now, and a reel last made in it goes back to Lime', () => {
  assert.ok(!COLOURS.some((c) => c.id === PRIDE.id));
  assert.deepEqual([colourOf('pride'), colourOf(undefined), colourOf('sky'), colourOf('any')], ['lime', 'lime', 'sky', 'any']);
});

test('your side is never the white of the other', () => {
  for (const look of all) for (const c of look.stripes || [look.accent]) assert.ok(Math.max(...rgb(c)) - Math.min(...rgb(c)) > 70, `${look.id} ${c}`);
});

test('any colour is the hue asked for, as a screen can show it', () => {
  for (const h of HUES) {
    const c = anyColour(h);
    assert.match(c, /^#[0-9A-F]{6}$/);
    assert.ok(Math.abs(((hueOf(c) - h + 540) % 360) - 180) < 4, `${h}: ${c} is ${hueOf(c).toFixed(0)}`);
  }
  assert.equal(colour(1, 0, 0), '#FFFFFF');
  assert.equal(lookOf('any', 120.4), lookOf('any', 120), 'made once');
});
