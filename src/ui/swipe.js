/* Where a row swiped aside ends up, as Mail's rows do: plain arithmetic, nothing of React in it, so it is tested (test/swipe.test.mjs). The row
   itself is src/ui/swipeRow.js.

   A row is swiped left, to delete it, and in some lists right too, to archive it: from where it rests (closed), or from where what is behind it
   shows (open, ACTION points along), which it only goes back from and never past. Let go:
   - past FULL of the row's width (a long swipe), it is done at once, as Mail's full swipe does: the row goes the rest of the way;
   - else open, showing what is behind it, once it has gone half of that's width, or a third of it with a flick the same way;
   - else closed, and closed too after a flick back, however far it had gone. */

// what is behind a row, once it shows: wide enough for its word with room either side, as iOS's own
export const ACTION = 88;
// how much of the row's width a long swipe crosses, and the least it can be in points (never under two Deletes)
export const FULL = 0.55;
// a flick, in points a millisecond (PanResponder's velocity): about 300 points a second
export const FLICK = 0.3;

// How far a long swipe must go for a row of this width (points).
export const fullAt = (width) => Math.max(2 * ACTION, FULL * width);

// Where the row is while it is dragged: from where it started (0 closed, −ACTION or ACTION open) by the finger's dx, never past its own width, nor
// to a side it has nothing on (right: whether it has something there). One that started open stays on its own side.
export function dragged(start, dx, width, right = false) {
  const most = Math.max(width, ACTION);
  return Math.max(start > 0 ? 0 : -most, Math.min(start < 0 || (!right && start <= 0) ? 0 : most, start + dx));
}

/* Where it goes when let go at `at` (below 0 to the left) with velocity vx (negative to the left): { how: 'full', 'open' or 'closed', side: −1 to the
   left, 1 to the right, 0 closed }. */
export function swipeEnd(at, vx, width) {
  const side = Math.sign(at);
  const far = Math.abs(at);
  const on = vx * side; // on the way it was going
  const how = far && far >= fullAt(width) ? 'full' : on <= -FLICK ? 'closed' : far >= ACTION / 2 || (on >= FLICK && far >= ACTION / 3) ? 'open' : 'closed';
  return { how, side: how === 'closed' ? 0 : side };
}
