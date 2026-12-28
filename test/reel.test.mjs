// Reels: whatever is ticked, every match gets one that fits its music, and nothing untrue is ever said in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statsOf } from '../src/core/stats.js';
import { pastMatches, playedOut } from '../src/core/sample.js';
import { endMatch, give, resultOf, setupOf, startMatch, editMatch } from '../src/core/match.js';
import { ARCS, checked, deliveryOf, named, numbersIn, plotOf, titleOf } from '../src/core/story.js';
import { MODEL, askFor, askedPlainly, readPasted, requestFor, scriptFrom, tellable, writeStory } from '../src/core/brief.js';
import { gamesIn } from '../src/core/log.js';
import { chanceOf } from '../src/core/odds.js';
import { newScore, point } from '../src/core/score.js';
import { saidOf, stepped } from '../src/core/stream.js';
import { ownTelling } from '../src/core/telling.js';
import { written } from '../tools/pretend-claude.mjs';
import { MUSIC, SECTIONS, USUAL, bodyRows, cuesOf, inPages, reelOf, saidIn, sectionsOf, slotsFor, slotsOf, ticked } from '../src/core/reel.js';
import { narrated, spokenIn, wavSeconds } from '../src/core/narrator.js';
import { soundSeconds } from '../src/core/sound.js';
import { gapAt, levels, playings } from '../studio/film.js';
import { drawPicture } from '../studio/picture.js';
import { drawFrame } from '../studio/reel.js';
import { pictureOf, saidOf as pictureSaid } from '../src/core/picture.js';
import { crossing, wordsOn } from './support/page.mjs';
import { SLOTS, TELL, escape, good, n, plot } from './support/story.mjs';
import { BEHIND, shaped } from './support/shape.mjs';

const FOUR = [['Priya', 'Lewis'], ['Callum', 'Rhona']];
const ALL = SECTIONS.map((x) => x.id);
const BODY = { kcal: 486, heart: 139, peak: 172, metres: 3420 };
const at = (day) => `2026-12-${String(day).padStart(2, '0')}T10:30:00.000Z`;
const play = (seed, { players = FOUR, day = 20, final = 'tiebreak', edge = 0, body = null, faults = true, shots = false } = {}) => playedOut({ at: at(day), players, seed, edge, final, order: '00', body, faults, shots });
const stop = (m, n, retired = null) => endMatch({ ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: (m.faults || []).slice(0, n) }, Date.parse(m.id) + m.when[n - 1] * 1000, retired).match;
const SCENE = { part: 'morning', time: '10:30', minutes: 71, indoors: false, weather: null };
const plotFor = (m, matches = []) => plotOf(m, { matches, heard: () => true, scene: SCENE });

// Every kind of match: singles and pairs, named and not, with and without faults and a workout, ended and left.
const kinds = [];
for (let seed = 1; seed <= 300; seed++) {
  let m = play(seed, { players: [FOUR, [['Priya'], ['Callum']], [['Priya'], []], [[], []]][seed % 4], final: seed % 3 ? 'tiebreak' : 'set', edge: (seed % 7) * 0.012, body: seed % 2 ? BODY : null, faults: seed % 5 > 0 });
  if (seed % 9 === 0) m = stop(m, 20 + (seed % 60), seed % 18 === 0 ? seed % 4 >> 1 : null);
  // a game or two put in with nobody seeing them, in the set it ended in
  if (seed % 11 === 0) m = editMatch(m, { sets: resultOf(m).sets.map((g, i, all) => (i || all.length === 1 ? g : g[0] > g[1] ? [6, Math.min(4, g[1] + 1)] : [Math.min(4, g[0] + 1), 6])) }) || m;
  const plot = plotOf(m, { heard: (words) => seed % 5 > 0 && words.length % 3 > 0, scene: seed % 4 ? SCENE : null });
  kinds.push({ seed, m, plot, slots: plot && slotsFor(m, plot) });
}
const own = (m, p, chosen = ALL, options) => ownTelling(m, p, chosen, options).lines;

// {A} won in three from a match point down (support/story.mjs).
const without = (change) => { const lines = good(); change(lines); return checked({ lines }, plot, SLOTS, TELL.known); };
// {A} won it 6–1, with five of the seven games on one point at deuce: the shape of the reel that had no story in it.
const easy = [...['0001110', '1011000', '0000', '0100111', '1010100', '01000', '0101100'].join('')]
  .reduce((m, p) => give(m, Number(p), {}, m.at + 28000).match, startMatch(setupOf({ kind: 'singles', players: [['Priya'], ['Callum']], server: 0, format: { sets: 1, deciding: true } }), Date.parse(at(20))));

test('every match has a story of its own, told over whichever pages are ticked, and nothing in it is untrue', () => {
  const told = new Set();
  const heard = new Map();
  for (const { seed, m, plot: p, slots } of kinds) {
    assert.ok(p, `no story for ${seed}`);
    told.add(p.arc);
    assert.ok(slots.includes('after') && slots.includes('meet'), String(m.id));
    for (const chosen of [ALL, USUAL, ['turn'], [], ALL.filter((_, i) => (seed >> (i % 8)) & 1)]) {
      const { slots: pages, known } = tellable(m, p, chosen);
      const seen = new Set();
      for (let turn = 0; turn < 2; turn++) {
        const lines = own(m, p, chosen, { turn });
        const all = lines.map((l) => l.line).join(' / ');
        assert.deepEqual(lines.map((l) => l.slot), pages);
        assert.deepEqual(checked({ lines }, p, pages, known).problems, [], `${seed} ${p.arc}: ${all}`);
        assert.ok(!/undefined|NaN|null/.test(all), all);
        seen.add(all);
        // the first page to say how it stood has nothing to turn away from
        const [first] = lines.filter((l) => l.slot !== 'meet');
        assert.doesNotMatch(first.line, /^(But|And|Still,) (?!then)/, `${seed}: ${all}`);
        if (chosen === ALL && !turn) for (const l of lines) heard.set(l.line.replace(/\{\w+\}/g, '…'), (heard.get(l.line.replace(/\{\w+\}/g, '…')) || 0) + 1);
      }
      if (chosen === ALL) assert.equal(seen.size, 2, `Write Another says the same for ${seed}`);
    }
  }
  for (const arc of Object.keys(ARCS)) if (!['rematch', 'deceptive'].includes(arc)) assert.ok(told.has(arc), `never ${arc}`);
  assert.ok(heard.size > 400, `${heard.size} different lines in ${kinds.length} matches`);
});

test('a one-sided score that was close game by game is told as that, each page following the last', () => {
  const p = plotFor(easy);
  assert.equal(p.arc, 'deceptive');
  const lines = own(easy, p, ALL).map((l) => named(l.line, p));
  const say = Object.fromEntries(own(easy, p, ALL).map((l, i) => [l.slot, lines[i]]));
  assert.equal(say.sets, 'Priya took the set, six–one. It sounds easy.');
  assert.equal(say.numbers, 'Priya broke serve twice. Callum never did.');
  assert.equal(say.pressure, 'But Callum had five chances to break, and took none.');
  assert.equal(say.last, 'Even the last game went to deuce.');
  assert.match(say.after, /^Six–one\. It was never that simple\./);
  // with other pages it is still one story: nothing turns away from a page that isn’t there
  assert.equal(named(own(easy, p, ['pressure'])[0].line, p), 'Callum had five chances to break, and took none.');
});

test('the match is given to Claude game by game, as it was', () => {
  assert.deepEqual(gamesIn(easy, ['{A}', '{B}']).slice(0, 4), [
    '1. At 0–0, {A} served: {A} held, on the single point at deuce, having faced 1 break point',
    '2. At 1–0 to {A}, {B} served: {A} broke, from 40–15, {A} behind, on the single point at deuce',
    '3. At 2–0 to {A}, {A} served: {A} held, without losing a point',
    '4. At 3–0 to {A}, {B} served: {B} held, from 15–40, {B} behind, on the single point at deuce, having faced 3 break points',
  ]);
  assert.ok(plotFor(easy).facts.some((f) => f.text === '{A} won 8 points in a row, from game 2 into game 4'), 'and where the longest run came');
  for (const { seed, m } of kinds) {
    const games = gamesIn(m, ['{A}', '{B}']);
    assert.ok(games.length && games.every((g) => !/undefined|NaN|null|0 break/.test(g)), `${seed}: ${games.join(' / ')}`);
  }
});

test('a match decided by a tie-break turned before it, unless it was nearly lost there', () => {
  // a set down and 4–5, then 7–5, and a tie-break led 8–3 and won 10–8: it turned at 5–5, not after the tie-break's first point
  const m = shaped();
  const p = plotOf(m, { matches: [], heard: () => true });
  assert.deepEqual([p.arc, p.turn.kind, p.turn.set, p.turn.games, p.turn.next], ['comeback', 'broke', 1, [5, 5], [6, 5]]);
  const fact = (id) => p.facts.find((f) => f.id === id).text;
  // what nearly happened, and when each side was furthest ahead: a comeback can't be told without them
  assert.match(fact('near'), /^\{B\} never had a match point, and came nearest to winning at 4–5 in the second set, \{A\} serving: 3 points from the match/);
  assert.match(fact('lead'), /\{A\} was at most 1 point ahead \(last at 8–3 in the match tie-break\), \{B\} at most 14 \(last at 4–5 in the second set\)/);
  const tell = tellable(m, p, ALL);
  const shows = (id) => tell.pages.find((x) => x.id === id).shows;
  assert.match(shows('sets'), /Match tie-break, with no score shown \(To decide it\)$/);
  assert.match(shows('turn'), /at 5–5 in the second set/);
  // nobody is told what the Watch measured, and its page is still spoken of: a line there used to turn away from it ("Leave the watch.")
  assert.match(shows('body'), /you aren’t told\. Point at them, with no number and no guess/);
  const rules = requestFor('', tell.slots, 'k', 'trailer', null).body.system;
  for (const said of ['Write for the ear.', 'Say a number with what it counts', 'A line is about what its page shows', 'Keep to the order things happened in', 'The story has to be in the lines.', 'A joining word has to be true', 'A line that lists two or three figures is the table read out.']) assert.ok(rules.includes(said), said);
  // the pages that carry the story say so, and say what a listener needs of them
  assert.match(shows('flow'), /It is the page for how the match went: who led, by how much and when, and how near it came to going the other way$/);
  assert.match(shows('longest'), /^10 points, at 2–2 in the second set, \{B\} serving: \{A\} won it\./);
  // a mark nobody can hear is asked to be put right (an AI's six tellings of this match, 28 December 2026, had one in most lines)
  const marked = (line) => checked({ lines: [{ slot: 'meet', line, tone: 'plain' }] }, p, ['meet'], tell.known).problems;
  assert.deepEqual(marked('{B} took the first set; {A} took the second.'), ['meet: it has a mark nobody can hear: make it two sentences, or join them with a word.']);
  assert.deepEqual(marked('{B} took the first set. {A} took the second.'), []);
  // how near the losers came can be said before the end (an AI's line, 28 December 2026, was sent back for "three points from victory"); who won can't
  const early = (line) => checked({ lines: [{ slot: 'turn', line, tone: 'still' }] }, p, ['turn', 'after'], tell.known).wrong;
  assert.deepEqual(early('{B} stood three points from victory at five–four.'), []);
  assert.deepEqual(early('{B} came within three points of victory at four–five.'), []);
  assert.deepEqual(early('And that was victory for {A}.'), ['turn']);
  // when the lead changed hands, so that nobody puts all three before a moment two of them came after
  assert.match(p.facts.find((f) => f.id === 'lead').text, /changed hands 3 times \(once in the first set, twice in the match tie-break\)/);
  assert.match(rules, /"they" will do/);
  assert.match(requestFor('', tell.slots, 'k', 'live', null).body.system, /An exclamation mark on two or three lines at most/);
  assert.match(askFor(p, tell), /a hint says it too/);
  // twelve words a line, so that a moment has room for where it was
  assert.match(rules, /no more than 164 in all 13 of them/);
  assert.ok(!rules.includes('use its line to carry the listener on to the next'));
  for (const style of ['trailer', 'record', 'dry']) {
    const own = ownTelling(m, p, ALL, { style });
    assert.ok(checked(own, p, tell.slots, tell.known).ok, `${style}: the app’s own telling of it is true`);
    // and says where the break point was, as a writer is asked to
    assert.match(['turn', 'turned'].map((slot) => named(own.lines.find((l) => l.slot === slot).line, p)).join(' '), / At five–all in the second set, a break point\. Morag and Ewan took it\.$/);
  }
  // but one in which whoever won was 2–7 down had nowhere worse to turn from
  const q = plotOf(shaped({ tiebreak: BEHIND }), { matches: [], heard: () => true });
  assert.deepEqual([q.turn.kind, q.turn.set, q.turn.from, q.turn.to], ['tie', 'match', [2, 7], [10, 8]]);
});

test('the moments come in the order they happened', () => {
  let after = 0;
  let before = 0;
  for (const { seed, m, plot: q, slots } of kinds) {
    if (!q) continue;
    const { scenes } = reelOf(m, q, { chosen: ALL, lines: ownTelling(m, q, ALL).lines });
    const ids = scenes.map((x) => x.id);
    // the lines are asked for, and checked, in the order their pages come
    assert.deepEqual(slots, ids.flatMap((id) => ({ turn: ['turn', 'turned'], result: ['after'] }[id] || [id])), `${seed}`);
    assert.deepEqual(tellable(m, q, ALL).slots, slots);
    const [long, turn] = ['longest', 'turn'].map((id) => ids.indexOf(id));
    if (long < 0 || turn < 0 || !q.turn) continue;
    const from = scenes[long].data.from;
    assert.equal(long > turn, from > q.turn.at, `${seed}: the longest game began after ${from} points, it turned after ${q.turn.at}`);
    if (long > turn) after++; else before++;
    // and nothing else has moved
    assert.deepEqual(ids.filter((id) => id !== 'longest'), [...ALL.filter((id) => ids.includes(id) && id !== 'longest'), 'result']);
  }
  assert.ok(after && before, `${after} after, ${before} before`);
});

test('a match turns where one point moved it most, never at its start', () => {
  const p = plotFor(easy);
  assert.deepEqual([p.turn.kind, p.turn.from.join('–'), p.turn.next, p.turn.else], ['broke', '40–40', [2, 0], [1, 1]]);
  const { data } = reelOf(easy, p, { chosen: ['turn'] }).scenes[0];
  assert.deepEqual([data.label, data.line, data.to, data.then], ['Sudden-death deuce', 'On Callum’s serve, at 1–0 in the set', 'Broken.', 'Priya leads 2–0. It could have been 1–1.']);
  assert.match(reelOf(easy, p, { chosen: ['turn'] }).scenes[0].parts.find((x) => x.who === 'umpire').words, /^Deuce\./, 'and the umpire is heard calling it');
  const seen = new Set();
  for (const { seed, m, plot: q } of kinds) {
    if (!q.turn) { assert.ok(!q.over, `${seed}: a match won turned on something`); continue; }
    const { turn } = q;
    seen.add(turn.kind);
    if (q.over) assert.equal(turn.side, q.a, `${seed}: it turned towards whoever won`);
    assert.notEqual(`${turn.kind} ${turn.from.join('–')}`, 'games 0–0');
    if (['held', 'broke'].includes(turn.kind)) {
      assert.equal(turn.next[0], turn.else[0] + 1);
      // one point from the game, for the side whose moment it was or against it
      const s = [...m.won.slice(0, turn.at)].reduce((x, c) => point(x, Number(c)).state, newScore({ server: m.setup.server, format: m.setup.format }));
      assert.ok(point(s, turn.kind === 'held' ? 1 - turn.side : turn.side).events.some((e) => e.type === 'game'), `${seed}: ${JSON.stringify(turn)}`);
      assert.equal(s.server === turn.side, turn.kind === 'held');
    }
  }
  for (const kind of ['saved', 'back', 'games', 'held', 'broke', 'tie']) assert.ok(seen.has(kind), `never ${kind}`);
});

test('how likely a side is to win follows the score', () => {
  const after = (points, format = {}) => chanceOf([...points].reduce((s, c) => point(s, Number(c)).state, newScore({ server: 0, format })));
  assert.ok(Math.abs(after('') - 0.5) < 0.02);
  for (let i = 0; i < 80; i++) assert.ok(after('0'.repeat(i + 1), { sets: 1 }) >= after('0'.repeat(i), { sets: 1 }));
  assert.equal(after('0'.repeat(24), { sets: 1 }), 1);
  assert.equal(after('1'.repeat(48)), 0);
  const flip = (p) => [...p].map((c) => 1 - c).join('');
  for (const p of ['0011', '01010101', '0000111100001111']) assert.ok(after(p) + after(flip(p)) > 0.9 && after(p) + after(flip(p)) < 1.1, p);
  for (const { m } of kinds) { const c = after(m.won, m.setup.format); assert.ok(c >= 0 && c <= 1); }
});

test('whatever is ticked, a reel is as long as its music and nothing in it runs into the next', () => {
  const lengths = new Set();
  for (const { seed, m, plot: p } of kinds) {
    // as it comes, everything, nothing, and a choice of its own
    for (const chosen of [USUAL, ALL, [], ALL.filter((_, i) => (seed >> (i % 8)) & 1)]) {
      const lines = own(m, p, chosen);
      for (const slow of [1, 1.35]) {
        const seconds = (part) => (part.who === 'narrator' ? (saidIn(part.words) * slow) / 1000 : null);
        const r = reelOf(m, p, { chosen, lines, seconds });
        const what = `${seed}, ${chosen.join(' ')}, ${slow}`;
        assert.ok(MUSIC.includes(r.ms / 1000) || (r.ms > 60000 && r.ms <= (chosen === ALL ? 120000 : 90000) && r.ms % 1000 === 0), `${what}: ${r.ms}`);
        if (chosen === USUAL && slow === 1) assert.ok(r.ms <= 65000, `${what}: ${r.ms}`);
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
  const r = reelOf(escape, plot, { chosen: ALL, lines: own(escape, plot) });
  const page = (id) => r.scenes.find((s) => s.id === id).data;
  // the last set stays as it stood until the end
  // a match tie-break whose ending is kept has no score there: one point from its end is the ending all but told
  assert.deepEqual(page('sets').rows.map((x) => [x.score && x.score.join('–'), x.open, x.line.replace(/^\d.*/, '')]), [['4–6', false, ''], ['6–4', false, ''], [null, true, 'To decide it']]);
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
  assert.deepEqual(bodyRows(null), []);
  // at match point, once one was won, in place of the distance
  const rows = (over) => bodyRows(BODY, { end: 164 }, over).map((x) => x.value);
  assert.deepEqual([rows(true), rows(false)], [['486', '139', '164'], ['486', '139', '3.4']]);
  // what was held for: aces with the serves, and all that was won outright among the numbers; four rows at most
  const hit = play(702, { edge: 0.01, shots: true });
  const [numbers, serve] = ['numbers', 'serve'].map((id) => reelOf(hit, plotFor(hit), { chosen: ALL }).scenes.find((s) => s.id === id).data.rows);
  const { aces, winners } = statsOf(hit).shots;
  assert.deepEqual(numbers.find((x) => x.title === 'Aces and Winners').values, aces.map((n, i) => String(n + winners[i])));
  assert.deepEqual(serve.map((x) => x.title), ['Aces', 'First Serves In', 'Faults', 'Double Faults']);
  assert.deepEqual(page('serve').rows.map((x) => x.title), ['First Serves In', 'Won on First Serve', 'Faults', 'Double Faults']);
});

test('On Serve is ticked by itself where faults were tapped, until it is unticked there', () => {
  const [yes, no] = [play(702), play(702, { faults: false })].map(statsOf);
  assert.deepEqual(ticked({}, yes), [...USUAL, 'serve']);
  assert.deepEqual(ticked({}, no), USUAL);
  assert.deepEqual(ticked({ chosen: ['meet'] }, yes), ['meet', 'serve']);
  assert.deepEqual(ticked({ chosen: ['meet'], serve: false }, yes), ['meet']);
  assert.deepEqual(ticked({ chosen: ['serve', 'meet'] }, yes), ['serve', 'meet']);
});

test('what gives the ending away is kept until it', () => {
  for (const { m, plot: p } of kinds.filter((k) => k.plot.secret)) {
    const r = reelOf(m, p, { chosen: ALL, lines: own(m, p) });
    const before = JSON.stringify(r.scenes.slice(0, -1).map((s) => [s.data.rows, s.data.steps, s.parts.map((x) => x.words)]));
    assert.ok(!/Game, set/.test(before), String(m.id));
    assert.ok(!/won it|won the match/.test(before), before);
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
  refused('a number that is not in the match', (l) => { l[0] = n('meet', 'Ninety-seven minutes of tennis.'); });
  refused('the ending given away', (l) => { l[0] = n('meet', 'This is how {A} won it.'); });
  refused('something a score cannot know', (l) => { l[2] = n('flow', 'Then a forehand down the line.'); });
  refused('he or she', (l) => { l[6] = n('after', 'She won the right ones.'); });
  refused('a time of day', (l) => { l[3] = n('numbers', 'One night to remember.'); });
  refused('a page with no line', (l) => { l.pop(); });
  refused('a page with two', (l) => { l.push(n('after', 'Over to you.')); });
  refused('the same twice', (l) => { l[5] = n('turned', 'And it only got closer.'); });
  refused('a line too long to land', (l) => { l[4] = n('turn', 'So it all comes down to this one point here on this court between these friends now.'); });
  refused('a name written out', (l) => { l[6] = n('after', '{C} won the right ones.'); });
  for (const stock of ['What a match! What a match!', 'Now those are numbers!', 'This is it! This is why we play!', 'There it is!'].filter((x) => !x.startsWith('Now'))) refused(stock, (l) => { l[3] = n('numbers', stock); });
  // what is only not good enough can still be used where there is nothing better; what isn’t true never can
  assert.deepEqual(without((l) => { l[3] = n('numbers', 'What a match!'); }).wrong, []);
  assert.deepEqual(without((l) => { l[3] = n('numbers', 'Ninety-seven minutes.'); }).wrong, ['numbers']);
  assert.equal(titleOf('One Point From Home', plot), 'One Point From Home');
  for (const no of ['', null, 'A title that goes on for much too long', 'What a Match', '{A} the Brave']) assert.equal(titleOf(no, plot), 'The Escape');
  for (const odd of [null, {}, { lines: 'x' }, { lines: [null] }, { lines: [{}] }]) assert.equal(checked(odd, plot, SLOTS, TELL.known).ok, false);
});

test('Claude is given the whole match and the pages ticked, with no name in it and nothing the Watch measured', () => {
  const chosen = [...USUAL, 'pressure', 'body'];
  const tell = tellable(escape, plot, chosen);
  const asked = askFor(plot, tell);
  const { url, headers, body } = requestFor(asked, tell.slots, 'a-key');
  const sent = JSON.stringify(body);
  for (const name of ['Priya', 'Lewis', 'Callum', 'Rhona', '486', '139', '172', '3420', '3.4 km', 'a-key']) assert.ok(!sent.includes(name), name);
  assert.equal(url, 'https://api.anthropic.com/v1/messages');
  // a heart rate kept point by point changes nothing of what is asked
  const beating = { ...escape, pulse: [...escape.won].map((_, i) => 111 + (i % 60)) };
  assert.ok(statsOf(beating).pulse);
  assert.equal(askFor(plotOf(beating), tellable(beating, plotOf(beating), chosen)), askFor(plotOf(escape), tellable(escape, plotOf(escape), chosen)));
  assert.equal(headers['x-api-key'], 'a-key');
  assert.equal(body.model, MODEL);
  assert.equal(body.fallbacks, 'default');
  // it works out the story and what each page adds before it writes a line
  const { schema } = body.output_config.format;
  assert.deepEqual(schema.required, ['story', 'title', 'plan', 'lines']);
  assert.deepEqual(schema.properties.lines.items.properties.slot.enum, tell.slots);
  // every game, and every page as it will be seen and heard: those ticked and no other
  const games = gamesIn(escape, ['{A}', '{B}']);
  assert.equal(games.length, 20 + 1);
  for (const g of games) assert.ok(asked.includes(g), g);
  assert.deepEqual(tell.pages.map((p) => p.id), ['meet', 'sets', 'flow', 'numbers', 'pressure', 'body', 'turn', 'result']);
  for (const p of tell.pages) assert.ok(asked.includes(p.shows), p.id);
  assert.ok(!asked.includes('The Longest Game'));
  const shown = reelOf(escape, plot, { chosen, lines: own(escape, plot, chosen) });
  for (const s of shown.scenes) for (const r of s.id === 'body' ? [] : s.data.rows || []) for (const v of r.values || []) assert.ok(tell.pages.find((p) => p.id === s.id).shows.includes(v), `${s.id}: ${v}`);
  for (const x of shown.scenes.flatMap((s) => s.parts).filter((x) => x.who === 'umpire')) assert.ok(tell.pages.some((p) => p.calls.some((c) => named(c, plot) === x.words)), x.words);
  assert.ok(tellable(escape, plot, chosen, { umpire: false }).pages.every((p) => !p.calls.length), 'nor what won’t be heard');
  assert.ok(askedPlainly(asked, tell.slots).includes('{A}') && askedPlainly(asked, tell.slots).includes('"plan"'));
  // each telling starts from somewhere else, and is told what was said before
  assert.notEqual(asked, askFor(plot, tell, { turn: 1 }));
  assert.ok(askFor(plot, tell, { before: [['Over.', 'Fifth time lucky.']] }).includes('Over. / Fifth time lucky.'));
  assert.equal(named('{A} hold.', plot), 'Priya and Lewis hold.');
  // no page of any match gives a player’s name away
  for (const { m, plot: p } of kinds) assert.doesNotMatch(JSON.stringify([inPages(m, p, ALL), tellable(m, p, ALL).games]), /Priya|Lewis|Callum|Rhona/);
});

// An answer as the Messages API streams it: thinking, with a sign of life or two, and then what it says, a few letters at a time.
const streamed = (said, stop_reason = 'end_turn') => [
  { type: 'message_start', message: { id: 'm' } }, { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: '' } }, { type: 'ping' }, { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 's' } }, { type: 'content_block_stop', index: 0 },
  { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } }, ...said.match(/[\s\S]{1,7}/g).map((text) => ({ type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text } })),
  { type: 'content_block_stop', index: 1 }, { type: 'message_delta', delta: { stop_reason }, usage: {} }, { type: 'message_stop' },
].map(written).join('');

test('whoever waits is told what has happened, as it happens, and nothing else', async () => {
  const story = (lines) => streamed(JSON.stringify({ story: 'It says "lines": and "plan": in here, and it’s neither.', title: 'One Point Left', plan: SLOTS.map((slot) => ({ slot, adds: 'More.' })), lines }));
  const bad = good(); bad[3] = n('numbers', 'Ninety-seven minutes of tennis.');
  const answers = [story(bad), story(good())];
  let steps = [];
  const seen = [];
  const said = () => steps.map((s, i) => saidOf(s, i < steps.length - 1));
  const got = await writeStory(plot, TELL, {
    key: 'k',
    onStep: (s) => { steps = stepped(steps, s); if (seen.at(-1) !== said().at(-1)) seen.push(said().at(-1)); },
    // a piece at a time, cut wherever it falls
    post: async (url, headers, body, { onOpen, onText }) => { assert.equal(JSON.parse(body).stream, true); const text = answers.shift(); onOpen(200); for (let i = 0; i < text.length; i += 301) onText(text.slice(0, i)); return { status: 200, text }; },
  });
  assert.equal(got.state, 'ready');
  const writing = SLOTS.map((_, i) => `Writing line ${i + 1} of ${SLOTS.length}`);
  assert.deepEqual(seen.slice(0, 4), ['Connecting to Claude', 'Reading the match', 'Finding its story', 'Planning the pages']);
  assert.deepEqual(seen.slice(4, 4 + SLOTS.length), writing, 'each line as it is begun');
  assert.deepEqual(seen.slice(4 + SLOTS.length), ['Putting 1 line right', ...writing], 'connected and read already, it says neither again');
  assert.deepEqual(said().slice(0, -1), ['Connected to Claude', 'Read the match', 'Found its story', 'Planned the pages', `Wrote ${SLOTS.length} lines`, 'Asked for 1 line to be put right']);
  // nothing is claimed that hasn't happened
  const tellOf = async (post) => { let all = []; const { state } = await writeStory(plot, TELL, { key: 'k', post, onStep: (s) => { all = stepped(all, s); } }); return [state, ...all.map((s) => s.at)]; };
  assert.deepEqual(await tellOf(async () => { throw new Error('no network'); }), ['offline', 'connecting']);
  assert.deepEqual(await tellOf(async (u, h, b, { onOpen }) => { onOpen(401); return { status: 401, text: '{}' }; }), ['refused', 'connecting']);
  assert.deepEqual(await tellOf(async (u, h, b, { onOpen, onText }) => { onOpen(200); onText(story(good()).slice(0, 900)); throw new Error('gone'); }), ['lost', 'connecting', 'reading', 'story']);
  const broke = (type) => `${written({ type: 'message_start', message: {} })}${written({ type: 'error', error: { type, message: 'no' } })}`;
  for (const [type, state] of [['overloaded_error', 'busy'], ['billing_error', 'spent'], ['api_error', 'failed']]) assert.equal((await tellOf(async () => ({ status: 200, text: broke(type) })))[0], state);
});

test('any AI can be given the prompt, and its answer pasted back and checked as Claude’s is', () => {
  const asked = askedPlainly(askFor(plot, TELL), TELL.slots);
  for (const name of ['Priya', 'Lewis', 'Callum', 'Rhona']) assert.ok(!asked.includes(name), name);
  assert.ok(asked.includes('with nothing before or after it') && asked.includes(`one line for each of these: ${SLOTS.join(', ')}.`));
  assert.equal(scriptFrom(asked), null, 'the prompt itself, pasted back, is no answer');
  const said = (lines) => JSON.stringify({ story: 'A story.', title: 'One Point Left', plan: [], lines }, null, 2);
  const read = (text) => readPasted(text, plot, TELL);
  // as a chat hands it over: talked around, in a code block, typeset
  const curled = said(good()).replace(/"([^"\n]*)"/g, '“$1”').replace(/ /g, '\u00a0');
  for (const text of [said(good()), `Here’s your story about {A}!\n\n\`\`\`json\n${said(good())}\n\`\`\`\n\nWant another?`, said(good()).replace(/\}\n( *)\]/, '},\n$1]'), curled]) {
    const got = read(text);
    assert.deepEqual([got.state, got.left, got.fix, got.title], ['ready', 0, null, 'One Point Left'], text.slice(0, 40));
    assert.deepEqual(got.lines.map((l) => l.line), good().map((l) => l.line));
  }
  for (const none of ['', null, 'Sure! What was the score?', said(good()).slice(0, 300), '{"story": "x"}']) assert.deepEqual(read(none), { state: 'unread', fix: null });
  // one line that isn't true is left out, and can be asked for again; a story that can't do without what is wrong isn't used
  const bad = good(); bad[3] = n('numbers', 'Ninety-seven minutes of tennis.');
  const some = read(said(bad));
  assert.deepEqual([some.state, some.left, some.lines.some((l) => l.slot === 'numbers')], ['ready', 1, false]);
  assert.ok(some.fix.includes('It can’t be used yet') && some.fix.includes('Ninety-seven minutes') && some.fix.includes('game by game'), 'whole, for a new chat');
  const none = read(said(good().slice(1)));
  assert.equal(none.state, 'unusable');
  assert.ok(none.fix.includes('It can’t be used yet'));
});

test('Claude is asked, checked, asked again with what was wrong, and otherwise left out', async () => {
  const answer = (lines, stop_reason = 'end_turn', title = 'One Point Left') => ({ status: 200, text: streamed(JSON.stringify({ story: 'A story.', title, plan: [], lines }), stop_reason) });
  const with_ = (at_, line) => { const l = good(); l[at_] = n(l[at_].slot, line); return l; };
  const bad = with_(3, 'Ninety-seven minutes of tennis.');
  const run = async (...answers) => {
    const asked = [];
    const got = await writeStory(plot, TELL, { key: 'k', post: async (_, headers, sent) => { asked.push(JSON.parse(sent)); const a = answers[asked.length - 1]; if (a instanceof Error) throw a; return a; } });
    return { ...got, asked };
  };
  const once = await run(answer(good()));
  assert.deepEqual([once.state, once.title, once.lines.map((l) => l.slot)], ['ready', 'One Point Left', SLOTS]);
  const twice = await run(answer(bad), answer(good()));
  assert.equal(twice.state, 'ready');
  const [second] = twice.asked[1].messages;
  assert.equal(twice.asked[1].messages.length, 1);
  for (const part of ['97 isn’t a number from this match', 'numbers: Ninety-seven minutes', 'still one story', 'The match, game by game']) assert.ok(second.content.includes(part), part);
  // three tries: the one untrue line is left out, and its page shows its figures alone
  const most = await run(answer(bad), answer(bad), answer(bad));
  assert.deepEqual([most.state, most.asked.length, most.lines.map((l) => l.slot)], ['ready', 3, SLOTS.filter((x) => x !== 'numbers')]);
  assert.ok(reelOf(escape, plot, { chosen: USUAL, lines: most.lines }).scenes.some((s) => s.id === 'numbers' && !s.parts.some((x) => x.who === 'narrator')));
  // but a story without its end, or half its turning point, isn’t one
  assert.equal((await run(...Array(3).fill(answer(with_(6, 'Ninety-seven.'))))).state, 'unusable');
  const half = await run(...Array(3).fill(answer(with_(5, 'Ninety-seven.'))));
  assert.equal(half.state, 'unusable', 'two of seven gone');
  // one that is only a little long is used all the same
  const long = with_(3, 'And point by point, game by game, set by set, it only ever got closer than that again.');
  assert.deepEqual((await run(...Array(3).fill(answer(long)))).lines.length, SLOTS.length);
  assert.equal((await run(...Array(3).fill(answer(good(), 'refusal')))).state, 'unusable');
  assert.equal((await run(answer(good(), 'schema_enforcement_failed'), answer(good()))).state, 'ready');
  assert.equal((await run({ status: 401, text: '' })).state, 'refused');
  assert.equal((await run({ status: 429, text: '' })).state, 'busy');
  assert.equal((await run({ status: 529, text: '' })).state, 'busy');
  // an account with no credit is told so, whichever way Claude says it
  assert.equal((await run({ status: 402, text: '' })).state, 'spent');
  assert.equal((await run({ status: 400, text: '{"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}' })).state, 'spent');
  assert.equal((await run({ status: 400, text: '{}' })).state, 'failed');
  assert.equal((await run({ status: 500, text: '' })).state, 'failed');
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
  // one story, whichever of its pages are asked for here: a story is written for the pages ticked
  const lines = own(escape, plot);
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
  assert.deepEqual(spokenIn(all.reel).map((p) => p.slot), slotsFor(escape, plot));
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
  const lines = own(escape, plot);
  const cues = (options) => cuesOf(reelOf(escape, plot, { lines, ...options }), (p) => [p.who]);
  const who = (all) => all.reduce((x, c) => ({ ...x, [c.data[0]]: (x[c.data[0]] || 0) + 1 }), {});
  assert.deepEqual(who(cues({})), { narrator: SLOTS.length, umpire: 4 });
  assert.deepEqual(who(cues({ narrator: false })), { umpire: 4 });
  assert.deepEqual(who(cues({ umpire: false })), { narrator: SLOTS.length });
  // the narrator's words are on the screen either way
  const shown = reelOf(escape, plot, { lines, narrator: false });
  assert.equal(shown.scenes.flatMap((s) => s.parts).filter((p) => p.who === 'narrator' && p.words).length, SLOTS.length);
  const long = (narrator) => sectionsOf(escape, plot, { lines, narrator }).reduce((x, y) => x + y.ms, 0);
  assert.ok(long(false) < long(true), 'and it is quicker with nobody saying them');
  // built into 1.0.0 (5) are three tracks: a longer reel still ends on one's last chord
  const old = reelOf(escape, plot, { chosen: ALL, lines, tracks: [25, 30, 40] });
  assert.equal(old.music, 40);
  assert.ok(old.ms > 60000 && old.ms < 95000, String(old.ms));
});

test('the music gives way to a voice, and a short track is joined to itself under one', () => {
  const level = (points, t) => { const i = points.findIndex(([x]) => x > t); if (i < 0) return points.at(-1)[1]; const [a, b] = [points[i - 1], points[i]]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); };
  const p = levels([[1, 3, 0.22], [3.4, 5, 0.22], [6.5, 7, 0.22]]);
  p.reduce((x, y) => { assert.ok(y[0] >= x[0]); return y; });
  assert.equal(level(p, 0), 0.63);
  for (const t of [1, 2.9, 3.2, 4.9]) assert.ok(Math.abs(level(p, t) - 0.22) < 1e-9, `${t}: ${level(p, t)}`);
  assert.ok(level(p, 5.8) > 0.6, 'and comes up again where there is long enough to hear it');
  assert.equal(level(p, 12), 0.63);
  assert.equal(playings(40, 40.1).length, 1);
  for (const [spans, where] of [[[], null], [[[3, 9, 0.22], [20, 24, 0.22], [30, 33, 0.22]], [20, 24]], [[[41, 44, 0.22]], null]]) {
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
});

test('a recording’s length is read from the recording', () => {
  const file = readFileSync(new URL('../assets/voice/match.wav', import.meta.url));
  const rate = file.readUInt32LE(28);
  const size = file.readUInt32LE(file.indexOf('data') + 4);
  assert.ok(Math.abs(wavSeconds(file.toString('base64')) - size / rate) < 1e-6);
  assert.equal(wavSeconds(''), 0);
  assert.equal(wavSeconds('SUQzBAAAAAAA'), 0, 'an MP3 isn’t one');
  // iPhone's copies are M4A: as long as what they were made from, or a reel's calls would be timed by guesswork
  for (const id of ['match', 'game', 'score_fifteen_love', 'fault', 'time']) {
    const [master, copy] = [`../assets/voice/${id}.wav`, `../modules/umpire/ios/voice/${id}.m4a`].map((at) => soundSeconds(readFileSync(new URL(at, import.meta.url)).toString('base64')));
    assert.ok(master > 0.2 && Math.abs(master - copy) < 0.06, `${id}: ${master} and ${copy}`);
  }
  for (const none of ['', null, 'SUQzBAAAAAAA']) assert.equal(soundSeconds(none), 0);
});

test('the turning point is called at the score it shows', () => {
  const WORD = { 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 15: 'fifteen', 30: 'thirty', 40: 'forty', 0: 'love' };
  let many = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const match = playedOut({ at: '2026-12-20T10:00:00.000Z', players: [['Priya'], ['Callum']], seed, edge: 0, final: seed % 2 ? 'tiebreak' : 'set', order: '0' });
    const plot = plotOf(match);
    if (!plot.turn || !['saved', 'held', 'broke', 'tie'].includes(plot.turn.kind)) continue;
    const turn = reelOf(match, plot, { chosen: ['turn'] }).scenes.find((x) => x.id === 'turn');
    const call = turn.parts.find((x) => x.who === 'umpire');
    const score = turn.data.from.split('–');
    if (!call || !score.every((x) => WORD[x])) continue;
    if (plot.turn.count > 1) many++;
    for (const x of score) assert.ok(call.words.toLowerCase().includes(WORD[x]), `${seed}: ${turn.data.from} called ${call.words}`);
  }
  assert.ok(many > 5);
});

test('the turning point waits for nothing: its score is there from the start, is called, and becomes what it made of it', () => {
  let seen = 0;
  for (const { seed, m } of [...kinds, { seed: 'easy', m: easy }]) {
    const p = plotFor(m);
    if (!p.turn) continue;
    seen++;
    const lines = own(m, p);
    for (const umpire of [true, false]) {
      const s = reelOf(m, p, { chosen: ALL, lines, umpire }).scenes.find((x) => x.id === 'turn');
      const parts = s.parts.map((x) => ({ ...x, at: x.at - s.at }));
      const [come, won] = s.lands;
      assert.ok(come < 800, `${seed}: the score comes ${come} ms in`);
      const ends = parts.map((x) => x.at + x.ms);
      parts.slice(1).forEach((x, i) => assert.ok(x.at - ends[i] <= 560, `${seed}: ${x.at - ends[i]} ms with nobody speaking`));
      const after = parts.find((x) => x.slot === 'turned');
      if (after) assert.ok(after.at - won >= 300 && after.at - won <= 500, `${seed}: what it became comes with the line that says so`);
      // whoever won the point is the one whose figure stays
      const { pair, mine, from, side } = s.data;
      assert.equal(pair.join('–'), from);
      assert.equal(side, p.turn.side);
      if (p.turn.kind === 'broke') assert.equal(mine, 1, 'the server’s figure is first');
      if (p.turn.kind === 'held') assert.equal(mine, 0);
    }
  }
  assert.ok(seen > 5, String(seen));
});

// Francisco's own reel, 26 December 2026: a name went up through "Set by Set", and "Broken." came over the 40–40 it took the place of
test('no words ever cross others, on any page or between two', () => {
  const before = [globalThis.document, globalThis.Path2D];
  globalThis.document = { createElement: () => wordsOn().canvas };
  globalThis.Path2D = class {};
  const long = 'Six games won. Easily? In four of them the other side was a point away! Done.';
  const page = wordsOn();
  const crossed = new Set();
  for (const match of [...pastMatches(), easy]) {
    const p = plotFor(match);
    for (const chosen of [ALL, USUAL, ...['sets', 'flow', 'turn', 'last', 'players'].map((x) => ['meet', x]), ['turn'], []]) {
      const lines = own(match, p, chosen).map((l) => (chosen === ALL ? { ...l, line: long } : l));
      const reel = reelOf(match, p, { chosen, day: 'Sun 20 Dec', lines });
      const look = (ms) => { drawFrame(page.canvas, reel, ms); for (const [a, b] of crossing(page.take())) crossed.add(`${reel.scenes.filter((x) => x.at <= ms).pop()?.id}: ${a.text} × ${b.text}`); };
      // every moment as pages change and at what lands on them, and a look in between
      const busy = reel.scenes.flatMap((x) => [x.at, ...(x.id === 'turn' ? x.lands.map((l) => x.at + l) : [])]);
      for (let ms = 0; ms < reel.ms; ms += busy.some((t) => ms > t - 500 && ms < t + 1000) ? 60 : 500) look(ms);
    }
  }
  [globalThis.document, globalThis.Path2D] = before;
  assert.deepEqual([...crossed], []);
});

// Francisco, 26 December 2026: "Do 1 to 6": the result as a picture
test('a result as a picture says what happened, and none of its words cross', () => {
  const before = [globalThis.document, globalThis.Path2D];
  globalThis.document = { createElement: () => wordsOn().canvas };
  globalThis.Path2D = class {};
  const page = wordsOn();
  try {
    for (const match of [...pastMatches(), easy, stop(easy, 30), ...[{ sets: 1, games: 0 }, { sets: 1, games: 8 }, { sets: 3, games: 4 }].map((format, i) => playedOut({ at: at(20), players: [['Alexandrina', 'Bartholomew'], ['Priya', 'Callum']], seed: 40 + i, format, final: 'tiebreak', order: '00' }))]) {
      const stats = statsOf(match);
      const picture = pictureOf(match, stats, { day: 'Sun, Dec 20' });
      assert.ok(picture.figures.length >= 2 && picture.figures.length <= 3);
      assert.deepEqual(picture.figures[1], { value: stats.points.join('–'), line: 'Points won' });
      assert.ok(!/undefined|null|NaN/.test(JSON.stringify(picture.figures) + pictureSaid(picture)), pictureSaid(picture));
      assert.ok(!/heart|calorie|kcal|km/i.test(JSON.stringify(picture)), 'nothing the Watch measured');
      page.take();
      drawPicture(page.canvas, picture);
      const words = page.take();
      assert.ok(words.some((w) => w.text === picture.names[0] || w.text.endsWith('…')));
      assert.deepEqual(crossing(words).map(([a, b]) => `${a.text} × ${b.text}`), []);
    }
  } finally { [globalThis.document, globalThis.Path2D] = before; }
});
