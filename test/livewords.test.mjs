/* The three sentences Apple's model writes of a match followed live (src/core/livewords.js): what it is given and never given, what of its
   writing is used, and what is sent. The slips below are ones small models really made, tried on 30 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { endMatch, give, setScore, startMatch } from '../src/core/match.js';
import { askLive, endedAt, liveBy, readLive } from '../src/core/livewords.js';
import { playedOut } from '../src/core/sample.js';
import { gamesOf, linesAs, soFar, soFarOf } from '../src/core/sofar.js';

const setup = (format = {}, players = [['Morag', ''], ['Ewan', '']]) => ({ kind: players[0][1] ? 'doubles' : 'singles', players, server: 0, format: { sets: 3, final: 'set', ...format } });
const play = (points, s = setup()) => { let m = startMatch(s, 0); for (const c of points.replace(/ /g, '')) m = give(m, Number(c), {}, m.at + 9000).match; return m; };
const games = (who) => [...who].map((g) => g.repeat(4)).join('');
const upTo = (m, n) => ({ ...m, ended: null, retired: null, ...Object.fromEntries(['won', 'when', 'faults', 'shots', 'filled', 'pulse'].map((k) => [k, (m[k] || '').slice(0, n)])), order: '' });
const FORMATS = [{}, { final: 'tiebreak' }, { sets: 1 }, { sets: 1, games: 8 }, { games: 4 }, { deciding: true }];
const each = (use) => {
  for (let i = 0; i < 24; i++) {
    const two = i % 3 === 0;
    const m = playedOut({ at: '2026-12-20T10:00:00.000Z', players: two ? [['Morag', 'Ewan'], ['Priya', 'Callum']] : [['Morag', ''], ['Ewan', '']], seed: 3 + i * 7, edge: [0, 0.05, -0.05][i % 3], format: { sets: 3, ...FORMATS[i % 6] }, order: two ? '00' : '' });
    for (const g of gamesOf(upTo(m, m.won.length - 1))) use(upTo(m, g.ended), two, `match ${i} after ${g.ended}`);
  }
};
const numbered = (lines) => lines.map((l, k) => `${k + 1}. ${l}`).join('\n');
const right = (text, m) => readLive(text, m).map((x) => !x.problems.length);
const read = (line, n, m) => readLive(numbered([0, 1, 2].map((k) => (k === n ? line : 'x'))), m)[n];

test('it is asked once a game has ended, of nobody by name, and of nothing Apple Watch measured', () => {
  assert.equal(askLive(startMatch(setup(), 0)), null);
  assert.equal(askLive(play('001')), null);
  assert.equal(askLive(endMatch(play('0000'), 99999, 1).match), null);
  assert.deepEqual([endedAt(play('001')), endedAt(play('0000 11')), askLive(play('0000 11')).game], [null, 4, 4]);
  assert.equal(askLive(play('0000 11 00')).content, askLive(play('0000')).content, 'the same until the next game ends');
  each((m, two, where) => {
    const { rules, content } = askLive({ ...m, pulse: [...m.won].map(() => 151), body: { kcal: 612, heart: 151, peak: 177, metres: 4321 } });
    assert.doesNotMatch(content, /Morag|Ewan|Priya|Callum|151|612|177|4321|heart|undefined|null|NaN|\{/, where);
    assert.doesNotMatch(rules, /Alder|Birch|Morag|Ewan/);
    for (const line of content.split('\n').filter((l) => l.startsWith('- '))) assert.match(line, /^- [A-Z].*\.$/, `${where}: ${line}`);
    assert.equal(/Alders|Birches/.test(content), two, where);
  });
});

test('what is so is used, whatever the match, and the same said of the other side never is', () => {
  const joined = (list) => numbered(list.map((l) => l.replace(/^A set each: (.*), (.*)$/, 'It is a set each, as $1 and $2').replace(/\.(?= )/, ', and').replace(/, and (The|It|One|Nobody|From)\b/, (_, w) => `, and ${w.toLowerCase()}`)));
  let [fine, wrong] = [0, 0];
  each((m, two, where) => {
    const W = ['Alder', 'Birch'].map((is, i) => ({ is: two ? ['the Alders', 'the Birches'][i] : is, many: two }));
    for (const { line, problems } of readLive(joined(soFarOf(m, W).lines), m)) { fine++; assert.deepEqual(problems.filter((p) => !/another way|too short|names nobody| once: /.test(p)), [], `${where}: ${line}`); }
    for (const { line, problems } of readLive(joined(soFarOf(m, [W[1], W[0]]).lines), m)) if (/\{[01]\}/.test(line)) { wrong++; assert.ok(problems.some((p) => !/another way|too short|names nobody| once: /.test(p)), `${where}: ${line}`); }
  });
  assert.ok(fine > 1000 && wrong > 900, `${fine} ${wrong}`);
});

// Morag won the first set 6–2, and Ewan has just held to lead the second 3–1, with Morag to serve
const M = play(games('001000101011'));
test('each slip a small model made is caught', () => {
  assert.equal(soFar(M).lines[0], 'Ewan holds to love, and leads 3–1.');
  const no = (n, line, why) => { const { problems } = read(line, n, M); assert.ok(problems.length, line); if (why) assert.match(problems.join(' '), why, line); };
  const yes = (n, line) => assert.deepEqual(read(line, n, M).problems, [], line);
  yes(0, 'Birch holds for a 3–1 lead in the second set, with two games in a row.');
  yes(1, 'Alder won the first set 6–2, but Birch now leads the second 3–1.');
  yes(1, 'Alder won the first set 6–2, and Birch leads the second 3–1 with 2 breaks to 1.');
  yes(2, 'Alder serves next, and another break would make it 4–1 to Birch.');
  yes(2, 'Alder serves next, and a hold would make it 3–2.');
  yes(2, 'Alder serves next, and if Birch breaks, it’s 4–1.');
  no(2, 'If Alder wins the next game, it is 3–2 to Birch.', /say who serves/);
  no(2, 'Alder serves next, if Birch breaks, it’s 4–1.', /join the two/);
  no(1, 'Alder won the first set 6–2, Birch leads the second 3–1.', /join the two/);
  no(0, 'Alder holds, and Birch leads the second set 3–1.', /isn’t so of Alder/);
  no(0, 'Birch breaks, and leads the second set 3–1.', /isn’t so of Birch/);
  no(0, 'Birch holds the set, and leads it 3–1.', /isn’t so of Birch/);
  no(0, 'Birch holds, giving Birch a crucial lead of 3–1.', /“crucial”/);
  no(0, 'Birch holds, and leads the second set 4–1.', /4–1 isn’t a score/);
  no(0, 'Birch dominates the second set, and leads 3–1.', /“dominates”/);
  no(1, 'Birch won the first set 6–2, and leads the second set 3–1.', /isn’t so of Birch/);
  no(1, 'Birch won the first 6–2, and Alder the second 3–1.', /isn’t so of/);
  no(1, 'Alder won the first set 6–2, and is hoping to take the second.', /“hoping”/);
  no(1, 'Alder won the first set 6–2, and she is 3–1 down in the second.', /“she”/);
  no(1, 'Alder won the first set 6–2, and Birch has won 8 more break points.', /“more”/);
  no(1, 'Alder has won the match 6–2, with Birch 3–1 up in the second set.');
  no(2, 'Alder serves for the match at 3–1 down in the second set.', /isn’t so of Alder/);
  no(2, 'Birch serves next, and leads 3–1.', /isn’t so of Birch/);
  no(2, 'Alder serves next, and a hold would make it 4–1.', /it isn’t 4–1 if Alder wins/);
  no(2, 'Alder serves next, and a break would make it 3–2.', /it isn’t 3–2 if Birch wins/);
  no(2, 'Alder serves to level the second set.', /isn’t so of Alder/);
  no(2, 'Alder serves next, and if Alder holds, it is 4–1 to Birch.', /it isn’t 4–1 if Alder wins/);
  no(2, 'Alder serves next, and if Birch breaks, it is 4–1 to Alder.', /the score isn’t 4–1 to Alder/);
  no(2, 'Hazel serves next at 3–1 in the second set.', /from the example/);
  no(2, 'Alder serves next! It is 3–1 in the second set.', /one plain sentence/);
  no(0, soFar(M).lines[0].replace('Ewan', 'Birch'), /another way/); // Umpire has that sentence already
});

test('what a hold or a break would win is said only where it would, and of whoever would win it', () => {
  const set = play(games('0010001')); // 5–2 in the first set, and Morag's own serve comes after Ewan's
  const match = play(games('00000000000')); // 6–0 5–0, Ewan to serve
  const no = (m, line, why) => { const { problems } = read(line, 2, m); assert.match(problems.join(' '), why, line); };
  const yes = (m, line) => assert.deepEqual(read(line, 2, m).problems, [], line);
  assert.match(askLive(set).content, /Birch serves to save the first set\.\n- Alder leads the first set 5–2\.\n- A hold makes it 5–3\.\n- A break wins Alder the first set 6–2\./);
  yes(set, 'Birch serves to save the first set, as a break wins Alder it 6–2.');
  yes(set, 'Birch serves to save the first set, and a break would win Alder the set 6–2.');
  no(set, 'Birch serves to save the first set, and a break wins Birch the set 6–2.', /doesn’t win Birch the set/);
  no(set, 'Birch serves to save the first set, and a hold wins Birch the set.', /doesn’t win Birch the set/);
  no(set, 'Birch serves to save the first set, and a break wins Alder the match.', /match/);
  no(set, 'Birch serves for the first set, and a hold makes it 5–3.', /isn’t so of Birch/);
  assert.match(askLive(match).content, /Birch serves to stay in the match\./);
  yes(match, 'Birch serves to stay in the match, and a break wins Alder the match.');
  no(match, 'Birch serves to stay in the match, and a hold wins Birch the match.', /doesn’t win Birch the match/);
  no(match, 'Alder has won the match, and Birch serves next.', /isn’t over/);
});

test('it is said back in the words it was given, and what was right the first time is kept', async () => {
  const asked = [];
  const answers = [
    numbered(['Birch holds, and that is a crucial lead of 3–1.', 'Alder won the first set 6–2, but Birch now leads the second 3–1.', 'Birch serves next.']),
    'Here you are:\n1) Birch holds to love for a 3–1 lead in the second set.\n2) Birch won the first set.\n3) Alder serves next, and a hold would make it 3–2.',
  ];
  const got = await liveBy(M, { here: async (what) => { asked.push(what); return { text: answers[asked.length - 1] }; } });
  assert.deepEqual(got, { game: M.won.length, lines: ['{1} holds to love for a 3–1 lead in the second set.', '{0} won the first set 6–2, but {1} now leads the second 3–1.', '{0} serves next, and a hold would make it 3–2.'] });
  assert.equal(asked.length, 2);
  assert.match(asked[1].content, /Line 1: “crucial”/);
  assert.doesNotMatch(asked[1].content, /Line 2:|\{/);
  assert.deepEqual(linesAs(got.lines, M), ['Ewan holds to love for a 3–1 lead in the second set.', 'Morag won the first set 6–2, but Ewan now leads the second 3–1.', 'Morag serves next, and a hold would make it 3–2.']);
  assert.deepEqual(linesAs([null, '{0} lead.', null], play('0000', setup({}, [['Morag', 'Ewan'], ['Priya', 'Callum']]))), [null, 'Morag and Ewan lead.', null]);
});

test('no answer, a late one, or nothing right in it: Umpire’s own words stand', async () => {
  let n = 0;
  assert.equal(await liveBy(M, { here: async () => { n++; return { state: 'failed' }; } }), null);
  assert.equal(n, 1, 'refused, it isn’t asked again');
  assert.equal(await liveBy(M, { here: async () => { n++; return { text: 'What a match!' }; } }), null);
  assert.equal(n, 4, 'three times at most');
  const some = await liveBy(M, { until: () => false, here: async () => { n++; return { text: numbered(['Wow.', 'Alder won the first set 6–2, but Birch now leads the second 3–1.', 'Wow.']) }; } });
  assert.deepEqual([n, some.lines[0], !!some.lines[1], some.lines[2]], [5, null, true, null], 'what is right of one answer is used');
  assert.equal(await liveBy(play('001'), { here: async () => assert.fail('nothing to ask') }), null);
});

test('of games nobody saw, nothing is said but the score', () => {
  const m = setScore(startMatch(setup(), 0), [4, 2], null, 9000);
  assert.doesNotMatch(askLive(m).content.split('For line 3')[0], /holds|break|serve|points|in a row/i);
  assert.deepEqual(right(numbered(['That makes it 4–2 to Alder in the first set.', 'Alder leads the first set 4–2, with no break yet.', 'Alder serves next, and a hold would make it 5–2.']), m), [true, false, true]);
});

test('it goes with the score while the match is followed, and nothing it writes has a name', () => {
  const account = readFileSync(new URL('../src/account.js', import.meta.url), 'utf8');
  assert.equal(account.match(/ask\('PUT', 'live', \{ match: bare\(match\), words \}/g).length, 2);
  const followed = readFileSync(new URL('../src/followed.js', import.meta.url), 'utf8');
  assert.match(followed, /summarise\(what\)/);
  assert.doesNotMatch(followed, /summariseThere|fetch|setup\.players/);
});
