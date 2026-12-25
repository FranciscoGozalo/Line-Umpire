/* What a match was made of, and what its reel says. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { boardOf, endMatch, fault, give, resultOf, startMatch, stateOf } from '../src/core/match.js';
import { bodyRows, MUSIC, openingCall, reelOf } from '../src/core/reel.js';
import { playedOut, sampleFor } from '../src/core/sample.js';
import { playerOf, playersOf } from '../src/core/players.js';
import { decidersRow, momentsOf, playersTable, rowsOf, serveRows, statsOf, storyOf } from '../src/core/stats.js';
import { words } from '../src/core/calls.js';
import { page, written } from '../studio/build.mjs';
import { secondsIn } from '../studio/length.js';

const root = new URL('..', import.meta.url).pathname;
const setup = { kind: 'singles', players: [['Ana', ''], ['Ben', '']], server: 0, format: { sets: 3, final: 'set', deciding: false } };
const play = (won, s = setup) => { let m = startMatch(s, 0); for (const w of won) m = give(m, Number(w), [true, true], {}, m.at + 30000).match; return m; };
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
  assert.deepEqual(s.run, { side: 0, points: 4 });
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
  assert.equal(momentsOf(saved, statsOf(saved))[0].label, 'Match points saved');
  assert.equal(storyOf(saved, statsOf(saved)), 'Ana came from a set down.');
});

test('the story is about both who played, and speaks of a side with no name as it should', () => {
  assert.equal(storyOf(play(games('000000000000')), statsOf(play(games('000000000000')))), 'Ana led from start to finish.');
  const unnamed = play(games('1000000' + '000000'), { ...setup, players: [['', ''], ['', '']] });
  assert.equal(storyOf(unnamed, statsOf(unnamed)), 'You win in straight sets.');
  const pairs = play(games('0111111' + '111111'), { ...setup, kind: 'doubles', players: [['', ''], ['', '']] });
  assert.equal(storyOf(pairs, statsOf(pairs)), 'They win in straight sets.');
  const stopped = endMatch(play(games('010'))).match;
  assert.equal(storyOf(stopped, statsOf(stopped)), 'As it stood.');
});

// taps as they are made: 0 and 1 a side, f a fault
const tapped = (taps, s = setup) => { let m = startMatch(s, 0); for (const t of taps) m = (t === 'f' ? fault(m, [true, true], {}, m.at + 9000) : give(m, Number(t), [true, true], {}, m.at + 9000)).match; return m; };

test('how each side served, from the faults tapped', () => {
  // Ana: 0, second serve lost, double fault, 0, second serve won, 0 (Ana's game); Ben: 1, double fault, 1, 1, 1
  const s = statsOf(tapped('0' + 'f1' + 'ff' + '0' + 'f0' + '0' + '1' + 'ff' + '1' + '1' + '1'));
  assert.deepEqual(s.games, [1, 1]);
  assert.deepEqual(s.first, { won: [3, 4], of: [3, 4] });
  assert.deepEqual(s.second, { won: [1, 0], of: [3, 1] });
  assert.deepEqual(s.doubles, [1, 1]);
  assert.deepEqual(serveRows(s).map((r) => [r.title, ...r.values]), [
    ['First Serves In', '50%', '80%'], ['Won on First Serve', '100%', '100%'], ['Won on Second Serve', '33%', '0%'], ['Double Faults', '1', '1'],
  ]);
  // nobody tapped Fault: nothing is said, rather than every first serve in
  assert.deepEqual(serveRows(statsOf(play(games('01')))), []);
  // only Ana's were tapped, so Ben's aren't known
  const one = serveRows(statsOf(tapped('0f00' + '0' + games('1'))));
  assert.deepEqual(one.map((r) => r.values[1]), ['–', '–', '–', '–']);
  assert.deepEqual(one.map((r) => r.values[0]), ['75%', '100%', '100%', '0']);
  for (const r of one) assert.deepEqual(r.share, [0.5, 0.5]);
});

test('every reel: whole seconds of music, both sides, and nothing about anyone’s body unless asked', () => {
  let several = 0;
  const seen = {};
  for (let seed = 1; seed <= 300; seed++) {
    const body = seed % 2 ? { kcal: 400, heart: 130, peak: 161, metres: 2900 } : null;
    const faults = seed % 4 !== 3;
    const m = playedOut({ ...two, seed, edge: (seed % 5) / 50, final: seed % 3 ? 'set' : 'tiebreak', body, faults });
    const stats = statsOf(m);
    const won = boardOf(m).winner;
    for (const effort of [false, true]) {
      const r = reelOf(m, { day: 'Sunday', effort });
      const total = r.scenes.reduce((n, x) => n + x.ms, 0);
      assert.ok(MUSIC.includes(total / 1000), `${seed}: ${total}`);
      assert.ok(r.scenes.every((x) => x.ms >= (x.id === 'moments' ? 4000 : 3600)), `${seed}: ${JSON.stringify(r.scenes)}`);
      seen[total / 1000] = (seen[total / 1000] || 0) + 1;
      assert.equal(r.body.length > 0, effort && !!body);
      assert.equal(JSON.stringify(r).includes('kcal'), effort && !!body);
      assert.deepEqual([r.serve.length, r.scenes.some((x) => x.id === 'serve')], faults ? [4, true] : [0, false]);
      assert.equal(r.names[0], won ? 'Ben' : 'Ana', 'the winner first');
      const sets = r.sets.filter(([a, b]) => a > b).length;
      assert.ok(sets > r.sets.length - sets);
      assert.ok(r.flow.zero >= 0 && r.flow.zero <= 1);
      for (const v of r.flow.line) assert.ok(r.flow.zero - v * r.flow.step >= -1e-9 && r.flow.zero - v * r.flow.step <= 1 + 1e-9);
      for (const row of [...r.rows, ...r.serve]) assert.ok(Math.abs(row.share[0] + row.share[1] - 1) < 1e-9 && !row.values.some((v) => /NaN|null/.test(v)));
      assert.ok(r.moments.length <= 2);
      if (r.moments.length === 2) several++;
    }
    assert.equal(stats.points[0] + stats.points[1], m.won.length);
    assert.equal(stats.serve.of[0] + stats.serve.of[1], m.won.length);
    if (faults) assert.deepEqual([0, 1].map((x) => stats.first.of[x] + stats.second.of[x]), stats.serve.of);
    assert.match(words(openingCall(m, [true, true])), /^Game, set( and|,) match, (Ana|Ben)\. /);
  }
  assert.ok(several > 50);
  for (const seconds of MUSIC) assert.ok(seen[seconds] > 20, `reels of each length: ${JSON.stringify(seen)}`);
  assert.equal(reelOf(play('0')), null, 'a match being played has none');
  assert.equal(reelOf(endMatch(play(games('010') + '01')).match).title, 'As it stood');
  assert.deepEqual(bodyRows({ kcal: 0, heart: 0, peak: 0, metres: 40 }), []);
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
      assert.ok(Math.abs(a.held.of - b.held.of) <= s.sets.length, 'they serve in turn');
    }
    const t = playersTable(s);
    assert.deepEqual(t.rows.map((r) => r.title), ['First Serves In', 'Won on First Serve', 'Won on Second Serve', 'Double Faults', 'Service Games Held', 'Points Won on Serve']);
    for (const r of t.rows) { assert.equal(r.values.length, 4); assert.ok(!r.values.some((v) => /NaN|null/.test(v))); assert.ok(r.best.filter(Boolean).length < 4); }
    // the fewest double faults are the best
    const faults = t.rows[3]; const least = Math.min(...faults.values.map(Number));
    faults.best.forEach((b, i) => { if (b) assert.equal(Number(faults.values[i]), least); });
    // the reel has the four in place of the pairs, the best first
    const reel = reelOf(m);
    assert.equal(reel.serve.length, 0);
    assert.equal(reel.servers.length, 4);
    reel.servers.forEach((x, i) => { if (i) assert.ok(x.percent <= reel.servers[i - 1].percent); });
    assert.equal(reel.scenes.filter((x) => x.id === 'serve').length, 1);
    assert.ok(MUSIC.includes(reel.scenes.reduce((n, x) => n + x.ms, 0) / 1000));
  }
  // nobody said who served: the pairs' figures, as before
  const unsaid = statsOf(playedOut({ ...pairs, seed: 6 }));
  assert.equal(playersTable(unsaid), null);
  assert.equal(serveRows(unsaid).length, 4);
  // no fault tapped: only what is known without them
  assert.deepEqual(playersTable(statsOf(playedOut({ ...pairs, seed: 6, order: '00', faults: false }))).rows.map((r) => r.title), ['Service Games Held', 'Points Won on Serve']);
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
