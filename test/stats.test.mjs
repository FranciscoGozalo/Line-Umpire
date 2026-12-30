/* What a match was made of. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { boardOf, editMatch, endMatch, fault, give, readMatch, resultOf, setScore, startMatch, stateOf, takeBack } from '../src/core/match.js';
import { playedOut, sampleFor } from '../src/core/sample.js';
import { playerOf, playersOf } from '../src/core/players.js';
import { heartIn, lengthOf } from '../src/core/chart.js';
import { bySetRows, decidersRow, heartWords, momentsOf, playersTable, pressureRows, rowsOf, serveRows, statsOf, storyOf, taleOf } from '../src/core/stats.js';
import { partsOf } from '../src/core/figures.js';
import { plotOf } from '../src/core/story.js';
import { inParagraphs, summaryOf } from '../src/core/summary.js';
import { ownTelling } from '../src/core/telling.js';
import { words } from '../src/core/calls.js';
import { page, written } from '../studio/build.mjs';
import { secondsIn } from '../studio/length.js';

const root = new URL('..', import.meta.url).pathname;
const setup = { kind: 'singles', players: [['Ana', ''], ['Ben', '']], server: 0, format: { sets: 3, final: 'set', deciding: false } };
const play = (won, s = setup) => { let m = startMatch(s, 0); for (const w of won) m = give(m, Number(w), {}, m.at + 30000).match; return m; };
const games = (who) => [...who].map((g) => g.repeat(4)).join('');
const two = { players: [['Ana', ''], ['Ben', '']], at: '2026-12-20T10:32:00.000Z' };

test('points, points on serve, break points and the time it took', () => {
  // Ana holds to love, breaks Ben to 30, then loses her serve to 15
  const s = statsOf(play(`${games('0')}110000${'1'}0111`));
  assert.deepEqual(s.points, [9, 6]);
  assert.deepEqual(s.serve, { won: [5, 2], of: [9, 6] });
  assert.deepEqual(s.breaks, { won: [1, 1], of: [1, 1] });
  assert.deepEqual(s.games, [2, 1]);
  assert.equal(s.played, 15);
  assert.equal(s.minutes, 8);
  assert.deepEqual(s.run, { side: 0, points: 4, from: 0 });
  assert.equal(statsOf(startMatch(setup, 0)), null);
});

test('a comeback, the longest game and match points saved', () => {
  const back = statsOf(play(games(`1111${'000000'}`)));
  assert.deepEqual(back.back, { side: 0, set: 0, from: [0, 4], to: [6, 4] });
  const long = statsOf(play(`${games('01')}000111${'01'.repeat(4)}00`));
  assert.equal(long.game.points, 16);
  assert.deepEqual(long.game.score, [1, 1]);
  // Ben holds two match points at 40–15, and Ana wins
  const saved = play(`${games('111111')}${games('11111')}${'111'}0${'00'}00${games('000000')}0000${games('000000')}`);
  assert.equal(stateOf(saved).winner, 0);
  assert.equal(statsOf(saved).saved, 3);
  assert.equal(momentsOf(saved, statsOf(saved))[0].label, 'Match Points Saved');
  assert.equal(storyOf(saved, statsOf(saved)), 'Ana came from a set down.');
});

test('the story is about both who played, and speaks of a side with no name as it should', () => {
  assert.equal(storyOf(play(games('000000000000')), statsOf(play(games('000000000000')))), 'Ana led from start to finish.');
  const unnamed = play(games('1000000' + '000000'), { ...setup, players: [['', ''], ['', '']] });
  assert.equal(storyOf(unnamed, statsOf(unnamed)), 'You win in straight sets.');
  const pairs = play(games('0111111' + '111111'), { ...setup, kind: 'doubles', players: [['', ''], ['', '']] });
  assert.equal(storyOf(pairs, statsOf(pairs)), 'They win in straight sets.');
  const stopped = endMatch(play(games('010'))).match;
  assert.equal(storyOf(stopped, statsOf(stopped)), 'Not finished.');
});

test('of games nobody saw, only their score is said', () => {
  const said = (m) => {
    const plot = plotOf(m);
    return [taleOf(m, statsOf(m)), ...inParagraphs(summaryOf(m)), ...plot.facts.map((f) => f.text), ...ownTelling(m, plot, ['sets', 'flow', 'numbers', 'runs']).lines.map((l) => l.line)].join(' | ');
  };
  const put = (won, sets, more) => { const m = play(games(won)); return editMatch(endMatch(m, m.at).match, { sets, ...more }); };
  const isMargins = (plot) => plot.arc === 'margins';
  // two sets that were seen, in which Ana won the fewer points, and a third put in: whose the points of that were, nobody knows
  const third = put('0101010100' + '110101011', [[6, 4], [3, 6], [6, 2]]);
  const st = statsOf(third);
  assert.deepEqual([st.unseen, st.points], [8, [36, 40]]);
  for (const m of [third, put('0101010100' + '110101011', [[6, 4], [3, 6], [10, 7]], { final: 'tiebreak' }), put('0', [[6, 3], [6, 4]]), endMatch(setScore(play(games('0101')), [5, 3], null, 500000), 500000).match]) {
    const all = said(m);
    assert.ok(statsOf(m).unseen && !isMargins(plotOf(m)));
    // no points more or fewer, nobody never behind, no order they were won in, nobody's service games
    assert.doesNotMatch(all, /fewer points|between them|never behind|points clear|changed hands|led from|games in a row|break of serve[^.]*final|held serve|every time|never lost/i, all);
    assert.match(all, /that were counted/);
  }
  // nor how many games anybody won in a row, how long they were ahead, or how a set of them went
  const page = partsOf(third, statsOf(third)).flatMap((x) => x.rows.map((r) => r.title));
  assert.ok(page.includes('Most Points') && !page.includes('Most Games') && !page.includes('Time Spent Ahead'), page.join());
  // what was seen is said as ever
  assert.match(said(third), /Ana took the first set with its only break of serve, and Ben the second with two breaks of serve to none\. Ana took the final set\./);
  assert.deepEqual([st.held.of[0] + st.held.of[1], st.runs.games], [19, [2, 2]]);
});

// taps as they are made: 0 and 1 a side, f a fault
const tapped = (taps, s = setup) => { let m = startMatch(s, 0); for (const t of taps) m = (t === 'f' ? fault(m, {}, m.at + 9000) : give(m, Number(t), {}, m.at + 9000)).match; return m; };

test('how each side served, from the faults tapped', () => {
  // Ana: 0, second serve lost, double fault, 0, second serve won, 0 (Ana's game); Ben: 1, double fault, 1, 1, 1
  const s = statsOf(tapped('0' + 'f1' + 'ff' + '0' + 'f0' + '0' + '1' + 'ff' + '1' + '1' + '1'));
  assert.deepEqual(s.games, [1, 1]);
  assert.deepEqual(s.first, { won: [3, 4], of: [3, 4] });
  assert.deepEqual(s.second, { won: [1, 0], of: [3, 1] });
  assert.deepEqual(s.doubles, [1, 1]);
  assert.deepEqual(serveRows(s).map((r) => [r.title, ...r.values]), [
    ['First Serves In', '50%', '80%'], ['Won on First Serve', '100%', '100%'], ['Won on Second Serve', '33%', '0%'], ['Faults', '4', '2'], ['Double Faults', '1', '1'],
  ]);
  // nobody tapped Fault: nothing is said, rather than every first serve in
  assert.deepEqual(serveRows(statsOf(play(games('01')))), []);
  // only Ana's were tapped, so Ben's aren't known
  const one = serveRows(statsOf(tapped('0f00' + '0' + games('1'))));
  assert.deepEqual(one.map((r) => r.values[1]), ['–', '–', '–', '–', '–']);
  assert.deepEqual(one.map((r) => r.values[0]), ['75%', '100%', '100%', '1', '0']);
  for (const r of one) assert.deepEqual(r.share, [0.5, 0.5]);
});

const pairs = { at: '2026-12-16T18:05:00.000Z', players: [['Morag', 'Ewan'], ['Priya', 'Callum']] };

test('in doubles each of the four has figures of their own, and they add up to the pair’s', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const m = playedOut({ ...pairs, seed, order: ['00', '01', '10', '11'][seed % 4], final: seed % 3 ? 'set' : 'tiebreak' });
    const s = statsOf(m);
    assert.deepEqual(s.players.map((p) => p.name), ['Morag', 'Ewan', 'Priya', 'Callum']);
    for (const side of [0, 1]) {
      const [a, b] = s.players.filter((p) => p.side === side);
      for (const k of ['serve', 'first', 'second', 'held']) for (const w of ['won', 'of']) assert.equal(a[k][w] + b[k][w], s[k][w][side], `${seed}: ${k} ${w}`);
      assert.equal(a.doubles + b.doubles, s.doubles[side]);
      assert.equal(a.missed + b.missed, s.missed[side]);
      assert.ok(Math.abs(a.held.of - b.held.of) <= s.sets.length, 'they serve in turn');
    }
    const t = playersTable(s);
    assert.deepEqual(t.rows.map((r) => r.title), ['First Serves In', 'Won on First Serve', 'Won on Second Serve', 'Faults', 'Double Faults', 'Service Games Held', 'Points Won on Serve']);
    for (const r of t.rows) { assert.equal(r.values.length, 4); assert.ok(!r.values.some((v) => /NaN|null/.test(v))); assert.ok(r.best.filter(Boolean).length < 4); }
    // the fewest double faults are the best
    const faults = t.rows[4]; const least = Math.min(...faults.values.map(Number));
    faults.best.forEach((b, i) => { if (b) assert.equal(Number(faults.values[i]), least); });
  }
  // nobody said who served: the pairs' figures, as before
  const unsaid = statsOf(playedOut({ ...pairs, seed: 6 }));
  assert.equal(playersTable(unsaid), null);
  assert.equal(serveRows(unsaid).length, 5);
  // no fault tapped: only what is known without them
  assert.deepEqual(playersTable(statsOf(playedOut({ ...pairs, seed: 6, order: '00', faults: false }))).rows.map((r) => r.title), ['Service Games Held', 'Points Won on Serve']);
});

test('how each side served when it mattered, and set by set', () => {
  // at deuce and on Ben's break points Ana misses; at every other time not once
  const s = statsOf(tapped('0' + '0' + '1' + '1' + '1' + 'f0' + 'f0' + '1' + 'f1' + 'ff' + games('0') + games('0101')));
  assert.deepEqual([s.big.first[0], s.big.second[0], s.big.doubles[0]], [0, 4, 1]);
  assert.deepEqual(pressureRows(s).map((r) => [r.title, ...r.values]), [['First Serves In', '0%', '–'], ['On Other Points', '100%', '–'], ['Double Faults', '1 of 1', '–']]);
  assert.deepEqual(pressureRows(statsOf(play('0001110' + '1' + '00'))), [], 'no fault tapped');
  assert.deepEqual(pressureRows(statsOf(tapped('f000' + '0'))), [], 'nothing mattered yet');
  for (let seed = 1; seed <= 60; seed++) {
    const m = playedOut({ ...pairs, seed, final: seed % 3 ? 'set' : 'tiebreak' });
    const x = statsOf(m);
    for (const side of [0, 1]) for (const k of ['first', 'second']) assert.equal(x.bySet.reduce((n, y) => n + y[k][side], 0), x[k].of[side], `${seed}`);
    const rows = bySetRows(x, m);
    assert.equal(rows.length, x.sets.length);
    assert.equal(rows[rows.length - 1].title, x.sets.length < 3 ? 'Second Set' : seed % 3 ? 'Final Set' : 'Match Tie-Break');
    for (const r of [...rows, ...pressureRows(x)]) assert.ok(!r.values.some((v) => /NaN|null|undefined/.test(v)));
  }
  assert.deepEqual(bySetRows(statsOf(play(games('01'))), play(games('01'))), []);
});

test('aces and winners, as they were held for', () => {
  const at = Date.UTC(2026, 11, 20);
  let m = startMatch(setup, at);
  const hit = (side, shot) => { m = give(m, side, { shot }).match; };
  // Ana serves: an ace, a winner of each, and what the server alone can hit isn't an ace of Ben's
  hit(0, 2); hit(0, 1); hit(1, 1); hit(1, 2); hit(0, 0);
  assert.equal(m.shots, '21110');
  m = fault(m).match; m = fault(m, { shot: 2 }).match;
  assert.equal(m.shots, '211100', 'a double fault is nobody’s shot');
  assert.equal(takeBack(m).match.shots, '21110');
  const s = statsOf(m);
  assert.deepEqual(s.shots, { aces: [1, 0], winners: [1, 2] });
  assert.deepEqual(rowsOf(s).slice(-2).map((r) => [r.title, ...r.values]), [['Aces', '1', '0'], ['Winners', '1', '2']]);
  assert.equal(statsOf(play(games('01'))).shots, null, 'nothing is said where nothing was');
  assert.equal(readMatch({ ...m, shots: '21' }).shots, '');
  assert.equal(readMatch(JSON.parse(JSON.stringify(m))).shots, m.shots);
  // in doubles an ace is whoever's serve it was
  const d = statsOf(playedOut({ ...pairs, seed: 6, order: '00', shots: true }));
  for (const side of [0, 1]) assert.equal(d.players.filter((p) => p.side === side).reduce((n, p) => n + p.aces, 0), d.shots.aces[side]);
  assert.ok(playersTable(d).rows.some((r) => r.title === 'Aces'));
});

test('the heart rate through a match', () => {
  const m = playedOut({ at: '2026-12-20T10:32:00.000Z', players: [['Morag', ''], ['Sam', '']], seed: 43, final: 'tiebreak', pulse: true });
  const s = statsOf(m);
  assert.equal(m.pulse.length, m.won.length);
  assert.equal(s.pulse.line.length, m.won.length);
  assert.equal(s.pulse.top.beat, Math.max(...m.pulse));
  assert.equal(s.pulse.end, m.pulse[m.pulse.length - 1]);
  assert.match(heartWords(m, s, true), /^At its highest (at \d–\d in the (first|second) set|in the .*tie-break)\. \d+ at match point\.$/);
  assert.ok(!heartWords(m, s, false).includes('match point'));
  // a point taken back takes its own with it; what can't be a heart rate isn't one; too few make no line
  assert.deepEqual(takeBack({ ...m, ended: null }).match.pulse, m.pulse.slice(0, -1));
  assert.deepEqual(readMatch({ ...m, won: '01', when: [], pulse: [999, 120] }).pulse, [0, 120]);
  assert.deepEqual(readMatch({ ...m, pulse: [120] }).pulse, []);
  assert.equal(statsOf({ ...m, pulse: m.pulse.map((b, i) => (i < 8 ? b : 0)) }).pulse, null);
  for (const w of [260, 340, 560]) {
    const h = heartIn(s.pulse, lengthOf(s), w, 116);
    assert.ok(!/NaN/.test(h.path) && h.end.x <= w && h.top.y >= 8 && h.ticks.length >= 3 && h.ticks.every((t) => t.y >= 7.9 && t.y <= 108.1));
  }
});

test('the sudden-death deuces, who won them', () => {
  const sudden = { ...setup, format: { sets: 3, final: 'set', deciding: true } };
  const s = statsOf(play('000111' + '0' + '000111' + '1' + '111000' + '0', sudden));
  assert.deepEqual(s.deciders, [2, 1]);
  assert.deepEqual(decidersRow(s).values, ['2', '1']);
  assert.equal(decidersRow(statsOf(play('0001110'))), null, 'not with advantage');
});

test('a player over their matches', () => {
  const day = (n) => `2026-12-${n}T10:00:00.000Z`;
  const single = (n, a, b, seed, faults = true) => playedOut({ at: day(n), players: [[a, ''], [b, '']], seed, faults });
  const matches = [single(20, 'Morag', 'Sam', 43), playedOut({ at: day(16), players: pairs.players, seed: 6, order: '00' }), playedOut({ at: day(14), players: [['Ewan', 'morag'], ['Tom', 'Isla']], seed: 9 }), single(12, 'Fiona', 'MORAG', 40, false)];
  const all = playersOf(matches);
  assert.deepEqual(all.map((p) => p.name).sort(), ['Callum', 'Ewan', 'Fiona', 'Isla', 'Morag', 'Priya', 'Sam', 'Tom']);
  assert.equal(all[0].name, 'Morag', 'whoever played last first');
  const morag = all.find((p) => p.name === 'Morag');
  assert.equal(morag.played, 4, 'whatever the capitals');
  const p = playerOf(matches, 'morag');
  assert.deepEqual([p.name, p.played, p.won], ['Morag', 4, morag.won]);
  assert.equal(p.matches.length, 4);
  // the third is a doubles match where nobody said who served, so it isn't on the line
  assert.deepEqual(p.line.map((x) => x.id), [day(12), day(16), day(20)]);
  const wins = matches.map((m, i) => (stateOf(m).winner === [0, 0, 0, 1][i] ? 1 : 0));
  assert.equal(p.won, wins.reduce((a, b) => a + b));
  assert.deepEqual(p.partners, [{ name: 'Ewan', played: 2, won: wins[1] + wins[2] }]);
  // against each of the other side, whoever they were beside
  assert.deepEqual(p.opponents.map((x) => x.name).sort(), ['Callum', 'Fiona', 'Isla', 'Priya', 'Sam', 'Tom']);
  const sam = p.opponents.find((x) => x.name === 'Sam');
  assert.deepEqual([sam.played, sam.won, sam.last.id], [1, wins[0], day(20)]);
  assert.equal(p.opponents.find((x) => x.name === 'Fiona').last.words, resultOf(matches[3]).sets.map((g) => `${g[1]}–${g[0]}`).join(' '), 'their own games first');
  assert.equal(playerOf([single(21, 'sam', 'Morag', 3), ...matches], 'Morag').opponents[0].played, 2, 'whoever is met most first, whatever the side and the capitals');
  // first and second serves only from the matches where faults were tapped
  const [s1, s2, s4] = [matches[0], matches[1], matches[3]].map(statsOf);
  const own = s2.players[0];
  const row = (title) => p.rows.find((r) => r.title === title).value;
  assert.equal(row('First Serves In'), `${Math.round(100 * (s1.first.of[0] + own.first.of) / (s1.serve.of[0] + own.serve.of))}%`);
  assert.equal(row('Points Won on Serve'), `${Math.round(100 * (s1.serve.won[0] + own.serve.won + s4.serve.won[1]) / (s1.serve.of[0] + own.serve.of + s4.serve.of[1]))}%`);
  assert.equal(row('Double Faults'), String(s1.doubles[0] + own.doubles));
  assert.equal(playerOf(matches, 'Nobody'), null);
  assert.equal(playerOf(matches, ''), null);
  assert.deepEqual(playersOf([playedOut({ at: day(11), players: [['', ''], ['', '']], seed: 3 })]), [], 'a side with no name is nobody’s');
});

test('the samples the app is photographed with are matches', () => {
  const { state } = sampleFor('screen=match&about=1');
  assert.equal(state.matches.length, 4);
  assert.equal(state.about, state.matches[1].id);
  for (const m of state.matches) assert.ok(resultOf(m).winner != null);
});

test('the reel’s page is the one studio/ makes (npm run studio)', async () => {
  assert.equal(readFileSync(join(root, 'src/studio/page.js'), 'utf8'), written(await page()));
});

// two films iOS's own recorder made on the simulator (24 December 2026), their pictures and sound taken out: the same
// 25-second reel, once whole and once cut off when the Mac was held up
test('a reel that lost its end is known by its length', () => {
  const file = (name) => { const b = readFileSync(join(root, 'test', name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  assert.ok(Math.abs(secondsIn(file('reel-whole.mp4')) - 24.88) < 0.1, String(secondsIn(file('reel-whole.mp4'))));
  assert.ok(Math.abs(secondsIn(file('reel-cut.mp4')) - 8.3) < 0.1, String(secondsIn(file('reel-cut.mp4'))));
  assert.equal(secondsIn(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4, 5, 6, 7, 8]).buffer), null, 'a WebM can’t be told');
  assert.equal(secondsIn(file('reel-whole.mp4').slice(0, 5000)), null, 'nor can a file broken off, and nothing is refused for it');
  assert.equal(secondsIn(new ArrayBuffer(0)), null);
});
