/* Where a camera step's picture and its words go (src/ui/stage.js). The app can only be tried on an iPhone, so the
   arithmetic is held here: the camera's whole frame, to the screen's edges, with the words clear of the safe areas. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BAR_ROOMY, BAR_SLIM, stageFor } from '../src/ui/stage.js';

const WIDE = 16 / 9;
const near = (a, b, by = 0.01) => Math.abs(a - b) <= by;
// points and safe areas: an iPhone, and an iPhone Duo closed (its own, measured from Francisco's screenshot)
const IPHONE_SIDE = [852, 393, { top: 0, left: 59, right: 59, bottom: 21 }];
const IPHONE_UP = [393, 852, { top: 59, left: 0, right: 0, bottom: 34 }];
const DUO_SIDE = [678, 466, { top: 0, left: 109, right: 25, bottom: 34 }];
const DUO_OTHER_SIDE = [678, 466, { top: 0, left: 25, right: 109, bottom: 34 }];
const DUO_UP = [466, 678, { top: 0, left: 0, right: 84, bottom: 34 }];

test('an iPhone Duo closed, on its side: the picture across the whole screen from its top edge, a bar under it', () => {
  for (const shape of [DUO_SIDE, DUO_OTHER_SIDE]) {
    const [w, h, inset] = shape;
    const f = stageFor(w, h, inset, WIDE);
    assert.equal(f.side, false);
    assert.equal(f.bar, true);
    assert.deepEqual([f.stage.x, f.stage.y, f.stage.w], [0, 0, 678]);
    assert.ok(near(f.stage.h, 678 / WIDE), `the picture is ${f.stage.h} high`);
    // the bar: 16 points from the screen's sides, from the picture's foot to the bottom safe area
    assert.equal(f.panel.x, 16);
    assert.equal(f.panel.w, 678 - 32);
    assert.ok(near(f.panel.y, f.stage.h));
    assert.ok(near(f.panel.y + f.panel.h, h - inset.bottom));
    assert.ok(f.panel.h >= BAR_SLIM, `the bar is ${f.panel.h} high`);
    // what floats over the picture keeps inside the safe areas: clear of the system's pill
    assert.equal(f.over.left, inset.left + 8);
    assert.equal(f.over.right, inset.right + 8);
    assert.equal(f.over.top, 12);
  }
});

test('a bar with the height for it holds three lines of guidance; a slimmer one holds two', () => {
  const [w, h, inset] = DUO_SIDE;
  assert.ok(stageFor(w, h, inset, WIDE).panel.h < BAR_ROOMY);
  const roomy = stageFor(w, h, { ...inset, bottom: 21 }, WIDE);
  assert.equal(roomy.stage.w, 678);
  assert.ok(roomy.panel.h >= BAR_ROOMY, `the bar is ${roomy.panel.h} high`);
});

test('an iPhone on its side: the picture from one screen edge, a panel inside the safe area on the other side', () => {
  const [w, h, inset] = IPHONE_SIDE;
  const f = stageFor(w, h, inset, WIDE);
  assert.equal(f.side, true);
  assert.equal(f.bar, false);
  assert.equal(f.stage.x, 0);
  assert.ok(near(f.stage.w / f.stage.h, WIDE));
  // centred top to bottom
  assert.ok(near(f.stage.y, (h - f.stage.h) / 2));
  // the panel: about 200 points, inside the right safe area, clear of the picture and of the bottom safe area
  assert.equal(f.panel.w, 200);
  assert.equal(f.panel.x + f.panel.w, w - inset.right);
  assert.ok(f.panel.x >= f.stage.x + f.stage.w + 8);
  assert.ok(f.panel.y + f.panel.h <= h - inset.bottom + 0.01);
  // the way back keeps clear of the Dynamic Island, whichever side it is on
  assert.equal(f.over.left, inset.left + 8);
  // larger than the picture the layout before this one gave it (487 by 274)
  assert.ok(f.stage.w >= 570, `the picture is ${f.stage.w} wide`);
});

test('the arrangement that leaves the picture larger is the one taken', () => {
  // on an iPhone on its side a bar would leave a smaller picture than a panel does
  const [w, h, inset] = IPHONE_SIDE;
  const f = stageFor(w, h, inset, WIDE);
  const withBar = (h - inset.bottom - 64) * WIDE;
  assert.ok(f.stage.w > withBar);
  // and on the closed Duo a panel would leave a smaller one than the bar does
  const d = stageFor(...DUO_SIDE, WIDE);
  assert.ok(d.stage.w > 678 - 25 - 200);
});

test('an upright screen: the picture below the top safe area, where it is no smaller, and the words under it', () => {
  const [w, h, inset] = IPHONE_UP;
  const f = stageFor(w, h, inset, WIDE);
  assert.equal(f.side, false);
  assert.equal(f.bar, false);
  assert.deepEqual([f.stage.x, f.stage.y, f.stage.w], [0, 59, 393]);
  assert.ok(f.panel.y >= f.stage.y + f.stage.h);
  // a Duo closed and upright has no top safe area: its picture starts at the screen's top edge
  const d = stageFor(...DUO_UP, WIDE);
  assert.deepEqual([d.stage.x, d.stage.y, d.stage.w], [0, 0, 466]);
  assert.equal(d.over.right, 84 + 8);
});

test('at any shape: the whole frame at its own shape, on the screen, the words clear of it and of the bottom safe area', () => {
  const sizes = [[393, 852], [852, 393], [430, 932], [932, 430], [466, 678], [678, 466], [669, 951], [951, 669], [375, 667], [667, 375], [320, 568], [1024, 768]];
  const sides = [[0, 0], [59, 59], [109, 25], [25, 109], [0, 84], [84, 0]];
  const tops = [[0, 0], [0, 21], [0, 34], [59, 34], [84, 34]];
  let seen = 0;
  for (const [w, h] of sizes) {
    for (const [left, right] of sides) {
      for (const [top, bottom] of tops) {
        for (const aspect of [WIDE, 4 / 3]) {
          const inset = { top, left, right, bottom };
          const f = stageFor(w, h, inset, aspect);
          const at = `${w}x${h} ${JSON.stringify(inset)} ${aspect.toFixed(2)}`;
          const { stage: s, panel: p, over: o } = f;
          for (const v of [s.x, s.y, s.w, s.h, p.x, p.y, p.w, p.h, o.left, o.top, o.right, o.bottom]) assert.ok(Number.isFinite(v), `${at}: a number`);
          // the whole frame, never cropped, at the camera's own shape, and on the screen
          assert.ok(s.w > 0 && s.h > 0, `${at}: there is a picture`);
          assert.ok(near(s.w / s.h, aspect, 1e-6), `${at}: the picture keeps its shape`);
          assert.ok(s.x >= -0.01 && s.y >= -0.01 && s.x + s.w <= w + 0.01 && s.y + s.h <= h + 0.01, `${at}: the picture is on the screen`);
          // it runs to an edge of the screen, whatever the safe areas: a side edge, or the top
          assert.ok(near(s.x, 0) || near(s.x + s.w, w) || near(s.y, 0), `${at}: the picture runs to the screen's edge`);
          // the words: on the screen, clear of the picture, of the bottom safe area and, beside it, of the side one
          assert.ok(p.w > 0 && p.h > 0, `${at}: there is room for the words`);
          assert.ok(p.x >= 0 && p.x + p.w <= w + 0.01, `${at}: the words are on the screen`);
          assert.ok(p.y + p.h <= h - bottom + 0.01, `${at}: the words are clear of the bottom safe area`);
          if (f.side) {
            assert.ok(p.x >= s.x + s.w || p.x + p.w <= s.x, `${at}: the panel is beside the picture`);
            assert.ok(p.x >= left && p.x + p.w <= w - right + 0.01, `${at}: the panel is inside the safe areas`);
            assert.ok(p.y >= top, `${at}: the panel is below the top safe area`);
          } else {
            assert.ok(p.y >= s.y + s.h - 0.01, `${at}: the words are under the picture`);
          }
          // what floats over the picture: inside it, and inside the safe areas
          assert.ok(o.left >= 8 && o.top >= 8 && o.right >= 8 && o.bottom >= 8, `${at}: inside the picture`);
          assert.ok(s.x + o.left >= left + 8 - 0.01 && s.y + o.top >= top + 8 - 0.01, `${at}: inside the safe areas, top and left`);
          assert.ok(s.x + s.w - o.right <= w - right - 8 + 0.01 && s.y + s.h - o.bottom <= h - bottom - 8 + 0.01, `${at}: inside the safe areas, right and foot`);
          seen++;
        }
      }
    }
  }
  assert.equal(seen, sizes.length * sides.length * tops.length * 2);
});

test('before the screen has a size, nothing is negative', () => {
  const f = stageFor(0, 0, { top: 0, left: 0, right: 0, bottom: 0 }, WIDE);
  for (const v of [f.stage.w, f.stage.h, f.panel.w, f.panel.h]) assert.ok(v >= 0);
});
