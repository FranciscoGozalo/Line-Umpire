import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { endMatch, give, isOver, readMatch, startMatch } from '../../src/core/match.js';
import { playedOut } from '../../src/core/sample.js';
import link from '../netlify/functions/link.mjs';
import { answer } from '../server/api.js';
import { GUARD } from '../shared/guard.js';
import { SITE, authenticator, startDatabase, visitor } from './support.mjs';

let db;
before(async () => { db = await startDatabase(); });
after(() => db.close());
const q = async (text, v) => (await db.query(text, v)).rows;
const played = (at, a = 'Morag', b = 'Sam', seed = 36, more = {}) => playedOut({ at, players: [[a, ''], [b, '']], seed, edge: 0.02, final: 'tiebreak', shots: true, ...more });
const DAY = (n) => `2026-12-${String(n).padStart(2, '0')}T10:32:00.000Z`;

test('an account is a name and a passkey; signed in with it again, it is the same one', async () => {
  const morag = visitor(answer);
  assert.equal((await morag.ask('GET', '/api/me')).status, 401);
  const joined = await morag.join('  Morag ');
  assert.equal(joined.status, 200);
  assert.equal(joined.name, 'Morag');
  assert.equal(joined.token, undefined, 'a page is never told what its sign-in is');
  assert.match(joined.set, /HttpOnly; SameSite=Lax/);
  assert.equal((await morag.ask('GET', '/api/me')).name, 'Morag');
  await morag.ask('POST', '/api/sign-out', {});
  assert.equal((await morag.ask('GET', '/api/me')).status, 401);
  assert.equal((await morag.signIn()).name, 'Morag');
  assert.equal((await q('SELECT count(*)::int n FROM accounts WHERE name = $1', ['Morag']))[0].n, 1);
  assert.equal((await visitor(answer).join('   ')).status, 400);
});

test('a passkey answers only what it was asked, once, and here', async () => {
  const x = visitor(answer);
  const asked = await x.ask('POST', '/api/passkey', { new: true, name: 'Ada' });
  const passkey = x.key.make(asked);
  assert.equal((await x.ask('POST', '/api/join', { name: 'Ada', passkey: x.key.make(asked, 'https://elsewhere.example') })).status, 400);
  assert.equal((await x.ask('POST', '/api/join', { name: 'Ada', passkey })).status, 400, 'the question was spent on the try before');
  assert.equal((await x.join('Ada')).status, 200);
  // another key's signature over a passkey's name, a question made for a new account, and one never asked
  const o = await x.ask('POST', '/api/passkey', {});
  const other = authenticator().sign(o);
  assert.equal((await x.ask('POST', '/api/sign-in', { passkey: { ...other, id: x.key.id, rawId: x.key.id } })).status, 400);
  const fresh = await x.ask('POST', '/api/passkey', { new: true, name: 'Ada' });
  assert.equal((await x.ask('POST', '/api/sign-in', { passkey: x.key.sign({ challenge: fresh.challenge, rpId: 'umpire.example' }) })).status, 400);
  assert.equal((await x.ask('POST', '/api/sign-in', { passkey: x.key.sign({ challenge: 'bWFkZSB1cA', rpId: 'umpire.example' }) })).status, 400);
  assert.equal((await visitor(answer).signIn()).status, 404);
  for (const passkeyOf of [null, {}, 'x', { id: x.key.id }]) assert.ok([400, 404].includes((await x.ask('POST', '/api/sign-in', { passkey: passkeyOf })).status));
});

test('another site’s page can’t act for whoever is signed in', async () => {
  const x = visitor(answer);
  await x.join('Isla');
  assert.equal((await x.ask('DELETE', '/api/me', {}, { origin: 'https://elsewhere.example' })).status, 403);
  assert.equal((await x.ask('GET', '/api/me')).name, 'Isla');
});

test('matches are kept without anything Apple Watch measured, and are nobody else’s', async () => {
  const x = visitor(answer, { app: true });
  assert.ok((await x.join('Morag')).token, 'the app is given its sign-in, to keep on iPhone');
  const m = { ...played(DAY(20)), body: { kcal: 611, heart: 142, peak: 171, metres: 4200 }, secret: 'heart 142' };
  m.pulse = [...m.won].map(() => 142);
  m.beats = '8e'.repeat(700); // the whole of it: 142 all through
  assert.equal(readMatch(m).beats, m.beats, 'as Apple Watch sends it to iPhone');
  const put = await x.ask('PUT', '/api/matches', { matches: [m, { id: 'x' }, null, { ...m, id: DAY(19), won: '01' }] });
  assert.deepEqual(put.taken, [m.id], 'one not over, and what isn’t a match, are left out');
  const [row] = await q('SELECT data FROM matches WHERE id = $1', [m.id]);
  assert.ok(!/142|611|4200|171|8e8e/.test(JSON.stringify({ ...row.data, won: '', when: [], faults: '', shots: '', at: 0 })));
  assert.ok(!('beats' in row.data));
  const got = await x.ask('GET', '/api/matches');
  assert.equal(got.matches.length, 1);
  assert.equal(got.matches[0].won, m.won);
  assert.equal(got.matches[0].body, null);
  assert.deepEqual(got.matches[0].pulse, []);
  const y = visitor(answer);
  await y.join('Sam');
  assert.deepEqual((await y.ask('GET', '/api/matches')).matches, []);
  assert.equal((await y.ask('POST', '/api/links', { match: m.id })).status, 404);
  assert.equal((await visitor(answer).ask('GET', '/api/matches')).status, 401);
});

test('an iPhone hears only of what has changed, the newer copy stays, and one deleted doesn’t come back', async () => {
  const x = visitor(answer, { app: true });
  await x.join('Morag');
  const [a, b] = [played(DAY(1)), played(DAY(2), 'Morag', 'Isla', 40)];
  await x.ask('PUT', '/api/matches', { matches: [a, b, a] });
  const first = await x.ask('GET', '/api/matches');
  assert.deepEqual(first.matches.map((m) => m.id), [b.id, a.id]);
  assert.deepEqual((await x.ask('GET', `/api/matches?since=${first.rev}`)).matches, []);
  // a name put right, in the same match
  const named = { ...a, setup: { ...a.setup, players: [['Morag', ''], ['Samuel', '']] } };
  await x.ask('PUT', '/api/matches', { matches: [named] });
  let now = await x.ask('GET', `/api/matches?since=${first.rev}`);
  assert.deepEqual(now.matches.map((m) => m.setup.players[1][0]), ['Samuel']);
  await x.ask('PUT', '/api/matches', { matches: [{ ...a, rev: Math.max(1, a.rev - 1), at: a.at - 1 }] });
  assert.equal((await x.ask('GET', '/api/matches')).matches.find((m) => m.id === a.id).setup.players[1][0], 'Samuel', 'an older copy changes nothing');
  const { rev } = await x.ask('GET', '/api/matches');
  await x.ask('PUT', '/api/matches', { gone: [b.id] });
  now = await x.ask('GET', `/api/matches?since=${rev}`);
  assert.deepEqual([now.matches, now.gone], [[], [b.id]]);
  await x.ask('PUT', '/api/matches', { matches: [b] });
  assert.deepEqual((await x.ask('GET', '/api/matches')).matches.map((m) => m.id), [a.id]);
  assert.equal((await q('SELECT data FROM matches WHERE id = $1 AND gone', [b.id]))[0].data, null, 'what was deleted is erased');
});

test('a link names whoever played by the first name and an initial, unless it is asked for another way', async () => {
  const x = visitor(answer);
  await x.join('Morag');
  const a = played(DAY(5), 'Morag Isobel Dunbar', 'Sam Lennox');
  await x.ask('PUT', '/api/matches', { matches: [a] });
  const { link } = await x.ask('POST', '/api/links', { match: a.id });
  const anyone = visitor(answer);
  const seen = await anyone.ask('GET', `/api/shared/${link}`);
  assert.deepEqual(seen.match.setup.players, [['Morag D.', ''], ['Sam L.', '']]);
  assert.equal(seen.match.setup.asIs, true, 'its names stand as they are');
  assert.ok(!JSON.stringify(seen).includes('Dunbar'), 'the whole name is nowhere in what a link is given');
  await x.ask('POST', '/api/links', { match: a.id, names: 'full' });
  const full = await anyone.ask('GET', `/api/shared/${link}?at=${seen.mark}`);
  assert.deepEqual(full.match.setup.players, [['Morag Isobel Dunbar', ''], ['Sam Lennox', '']]);
  await x.ask('POST', '/api/links', { match: a.id, names: 'initials' });
  assert.deepEqual((await anyone.ask('GET', `/api/shared/${link}`)).match.setup.players, [['MID', ''], ['SL', '']]);
  // an app from before there were three ways has a switch alone
  await x.ask('POST', '/api/links', { match: a.id, initials: false });
  assert.deepEqual((await anyone.ask('GET', `/api/shared/${link}`)).match.setup.players, [['Morag D.', ''], ['Sam L.', '']]);
  const mine = (await x.ask('GET', '/api/matches')).matches.find((m) => m.id === a.id);
  assert.deepEqual([mine.setup.players, mine.names, mine.initials], [[['Morag Isobel Dunbar', ''], ['Sam Lennox', '']], 'initial', false], 'whose match it is keeps it whole');
  // whoever keeps it from the link has what the link showed, as their own record of it
  const sam = visitor(answer);
  await sam.join('Sam');
  await sam.ask('POST', '/api/keep', { token: link, side: 1, i: 0 });
  const [kept] = (await sam.ask('GET', '/api/matches')).matches;
  assert.deepEqual([kept.setup.players, kept.setup.asIs], [[['Sam L.', ''], ['Morag D.', '']], undefined]);
});

test('a link shows one match to anyone, until it is stopped or the match deleted', async () => {
  const x = visitor(answer);
  await x.join('Morag');
  const [a, b] = [played(DAY(3)), played(DAY(4))];
  await x.ask('PUT', '/api/matches', { matches: [a, b] });
  const { link } = await x.ask('POST', '/api/links', { match: a.id });
  assert.equal((await x.ask('POST', '/api/links', { match: a.id })).link, link, 'one link to a match');
  assert.equal((await x.ask('GET', '/api/matches')).matches.find((m) => m.id === a.id).link, link);
  const anyone = visitor(answer);
  const seen = await anyone.ask('GET', `/api/shared/${link}`);
  assert.equal(seen.match.id, a.id);
  assert.deepEqual([seen.name, seen.has], [null, false]);
  assert.deepEqual(Object.keys(seen).sort(), ['has', 'live', 'mark', 'match', 'name', 'set', 'status', 'words']);
  assert.equal((await anyone.ask('GET', `/api/shared/${link}?at=${seen.mark}`)).same, true);
  // by their initials alone, from then on, and in full again
  assert.equal((await x.ask('POST', '/api/links', { match: a.id, initials: true })).link, link);
  const short = await anyone.ask('GET', `/api/shared/${link}?at=${seen.mark}`);
  assert.deepEqual(short.match.setup.players, [['M', ''], ['S', '']]);
  assert.equal((await x.ask('POST', '/api/links', { match: a.id })).link, link);
  assert.deepEqual((await anyone.ask('GET', `/api/shared/${link}`)).match.setup.players, [['M', ''], ['S', '']], 'asked for again on the website, it stays as it was sent');
  assert.deepEqual((await x.ask('GET', '/api/matches')).matches.find((m) => m.id === a.id).setup.players, [['Morag', ''], ['Sam', '']]);
  await x.ask('POST', '/api/links', { match: a.id, initials: false });
  assert.deepEqual((await anyone.ask('GET', `/api/shared/${link}`)).match.setup.players, [['Morag', ''], ['Sam', '']]);
  await x.ask('DELETE', '/api/links', { match: a.id });
  assert.equal((await anyone.ask('GET', `/api/shared/${link}`)).status, 404);
  const again = (await x.ask('POST', '/api/links', { match: a.id })).link;
  assert.notEqual(again, link, 'a new link after the old one is stopped');
  await x.ask('PUT', '/api/matches', { gone: [a.id] });
  assert.equal((await anyone.ask('GET', `/api/shared/${again}`)).status, 404);
  assert.equal((await anyone.ask('GET', '/api/shared/')).status, 404);
});

test('a match is followed from its link as it is played, and is among the matches once it is over', async () => {
  const [x, y] = [visitor(answer, { app: true }), visitor(answer)];
  await x.join('Morag');
  await y.join('Sam');
  const began = Date.parse(DAY(7));
  const NOW = (n) => began + n * 60000;
  let m = startMatch({ kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 0, format: { sets: 1 } }, began);
  assert.equal((await visitor(answer).ask('PUT', '/api/live', { match: m })).status, 401);
  assert.equal((await x.ask('PUT', '/api/live', { match: { id: 'x' } })).status, 400);
  assert.equal((await x.ask('PUT', '/api/live', { match: m })).status, 200, 'before a point is played');
  const { link } = await x.ask('POST', '/api/links', { match: m.id, initials: false });
  const first = await y.ask('GET', `/api/shared/${link}`);
  assert.deepEqual([first.live, first.match.won], [true, '']);
  m = give(m, 0, {}, NOW(1)).match;
  await x.ask('PUT', '/api/live', { match: { ...m, body: { kcal: 60, heart: 120, peak: 130, metres: 100 }, pulse: [120], beats: '7878' } });
  const then = await y.ask('GET', `/api/shared/${link}?at=${first.mark}`);
  assert.deepEqual([then.live, then.match.won, then.match.body, then.match.pulse, 'beats' in then.match], [true, '0', null, [], false]);
  assert.deepEqual([(await x.ask('GET', '/api/matches')).matches, (await y.ask('POST', '/api/keep', { token: link, side: 1, i: 0 })).status], [[], 409]);
  // ended: kept with the others, at the same address
  m = endMatch(m, NOW(2), 1).match;
  assert.ok(isOver(m));
  await x.ask('PUT', '/api/live', { match: m });
  const last = await y.ask('GET', `/api/shared/${link}?at=${then.mark}`);
  assert.deepEqual([last.live, last.match.retired], [false, 1]);
  assert.deepEqual((await x.ask('GET', '/api/matches')).matches.map((k) => [k.id, k.link]), [[m.id, link]]);
  await y.ask('POST', '/api/keep', { token: link, side: 1, i: 0 });
  assert.equal((await y.ask('GET', '/api/matches')).matches[0].retired, 0, 'Sam retired, seen from Sam’s side');
  await x.ask('PUT', '/api/live', { match: { ...m, ended: null, retired: null } });
  assert.equal((await x.ask('GET', '/api/matches')).matches[0].retired, 1, 'what is over isn’t opened again by what came late');
  assert.equal((await y.ask('PUT', '/api/live', { match: { ...m, ended: null, retired: null, rev: m.rev + 9, at: NOW(9) } })).status, 200);
  assert.equal((await y.ask('GET', '/api/matches')).matches[0].retired, 0, 'nor is one kept from somebody else’s link');
  // but played again, after a match point taken back or one let go of and finished another day, it is followed again, at the same address
  const more = { ...give({ ...m, ended: null, retired: null }, 1, {}, NOW(200)).match };
  assert.ok(more.rev > m.rev && !isOver(more));
  await x.ask('PUT', '/api/live', { match: more });
  const again = await y.ask('GET', `/api/shared/${link}?at=${last.mark}`);
  assert.deepEqual([again.live, again.match.won, again.match.retired], [true, '01', null]);
  assert.deepEqual((await x.ask('GET', '/api/matches')).matches, []);
  m = endMatch(more, NOW(201), 1).match;
  await x.ask('PUT', '/api/live', { match: m });
  assert.deepEqual([(await y.ask('GET', `/api/shared/${link}`)).live, (await x.ask('GET', '/api/matches')).matches.map((k) => [k.id, k.won, k.link])], [false, [[m.id, '01', link]]]);
  // Sam's was kept before that: it isn't said to be theirs until they keep it as it ended
  assert.equal((await y.ask('GET', `/api/shared/${link}`)).has, false);
  await y.ask('POST', '/api/keep', { token: link, side: 1, i: 0 });
  assert.equal((await y.ask('GET', `/api/shared/${link}`)).has, true);
  assert.deepEqual((await y.ask('GET', '/api/matches')).matches.map((k) => [k.id, k.won, k.kept]), [[m.id, '10', true]], 'the one match, whole, from Sam’s side');
  assert.equal((await x.ask('GET', `/api/shared/${link}`)).has, true, 'whoever scored it has it whatever its state');
  // one that was never finished goes as the next begins, and its link with it
  const [a, b] = [DAY(8), DAY(9)].map((at) => startMatch(m.setup, Date.parse(at)));
  await x.ask('PUT', '/api/live', { match: a });
  const old = (await x.ask('POST', '/api/links', { match: a.id })).link;
  await x.ask('PUT', '/api/live', { match: b });
  assert.equal((await y.ask('GET', `/api/shared/${old}`)).status, 404);
  assert.equal((await y.ask('GET', `/api/shared/${link}`)).status, 200);
  await x.ask('PUT', '/api/matches', { matches: [], gone: [b.id] });
  assert.equal((await q('SELECT count(*)::int n FROM matches WHERE live'))[0].n, 0);
});

test('what Apple’s model writes of a match as it is played goes with it to whoever follows it, and is gone once it is over', async () => {
  const [x, y] = [visitor(answer, { app: true }), visitor(answer)];
  await x.join('Morag');
  const began = Date.parse(DAY(12));
  let m = startMatch({ kind: 'singles', players: [['Morag', ''], ['Ewan', '']], server: 0, format: { sets: 1 } }, began);
  for (let i = 0; i < 4; i++) m = give(m, 0, {}, began + i * 9000 + 60000).match;
  const lines = ['{0} holds to love for a 1–0 lead.', null, '{1} serves next, and a hold would make it 1–1.'];
  const send = (words) => x.ask('PUT', '/api/live', { match: m, words });
  await send(undefined);
  const { link } = await x.ask('POST', '/api/links', { match: m.id });
  const see = (at = '') => y.ask('GET', `/api/shared/${link}?at=${at}`);
  const first = await see();
  assert.equal(first.words, null, 'an app from before sends none');
  // the page hears that they are on their way, and then of them, though not a point has been played
  await send({ game: 4, writing: true, lines, name: 'Morag' });
  const soon = await see(first.mark);
  assert.deepEqual(soon.words, { game: 4, writing: true });
  await send({ game: 4, lines });
  const then = await see(soon.mark);
  assert.deepEqual([then.words, then.match.won, 'words' in then.match], [{ game: 4, lines }, '0000', false]);
  assert.deepEqual((await see(then.mark)).same, true);
  // only what they should be: three short lines of plain text, of a game that has been played
  for (const no of ['Morag leads', { game: 4 }, { game: 9, lines }, { game: 0, writing: true }, { game: '4', lines }, { game: 4, lines: lines.slice(1) }, { game: 4, lines: ['<b>x</b>', 7, 'x'.repeat(241)] }]) {
    await send(no);
    assert.equal((await see()).words, null, JSON.stringify(no).slice(0, 80));
  }
  await send({ game: 4, lines: ['<img src=x>', lines[0], '  '] });
  assert.deepEqual((await see()).words, { game: 4, lines: [null, lines[0], null] });
  // over, they are nowhere: not at the link, not among the matches, not in what is kept
  await x.ask('PUT', '/api/live', { match: endMatch(m, began + 999999, 1).match, words: { game: 4, lines } });
  assert.deepEqual([(await see()).live, (await see()).words], [false, null]);
  assert.equal((await q("SELECT count(*)::int n FROM matches WHERE data ? 'words'"))[0].n, 0);
  assert.equal(JSON.stringify((await x.ask('GET', '/api/matches')).matches).includes('would make'), false);
});

test('an opponent keeps the match from the link, on their own side of it, and it stays theirs', async () => {
  const [x, y] = [visitor(answer), visitor(answer)];
  await x.join('Morag');
  await y.join('Sam');
  const m = played(DAY(5));
  await x.ask('PUT', '/api/matches', { matches: [m] });
  const { link } = await x.ask('POST', '/api/links', { match: m.id });
  assert.equal((await visitor(answer).ask('POST', '/api/keep', { token: link, side: 1, i: 0 })).status, 401);
  assert.equal((await x.ask('POST', '/api/keep', { token: link, side: 1, i: 0 })).status, 409);
  assert.equal((await y.ask('POST', '/api/keep', { token: link, side: 0, i: 0 })).status, 400, 'nobody is whoever scored it');
  assert.equal((await y.ask('POST', '/api/keep', { token: link, side: 1, i: 1 })).status, 400);
  assert.equal((await y.ask('POST', '/api/keep', { token: link, side: 1, i: 0 })).match, m.id);
  const [mine] = (await y.ask('GET', '/api/matches')).matches;
  assert.deepEqual([mine.setup.players[0][0], mine.kept, mine.link], ['Sam', true, null]);
  assert.equal((await y.ask('GET', `/api/shared/${link}`)).has, true);
  // Sam's iPhone can't write over it, and Morag deleting everything leaves it with Sam
  await y.ask('PUT', '/api/matches', { matches: [{ ...m, rev: 99, at: Date.now() }] });
  await x.ask('DELETE', '/api/me', {});
  assert.equal((await x.ask('GET', '/api/me')).status, 401);
  assert.equal((await y.ask('GET', '/api/matches')).matches[0].setup.players[0][0], 'Sam');
  assert.equal((await visitor(answer).ask('GET', `/api/shared/${link}`)).status, 404);
  // taken off, and kept again from another link
  await y.ask('PUT', '/api/matches', { gone: [m.id] });
  assert.deepEqual((await y.ask('GET', '/api/matches')).matches, []);
});

test('a deleted account leaves nothing behind', async () => {
  const x = visitor(answer);
  await x.join('Gone');
  const [{ id }] = await q("SELECT id FROM accounts WHERE name = 'Gone'");
  await x.ask('PUT', '/api/matches', { matches: [played(DAY(6))] });
  await x.ask('POST', '/api/links', { match: DAY(6) });
  await x.ask('DELETE', '/api/me', {});
  for (const t of ['passkeys', 'sessions', 'matches', 'links']) assert.equal((await q(`SELECT count(*)::int n FROM ${t} WHERE account_id = $1`, [id]))[0].n, 0, t);
  assert.equal((await x.signIn()).status, 404);
});

test('nothing it is sent makes it fail: an address of nothing, words that aren’t JSON, far too much', async () => {
  const say = (method, path, body) => answer(new Request(SITE + path, { method, body })).then((r) => r.status);
  assert.equal(await say('GET', '/api/nothing'), 404);
  assert.equal(await say('GET', '/api/constructor'), 404);
  assert.equal(await say('POST', '/api/join', '{'), 400);
  assert.equal(await say('POST', '/api/join', 'null'), 400);
  assert.equal(await say('POST', '/api/sign-in', 'x'.repeat(2_000_001)), 413);
  const x = visitor(answer);
  await x.join('Many');
  assert.equal((await x.ask('PUT', '/api/matches', { matches: Array(101).fill({}) })).status, 413);
  for (const body of [{ matches: 'x', gone: 7 }, { matches: [[], 7, 'x', { id: DAY(1), won: 5 }], gone: [null, {}] }, []]) assert.equal((await x.ask('PUT', '/api/matches', body)).status, 200);
  assert.equal((await x.ask('GET', '/api/matches?since=-4x')).status, 200);
});

test('what a browser may do is said of what a function answers too: Netlify’s own headers are for the files it serves alone', async () => {
  const [, said] = /for = "\/\*"\n {2}\[headers\.values\]\n((?: {4}.+\n)+)/.exec(readFileSync(new URL('../../netlify.toml', import.meta.url), 'utf8'));
  assert.deepEqual(GUARD, Object.fromEntries([...said.matchAll(/^ {4}([\w-]+) = "(.*)"$/gm)].map(([, name, value]) => [name.toLowerCase(), value])), 'the same words in both places');
  for (const r of [await link(new Request(`${SITE}/m/nobodys`)), await answer(new Request(`${SITE}/api/me`)), await answer(new Request(`${SITE}/api/nothing`))]) {
    for (const [name, value] of Object.entries(GUARD)) assert.equal(r.headers.get(name), value, name);
  }
});
