/* A rally, as the space a report or a reel is being made in shows it (ui/making.js): a ball struck from one side, over the net, down
   on the other and up again to be struck back.

   It is paced as tennis is (Francisco, 27 December 2026: "too fast it should be paced like tennis"). The drawing has its own
   measure, the net, which is 0.914 m high: so a metre is so many points, and the ball falls through them as a ball falls, 9.81 m a
   second each second. How long a stroke takes then follows from how high it goes, as it does on a court: about a second and a
   half to two seconds from one player to the other, the bounce some two thirds of the way through. Across, it is quickest off the
   strings, slowed by the air until it lands and again by the court where it does, and it comes up at three quarters of the speed it
   came down at. No two strokes running are the same, so a rally isn't a metronome. Sizes are in points, times in seconds. */
export const REACH = 70; // either side of the net, where it is struck
export const STRIKE = 17; // how high it is struck, and met
export const TOP = 45; // the highest any stroke gets
export const NET = 15;

const METRE = NET / 0.914;
export const FALLS = 9.81 * METRE; // points a second, each second
const KEEPS = 0.75; // of its speed up, where it lands
const AIR = 0.72; // of its speed across, by the time it lands
const COURT = 0.62; // and of that, where it lands

// A rally's strokes, by how high each goes: a drive, one with more on it, a flatter one back, and a higher ball to end on.
export const TOPS = [32, 39, 34, 43];

/* One stroke from left to right: { top, lands, ends (when), at(t): { x, h } }. Up and down are a fall under one gravity; across is a
   speed that the air takes a share of all the way, and the court a share of where it lands. Where it lands follows from the two. */
function stroke(top) {
  const up = Math.sqrt((2 * (top - STRIKE)) / FALLS); // to its highest
  const down = Math.sqrt((2 * top) / FALLS); // and from there to the court
  const lands = up + down;
  const again = KEEPS * KEEPS * top; // how high it comes up
  const ends = lands + KEEPS * down + Math.sqrt((2 * (again - STRIKE)) / FALLS); // met as it comes down again
  const drag = -Math.log(AIR) / lands;
  const off = (2 * REACH * drag) / (1 - AIR + COURT * AIR * (1 - Math.exp(-drag * (ends - lands)))); // its speed off the strings
  const gone = (speed, t) => (speed / drag) * (1 - Math.exp(-drag * t));
  const at = (t) => {
    if (t <= lands) return { x: -REACH + gone(off, t), h: Math.max(0, STRIKE + FALLS * up * t - (FALLS * t * t) / 2) };
    const s = Math.min(t, ends) - lands;
    return { x: -REACH + gone(off, lands) + gone(COURT * AIR * off, s), h: Math.max(0, FALLS * KEEPS * down * s - (FALLS * s * s) / 2) };
  };
  return { top, lands, ends, at };
}

/* The strokes as they are played, there and back by turns: [{ top, from (when it is struck), lands, ends, way (1 to the right, -1
   back) }], and how long the rally is before it comes round again. */
let clock = 0;
const played = TOPS.map((top, i) => {
  const s = stroke(top);
  const from = clock;
  clock += s.ends;
  const way = i % 2 ? -1 : 1;
  return { top, from, lands: from + s.lands, ends: from + s.ends, way, at: (t) => { const p = s.at(t - from); return { x: way * p.x, h: p.h }; } };
});
export const STROKES = played.map(({ top, from, lands, ends, way }) => ({ top, from, lands, ends, way }));
export const LOOP = clock;

/* The rally as one run from 0 to LOOP: [{ t, x, h }], each moment's place across and height, thirty to the second, with every
   strike and every landing among them. It ends where it began, so it is run over and over. */
const EACH = 1 / 30;
export const RUN = played.flatMap((s, i) => {
  const moments = [s.lands];
  for (let t = s.from; t < s.ends - 0.004; t += EACH) if (Math.abs(t - s.lands) > 0.004) moments.push(t);
  if (i === played.length - 1) moments.push(s.ends);
  return moments.sort((a, b) => a - b).map((t) => ({ t, ...s.at(t) }));
});

// Where the ball is at a moment of the rally, whichever stroke that is in.
export function placeAt(t) {
  const now = ((t % LOOP) + LOOP) % LOOP;
  return (played.find((s) => now < s.ends) || played[played.length - 1]).at(now);
}
// At rest: over the net, in the first stroke.
const over = (() => { let lo = 0; let hi = played[0].lands; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (played[0].at(mid).x < 0) lo = mid; else hi = mid; } return (lo + hi) / 2; })();
export const RESTS = { x: 0, h: played[0].at(over).h };
