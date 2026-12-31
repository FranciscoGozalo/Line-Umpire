/* Raised Arm, on or off, kept on iPhone and on the Watch alike (src/core/arm.js): the later word stands on both. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARM_FEEL, HOLD_FEEL, armFeel, armHeard, armOf, armTold, armTurned } from '../src/core/arm.js';
import { takeIn } from '../src/core/state.js';

test('nothing kept is off, and not offered', () => {
  assert.deepEqual(armOf(undefined), { on: false, at: 0, known: false, can: true });
  assert.deepEqual(armOf({ on: 'yes', at: -4 }), { on: false, at: 0, known: false, can: true });
});

test('a Watch that has it is heard, and one from before it changes nothing', () => {
  // as it was on the Watch before either had a say: the Watch's stands
  assert.deepEqual(armHeard(undefined, { on: true, at: 0 }), { on: true, at: 0, known: true, can: true });
  assert.deepEqual(armHeard({ on: true, at: 0, known: true }, undefined), { on: true, at: 0, known: true, can: true });
  assert.deepEqual(armHeard(undefined, 'on'), { on: false, at: 0, known: false, can: true });
  assert.deepEqual(armHeard(undefined, { on: 1 }), { on: false, at: 0, known: false, can: true });
});

test('the later word stands, and at the same moment the Watch’s does', () => {
  const here = armTurned({ on: false, at: 0, known: true }, true, 5000);
  assert.deepEqual(here, { on: true, at: 5000, known: true, can: true });
  // the Watch telling how things stood before it heard: not gone back to
  assert.deepEqual(armHeard(here, { on: false, at: 0 }), here);
  // then having taken it, and later turned off there
  assert.deepEqual(armHeard(here, { on: true, at: 5000 }), here);
  assert.deepEqual(armHeard(here, { on: false, at: 9000 }), { on: false, at: 9000, known: true, can: true });
  // turned twice within the clock's tick, the second is still later
  assert.equal(armTurned(here, false, 5000).at, 5001);
});

test('where the Watch can’t watch for an arm, it says so, whichever word stands', () => {
  const here = armTurned({ on: false, at: 0, known: true }, true, 5000);
  assert.deepEqual(armHeard(here, { on: false, at: 0, can: false }), { ...here, can: false });
  assert.deepEqual(armHeard({ ...here, can: false }, { on: true, at: 5000, can: true }), here);
});

test('what the Watch is told is only on or off, and when', () => {
  assert.deepEqual(armTold({ on: true, at: 7, known: true }), { on: true, at: 7 });
  assert.deepEqual(armTold(null), { on: false, at: 0 });
});

test('what the Watch says of it is taken in with the rest', () => {
  const mine = { matches: [], people: [], arm: armOf(null) };
  assert.deepEqual(takeIn(mine, { by: 'watch', sentAt: 1, people: [], arm: { on: true, at: 0 } }).arm, { on: true, at: 0, known: true, can: true });
  // and Double Twist, by itself, the same way
  const both = takeIn({ ...mine, twist: armOf(null) }, { by: 'watch', sentAt: 1, people: [], arm: { on: false, at: 0 }, twist: { on: true, at: 4, can: false } });
  assert.deepEqual(both.twist, { on: true, at: 4, known: true, can: false });
  assert.equal(both.arm.on, false);
  // a Watch app from before it: as it was
  assert.deepEqual(takeIn(mine, { by: 'watch', sentAt: 1, people: [] }).arm, mine.arm);
});

test('how it has to move is told in numbers the Watch knows, and all of the arm’s, for a Watch from before it had them', () => {
  assert.deepEqual(armFeel({}), {});
  assert.deepEqual(armFeel({ quick: ARM_FEEL.quick, held: 0.5, loud: 3, still: NaN }), { quick: ARM_FEEL.quick, held: 0.5 });
  assert.deepEqual(armFeel(), ARM_FEEL);
});

test('how long a half is held is the Watch’s own here too, and can be told otherwise', () => {
  const swift = readFileSync(new URL('../targets/watch/Umpire.swift', import.meta.url), 'utf8');
  const own = (name) => Number(swift.match(new RegExp(`var ${name}: TimeInterval = ([0-9.]+)`))[1]);
  assert.deepEqual(HOLD_FEEL, { hold: own('after'), next: own('next') });
  assert.deepEqual(armFeel({ hold: 0.6 }), { hold: 0.6 });
});
