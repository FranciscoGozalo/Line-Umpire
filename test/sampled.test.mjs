/* The matches made up to look around the app with (src/core/sampled.js): enough of them for every place to have something to show, dated from
   today wherever iPhone is, and changed without anybody's own being touched. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { recordsOf, yearOf, yearsOf } from '../src/core/history.js';
import { isOver, resultOf, winnerOf } from '../src/core/match.js';
import { rosterOf } from '../src/core/players.js';
import { matchesToLookAt, trendMatches } from '../src/core/sample.js';
import { CHANGES, sampled } from '../src/core/sampled.js';
import { trendsOf } from '../src/core/trends.js';

const DAY = 24 * 3600 * 1000;
const now = new Date(2026, 11, 29, 18, 20).getTime();
const freeze = (x) => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };

test('every place has something to show', () => {
  const { matches, people } = sampled(now);
  assert.equal(matches.length, 14);
  assert.ok(matches.every((m) => isOver(m) && winnerOf(m) != null && m.body && m.pulse.length));
  const t = trendsOf(matches, 'all');
  assert.equal(t.span, 5, 'the last five are held against the five before');
  assert.ok(t.effort.measured && t.listed.length >= 8 && t.doubles);
  assert.ok(t.groups.better.length, 'something is getting better');
  assert.ok(trendsOf(matches, 'singles') && trendsOf(matches, 'doubles'));
  assert.ok(recordsOf(matches).length > 3 && yearsOf(matches).some((y) => yearOf(matches, y)));
  assert.deepEqual([...people].sort(), ['Callum', 'Ewan', 'Fiona', 'Morag', 'Priya', 'Sam']);
  assert.ok(rosterOf(people, matches).every((p) => p.played));
});

test('the last was yesterday, by this iPhone’s clock, on any day of the year', () => {
  for (const at of [now, new Date(2027, 0, 1, 0, 5).getTime(), new Date(2028, 2, 1, 23, 50).getTime(), new Date(2027, 2, 29, 9).getTime(), new Date(2027, 9, 32, 9).getTime()]) {
    const ids = matchesToLookAt(at).map((m) => m.id);
    const last = new Date(ids[0]);
    const today = new Date(at);
    assert.equal(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1).getTime(), new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime());
    assert.ok(ids.every((id, i) => !i || id < ids[i - 1]), 'the latest first');
    assert.ok(ids.every((id) => [10, 18].includes(new Date(id).getHours()) && Date.parse(id) + 4 * 3600 * 1000 < at));
    assert.equal(Math.round((Date.parse(ids[0]) - Date.parse(ids[13])) / DAY), 71);
    // opened again the same day they are the same matches, and nothing written of one is written twice
    assert.deepEqual(matchesToLookAt(at + 60000).map((m) => m.id), ids);
  }
  // the same matches as the photographs are of, but for when they were
  const own = trendMatches();
  matchesToLookAt(now).forEach((m, i) => assert.equal(m.won, own[i].won));
});

test('a match of anybody’s own has none of their ids', () => {
  assert.ok(matchesToLookAt(now).every((m) => m.id.endsWith(':00.007Z')));
});

test('what is changed among them is changed there alone', () => {
  const mine = freeze(sampled(now)); // nothing is written over: each change is a new one
  const [latest] = mine.matches;
  let { to, said } = CHANGES.addPlayer(mine, '  Lewis ');
  assert.ok(said === 'Lewis' && to.people[0] === 'Lewis' && to.people.length === 7);
  ({ to, said } = CHANGES.addPlayer(mine, 'sam'));
  assert.ok(said === 'Sam' && to.people.length === 6);
  assert.deepEqual(CHANGES.addPlayer(mine, '  '), { to: mine, said: null });
  assert.ok(!CHANGES.removePlayer(mine, 'Sam').to.people.includes('Sam'));
  assert.equal(CHANGES.removePlayer(mine, 'Sam').to.matches.length, 14);

  assert.equal(CHANGES.wouldRename(mine, 'Sam', 'Rhona').said.state, 'new');
  assert.equal(CHANGES.wouldRename(mine, 'Sam', 'Morag').said.state, 'two');
  assert.deepEqual(CHANGES.renamePlayer(mine, 'Sam', 'Morag'), { to: mine, said: null });
  ({ to, said } = CHANGES.renamePlayer(mine, 'Sam', 'Rhona'));
  assert.equal(said.to, 'Rhona');
  assert.ok(said.ids.length && said.ids.every((id) => to.matches.find((m) => m.id === id).setup.players.flat().includes('Rhona')));
  assert.ok(!JSON.stringify([to.matches, to.people]).includes('Sam'));

  ({ to, said } = CHANGES.correct(mine, latest.id, { players: latest.setup.players, sets: [[6, 0], [6, 1]], retired: null }));
  assert.ok(said);
  assert.match(resultOf(to.matches[0]).words, /6–0 6–1/);
  assert.equal(CHANGES.correct(mine, 'nobody’s', { retired: 0 }).said, false);
  assert.equal(CHANGES.forget(mine, latest.id).to.matches.length, 13);
});
