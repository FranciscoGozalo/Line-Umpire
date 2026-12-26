// Reels: whatever is ticked, every match gets one that fits its music, and nothing untrue is ever said in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { playedOut } from '../src/core/sample.js';
import { endMatch, resultOf, startMatch } from '../src/core/match.js';
import { ARCS, LIMITS, checked, deliveryOf, named, numbersIn, plotOf } from '../src/core/story.js';
import { MODEL, askFor, askedPlainly, requestFor, writeLines } from '../src/core/brief.js';
import { ownLines } from '../src/core/lines.js';
import { MUSIC, SECTIONS, USUAL, allSlots, bodyRows, cuesOf, reelOf, saidIn, sectionsOf, slotsOf } from '../src/core/reel.js';
import { narrated, spokenIn, wavSeconds } from '../src/core/narrator.js';
import { gapAt, levels, playings } from '../studio/film.js';

const FOUR = [['Priya', 'Lewis'], ['Callum', 'Rhona']];
const ALL = SECTIONS.map((x) => x.id);
const BODY = { kcal: 486, heart: 139, peak: 172, metres: 3420 };
const at = (day) => `2026-12-${String(day).padStart(2, '0')}T10:30:00.000Z`;
const play = (seed, { players = FOUR, day = 20, final = 'tiebreak', edge = 0, body = null, faults = true } = {}) => playedOut({ at: at(day), players, seed, edge, final, order: '00', body, faults });
const stop = (m, n) => endMatch({ ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: (m.faults || []).slice(0, n) }, Date.parse(m.id) + m.when[n - 1] * 1000).match;
const plotFor = (m, matches = []) => plotOf(m, { matches, said: [true, true] });

// Every kind of match: singles and pairs, named and not, with and without faults and a workout, ended and left.
const kinds = [];
for (let seed = 1; seed <= 300; seed++) {
  let m = play(seed, { players: [FOUR, [['Priya'], ['Callum']], [['Priya'], []], [[], []]][seed % 4], final: seed % 3 ? 'tiebreak' : 'set', edge: (seed % 7) * 0.012, body: seed % 2 ? BODY : null, faults: seed % 5 > 0 });
  if (seed % 9 === 0) m = stop(m, 20 + (seed % 60));
  const plot = plotOf(m, { said: [seed % 5 > 0, seed % 6 > 0] });
  kinds.push({ seed, m, plot, slots: plot && allSlots(m, plot) });
}

// {A} won in three from a match point down.
const escape = play(702, { edge: 0.01, body: BODY });
const plot = plotFor(escape);
const SLOTS = slotsOf(USUAL);
const n = (slot, line, ...facts) => ({ slot, line, facts, tone: 'low' });
const good = () => [
  n('meet', 'Seventy-one minutes. You’ll want all of them.', 'length'), n('sets', 'Neither would let go.'), n('flow', 'Two points in it.', 'margin'),
  n('numbers', 'It gets closer.'), n('turn', 'Nobody saves this.'), n('turned', 'Look again.'), n('after', '{A} won fewer points. The right ones.', 'fewer'),
];
const without = (change) => { const lines = good(); change(lines); return checked({ lines }, plot, SLOTS); };

test('every match has a story, and a line of the app’s own for each page it could have', () => {
  const told = new Set();
  for (const { seed, m, plot: p, slots } of kinds) {
    assert.ok(p, `no story for ${seed}`);
    told.add(p.arc);
    const seen = new Set();
    for (let turn = 0; turn < 3; turn++) {
      const lines = ownLines(p, slots, turn);
      assert.deepEqual(lines.map((l) => l.slot), slots);
      assert.deepEqual(checked({ lines }, p, slots).problems, [], `${seed} ${p.arc}: ${lines.map((l) => l.line).join(' / ')}`);
      seen.add(lines.map((l) => l.line).join('|'));
    }
    assert.equal(seen.size, 3, `Write Another says the same for ${seed}`);
    assert.ok(slots.includes('after') && slots.includes('meet'), String(m.id));
  }
  for (const arc of Object.keys(ARCS)) if (arc !== 'rematch') assert.ok(told.has(arc), `never ${arc}`);
});

test('whatever is ticked, a reel is as long as its music and nothing in it runs into the next', () => {
  const lengths = new Set();
  for (const { seed, m, plot: p, slots } of kinds) {
    const lines = ownLines(p, slots);
    // as it comes, everything, nothing, and a choice of its own
    for (const chosen of [USUAL, ALL, [], ALL.filter((_, i) => (seed >> (i % 8)) & 1)]) {
      for (const slow of [1, 1.35]) {
        const seconds = (part) => (part.who === 'narrator' ? (saidIn(part.words) * slow) / 1000 : null);
        const r = reelOf(m, p, { chosen, lines, seconds });
        const what = `${seed}, ${chosen.join(' ')}, ${slow}`;
        assert.ok(MUSIC.includes(r.ms / 1000) || (r.ms > 60000 && r.ms <= 90000 && r.ms % 1000 === 0), `${what}: ${r.ms}`);
        assert.equal(r.music, Math.min(60, r.ms / 1000));
        lengths.add(r.music);
        assert.equal(r.scenes.at(-1).id, 'result');
        r.scenes.reduce((from, s) => { assert.ok(Math.abs(s.at - from) <= 2, `${what}: a gap before ${s.id}`); return s.at + s.ms; }, r.scenes[0].at);
        assert.ok(Math.abs(r.scenes.at(-1).at + r.scenes.at(-1).ms - r.end) <= 2);
        for (const s of r.scenes) {
          s.parts.reduce((from, x) => { assert.ok(x.at >= from, `${what}: two at once on ${s.id}`); return x.at + x.ms; }, s.at);
          const over = s.parts.length ? s.parts.at(-1).at + s.parts.at(-1).ms - (s.at + s.ms) : 0;
          assert.ok(over <= 0, `${what}: ${s.id} is still talking ${over} ms into the next`);
        }
        const heard = r.scenes.flatMap((s) => s.parts).filter((x) => x.who === 'umpire').map((x) => x.words);
        assert.equal(new Set(heard).size, heard.length, `${what}: a call heard twice`);
        assert.ok(!/NaN|undefined|null–|Infinity/.test(JSON.stringify(r.scenes)), what);
        assert.equal(JSON.stringify(r).includes('kcal'), chosen.includes('body') && !!m.body, 'nothing of anyone’s body unless asked');
      }
    }
  }
  assert.deepEqual([...lengths].sort((a, b) => a - b).filter((x) => x >= 30), [30, 40, 50, 60]);
});

test('the sections are those a match has something for, and the figures are its own', () => {
  const has = (m) => sectionsOf(m, plotFor(m)).filter((x) => x.there).map((x) => x.id);
  assert.deepEqual(has(escape), ALL);
  assert.ok(!has(play(702, { edge: 0.01 })).includes('body'));
  const noFaults = has(play(702, { edge: 0.01, faults: false }));
  assert.ok(!noFaults.includes('serve') && noFaults.includes('numbers'));
  assert.ok(!has(play(702, { players: [['Priya'], ['Callum']] })).includes('players'));
  const r = reelOf(escape, plot, { chosen: ALL, lines: ownLines(plot, allSlots(escape, plot)) });
  const page = (id) => r.scenes.find((s) => s.id === id).data;
  // the last set stays as it stood until the end
  assert.deepEqual(page('sets').rows.map((x) => [x.score.join('–'), x.open]), [['4–6', false], ['6–4', false], ['11–10', true]]);
  assert.deepEqual(page('result').sets.map((x) => x.map(Number)), [[4, 6], [6, 4], [12, 10]]);
  assert.deepEqual(page('last').steps.at(-1).points.map(Number), [11, 10]);
  assert.equal(page('turn').from, '9–10');
  assert.equal(page('turn').to, 'Saved.');
  assert.equal(page('players').players.length, 4);
  for (const s of r.scenes) for (const row of s.data.rows || []) if (row.share) assert.ok(Math.abs(row.share[0] + row.share[1] - 1) < 1e-9);
  // the names keep the match's order: the winner first would say who won
  const lost = kinds.find(({ m, plot: p }) => p.over && resultOf(m).words.startsWith('Callum'));
  assert.ok(reelOf(lost.m, lost.plot).names[0].startsWith('Priya'));
  assert.equal(reelOf(stop(escape, 60), plotFor(stop(escape, 60))).winner, null);
  assert.equal(plotOf(startMatch(escape.setup, Date.parse(at(20)))), null, 'a match with nothing in it has none');
  assert.deepEqual(bodyRows({ kcal: 0, heart: 0, peak: 0, metres: 40 }), []);
});

test('what gives the ending away is kept until it', () => {
  for (const { m, plot: p, slots } of kinds.filter((k) => k.plot.secret)) {
    const r = reelOf(m, p, { chosen: ALL, lines: ownLines(p, slots) });
    const before = JSON.stringify(r.scenes.slice(0, -1).map((s) => [s.data.rows, s.data.steps, s.parts.map((x) => x.words)]));
    assert.ok(!/Game, set/.test(before), String(m.id));
    assert.ok(r.scenes.find((s) => s.id === 'sets').data.rows.at(-1).open);
  }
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
  assert.deepEqual(reelOf(won, p).scenes[0].data.figures.map((f) => f.value), ['2', '0', '2']);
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

test('lines that are true and well made pass, and nothing untrue, unkind or out of place gets through', () => {
  assert.equal(plot.arc, 'escape');
  assert.deepEqual(without(() => {}).problems, []);
  const refused = (what, change) => assert.equal(without(change).ok, false, what);
  refused('a number that is not in the match', (l) => { l[0] = n('meet', 'Ninety minutes of tennis.', 'length'); });
  refused('a number resting on no fact', (l) => { l[0] = n('meet', 'Seventy-one minutes of tennis.'); });
  refused('a number resting on another fact', (l) => { l[0] = n('meet', 'Seventy-one minutes of tennis.', 'fewer'); });
  refused('a fact that does not exist', (l) => { l[0] = n('meet', 'Seventy-one minutes of tennis.', 'aces'); });
  refused('the ending given away', (l) => { l[0] = n('meet', 'This is how {A} won it.'); });
  refused('something a score cannot know', (l) => { l[2] = n('flow', 'Then a forehand down the line.'); });
  refused('he or she', (l) => { l[6] = n('after', 'She won the right ones.'); });
  refused('a time of day', (l) => { l[3] = n('numbers', 'One night to remember.'); });
  refused('a page with no line', (l) => { l.pop(); });
  refused('a page with two', (l) => { l.push(n('after', 'Over to you.')); });
  refused('the same twice', (l) => { l[5] = n('turned', 'It gets closer.'); });
  refused('a line too long to land', (l) => { l[4] = n('turn', 'So it all comes down to this one point here on this court between these friends now.'); });
  refused('a name written out', (l) => { l[6] = n('after', '{C} won the right ones.'); });
  for (const odd of [null, {}, { lines: 'x' }, { lines: [null] }, { lines: [{}] }]) assert.equal(checked(odd, plot, SLOTS).ok, false);
});

test('what is sent to Claude has no name in it and nothing the Watch measured', () => {
  const p = plotFor(escape);
  const slots = allSlots(escape, p);
  const { url, headers, body } = requestFor([{ role: 'user', content: askFor(p, slots) }], slots, 'a-key');
  const sent = JSON.stringify(body);
  for (const name of ['Priya', 'Lewis', 'Callum', 'Rhona', '486', '139', '172', '3420', 'a-key']) assert.ok(!sent.includes(name), name);
  assert.equal(url, 'https://api.anthropic.com/v1/messages');
  assert.equal(headers['x-api-key'], 'a-key');
  assert.equal(body.model, MODEL);
  assert.equal(body.fallbacks, 'default');
  assert.equal(body.output_config.format.type, 'json_schema');
  for (const slot of slots) assert.ok(body.messages[0].content.includes(`\n- ${slot}: `), slot);
  assert.ok(askedPlainly([{ role: 'user', content: askFor(p, slots) }])[0].content.includes('{A}'));
  // each telling starts from somewhere else, and is told what was said before
  assert.notEqual(askFor(p, slots), askFor(p, slots, { turn: 1 }));
  assert.ok(askFor(p, slots, { before: [['Over.', 'Fifth time lucky.']] }).includes('Over. / Fifth time lucky.'));
  assert.equal(named('{A} hold.', p), 'Priya and Lewis hold.');
});

test('Claude is asked, checked, asked again with what was wrong, and otherwise left out', async () => {
  const answer = (lines, stop_reason = 'end_turn') => ({ ok: true, status: 200, json: async () => ({ stop_reason, content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: JSON.stringify({ lines }) }] }) });
  const bad = good(); bad[0] = n('meet', 'Ninety minutes of tennis.', 'length');
  const run = async (...answers) => {
    const asked = [];
    const got = await writeLines(plot, SLOTS, { key: 'k', fetch: async (_, o) => { asked.push(JSON.parse(o.body)); const a = answers[asked.length - 1]; if (a instanceof Error) throw a; return a; } });
    return { ...got, asked };
  };
  assert.deepEqual((await run(answer(good()))).lines.map((l) => l.slot), SLOTS);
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
  assert.equal((await run({ ok: false, status: 529 })).state, 'busy');
  // an account with no credit is told so, whichever way Claude says it
  assert.equal((await run({ ok: false, status: 402 })).state, 'spent');
  assert.equal((await run({ ok: false, status: 400, text: async () => '{"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}' })).state, 'spent');
  assert.equal((await run({ ok: false, status: 400, text: async () => '{}' })).state, 'failed');
  assert.equal((await run({ ok: false, status: 500 })).state, 'failed');
  assert.equal((await run(new Error('no network'))).state, 'offline');
});

/* A stand-in for ElevenLabs: keeps what it is asked for and how many at once. */
function desk({ long = 1, fail = () => null } = {}) {
  const made = new Map();
  const asked = [];
  let now = 0;
  const d = {
    asked, made, most: 0,
    there: (t) => made.has(t),
    record: async (t) => {
      const nth = asked.push(t);
      d.most = Math.max(d.most, ++now);
      await new Promise((ok) => setImmediate(ok));
      now--;
      const no = fail(nth);
      if (no) return no;
      made.set(t, (saidIn(t.replace(/^\[.*?\] /, '')) * long) / 1000);
      return 'ready';
    },
  };
  return d;
}

test('the narrator is recorded as the reel is made: what is said and nothing else, each line once', async () => {
  const lines = ownLines(plot, allSlots(escape, plot));
  const textOf = (part) => deliveryOf(part, plot);
  const job = (d, chosen, more = {}) => ({ reelNow: () => reelOf(escape, plot, { chosen, lines, seconds: (p) => (p.who === 'narrator' ? d.made.get(textOf(p)) : null) }), textOf, there: d.there, record: d.record, ...more });
  const d = desk();
  const seen = [];
  const got = await narrated(job(d, USUAL, { onProgress: (done, of) => seen.push([done, of]) }));
  assert.equal(got.state, 'ready');
  assert.equal(d.asked.length, SLOTS.length, 'the lines of the pages ticked');
  assert.ok(d.asked.every((t) => /^\[.+\] /.test(t)), 'each with its delivery');
  assert.ok(!d.asked.some((t) => /[{}]/.test(t)), 'a side by its name');
  assert.equal(d.most, 2, 'two at a time');
  assert.deepEqual([seen[0], seen.at(-1)], [[0, SLOTS.length], [SLOTS.length, SLOTS.length]]);
  // the same again costs nothing, and one more page only its own line
  assert.equal((await narrated(job(d, USUAL))).state, 'ready');
  assert.equal(d.asked.length, SLOTS.length);
  await narrated(job(d, [...USUAL, 'runs']));
  assert.equal(d.asked.length, SLOTS.length + 1);
  // slower than was thought, with everything ticked: every page is still spoken, and the reel is as long as that takes
  const slow = desk({ long: 1.5 });
  const all = await narrated(job(slow, ALL));
  assert.deepEqual(spokenIn(all.reel).map((p) => p.slot), allSlots(escape, plot));
  for (const p of spokenIn(all.reel)) assert.equal(p.ms, Math.round(slow.made.get(textOf(p)) * 1000));
  // stopped half way: it says why, keeps what it has, and carries on from there
  const off = desk({ fail: (k) => (k === 4 ? 'offline' : null) });
  assert.deepEqual(await narrated(job(off, USUAL)), { state: 'offline' });
  const kept = off.made.size;
  assert.ok(kept >= 3 && kept < SLOTS.length, String(kept));
  assert.equal((await narrated(job(off, USUAL))).state, 'ready');
  assert.equal(off.made.size, SLOTS.length);
  assert.equal((await narrated(job(desk({ fail: () => 'spent' }), USUAL))).state, 'spent');
  assert.equal((await narrated(job(desk(), USUAL, { cancelled: () => true }))).state, 'cancelled');
});

test('what is heard: each at its moment, and only what is asked for', () => {
  const lines = ownLines(plot, allSlots(escape, plot));
  const cues = (options) => cuesOf(reelOf(escape, plot, { lines, ...options }), (p) => [p.who]);
  const who = (all) => all.reduce((x, c) => ({ ...x, [c.hush ? 'hush' : c.data[0]]: (x[c.hush ? 'hush' : c.data[0]] || 0) + 1 }), {});
  assert.deepEqual(who(cues({})), { narrator: SLOTS.length, umpire: 4, hush: 1 });
  assert.deepEqual(who(cues({ narrator: false })), { umpire: 4, hush: 1 });
  assert.deepEqual(who(cues({ umpire: false })), { narrator: SLOTS.length, hush: 1 });
  // the narrator's words are on the screen either way
  const shown = reelOf(escape, plot, { lines, narrator: false });
  assert.equal(shown.scenes.flatMap((s) => s.parts).filter((p) => p.who === 'narrator' && p.words).length, SLOTS.length);
  const long = (narrator) => sectionsOf(escape, plot, { lines, narrator }).reduce((x, y) => x + y.ms, 0);
  assert.ok(long(false) < long(true), 'and it is quicker with nobody saying them');
  // built into 1.0.0 (5) are three tracks: a longer reel still ends on one's last chord
  const old = reelOf(escape, plot, { chosen: ALL, lines, tracks: [25, 30, 40] });
  assert.equal(old.music, 40);
  assert.ok(old.ms > 60000 && old.ms < 80000, String(old.ms));
});

test('the music gives way to a voice and is gone in the silence, and a short track is joined to itself', () => {
  const level = (points, t) => { const i = points.findIndex(([x]) => x > t); if (i < 0) return points.at(-1)[1]; const [a, b] = [points[i - 1], points[i]]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); };
  const p = levels([[1, 3, 0.22], [3.4, 5, 0.22], [5.2, 6.3, 0.03], [6.5, 7, 0.22]]);
  p.reduce((x, y) => { assert.ok(y[0] >= x[0]); return y; });
  assert.equal(level(p, 0), 0.63);
  for (const t of [1, 2.9, 3.2, 4.9]) assert.ok(Math.abs(level(p, t) - 0.22) < 1e-9, `${t}: ${level(p, t)}`);
  assert.ok(level(p, 5.7) < 0.031);
  assert.equal(level(p, 12), 0.63);
  assert.equal(playings(40, 40.1).length, 1);
  for (const [spans, where] of [[[], null], [[[3, 9, 0.22], [20, 24, 0.22], [30, 33, 0.22]], [20, 24]], [[[20, 24, 0.22], [35, 36.1, 0.03]], [35, 36.1]], [[[41, 44, 0.03]], null]]) {
    const [one, two] = playings(55, 40, spans);
    assert.equal(two.at + 40, 55, 'its last chord is the reel’s');
    assert.ok(two.from >= two.at && one.to <= 40 && one.to > two.from, 'both are playing where one gives way');
    if (where) assert.ok(two.from >= where[0] && one.to <= where[1], `${two.from}`);
  }
  // one longer than the reel is heard from part of the way in, so that it ends with it
  assert.deepEqual(playings(25, 40), [{ at: -15, from: 0, to: null }]);
  assert.deepEqual(levels([]), [[0, 0.63]]);
  // where a song's own silence is heard, for the note on it
  assert.equal(gapAt(null, playings(25, 25), 25), null);
  assert.equal(gapAt(12, playings(25, 25), 25), 12);
  assert.equal(gapAt(16, playings(15, 25), 15), 6, 'a longer one is part of the way in');
  assert.equal(gapAt(3, playings(15, 25), 15), null, 'before the reel begins');
  assert.equal(gapAt(12, playings(25, 25), 25, [[11.8, 13, 0.03]]), null, 'the reel is silent there itself');
});

test('a recording’s length is read from the recording', () => {
  const file = readFileSync(new URL('../assets/voice/match.wav', import.meta.url));
  const rate = file.readUInt32LE(28);
  const size = file.readUInt32LE(file.indexOf('data') + 4);
  assert.ok(Math.abs(wavSeconds(file.toString('base64')) - size / rate) < 1e-6);
  assert.equal(wavSeconds(''), 0);
  assert.equal(wavSeconds('SUQzBAAAAAAA'), 0, 'an MP3 isn’t one');
});

test('the turning point is called at the score it shows', () => {
  const WORD = { 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 15: 'fifteen', 30: 'thirty', 40: 'forty', 0: 'love' };
  let many = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const match = playedOut({ at: '2026-12-20T10:00:00.000Z', players: [['Priya'], ['Callum']], seed, edge: 0, final: seed % 2 ? 'tiebreak' : 'set', order: '0' });
    const plot = plotOf(match);
    if (!plot.turn || plot.turn.kind !== 'saved') continue;
    const turn = reelOf(match, plot, { chosen: ['turn'] }).scenes.find((x) => x.id === 'turn');
    const call = turn.parts.find((x) => x.who === 'umpire');
    const score = turn.data.from.split('–');
    if (!call || !score.every((x) => WORD[x])) continue;
    if (plot.turn.count > 1) many++;
    for (const x of score) assert.ok(call.words.toLowerCase().includes(WORD[x]), `${seed}: ${turn.data.from} called ${call.words}`);
  }
  assert.ok(many > 5);
});
