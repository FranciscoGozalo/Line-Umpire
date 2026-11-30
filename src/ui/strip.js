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

/* The discs in the strip, as kit.js DiscButton draws them: a disc, 6 points, and its name under it in lines of 14
   (a name longer than 11 letters takes two in the strip's 72 points). The main one is a disc of 60 with a name of
   16, kept 12 points clear of the others. Discs are 48, 18 points apart; never less than 44 (the least a control
   is anywhere) and never closer than 8. */
export const DISC = 48;
export const DISC_LEAST = 44;
export const DISC_MAIN = 60;
export const DISC_GAP = 18;
const GAP_LEAST = 8;
const NAME_LINE = 14;
const ONE_LINE = 11;
const MAIN_TAKES = DISC_MAIN + 6 + 16 + 12;
const discTakes = (title, d) => d + 6 + (String(title).length > ONE_LINE ? 2 : 1) * NAME_LINE;

/* How many of a page's other ways on the strip holds at their usual size, whatever their names: discs of 48 with
   names of two lines, 18 points apart, above the main one. A closed, upright iPhone Duo's holds three (test). A page
   with more ways on than that keeps the ones it can spare as rows of its own list (layout.js Page), so the strip
   shows the same discs at the same size every time the page opens, whether or not it has one way on more. */
export function stripHolds(h, main) {
  const each = discTakes('two lines of name', DISC) + DISC_GAP;
  return Math.max(0, Math.floor((h - (main ? MAIN_TAKES : 0) + DISC_GAP) / each));
}

/* How the strip spaces the discs it is given (titles, in order) in a column h high: 48 and 18 apart where they fit,
   closer where that many would reach the main one, and only where even 8 apart they wouldn't, discs of 44. Returns
   { disc, gap }. */
export function stripSpacing(h, main, titles) {
  const n = titles.length;
  const free = (d) => h - (main ? MAIN_TAKES : 0) - titles.reduce((sum, t) => sum + discTakes(t, d), 0);
  const gapAt = (d) => (n > 1 ? free(d) / (n - 1) : DISC_GAP);
  if (gapAt(DISC) >= GAP_LEAST) return { disc: DISC, gap: Math.min(DISC_GAP, gapAt(DISC)) };
  return { disc: DISC_LEAST, gap: Math.max(GAP_LEAST, Math.min(DISC_GAP, gapAt(DISC_LEAST))) };
}
