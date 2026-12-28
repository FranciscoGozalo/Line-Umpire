// The players of your groups in The Tennis Broker (src/core/groups.js): what is taken in, what they are called here, and
// how they are said.
import assert from 'node:assert/strict';
import test from 'node:test';
import { inOrder, keptAs, linked, readGroups, readLinks, readSayings, saidAs, withSaying } from '../src/core/groups.js';
import { linesWith } from '../src/core/ahead.js';
import { saidOf } from '../src/core/lines.js';

const of = (names, me = null) => ({ ref: 'g', name: 'Thursday Tennis', me, players: names.map((name, i) => ({ id: i + 1, name, say: null })) });

test('a group’s answer is read, whatever is in it', () => {
  assert.deepEqual(readGroups([{ ref: 'a', name: ' Thursday  Tennis ', me: 2, players: [{ id: 1, name: 'Priya Shah', say: 'Pree-ya Shah' }, { id: 2, name: 'Ewan' }, { id: 2, name: 'Ewan again' }, { id: 'x', name: 'No' }, { id: 3, name: ' ' }, null] }]),
    [{ ref: 'a', name: 'Thursday Tennis', me: 2, players: [{ id: 1, name: 'Priya Shah', say: 'Pree-ya Shah' }, { id: 2, name: 'Ewan', say: null }] }]);
  assert.deepEqual(readGroups([{ ref: 'a', me: 9 }, { name: 'no ref' }, 4]), [{ ref: 'a', name: 'Unnamed Group', me: null, players: [] }]);
  for (const odd of [null, undefined, {}, 'x']) assert.deepEqual(readGroups(odd), []);
});

test('you are first in your own group, the rest as they came', () => {
  assert.deepEqual(inOrder(of(['Ailsa', 'Morag', 'Priya'], 2)).map((p) => p.name), ['Morag', 'Ailsa', 'Priya']);
  assert.deepEqual(inOrder(of(['Ailsa', 'Morag'])).map((p) => p.name), ['Ailsa', 'Morag']);
});

test('somebody picked goes by their first name, and by more of it only where two would be the same', () => {
  const group = of(['Priya Shah', 'Sam Lewis', 'Sam Lowe', 'Sam Reid', 'Lucas van der Berg', 'M.D.', 'Alexandrina-Georgiana Featherstonehaugh']);
  const as = (full, people = [], links = {}) => keptAs(full, { people, links, group });
  assert.equal(as('Priya Shah'), 'Priya');
  assert.equal(as('Priya Shah', ['priya']), 'priya', 'typed here before: the same person');
  assert.equal(as('Sam Reid'), 'Sam R.', 'one of three');
  assert.equal(as('Sam Lewis'), 'Sam Le.');
  assert.equal(as('Sam Lowe'), 'Sam Lo.');
  assert.equal(as('Sam Reid', ['Sam']), 'Sam R.', 'a Sam typed here could be any of them');
  assert.equal(as('Lucas van der Berg'), 'Lucas');
  assert.equal(as('Lucas van der Berg', ['Lucas'], { lucas: { full: 'Lucas Hill', say: null } }), 'Lucas B.', 'another group’s Lucas');
  assert.equal(as('M.D.'), 'M.D.');
  assert.equal(as('Alexandrina-Georgiana Featherstonehaugh'), 'Alexandrina-Georgiana', 'a long first name is kept whole');
  // the same again, from any group: who they already are here
  assert.equal(as('Sam Reid', ['Sam R.', 'Priya'], { 'sam r.': { full: 'sam reid', say: null } }), 'Sam R.');
});

test('two with one name in full are still two', () => {
  const group = of(['Kim', 'Kim']);
  assert.equal(keptAs('Kim', { people: [], links: {}, group }), 'Kim');
  assert.equal(keptAs('Ana Lee', { people: ['Ana', 'Ana L.', 'Ana Le.', 'Ana Lee'], links: { ana: { full: 'Ana Roy', say: null }, 'ana lee': { full: 'Ana Leeds', say: null } }, group: of(['Ana Lee']) }), 'Ana Lee 2');
});

test('who is who is kept for as long as they are', () => {
  const links = linked({ old: { full: 'Old Friend', say: null }, sam: { full: 'Sam Hill', say: null } }, ['Sam'], 'Priya', { name: 'Priya Shah', say: 'Pree-ya Shah' });
  assert.deepEqual(links, { sam: { full: 'Sam Hill', say: null }, priya: { full: 'Priya Shah', say: 'Pree-ya Shah' } });
  assert.deepEqual(readLinks(JSON.parse(JSON.stringify(links))), links);
  for (const odd of [null, [], 'x', { a: 1, b: { full: '' } }]) assert.deepEqual(readLinks(odd), {});
});

test('a name is recorded as it is said, under the name it is kept by', () => {
  const links = { priya: { full: 'Priya Shah', say: 'Pree-ya Shah' }, 'sam l.': { full: 'Sam Lewis', say: null }, 'jo r.': { full: 'Jo Reid', say: 'Joe Reed' }, xi: { full: 'Xi Chen', say: 'Shee' }, ewan: { full: 'Ewan Ross', say: null } };
  assert.equal(saidAs('Priya', links), 'Pree-ya');
  assert.equal(saidAs('Sam L.', links), 'Sam Lewis');
  assert.equal(saidAs('Jo R.', links), 'Joe Reed');
  assert.equal(saidAs('Xi', links), 'Shee');
  assert.equal(saidAs('Ewan and Sam L.', links), 'Ewan and Sam Lewis');
  assert.equal(saidAs('Morag', links), 'Morag');
  assert.equal(saidOf(linesWith('Priya')[0], () => 'Pree-ya'), 'Game, Pree-ya.');
  assert.equal(linesWith('Priya')[0].words, 'Game, Priya.', 'known by the name as it is written');
});

test('Say It As: a name typed the way it sounds is what the voice is asked for', () => {
  const links = { priya: { full: 'Priya Shah', say: 'Pree-ya Shah' }, 'sam l.': { full: 'Sam Lewis', say: null } };
  let sayings = withSaying({}, 'Siobhan', '  Shiv-awn ');
  assert.deepEqual(sayings, { siobhan: 'Shiv-awn' });
  assert.equal(saidAs('Siobhan', links, sayings), 'Shiv-awn');
  assert.equal(saidAs('Morag and Siobhan', links, sayings), 'Morag and Shiv-awn', 'in a pair too');
  assert.equal(saidOf(linesWith('Siobhan')[0], (n) => saidAs(n, links, sayings)), 'Game, Shiv-awn.');
  assert.equal(linesWith('Siobhan')[0].words, 'Game, Siobhan.', 'and its recording is still known by the name as it is written');
  // what is typed here comes before what The Tennis Broker has, for a name with an initial as well
  sayings = withSaying(withSaying(sayings, 'Priya', 'Pree-yah'), 'Sam L.', 'Sam Loo-iss');
  assert.equal(saidAs('Priya', links, sayings), 'Pree-yah');
  assert.equal(saidAs('Sam L.', links, sayings), 'Sam Loo-iss');
  assert.equal(saidAs('Priya', links), 'Pree-ya', 'without it, as before');
  // typed as it is written, or not at all, it is said as it is written again
  assert.deepEqual(withSaying(sayings, 'Siobhan', 'siobhan'), { priya: 'Pree-yah', 'sam l.': 'Sam Loo-iss' });
  assert.deepEqual(withSaying({ siobhan: 'Shiv-awn' }, 'Siobhan', ''), {});
  // nothing the voice would take for a direction, and nothing longer than a name
  assert.deepEqual(withSaying({}, 'Ana', '[shouting] <b>Ah-na</b>'), { ana: 'shouting b Ah-na /b' });
  assert.equal(withSaying({}, 'Ana', 'a'.repeat(90)).ana.length, 40);
  assert.deepEqual(readSayings(JSON.parse(JSON.stringify(sayings))), sayings);
  assert.deepEqual(readSayings({ Ana: ' Ah-na ', b: '', c: 3, '': 'x' }), { ana: 'Ah-na' });
  for (const odd of [null, [], 'x', 4]) assert.deepEqual(readSayings(odd), {});
});
