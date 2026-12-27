/* A match kept by somebody else in it is the same match: every figure of it, seen from their side of the net. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resultOf, stateOf } from '../../src/core/match.js';
import { playedOut } from '../../src/core/sample.js';
import { statsOf } from '../../src/core/stats.js';
import { seatsIn, seenBy } from '../shared/turn.js';

const singles = playedOut({ at: '2026-12-20T10:32:00.000Z', players: [['Morag', ''], ['Sam', '']], seed: 36, edge: 0.02, final: 'tiebreak', shots: true });
const doubles = playedOut({ at: '2026-12-16T18:05:00.000Z', players: [['Morag', 'Ewan'], ['Priya', 'Callum']], seed: 6, edge: 0.02, final: 'tiebreak', shots: true, order: '01' });
const flip = (pair) => [...pair].reverse();

test('from across the net, the sides, the score and every figure change places', () => {
  for (const m of [singles, doubles]) for (const i of m === singles ? [0] : [0, 1]) {
    const t = seenBy(m, { side: 1, i });
    assert.equal(t.setup.players[0][0], m.setup.players[1][i]);
    assert.deepEqual(resultOf(t).sets, resultOf(m).sets.map(flip));
    assert.equal(stateOf(t).winner, 1 - stateOf(m).winner);
    const [a, b] = [statsOf(m), statsOf(t)];
    for (const k of ['missed', 'doubles', 'tapped']) assert.deepEqual(b[k], flip(a[k]), k);
    for (const k of ['serve', 'first', 'second', 'held']) assert.deepEqual([b[k].won, b[k].of], [flip(a[k].won), flip(a[k].of)], k);
    assert.deepEqual(b.flow, a.flow.map((n) => (n ? -n : 0)));
    assert.deepEqual(t.when, m.when);
  }
});
test('whoever serves in doubles is still the same person, whichever of the four is looking', () => {
  for (const seat of seatsIn(doubles)) {
    const t = seenBy(doubles, seat);
    assert.equal(t.setup.players[0][0], seat.name);
    const who = (m) => statsOf(m).players.map((p) => [m.setup.players[p.side][p.i], p.serve]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    assert.deepEqual(who(t), who(doubles));
  }
});
test('turned back, it is the match it was', () => {
  assert.equal(seenBy({ ...singles, retired: 1 }, { side: 1, i: 0 }).retired, 0);
  assert.deepEqual(seenBy(seenBy(singles, { side: 1, i: 0 }), { side: 1, i: 0 }), singles);
  assert.deepEqual(seenBy(seenBy(doubles, { side: 0, i: 1 }), { side: 0, i: 1 }), doubles);
  assert.equal(seatsIn(singles).length, 2);
});
