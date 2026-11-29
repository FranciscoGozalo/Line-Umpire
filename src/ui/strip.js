/* The strip down one side of an upright screen that belongs to the system, and where a page's buttons go in it.
   Plain arithmetic, nothing of React in it, so it is tested (test/strip.test.mjs).

   An iPhone Duo closed and upright keeps 84 points down its right side for the system: iOS draws the clock and a
   status ring near its top, on a line 48 points in from the screen's edge, about 80 to 150 points down, and moves
   them further down while something is in the Dynamic Island. The rest of the strip is empty, so a page's buttons
   and menus live there (Francisco, 29 November 2026: "[Why] are you not using the vertical space the iphone duo has
   for buttons/menus?"): on the system's own line, starting far enough down that the clock and status keep their room
   wherever they are, and ending clear of the bottom safe area.

   Only the screen's shape decides, never which device it is: taller than wide, with a safe area of 60 points or more
   on its left or right. An iPhone upright has none; on its side its safe areas are as wide, but the screen is not
   upright; an open Duo's upright screen keeps its room at the top. */

// a side safe area this wide, on an upright screen, is a strip
export const STRIP_LEAST = 60;
// the system's own line down it, from the screen's edge
export const STRIP_LINE = 48;
// where our own things start: below the clock and status, also when the Dynamic Island has moved them down
export const STRIP_TOP = 238;
// the column of discs and their names: as wide as fits either side of the line in the Duo's 84 points
export const STRIP_WIDTH = 72;
// what the last name keeps above the bottom safe area
const FOOT = 10;

/* Returns null where the screen has no strip, or
     side  'left' or 'right': the side of the screen it is down
     box   the column our own things go in: centred on the system's line, from STRIP_TOP to just above the bottom
           safe area */
export function stripFor(w, h, inset) {
  if (!(h > w)) return null;
  const left = inset.left || 0;
  const right = inset.right || 0;
  if (Math.max(left, right) < STRIP_LEAST) return null;
  const side = right >= left ? 'right' : 'left';
  const line = side === 'right' ? w - STRIP_LINE : STRIP_LINE;
  const foot = (inset.bottom > 0 ? inset.bottom : 16) + FOOT;
  return {
    side,
    box: { x: line - STRIP_WIDTH / 2, y: STRIP_TOP, w: STRIP_WIDTH, h: Math.max(0, h - foot - STRIP_TOP) },
  };
}
