/* The strip down one side of an upright screen that belongs to the system, where a page's buttons live
   (src/ui/strip.js). The app can only be tried on an iPhone, so the rule is held here: the screen's shape alone
   decides, and what goes in the strip keeps clear of the system's clock and status and of the bottom safe area. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DISC, DISC_GAP, DISC_LEAST, STRIP_LINE, STRIP_TOP, stripFor, stripHolds, stripSpacing } from '../src/ui/strip.js';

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

/* What goes in the strip, and how close. The first screen has Sessions, Match, Test Clips, Try It Here and, with a
   court kept, Back to Checks, above Set Up: more than the closed Duo's strip holds at a size that reads and is 44
   points to touch, so Test Clips and Try It Here stay rows of the page there (Home.js marks them spare). */
const takes = (title, d) => d + 6 + (title.length > 11 ? 28 : 14);
const height = (titles, { disc, gap }) => titles.reduce((sum, t) => sum + takes(t, disc), 0) + gap * (titles.length - 1) + (60 + 6 + 16 + 12);

test('the closed, upright Duo holds three ways on at their usual size above the main one, whatever their names', () => {
  const { box } = stripFor(...DUO_UP);
  assert.equal(stripHolds(box.h, true), 3);
  // with no main disc at its foot (looking back's Share, a call's Previous and Next) it holds more
  assert.ok(stripHolds(box.h, false) >= 3);
  // three with the longest names, 18 apart, and the main one fit
  const three = ['Back to Checks', 'Back to Checks', 'Back to Checks'];
  assert.ok(height(three, { disc: DISC, gap: DISC_GAP }) <= box.h);
});

test('the first screen in the strip: Sessions, Match and Back to Checks at 48, 18 apart, clear of Set Up', () => {
  const { box } = stripFor(...DUO_UP);
  const titles = ['Sessions', 'Match', 'Back to Checks'];
  const spacing = stripSpacing(box.h, true, titles);
  assert.deepEqual(spacing, { disc: DISC, gap: DISC_GAP });
  assert.ok(height(titles, spacing) <= box.h, `${height(titles, spacing)} of ${box.h}`);
  // without a court kept, the same two discs at the same size and place
  assert.deepEqual(stripSpacing(box.h, true, ['Sessions', 'Match']), { disc: DISC, gap: DISC_GAP });
});

test('all five of the first screen would not fit even at 44, 8 apart: that is why two are rows there', () => {
  const { box } = stripFor(...DUO_UP);
  const all = ['Sessions', 'Match', 'Test Clips', 'Try It Here', 'Back to Checks'];
  assert.ok(height(all, { disc: DISC_LEAST, gap: 8 }) > box.h);
  assert.ok(all.length > stripHolds(box.h, true));
  // and the four without a court kept only at 44, closer than the strip's 18: more than it holds as well
  const four = all.slice(0, 4);
  assert.ok(height(four, { disc: DISC, gap: 12 }) > box.h);
  assert.ok(four.length > stripHolds(box.h, true));
});

test('a strip given more than it holds still fits them: closer first, then discs of 44, never under 44 or 8 apart', () => {
  const { box } = stripFor(...DUO_UP);
  const four = ['Sessions', 'Match', 'Test Clips', 'Try It Here'];
  const spacing = stripSpacing(box.h, true, four);
  assert.ok(spacing.disc >= DISC_LEAST && spacing.gap >= 8);
  assert.ok(height(four, spacing) <= box.h);
  // one alone is 48 and keeps its usual gap
  assert.deepEqual(stripSpacing(box.h, false, ['Share']), { disc: DISC, gap: DISC_GAP });
});
