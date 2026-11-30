/* Where a row swiped left to delete ends up, as Mail's rows do: plain arithmetic, nothing of React in it, so it is
   tested (test/deleting.test.mjs). The row itself is src/ui/swipeRow.js.

   A row is swiped left only, from where it rests (closed) or from where its Delete shows (open, ACTION points
   along). Let go:
   - past FULL of the row's width (a long swipe), it is deleted, as Mail's full swipe trashes a message: the row goes
     the rest of the way and the question is asked (src/core/deleting.js deleteQuestion);
   - else open, showing Delete, once it has gone half of Delete's width, or a third of it with a flick to the left;
   - else closed, and closed too after a flick back to the right, however far it had gone. */

// the red Delete behind a row, once it shows: wide enough for its word with room either side, as iOS's own
export const ACTION = 88;
// how much of the row's width a long swipe crosses, and the least it can be in points (never under two Deletes)
export const FULL = 0.55;
// a flick, in points a millisecond (PanResponder's velocity): about 300 points a second
export const FLICK = 0.3;

// How far left a long swipe must go for a row of this width (points).
export const fullAt = (width) => Math.max(2 * ACTION, FULL * width);

// Where the row is while it is dragged: from where it started (0 closed, −ACTION open) by the finger's dx, never
// right of where it rests and never past its own width.
export const dragged = (start, dx, width) => Math.max(-Math.max(width, ACTION), Math.min(0, start + dx));

/* Where it goes when let go at `at` (0 or less) with velocity vx (negative to the left): 'delete', 'open' or
   'closed'. */
export function swipeEnd(at, vx, width) {
  const left = -at;
  if (left >= fullAt(width)) return 'delete';
  if (vx >= FLICK) return 'closed';
  if (left >= ACTION / 2 || (vx <= -FLICK && left >= ACTION / 3)) return 'open';
  return 'closed';
}
