// Matches put away (src/core/archive.js): out of every figure and never lost, and two iPhones' words on them as one
import assert from 'node:assert/strict';
import test from 'node:test';
import { achievementsOf } from '../src/core/achievements.js';
import { archive, bothArchived, isArchived, parted, readArchived, forgotten } from '../src/core/archive.js';
import { matchesToLookAt } from '../src/core/sample.js';
import { CHANGES, sampled } from '../src/core/sampled.js';

const matches = matchesToLookAt(Date.parse('2026-12-31T18:00:00Z'));
const [a, b] = matches.map((m) => m.id);

test('one archived counts no more, is kept with the others put away, and is back where it was', () => {
  assert.deepEqual(parted(matches, {}), { counted: matches, away: [] });
  assert.equal(parted(matches, {}).counted, matches, 'nothing is worked out again with none archived');
  const put = archive({}, b, true, 1000);
  const { counted, away } = parted(matches, put);
  assert.deepEqual([counted.length, away.map((m) => m.id)], [matches.length - 1, [b]]);
  assert.equal(archive(put, b, true, 2000), put, 'it is archived already');
  const back = archive(put, b, false, 2000);
  assert.equal(isArchived(back, b), false);
  assert.deepEqual(parted(matches, back).counted, matches);
  const none = {};
  assert.equal(archive(none, b, false), none, 'one never archived is not put back');
});

test('of two iPhones the later word on each match stands, whichever of them is asked', () => {
  const mine = { ...archive({}, a, true, 1000), [b]: -5000 };
  const theirs = { [a]: -2000, [b]: 3000 };
  assert.deepEqual(bothArchived(mine, theirs), { [a]: -2000, [b]: -5000 });
  assert.deepEqual(bothArchived(theirs, mine), { [a]: -2000, [b]: -5000 });
  assert.equal(bothArchived(mine, { [a]: 1000 }), mine, 'nothing newer, nothing to write');
  assert.equal(bothArchived(mine, {}), mine);
});

test('an iPhone whose clock has gone back still has the last word on what it is told', () => {
  const put = archive({}, a, true, 9000);
  const back = archive(put, a, false, 4000);
  assert.equal(isArchived(bothArchived(put, back), a), false);
});

test('only what was kept as it should be is read, and a match deleted is said nothing of', () => {
  assert.deepEqual(readArchived({ [a]: 5, [b]: -6, nobody: 7, '2026-01-01T00:00:00.000Z': 'x', '2026-01-02T00:00:00.000Z': 0 }), { [a]: 5, [b]: -6 });
  for (const none of [null, undefined, 'x', [1], 4]) assert.deepEqual(readArchived(none), {});
  const put = archive({}, a, true, 5);
  assert.deepEqual(forgotten(put, a), {});
  assert.equal(forgotten(put, b), put);
});

test('the sample’s are archived among themselves, and a patch won stays won', () => {
  const mine = sampled(Date.parse('2026-12-31T18:00:00Z'));
  const { to } = CHANGES.archiveMatch(mine, mine.matches[0].id, true);
  assert.equal(parted(to.matches, to.archived).away[0], mine.matches[0]);
  assert.deepEqual(achievementsOf(to.matches).won, achievementsOf(mine.matches).won);
});
