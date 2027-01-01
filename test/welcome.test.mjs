// The app's first screen and making an account from it (src/core/welcome.js, src/screens/Welcome.js, Join.js, src/legal.js).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { asksFor, CHAIR, chairOn } from '../src/core/welcome.js';
import { shapeFor } from '../src/ui/shape.js';
import { written } from '../tools/legal.mjs';

const of = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the Terms and the Privacy Policy agreed to in the app are the website’s, word for word (npm run legal)', () => {
  assert.equal(of('src/legal.js'), written());
  assert.match(written(), /You must be 13 or over/);
});

test('it is asked of whoever has no account and hasn’t said Not Now, and never over a match being played', () => {
  assert.equal(asksFor({ signedIn: false, welcomed: false }, false), true);
  assert.equal(asksFor({ signedIn: true, welcomed: true }, false), false);
  assert.equal(asksFor({ signedIn: false, welcomed: true }, false), false);
  assert.equal(asksFor({ signedIn: false, welcomed: false }, true), false);
});

test('there is always a way on without an account, as the App Store asks (5.1.1(v))', () => {
  const page = of('src/screens/Welcome.js');
  assert.match(page, /onPress=\{onLater\}[^]*?Not Now/);
  assert.match(page, /onLater=\{onLater \|\| skip\}/);
  assert.doesNotMatch(page, /disabled=\{!!busy\} onPress=\{onLater\}/);
  // and an account made can be deleted in the app, as it asks too
  assert.match(of('src/screens/Account.js'), /Delete Account/);
});

test('the photograph covers the whole of every screen, sharp to its edges, and the back of the chair is always on it', () => {
  const screens = { iphone: [393, 852, [59, 0, 34, 0]], large: [440, 956, [62, 0, 34, 0]], small: [320, 568, [20, 0, 0, 0]], sideways: [852, 393, [0, 59, 21, 59]], closed: [466, 678, [0, 84, 21, 0]], low: [678, 466, [0, 84, 21, 0]], tall: [669, 951, [84, 0, 34, 0]], open: [951, 669, [0, 84, 21, 0]] };
  for (const [name, [w, h, [top, right, bottom, left]]] of Object.entries(screens)) {
    const shape = shapeFor(w, h, { top, right, bottom, left });
    for (const words of [300, 380, 450, 520, 900]) {
      const on = chairOn(shape, words);
      const of = shape.side ? CHAIR.wide : CHAIR.tall;
      assert.ok(on.left <= 0.5 && on.left + on.width >= w - 0.5 && on.top <= 0.5 && on.top + on.height >= h - 0.5, `${name}, ${words}: uncovered`);
      assert.ok(Math.abs(on.width / on.height - of.ratio) < 0.001, `${name}: out of shape`);
      const back = on.top + on.height * of.top;
      assert.ok(back >= (shape.side ? 20 : top), `${name}, ${words}: the chair’s back is off the top, at ${back}`);
      if (shape.side) assert.ok(on.left + on.width * of.middle < shape.mid, `${name}: the chair is under the words`);
    }
  }
});

test('the photographs are the shape they are laid out as, and the ones out of focus are the same shape as the sharp ones', () => {
  // a WebP's own width and height, whichever of its kinds it is
  const size = (file) => {
    const b = readFileSync(new URL(`../assets/welcome/${file}.webp`, import.meta.url));
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    assert.equal(kind, 'VP8X');
    return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  };
  for (const [file, of] of [['chair', CHAIR.tall], ['chair-wide', CHAIR.wide]]) {
    for (const [w, h] of [size(file), size(`${file}-soft`)]) assert.ok(Math.abs(w / h - of.ratio) < 0.004, `${file}: ${w} by ${h}`);
  }
});

test('nothing on it fades into a colour, and it is dark enough for its words wherever they lie on the photograph', () => {
  const page = of('src/screens/Welcome.js');
  assert.doesNotMatch(page, /LinearGradient/);
  const [shade, more] = ['SHADE', 'MORE'].map((name) => Number(new RegExp(`const ${name} = ([\\d.]+)`).exec(page)[1]));
  assert.ok(shade <= 0.55, 'the chair and the court are still to be seen through it');
  const light = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  const dark = [0x0b, 0x10, 0x0d];
  const over = (rgb, at) => rgb.map((v, i) => v * (1 - at) + dark[i] * at);
  const ratio = (ink, under) => (light(ink) + 0.05) / (light(under) + 0.05);
  const words = (under) => under.map((v) => 255 * 0.88 + v * 0.12);
  // the court under them, the sky behind them at the largest text, and the white tape along the net beside the chair, out of focus
  for (const [what, rgb] of [['court', [126, 138, 88]], ['sky', [172, 166, 184]], ['tape', [176, 168, 146]]]) {
    const under = over(rgb, shade);
    assert.ok(ratio(words(under), under) >= 4.5, `its small words on the ${what}: ${ratio(words(under), under).toFixed(2)} to 1`);
    const trouble = /const TROUBLE = '#(\w{6})'/.exec(page)[1].match(/../g).map((v) => parseInt(v, 16));
    assert.ok(ratio(trouble, under) >= 4.5, `what went wrong, on the ${what}: ${ratio(trouble, under).toFixed(2)} to 1`);
    assert.ok(ratio(words(over(rgb, more)), over(rgb, more)) >= 7, `with Increase Contrast, on the ${what}`);
  }
});

test('Your Account is the same screen while nobody is signed in, and Not Now is the way back from it', () => {
  assert.match(of('src/screens/Account.js'), /return <Welcome go=\{go\} onLater=\{back\} \/>/);
});
