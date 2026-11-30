/* What the umpire says about a ball, and how it is said.

   A line umpire has very few words. In a rally a ball that lands out is "Out"; a serve that misses its box is
   "Fault"; a ball that is in gets no call at all, and silence means play on. The voice stays calm, cool and
   collected, as an umpire's does (Francisco, 30 November 2026, of the first recordings: "Why does it seem like the
   voice is screaming out? … Umpires are usually very calm, cool, collected"): what changes with how far out the ball
   was is how firmly the word is said, never how loudly.

   So this file decides three things for each bounce the umpire judges:
     · whether to call it at all. "If in doubt, it's in": a ball measured out by less than the camera can tell
       at that spot is played as good, as the rules ask of anyone calling a line;
     · which call, and how firmly (clear, firm or tight), from how far out it was;
     · which recording of it to play (its take), so the same one is never heard twice running.
   The iPhone voice says the words for now; with recorded voices (docs/calls.md) each call, level and take is a
   clip of its own, named by clipName. */

import { missAt } from './guide.js';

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
   procedure has it, the chair says nothing after a first fault (no "Second service": that is said only after a let,
   which the phone can't see), and after a double fault it announces the score, as after any point. The words are
   those of the recordings in assets/voice (chair_ready says exactly "Line umpire ready. Play."), so the iPhone
   voice, standing in where a recording can't play, says the same. */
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
};
export const CHAIR_TAKES = 2;

// How far out (metres) a ball must be measured before it is called, at this spot on this court.
export function doubtAt(cal, x, y) {
  return Math.min(0.15, Math.max(0.015, missAt(cal, x, y)));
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
