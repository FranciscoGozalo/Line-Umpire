/* Spoken Directions in The Tennis Broker voice (src/core/directions.js): every sentence the screens say as they talk
   you through setting up has its recorded takes, each plays by its words, a different take each time, and the
   iPhone voice says anything not recorded, or any recording that can't play. Played against a clock and a player
   made up here, as test/voice.test.mjs does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CHAIR_LINES } from '../src/core/calls.js';
import { DIRECTIONS, DIRECTION_TAKES, directionClip, directionTakes } from '../src/core/directions.js';
import { levelAdvice } from '../src/core/guide.js';
import { PAUSE, Voice, recordedDirections, recordedWords, speakingTime, wordsKey } from '../src/core/voice.js';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const LENGTHS = JSON.parse(read('assets/voice/lengths.json'));
const NAMES = Object.keys(LENGTHS);
const WAVS = readdirSync(new URL('assets/voice/', root)).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -4));

// A clock that only moves when told, timers on it, and a phone that notes every sound started.
function rig({ loaded = NAMES, play = () => true } = {}) {
  let t = 0;
  let id = 0;
  const timers = new Map();
  const heard = [];
  const voice = new Voice({
    say: (text, options) => { heard.push({ at: t, say: text, options }); },
    playClip: (name) => { heard.push({ at: t, clip: name }); return play(name); },
    lengths: LENGTHS,
    now: () => t,
    later: (fn, ms) => { id += 1; timers.set(id, { at: t + ms, fn }); return id; },
    cancel: (k) => timers.delete(k),
    seed: 5,
  });
  voice.loaded(loaded);
  const advance = (ms) => {
    const end = t + ms;
    for (;;) {
      const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      timers.delete(next[0]);
      t = next[1].at;
      next[1].fn();
    }
    t = end;
  };
  return { voice, heard, advance };
}

// Every level sentence levelAdvice can give for a reading of the motion sensor: on its side or not, any roll.
function levelSentences() {
  const out = new Set([levelAdvice({ roll: 0, tilt: 0, sideways: false }).text]);
  for (let r = -60; r <= 60; r += 0.05) out.add(levelAdvice({ roll: r, tilt: 0, sideways: true }).text);
  return out;
}

/* The first argument of every call to fn in a screen's source: { literal } for a string written there, { expr } for
   anything else (a name the screen works the words out into). */
function argumentsOf(text, fn) {
  const out = [];
  const re = new RegExp(`\\b${fn}\\(`, 'g');
  let m;
  while ((m = re.exec(text))) {
    let i = m.index + m[0].length;
    let depth = 0;
    let quote = null;
    const start = i;
    for (; i < text.length; i++) {
      const c = text[i];
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = null; continue; }
      if (c === "'" || c === '"' || c === '`') quote = c;
      else if (c === '(' || c === '[' || c === '{') depth++;
      else if (c === ')' || c === ']' || c === '}') { if (depth === 0) break; depth--; }
      else if (c === ',' && depth === 0) break;
    }
    const arg = text.slice(start, i).trim();
    const lit = /^'([^'\\]*)'$/.exec(arg) || /^"([^"\\]*)"$/.exec(arg);
    out.push(lit ? { literal: lit[1] } : { expr: arg });
  }
  return out;
}

const SCREENS = readdirSync(new URL('src/screens/', root)).filter((f) => f.endsWith('.js')).map((f) => `src/screens/${f}`).concat(['src/App.js']);

test('every direction has its two takes recorded, each with its length, and every take recorded is a direction’s', () => {
  assert.equal(DIRECTION_TAKES, 2);
  const ids = Object.values(DIRECTIONS);
  assert.equal(new Set(ids).size, ids.length, 'each direction has a name of its own');
  assert.equal(new Set(Object.keys(DIRECTIONS).map(wordsKey)).size, ids.length, 'no two directions say the same words');
  for (const id of ids) {
    assert.match(id, /^dir_[a-z_]+$/);
    const takes = Array.from({ length: DIRECTION_TAKES }, (_, k) => directionClip(id, k));
    assert.deepEqual(directionTakes(id, NAMES), takes, `${id} has ${DIRECTION_TAKES} takes`);
    for (const n of takes) {
      assert.ok(WAVS.includes(n), `${n}.wav is in assets/voice`);
      assert.ok(LENGTHS[n] > 0.5 && LENGTHS[n] < 7, `${n} has its length`);
    }
  }
  const dirs = WAVS.filter((n) => n.startsWith('dir_'));
  const known = new Set(ids.flatMap((id) => directionTakes(id, NAMES)));
  assert.deepEqual(dirs.filter((n) => !known.has(n)), [], 'no take left over');
  assert.equal(dirs.length, ids.length * DIRECTION_TAKES);
  // a direction says none of the chair's or the scores' words, so a sentence has one recording to say it
  const words = recordedWords(NAMES);
  for (const w of Object.keys(DIRECTIONS)) assert.ok(!words.has(wordsKey(w)), w);
  assert.equal(recordedDirections(NAMES).size, ids.length);
});

test('the level’s ten sentences are each recorded whole; the motion sensor’s wait is never said', () => {
  const said = levelSentences();
  assert.equal(said.size, 10);
  for (const s of said) assert.ok(DIRECTIONS[s], `"${s}" is recorded`);
  for (const end of ['left', 'right']) {
    for (const amount of ['a touch', 'a little', 'a fair bit', 'a lot']) assert.ok(said.has(`Turn it on the mount: raise the ${end} end ${amount}.`));
  }
  assert.ok(said.has('Turn the phone on its side.') && said.has('Level.'));
  // with no reading yet levelAdvice has "Waiting for the motion sensor…", which Aim shows but never says: it says the
  // level only while the phone is off level, and that needs a reading
  assert.ok(!DIRECTIONS[levelAdvice(null).text]);
  const aim = read('src/screens/Aim.js');
  assert.ok(aim.includes('const offLevel = !!(level && '), 'off level needs a reading');
  assert.ok(aim.includes(': offLevel ? advice.text : level ? SAY.aim : '), 'the level is said only off level');
});

test('every sentence the screens say as a direction is recorded, and none goes to the iPhone voice directly', () => {
  const spoken = [];
  const worked = [];
  for (const file of SCREENS) {
    const text = read(file);
    // the iPhone voice only ever through src/voice.js, so nothing said misses its recording
    assert.ok(!/\bsay\(/.test(text), `${file} calls say() itself`);
    assert.ok(!/import \{[^}]*\bsay\b[^}]*\} from '\.\.\/\.\.\/modules/.test(text), `${file} takes say from the native module`);
    for (const a of argumentsOf(text, 'sayWords')) {
      if (a.literal != null) spoken.push(a.literal);
      else worked.push(`${file}: ${a.expr}`);
    }
  }
  // the words a screen works out: Aim's (its sentence, the level, or the court found with its far baseline not
  // called) and Checks' (the shake test's verdict). Another
  // fails here until this test knows where its words come from.
  assert.deepEqual(worked.sort(), ['src/screens/Aim.js: words', 'src/screens/Checks.js: words[verdict]']);
  const aim = read('src/screens/Aim.js');
  const sentence = /\baim: '([^']+)'/.exec(aim);
  assert.ok(sentence, 'Aim has its sentence');
  // and the court found where its far baseline can't be called from where the phone is
  const foundFar = /\bfoundFar: '([^']+)'/.exec(aim);
  assert.ok(foundFar, 'Aim says when the far baseline can’t be called');
  spoken.push(sentence[1], foundFar[1], ...levelSentences());
  const verdicts = /const words = \{([^}]*)\}/.exec(read('src/screens/Checks.js'));
  assert.ok(verdicts, 'Checks has its verdicts');
  const said = [...verdicts[1].matchAll(/: '([^']+)'/g)].map((m) => m[1]);
  assert.equal(said.length, 3);
  spoken.push(...said);
  // the found and not-found lines are the chair's (sayChair), not sayWords
  const missing = spoken.filter((s) => !DIRECTIONS[s]);
  assert.deepEqual(missing, []);
  // and every direction recorded is said somewhere (a sentence taken off a screen takes its recordings with it)
  const unsaid = Object.keys(DIRECTIONS).filter((d) => !spoken.includes(d));
  assert.deepEqual(unsaid, []);
  assert.ok(!spoken.includes(CHAIR_LINES.found));
});

test('a direction plays its recording, a different take each time, never the same twice running', () => {
  const { voice, heard, advance } = rig();
  const text = 'Turn it on the mount: raise the left end a little.';
  const clips = [];
  for (let i = 0; i < 8; i++) {
    clips.push(voice.words(text).clip);
    advance(10000);
  }
  assert.deepEqual(heard.map((h) => h.clip), clips);
  assert.ok(clips.every((c) => /^dir_raise_left_little_[12]$/.test(c)));
  for (let i = 1; i < clips.length; i++) assert.notEqual(clips[i], clips[i - 1]);
  assert.ok(heard.every((h) => !h.say), 'nothing in the iPhone voice');
  // the words are compared as a recording's are: the curly apostrophe, case and stops don't count
  assert.match(voice.words('That\'s the demonstration.').clip, /^dir_demo_end_[12]$/);
});

test('anything not recorded, or not loaded, is the iPhone voice, as before', () => {
  const { voice, heard } = rig();
  voice.words('Something nobody has recorded.');
  assert.deepEqual(heard, [{ at: 0, say: 'Something nobody has recorded.', options: undefined }]);
  const none = rig({ loaded: [] });
  none.voice.words('Mount is solid.', { interrupt: true });
  assert.deepEqual(none.heard, [{ at: 0, say: 'Mount is solid.', options: undefined }]);
  // one take loaded of the two: that one, every time
  const one = rig({ loaded: ['dir_side_2'] });
  for (let i = 0; i < 3; i++) { one.voice.words('Turn the phone on its side.'); one.advance(5000); }
  assert.deepEqual(one.heard.map((h) => h.clip), ['dir_side_2', 'dir_side_2', 'dir_side_2']);
});

test('a direction whose recording does not start is said by the iPhone voice instead', async () => {
  const { voice, heard } = rig({ play: () => false });
  voice.words('Give the fence a gentle shake, then let go.', { interrupt: true });
  assert.match(heard[0].clip, /^dir_shake_[12]$/);
  assert.deepEqual(heard[1], { at: 0, say: 'Give the fence a gentle shake, then let go.', options: undefined });
  const late = rig({ play: () => Promise.resolve(false) });
  late.voice.words('Check the court still lines up.');
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(late.heard.map((h) => h.say).filter(Boolean), ['Check the court still lines up.']);
});

test('the level said over and over, as Aim says it: one recording at a time, never over another', () => {
  // Aim: a new direction at most every 2.5 s, whatever was waiting dropped first (hush), the newest in its turn
  const { voice, heard, advance } = rig();
  const said = ['Turn it on the mount: raise the left end a lot.', 'Turn it on the mount: raise the left end a fair bit.',
    'Turn it on the mount: raise the left end a little.', 'Turn it on the mount: raise the right end a little.',
    'Put the far baseline inside the marks. The phone finds the court by itself.'];
  for (const s of said) {
    voice.hush();
    voice.words(s);
    advance(2500);
  }
  advance(20000);
  const starts = heard.filter((h) => h.clip);
  assert.ok(heard.every((h) => !h.say), 'all recorded');
  for (let i = 1; i < starts.length; i++) {
    const before = starts[i - 1];
    assert.ok(starts[i].at >= before.at + Math.round((LENGTHS[before.clip] + PAUSE) * 1000), `${starts[i].clip} waits for ${before.clip}`);
  }
  // one still waiting when a newer came was dropped for it (here the right end's), and the last said is the newest
  assert.deepEqual(starts.map((h) => h.clip.replace(/_\d$/, '')), ['dir_raise_left_lot', 'dir_raise_left_fair', 'dir_raise_left_little', 'dir_aim']);
  // the court found (the chair's, at once) cuts in over a direction, as before
  const found = rig();
  found.voice.words('Turn the phone on its side.');
  found.advance(500);
  found.voice.chair('found', { interrupt: true });
  assert.deepEqual(found.heard.map((h) => [h.at, h.clip]), [[0, found.heard[0].clip], [500, 'chair_found']]);
});

test('Checks, Aim and Calling say their directions through the voice, at the moments they did', () => {
  const checks = read('src/screens/Checks.js');
  assert.ok(checks.includes("import { sayWords } from '../voice';"));
  assert.ok(checks.includes("if (settings.voice) sayWords('Give the fence a gentle shake, then let go.', { interrupt: true });"));
  assert.ok(checks.includes('if (settings.voice) sayWords(words[verdict], { interrupt: true });'));
  const aim = read('src/screens/Aim.js');
  assert.ok(/hush\(\);\s+sayWords\(words(, far \? \{ interrupt: true \} : undefined)?\);/.test(aim), 'Aim drops what was waiting before a new direction');
  // the court found with its far baseline not called is said at once, as the chair's found is
  assert.ok(aim.includes('sayWords(words, far ? { interrupt: true } : undefined);'));
  const calling = read('src/screens/Calling.js');
  for (const s of ['A made-up rally. This is how the calls will sound.', 'Check the court still lines up.', 'That’s the demonstration.']) {
    assert.ok(calling.includes(`sayWords('${s}'`), s);
  }
  // a direction's length is its recording's, so what follows waits for it
  const { voice } = rig();
  const part = voice.words('Mount is solid.');
  assert.equal(part.len, LENGTHS[part.clip]);
  assert.ok(Math.abs(part.len - speakingTime('Mount is solid.')) < 1);
});
