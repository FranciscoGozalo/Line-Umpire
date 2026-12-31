// Several matches put together (src/core/overall.js) and printed (src/core/overallreport.js): every total is the sum of the matches' own, and
// each player's report is the same matches from their side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boardOf, resultOf, turned, winnerOf } from '../src/core/match.js';
import { allNamedFor, namedFor } from '../src/core/naming.js';
import { addUp, overallOf, toldOf } from '../src/core/overall.js';
import { overallCoverOf, overallReportOf } from '../src/core/overallreport.js';
import { statsFor } from '../src/core/players.js';
import { dayOfMatches, pastMatches, playedOut, trendMatches, yearOfMatches } from '../src/core/sample.js';
import { statsOf } from '../src/core/stats.js';

const when = (id) => ({ day: id.slice(0, 10), time: id.slice(11, 16) });
const words = (html) => html.replace(/<style>[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('a match turned is the same match from the other side, and turned again is as it was', () => {
  for (const m of [...dayOfMatches(), ...pastMatches(), ...trendMatches()]) {
    const t = turned(m);
    const [a, b] = [statsOf(m), statsOf(t)];
    assert.deepEqual(resultOf(t).sets, resultOf(m).sets.map(([x, y]) => [y, x]));
    assert.equal(winnerOf(t), winnerOf(m) == null ? null : 1 - winnerOf(m));
    assert.deepEqual(boardOf(t).server, 1 - boardOf(m).server);
    for (const k of ['points', 'games', 'doubles', 'missed', 'deuce', 'love']) assert.deepEqual(b[k], [...a[k]].reverse(), k);
    for (const k of ['serve', 'held', 'breaks', 'first', 'second', 'setPoints', 'matchPoints']) { assert.deepEqual(b[k].won, [...a[k].won].reverse(), k); assert.deepEqual(b[k].of, [...a[k].of].reverse(), k); }
    assert.deepEqual(b.flow, a.flow.map((v) => (v ? -v : 0)));
    assert.deepEqual(statsOf(turned(t)).flow, a.flow);
  }
});

test('the totals of a day are its matches’ own, whoever it is for', () => {
  const day = dayOfMatches();
  const all = day.map((m) => statsFor(m));
  const sum = (of) => all.reduce((n, s) => n + of(s), 0);
  for (const [name, side] of [['Morag', 0], ['Ewan', 0], ['Priya', 1], ['Callum', 1]]) {
    const o = overallOf(day, name);
    assert.equal(o.name, name);
    assert.equal(o.tally.matches, 4);
    assert.equal(o.tally.won, day.filter((m) => winnerOf(m) === side).length);
    assert.equal(o.tally.points.won, sum((s) => s.points[side]));
    assert.equal(o.tally.points.of, sum((s) => s.played));
    assert.equal(o.tally.games.of, sum((s) => s.list.length));
    assert.equal(o.tally.minutes, sum((s) => s.minutes));
    for (const k of ['serve', 'breaks', 'held', 'first', 'second']) assert.deepEqual([o.stats[k].won[0], o.stats[k].of[0]], [sum((s) => s[k].won[side]), sum((s) => s[k].of[side])], k);
    // the first played is first
    assert.deepEqual(o.each.map((x) => x.match.id), day.map((m) => m.id).sort());
    // the line ends where the points say it does, and has a place for every match
    assert.equal(o.flow[o.flow.length - 1], 2 * o.tally.points.won - o.tally.points.of);
    assert.equal(o.ends.length, 4);
    assert.equal(o.ends[3], o.tally.points.of);
  }
  const [us, them] = [overallOf(day, 'Morag'), overallOf(day, 'Priya')];
  assert.equal(us.tally.won + them.tally.won, 4);
  assert.equal(us.who, 'Morag & Ewan');
  assert.equal(us.foes, 'Priya & Callum');
  // the serving of the four is all the serving there was
  assert.equal(us.people.reduce((n, p) => n + p.serve.serve.of, 0), sum((s) => s.played));
});

test('somebody in only some of them has those alone, and in none has no report', () => {
  const all = trendMatches();
  const with_ = all.filter((m) => m.setup.players.flat().includes('Priya'));
  assert.ok(with_.length && with_.length < all.length);
  assert.equal(overallOf(all, 'Priya').tally.matches, with_.length);
  assert.equal(overallOf(all, 'Nobody'), null);
  assert.equal(overallOf([], null), null);
});

test('one match put together is itself', () => {
  const m = dayOfMatches()[0];
  const [a, b] = [statsFor(m), addUp([statsFor(m)])];
  for (const k of ['played', 'minutes', 'points', 'games', 'serve', 'held', 'breaks', 'first', 'second', 'doubles', 'missed', 'shots', 'taken', 'gap']) assert.deepEqual(b[k], a[k], k);
});

test('what it says of them is so, in every kind of selection', () => {
  const unfinished = { ...dayOfMatches()[0], won: dayOfMatches()[0].won.slice(0, 20) };
  const sets = [dayOfMatches(), pastMatches(), trendMatches(), yearOfMatches(), [dayOfMatches()[0], dayOfMatches()[1]], [unfinished], [...dayOfMatches().slice(1), unfinished]];
  for (const of of sets) for (const style of ['initial', 'full', 'initials']) {
    const shown = allNamedFor(of, style);
    for (const name of new Set(shown.flatMap((m) => m.setup.players.flat()).filter(Boolean))) {
      const o = overallOf(shown, name);
      if (!o) continue;
      const said = toldOf(o, { day: 'Tue 22 Dec 2026' }).join(' ');
      assert.doesNotMatch(said, /undefined|NaN|null|\bnight|\.\.(?!\.)| {2}/, said);
      if (o.tally.games.of) assert.match(said, new RegExp(`${o.tally.games.won} of the ${o.tally.games.of} games`));
      const html = overallReportOf(o, { day: 'Tue 22 Dec 2026', one: true, when });
      assert.doesNotMatch(words(html), /undefined|NaN|\bnull\b/);
      assert.ok(html.includes('Overall Report') && html.includes('Match by match'));
      assert.ok(overallCoverOf(o, { day: 'Tue 22 Dec 2026', one: true, when }).includes('Overall Report'));
    }
  }
});

test('nobody named has it as theirs, and a name is never let into the page as it was typed', () => {
  const day = dayOfMatches();
  const bare = day.map((m) => ({ ...m, setup: { ...m.setup, players: [['', ''], ['', '']] } }));
  const o = overallOf(bare, null);
  assert.equal(o.who, 'Us');
  assert.match(toldOf(o).join(' '), /^You won/);
  const odd = day.map((m) => ({ ...m, setup: { ...m.setup, players: [['<b>Morag', 'Ewan'], ['Priya', 'Callum']] } }));
  assert.ok(!overallReportOf(overallOf(odd, '<b>Morag'), { when }).includes('<b>Morag'));
});

test('partners and opponents are listed where they changed, with what was won', () => {
  const turns = [[['Morag', 'Ewan'], ['Priya', 'Callum']], [['Morag', 'Priya'], ['Ewan', 'Callum']], [['Ewan', 'Priya'], ['Callum', 'Morag']]];
  const day = turns.map((players, i) => playedOut({ at: `2026-12-22T1${i}:00:00.000Z`, players, seed: 5 + i, format: { sets: 1, games: 4 }, order: '00' }));
  const o = overallOf(day, 'Morag');
  assert.equal(o.who, 'Morag');
  assert.equal(o.foes, null);
  assert.deepEqual(o.withs.map((p) => p.name).sort(), ['Callum', 'Ewan', 'Priya']);
  assert.equal(o.withs.reduce((n, p) => n + p.won, 0), o.tally.won);
  assert.match(words(overallReportOf(o, { when })), /With and against/);
  assert.equal(namedFor(day[2]).setup.players[1][1], 'Morag');
});

test('no report ends in a page of a few figures the ones before had room for, and nothing is lost or crowded for it', () => {
  const FIGURES = ['When it mattered', 'Serving under pressure', 'Game by game', 'In a row', 'Pace'];
  // the parts of each page after the cover: how tall, and called what
  const pagesOf = (html) => html.split('<section class="page">').slice(1).map((p) => p.split('<div class="part" style="height:').slice(1).map((x) => ({ h: parseFloat(x), title: (/<h2[^>]*>([^<]*)/.exec(x) || [])[1] })));
  const tall = (p) => p.reduce((n, b) => n + b.h + 14, -14);
  let spared = 0;
  let most = 0;
  const all = [];
  for (const of of [dayOfMatches(), pastMatches(), trendMatches(), yearOfMatches(), dayOfMatches().slice(0, 2), dayOfMatches().slice(1), yearOfMatches().slice(0, 9)]) {
    for (const name of new Set(of.flatMap((m) => m.setup.players.flat()).filter(Boolean))) {
      const o = overallOf(of, name);
      if (o) all.push(pagesOf(overallReportOf(o, { day: 'Tue 22 Dec 2026', one: true, when })));
    }
  }
  for (const pages of all) most = Math.max(most, ...pages.map(tall));
  assert.ok(most <= 1123 - 56, `a page of ${most}`);
  for (const pages of all) {
    const titles = pages.flat().map((b) => b.title);
    for (const t of ['Point by point', 'All together', 'Pace']) assert.ok(titles.filter((x) => x === t).length <= 1, t);
    assert.ok(titles.includes('All together'));
    const last = pages.at(-1);
    // (several of them, that each would fit but not all together, stay where they are)
    if (last.length === 1 && FIGURES.includes(last[0].title)) assert.ok(pages.slice(0, -1).every((p) => tall(p) + 14 + last[0].h > most), `${last[0].title} had room before`);
    if (titles.includes('Pace') && titles.at(-1) !== 'Pace') spared += 1;
  }
  assert.ok(spared > 0);
});
