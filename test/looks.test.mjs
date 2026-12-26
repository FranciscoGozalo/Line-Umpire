// A reel's colours (src/core/looks.js): in any of them every word can be read, and the two sides told apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEHIND, COLOURS, LIME, PRIDE, anyColour, behindOf, colour, colourOf, contrast, hueOf, lookOf } from '../src/core/looks.js';
import { C, H, PAD, W, groundAt } from '../studio/draw.js';
import { amounts, chalk, lit, moves, strengths, strokes } from '../studio/motion.js';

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

test('what moves behind the reel is light enough to be seen, and never so light that a word is lost', () => {
  assert.deepEqual([behindOf(undefined), behindOf('silk'), behindOf('lights'), behindOf('still'), moves('still')], ['court', 'court', 'court', 'still', false]);
  const turns = [0, 5.2, 11, 17.4, 24, 31];
  const when = { turns, hits: strokes(turns, 34.6) };
  // a stroke as every page turns, and none hurried
  for (const at of turns) assert.ok(when.hits.includes(at));
  when.hits.slice(1).forEach((at, i) => assert.ok(at - when.hits[i] > 1.4 && at - when.hits[i] < 3.4));
  for (const { id } of BEHIND.filter((b) => moves(b.id))) {
    const most = [0, 0, 0];
    const change = [];
    let before = null;
    for (let t = 0; t < 34; t += 0.5) {
      const now = amounts(id, t, when).map((x) => Float32Array.from(x));
      now.forEach((x, n) => { for (const v of x) { assert.ok(v >= 0 && v <= 1.0001, `${id} at ${t}`); if (v > most[n]) most[n] = v; } });
      if (before) change.push(now.reduce((sum, x, n) => sum + x.reduce((a, v, i) => a + Math.abs(v - before[n][i]), 0) / x.length, 0));
      before = now;
    }
    // Court has no ball in it; what else there is, is seen
    assert.ok(Math.min(...most.slice(id === 'court' ? 1 : 0)) > 0.4, `${id}: ${most.map((v) => v.toFixed(2))}`);
    assert.ok(Math.min(...change) > 0.002, `${id} is never still: ${Math.min(...change).toFixed(4)}`);
  }
  // one of the three covers another, so the lightest a place can be is the lightest of them alone
  for (const look of all) {
    const flat = rgb(look.flat);
    const [near, deep, lines] = strengths(look);
    const spots = [...Array.from({ length: 21 }, (_, i) => [lit(look, i / 20), near]), [look.lights[1][0].split(',').map(Number), deep], [chalk(look), lines]];
    for (const [to, a] of spots) {
      const at = flat.map((v, i) => v + (to[i] - v) * a);
      for (const ink of [rgb(look.dim), over(0.64, at), ...(look.stripes || [look.accent]).map(rgb)]) assert.ok(contrast(ink, at) >= 4.5, `${look.id} ${look.accent}: ${contrast(ink, at).toFixed(2)}`);
      assert.ok(contrast(at, flat) > 1.2, `${look.id} ${look.accent} is seen: ${contrast(at, flat).toFixed(2)}`);
    }
  }
});
