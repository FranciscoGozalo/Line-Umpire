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
  assert.match(page, /onPress=\{skip\}[^]*?Not Now/);
  assert.doesNotMatch(page, /disabled=\{!!busy\} onPress=\{skip\}/);
  // and an account made can be deleted in the app, as it asks too
  assert.match(of('src/screens/Account.js'), /Delete Account/);
});

test('the photograph covers its part of every screen, and the whole of the chair stands on it', () => {
  const screens = { iphone: [393, 852, [59, 0, 34, 0]], large: [440, 956, [62, 0, 34, 0]], small: [320, 568, [20, 0, 0, 0]], sideways: [852, 393, [0, 59, 21, 59]], closed: [466, 678, [0, 84, 21, 0]], low: [678, 466, [0, 84, 21, 0]], tall: [669, 951, [84, 0, 34, 0]], open: [951, 669, [0, 84, 21, 0]] };
  for (const [name, [w, h, [top, right, bottom, left]]] of Object.entries(screens)) {
    const shape = shapeFor(w, h, { top, right, bottom, left });
    for (const words of [300, 380, 520, 900]) {
      const on = chairOn(shape, words);
      const [wide, tall] = shape.side ? [shape.mid, h] : [w, on.solid];
      assert.ok(on.left <= 0.5 && on.left + on.width >= wide - 0.5 && on.top <= 0.5 && on.top + on.height >= tall - 0.5, `${name}, ${words}: uncovered`);
      assert.ok(Math.abs(on.width / on.height - CHAIR.ratio) < 0.001, `${name}: out of shape`);
      if (!shape.side) assert.ok(on.solid <= Math.max(0, h - words) + 26.5, `${name}, ${words}: words over the bare photograph`);
      const back = on.top + on.height * CHAIR.top;
      assert.ok(back >= (shape.side ? -1 : top), `${name}, ${words}: the chair’s back is off the top, at ${back}`);
    }
  }
});
