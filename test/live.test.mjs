/* What the Lock Screen is given (src/core/live.js), the court's time (match.js, state.js), what iCloud lacks (sync.js), and when Apple's
   rating prompt may be asked (review.js). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { liveOf } from '../src/core/live.js';
import { courtTimes, give, readMatch, setupOf, startMatch } from '../src/core/match.js';
import { timely } from '../src/core/review.js';
import { pastMatches } from '../src/core/sample.js';
import { bare, lacking } from '../src/core/sync.js';

const AT = Date.UTC(2026, 11, 27, 14, 7);
const setup = (extra = {}) => setupOf({ kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 0, format: { sets: 3, final: 'tiebreak', deciding: true, ...extra } });
const play = (m, who) => [...who].reduce((x, p) => give(x, Number(p), [true, true], {}, x.at + 20000).match, m);

test('the Lock Screen has the other side first, who serves, and the score as it stands', () => {
  const now = liveOf(play(startMatch(setup(), AT), '001'));
  assert.deepEqual(now.rows.map((r) => [r.side, r.name, r.games, r.points, r.serves]), [[1, 'Sam', 0, '15', false], [0, 'Morag', 0, '30', true]]);
  assert.equal(now.title, 'First Set');
  assert.equal(now.over, false);
  assert.match(now.words, /^First Set\. Morag, serving, 0 games, 30\. Sam, 0 games, 15$/);
  assert.equal(liveOf(play(startMatch(setup(), AT), '000111')).title, 'Sudden Death');
  assert.equal(liveOf(startMatch(setup(), AT)).title, 'About to Begin');
  assert.equal(liveOf(null), null);
});
test('a match over says so, and who won it, retired or not', () => {
  const [m] = pastMatches();
  const end = liveOf(m);
  assert.equal(end.title, 'Final Score');
  assert.ok(end.rows.every((r) => r.points === '' && !r.serves && r.games === -1));
  assert.equal(end.rows.filter((r) => r.won).length, 1);
  const left = { ...play(startMatch(setup(), AT), '0000'), ended: AT + 1e6, retired: 1 };
  assert.equal(liveOf(left).title, 'Retired');
  assert.equal(liveOf(left).rows.find((r) => r.won).name, 'Morag');
  assert.equal(liveOf({ ...left, retired: null }).title, 'Not Finished');
});
test('the court can be booked to the quarters of an hour, from a quarter away', () => {
  const all = courtTimes(AT);
  assert.equal(all.length, 12);
  assert.equal(new Date(all[0]).toISOString(), '2026-12-27T14:30:00.000Z');
  assert.ok(all.every((t, i) => t % 900000 === 0 && (!i || t - all[i - 1] === 900000)));
  assert.equal(courtTimes(Date.UTC(2026, 11, 27, 14, 0))[0], Date.UTC(2026, 11, 27, 14, 15));
  assert.equal(readMatch({ ...startMatch(setup(), AT), until: all[2] }).until, all[2]);
  assert.equal(readMatch({ ...startMatch(setup(), AT), until: 'soon' }).until, null);
});
test('iCloud lacks what is new, changed or deleted here, and nothing else', () => {
  const matches = pastMatches();
  const there = matches.map(bare);
  assert.equal(lacking({ matches, gone: [] }, there), false);
  assert.equal(lacking({ matches, gone: [] }, there.slice(1)), true);
  const edited = [{ ...matches[0], rev: matches[0].rev + 1, setup: { ...matches[0].setup, players: [['Morag', ''], ['Samira', '']] } }, ...matches.slice(1)];
  assert.equal(lacking({ matches: edited, gone: [] }, there), true);
  // what Apple Watch measured doesn't go there, so having more of it lacks nothing
  assert.equal(lacking({ matches: matches.map((m) => ({ ...m, body: { kcal: 500, heart: 140, peak: 170, metres: 3000 } })), gone: [] }, there), false);
});
test('Apple’s prompt comes on the match just played, once a version, after three', () => {
  const matches = pastMatches();
  const now = matches[0].at + 60000;
  const ask = (x) => timely({ match: matches[0], matches, asked: null, version: '1.4.0', now, ...x });
  assert.equal(ask({}), true);
  assert.equal(ask({ asked: '1.4.0' }), false);
  assert.equal(ask({ asked: '1.3.1' }), true);
  assert.equal(ask({ match: matches[1] }), false);
  assert.equal(ask({ matches: matches.slice(0, 2) }), false);
  assert.equal(ask({ now: now + 3600000 }), false);
});
