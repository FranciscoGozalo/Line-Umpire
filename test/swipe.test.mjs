// Where a row swiped aside ends up (src/ui/swipe.js): to the left to delete it, and to the right, in a list that has something there, to archive it
import assert from 'node:assert/strict';
import test from 'node:test';
import { ACTION, dragged, FLICK, fullAt, swipeEnd } from '../src/ui/swipe.js';

const W = 360;
const end = (at, vx = 0) => { const { how, side } = swipeEnd(at, vx, W); return `${how} ${side}`; };

test('a row follows the finger only to a side with something on it', () => {
  assert.equal(dragged(0, -50, W), -50);
  assert.equal(dragged(0, 50, W), 0);
  assert.equal(dragged(0, 50, W, true), 50);
  assert.equal(dragged(0, -900, W, true), -W);
  assert.equal(dragged(0, 900, W, true), W);
});

test('one left open goes back where it was and no further, on either side', () => {
  assert.equal(dragged(-ACTION, 200, W, true), 0);
  assert.equal(dragged(ACTION, -200, W, true), 0);
  assert.equal(dragged(-ACTION, 30, W), 30 - ACTION);
});

test('let go, each side is the other’s mirror', () => {
  for (const s of [-1, 1]) {
    assert.equal(end(s * fullAt(W)), `full ${s}`);
    assert.equal(end(s * ACTION), `open ${s}`);
    assert.equal(end(s * (ACTION / 2)), `open ${s}`);
    assert.equal(end(s * (ACTION / 2 - 1)), 'closed 0');
    assert.equal(end(s * (ACTION / 3), s * FLICK), `open ${s}`, 'a flick opens it sooner');
    assert.equal(end(s * ACTION, -s * FLICK), 'closed 0', 'and one back closes it');
    assert.equal(end(s * fullAt(W), -s * FLICK), `full ${s}`);
  }
  assert.equal(end(0, 2), 'closed 0');
});

test('a long swipe is never under two of what is behind it', () => {
  assert.equal(fullAt(100), 2 * ACTION);
});
