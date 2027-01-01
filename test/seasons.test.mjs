// Seasons (src/core/seasons.js): which matches are whose, what they are called, and that nothing is ever lost by starting one
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysToStart, deleted, inSouth, nameFor, readSeasons, renamedIn, seasonsIn, started, takesOver } from '../src/core/seasons.js';
import { trendMatches } from '../src/core/sample.js';
import { trendsOf } from '../src/core/trends.js';

const matches = trendMatches(); // the latest first
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const from = new Date(matches[4].id).getTime() - 1000; // before the fifth from last

test('with no season started there are none, and every figure is of every match', () => {
  assert.deepEqual(seasonsIn([], matches), []);
  assert.deepEqual(readSeasons(undefined), []);
  assert.deepEqual(readSeasons([{ id: 's0', from: 0, name: 'Alone' }]), []);
});

test('a season started counts from there, and the one before keeps everything else', () => {
  const starts = started([], matches, { from, name: '' });
  assert.equal(starts.length, 2);
  assert.equal(starts[0].from, 0);
  const [now, before] = seasonsIn(starts, matches);
  assert.deepEqual([now.matches.length, before.matches.length], [5, matches.length - 5]);
  assert.deepEqual([now.now, before.now, before.to, now.to], [true, false, from, null]);
  assert.equal(now.played + before.played, seasonsIn(started([], matches, { from: 1, name: 'x' }), matches).reduce((n, s) => n + s.played, 0));
  // its figures are its own: Trends has nothing of the matches before it
  assert.equal(trendsOf(now.matches, 'all').words === trendsOf(matches, 'all').words, false);
  assert.ok(now.matches.every((m) => new Date(m.id).getTime() >= from));
});

test('one begun with the next match has none until it is played, and then that one', () => {
  const starts = started([], matches, { from: new Date(matches[0].id).getTime() + 7200000, name: 'New' });
  const [now, before] = seasonsIn(starts, matches);
  assert.deepEqual([now.matches.length, before.matches.length], [0, matches.length]);
  const next = { ...matches[0], id: new Date(now.from + 1000).toISOString() };
  assert.equal(seasonsIn(starts, [next, ...matches])[0].matches[0], next);
});

test('never begun before the one being played, renamed, and any of them deleted with nothing lost', () => {
  const one = started([], matches, { from, name: 'Second' });
  assert.equal(started(one, matches, { from: from - 1, name: 'Third' }), one);
  const two = started(one, matches, { from: from + 86400000 * 3, name: 'Third' });
  assert.deepEqual(two.map((s) => s.id), ['s0', 's1', 's2']);
  assert.deepEqual(renamedIn(two, 's1', '  Club   season ').map((s) => s.name)[1], 'Club season');
  assert.equal(renamedIn(two, 's1', '  '), two);
  const back = deleted(two, 's1');
  assert.deepEqual(back.map((s) => s.name), [two[0].name, 'Third']);
  assert.equal(seasonsIn(back, matches).reduce((n, s) => n + s.matches.length, 0), matches.length);
  assert.deepEqual(deleted(back, 's2'), [], 'with one left there are no seasons');
  assert.deepEqual(deleted(back, 's0'), [], 'nor whichever of the two it is');
  assert.equal(deleted(two, 's9'), two);
  // the first one's matches are the next one's, and the others' the one before's
  const all = seasonsIn(two, matches);
  const first = deleted(two, 's0');
  assert.deepEqual(first.map((s) => [s.id, s.from]), [['s1', 0], ['s2', two[2].from]]);
  assert.equal(seasonsIn(first, matches)[1].matches.length, all[1].matches.length + all[2].matches.length);
  assert.deepEqual(['s2', 's1', 's0'].map((id) => takesOver(all, id).id), ['s1', 's0', 's1']);
  assert.equal(takesOver(seasonsIn(back, matches), 's2'), null);
  assert.deepEqual(readSeasons(JSON.parse(JSON.stringify(two))), two);
});

test('called by the time of year, and by the year where that is taken', () => {
  assert.equal(nameFor(at(2026, 10, 5)), 'Autumn 2026');
  assert.equal(nameFor(at(2026, 12, 25)), 'Winter 2026–27');
  assert.equal(nameFor(at(2027, 2, 25)), 'Winter 2026–27');
  assert.equal(nameFor(at(2027, 3, 1)), 'Spring 2027');
  assert.equal(nameFor(at(2026, 12, 25), { south: true }), 'Summer 2026–27');
  assert.equal(nameFor(at(2026, 7, 1), { south: true }), 'Winter 2026');
  // a week in December closed on New Year's Day, and the one begun then
  assert.deepEqual(started([], [{ id: new Date(at(2026, 12, 25)).toISOString() }], { from: at(2027, 1, 1) }).map((s) => s.name), ['Winter 2026–27', '2027']);
  assert.equal(nameFor(at(2026, 10, 20), { taken: ['Autumn 2026'] }), 'Winter 2026–27');
  assert.equal(nameFor(at(2026, 1, 3), { to: at(2026, 12, 20) }), '2026');
  assert.equal(nameFor(at(2026, 5, 3), { to: at(2027, 2, 20) }), '2026–27');
  assert.deepEqual(['Europe/London', 'America/Sao_Paulo', 'Australia/Sydney', 'America/New_York', undefined].map(inSouth), [false, true, true, false, false]);
});

test('the days one could begin with: none the season being played began on or before, nor the first of all', () => {
  const days = daysToStart(matches, []);
  assert.ok(days.length && days.length <= 5);
  assert.ok(days.every((d, i) => !i || d.from < days[i - 1].from));
  const first = new Date(matches[matches.length - 1].id).getTime();
  assert.ok(days.every((d) => d.from > first));
  const starts = started([], matches, { from: days[1].from });
  assert.deepEqual(daysToStart(matches, starts).map((d) => d.from), [days[0].from]);
});
