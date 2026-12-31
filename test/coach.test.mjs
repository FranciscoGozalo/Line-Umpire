// Coach's Notes (src/core/coach.js) and their page (coachpage.js): advice only where the figures bear it, the approved words rebuilt from the figures they were
// written for, and nothing that contradicts itself, over many matches
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byChance, coachOf, ofMatch, ofSeveral, orFewer, orMore } from '../src/core/coach.js';
import { notesOf } from '../src/core/coachpage.js';
import { overallOf } from '../src/core/overall.js';
import { overallReportOf } from '../src/core/overallreport.js';
import { reportOf } from '../src/core/report.js';
import { dayOfMatches, pastMatches, trendMatches, yearOfMatches } from '../src/core/sample.js';
import { statsOf } from '../src/core/stats.js';
import { turned, winnerOf } from '../src/core/match.js';

const two = (a, b) => [a, b];
const rates = (won, of) => ({ won, of });
// a day of doubles, invented: a pair that broke at will and missed its second serves
const DAY = { played: 192, points: two(110, 82), serve: rates(two(54, 39), two(97, 95)), first: rates(two(40, 32), two(59, 65)), second: rates(two(14, 7), two(38, 30)), doubles: two(11, 7), missed: two(49, 37), tapped: [true, true],
  held: rates(two(8, 4), two(12, 14)), breaks: rates(two(10, 4), two(17, 7)), level: two(19, 12), backed: rates(two(5, 2), two(8, 4)), big: { first: two(10, 11), second: two(9, 8), doubles: two(5, 2) } };
const view = { stats: DAY, doubles: true, matches: 4, tally: { won: 4, played: 4 }, again: true };
const textOf = (n) => [n.opening, ...(n.work ? [n.work.title, n.work.chart.title, ...n.work.says, n.work.yet, ...n.work.steps.flat()] : [n.none]), ...(n.strength ? [n.strength.says, n.strength.then] : []), n.soon, ...n.plan.flat()].filter(Boolean).join(' ');
const every = () => [...dayOfMatches(), ...pastMatches(), ...trendMatches(), ...yearOfMatches()].filter((m) => m.won).flatMap((m) => [m, turned(m)]);

test('how likely by chance: a coin, and two halves alike', () => {
  assert.ok(Math.abs(orMore(5, 10, 0.5) - 0.623) < 0.001);
  assert.ok(Math.abs(orFewer(2, 10, 0.5) - 0.0547) < 0.001);
  assert.equal(byChance(5, 10, 5, 10), 1);
  assert.ok(Math.abs(byChance(1, 10, 9, 10) - 0.00109) < 0.0001, 'as Fisher’s test has it in the books');
  assert.equal(byChance(0, 0, 3, 4), 1);
});

test('one thing to work on, and it is the one that cost the most: the second serve that misses', () => {
  const n = coachOf(view);
  assert.equal(n.work.key, 'missed');
  assert.ok(n.work.sure && !n.work.yet);
  assert.deepEqual(n.work.chart.parts.map((p) => p[0]), [14, 13, 11]);
  assert.equal(n.opening, 'You won on the return. The opponents held only four of their 14 service games, and a stronger pair won’t give you that. Against them your own serve has to win more, and the place to find it is the second serve.');
  assert.equal(n.work.says[0], 'Your side missed 11 of 38 second serves. When the second serve went in, your side won 14 points of 27. The rally isn’t the problem. The miss is.');
  assert.match(n.work.says[1], /needs to win only 41% .* five of the 11 double faults came at deuce or on a break point, out of 19 such points\.$/);
  assert.equal(n.strength.key, 'returns');
  assert.match(n.soon, /held five of eight service games straight after a break\. It looks like a habit, but it’s only eight games\./);
  assert.deepEqual(n.plan.map((r) => r[0]), ['The toss', 'Deuce and break points', 'Their second serve', 'The same pair again']);
});

test('a player’s own serving is what is said, where it is known who served', () => {
  const n = coachOf({ ...view, own: { faults: true, first: rates(14, 22), second: rates(6, 18), doubles: 10 } });
  assert.match(n.work.says[0], /^You missed ten of 18 second serves\. When the second serve went in, you won six points of eight\./);
  assert.match(n.work.says[1], /five of your side’s 11 double faults/, 'the points that mattered are the side’s, and said to be');
  assert.match(n.work.steps[3][1], /^You missed 56% of your second serves\. Aim for under 30% next time, then 20%\.$/, 'a step that can be taken');
});

test('faults nobody tapped are never spoken of', () => {
  const blind = { ...DAY, tapped: [false, false], first: rates(two(54, 39), two(97, 95)), second: rates(two(0, 0), two(0, 0)), doubles: two(0, 0), missed: two(0, 0) };
  const n = coachOf({ ...view, stats: blind });
  assert.doesNotMatch([n.opening, n.none, n.strength.says, n.soon].join(' '), /second serve|double fault|first serve/i);
  assert.equal(n.work, null);
});

test('what chance alone would often do is never told as something to work on', () => {
  // the same rates, a quarter of the points: a double fault or two
  const few = { ...DAY, played: 48, points: two(25, 23), serve: rates(two(13, 12), two(24, 24)), first: rates(two(9, 8), two(16, 16)), second: rates(two(4, 4), two(8, 8)), doubles: two(1, 1), missed: two(8, 8), held: rates(two(2, 2), two(4, 4)), breaks: rates(two(2, 2), two(4, 4)), level: two(4, 4), backed: rates(two(1, 1), two(2, 2)), big: { first: two(3, 3), second: two(1, 1), doubles: two(0, 0) } };
  const n = coachOf({ ...view, stats: few, matches: 1, won: true });
  assert.equal(n.work, null);
  assert.match(n.none, /^Nothing here is far enough from usual to say\. A report on several matches will tell you more than one\.$/);
  assert.equal(coachOf({ ...view, stats: { ...few, played: 20 } }), null, 'and of a few points there is nothing to say at all');
});

test('every match there is, from both sides, and every day of them: the notes agree with themselves', () => {
  const o = [overallOf(dayOfMatches(), 'Morag'), overallOf(pastMatches().slice(0, 2), null), overallOf(yearOfMatches(), null)].filter(Boolean);
  const all = [...every().map((m) => [ofMatch(m, statsOf(m), winnerOf(m)), m]), ...o.map((x) => [ofSeveral(x), null])];
  let worked = 0;
  for (const [v] of all) {
    const n = coachOf(v);
    if (!n) continue;
    const t = textOf(n);
    assert.doesNotMatch(t, /undefined|NaN|null|Infinity|\bzero\b|  |\.\.|of of/, t);
    assert.doesNotMatch(t, /\b(he|she|his|her)\b/i);
    if (!v.doubles) assert.doesNotMatch(t, /your side|partner|pair\b|crosscourt/i, t);
    if (v.matches === 1) assert.doesNotMatch(t, /these matches aren’t|partners/i);
    if (v.won === true) assert.doesNotMatch(n.opening, /got away/);
    if (v.won === false) assert.doesNotMatch(n.opening, /^You won on/);
    if (n.work) {
      worked++;
      assert.equal(n.work.steps.length, 4);
      assert.ok(n.work.chart.parts.every(([k]) => k >= 0) && n.work.chart.parts[0][0] >= 0);
      assert.equal(!!n.work.yet, !n.work.sure);
      if (n.strength) assert.notEqual(n.strength.key, n.work.key);
      if (/It got away on your own serve/.test(n.opening)) assert.ok(['missed', 'attacked', 'first', 'blunt', 'saves'].includes(n.work.key), n.opening + n.work.key);
      const aim = n.work.steps[3][1].match(/won (\d+)%.*Aim for (\d+)%/);
      if (aim) assert.ok(Number(aim[2]) > Number(aim[1]) + 1, 'the next step is up');
    } else assert.ok(n.none);
    assert.ok(n.plan.length !== 1, 'a plan of one line is among the steps already');
  }
  assert.ok(worked > 8, `${worked} with something to work on`);
});

test('on the page they start a page of their own, last, and can be left out whole', () => {
  const o = overallOf(dayOfMatches(), 'Morag');
  const cover = { day: 'Tue 22 Dec 2026', one: true };
  const [without, withs] = [null, coachOf(ofSeveral(o))].map((notes) => overallReportOf(o, { ...cover, notes }));
  const pages = (html) => html.split('<section class="page').slice(1);
  assert.doesNotMatch(without, /Coach/);
  assert.ok(pages(withs).length > pages(without).length);
  const strip = (p) => p.replace(/\d+ of \d+<\/span><\/footer>[\s\S]*/, '');
  pages(without).forEach((p, i) => assert.equal(strip(pages(withs)[i]), strip(p), 'every figure where it was'));
  assert.match(pages(withs)[pages(without).length], /<main><div class="part"[^>]*><h2>Coach’s Notes<\/h2>/);
  const m = pastMatches()[0];
  assert.match(reportOf(m, { notes: coachOf(ofMatch(m, statsOf(m), winnerOf(m))) }), /Coach’s Notes[\s\S]*Umpire can’t see your strokes\./);
  assert.doesNotMatch(reportOf(m), /Coach’s Notes/);
});

test('a part of a chart with nothing in it isn’t drawn, and one of a few still has room for its number', () => {
  const n = coachOf(view);
  const [, work] = notesOf({ ...n, work: { ...n.work, chart: { title: 'x', parts: [[0, 'Won', 'own'], [1, 'In, but lost', 'grey'], [60, 'Double faults', 'dark']] } } });
  assert.doesNotMatch(work.html, /class="own"/);
  assert.match(work.html, /class="grey" style="flex:0\.070">1</);
});
