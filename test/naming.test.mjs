/* How players are named: whole as the record, by the first name in play, and by the first name and an initial on what is shared
   (src/core/naming.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, playNames, setupOf, sideLabels, sideNames, spokenNames, voices } from '../src/core/match.js';
import { NAME_STYLES, allNamedFor, inPlay, namedFor, namesInPlay, nameStyle, sharedNames } from '../src/core/naming.js';
import { playedOut } from '../src/core/sample.js';
import { playerOf } from '../src/core/players.js';
import { reportOf } from '../src/core/report.js';
import { pictureOf } from '../src/core/picture.js';
import { plotOf, named } from '../src/core/story.js';
import { statsOf } from '../src/core/stats.js';
import { inParagraphs, summaryOf } from '../src/core/summary.js';

const LONG = 'Maximiliano Augusto Ferreira Carvalho';
const said = (...names) => namesInPlay([names.slice(0, 2), names.slice(2, 4)].map((p) => [p[0] || '', p[1] || ''])).flat().filter(Boolean);
const shown = (names, style) => names.map((n) => sharedNames(names, style).get(n.toLowerCase()));

test('in play a player goes by the first name', () => {
  assert.deepEqual(said('Morag Dunbar', '', LONG), ['Morag', 'Maximiliano']);
  assert.deepEqual(said('Morag', 'Ewan', 'Priya Shah', 'Callum'), ['Morag', 'Ewan', 'Priya', 'Callum']);
  assert.equal(inPlay(LONG), 'Maximiliano');
  assert.equal(inPlay(''), '');
});

test('two with the same first name take as little of the surname as tells them apart, with no full stop', () => {
  assert.deepEqual(said('Sam Lennox', '', 'Sam Osei'), ['Sam L', 'Sam O']);
  assert.deepEqual(said('Sam Lewis', '', 'Sam Lowe'), ['Sam Le', 'Sam Lo']);
  assert.deepEqual(said('Sam', '', 'Sam Lowe'), ['Sam', 'Sam L']);
  assert.deepEqual(said('sam lee', '', 'Sam Leeds'), ['sam lee', 'Sam Leeds'], 'the surname whole, once nothing shorter does');
  assert.deepEqual(said('Ana Maria Silva', '', 'Ana Paula Silva'), ['Ana Maria Silva', 'Ana Paula Silva'], 'and the whole name where the surname is the same');
  assert.deepEqual(said('Sam Lennox', 'Morag Dunbar', 'Sam Osei', 'Morag'), ['Sam L', 'Morag D', 'Sam O', 'Morag'], 'only those who share it');
  // names kept from a Tennis Broker group already end in a letter and a full stop
  assert.deepEqual(said('Sam Le.', '', 'Sam Lo.'), ['Sam Le', 'Sam Lo']);
  for (const n of said('Sam Lennox', '', 'Sam Osei')) assert.doesNotMatch(n, /\./);
});

test('what is shared names them by the first name and the surname’s initial, in full, or by initials', () => {
  const four = ['Morag Isobel Dunbar', 'Sam', 'Ewan Fraser', LONG];
  assert.deepEqual(shown(four), ['Morag D.', 'Sam', 'Ewan F.', 'Maximiliano C.']);
  assert.deepEqual(shown(four, 'full'), four);
  assert.deepEqual(shown(four, 'initials'), ['MID', 'S', 'EF', 'MAF']);
  assert.deepEqual(shown(['Sam Lewis', 'Sam Lowe', 'Priya Shah']), ['Sam Le.', 'Sam Lo.', 'Priya S.'], 'more of it only for those who would be the same');
  assert.deepEqual(shown(['Morag Dunbar', 'Morag Dunbar']), ['Morag D.', 'Morag D.'], 'the same person twice is one name');
  assert.deepEqual(NAME_STYLES.map((s) => s.id), ['initial', 'full', 'initials']);
  assert.deepEqual([nameStyle('full'), nameStyle(true), nameStyle(undefined)], ['full', 'initial', 'initial']);
});

test('a setup keeps the whole names, and everything said of a side is said by the names in play', () => {
  const setup = setupOf({ kind: 'doubles', players: [[`  ${LONG} `, 'Sam Lennox'], ['Sam Osei', 'Priya']] });
  assert.deepEqual(setup.players, [[LONG, 'Sam Lennox'], ['Sam Osei', 'Priya']]);
  assert.deepEqual(playNames(setup), [['Maximiliano', 'Sam L'], ['Sam O', 'Priya']]);
  assert.deepEqual(sideNames(setup), ['Maximiliano & Sam L', 'Sam O & Priya']);
  assert.deepEqual(spokenNames(setup), ['Maximiliano and Sam L', 'Sam O and Priya']);
  assert.deepEqual(sideLabels(setupOf({ players: [[LONG, ''], ['', '']] })), ['Maximiliano', 'Them']);
  assert.deepEqual(voices(setup).slice(2), ['Maximiliano', 'Sam L', 'Sam O', 'Priya']);
  // a name is whole up to sixty letters, which is nobody's
  assert.equal(cleanName('Maria da Conceição de Albuquerque Figueiredo e Vasconcelos'), 'Maria da Conceição de Albuquerque Figueiredo e Vasconcelos');
  assert.equal(cleanName('x'.repeat(80)).length, 60);
});

test('a match as it is shared has its names as they stand, and is not named again', () => {
  const m = playedOut({ at: '2026-12-20T10:00:00.000Z', players: [[LONG, ''], ['Sam Lennox', '']], seed: 5 });
  const s = namedFor(m);
  assert.deepEqual([s.setup.players, s.setup.asIs], [[['Maximiliano C.', ''], ['Sam L.', '']], true]);
  assert.deepEqual(sideLabels(s.setup), ['Maximiliano C.', 'Sam L.']);
  assert.equal(namedFor(s, 'initials'), s);
  assert.equal(setupOf(s.setup).asIs, true);
  assert.equal(setupOf(m.setup).asIs, undefined);
  assert.deepEqual(m.setup.players, [[LONG, ''], ['Sam Lennox', '']], 'the match itself is as it was');
  assert.deepEqual(namedFor(m, 'full').setup.players, m.setup.players);
  assert.deepEqual(namedFor(m, 'initials').setup.players, [['MAF', ''], ['SL', '']]);
  const [a, b] = allNamedFor([m, playedOut({ at: '2026-12-21T10:00:00.000Z', players: [[LONG, ''], ['Sam Lowe', '']], seed: 6 })]);
  assert.deepEqual([a.setup.players[1][0], b.setup.players[1][0]], ['Sam Le.', 'Sam Lo.'], 'one person one name over a year of matches');
});

test('nobody’s whole name is in what is shared, and nothing of a long one is cut', () => {
  const m = playedOut({ at: '2026-12-20T10:00:00.000Z', players: [[LONG, 'Morag Isobel Dunbar'], ['Alexandrina Margarida Oliveira Castelo', 'Sam Lennox']], seed: 9 });
  const s = namedFor(m);
  const made = JSON.stringify([reportOf(s, { day: 'Sat 20 Dec 2026', time: '10:32', paragraphs: inParagraphs(summaryOf(s)) }), pictureOf(s, statsOf(s), { day: 'Sat 20 Dec 2026' })]);
  for (const part of ['Augusto', 'Carvalho', 'Isobel', 'Dunbar', 'Margarida', 'Castelo', 'Lennox']) assert.ok(!made.includes(part), part);
  for (const name of ['Maximiliano C.', 'Morag D.', 'Alexandrina C.', 'Sam L.']) assert.ok(made.includes(name), name);
  // the story's sentences have the names in play
  const plot = plotOf(m);
  const line = named('{A} won it. {B} came close.', plot);
  assert.ok(/Maximiliano and Morag|Alexandrina and Sam/.test(line), line);
  assert.doesNotMatch(line, /Augusto|Dunbar|Castelo|Lennox/);
  // and each of four by their own
  assert.deepEqual(playNames(m.setup), [['Maximiliano', 'Morag'], ['Alexandrina', 'Sam']]);
});

test('a player’s page finds their matches by the whole name', () => {
  const m = playedOut({ at: '2026-12-20T10:00:00.000Z', players: [[LONG, ''], ['Sam Lennox', '']], seed: 5 });
  const p = playerOf([m], LONG.toUpperCase());
  assert.equal(p.name, LONG);
  assert.equal(p.matches.length, 1);
  assert.equal(playerOf([m], 'Maximiliano'), null, 'the first name alone is somebody else');
});
