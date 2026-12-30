/* A match still being played, in a sentence as each game ends (src/core/sofar.js): what whoever follows it from its link reads. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { endMatch, give, setScore, startMatch, stateOf } from '../src/core/match.js';
import { playedOut } from '../src/core/sample.js';
import { soFar } from '../src/core/sofar.js';

const setup = (format = {}, players = [['Morag', ''], ['Ewan', '']]) => ({ kind: players[0][1] ? 'doubles' : 'singles', players, server: 0, format: { sets: 3, final: 'set', ...format } });
// points: who won each; games: who won each game, to love
const play = (points, s = setup()) => { let m = startMatch(s, 0); for (const c of points.replace(/ /g, '')) m = give(m, Number(c), {}, m.at + 9000).match; return m; };
const games = (who) => [...who].map((g) => g.repeat(4)).join('');
const says = (m) => soFar(m)?.lines;

test('nothing before a game is over, nor once the match is; and the same until the next game ends', () => {
  assert.equal(soFar(startMatch(setup(), 0)), null);
  assert.equal(soFar(play('001')), null);
  const one = soFar(play('0000'));
  assert.equal(one.game, 4);
  assert.deepEqual(soFar(play('0000 11 00')), one);
  assert.equal(soFar(play(games('0'.repeat(12)))), null);
  assert.equal(soFar(endMatch(play('0000'), 99999, 1).match), null);
});

test('what a game meant: held or broken, how, and how the set stands for it', () => {
  assert.equal(says(play('0000'))[0], 'Morag holds to love, and leads 1–0.');
  assert.equal(says(play('0101 01 00'))[0], 'Morag holds after a deuce, and leads 1–0.');
  assert.equal(says(play('0111 000 0'))[0], 'Morag saves two break points to hold, and leads 1–0.'); // 15–40
  assert.equal(says(play('01110 11'))[0], 'Ewan breaks, and leads 1–0.');
  assert.equal(says(play(`${games('1')}10000`))[0], 'Morag breaks back, and it’s 1–1.');
  assert.equal(says(play(games('011')))[0], 'Ewan breaks to love, and leads 2–1.');
  assert.equal(says(play(games('0110')))[0], 'Morag breaks back, and it’s 2–2.');
});

test('a set, however it was won, and what follows it', () => {
  assert.deepEqual(says(play(games('000000'))), ['Morag takes the first set with six games in a row.', 'Morag is a set up, 6–0.', 'Morag serves first in the second set.']);
  assert.equal(says(play(games('0101010100')))[0], 'Morag takes the first set 6–4.');
  assert.deepEqual(says(play(games('010101010100111111'))).slice(1), ['A set each: Morag won the first 7–5, Ewan the second 6–0.', 'It comes down to a final set, with Morag to serve.']);
  assert.equal(says(play(games('0101010100111111'), setup({ final: 'tiebreak' })))[2], 'A match tie-break settles it, first to ten.');
  const level = play(games('010101010101'));
  assert.equal(says(level)[2], 'A tie-break settles the first set.');
  assert.equal(says(play(`${games('010101010101')}0000000`))[0], 'Morag takes the first set in a tie-break.');
});

test('the match until now, and who serves for what', () => {
  assert.equal(says(play(games('0101')))[1], 'Nobody has lost serve yet.');
  assert.equal(says(play(games('0111')))[1], 'Ewan has won three games in a row.');
  assert.equal(says(play(games('0000111')))[1], 'From 0–4 down, Ewan has won three games in a row.');
  assert.equal(says(play(games('01010')))[2], 'Ewan serves to level the first set.');
  assert.equal(says(play(games('00000')))[2], 'Ewan serves to save the first set.');
  assert.equal(says(play(games('000001')))[2], 'Morag serves for the first set.');
  assert.equal(says(play(games('00000000000')))[2], 'Ewan serves to stay in the match.');
  assert.equal(says(play(games('000000000001')))[2], 'Morag serves for the match.');
});

test('a match of one set names no set, and a pair is two people', () => {
  const pairs = setup({ sets: 1 }, [['Morag', 'Ewan'], ['Priya', 'Callum']]);
  assert.deepEqual(says(play(games('01'), pairs)), ['Priya and Callum hold to love, and it’s 1–1.', 'It’s 1–1.', 'Morag and Ewan serve next, at 1–1.']);
  for (const who of ['0', '010', '0111', '00001', '010101010101']) for (const line of says(play(games(who), pairs))) assert.doesNotMatch(line, /first set|the set\b/, line);
});

test('of games nobody saw, only how the score stands', () => {
  const m = setScore(startMatch(setup(), 0), [4, 2], null, 9000);
  assert.deepEqual(says(m), ['Morag leads the first set 4–2.', 'Morag leads the first set 4–2.', 'Morag serves next, leading 4–2.']);
  const next = give(give(give(give(m, 1, {}, 10000).match, 1, {}, 11000).match, 1, {}, 12000).match, 1, {}, 13000).match;
  assert.equal(says(next)[1], 'Morag leads the first set 4–3.');
});

test('over whole matches of every kind, each line says what the score says', () => {
  const formats = [{}, { final: 'tiebreak' }, { sets: 1 }, { sets: 1, games: 8 }, { games: 4 }, { deciding: true }];
  for (let i = 0; i < 60; i++) {
    const m = playedOut({ at: '2026-12-20T10:00:00.000Z', players: i % 3 ? [['Morag', ''], ['Ewan', '']] : [['Morag', 'Ewan'], ['Priya', 'Callum']], seed: 3 + i * 7, edge: [0, 0.05, -0.05][i % 3], format: { sets: 3, ...formats[i % 6] } });
    for (let n = 1; n < m.won.length; n++) {
      const at = { ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: '', shots: '', filled: '' };
      const now = soFar(at);
      if (!now) continue;
      const s = stateOf({ ...at, won: at.won.slice(0, now.game), when: at.when.slice(0, now.game) });
      for (const line of now.lines) {
        assert.match(line, /^[A-Z].*\.$/, line);
        assert.doesNotMatch(line, /undefined|null|NaN|\{|  /, line);
      }
      const stood = /(?:leads|lead|is|are|it’s) (\d+)–(\d+)(?: down)?\.$/.exec(now.lines[0]);
      if (stood) assert.deepEqual([stood[1], stood[2]].map(Number).sort(), s.games.slice().sort(), `${now.lines[0]} ${s.games}`);
    }
  }
});
