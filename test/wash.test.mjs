// The light on the ground (src/core/wash.js): its pictures, what is true of them by the way they are made, and that words read on it.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { GROUND } from '../src/core/ground.js';
import { APART, CYCLES, ECHO, HEM, LIVELY, LONG, LOOKS, PARTS, PERIOD, SIZES, colourAt, coloursAlong, footAt, footFall, hemAt, patchesAt, pointOf, topAt, topFall } from '../src/core/wash.js';
import { KEPT, names, picture } from '../tools/wash.mjs';

const near = (a, b, by = 1e-9) => Math.abs(a - b) <= by;
const parse = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).map(Number));
const mix = (c, a, ground) => c.map((v, i) => v * a + ground[i] * (1 - a));
const light = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('a picture is the same again after one period, so it can drift for ever', () => {
  for (const look of Object.keys(LOOKS)) {
    for (const part of Object.keys(PARTS)) {
      for (let i = 0; i < 40; i++) {
        const [x, y] = [(i / 40) / LONG, ((i * 7) % 40) / 40];
        const [a, b] = [pointOf(look, part, x, y), pointOf(look, part, x + PERIOD / LONG, y)];
        for (const n of [0, 1, 2, 3]) assert.ok(near(a[n], b[n], 1e-6), `${look} ${part} at ${x}, ${y}: ${a} then ${b}`);
      }
    }
  }
  // and is drawn one screen longer than that, which is all a screen ever shows of it
  assert.equal(LONG, PERIOD + 1);
});

test('above a fifth of the way down, the top’s wash is one fall of light under a row of colours, and the patches are not there', () => {
  for (const veil of [0, 0.12]) {
    for (let i = 0; i <= 50; i++) {
      const [u, v] = [(i * 0.137) % 1, (APART * i) / 50];
      const at = topAt(u, v, veil);
      assert.ok(near(at.a, topFall(v, veil)), `the top at ${u}, ${v}`);
      assert.ok(near(at.s, CYCLES * u), `its colour at ${u}, ${v}`);
      assert.equal(patchesAt(u, v).a, 0);
    }
  }
  // lower down its edge hangs in waves, and how strong it is depends on where along it
  const low = Array.from({ length: 40 }, (_, i) => topAt(i / 40, 0.5).a);
  assert.ok(Math.max(...low) - Math.min(...low) > 0.03);
  // every page's own top edge is above that (ui/page.js: the status bar, the buttons and ten points), on every shape the app is drawn at
  for (const [h, edge] of [[852, 59 + 14 + 54 + 10], [393, 14 + 54 + 10], [678, 14 + 54 + 10], [466, 14 + 54 + 10], [951, 84 + 14 + 54 + 10], [669, 14 + 54 + 10]]) assert.ok(edge / h <= APART, `${edge} of ${h}`);
});

test('the foot’s wash is the same all the way along but for its colour, half a turn from the top’s', () => {
  for (let i = 0; i <= 40; i++) {
    const [u, v] = [(i * 0.211) % 1, 0.6 + (0.4 * i) / 40];
    assert.ok(near(footAt(u, v).a, footFall(v)));
    assert.ok(near(footAt(u, v).s, CYCLES * u + 0.5));
  }
  assert.equal(footFall(1), 1);
  assert.equal(footFall(1 - ECHO.hem), 0);
});

test('each picture holds the whole of its wash: nothing is cut off at its edge', () => {
  const most = Math.max(...Array.from({ length: 400 }, (_, i) => hemAt(i / 400)));
  const least = Math.min(...Array.from({ length: 400 }, (_, i) => hemAt(i / 400)));
  assert.ok(most + 0.014 < PARTS.top.top + PARTS.top.tall, `the top's edge hangs as low as ${most}`);
  assert.ok(least > APART + 0.2 && Math.abs((most + least) / 2 - HEM) < 0.03, `its edge is from ${least} to ${most}`);
  assert.ok(1 - ECHO.hem >= PARTS.foot.top);
  assert.ok(near(PARTS.foot.top + PARTS.foot.tall, 1));
  assert.ok(near(PARTS.patches.top, APART) && near(PARTS.patches.top + PARTS.patches.tall, PARTS.top.tall));
  for (const look of Object.keys(LOOKS)) {
    for (let i = 0; i < 200; i++) {
      assert.equal(pointOf(look, 'top', i / 200, 1)[3], 0);
      assert.equal(pointOf(look, 'patches', i / 200, 1)[3], 0);
      assert.equal(pointOf(look, 'patches', i / 200, 0)[3], 0);
      assert.equal(pointOf(look, 'foot', i / 200, 0)[3], 0);
    }
  }
  for (const part of Object.values(PARTS)) assert.ok(part.rest >= 0 && part.rest < 1 && part.seconds >= 60);
  // the top's goes one way and what is inside it and under it the other
  assert.ok(PARTS.top.left && !PARTS.patches.left && !PARTS.foot.left);
  assert.ok(LIVELY > 1.5 && LIVELY < 4);
});

test('a row of the colours is the picture’s own, wherever the wash is the same all the way along', () => {
  for (const look of Object.keys(LOOKS)) {
    for (const [part, turned, y] of [['top', 0, 0.1], ['foot', 0.5, 0.9]]) {
      const row = coloursAlong(look, turned);
      assert.equal(row[0][0], 0);
      assert.equal(row[row.length - 1][0], 1);
      for (let i = 1; i < row.length; i++) assert.ok(row[i][0] > row[i - 1][0], `${look} ${part}: ${row.map((r) => r[0])}`);
      const at = (x) => { const i = Math.max(1, row.findIndex((r) => r[0] >= x)); const [a, b] = [row[i - 1], row[i]]; const t = (x - a[0]) / (b[0] - a[0]); return parse(a[1]).map((v, n) => v + (parse(b[1])[n] - v) * t); };
      for (let i = 0; i <= 200; i++) {
        const x = i / 200;
        const drawn = at(x);
        const kept = pointOf(look, part, x, y);
        for (const n of [0, 1, 2]) assert.ok(Math.abs(drawn[n] - kept[n]) <= 1.01, `${look} ${part} at ${x}: ${drawn} and ${kept}`);
      }
    }
  }
});

test('a word that explains reads on the wash at its strongest: 4.5:1 on the ground and on a panel, in light and dark', () => {
  const code = readFileSync('src/ui/theme.js', 'utf8').replaceAll('LIME', "'#D7F24A'");
  for (const [name, look] of [['LIGHT', 'light'], ['DARK', 'dark']]) {
    const theme = code.slice(code.indexOf(`const ${name} = {`), code.indexOf('};', code.indexOf(`const ${name} = {`)));
    const bg = parse(theme.match(/bg: '(#\w+)'/)[1]);
    const soft = parse(theme.match(/soft: '(#\w+)'/)[1]);
    const ink = parse(theme.match(/ink: '(#\w+)'/)[1]);
    const you = parse(theme.match(/you: '(#\w+)'/)[1]);
    const panel = parse(theme.match(/panel: '(rgba\([^)]+\))'/)[1]);
    const [, colour, strength] = theme.match(/lines: \['(#\w+)', ([\d.]+)\]/);
    assert.deepEqual(parse(LOOKS[look].ground), bg, `${look}: the wash is made for the theme's own ground`);
    let least = { ground: 99, panel: 99, line: 99 };
    // every colour it passes through, and every place between two of them
    for (let i = 0; i < 240; i++) {
      const full = colourAt(look, i / 240);
      least = { ground: Math.min(least.ground, contrast(soft, full)), panel: Math.min(least.panel, contrast(soft, mix(panel.slice(0, 3), panel[3], full))), line: Math.min(least.line, contrast(soft, mix(parse(colour), Number(strength), full))) };
      assert.ok(contrast(ink, full) >= 7 && contrast(you, full) >= 4.5);
      // the wash is never past the ground on its other side: what is under a weaker wash is between the two
      assert.ok(look === 'dark' ? light(full) > light(bg) : light(full) < light(bg));
    }
    assert.ok(least.ground >= 4.5, `${look}: ${least.ground.toFixed(2)}:1 on the ground`);
    assert.ok(least.panel >= 4.5, `${look}: ${least.panel.toFixed(2)}:1 on a panel`);
    // and where a hairline of a letter lies on one of the fine lines over it: 4:1, as it was under the lights
    assert.ok(least.line >= 4, `${look}: ${least.line.toFixed(2)}:1 on a line`);
    // it is a wash, not a tint of the whole page: as strong as that rule lets it be, within a twentieth
    assert.ok(Math.min(least.panel, least.line / 4 * 4.5) < 4.75, `${look}: it could be stronger (${least.panel.toFixed(2)}, ${least.line.toFixed(2)})`);
    // nowhere stronger than its colours: no point of any picture is past 1
    for (const part of Object.keys(PARTS)) for (let i = 0; i < 300; i++) { const a = pointOf(look, part, (i * 0.618) % 1, (i * 0.377) % 1)[3]; assert.ok(a >= 0 && a <= 1); }
  }
  // the fine lines' echo at the foot is under the foot's wash, which is fainter than the top's
  assert.ok(LOOKS.light.foot < 1 && LOOKS.dark.foot < 1 && GROUND.echo < 1);
  // with Increase Contrast there is neither
  assert.match(code, /const more = \{ plain: true, lines: null, glass: null \}/);
  assert.match(readFileSync('src/ui/ground.js', 'utf8'), /export const Wash = memo\(function Wash\(\{ w, h, quiet \}\) \{\n  const C = useColours\(\);\n  if \(C\.plain/);
});

test('the pictures kept are the ones the numbers make, for the app and for the website', () => {
  const app = readFileSync('src/ui/ground.js', 'utf8');
  for (const { look, part, file } of names()) {
    // small enough for iPhone to keep ready once it has been read (React Native keeps pictures of up to 2 MB as drawn)
    assert.ok(SIZES[part][0] * SIZES[part][1] * 4 < 2 * 1024 * 1024);
    for (const [dir, small] of KEPT) {
      const made = picture(look, part, small);
      assert.deepEqual([made.readUInt32BE(16), made.readUInt32BE(20)], SIZES[part].map((n) => n / small));
      const at = new URL(`${dir}/${file}`, new URL('../tools/', import.meta.url)).pathname;
      assert.ok(existsSync(at), `${at} is not there: node tools/wash.mjs`);
      assert.ok(readFileSync(at).equals(made), `${at} is not what the numbers make: node tools/wash.mjs`);
    }
    assert.ok(app.includes(`require('../../assets/ground/${file}')`), `the app doesn't show ${file}`);
  }
});

test('the app moves it one way everywhere: one clock a picture, still with Reduce Motion and in a photograph', () => {
  const app = readFileSync('src/ui/ground.js', 'utf8');
  // nothing is drawn again as it moves: iPhone slides the pictures itself
  assert.match(app, /useNativeDriver: NATIVE/);
  assert.doesNotMatch(app, /useNativeDriver: false|setInterval|requestAnimationFrame/);
  // React Native stops a value's animation when the last view moved by it goes, and its own loop never says it was stopped: so each
  // turn is an animation of its own that says how it ended, and whatever shows the light next sets a stopped picture going again
  assert.doesNotMatch(app, /Animated\.loop/);
  assert.match(app, /if \(!finished\) \{ going\[n\] = false; return; \}/);
  assert.match(app, /useEffect\(\(\) => \{ wake\(\); \}, \[\]\);/);
  assert.match(app, /const to = previewScreen && !previewGround \? null : reduce \? null : \(previewGround \|\| \(lively \? 'lively' : 'calm'\)\);/);
  // livelier while a match is on, and only then (App.js)
  const pages = readFileSync('src/App.js', 'utf8');
  assert.match(pages, /const id = match && !isOver\(match\) \? match\.id : null;[\s\S]*useGroundPace\(!!id\);/);
  // it lies once under the pages, under a sheet's, and in whatever covers a page while it comes in
  assert.equal(pages.match(/<Lit /g).length, 3);
  // and no page lays lights of its own any more
  assert.doesNotMatch(readFileSync('src/ui/theme.js', 'utf8'), /lights:/);
});
