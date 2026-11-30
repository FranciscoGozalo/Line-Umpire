/* The score and the chair umpire's words (src/core/score.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, point, undo, announce, serverNow, sideNow, endOf, gameScoreWords, scoreLine, callPlay } from '../src/core/score.js';

const NAMES = ['Smith', 'Jones'];
// play points ('0'/'1' for who wins each), collecting everything said
function play(state, seq) {
  let s = state;
  const said = [];
  for (const ch of seq) {
    const r = point(s, Number(ch));
    s = r.state;
    said.push(announce(s, r.events).join(' '));
  }
  return { s, said };
}
const games = (s, list) => list.reduce((st, w) => play(st, String(w).repeat(4)).s, s);

test('a game is called with the server’s score first', () => {
  const { said } = play(newMatch({ names: NAMES, server: 0 }), '0101');
  assert.deepEqual(said, ['Fifteen–love.', 'Fifteen–all.', 'Thirty–fifteen.', 'Thirty–all.']);
  const r = play(newMatch({ names: NAMES, server: 1 }), '000');
  assert.deepEqual(r.said, ['Love–fifteen.', 'Love–thirty.', 'Love–forty.']);
});

test('deuce, advantage, and the game', () => {
  const { s, said } = play(newMatch({ names: NAMES, server: 0 }), '000111' + '1' + '0' + '0' + '0');
  assert.deepEqual(said.slice(5), ['Deuce.', 'Advantage Jones.', 'Deuce.', 'Advantage Smith.', 'Game, Smith. First game. Change ends.']);
  assert.deepEqual(s.games, [1, 0]);
  assert.equal(serverNow(s), 1);
  assert.equal(endOf(s, 0), 'far');
});

test('no-ad: one deciding point at deuce', () => {
  const { s, said } = play(newMatch({ names: NAMES, format: { noAd: true } }), '0001111');
  assert.equal(said[5], 'Deuce. Deciding point.');
  assert.deepEqual(s.games, [0, 1]);
});

test('games are called with the leader, and ends change after odd games', () => {
  let s = newMatch({ names: NAMES, server: 0, nearEnd: 0 });
  const said = [];
  for (const w of [0, 1, 1, 0, 0]) {
    const r = play(s, String(w).repeat(4));
    s = r.s;
    said.push(r.said[3]);
  }
  assert.deepEqual(said, [
    'Game, Smith. First game. Change ends.',
    'Game, Jones. One game all.',
    'Game, Jones. Jones leads two games to one. Change ends.',
    'Game, Smith. Two games all.',
    'Game, Smith. Smith leads three games to two. Change ends.',
  ]);
  assert.equal(endOf(s, 0), 'far');
});

test('a set, the sets so far, and who serves next', () => {
  const s0 = games(newMatch({ names: NAMES, server: 0 }), [0, 1, 0, 1, 0, 1, 0, 1, 0]); // 5–4 Smith
  const { s, said } = play(s0, '0000');
  assert.equal(said[3], 'Game and first set, Smith. Six games to four. Smith leads one set to love. Smith to serve.');
  assert.deepEqual(s.sets, [[6, 4]]);
  assert.deepEqual(s.games, [0, 0]);
  const g = play(s, '0000');
  assert.equal(g.said[3], 'Game, Smith. First game, second set. Change ends.');
});

test('a tie-break: who serves, the ends, zero not love, and the set', () => {
  let s = games(newMatch({ names: NAMES, server: 0, nearEnd: 0 }), [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]); // 6–5
  const r = play(s, '1111');
  s = r.s;
  assert.equal(r.said[3], 'Game, Jones. Six games all. Tie-break.');
  assert.ok(s.tiebreak);
  const first = serverNow(s);
  assert.equal(first, 0);
  const near0 = endOf(s, 0);
  const servers = [];
  const sides = [];
  const said = [];
  for (const w of '010101') { servers.push(serverNow(s)); sides.push(sideNow(s)); const q = point(s, Number(w)); s = q.state; said.push(announce(s, q.events).join(' ')); }
  assert.deepEqual(servers, [0, 1, 1, 0, 0, 1]);
  assert.deepEqual(sides, ['deuce', 'ad', 'deuce', 'ad', 'deuce', 'ad']);
  assert.deepEqual(said, ['One–zero, Smith.', 'One–all.', 'Two–one, Smith.', 'Two–all.', 'Three–two, Smith.', 'Three–all. Change ends.']);
  assert.notEqual(endOf(s, 0), near0);
  const end = play(s, '0000');
  assert.equal(end.said[3], 'Game and first set, Smith. Seven games to six. Smith leads one set to love. Jones to serve.');
  assert.deepEqual(end.s.sets, [[7, 6]]);
  assert.deepEqual(end.s.tiebreaks[0].points, [7, 3]);
  // a tie-break counts as one game: the next set starts from the ends opposite to those it started at
  assert.notEqual(endOf(end.s, 0), near0);
  assert.equal(serverNow(end.s), 1);
});

test('the match, and a match tie-break for the final set', () => {
  let s = newMatch({ names: NAMES, format: { finalSet: 'matchTiebreak' } });
  s = games(s, [0, 0, 0, 0, 0]);
  let r = play(s, '0000');
  assert.equal(r.said[3], 'Game and first set, Smith. Six games to love. Smith leads one set to love. Smith to serve.');
  s = games(r.s, [1, 1, 1, 1, 1]);
  r = play(s, '1111');
  assert.equal(r.said[3], 'Game and second set, Jones. Six games to love. One set all. Final set: a match tie-break, first to ten. Smith to serve.');
  s = r.s;
  assert.ok(s.tiebreak && s.tiebreak.match);
  r = play(s, '0000000000');
  assert.equal(r.said[9], 'Game, set and match, Smith. Six–zero, zero–six, ten–zero.');
  assert.equal(r.s.over, true);
  assert.equal(r.s.winner, 0);
  assert.deepEqual(point(r.s, 1).events, []);
  // straight sets
  let m = games(newMatch({ names: NAMES }), [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  r = play(m, '1111');
  assert.equal(r.said[3], 'Game, set and match, Jones. Six–zero, six–zero.');
});

test('a point can be taken back', () => {
  const a = play(newMatch({ names: NAMES }), '000').s;
  const b = point(a, 0).state;
  assert.deepEqual(b.games, [1, 0]);
  const c = undo(b);
  assert.deepEqual(c.games, [0, 0]);
  assert.deepEqual(c.points, [3, 0]);
  assert.equal(gameScoreWords(c), 'Forty–love');
  assert.equal(undo(newMatch()).points[0], 0);
});

test('the score for the screen, and the call to play', () => {
  const s = play(games(newMatch({ names: NAMES }), [0, 1, 0]), '001').s;
  assert.equal(scoreLine(s), '2–1 · 15–30');
  assert.deepEqual(callPlay(newMatch({ names: NAMES, server: 1 })), ['Jones to serve.', 'Play.']);
});
