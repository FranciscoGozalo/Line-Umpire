// The photographs behind a reel (src/core/photographs.js): one even layer, and every word read over any of them, in any colour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { COLOURS, contrast, hueOf, inkOf, lookOf } from '../src/core/looks.js';
import { BACKGROUNDS, PHOTOGRAPHS, PLAIN, backgroundOf } from '../src/core/photographs.js';
import { OVER, inColour, shadeOf, soften } from '../studio/photograph.js';
import { written } from '../tools/photographs.mjs';

const root = new URL('..', import.meta.url).pathname;
const looks = [lookOf('pride'), ...COLOURS.filter((c) => c.id !== 'any').map((c) => lookOf(c.id)), ...Array.from({ length: 24 }, (_, i) => lookOf('any', i * 15))];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

test('each photograph is there, and the app has them as they are', () => {
  for (const { id } of PHOTOGRAPHS) {
    const file = readFileSync(join(root, `assets/photographs/${id}.jpg`));
    assert.equal(file.readUInt16BE(0), 0xffd8, id);
    let at = 2;
    while (![0xffc0, 0xffc2].includes(file.readUInt16BE(at))) at += 2 + file.readUInt16BE(at + 2);
    assert.deepEqual([file.readUInt16BE(at + 7), file.readUInt16BE(at + 5)], [540, 960], id);
  }
  assert.equal(readdirSync(join(root, 'assets/photographs')).length, PHOTOGRAPHS.length);
  assert.ok(existsSync(join(root, 'src/studio/photographs.js')));
  assert.equal(readFileSync(join(root, 'src/studio/photographs.js'), 'utf8'), written(), 'npm run photographs');
});

test('a reel has the first until somebody chooses, and one no longer there gives way to it', () => {
  assert.deepEqual([undefined, 'court', 'net', PLAIN.id].map(backgroundOf), ['racquet', 'racquet', 'net', 'plain']);
  assert.equal(new Set(BACKGROUNDS.map((b) => b.name)).size, BACKGROUNDS.length);
});

test('every word is read over any photograph, in any colour: its lightest point holds the smallest at 4.5 to 1', () => {
  const [w, h] = [30, 40];
  // dark, light, mostly dark with a lamp in it, half and half, and every value there is
  const pictures = [() => 12, () => 255, (i) => (i < 60 ? 255 : 20), (i) => (i % w < w / 2 ? 240 : 40), (i) => (i * 7) % 256];
  for (const of of pictures) {
    const pixels = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) { pixels.fill(of(i), i * 4, i * 4 + 3); pixels[i * 4 + 3] = 255; }
    const light = soften(pixels, w, h);
    for (let i = 0; i < pixels.length; i++) assert.ok(i % 4 === 3 ? pixels[i] === 255 : pixels[i] <= light);
    for (const look of looks) {
      const print = inColour(pixels, light, look);
      const shade = shadeOf(print.light, look);
      assert.ok(shade >= 0.24 && shade < 0.85, `${look.id}: ${shade}`);
      const there = new Set();
      for (let i = 0; i < print.pixels.length; i += 4) there.add(print.pixels.slice(i, i + 3).join());
      for (const one of [print.light, ...[...there].map((c) => c.split(',').map(Number))]) {
        const ground = rgb(look.flat).map((v, i) => one[i] * (1 - shade) + v * shade);
        const soft = ground.map((v) => 255 * 0.8 + v * 0.2);
        for (const ink of [rgb(OVER.dim), soft, ...(look.stripes || [look.accent]).map(rgb)]) assert.ok(contrast(ink, ground) >= 4.5, `${look.id} ${look.accent}: ${contrast(ink, ground).toFixed(2)}`);
      }
    }
  }
  assert.match(OVER.soft, /0\.8\)$/);
});

// Francisco, 27 December 2026: "The background, i would like its colour to follow the selected one"
test('a photograph is printed in the colour chosen, with every light and shadow it had', () => {
  const grey = Uint8ClampedArray.from(Array.from({ length: 256 }, (_, v) => [v, v, v, 255]).flat());
  const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  for (const look of looks.filter((l) => !l.stripes)) {
    const { pixels, light } = inColour(grey, 255, look);
    const ink = inkOf(look);
    assert.deepEqual([...light], ink[255]);
    for (let v = 1; v < 256; v++) {
      assert.deepEqual([...pixels.slice(v * 4, v * 4 + 4)], [...ink[v], 255]);
      // lighter than the grey before it, to within a screen's rounding
      assert.ok(contrast(ink[v], [0, 0, 0]) > contrast(ink[v - 1], [0, 0, 0]) - 0.05, `${look.accent} ${v}`);
      // as light as the grey was
      assert.ok(contrast(ink[v], [v, v, v]) < 1.2, `${look.accent} ${v}: ${contrast(ink[v], [v, v, v])}`);
    }
    // its middle is of the look's family: no further round than the look's own ground goes
    assert.ok(apart(hueOf(ink[128]), hueOf(look.accent)) < 45, `${look.accent}: ${hueOf(ink[128])}`);
    assert.ok(Math.max(...ink[128]) - Math.min(...ink[128]) > 40, look.accent);
  }
  // Pride leaves a photograph its own colours
  assert.equal(inkOf(lookOf('pride')), null);
  assert.equal(inColour(grey, 255, lookOf('pride')).pixels, grey);
});
