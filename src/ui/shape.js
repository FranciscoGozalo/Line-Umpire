/* How the app is laid out on the screen it is given: an iPhone Duo open or closed, either way up, or an iPhone. Nothing
   asks which device it is; the window's size and its safe areas decide. Plain arithmetic, tested (test/look.test.mjs).

   kind   'open'    an open Duo on its side: two halves, nothing across the fold, which is the middle of the screen
          'tall'    an open Duo upright: one half over the other, the fold between them
          'closed'  a closed Duo upright: the system keeps a column down one side, where the page's own buttons go too
          'low'     wide and low (a closed Duo or an iPhone on its side): two columns
          'phone'   an iPhone upright
   side   whether the two sides of a match stand beside each other ('open', 'low') rather than one over the other
   mid    where they meet: across for side, else down
   pad    { l, r, t, b }: what a page's words keep clear of, its margins included
   column where the page's small buttons go when the system keeps a column: { side, in: from that edge to their middle, top };
          null where they go in the page's top corners
   points the size of the points on the scoreboard, as large as their room lets two figures be */
const WIDE = 60; // a side safe area as deep as the Duo's column

/* Where iOS draws in a Duo's column, or in its band along the top: the island, the time, then the battery's ring with Wi-Fi
   and signal in it. Measured on Francisco's screenshots of 25 December 2026, with an activity in the island, which moves the
   rest along; iOS tells no app of it, so the room is always kept. mid: from the screen's edge to the middle of all three;
   end: how far along they reach, the blur under the ring included. On a closed Duo on its side iOS shows no status there. */
export const STATUS = { closed: { mid: 48, end: 242 }, open: { mid: 48, end: 205 } };
const CLEAR = 16; // between the status and the page's own buttons

/* single: one column whatever its size, as an iPhone upright has (a sheet floating in the middle of a wide screen: it has no fold to
   keep clear of, and is narrower than any screen on its side). */
export function shapeFor(w, h, inset, single = false) {
  const i = { top: 0, right: 0, bottom: 0, left: 0, ...inset };
  const sideways = w > h && !single;
  const most = Math.max(i.left, i.right);
  const kind = sideways ? (h >= 560 && w >= 800 ? 'open' : 'low') : w >= 600 && !single ? 'tall' : most >= WIDE ? 'closed' : 'phone';
  const side = kind === 'open' || kind === 'low';
  const at = i.right >= i.left ? 'right' : 'left';
  // an iPhone on its side has the same room kept at both ends; a Duo has its column at one
  const column = most >= WIDE && Math.abs(i.left - i.right) > 30 && kind !== 'tall'
    ? { side: at, in: STATUS.closed.mid, top: STATUS[kind] ? STATUS[kind].end + CLEAR : 190 } : null;
  const margin = kind === 'open' ? 40 : kind === 'tall' ? 44 : w - i.left - i.right < 380 ? 20 : 24;
  const foot = i.bottom > 0 ? i.bottom : 16;
  const pad = {
    l: i.left + margin, r: i.right + (column ? 16 : margin),
    t: kind === 'open' ? Math.max(30, i.top + 12) : side ? Math.max(18, i.top) : i.top > 0 ? i.top + 4 : 18,
    b: foot + (side ? 8 : 8),
  };
  if (column && at === 'left') { pad.l = i.left + 16; pad.r = i.right + margin; }
  const mid = side ? (kind === 'open' || !column ? w / 2 : i.left + (w - i.left - i.right) / 2)
    : kind === 'tall' ? h / 2 : (pad.t + h - pad.b) / 2;
  // the scoreboard
  const apart = kind === 'open' ? 34 : kind === 'low' ? 22 : kind === 'tall' ? 62 : kind === 'closed' ? 30 : 34;
  const sets = kind === 'open' ? 92 : kind === 'low' ? 58 : kind === 'tall' ? 54 : 36;
  let room;
  let tall;
  if (side) {
    room = Math.min(mid - pad.l - (kind === 'open' ? 30 : 18), w - i.right - mid - apart - 10);
    tall = h - pad.t - pad.b - 40 - sets * 0.8 - (kind === 'open' ? 60 : 30);
  } else {
    room = w - pad.l - pad.r;
    tall = Math.min(mid - pad.t, h - pad.b - mid) - apart - (kind === 'tall' ? 84 : 52);
  }
  return { w, h, inset: i, kind, side, mid, pad, column, apart, sets, room, points: Math.floor(Math.max(60, Math.min(room / FIGURES, tall / CAP))) };
}

/* A group of the page's buttons, or of the app's places where they stand at the side (ui/actions.js): how long n pictures are along its
   line, the gaps between them and its own margin. */
export const PLACES = 4; // Home, Players, Trends and History (ui/tabs.js)
export const PAD = 4;
export const GAP = 2;
export const groupLong = (n, size = 44) => n * size + Math.max(0, n - 1) * GAP + PAD * 2;
export const TOP_WIDE = PLACES * 86 + (PLACES - 1) * 2 + 5 * 2; // along the top of an open Duo the places are their names: a width each, and clear of two buttons beside them
/* Whether a Duo's column has room for the page's buttons, two of them, over the app's places with a gap between. Closed and on its side
   it is too short: there the page's buttons stand at the end of the title's line, as they do on an iPhone upright, and the column is the
   places' alone. */
export const columnHolds = (sh) => !!sh.column && sh.column.top - PAD + groupLong(2) + 12 <= sh.h - sh.pad.b - groupLong(PLACES);
// two figures' width and height, by the size they are set in (San Francisco, semibold, tightened)
export const FIGURES = 1.2;
export const CAP = 0.74;
/* The line figures are set in, by their size: San Francisco's own. iOS centres words in a line only as tall as the font's or
   taller; in a shorter one they ride up out of the middle, by a tenth of their size at 1 (seen on 25 December 2026). */
export const LINE = 1.2;

/* How wide a name is, by the size it is set in, letter by letter: a semibold San Francisco's, a little generous. */
const LETTER = { m: 0.88, w: 0.82, M: 0.92, W: 1, i: 0.28, j: 0.29, l: 0.28, I: 0.31, f: 0.38, t: 0.39, r: 0.41, ' ': 0.27, '&': 0.72 };
export const widthOf = (words) => Array.from(words).reduce((n, c) => n + (LETTER[c] || (c === c.toLowerCase() ? 0.59 : 0.71)), 0);
export const fitted = (words, room, most, least = 13) => Math.max(least, Math.min(most, Math.floor(room / Math.max(0.5, widthOf(words)))));

/* The size words are set in to fit a width on one line, `most` at most and `least` at least: worked out from how many
   letters there are, so that it is the same before they are drawn as after. */
export const sizeFor = (words, room, most, least = 20, each = 0.545) => Math.max(least, Math.min(most, Math.floor(room / Math.max(1, words.length * each))));
