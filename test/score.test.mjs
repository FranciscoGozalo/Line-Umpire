import test from 'node:test';
import assert from 'node:assert/strict';
import { board, isDecider, newScore, point, restAfter, turnNow } from '../src/core/score.js';

const play = (won, options) => {
  let s = newScore(options);
  for (const w of won) s = point(s, Number(w)).state;
  return s;
};
const games = (who) => [...who].map((g) => g.repeat(4)).join('');
const last = (won, options) => point(play(won.slice(0, -1), options), Number(won.at(-1))).events.map((e) => e.type);

test('a game: fifteen, thirty, forty, deuce, advantage and back', () => {
  assert.deepEqual(board(play('')).points, ['0', '0']);
  assert.deepEqual(board(play('001')).points, ['30', '15']);
  assert.deepEqual(board(play('000111')).points, ['40', '40']);
  assert.deepEqual(board(play('0001110')).points, ['Ad', '']);
  assert.deepEqual(board(play('00011101')).points, ['40', '40']);
  assert.deepEqual(board(play('00011100')).games, [1, 0]);
});

test('with a deciding point, the point after deuce wins the game', () => {
  assert.deepEqual(board(play('0001111', { format: { sets: 3, final: 'set', deciding: true } })).games, [0, 1]);
});

test('serve changes every game, and two points at a time in a tie-break', () => {
  assert.equal(board(play(games('0'))).server, 1);
  const six = games('010101010101');
  const servers = [...'01010101'].map((_, n) => board(play(six + '01010101'.slice(0, n))).server);
  assert.deepEqual(servers, [0, 1, 1, 0, 0, 1, 1, 0]);
  // whoever served first in the tie-break receives in the first game of the next set
  assert.equal(board(play(`${six}0000000`)).server, 1);
});

test('a set is six games, two clear, with a tie-break at six all', () => {
  assert.deepEqual(board(play(games('000000'))).sets, [[6, 0]]);
  assert.deepEqual(board(play(games('01010101010'))).sets, []);
  assert.deepEqual(board(play(games('010101010100'))).sets, [[7, 5]]);
  assert.equal(board(play(games('010101010101'))).tiebreak, 'set');
  assert.deepEqual(board(play(`${games('010101010101')}0000000`)).sets, [[7, 6]]);
  // two clear in the tie-break too
  assert.deepEqual(board(play(`${games('010101010101')}0101010101010`)).points, ['7', '6']);
});

test('players change ends after odd games and every six points of a tie-break', () => {
  assert.ok(last(games('0')).includes('ends'));
  assert.ok(!last(games('00')).includes('ends'));
  assert.ok(last(games('000')).includes('ends'));
  const six = games('010101010101');
  assert.ok(last(`${six}010101`).includes('ends'));
  assert.ok(!last(`${six}01010`).includes('ends'));
  assert.ok(!last(games('000000')).includes('ends'), 'six–love: an even set');
  assert.ok(last(games('0100000')).includes('ends'), 'six–one: an odd one');
});

test('best of three, one set, and a match tie-break in place of the third', () => {
  const both = games('000000111111');
  assert.equal(board(play(games('000000000000'))).winner, 0);
  assert.equal(board(play(games('111111'), { format: { sets: 1 } })).winner, 1);
  assert.equal(board(play(both)).over, false);
  const s = play(both, { format: { sets: 3, final: 'tiebreak' } });
  assert.equal(board(s).tiebreak, 'match');
  assert.equal(board(s).games, null);
  const done = play(`${both}0000000000`, { format: { sets: 3, final: 'tiebreak' } });
  assert.deepEqual(board(done).sets, [[6, 0], [0, 6], [10, 0]]);
  assert.equal(board(done).winner, 0);
  // a match that is over takes no more
  assert.deepEqual(point(done, 1).events, []);
});

test('a rest of 90 seconds at a change of ends and two minutes after a set, none after a set’s first game or in a tie-break', () => {
  const rest = (won, options) => { const { state, events } = point(play(won.slice(0, -1), options), Number(won.at(-1))); return restAfter(state, events); };
  assert.equal(rest(games('0')), 0, 'the first game of a set: ends change without a rest');
  assert.equal(rest(games('01')), 0);
  assert.equal(rest(games('010')), 90);
  assert.equal(rest(games('01010')), 90);
  assert.equal(rest(games('000000')), 120, 'a set, whether or not ends change');
  assert.equal(rest(games('0100000')), 120);
  assert.equal(rest(games('0000000')), 0, 'the next set’s first game');
  assert.equal(rest(`${games('010101010101')}010101`), 0, 'six points into a tie-break: ends change, and play goes on');
  assert.equal(rest(games('000000000000')), 0, 'the match is over');
});

test('whose turn it is to serve, and which of them for a pair', () => {
  assert.deepEqual(turnNow(play('')), { side: 0, n: 0 });
  assert.deepEqual(turnNow(play(games('010'))), { side: 1, n: 1 });
  assert.deepEqual(turnNow(play(games('0101'))), { side: 0, n: 2 });
  assert.deepEqual(turnNow(play(games('010101010101'))), { side: 0, n: 6 });
  // the tie-break's turns go on from the set's: the first serves one point, then two each
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((n) => { const x = turnNow(play(games('010101010101') + '01010101'.slice(0, n))); return `${x.side}${x.n}`; }), ['06', '16', '16', '07', '07', '17', '17', '08']);
});

test('a sudden-death deuce is the one point that decides its game', () => {
  const sudden = { format: { sets: 3, final: 'set', deciding: true } };
  assert.equal(isDecider(play('000111', sudden)), true);
  assert.equal(isDecider(play('00011', sudden)), false);
  assert.equal(isDecider(play('000111')), false, 'not with advantage');
  assert.equal(isDecider(play(`${games('010101010101')}000111`, sudden)), false, 'nor in a tie-break');
});

test('short sets, to four games: two clear, and a tie-break at four all', () => {
  const short = { format: { sets: 3, games: 4, final: 'tiebreak' } };
  assert.deepEqual(board(play(games('0000'), short)).sets, [[4, 0]]);
  assert.deepEqual(board(play(games('010100'), short)).sets, [[4, 2]]);
  const three = play(games('0101010'), short);
  assert.deepEqual(board(three).games, [4, 3], 'four–three is one game short of two clear');
  assert.deepEqual(board(play(games('01010100'), short)).sets, [[5, 3]]);
  const all = play(games('01010101'), short);
  assert.equal(board(all).tiebreak, 'set');
  assert.deepEqual(turnNow(all), { side: 0, n: 4 }, 'and the serve goes on from the set’s');
  assert.deepEqual(board(play(`${games('01010101')}0000000`, short)).sets, [[5, 4]]);
  // one set all, and the last is a match tie-break
  assert.equal(board(play(games('00001111'), short)).tiebreak, 'match');
});

test('a pro set, to eight games, and nothing after it', () => {
  const pro = { format: { sets: 1, games: 8 } };
  assert.equal(board(play(games('0000000'), pro)).over, false);
  const love = board(play(games('00000000'), pro));
  assert.deepEqual([love.over, love.winner, love.sets], [true, 0, [[8, 0]]]);
  assert.equal(board(play(games('0101010101010100'), pro)).over, true, 'nine–seven');
  const all = play(games('0101010101010101'), pro);
  assert.equal(board(all).tiebreak, 'set', 'eight all');
  assert.equal(board(play(`${games('0101010101010101')}1111111`, pro)).winner, 1);
});

test('a match tie-break on its own: ten points, two clear, with the serve and the ends as in any other', () => {
  const alone = { format: { sets: 1, games: 0 } };
  const s = play('', alone);
  assert.deepEqual([board(s).tiebreak, board(s).games, board(s).points], ['match', null, ['0', '0']]);
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => turnNow(play('01010'.slice(0, n), alone)).side), [0, 1, 1, 0, 0]);
  assert.equal(point(play('01010', alone), 1).events.some((e) => e.type === 'ends'), true, 'after six points');
  assert.equal(board(play('000000000', alone)).over, false);
  const won = play('0000000000', alone);
  assert.deepEqual([board(won).over, board(won).sets, board(won).winner], [true, [[10, 0]], 0]);
  assert.equal(board(play('0101010101010101010', alone)).over, false, 'ten–nine');
});
