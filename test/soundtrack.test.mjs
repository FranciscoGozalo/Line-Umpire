/* A reel's music follows its story (src/core/soundtrack.js; Francisco, 27 December 2026: "The music prompts should use the text output
   to support the story, right now the music quality is very poor"): what is asked of ElevenLabs is scored to the reel it is for, and
   says nothing of the match but its shape. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { playedOut, pastMatches } from '../src/core/sample.js';
import { endMatch } from '../src/core/match.js';
import { ARCS, TONES, plotOf } from '../src/core/story.js';
import { SECTIONS, reelOf } from '../src/core/reel.js';
import { STYLES } from '../src/core/styles.js';
import { GENRES, SONGS, genreOf, songRequest } from '../src/core/songs.js';
import { ownTelling } from '../src/core/telling.js';
import { scoreOf, scoreWords } from '../src/core/soundtrack.js';

const ALL = SECTIONS.map((x) => x.id);
const SCENE = { part: 'morning', time: '10:30', minutes: 71, indoors: false, weather: null };
const WHO = [['Maximiliano Augusto Ferreira Carvalho', 'Bartholomew Abercrombie'], ['Alexandrina Castelo', 'Wilhelmina Ravensworth']];
const at = (day) => `2026-12-${String(day).padStart(2, '0')}T10:30:00.000Z`;
const stop = (m, n, retired = null) => endMatch({ ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: (m.faults || []).slice(0, n) }, Date.parse(m.id) + m.when[n - 1] * 1000, retired).match;

// Reels of every kind of story, told in every style, with the sections ticked a few ways.
function reels() {
  const out = [];
  for (let seed = 1; seed <= 160; seed++) {
    let m = playedOut({ at: at(1 + (seed % 27)), players: seed % 3 ? WHO : [[WHO[0][0]], [WHO[1][0]]], seed, edge: (seed % 7) * 0.012, final: seed % 3 ? 'tiebreak' : 'set', order: '00' });
    if (seed % 9 === 0) m = stop(m, 20 + (seed % 60), seed % 18 === 0 ? seed % 4 >> 1 : null);
    const plot = plotOf(m, { matches: [], heard: () => true, scene: SCENE });
    const style = STYLES[seed % STYLES.length].id;
    const chosen = seed % 4 === 0 ? ALL : seed % 4 === 1 ? ['meet', 'sets', 'flow', 'numbers', 'turn'] : seed % 4 === 2 ? ['meet', 'turn', 'last'] : ['sets'];
    const { lines, title } = ownTelling(m, plot, chosen, { style });
    out.push({ m, plot, style, reel: reelOf(m, plot, { chosen, day: 'Sun, Dec 20', lines, title, narrator: true }) });
  }
  return out;
}

test('every kind of story and every way of telling it has its own sound', () => {
  const made = reels();
  const arcs = new Set(made.map((x) => x.plot.arc));
  assert.ok(arcs.size >= 8, [...arcs].join(' '));
  // each arc and each style there is says something, and no two the same
  const about = new Map();
  for (const arc of Object.keys(ARCS)) {
    const { about: a } = scoreOf(made[0].reel, { ...made[0].plot, arc }, 'trailer');
    assert.ok(a && /\.$/.test(a), arc);
    about.set(a, arc);
  }
  assert.equal(about.size, Object.keys(ARCS).length);
  const told = new Set(STYLES.map((s) => scoreOf(made[0].reel, made[0].plot, s.id).told));
  assert.equal(told.size, STYLES.length);
  assert.ok(![...told].includes(''));
});

test('the score follows the reel: each cue at its page’s own moment, in order, ending on the reel’s last second', () => {
  for (const { reel, plot, style } of reels()) {
    const score = scoreOf(reel, plot, style);
    assert.equal(score.seconds, Math.round(reel.ms / 1000));
    assert.equal(score.cues[0].at, 0);
    assert.match(score.cues[0].does, /^Start at once/);
    assert.ok(score.cues.length <= 5, `${score.cues.length} cues`);
    const times = [...score.cues.map((c) => c.at), score.close.at];
    for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1], `${times.join(' ')}`);
    assert.ok(score.close.at < score.seconds);
    // every cue after the first is where a page of the reel begins
    const starts = new Set(reel.scenes.map((s) => Math.round(s.at / 1000)));
    for (const c of score.cues.slice(1)) assert.ok(starts.has(c.at), `${c.at}: ${c.does}`);
    const result = reel.scenes.find((s) => s.id === 'result');
    assert.equal(score.close.at, Math.round((result ? result.at : reel.end) / 1000));
    // no two cues the same, one after the other
    for (let i = 1; i < score.cues.length; i++) assert.notEqual(score.cues[i].does, score.cues[i - 1].does);
    // a story left open isn't closed, and one cut short has no triumph
    if (plot.arc === 'unfinished') assert.match(score.end, /left hanging/);
    else if (plot.arc === 'retired') assert.match(score.end, /softly/);
    else assert.match(score.end, /resolved final hit/);
  }
});

test('a line’s tone is heard where its page is', () => {
  const { m, plot } = reels().find((x) => x.plot.arc !== 'unfinished' && x.plot.arc !== 'retired');
  const chosen = ['meet', 'sets', 'flow', 'turn'];
  const { lines, title } = ownTelling(m, plot, chosen, { style: 'trailer' });
  for (const tone of TONES) {
    // every line said so, the turning point's among them
    const toned = lines.map((l) => ({ ...l, tone }));
    const reel = reelOf(m, plot, { chosen, day: 'Sun, Dec 20', lines: toned, title, narrator: true });
    const score = scoreOf(reel, plot, 'trailer');
    const turn = reel.scenes.find((s) => s.id === 'turn');
    const there = score.cues.find((c) => c.at === Math.round(turn.at / 1000));
    assert.ok(there, `${tone}: nothing at the turning point`);
    assert.match(there.does, /^the turning point: /);
    if (tone === 'still') assert.match(there.does, /break it down to the bass pulse|hold it there/);
    if (tone === 'struck') assert.match(there.does, /drop into the full beat/);
    if (tone === 'building') assert.match(there.does, /build/);
  }
  // quiet is asked for as something still playing, never as silence
  const quiet = reelOf(m, plot, { chosen, day: 'Sun, Dec 20', lines: lines.map((l) => ({ ...l, tone: 'still' })), title, narrator: true });
  assert.ok(!/silen|stop|pause/i.test(scoreWords(scoreOf(quiet, plot, 'trailer'))));
});

test('a genre follows the story as its players would: a drop is a machine’s, a chorus a band’s, and a lounge has neither', () => {
  const words = (plays) => reels().flatMap(({ reel, plot, style }) => { const s = scoreOf(reel, plot, style, plays); return [...s.cues.map((c) => c.does), s.close.does, s.end]; }).join('. ');
  assert.match(words('machine'), /drop/);
  assert.match(words('band'), /chorus/);
  assert.ok(!/drop|filter/.test(words('band')));
  assert.ok(!/drop|filter|chorus|final hit/.test(words('soft')));
  // each at the same moments, and one that isn't said is a machine's, as it was
  for (const { reel, plot, style } of reels().slice(0, 40)) {
    const at = (plays) => scoreOf(reel, plot, style, plays).cues.map((c) => c.at);
    assert.deepEqual(at('band'), at('machine'));
    assert.deepEqual(at('soft'), at('machine'));
    assert.deepEqual(scoreOf(reel, plot, style), scoreOf(reel, plot, style, 'machine'));
  }
  assert.deepEqual(GENRES.map((g) => g.plays), ['machine', 'band', 'soft', 'machine', 'band', 'band']);
});

test('what ElevenLabs is asked says nothing of the match but its shape', () => {
  for (const { m, reel, plot, style } of reels()) {
    for (const song of SONGS) {
      const { made, plays } = genreOf(song.id);
      const score = scoreOf(reel, plot, style, plays);
      const { url, body } = songRequest(song.id, reel.ms / 1000, score);
      assert.equal(url, 'https://api.elevenlabs.io/v1/music');
      assert.deepEqual([body.music_length_ms, body.force_instrumental, body.model_id], [reel.ms, true, 'music_v2_5']);
      const asked = body.prompt;
      assert.ok(asked.startsWith(`${song.sound}. Instrumental only. `));
      assert.ok(asked.length < 1900, `${asked.length} characters`);
      assert.ok(!/undefined|null|NaN|\{|\}/.test(asked), asked);
      // nobody's name, in whole or in part
      for (const word of m.setup.players.flat().join(' ').split(/\s+/).filter((w) => w.length > 2)) assert.ok(!asked.toLowerCase().includes(word.toLowerCase()), `${word} in: ${asked}`);
      // none of the story's sentences
      for (const part of reel.scenes.flatMap((s) => s.parts)) if (part.words && part.words.length > 12) assert.ok(!asked.includes(part.words), part.words);
      // no score: the only figures are the style's tempo, the film's length and its moments
      const figures = asked.slice(song.sound.length).replace(made, '').match(/\d+(:\d+)?/g) || [];
      const moments = new Set([score.seconds, ...score.cues.map((c) => c.at), score.close.at].flatMap((s) => [String(s), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`]));
      // one way of writing a moment all through
      assert.equal(/\d:\d\d/.test(asked.slice(song.sound.length)), score.seconds > 60, asked);
      for (const f of figures) assert.ok(moments.has(f), `${f} in: ${asked}`);
      assert.ok(asked.includes(`${score.end} at `) && asked.includes('with no fade-out'));
    }
    const score = scoreOf(reel, plot, style);
    // where ElevenLabs can't take that, the same in the format songs had before, and then exactly what was asked before
    const [a, b, c] = [0, 1, 2].map((way) => songRequest('garage', reel.ms / 1000, score, way));
    assert.equal(b.body.prompt, a.body.prompt);
    assert.ok(b.url.endsWith('?output_format=mp3_44100_128') && c.url === b.url);
    assert.deepEqual(c.body, songRequest('garage', reel.ms / 1000, null, 2).body);
    assert.ok(c.body.prompt.includes('from the very first beat'));
  }
});

test('the page says what a composed song does, and passes the reel’s score wherever one is composed', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  assert.ok(read('src/screens/Reel.js').includes('composeSong(music, next.ms / 1000, about, scoreOf(next, plot, style, genreOf(music).plays))'));
  assert.ok(read('src/screens/ReelSound.js').includes('composeSong(id, seconds, { match, label }, score(genreOf(id).plays))'));
  assert.ok(read('src/screens/ReelSound.js').includes('to follow this reel’s story'));
  assert.ok(read('src/songs.js').includes('await ask(style, seconds, score)'));
});
