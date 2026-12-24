/* What a match was made of, and what its reel says. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { boardOf, endMatch, give, resultOf, startMatch, stateOf } from '../src/core/match.js';
import { bodyRows, MUSIC, openingCall, reelOf } from '../src/core/reel.js';
import { playedOut, sampleFor } from '../src/core/sample.js';
import { momentsOf, rowsOf, statsOf, storyOf } from '../src/core/stats.js';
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

test('every reel: whole seconds of music, both sides, and nothing about anyone’s body unless asked', () => {
  let several = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const body = seed % 2 ? { kcal: 400, heart: 130, peak: 161, metres: 2900 } : null;
    const m = playedOut({ ...two, seed, edge: (seed % 5) / 50, final: seed % 3 ? 'set' : 'tiebreak', body });
    const stats = statsOf(m);
    const won = boardOf(m).winner;
    for (const effort of [false, true]) {
      const r = reelOf(m, { day: 'Sunday', effort });
      const total = r.scenes.reduce((n, x) => n + x.ms, 0);
      assert.ok(MUSIC.includes(total / 1000), `${seed}: ${total}`);
      assert.ok(r.scenes.every((x) => x.ms >= 3600), `${seed}: ${JSON.stringify(r.scenes)}`);
      assert.equal(r.body.length > 0, effort && !!body);
      assert.equal(JSON.stringify(r).includes('kcal'), effort && !!body);
      assert.equal(r.names[0], won ? 'Ben' : 'Ana', 'the winner first');
      const sets = r.sets.filter(([a, b]) => a > b).length;
      assert.ok(sets > r.sets.length - sets);
      assert.ok(r.flow.zero >= 0 && r.flow.zero <= 1);
      for (const v of r.flow.line) assert.ok(r.flow.zero - v * r.flow.step >= -1e-9 && r.flow.zero - v * r.flow.step <= 1 + 1e-9);
      for (const row of r.rows) assert.ok(Math.abs(row.share[0] + row.share[1] - 1) < 1e-9 && !row.values.some((v) => /NaN|null/.test(v)));
      assert.ok(r.moments.length <= 2);
      if (r.moments.length === 2) several++;
    }
    assert.equal(stats.points[0] + stats.points[1], m.won.length);
    assert.equal(stats.serve.of[0] + stats.serve.of[1], m.won.length);
    assert.match(words(openingCall(m, [true, true])), /^Game, set( and|,) match, (Ana|Ben)\. /);
  }
  assert.ok(several > 50);
  assert.equal(reelOf(play('0')), null, 'a match being played has none');
  assert.equal(reelOf(endMatch(play(games('010') + '01')).match).title, 'As it stood');
  assert.deepEqual(bodyRows({ kcal: 0, heart: 0, peak: 0, metres: 40 }), []);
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
