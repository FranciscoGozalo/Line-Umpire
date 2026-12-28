// The fine lines on the ground (src/core/ground.js): a ball's seam across the top of a page, echoed at its foot.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GROUND, ballOn, boxOf, echoOf, groundLines, linePath, measure, seam } from '../src/core/ground.js';

// every shape the app is drawn at (tools/preview.mjs), and a wide page of the website's
const SHAPES = [[393, 852], [852, 393], [466, 678], [678, 466], [669, 951], [951, 669], [1440, 900]];

test('the seam lies on the ball, and closes', () => {
  for (let i = 0; i <= 360; i++) {
    const p = seam((i / 360) * 2 * Math.PI);
    assert.ok(Math.abs(Math.hypot(...p) - 1) < 1e-9);
  }
  for (const n of [0, 1, 2]) assert.ok(Math.abs(seam(0)[n] - seam(2 * Math.PI)[n]) < 1e-9);
});

test('the ball is the same ball on every shape: sized by the screen, never past the widest iPhone Duo', () => {
  assert.equal(measure(393, 852), 393);
  assert.equal(measure(951, 669), 669 * 0.62);
  assert.equal(measure(1440, 900), 558);
  assert.equal(measure(2560, 1440), 560);
  assert.equal(measure(320, 400), 300);
});

test('lines are drawn at every shape: on the ball, on the screen, the seam strongest', () => {
  for (const [w, h] of SHAPES) {
    const lines = groundLines(w, h);
    const { cx, cy, r } = ballOn(w, h);
    assert.ok(lines.length >= 2 * GROUND.beside + 2, `${w} by ${h}: ${lines.length} lines`);
    assert.ok(lines.length < 80, `${w} by ${h}: ${lines.length} lines is more than a page needs`);
    for (const l of lines) {
      assert.ok(l.strength > 0 && l.strength <= 1);
      assert.ok(l.points.length > 2);
      for (const [x, y] of l.points) {
        assert.ok(x > -25 && x < w + 25 && y > -25 && y < h + 25, `${w} by ${h}: a point at ${x}, ${y}`);
        assert.ok(Math.hypot(x - cx, y - cy) <= r + 0.2, `${w} by ${h}: a point off the ball`);
      }
    }
    assert.equal(Math.max(...lines.map((l) => l.strength)), 1);
    assert.equal(Math.min(...lines.map((l) => l.strength)), GROUND.least);
    // they sweep across the top: on an upright iPhone from one edge to the other, and never below the ball's lowest point
    const all = boxOf(lines.flatMap((l) => l.points));
    assert.ok(all[3] <= cy + r + 0.2 && all[3] < h * 0.75, `${w} by ${h}: the lines come down to ${all[3]}`);
    assert.ok(all[2] >= w - 1, `${w} by ${h}: the lines stop short of the right edge`);
    if (w < 500) assert.ok(all[0] <= 1, `${w} by ${h}: the lines stop short of the left edge`);
  }
});

test('the echo is the same lines turned over, fainter', () => {
  const [w, h] = [393, 852];
  const top = groundLines(w, h);
  const echo = echoOf(top, w, h);
  assert.equal(echo.length, top.length);
  for (const [i, l] of echo.entries()) {
    assert.equal(l.strength, Math.round(top[i].strength * GROUND.echo * 1000) / 1000);
    assert.deepEqual(l.points[0], [Math.round((w - top[i].points[0][0]) * 10) / 10, Math.round((h - top[i].points[0][1]) * 10) / 10]);
  }
  // the top's and the echo's keep to their own ends of an upright page
  assert.ok(boxOf(top.flatMap((l) => l.points))[3] < h / 2);
  assert.ok(boxOf(echo.flatMap((l) => l.points))[1] > h / 2);
});

test('a line is one path through its points, with no corners', () => {
  const d = linePath([[0, 0], [10, 4], [20, 6], [30, 6]]);
  assert.equal(d, 'M0 0Q10 4 15 5Q20 6 25 6L30 6');
  for (const l of groundLines(393, 852)) assert.match(linePath(l.points), /^M-?[\d.]+ -?[\d.]+(Q-?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+)+L-?[\d.]+ -?[\d.]+$/);
});

// WCAG's contrast of a colour laid on another
const parse = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).map(Number));
const mix = (c, a, ground) => c.map((v, i) => v * a + ground[i] * (1 - a));
const light = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('a word that explains still reads where it lies on the strongest line', () => {
  const code = readFileSync('src/ui/theme.js', 'utf8').replaceAll('LIME', "'#D7F24A'");
  for (const name of ['LIGHT', 'DARK']) {
    const theme = code.slice(code.indexOf(`const ${name} = {`), code.indexOf('};', code.indexOf(`const ${name} = {`)));
    const bg = parse(theme.match(/bg: '(#\w+)'/)[1]);
    const soft = parse(theme.match(/soft: '(#\w+)'/)[1]);
    const [, colour, strength] = theme.match(/lines: \['(#\w+)', ([\d.]+)\]/);
    const lights = [...theme.match(/lights: \[(.+)\],/)[1].matchAll(/\['(#\w+)', ([\d.]+)\]/g)].map((m) => [parse(m[1]), Number(m[2])]);
    // on the plain ground, where nearly every such word lies: 4.5:1
    const plain = contrast(soft, mix(parse(colour), Number(strength), bg));
    assert.ok(plain >= 4.5, `${name}: ${plain.toFixed(2)}:1 on the plain ground`);
    // and under a light at the most a word can meet of it (0.7 of its strongest, clear of the corners the system keeps), where
    // only a hairline of each letter is ever on a line: 4:1
    for (const [lamp, at] of [lights[0], lights[1]]) {
      const lit = mix(lamp, at * 0.7, bg);
      const under = contrast(soft, mix(parse(colour), Number(strength) * (lamp === lights[1][0] ? GROUND.echo : 1), lit));
      assert.ok(under >= 4, `${name}: ${under.toFixed(2)}:1 under a light`);
    }
  }
  // with Increase Contrast there are no lines at all
  assert.match(code, /const more = \{ plain: true, lights: \[\], lines: null, glass: null \}/);
});
