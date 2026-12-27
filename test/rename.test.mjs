// A player's name edited on iPhone (src/core/rename.js): everywhere it stands, and a match the Watch still has under the old one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { give, startMatch } from '../src/core/match.js';
import { asNamed, inWords, playedIn, playingNow, readRenames, renamed, renaming } from '../src/core/rename.js';
import { readLinks, saidAs } from '../src/core/groups.js';
import { takeIn } from '../src/core/state.js';

const T = Date.parse('2026-12-20T10:00:00.000Z');
const HOUR = 3600000;
const singles = (a, b, at) => startMatch({ kind: 'singles', players: [[a, ''], [b, '']], server: 0, format: { sets: 1 } }, at);
const doubles = (at) => startMatch({ kind: 'doubles', players: [['Morag', 'Sam'], ['Isla', 'Callum']], server: 0, format: { sets: 1 } }, at);
const mine = (over = {}) => ({
  match: null, start: null, matches: [singles('Morag', 'Sam', T), doubles(T + HOUR)], people: ['Morag', 'Sam', 'Isla', 'Callum', 'Moragh'],
  links: { sam: { full: 'Sam Fraser', say: 'Sammy' } }, dropped: [], renames: [], setup: { kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 0 }, ...over,
});
const names = (m) => m.setup.players;

test('what a name typed would do', () => {
  const all = mine();
  assert.deepEqual(renaming(all, 'Sam', '  '), { state: 'none', to: '' });
  assert.equal(renaming(all, 'Sam', 'Sam').state, 'same');
  assert.deepEqual(renaming(all, 'Sam', 'SAM'), { state: 'new', to: 'SAM' });
  assert.deepEqual(renaming(all, 'Sam', ' Samuel '), { state: 'new', to: 'Samuel' });
  assert.deepEqual(renaming(all, 'Morag', 'moragh'), { state: 'one', to: 'Moragh' });
  assert.equal(renaming(all, 'Morag', 'sam').state, 'two'); // they played each other
  assert.equal(renaming(all, 'Isla', 'Callum').state, 'two'); // and these on one side
  // nobody keeps them any more, but they have played
  assert.deepEqual(renaming(mine({ people: ['Moragh'] }), 'Moragh', 'morag'), { state: 'one', to: 'Morag' });
  // the match on the courts, and the one on its way to the Watch
  assert.equal(renaming(mine({ match: singles('Moragh', 'Morag', T) }), 'Moragh', 'Morag').state, 'two');
  assert.equal(renaming(mine({ start: singles('Moragh', 'Morag', T) }), 'Moragh', 'Morag').state, 'two');
});

test('a new name is everywhere the old one was, and nothing else is touched', () => {
  const before = mine({ match: singles('Sam', 'Isla', T + 2 * HOUR), start: null });
  const kept = JSON.stringify(before);
  const after = renamed(before, 'Sam', 'Samuel', T + 3 * HOUR);
  assert.equal(JSON.stringify(before), kept);
  assert.deepEqual(after.people, ['Morag', 'Samuel', 'Isla', 'Callum', 'Moragh']);
  assert.deepEqual(after.matches.map(names), [[['Morag', ''], ['Samuel', '']], [['Morag', 'Samuel'], ['Isla', 'Callum']]]);
  assert.deepEqual(names(after.match), [['Samuel', ''], ['Isla', '']]);
  assert.deepEqual(after.setup.players, [['Morag', ''], ['Samuel', '']]);
  assert.deepEqual(after.matches.map((m) => [m.id, m.won, m.rev]), before.matches.map((m) => [m.id, m.won, m.rev]));
  assert.deepEqual(after.dropped, ['Sam']);
  assert.deepEqual(after.renames, [{ from: 'Sam', to: 'Samuel', at: T + 3 * HOUR }]);
  // back again: the name isn't one of those taken off any more
  const back = renamed(after, 'Samuel', 'Sam', T + 4 * HOUR);
  assert.deepEqual(back.dropped, ['Samuel']);
  assert.deepEqual(back.people, before.people);
});

test('who they are in The Tennis Broker is still known, and they are said as they are now written', () => {
  const after = renamed(mine(), 'Sam', 'Samuel', T);
  assert.deepEqual(after.links, { samuel: { full: 'Sam Fraser', say: 'Sammy', own: true } });
  assert.deepEqual(readLinks(JSON.parse(JSON.stringify(after.links))), after.links);
  assert.equal(saidAs('Samuel', after.links), 'Samuel');
  assert.equal(saidAs('Sam', mine().links), 'Sammy');
});

test('two that are one have one place in the list, and one seat', () => {
  const all = mine({ setup: { kind: 'singles', players: [['Moragh', ''], ['Morag', '']], server: 0 } });
  const after = renamed(all, 'Moragh', 'Morag', T);
  assert.deepEqual(after.people, ['Sam', 'Isla', 'Callum', 'Morag']);
  assert.deepEqual(after.setup.players, [['', ''], ['Morag', '']]);
  assert.equal(playedIn(after.matches, 'morag').length, 2);
});

test('a match the Watch sends as it had it is given the new name, and one begun since is left as it is', () => {
  const old = singles('Sam', 'Isla', T);
  const renames = [{ from: 'Sam', to: 'Samuel', at: T + HOUR }, { from: 'samuel', to: 'Sammy', at: T + 2 * HOUR }];
  assert.deepEqual(names(asNamed(old, renames)), [['Sammy', ''], ['Isla', '']]);
  assert.deepEqual(names(asNamed(old, renames, T + 2 * HOUR)), names(old)); // it has heard of both
  assert.deepEqual(names(asNamed(singles('Sam', 'Isla', T + 90 * 60000), renames)), [['Sam', ''], ['Isla', '']]); // another Sam
  assert.equal(asNamed(null, renames), null);
  assert.deepEqual(readRenames([...renames, null, { from: '', to: 'A', at: 1 }, { from: 'A', to: 'B' }]), renames);
  assert.deepEqual(readRenames(undefined), []);
});

test('what the Watch says after a change doesn’t bring the old name back', () => {
  const now = T + 2 * HOUR;
  const playing = singles('Sam', 'Isla', now - 600000);
  const base = { ended: null, gone: [], cleared: 0, sound: true, calls: null, says: {}, ...mine({ match: playing }) };
  const after = renamed(base, 'Sam', 'Samuel', now - 1000);
  // a point scored before the Watch had heard of it
  const next = give(playing, 0, [true, true], {}, now).match;
  const heard = takeIn(after, { by: 'watch', match: next, people: ['Sam', 'Isla'], sentAt: now }, now);
  assert.deepEqual(names(heard.match), [['Samuel', ''], ['Isla', '']]);
  assert.equal(heard.match.won.length, 1);
  assert.ok(!heard.people.includes('Sam') && heard.people.includes('Samuel'));
  // and a match it finished while iPhone was away
  const over = takeIn(after, { by: 'watch', finished: base.matches[0] }, now);
  assert.ok(over.matches.every((m) => !names(m).flat().includes('Sam')));
});

test('who is playing now, and a name in words already written', () => {
  assert.equal(playingNow(mine({ match: singles('Sam', 'Isla', T) }), 'sam'), true);
  assert.equal(playingNow(mine(), 'Sam'), false);
  assert.equal(inWords('Sam’s serve. Samantha, Sam and O’Sam; Sam', 'Sam', 'Isla'), 'Isla’s serve. Samantha, Isla and O’Isla; Isla');
  assert.equal(inWords('Ana, Anaïs, Diana', 'Ana', 'Ann'), 'Ann, Anaïs, Diana');
});
