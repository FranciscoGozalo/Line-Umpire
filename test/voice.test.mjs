/* The voice (src/core/voice.js): which recording says a thing, when, and the iPhone voice wherever no recording can.
   Played against a clock and a player that are made up here, so every start is seen. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CHAIR_LINES, IPHONE_VOICE } from '../src/core/calls.js';
import { announce, gameScoreWords, newMatch, point } from '../src/core/score.js';
import { CHAIR_CLIPS, PAUSE, Voice, recordedWords, speakingTime, takesOf, wordsKey } from '../src/core/voice.js';
import { voiceFilesSource } from '../tools/voice-files.mjs';

const root = new URL('..', import.meta.url);
const LENGTHS = JSON.parse(readFileSync(new URL('assets/voice/lengths.json', root), 'utf8'));
const NAMES = Object.keys(LENGTHS);

// A clock that only moves when told, timers on it, and a phone that notes every sound started.
function rig({ loaded = NAMES, play = () => true, phrases = null } = {}) {
  let t = 0;
  let id = 0;
  const timers = new Map();
  const heard = [];
  const voice = new Voice({
    say: (text, options) => { heard.push({ at: t, say: text, options }); },
    playClip: (name) => { heard.push({ at: t, clip: name }); return play(name); },
    lengths: LENGTHS,
    phrases,
    onMissing: (list) => { heard.push({ at: t, missing: list }); },
    now: () => t,
    later: (fn, ms) => { id += 1; timers.set(id, { at: t + ms, fn }); return id; },
    cancel: (k) => timers.delete(k),
    seed: 9,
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
  return { voice, heard, advance, pending: () => timers.size };
}

test('src/voice-files.js lists every recording, with its length, and is up to date', () => {
  const wavs = readdirSync(new URL('assets/voice/', root)).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -4)).sort();
  assert.deepEqual([...NAMES].sort(), wavs);
  const text = readFileSync(new URL('src/voice-files.js', root), 'utf8');
  assert.equal(text, voiceFilesSource(), 'run node tools/voice-files.mjs');
  for (const n of wavs) assert.ok(text.includes(`require('../assets/voice/${n}.wav')`), n);
});

test('the recordings: takes of "Out" and "Fault" at each strength, and the sentences they say', () => {
  assert.deepEqual(takesOf(NAMES), { tight: 5, firm: 5, clear: 4 });
  assert.deepEqual(takesOf(NAMES, 'fault'), { tight: 5, firm: 3, clear: 4 });
  const words = recordedWords(NAMES);
  assert.equal(words.get(wordsKey('Fifteen–love.')), 'score_fifteen_love');
  assert.equal(words.get(wordsKey('Deuce. Deciding point.')), 'score_deuce_deciding');
  assert.equal(words.get(wordsKey('Play.')), 'chair_resumed');
  for (const [id, clip] of Object.entries(CHAIR_CLIPS)) {
    assert.ok(NAMES.includes(clip), `${clip} is recorded`);
    assert.equal(words.get(wordsKey(CHAIR_LINES[id])), clip, `${id}: its words are the recording's`);
  }
});

test('every score in a game that names nobody has its recording', () => {
  const said = new Set();
  for (const noAd of [false, true]) {
    for (const server of [0, 1]) {
      // every way a game can go, to a few points past deuce
      const walk = (s, depth) => {
        const w = gameScoreWords(s);
        if (w && !/Advantage/.test(w)) said.add(`${w}.`);
        if (depth === 0 || s.games[0] + s.games[1] > 0) return;
        walk(point(s, 0).state, depth - 1);
        walk(point(s, 1).state, depth - 1);
      };
      walk(newMatch({ names: ['A', 'B'], server, format: { noAd } }), 9);
    }
  }
  const words = recordedWords(NAMES);
  const missing = [...said].filter((t) => !words.has(wordsKey(t)));
  assert.deepEqual(missing, []);
  assert.equal(said.size, 16);
});

test('"Out" plays at once, a different take each time, and never the same twice running', () => {
  const { voice, heard, pending } = rig();
  const takes = [];
  for (let i = 0; i < 20; i++) takes.push(voice.line('tight').clip);
  assert.equal(heard.length, 20);
  assert.ok(heard.every((h) => h.at === 0 && /^line_out_tight_[1-5]$/.test(h.clip)));
  for (let i = 1; i < takes.length; i++) assert.notEqual(takes[i], takes[i - 1]);
  assert.deepEqual([...new Set(takes.slice(0, 5))].sort(), ['line_out_tight_1', 'line_out_tight_2', 'line_out_tight_3', 'line_out_tight_4', 'line_out_tight_5']);
  assert.equal(pending(), 0, 'nothing waits on a timer');
});

test('without its recording, "Out" is the iPhone voice at that strength, at once', () => {
  const { voice, heard } = rig({ loaded: [] });
  voice.line('clear');
  assert.deepEqual(heard, [{ at: 0, say: 'Out', options: IPHONE_VOICE.clear }]);
});

test('a recording that does not start is said by the iPhone voice instead', async () => {
  const { voice, heard } = rig({ play: () => false });
  voice.line('firm');
  assert.equal(heard[0].clip.startsWith('line_out_firm_'), true);
  assert.deepEqual(heard[1], { at: 0, say: 'Out', options: IPHONE_VOICE.firm });
  // the build's player answers later: the same
  const late = rig({ play: () => Promise.resolve(false) });
  late.voice.chair('ready');
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(late.heard.map((h) => h.clip || h.say), ['chair_ready', CHAIR_LINES.ready]);
  // or fails outright
  const thrown = rig({ play: () => { throw new Error('gone'); } });
  thrown.voice.chair('off');
  assert.deepEqual(thrown.heard.map((h) => h.say).filter(Boolean), [CHAIR_LINES.off]);
});

test('the score waits for the "Out" before it, then its sentences play one after another', () => {
  const { voice, heard, advance } = rig();
  voice.line('tight');
  const out = LENGTHS[heard[0].clip];
  voice.score(['Thirty–all.', 'Play.']);
  assert.equal(heard.length, 1, 'nothing over the "Out"');
  advance(out * 1000 + PAUSE * 1000);
  assert.deepEqual(heard.map((h) => h.clip), [heard[0].clip, 'score_thirty_all']);
  advance(LENGTHS.score_thirty_all * 1000 + PAUSE * 1000);
  assert.equal(heard[2].clip, 'chair_resumed');
  assert.equal(heard[2].at, Math.round((out + PAUSE + LENGTHS.score_thirty_all + PAUSE) * 1000));
});

test('a score with a sentence no recording says is the iPhone voice for all of it, and the rest is asked for', () => {
  const { voice, heard } = rig();
  voice.score(['Game, Sam.', 'First game.', 'Change ends.']);
  assert.deepEqual(heard[0], { at: 0, missing: ['Game, Sam.', 'First game.', 'Change ends.'] });
  assert.deepEqual(heard[1], { at: 0, say: 'Game, Sam. First game. Change ends.', options: undefined });
  const mixed = rig();
  mixed.voice.score(['Thirty–all.', 'Change ends.']);
  assert.deepEqual(mixed.heard.map((h) => h.say || h.missing), [['Change ends.'], 'Thirty–all. Change ends.']);
});

test('a sentence made in The Tennis Broker voice plays as a recording', () => {
  const made = new Map([['Game, Sam.', { clip: 'phrase_a', len: 1.1 }], ['First game.', { clip: 'phrase_b', len: 0.9 }], ['Change ends.', { clip: 'phrase_c', len: 0.8 }]]);
  const { voice, heard, advance } = rig({ phrases: { lookup: (w) => made.get(w) || null } });
  voice.score(['Game, Sam.', 'First game.', 'Change ends.']);
  advance(10000);
  assert.deepEqual(heard.map((h) => h.clip), ['phrase_a', 'phrase_b', 'phrase_c']);
  assert.deepEqual(heard.map((h) => h.at), [0, 1400, 2600]);
});

test('a chair line that interrupts drops what was waiting; hush drops it too, and leaves what plays', () => {
  const { voice, heard, advance, pending } = rig();
  voice.chair('ready');
  voice.score(['Fifteen–love.']);
  assert.equal(pending(), 1);
  voice.chair('moved', { interrupt: true });
  advance(20000);
  assert.deepEqual(heard.map((h) => h.clip), ['chair_ready', 'chair_moved']);
  const quiet = rig();
  quiet.voice.chair('test');
  quiet.voice.line('firm', { inTurn: true });
  quiet.voice.hush();
  quiet.advance(20000);
  assert.deepEqual(quiet.heard.map((h) => h.clip), ['chair_test']);
  assert.equal(quiet.pending(), 0);
});

test('a test call: the chair, then an "Out" in its turn', () => {
  const { voice, heard, advance } = rig();
  voice.chair('test', { interrupt: true });
  voice.line('firm', { inTurn: true });
  advance(10000);
  assert.equal(heard[0].clip, 'chair_test');
  assert.match(heard[1].clip, /^line_out_firm_[1-4]$/);
  assert.equal(heard[1].at, Math.round((LENGTHS.chair_test + PAUSE) * 1000));
});

test('words with no recording wait their turn too, timed as the iPhone voice speaks', () => {
  const { voice, heard, advance } = rig({ loaded: [] });
  voice.words('Check the court still lines up.');
  voice.chair('battery');
  advance(1000);
  assert.equal(heard.length, 1);
  advance(10000);
  assert.equal(heard[1].say, CHAIR_LINES.battery);
  assert.equal(heard[1].at, Math.round((speakingTime('Check the court still lines up.') + PAUSE) * 1000));
});

test('the chair announces a game in one voice: recorded when every sentence is', () => {
  const { voice } = rig();
  let s = newMatch({ names: ['Sam', 'Morag'] });
  let r = point(s, 0);
  assert.deepEqual(voice.plan(announce(r.state, r.events)).parts.map((p) => p.clip), ['score_fifteen_love']);
  for (let i = 0; i < 3; i++) { r = point(r.state, 0); }
  const said = announce(r.state, r.events);
  assert.deepEqual(said, ['Game, Sam.', 'First game.', 'Change ends.']);
  assert.equal(voice.plan(said).parts.length, 1);
  assert.equal(voice.plan(said).parts[0].say, undefined);
  assert.equal(voice.plan(said).parts[0].words, 'Game, Sam. First game. Change ends.');
});

test('Calling, Aim and the Speaker step say everything through the voice, never the iPhone voice directly', () => {
  for (const file of ['src/screens/Calling.js', 'src/screens/Aim.js', 'src/screens/Speaker.js']) {
    const text = readFileSync(new URL(file, root), 'utf8');
    assert.ok(!/\bsay\(/.test(text), `${file} calls say() itself`);
    assert.ok(/from '\.\.\/voice'/.test(text), `${file} uses src/voice.js`);
  }
  const calling = readFileSync(new URL('src/screens/Calling.js', root), 'utf8');
  for (const id of ['moved', 'resumed', 'hot', 'battery', 'off', 'ready']) assert.ok(calling.includes(`sayChair('${id}'`), id);
  // "Out", or for a serve out of its box "Fault", from its own takes
  assert.ok(calling.includes("sayLine(call.level, serve ? { call: 'fault' } : undefined)"));
  // Aim: the court found and not found are the chair's recorded lines, said at once
  const aim = readFileSync(new URL('src/screens/Aim.js', root), 'utf8');
  assert.ok(/sayChair\(chair, \{ interrupt: true \}\)/.test(aim) && aim.includes("'found'") && aim.includes("'notFound'"));
});

test('a serve’s Fault has takes of its own, named as Out’s are', () => {
  const names = ['line_fault_firm_1', 'line_fault_firm_2', 'line_fault_clear_1', 'line_out_firm_1'];
  assert.deepEqual(takesOf(names, 'fault'), { clear: 1, firm: 2, tight: 0 });
  assert.deepEqual(takesOf(names), { clear: 0, firm: 1, tight: 0 });
  const played = [];
  const v = new Voice({ say: () => {}, playClip: (n) => { played.push(n); return Promise.resolve(true); }, lengths: Object.fromEntries(names.map((n) => [n, 0.4])), seed: 3 });
  v.loaded(names);
  const part = v.line('firm', { call: 'fault' });
  assert.equal(part.words, 'Fault');
  assert.match(part.clip, /^line_fault_firm_[12]$/);
  // no recording of a tight Fault: the iPhone voice says it
  assert.equal(v.line('tight', { call: 'fault' }).clip, undefined);
});
