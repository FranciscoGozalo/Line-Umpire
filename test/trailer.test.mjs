// Trailers: every match gets one, whatever happened in it, and nothing untrue is ever said in one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { playedOut } from '../src/core/sample.js';
import { endMatch, resultOf } from '../src/core/match.js';
import { ARCS, LIMITS, checked, cuesOf, cutOf, named, numbersIn, plotOf, trailerOf } from '../src/core/trailer.js';
import { MODEL, askFor, askedPlainly, requestFor, writeTrailer } from '../src/core/trailerBrief.js';
import { linesOf, ownTrailer } from '../src/core/trailerWords.js';

const FOUR = [['Priya', 'Lewis'], ['Callum', 'Rhona']];
const at = (day) => `2026-12-${String(day).padStart(2, '0')}T10:30:00.000Z`;
const play = (seed, { players = FOUR, day = 20, final = 'tiebreak', edge = 0 } = {}) => playedOut({ at: at(day), players, seed, edge, final, order: '00' });
const stop = (m, n) => endMatch({ ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: (m.faults || []).slice(0, n) }, Date.parse(m.id) + m.when[n - 1] * 1000).match;
const plotFor = (m, matches = []) => plotOf(m, { matches, said: [true, true] });

// {A} won in three from a match point down.
const escape = play(702, { edge: 0.01 });
const plot = plotFor(escape);
const call = (kind, p = plot) => p.calls.find((c) => c.kind === kind).id;
const n = (line, ...facts) => ({ who: 'narrator', line, facts, tone: 'low', call: '' });
const u = (id) => ({ who: 'umpire', line: '', facts: [], tone: 'low', call: id });
const hush = { who: 'silence', line: '', facts: [], tone: 'low', call: '' };
const good = () => [
  n('Seventy-one minutes of tennis. Two points in it.', 'length', 'margin'), u(call('setB')),
  n('A set gone. Three–one down in the next.', 'setdown', 'back'), u(call('level')),
  n('So it comes down to this.'), u(call('matchpoint')), hush, n('Not yet.'), u(call('end')),
  n('{A} won fewer points. They won the right ones.', 'fewer'),
];
const without = (change) => { const beats = good(); change(beats); return checked({ beats }, plot); };

test('every match has a story, and Umpire can tell it by itself', () => {
  const told = new Map();
  const music = new Map();
  for (let seed = 1; seed <= 420; seed++) {
    const players = [FOUR, [['Priya'], ['Callum']], [['Priya'], []], [[], []]][seed % 4];
    let m = play(seed, { players, final: seed % 3 ? 'tiebreak' : 'set', edge: (seed % 7) * 0.012 });
    if (seed % 9 === 0) m = stop(m, 20 + (seed % 60));
    const p = plotOf(m, { said: [seed % 5 > 0, seed % 6 > 0] });
    assert.ok(p, `no story for ${seed}`);
    told.set(p.arc, (told.get(p.arc) || 0) + 1);
    const seen = new Set();
    for (let turn = 0; turn < 3; turn++) {
      const beats = ownTrailer(p, { turn });
      assert.ok(beats, `nothing to say for ${seed}, ${p.arc}`);
      const read = checked({ beats }, p);
      assert.deepEqual(read.problems, [], `${seed} ${p.arc}: ${linesOf(beats).join(' / ')}`);
      const cut = cutOf(beats, p);
      assert.equal(cut.over, 0);
      assert.ok(LIMITS.music.includes(cut.music));
      cut.parts.reduce((from, x) => { assert.ok(x.at >= from, 'one at a time'); return x.at + x.ms; }, 0);
      assert.ok(cut.end <= cut.ms - 3000, 'the last page has its time');
      music.set(cut.music, true);
      seen.add(linesOf(beats).join('|'));
    }
    assert.ok(seen.size > 1, `the same words every time for ${seed}`);
  }
  for (const arc of Object.keys(ARCS)) if (arc !== 'rematch') assert.ok(told.get(arc), `never ${arc}`);
});

test('a side that had always lost to these players, and then did not, is a rematch', () => {
  const winners = (m) => resultOf(m).words.startsWith('Priya');
  const lost = []; let won = null;
  for (let seed = 1; !won || lost.length < 2; seed++) {
    const m = play(seed, { day: lost.length + 1 });
    if (!winners(m)) { if (lost.length < 2) lost.push(m); } else if (plotFor(play(seed, { day: 9 })).arc === 'control') won = play(seed, { day: 9 });
  }
  const p = plotFor(won, [won, ...lost]);
  assert.equal(p.arc, 'rematch');
  assert.ok(p.facts.some((f) => f.id === 'firstwin'));
  const beats = ownTrailer(p);
  assert.deepEqual(checked({ beats }, p).problems, []);
  // a match that hasn't happened yet is no part of the past
  assert.equal(plotFor(won, [won, ...lost.map((m) => ({ ...m, id: at(12) }))]).arc, 'control');
});

test('numbers are heard in words and in figures', () => {
  const has = (line, ...want) => assert.deepEqual([...numbersIn(line)].map(Number).sort((a, b) => a - b), want.sort((a, b) => a - b), line);
  has('Seventy-one minutes.', 71);
  has('A hundred and seventy-eight points. Four in it.', 178, 4);
  has('Three–one down in the next.', 3, 1);
  has('So it comes down to this.');
});

test('a script that is true and well made passes', () => {
  assert.equal(without((b) => { b[4] = n('Two sets. Not enough to settle it.', 'shape'); }).ok, true);
  assert.equal(without((b) => { b[4] = n('Second best for most of it.'); }).ok, true);
  assert.equal(plot.arc, 'escape');
  assert.deepEqual(checked({ beats: good() }, plot).problems, []);
});

test('nothing untrue, unkind or out of place gets through', () => {
  const refused = (what, change) => assert.equal(without(change).ok, false, what);
  refused('a number that is not in the match', (b) => { b[0] = n('Ninety minutes of tennis.', 'length'); });
  refused('a number resting on no fact', (b) => { b[0] = n('Seventy-one minutes of tennis.'); });
  refused('a number resting on another fact', (b) => { b[0] = n('Seventy-one minutes of tennis.', 'fewer'); });
  refused('a fact that does not exist', (b) => { b[0] = n('Seventy-one minutes of tennis.', 'aces'); });
  refused('the ending given away', (b) => { b[0] = n('This is how {A} won it.'); });
  refused('something a score cannot know', (b) => { b[2] = n('A set gone. Then a forehand down the line.'); });
  refused('he or she', (b) => { b[9] = n('She won the right ones.'); });
  refused('a time of day', (b) => { b[4] = n('One night to remember.'); });
  refused('calls out of order', (b) => { [b[1], b[3]] = [b[3], b[1]]; });
  refused('a call nobody made', (b) => { b[1] = u('call99'); });
  refused('two silences', (b) => { b.splice(3, 0, hush); });
  refused('more than one line after the last call', (b) => { b.push(n('Over to you.')); });
  refused('no end', (b) => { b.splice(8, 1); });
  refused('a line too long to land', (b) => { b[4] = n('So it all comes down to this one point here on this court between these friends now.'); });
  refused('a name written out', (b) => { b[9] = n('{C} won the right ones.'); });
  for (const odd of [null, {}, { beats: 'x' }, { beats: [null] }, { beats: [{}] }]) assert.equal(checked(odd, plot).ok, false);
});

test('what is drawn and heard follows the script', () => {
  const beats = checked({ beats: good() }, plot).beats;
  const film = trailerOf(escape, plot, beats, { day: 'Sun 20 Dec' });
  assert.equal(film.title, 'The Escape');
  assert.deepEqual(film.names, ['Priya & Lewis', 'Callum & Rhona']);
  assert.equal(film.parts.at(-1).words, 'Priya and Lewis won fewer points. They won the right ones.');
  assert.equal(film.parts.filter((x) => x.who === 'umpire').at(-1).board.points, null);
  const cues = cuesOf(film, (x) => (x.who === 'umpire' ? [`${x.call}.wav`] : null));
  assert.deepEqual(cues.map((c) => c.data.length), beats.map((b) => (b.who === 'umpire' ? 1 : 0)));
  assert.equal(cues.filter((c) => c.hush).length, 1);
  // a line that takes longer to say moves everything after it, and never runs into it
  const slow = cutOf(beats, plot, (b) => (b.who === 'narrator' ? 3 : null));
  slow.parts.reduce((from, x) => { assert.ok(x.at >= from); return x.at + x.ms; }, 0);
});

test('what is sent has no name in it and nothing the Watch measured', () => {
  const m = { ...escape, effort: { heart: 151, most: 178, energy: 612, distance: 4.2 }, body: { heart: 151 } };
  const p = plotFor(m);
  const { url, headers, body } = requestFor([{ role: 'user', content: askFor(p) }], 'a-key');
  const sent = JSON.stringify(body);
  for (const name of ['Priya', 'Lewis', 'Callum', 'Rhona', '151', '178', '612']) assert.ok(!sent.includes(name), name);
  assert.ok(!sent.includes('a-key'));
  assert.equal(url, 'https://api.anthropic.com/v1/messages');
  assert.equal(headers['x-api-key'], 'a-key');
  assert.equal(body.model, MODEL);
  assert.equal(body.fallbacks, 'default');
  assert.equal(body.output_config.format.type, 'json_schema');
  assert.ok(askedPlainly([{ role: 'user', content: askFor(p) }])[0].content.includes('{A}'));
  // each telling starts from somewhere else, and is told what was said before
  assert.notEqual(askFor(p), askFor(p, { turn: 1 }));
  assert.ok(askFor(p, { before: [['Over.', 'Fifth time lucky.']] }).includes('Over. … Fifth time lucky.'));
  assert.equal(named('{A} hold.', p), 'Priya and Lewis hold.');
});

test('Claude is asked, checked, asked again with what was wrong, and otherwise left out', async () => {
  const answer = (beats, stop_reason = 'end_turn') => ({ ok: true, status: 200, json: async () => ({ stop_reason, content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: JSON.stringify({ beats }) }] }) });
  const bad = good(); bad[0] = n('Ninety minutes of tennis.', 'length');
  const run = async (...answers) => {
    const asked = [];
    const got = await writeTrailer(plot, { key: 'k', fetch: async (_, o) => { asked.push(JSON.parse(o.body)); const a = answers[asked.length - 1]; if (a instanceof Error) throw a; return a; } });
    return { ...got, asked };
  };
  assert.equal((await run(answer(good()))).state, 'ready');
  const twice = await run(answer(bad), answer(good()));
  assert.equal(twice.state, 'ready');
  assert.deepEqual(twice.asked[1].messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.equal(twice.asked[1].messages[1].content[0].signature, 's', 'its thinking goes back as it came');
  assert.match(twice.asked[1].messages[2].content, /inety|90/);
  const never = await run(answer(bad), answer(bad), answer(bad));
  assert.equal(never.state, 'unusable');
  assert.equal(never.asked.length, 3);
  assert.equal((await run(...Array(3).fill(answer(good(), 'refusal')))).state, 'unusable');
  assert.equal((await run(answer(good(), 'schema_enforcement_failed'), answer(good()))).state, 'ready');
  assert.equal((await run({ ok: false, status: 401 })).state, 'refused');
  assert.equal((await run({ ok: false, status: 429 })).state, 'busy');
  assert.equal((await run({ ok: false, status: 529 })).state, 'offline');
  assert.equal((await run(new Error('no network'))).state, 'offline');
});
