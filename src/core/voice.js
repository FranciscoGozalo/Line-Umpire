/* The voice: which recording says a thing, when it is said, and what stands in when no recording can.

   Everything the umpire says goes through here. Three kinds of thing are said:
     · a line call ("Out"), at three strengths. It is said at once, whatever else is being said: a call has to
       reach the players while the ball is still on its way. Each strength has a few recorded takes, played in a
       shuffled order so the same one is never heard twice running (calls.js, Takes);
     · a chair line ("Line umpire ready. Play.", "Let. The phone has moved. Calls are paused."), one recording each;
     · the score, a few short sentences said one after the other ("Game, Sam.", "Sam leads three games to two.",
       "Change ends."). A sentence plays as a recording when one says exactly those words: the game scores and the
       chair's lines are recorded (assets/voice), and a sentence with a name in it may have been made in The Tennis
       Broker voice and kept on the phone (`phrases`, src/broker.js);
     · a direction while setting up ("Turn the phone on its side."), with Spoken Directions on: words with two
       recorded takes each (directions.js), played in turn so the same take is never heard twice running.

   One voice for each thing said: if every sentence of it can play as a recording it is played, one recording after
   another; if any can't, the iPhone voice says all of it, at once. A sentence is never left unsaid, and a voice
   never changes halfway through a score. Whatever can't play as a recording is handed to `onMissing`, so it can be
   made for next time.

   Nothing here waits on anything: a recording's length is known (lengths.json, or from a made phrase's file), so
   what comes next is started when the one before has finished; the iPhone voice's length is an estimate. Plain
   JavaScript: the clock, the timers and the two ways of making a sound are handed in, so it is tested. */
import { CHAIR_LINES, IPHONE_VOICE, LEVELS, Takes } from './calls.js';
import { DIRECTIONS, directionTakes } from './directions.js';

// The chair's recordings, by the name calls.js gives each line.
export const CHAIR_CLIPS = {
  ready: 'chair_ready',
  off: 'chair_off',
  moved: 'chair_moved',
  resumed: 'chair_resumed',
  hot: 'chair_hot',
  battery: 'chair_battery',
  test: 'chair_test',
  found: 'chair_found',
  notFound: 'chair_notfound',
  letFirst: 'chair_letfirst',
  letSecond: 'chair_letsecond',
};

// seconds between two things said one after the other, and between the sentences of a score
export const PAUSE = 0.3;
// the iPhone voice, roughly: it gives no word of when it has finished, so the next thing waits this long
const SAY_START = 0.35;
const SAY_WORD = 0.38;

export function speakingTime(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return SAY_START + SAY_WORD * words;
}

// Words as compared with a recording's: case, punctuation and the dash in "Fifteen–love" don't count.
export function wordsKey(text) {
  return String(text || '').toLowerCase().replace(/[’']/g, '').replace(/[–—-]/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

// A line call's recording: line_out_tight_3 (takes are numbered from 1 in names, from 0 in Takes).
export const lineClip = (level, take, call = 'out') => `line_${call}_${level}_${take + 1}`;

// How many takes of "Out" each strength has among the recordings: { tight: 5, firm: 4, clear: 3 }.
export function takesOf(names, call = 'out') {
  const have = new Set(names);
  const out = {};
  for (const level of LEVELS) {
    let n = 0;
    while (have.has(lineClip(level, n, call))) n++;
    out[level] = n;
  }
  return out;
}

/* The recordings that say whole sentences, by their words: the chair's lines (CHAIR_LINES' words) and the game
   scores, whose words are in their names (score_thirty_fifteen is "Thirty–fifteen.", score_deuce_deciding
   "Deuce. Deciding point."). A map from wordsKey to the clip's name. */
export function recordedWords(names) {
  const have = new Set(names);
  const map = new Map();
  for (const [id, clip] of Object.entries(CHAIR_CLIPS)) if (have.has(clip)) map.set(wordsKey(CHAIR_LINES[id]), clip);
  for (const n of names) {
    if (!n.startsWith('score_')) continue;
    const words = n.slice(6).replace(/_/g, ' ');
    map.set(words === 'deuce deciding' ? 'deuce deciding point' : words, n);
  }
  return map;
}

/* The directions' recordings (directions.js), by their words: a map from wordsKey to the names of the takes
   recorded, in order. A direction with none recorded isn't in it. */
export function recordedDirections(names) {
  const map = new Map();
  for (const [words, id] of Object.entries(DIRECTIONS)) {
    const takes = directionTakes(id, names);
    if (takes.length) map.set(wordsKey(words), { id, takes });
  }
  return map;
}

export class Voice {
  /* say(text, options): the iPhone voice. playClip(name, volume): a loaded recording, answering (or resolving to)
     whether it played. lengths: each recording's seconds. phrases: { lookup(words) } giving { clip, len } for a
     sentence made in The Tennis Broker voice and loaded, or null. */
  constructor({ say, playClip, lengths = {}, phrases = null, onMissing = null, now = () => Date.now(), later = (fn, ms) => setTimeout(fn, ms), cancel = (id) => clearTimeout(id), seed = Date.now() }) {
    this.sayNative = say;
    this.playNative = playClip;
    this.lengths = lengths;
    this.phrases = phrases;
    this.onMissing = onMissing;
    this.clock = now;
    this.later = later;
    this.cancel = cancel;
    this.names = Object.keys(lengths);
    this.takes = takesOf(this.names);
    this.faultTakes = takesOf(this.names, 'fault');
    this.byWords = recordedWords(this.names);
    this.directions = recordedDirections(this.names);
    this.bag = new Takes(seed >>> 0 || 1);
    this.ready = new Set();
    // what is waiting to be said, in order; each part is { clip, len, words } or { words, options }
    this.queue = [];
    this.timer = null;
    // when what is playing now should have finished (ms on the clock)
    this.busyUntil = 0;
    this.playing = 0;
  }

  // Recordings now loaded on the phone and ready to start at once.
  loaded(names) {
    for (const n of names || []) this.ready.add(n);
  }

  has(name) {
    return this.ready.has(name);
  }

  // The recording that says this sentence and can play now, or null.
  clipFor(sentence) {
    const clip = this.byWords.get(wordsKey(sentence));
    if (clip && this.ready.has(clip)) return { clip, len: this.lengths[clip] || speakingTime(sentence), words: sentence };
    const made = this.phrases && this.phrases.lookup(sentence);
    if (made && made.clip) return { clip: made.clip, len: made.len || speakingTime(sentence), words: sentence };
    return null;
  }

  /* "Out" (or with call 'fault', a serve's "Fault"), at once: the next take of that call at that strength, or the
     iPhone voice at that strength. inTurn: after whatever is being said (a test call), not cutting it off. */
  line(level, { inTurn = false, call = 'out', words = call === 'fault' ? 'Fault' : 'Out' } = {}) {
    const n = (call === 'fault' ? this.faultTakes : this.takes)[level] || 0;
    const clip = n ? lineClip(level, this.bag.next(`${call}:${level}`, n), call) : null;
    const part = clip && this.ready.has(clip)
      ? { clip, len: this.lengths[clip], words, options: IPHONE_VOICE[level] }
      : { words, options: IPHONE_VOICE[level] };
    if (inTurn) this.enqueue([part]);
    else this.startNow([part], false);
    return part;
  }

  /* A chair line by its id in CHAIR_LINES. interrupt: said at once, and whatever was waiting is dropped (the phone
     has moved, calling stops); otherwise it waits its turn. */
  chair(id, { interrupt = false } = {}) {
    const words = CHAIR_LINES[id];
    if (!words) return null;
    const clip = CHAIR_CLIPS[id];
    const part = clip && this.ready.has(clip) ? { clip, len: this.lengths[clip], words } : { words };
    if (interrupt) this.startNow([part], true);
    else this.enqueue([part]);
    return part;
  }

  /* Words, in turn (or at once, dropping what was waiting): a direction's recording where one says exactly these
     words, else the iPhone voice. */
  words(text, { interrupt = false, options } = {}) {
    if (!text) return null;
    const take = this.directionTake(text);
    const part = take ? { clip: take, len: this.lengths[take] || speakingTime(text), words: text, options } : { words: text, options };
    if (interrupt) this.startNow([part], true);
    else this.enqueue([part]);
    return part;
  }

  // What is said for these sentences: a recording each, or the iPhone voice for all of them.
  plan(sentences) {
    const list = [].concat(sentences || []).filter((t) => typeof t === 'string' && t.trim());
    if (!list.length) return { parts: [], missing: [] };
    const clips = list.map((t) => this.clipFor(t));
    const missing = list.filter((t, i) => !clips[i]);
    if (!missing.length) return { parts: clips, missing };
    return { parts: [{ words: list.join(' ') }], missing };
  }

  /* The take of a direction to play for these words: the next of its takes loaded, in a shuffled round so the same
     one is never heard twice running; null where no recording of them is loaded (the iPhone voice says them). */
  directionTake(text) {
    const dir = this.directions.get(wordsKey(text));
    if (!dir) return null;
    const ready = dir.takes.filter((n) => this.ready.has(n));
    if (!ready.length) return null;
    return ready[this.bag.next(`dir:${dir.id}`, ready.length) % ready.length];
  }

  // The score (announce's sentences), in its turn.
  score(sentences) {
    const { parts, missing } = this.plan(sentences);
    if (missing.length && this.onMissing) this.onMissing(missing);
    if (parts.length) this.enqueue(parts);
    return parts;
  }

  // Whatever was waiting to be said is dropped; what is playing plays on.
  hush() {
    this.queue = [];
    if (this.timer != null) { this.cancel(this.timer); this.timer = null; }
  }

  // ---------- inside ----------

  enqueue(parts) {
    this.queue.push(...parts);
    this.pump();
  }

  startNow(parts, clear) {
    if (clear) this.queue = [];
    if (this.timer != null) { this.cancel(this.timer); this.timer = null; }
    this.play(parts[0]);
    this.queue.unshift(...parts.slice(1));
    this.pump();
  }

  pump() {
    if (this.timer != null || !this.queue.length) return;
    // a pause after whatever was said last; nothing said yet, nothing to wait for
    const wait = this.busyUntil ? Math.max(0, this.busyUntil + Math.round(PAUSE * 1000) - this.clock()) : 0;
    if (wait <= 0) {
      this.play(this.queue.shift());
      this.pump();
      return;
    }
    this.timer = this.later(() => {
      this.timer = null;
      this.pump();
    }, wait);
  }

  play(part) {
    const turn = ++this.playing;
    const at = this.clock();
    const spoken = () => {
      try {
        const r = this.sayNative(part.words, part.options);
        if (r && r.catch) r.catch(() => {});
      } catch (e) {
        // nothing more can be done
      }
    };
    if (part.clip) {
      this.busyUntil = at + Math.round((part.len || speakingTime(part.words)) * 1000);
      const fallBack = () => {
        // the recording didn't start: the iPhone voice says it, unless something newer has started since
        if (turn !== this.playing) return;
        this.busyUntil = Math.max(this.busyUntil, this.clock() + Math.round(speakingTime(part.words) * 1000));
        spoken();
      };
      let r;
      try { r = this.playNative(part.clip, 1); } catch (e) { r = false; }
      if (r && typeof r.then === 'function') r.then((ok) => { if (!ok) fallBack(); }, fallBack);
      else if (!r) fallBack();
    } else {
      this.busyUntil = at + Math.round(speakingTime(part.words) * 1000);
      spoken();
    }
  }
}
