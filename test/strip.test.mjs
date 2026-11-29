/* The strip down one side of an upright screen that belongs to the system, where a page's buttons live
   (src/ui/strip.js). The app can only be tried on an iPhone, so the rule is held here: the screen's shape alone
   decides, and what goes in the strip keeps clear of the system's clock and status and of the bottom safe area. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { STRIP_LINE, STRIP_TOP, stripFor } from '../src/ui/strip.js';

// points and safe areas, as tools/preview.mjs has them
const IPHONE_UP = [393, 852, { top: 59, left: 0, right: 0, bottom: 34 }];
const IPHONE_SIDE = [852, 393, { top: 0, left: 59, right: 59, bottom: 21 }];
const DUO_UP = [466, 678, { top: 0, left: 0, right: 84, bottom: 34 }];
const DUO_SIDE = [678, 466, { top: 0, left: 25, right: 109, bottom: 34 }];
const DUO_OTHER_SIDE = [678, 466, { top: 0, left: 109, right: 25, bottom: 34 }];
const OPEN_UP = [669, 951, { top: 84, left: 0, right: 0, bottom: 34 }];
const OPEN_SIDE = [951, 669, { top: 0, left: 0, right: 84, bottom: 21 }];

test('an iPhone Duo closed and upright has a strip down its right side', () => {
  const [w, h, inset] = DUO_UP;
  const strip = stripFor(w, h, inset);
  assert.ok(strip);
  assert.equal(strip.side, 'right');
  const { box } = strip;
  // centred on the system's own line, 48 points in from the screen's edge, and inside the strip's 84 points
  assert.equal(box.x + box.w / 2, w - STRIP_LINE);
  assert.ok(box.x >= w - inset.right);
  assert.ok(box.x + box.w <= w);
  // nothing above 238 points: the clock and status have their room, also when the Dynamic Island moves them down
  assert.equal(box.y, 238);
  assert.equal(box.y, STRIP_TOP);
  // and it ends clear of the bottom safe area
  assert.ok(box.y + box.h < h - inset.bottom);
  // room for the first screen's most: three discs of 48 with two-line names, and the main disc of 60 with its name
  assert.ok(box.h >= 3 * (48 + 6 + 28) + 2 * 18 + (60 + 6 + 16) + 18, `the strip's column is ${box.h} high`);
});

test('no other shape the app is used at has one', () => {
  for (const [w, h, inset] of [IPHONE_UP, IPHONE_SIDE, DUO_SIDE, DUO_OTHER_SIDE, OPEN_UP, OPEN_SIDE]) {
    assert.equal(stripFor(w, h, inset), null, `${w} by ${h}`);
  }
});

test('only the shape decides: upright, with a side safe area of 60 points or more', () => {
  assert.equal(stripFor(466, 678, { top: 0, left: 0, right: 59, bottom: 34 }), null);
  assert.ok(stripFor(466, 678, { top: 0, left: 0, right: 60, bottom: 34 }));
  // the same safe area on a screen that is not upright is no strip
  assert.equal(stripFor(678, 466, { top: 0, left: 0, right: 84, bottom: 34 }), null);
  assert.equal(stripFor(500, 500, { top: 0, left: 0, right: 84, bottom: 34 }), null);
  // down the left side, it is the left side's
  const left = stripFor(466, 678, { top: 0, left: 84, right: 0, bottom: 34 });
  assert.equal(left.side, 'left');
  assert.equal(left.box.x + left.box.w / 2, STRIP_LINE);
  // a screen with no bottom safe area still keeps a margin at its foot
  const flat = stripFor(466, 678, { top: 0, left: 0, right: 84, bottom: 0 });
  assert.ok(flat.box.y + flat.box.h <= 678 - 16);
});
