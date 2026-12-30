/* What Follow Live brings up as a match is played (src/core/tv.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fault, give, setScore, startMatch, stateOf } from '../src/core/match.js';
import { pastMatches } from '../src/core/sample.js';
import { rowsOf, serveRows, statsOf } from '../src/core/stats.js';
import { showOf } from '../src/core/tv.js';

const setup = { kind: 'singles', players: [['Morag', ''], ['Ewan', '']], server: 0, format: { sets: 3, final: 'set', deciding: false } };
// taps as they are made: 0 and 1 a side, f a fault, w a winner and a an ace by whoever the next one is
const tapped = (taps, s = setup) => {
  let m = startMatch(s, 0);
  let shot = 0;
  for (const t of taps.replace(/ /g, '')) {
    if (t === 'w' || t === 'a') { shot = t === 'a' ? 2 : 1; continue; }
    m = (t === 'f' ? fault(m, {}, m.at + 9000) : give(m, Number(t), { shot }, m.at + 9000)).match;
    shot = 0;
  }
  return m;
};
const games = (who) => [...who].map((g) => g.repeat(4)).join('');
const cut = (m, n) => ({ ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: m.faults.slice(0, n), shots: m.shots.slice(0, n), pulse: m.pulse.slice(0, n), ended: null });
const up = (m) => showOf(m).cards.map((c) => c.id);
const whole = pastMatches();
const every = (fn) => { for (const m of whole) for (let n = 1; n <= m.won.length; n++) fn(cut(m, n), m, n); };

test('nothing is up before the first point, and the first ace is', () => {
  assert.deepEqual(showOf(startMatch(setup, 0)), { matters: null, cards: [] });
  const [one] = showOf(tapped('a0')).cards;
  assert.deepEqual([one.id, one.values, one.was.values], ['Aces', ['1', '0'], ['0', '0']]);
});

test('whether the next point matters, and whose it is where that isn’t plain', () => {
  const says = (taps, s) => { const x = showOf(tapped(taps, s)).matters; return x && [x.id, x.side, x.words]; };
  assert.equal(says('000'), null); // 40–0 is only a game point
  assert.deepEqual(says('0111'), ['break', 1, 'Break Point']);
  assert.equal(says('011100'), null); // deuce
  assert.deepEqual(says('0111001'), ['break', 1, 'Break Point']);
  assert.deepEqual(says(`${games('00000')}000`), ['set', 0, 'Set Point, Morag']); // a break point too, and the set is more
  assert.deepEqual(says(`${games('0'.repeat(11))}000`), ['match', 0, 'Match Point, Morag']);
  // with sudden death at deuce the next point can break the serve
  assert.deepEqual(says('000111', { ...setup, format: { ...setup.format, deciding: true } }), ['break', 1, 'Break Point']);
  const done = tapped(games('0'.repeat(12)));
  assert.equal(stateOf(done).over, true);
  assert.equal(showOf(done).matters, null);
});

test('the first of the claims that is so is up, one figure at a time', () => {
  // a break by a winner is still a break
  assert.deepEqual(up(tapped(`${games('10')}111w1`))[0], 'Break Points Won');
  // a break point is worth its figure once there has been one before it
  assert.notDeepEqual(up(tapped('111')), ['Break Points Won']);
  assert.deepEqual(up(tapped('1110 1 000')), ['Break Points Won']);
  assert.deepEqual(up(tapped('00a0')), ['Aces']);
  assert.deepEqual(up(tapped('f0000 0ff')), ['Double Faults']);
  assert.deepEqual(up(tapped('00ff')), []); // of the other side's nothing is known yet
  assert.deepEqual(up(tapped('01w1')), ['Winners']);
});

test('winners come up once a game at most, and stay with their numbers kept up', () => {
  const after = (taps) => showOf(tapped(taps)).cards;
  assert.deepEqual(up(tapped('w0a0w1')), ['Aces']);
  const [kept] = after('w0w1w0');
  assert.deepEqual([kept.id, kept.values, kept.was.values, kept.line], ['Winners', ['2', '1'], ['1', '1'], '']);
  assert.equal(after('w0w0w01')[0].line, 'Morag has hit 3 in this game.');
  assert.equal(after('w0w0w0w0').at(-1).values[0], '4');
});

test('a run comes up once, is kept while it lasts, and says what is most', () => {
  const run = (taps) => { const [c] = showOf(tapped(taps)).cards; return c.id === 'run' ? [c.side, c.line, c.points.join('')] : c.id; };
  assert.deepEqual(run('01111 1'), [1, 'Ewan has won the last 5 points.', '011111']);
  assert.deepEqual(run('01111 11'), [1, 'Ewan has won the last 6 points.', '0111111']);
  assert.deepEqual(run('01111 1111 0'), [1, 'Ewan has won 8 of the last 10 points.', '0111111110']); // two games of it
  assert.deepEqual(up(tapped('01111 1111 1111')).at(0), 'Break Points Won');
  assert.deepEqual(run('10000 00'), [0, 'Morag has won the last 6 points.', '1000000']); // and so is the other side's
  // an ace takes its place, and it doesn't come back for being longer
  assert.equal(run('01111 1a1'), 'Aces');
  assert.equal(run('01111 1a11'), 'Aces');
  // over before there is anything else to say, what was up before it is
  assert.equal(run('01111 110'), 'Break Points Won');
});

test('at a change of ends three in turn, what has just happened the first of them', () => {
  let seen = 0;
  every((m) => {
    const { cards } = showOf(m);
    assert.ok([0, 1, 2, 3].includes(cards.length));
    assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
    if (cards.length > 1) seen++;
  });
  assert.ok(seen > 20);
});

test('at a set’s end its own figures, that set alone', () => {
  for (const m of whole) {
    const won = [0, 0];
    for (let n = 1; n <= m.won.length; n++) {
      if (stateOf(cut(m, n)).sets.length === stateOf(cut(m, n - 1)).sets.length) continue;
      const { cards } = showOf(cut(m, n));
      assert.deepEqual(cards.map((c) => c.id), ['set']);
      assert.ok(cards[0].rows.length >= 1 && cards[0].rows.length <= 5);
      const points = cards[0].title === 'Match Tie-Break' ? cards[0] : cards[0].rows.find((r) => r.title === 'Points Won');
      points.values.forEach((v, side) => { won[side] += Number(v); });
    }
    assert.deepEqual(won, statsOf(m).points); // every set's, put together, are the match's
  }
  const last = (taps, s) => showOf(tapped(taps, s)).cards[0];
  assert.deepEqual([last(games('0'.repeat(6))).title, last(games('0'.repeat(6))).values], ['First Set', ['6', '0']]);
  assert.deepEqual([last(games('0'.repeat(12))).title, last(games('0'.repeat(12))).values], ['Second Set', ['6', '0']]);
  const tie = { ...setup, format: { ...setup.format, final: 'tiebreak' } };
  const third = last(`${games('000000111111')}${'0'.repeat(10)}`, tie);
  assert.deepEqual([third.title, third.values, third.rows[0].title], ['Match Tie-Break', ['10', '0'], 'Points Won on Serve']); // its points are its score
  assert.equal(last(games('0'.repeat(6)), { ...setup, format: { ...setup.format, sets: 1 } }).title, 'Final Score');
});

test('no figure with too little behind it, none unknown, and none twice running for want of a better', () => {
  every((m, all, n) => {
    const { cards } = showOf(m);
    const st = statsOf(m);
    const rows = [...rowsOf(st), ...serveRows(st)];
    for (const c of cards) {
      if (c.id === 'run' || c.id === 'set') continue;
      assert.deepEqual(c.values, rows.find((r) => r.title === c.id).values, 'as the engine has it');
      for (const v of [...c.values, ...c.was.values]) assert.notEqual(v, '–');
      if (c.values.some((v) => v.endsWith('%'))) {
        const of = c.id === 'Won on First Serve' ? st.first.of : st.serve.of;
        assert.ok(of.every((k) => k >= 4), `${c.id} after ${n}`);
      }
      assert.ok(c.share.every((x) => x >= 0 && x <= 1) && Math.abs(c.share[0] + c.share[1] - 1) < 1e-9);
    }
    // a game's end with nothing to claim brings up something else than what was on show
    const now = stateOf(m);
    const quiet = (all.shots || '0'.repeat(all.won.length))[n - 1] === '0' && (all.faults || '')[n - 1] !== '2';
    if (n > 60 && quiet && !now.over && now.points[0] + now.points[1] === 0 && cards.length === 1 && !['run', 'set', 'Break Points Won'].includes(cards[0].id)) assert.notEqual(cards[0].id, up(cut(all, n - 1)).at(-1));
  });
});

test('the same points always show the same, whenever they are looked at', () => {
  const [m] = whole;
  for (let n = 1; n <= m.won.length; n += 7) assert.deepEqual(showOf(cut(m, n)), showOf({ ...cut(m, n), at: 5, rev: 900, second: true }));
});

test('what nobody saw is in no figure, and a match whose faults and shots were never tapped shows what is known', () => {
  const put = setScore(tapped('w0 0 0'), [3, 0]);
  assert.match(put.filled, /1{9}/);
  assert.ok(up(put).every((id) => id !== 'run'));
  const bare = whole.find((m) => !/[12]/.test(m.faults));
  for (let n = 1; n <= bare.won.length; n++) for (const c of showOf(cut(bare, n)).cards) assert.ok(!['First Serves In', 'Won on First Serve', 'Double Faults'].includes(c.id));
});
