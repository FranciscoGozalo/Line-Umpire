/* What the umpire says about a ball, and how it is said.

   A line umpire has very few words. In a rally a ball that lands out is "Out"; a serve that misses its box is
   "Fault"; a ball that is in gets no call at all, and silence means play on. The voice stays calm, cool and
   collected, as an umpire's does (Francisco, 30 November 2026, of the first recordings: "Why does it seem like the
   voice is screaming out? … Umpires are usually very calm, cool, collected"): what changes with how far out the ball
   was is how firmly the word is said, never how loudly.

   So this file decides three things for each bounce the umpire judges:
     · whether to call it at all. "If in doubt, it's in": a ball measured out by less than the camera can tell
       at that spot, for a ball coming across the line that fast, is played as good, as the rules ask of anyone
       calling a line;
     · which call, and how firmly (clear, firm or tight), from how far out it was;
     · which recording of it to play (its take), so the same one is never heard twice running.
   The iPhone voice says the words for now; with recorded voices (docs/calls.md) each call, level and take is a
   clip of its own, named by clipName. */

import { missAt, pixelAt } from './guide.js';

// How firmly a call is made, by how far out the ball was (metres).
export const LEVELS = ['clear', 'firm', 'tight'];
const TIGHT = 0.1; // closer than this: sharp and at once
const CLEAR = 0.35; // further than this: everyone saw it

/* The line umpire's calls, and how many takes of each level are recorded (assets/voice). `where` is the other way
   of calling a rally ball: where it missed ("Long", "Wide") instead of "Out"; not recorded. */
export const LINE_CALLS = {
  out: { words: 'Out', takes: { clear: 4, firm: 5, tight: 5 } },
  fault: { words: 'Fault', takes: { clear: 4, firm: 3, tight: 5 } },
  long: { words: 'Long', takes: { clear: 3, firm: 4, tight: 4 } },
  wide: { words: 'Wide', takes: { clear: 3, firm: 4, tight: 4 } },
};

/* How each level is delivered: the direction given when a voice records it, at the chair's own loudness and pitch
   (the first recordings, made "sharp, loud, urgent", were pitched at about 330 Hz, a shout; these at 105 to 160). */
export const DELIVERY = {
  clear: 'Matter-of-fact and unhurried: the ball was well out and everyone saw it.',
  firm: 'Calm and certain, at speaking volume: a line umpire’s ordinary call.',
  tight: 'Calm and firm, the word clear and complete: a close call, said with authority, never raised.',
};

/* How the iPhone voice says each level, on a build that lets its rate, pitch and volume be set: a stand-in for the
   recorded voices' deliveries until those exist. */
export const IPHONE_VOICE = {
  clear: { rate: 0.94, pitch: 0.98, volume: 0.9 },
  firm: { rate: 0.98, pitch: 0.98, volume: 1 },
  tight: { rate: 1, pitch: 1, volume: 1 },
};

/* What the chair says that isn't the score (the score's words are score.js's). Each has a single wording: an
   umpire's phrases are fixed, and it is the voice that varies. A fault is the line umpire's call alone: as the ITF's
   procedure has it, the chair says nothing after a first fault, and after a double fault it announces the score, as
   after any point. "Second service" is said only after a let on a second serve: the phone can't see a let, so the
   chair says "Let. First service." or "Let. Second service." when one is given (the Let button: match.js giveLet).
   The words are those of the recordings in assets/voice (chair_ready says exactly "Line umpire ready. Play."), so
   the iPhone voice, standing in where a recording can't play, says the same. */
export const CHAIR_LINES = {
  ready: 'Line umpire ready. Play.',
  off: 'Line umpire off.',
  moved: 'Let. The phone has moved. Calls are paused.',
  resumed: 'Play.',
  correction: 'Correction. The ball was good.',
  replay: 'Let. Replay the point.',
  notUp: 'Not up.',
  hot: 'The phone is getting hot. Shade it if you can.',
  battery: 'Battery low.',
  test: 'You will hear the calls from here.',
  found: 'Court found. Calling starts in three seconds.',
  notFound: 'I can’t find the court. Hold the phone still, or mark it yourself.',
  letFirst: 'Let. First service.',
  letSecond: 'Let. Second service.',
};
export const CHAIR_TAKES = 2;

// How far out (metres) a ball must be measured before it is called, at this spot on this court: the spot's doubt.
export function doubtAt(cal, x, y) {
  return Math.min(0.15, Math.max(0.015, missAt(cal, x, y)));
}

/* How the doubt grows with the ball's speed (Francisco, 30 November 2026: yes to "a doubt that grows with the
   ball's speed along its way… for rally balls too, at the cost of some close calls"; docs/calls.md, "If in doubt,
   it's in").

   Where a bounce lands is placed least well along the ball's way: across its way, half the balls on the simulator
   are placed within about half a centimetre anywhere on the court; along it, half within 1 cm by the phone's baseline
   and 7 cm by the far one, and one in ten 3 and 18 cm off. The bounce falls between two frames: near the phone how
   far off it is placed goes with how far the ball goes in a frame, and further away each pixel covers more court, so
   the ball moves fewer pixels in a frame and the share of a frame's travel the bounce can be placed off by grows with
   the pixel. So the doubt has two parts:

     doubt = the spot's (doubtAt) + SPEED_DOUBT × (v·n ÷ fps) × (pixel ÷ 10 cm), at most MOST_DOUBT

   where v·n is the ball's speed across the line (its way in, path.js flightInto, onto the line's normal: a ball
   coming straight at a baseline crosses it at its full speed, one running along a sideline hardly at all), v·n ÷ fps
   how far it goes across the line in one frame, and pixel how much court a pixel covers there (guide.js pixelAt:
   about 1 cm by the phone's baseline and 23 cm by the far one, with the phone 2.6 m up and 5 m back). SPEED_DOUBT is
   the share of a frame's travel allowed where a pixel covers 10 cm, chosen on the simulator where calling fewer good
   balls out stops being worth the outs it lets go (docs/calls.md has the table): at 120 frames a second a ball
   crossing the far baseline at 25 m/s gets about 12 cm more, the near baseline under 1 cm more, a sideline a
   centimetre or so at most.
   MOST_DOUBT keeps a way in fitted badly from growing it without end. Where the speed isn't known (no way in could be
   fitted, or a file from before), the doubt is the spot's alone. */
export const SPEED_DOUBT = 0.25;
export const MOST_DOUBT = 0.3;

/* ---------- the far baseline, where it can't be called (2 December 2026) ----------
   The doubt a ball is given where it can't be called at all: at the far baseline, where that can't be called from
   where the phone is (the net hides it, or a pixel there covers too much of it: guide.js farBaseline, callableAt).
   doubtFor gives it there (its first line), whatever was measured. More than any ball is ever measured out by, so the
   umpire judges it in (a serve there is good: umpire.js) and calling lets it go, kept among what it didn't call
   (Calling.js); never kept as a call's doubt. */
import { callableAt } from './guide.js';

export const NOT_CALLED = 1000;

// Why a bounce the umpire judged isn't a call at all (its doubt is NOT_CALLED), as it is kept, or null.
export const FAR_NOT_CALLED = 'far baseline: not called from where the phone is';
export const uncalled = (ev) => (ev && ev.doubt >= NOT_CALLED ? FAR_NOT_CALLED : null);
const notCalledHere = (cal, x, y) => (callableAt(cal, x, y) ? null : { doubt: NOT_CALLED, spot: NOT_CALLED, speed: null, notCalled: true });
// ---------- (the far baseline: end) ----------

/* The doubt for a judged bounce at x, y: { doubt, spot, speed } in metres, doubt = spot + speed (speed null where the
   ball's speed isn't known: then doubt is the spot's alone).
     v         the ball's velocity coming into the bounce ([vx, vy, …], metres a second, court axes), or null
     n         the way out across the line it was judged against (a unit vector, closeup.js edgeNearest), or null
     fps       the camera's frames a second
     strength  SPEED_DOUBT unless another is being tried (the umpire's params.speedDoubt; 0: the spot's alone) */
export function doubtFor(cal, x, y, { v = null, n = null, fps = null, strength = SPEED_DOUBT } = {}) {
  if (notCalledHere(cal, x, y)) return notCalledHere(cal, x, y);
  const spot = doubtAt(cal, x, y);
  const known = Array.isArray(v) && Array.isArray(n) && [v[0], v[1], n[0], n[1]].every(Number.isFinite) && fps > 0;
  const pixel = known ? pixelAt(cal, x, y) : null;
  if (!pixel || !(strength >= 0)) return { doubt: spot, spot, speed: null };
  const across = Math.abs(v[0] * n[0] + v[1] * n[1]);
  const doubt = Math.max(spot, Math.min(MOST_DOUBT, spot + strength * (across / fps) * (pixel / 0.1)));
  return { doubt, spot, speed: doubt - spot };
}

/* The call for a judged bounce. `ev` is the umpire's call event ({out, margin, line, x, y}: margin in metres,
   negative when out). Options: serve (the bounce was a serve's), style ('umpire': "Out"; 'where': "Long" or
   "Wide"), doubt (metres: a ball out by no more than this is not called).
   Returns null for a ball that was in, { said: false, why: 'doubt', by } for one too close to call, and otherwise
   { said: true, id, level, words, by }. */
export function lineCall(ev, { serve = false, style = 'umpire', doubt = 0 } = {}) {
  if (!ev || !ev.out) return null;
  const by = -ev.margin;
  if (by <= doubt) return { said: false, why: 'doubt', by };
  const level = by < TIGHT ? 'tight' : by < CLEAR ? 'firm' : 'clear';
  const id = serve ? 'fault' : style === 'where' ? (ev.line === 'baseline' ? 'long' : 'wide') : 'out';
  return { said: true, id, level, words: LINE_CALLS[id].words, by };
}

// ---------- takes ----------

function mulberry32(a) {
  let s = a >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Chooses which take of a call to play. Each call and level has its own shuffled round of takes: every take is
   heard once before any comes back, and a new round never starts with the take just heard. The same seed gives
   the same order, so a session can be played back as it sounded. */
export class Takes {
  constructor(seed = 1) {
    this.rand = mulberry32(seed);
    this.rounds = new Map();
    this.last = new Map();
  }

  next(key, count) {
    if (!(count > 1)) return 0;
    let round = this.rounds.get(key);
    if (!round || !round.length) {
      round = Array.from({ length: count }, (_, i) => i);
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        [round[i], round[j]] = [round[j], round[i]];
      }
      // taken from the end: don't open a round with the take that closed the last one
      if (round[count - 1] === this.last.get(key)) [round[0], round[count - 1]] = [round[count - 1], round[0]];
      this.rounds.set(key, round);
    }
    const take = round.pop();
    this.last.set(key, take);
    return take;
  }

  // The take for a line call (lineCall's result), added to it as `take`, with its clip's name as `clip`.
  forCall(call) {
    if (!call || !call.said) return call;
    const take = this.next(`${call.id}:${call.level}`, LINE_CALLS[call.id].takes[call.level]);
    return { ...call, take, clip: clipName(call.id, call.level, take) };
  }
}

// A recording's name: line_out_tight_3, chair_ready_1. Takes are numbered from 1 in names.
export function clipName(id, level, take) {
  return level ? `line_${id.toLowerCase()}_${level}_${take + 1}` : `chair_${id.toLowerCase()}_${take + 1}`;
}

/* Every clip a recorded voice needs: its name, which voice says it ('line' or 'chair'), the words, and how to
   say them. `style` leaves out the calls that style never makes; serves: false leaves out "Fault" until serves
   are called. */
export function recordingList({ style = 'umpire', serves = true } = {}) {
  const ids = [style === 'where' ? null : 'out', serves ? 'fault' : null, ...(style === 'where' ? ['long', 'wide'] : [])].filter(Boolean);
  const list = [];
  for (const id of ids) {
    for (const level of LEVELS) {
      for (let take = 0; take < LINE_CALLS[id].takes[level]; take++) {
        list.push({ name: clipName(id, level, take), voice: 'line', words: `${LINE_CALLS[id].words}!`, delivery: DELIVERY[level] });
      }
    }
  }
  for (const [id, words] of Object.entries(CHAIR_LINES)) {
    for (let take = 0; take < CHAIR_TAKES; take++) list.push({ name: clipName(id, null, take), voice: 'chair', words, delivery: 'Calm, clear and unhurried: a chair umpire addressing the court.' });
  }
  return list;
}
