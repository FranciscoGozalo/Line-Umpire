/* Trends (src/core/trends.js): how somebody's tennis is changing, worked out from the matches kept; and the two things a match keeps
   for it (src/core/match.js): the court received in, in doubles, set by set, and every reading of the heart. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asks, asksCourt, courtOf, give, heartLine, isOver, readMatch, receivedLast, receivesIn, serverOf, serves, setupOf, startMatch, stateOf, takes, winnerOf } from '../src/core/match.js';
import { statsFor } from '../src/core/players.js';
import { pastMatches, playedOut, trendMatches, yearOfMatches } from '../src/core/sample.js';
import { board, newScore, point } from '../src/core/score.js';
import { bare, markOf, takeFrom } from '../src/core/sync.js';
import { factsOf, trendsOf } from '../src/core/trends.js';

const all = trendMatches();
const AT = Date.UTC(2026, 11, 23, 10);
const pair = (format = {}) => ({ ...startMatch(setupOf({ kind: 'doubles', players: [['Morag', 'Ewan'], ['Priya', 'Callum']], server: 0, format }), AT), from: AT });
// plays points, answering whatever is asked first: who serves (the first of the pair), then which court (the one given)
const answered = (m) => (asks(m) != null ? serves(m, asks(m), 0, m.at + 1).match : m);
function play(m, sides, court = 'D') {
  for (const side of sides) {
    m = answered(m);
    if (asksCourt(m)) m = takes(m, court, m.at + 1);
    m = give(m, side, {}, m.at + 20000).match;
  }
  return m;
}
const games = (n, side) => Array(4 * n).fill(side);

/* ---------- the court received in ---------- */

test('the court is asked once a set, as their pair first receives in it, and never in singles', () => {
  let m = pair();
  assert.equal(asks(m), 0);
  assert.equal(asksCourt(m), false, 'they serve first: nothing to ask yet');
  m = play(m, games(1, 0));
  assert.equal(asks(m), 1, 'who serves for the other pair comes first');
  assert.equal(asksCourt(m), false);
  m = answered(m);
  assert.equal(asksCourt(m), true);
  assert.equal(receivedLast(m), null, 'nothing to mark the first time');
  m = takes(m, 'A', m.at + 1000);
  assert.equal(asksCourt(m), false);
  assert.equal(m.receives, 'A');
  // the rest of the set never asks again
  m = play(m, games(5, 0), 'D');
  assert.equal(m.receives, 'A');
  assert.equal(stateOf(m).sets.length, 1);
  // the second set: asked again as they first receive, the court they had marked; staying is the same answer again
  let asked = 0;
  for (const side of games(6, 0)) {
    m = answered(m);
    if (asksCourt(m)) { asked++; assert.equal(receivedLast(m), 'A'); m = takes(m, 'D', m.at + 1000); }
    m = give(m, side, {}, m.at + 1000).match;
  }
  assert.equal(asked, 1);
  assert.equal(m.receives, 'AD');
  assert.equal(isOver(m), true);
  assert.equal(asksCourt(m), false, 'nothing is asked of a match that is over');
  const single = startMatch(setupOf({ kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 1 }), AT);
  assert.equal(asksCourt({ ...single, from: AT }), false);
  assert.equal(takes({ ...single, from: AT }, 'A').receives, undefined);
});

test('a court can be changed for the set being played, and only for it', () => {
  let m = play(pair(), games(7, 1), 'D'); // a set lost, and a game of the next
  assert.equal(stateOf(m).sets.length, 1);
  const before = m.receives;
  const rev = m.rev;
  m = takes(m, 'A', m.at + 5);
  assert.equal(m.receives[0], before[0], 'the set already played keeps what was said of it');
  assert.equal(receivesIn(m, 1), 'A');
  assert.equal(m.rev, rev + 1, 'a change is a change: it goes to iPhone as any other does');
  assert.equal(takes(m, 'A', m.at + 9), m, 'the same answer again changes nothing');
  assert.equal(takes(m, 'X', m.at + 9), m);
});

test('a match tie-break played as the final set is a set of its own to ask of', () => {
  let m = play(pair({ final: 'tiebreak' }), [...games(6, 0), ...games(6, 1)], 'D');
  assert.equal(stateOf(m).sets.length, 2);
  assert.ok(stateOf(m).tiebreak && stateOf(m).tiebreak.match);
  // whoever receives first in it is asked as soon as their pair does
  let asked = false;
  for (let i = 0; i < 4 && !isOver(m); i++) {
    m = answered(m);
    if (asksCourt(m)) { asked = true; assert.equal(receivedLast(m), 'D'); m = takes(m, 'A', m.at + 1); }
    m = give(m, 0, {}, m.at + 1000).match;
  }
  assert.equal(asked, true);
  assert.equal(m.receives, 'DDA');
});

test('the court a point is served to follows the score, and nobody’s where the receivers choose', () => {
  let s = newScore({ server: 0, format: { deciding: true } });
  const seen = [];
  for (const w of [0, 1, 0, 1, 0, 1]) { seen.push(courtOf(s)); s = point(s, w).state; }
  assert.deepEqual(seen, ['D', 'A', 'D', 'A', 'D', 'A']);
  assert.equal(board(s).points.join('-'), '40-40');
  assert.equal(courtOf(s), null, 'the point that decides a sudden-death deuce');
  // a tie-break alternates from its first point too
  let t = newScore({ server: 0, format: { games: 0 } });
  assert.equal(courtOf(t), 'D');
  t = point(t, 0).state;
  assert.equal(courtOf(t), 'A');
});

/* ---------- what is kept, and where it goes ---------- */

test('a match from before reads back exactly as it did, and goes nowhere again', () => {
  for (const m of pastMatches()) {
    const again = readMatch(JSON.parse(JSON.stringify(m)));
    assert.equal('receives' in again, false);
    assert.equal('beats' in again, false);
    assert.equal(markOf(again), markOf(m));
  }
});

test('the court and the heart are read back only as what they can be', () => {
  const m = all.find((x) => x.receives);
  const read = (patch) => readMatch(JSON.parse(JSON.stringify({ ...m, ...patch })));
  assert.equal(read({}).receives, m.receives);
  assert.equal(read({}).beats, m.beats);
  for (const bad of ['', 'DX', 'DADA', '---', 7, null]) assert.equal('receives' in read({ receives: bad }), false, String(bad));
  for (const bad of ['', '7', 'zz', '0000', 'AB', 12, null]) assert.equal('beats' in read({ beats: bad }), false, String(bad));
});

test('every reading of the heart stays on this iPhone: never to the server, never to iCloud', () => {
  const m = all[0];
  assert.ok(m.beats.length > 200);
  const sent = bare(m);
  assert.equal('beats' in sent, false);
  assert.deepEqual(sent.pulse, []);
  assert.equal(sent.body, null);
  assert.equal(JSON.stringify(sent).includes(m.beats.slice(0, 40)), false);
  assert.equal(markOf(m), markOf({ ...m, beats: undefined }), 'and it never makes a match look changed');
  // the court received in is tennis, as who served is: it goes with the match
  const d = all.find((x) => x.receives);
  assert.equal(bare(d).receives, d.receives);
  assert.notEqual(markOf(d), markOf({ ...d, receives: undefined }));
  // what comes back from the server is put beside what was measured here
  const back = takeFrom({ matches: [m], gone: [], had: {} }, { matches: [{ ...bare(m), rev: m.rev + 1 }], gone: [] });
  assert.equal(back.matches[0].beats, m.beats);
  assert.deepEqual(back.matches[0].body, m.body);
});

test('the heart’s line is five seconds a reading, a short gap carried over and a long one left out', () => {
  const line = heartLine({ beats: ['00', '78', '80', '00', '00', '00', '00', '8a'].join('') });
  assert.deepEqual(line.map((x) => x.at), [5, 10, 15, 20, 35]);
  assert.deepEqual(line.map((x) => x.beat), [120, 128, 128, 128, 138]);
  // as the Watch writes it (tools/swift-check/main.swift): 97 and 104, nothing for a quarter of a minute, then 160 and 152
  assert.deepEqual(heartLine({ beats: '6168000000a098' }).filter((x) => [0, 5, 25, 30].includes(x.at)).map((x) => x.beat), [97, 104, 160, 152]);
  assert.deepEqual(heartLine({}), []);
  assert.deepEqual(heartLine(pastMatches()[0]), []);
});

/* ---------- Trends ---------- */

test('nothing is compared before there is enough to compare', () => {
  assert.equal(trendsOf([]), null);
  assert.equal(trendsOf(all.slice(0, 1)), null);
  const spans = [2, 3, 5, 6, 7, 8, 9, 10, 14].map((n) => trendsOf(all.slice(0, n)).span);
  assert.deepEqual(spans, [0, 0, 0, 3, 3, 4, 4, 5, 5]);
  const few = trendsOf(all.slice(0, 3));
  assert.equal(few.words, 'Three matches so far.');
  assert.match(few.more, /^Three more matches and Trends starts comparing/);
  assert.equal(trendsOf(all.slice(0, 5)).more.startsWith('One more match and'), true);
  for (const f of Object.values(few.figures)) { assert.equal(f.way, null); assert.equal(f.was, null); assert.equal(f.change, null); }
  assert.deepEqual(few.groups, { better: [], steady: [], changed: [], worse: [] });
  assert.equal(trendsOf(all).words, 'Your last 5 matches against the 5 before them.');
  assert.equal(trendsOf(all.slice(0, 7)).words, 'Your last 3 matches against the 3 before them.');
});

test('a match nobody won, or hardly seen, says nothing', () => {
  const m = all[0];
  assert.ok(factsOf(m));
  const begun = { ...m, won: m.won.slice(0, 30), when: m.when.slice(0, 30), faults: m.faults.slice(0, 30), shots: m.shots.slice(0, 30), pulse: m.pulse.slice(0, 30) };
  assert.equal(winnerOf(begun), null);
  assert.equal(factsOf(begun), null);
  assert.equal(trendsOf([begun, ...all]).played, all.length);
});

test('each figure is the points behind it, counted here another way', () => {
  const t = trendsOf(all, 'singles');
  const singles = all.filter((m) => m.setup.kind === 'singles');
  const tally = (list, pick) => list.reduce((n, m) => { const [won, of] = pick(statsFor(m)); return [n[0] + won, n[1] + of]; }, [0, 0]);
  const pc = ([won, of]) => `${Math.round((won / of) * 100)}%`;
  const now = singles.slice(0, 5);
  const was = singles.slice(5, 10);
  const checks = {
    firstIn: (s) => [s.first.of[0], s.serve.of[0]],
    onFirst: (s) => [s.first.won[0], s.first.of[0]],
    onSecond: (s) => [s.second.won[0], s.second.of[0]],
    held: (s) => [s.held.won[0], s.held.of[0]],
    ret: (s) => [s.serve.of[1] - s.serve.won[1], s.serve.of[1]],
    breaks: (s) => [s.breaks.won[0], s.breaks.of[0]],
    saved: (s) => [s.breaks.of[1] - s.breaks.won[1], s.breaks.of[1]],
    points: (s) => [s.points[0], s.played],
  };
  for (const [key, pick] of Object.entries(checks)) {
    assert.equal(t.figures[key].words, pc(tally(now, pick)), key);
    assert.equal(t.figures[key].was, pc(tally(was, pick)), `${key} before`);
  }
  const faults = tally(now, (s) => [s.doubles[0], s.held.of[0]]);
  assert.equal(t.figures.faults.words, (faults[0] / faults[1]).toFixed(1));
  assert.equal(t.form.won, now.filter((m) => winnerOf(m) === 0).length);
  assert.deepEqual(t.form.results, singles.slice(0, 10).reverse().map((m) => winnerOf(m) === 0));
  // every line is the same figure of one match at a time, the latest last
  const last = t.figures.firstIn.line[t.figures.firstIn.line.length - 1];
  const s = statsFor(singles[0]);
  assert.equal(Math.round(last), Math.round((s.first.of[0] / s.serve.of[0]) * 100));
});

test('a change is said as it is written, and called better only the right way round', () => {
  const t = trendsOf(all);
  for (const f of Object.values(t.figures)) {
    if (f.was == null) continue;
    const diff = Number((Number.parseFloat(f.words) - Number.parseFloat(f.was)).toFixed(1));
    assert.equal(f.diff, diff, f.key);
    if (!diff) assert.equal(f.change, 'no change');
    else assert.match(f.change, diff > 0 ? /^up / : /^down /, f.key);
    assert.ok(['better', 'steady', 'changed', 'worse'].includes(f.way), f.key);
  }
  assert.equal(t.figures.firstIn.way, 'better');
  // neither way is better for the time between points or the heart rate: they are never called better or worse
  for (const key of ['gap', 'heart']) assert.ok(['steady', 'changed'].includes(t.figures[key].way), key);
  // and what Trends lists is sorted by it, each figure once
  const listed = Object.values(t.groups).flat();
  assert.equal(new Set(listed).size, listed.length);
  for (const [way, keys] of Object.entries(t.groups)) for (const key of keys) assert.equal(t.figures[key].way, way);
});

test('fewer double faults reads as getting better', () => {
  const steady = (i, faults) => playedOut({ at: `2026-11-${String(28 - i).padStart(2, '0')}T10:00:00.000Z`, players: [['Morag', ''], ['Sam', '']], seed: 300 + i * 7, edge: 0.02, faults });
  // five matches as played, then five with every double fault of side 0 turned into a point won on a second serve
  const clean = (m) => ({ ...m, faults: [...m.faults].map((f, i) => (f === '2' && sideServing(m, i) === 0 ? '1' : f)).join('') });
  const list = Array.from({ length: 10 }, (_, i) => steady(i, true)).map((m, i) => (i < 5 ? clean(m) : m));
  const t = trendsOf(list);
  assert.equal(t.figures.faults.words, '0.0');
  assert.ok(Number(t.figures.faults.was) > 0.15, t.figures.faults.was);
  assert.equal(t.figures.faults.way, 'better');
  assert.match(t.figures.faults.change, /^down /);
  assert.ok(t.groups.better.includes('faults'));
});
function sideServing(match, i) {
  let s = newScore({ server: match.setup.server, format: match.setup.format });
  for (let k = 0; k < i; k++) s = point(s, Number(match.won[k])).state;
  return board(s).server;
}

test('a figure with too little behind it is left out, never guessed', () => {
  // matches whose faults nobody tapped say nothing of first and second serves
  const untapped = yearOfMatches().map((m) => ({ ...m, faults: '', body: null, pulse: [] }));
  const t = trendsOf(untapped);
  for (const key of ['firstIn', 'onFirst', 'onSecond', 'faults']) assert.equal(t.figures[key], undefined, key);
  assert.ok(t.figures.held && t.figures.ret && t.figures.points);
  assert.equal(t.figures.heart, undefined, 'and nothing of a heart nobody measured');
  assert.equal(t.effort.measured, false);
  assert.deepEqual(t.effort.thirds, []);
  assert.equal(t.effort.recovery, null);
  assert.equal(t.listed.includes('firstIn'), false);
});

test('by court: the points served and received, each counted once', () => {
  const singles = all.filter((m) => m.setup.kind === 'singles');
  const t = trendsOf(singles);
  const recent = singles.slice(0, 10);
  const of = (list) => list.reduce((n, x) => n + Number(x.of.split(' ')[0]), 0);
  // no sudden-death deuce in these: every point served is to one court or the other
  assert.equal(of(t.serve.court), recent.reduce((n, m) => n + statsFor(m).serve.of[0], 0));
  assert.equal(of(t.back.court), recent.reduce((n, m) => n + statsFor(m).serve.of[1], 0));
  assert.deepEqual(t.serve.court.map((x) => x.title), ['Deuce court', 'Ad court']);
  assert.deepEqual(t.back.pair, [], 'nobody to share the returning with');
});

test('in doubles the returning is theirs only where they said which court they took', () => {
  const pairs = all.filter((m) => m.setup.kind === 'doubles');
  assert.equal(pairs.length, 3);
  const t = trendsOf(all, 'doubles');
  assert.equal(t.doubles, true);
  const [own, mate] = t.back.pair;
  assert.equal(own.title, 'When you received');
  assert.equal(mate.title, 'When your partner did');
  // counted another way: every point the other pair served to a court, split by the court said for its set
  let mine = 0;
  let theirs = 0;
  for (const m of pairs) {
    let s = newScore({ server: m.setup.server, format: m.setup.format });
    [...m.won].forEach((ch) => {
      const court = courtOf(s);
      const said = receivesIn(m, s.sets.length);
      if (board(s).server === 1 && court && said) { if (said === court) mine++; else theirs++; }
      s = point(s, Number(ch)).state;
    });
  }
  assert.equal(Number(own.of.split(' ')[0]), mine);
  assert.equal(Number(mate.of.split(' ')[0]), theirs);
  // without the court said, nothing is claimed of either
  const unsaid = pairs.map(({ receives, ...m }) => m);
  assert.deepEqual(trendsOf(unsaid).back.pair, []);
  // and the serving is their own games alone, where it was said who served
  const m = pairs[0];
  let games = 0;
  let s = newScore({ server: m.setup.server, format: m.setup.format });
  [...m.won].forEach((ch) => {
    const mineToServe = board(s).server === 0 && serverOf(m, s) === 0 && !s.tiebreak;
    const next = point(s, Number(ch));
    if (mineToServe && next.events.some((e) => e.type === 'game')) games++;
    s = next.state;
  });
  assert.equal(factsOf(m).serve.held.of, games);
});

test('what happens next, the sets, the clock and the games each add up', () => {
  const t = trendsOf(all);
  assert.equal(t.over, 10);
  assert.equal(t.overWords, 'From your last 10 matches.');
  assert.deepEqual(t.days, [all[9].id, all[0].id]);
  assert.deepEqual(t.figures.firstIn.points.map((x) => x.back), [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
  for (const n of t.back.next) { assert.match(n.value, /^\d+%$/); assert.match(n.usual, /^\d+%$/); assert.match(n.note, /^of \d+ /); }
  assert.deepEqual(t.back.next.map((n) => n.key), ['fault', 'ace', 'broken', 'broke', 'long']);
  assert.deepEqual(t.match.columns, ['First set', 'Second', 'Final set']);
  for (const r of t.match.rows) assert.equal(r.values.length, 3);
  assert.deepEqual(t.match.rows.map((r) => r.title), ['Points won', 'First serves in', 'Double faults a game', 'Time between points', 'Heart rate']);
  const recent = all.slice(0, 10);
  const seen = recent.reduce((n, m) => n + statsFor(m).played, 0);
  assert.equal(t.match.clock.reduce((n, q) => n + q.of, 0), seen, 'every point is in one quarter of an hour');
  const played = recent.reduce((n, m) => n + statsFor(m).list.filter((g) => !g.tiebreak).length, 0);
  assert.equal(t.match.lengths.reduce((n, g) => n + Number(g.of.split(' ')[0]), 0), played);
  assert.equal(typeof t.match.say, 'string');
  // tie-breaks and deciding sets: of the stretch looked at, and the one before
  const breakers = all.slice(0, 5).reduce((n, m) => n + statsFor(m).list.filter((g) => g.tiebreak).length, 0);
  assert.equal(t.back.tiebreaks.now.of, breakers);
});

test('the effort is there only where the Watch measured it, and recovery only from every reading', () => {
  const t = trendsOf(all);
  assert.equal(t.effort.measured, true);
  assert.equal(t.effort.thirds.length, 2);
  assert.ok(t.effort.work.now.kcal > 200 && t.effort.work.now.km > 1);
  const { ends, points } = t.effort.recovery;
  assert.ok(ends[0] > 0 && points[0] > 0);
  assert.ok(ends[0] > points[0], 'ninety seconds bring it down further than the wait for a serve');
  // the same matches without the whole line: everything but recovery
  const without = trendsOf(all.map(({ beats, ...m }) => m));
  assert.equal(without.effort.recovery, null);
  assert.equal(without.effort.thirds.length, 2);
  assert.equal(without.figures.heart.words, t.figures.heart.words);
});

test('a kind is looked at on its own', () => {
  assert.equal(trendsOf(all, 'singles').played, 11);
  assert.equal(trendsOf(all, 'doubles').played, 3);
  assert.equal(trendsOf(all, 'doubles').span, 0);
  assert.equal(trendsOf(all.filter((m) => m.setup.kind === 'singles'), 'doubles'), null);
});

test('Trends is quick enough to open: a year of matches in well under a second', () => {
  const many = Array.from({ length: 60 }, (_, i) => playedOut({ at: new Date(Date.UTC(2026, 0, 2 + i * 5, 10)).toISOString(), players: [['Morag', ''], ['Sam', '']], seed: 900 + i, edge: 0.02, pulse: true, beats: true, body: { kcal: 500, heart: 150, peak: 175, metres: 3000 } }));
  // the quickest of five: how long it takes is asked, not how busy the computer is (GitHub's older Mac, on every test at once, took 1.5 s for the first)
  const took = Array.from({ length: 5 }, () => { const from = performance.now(); assert.equal(trendsOf(many).played, 60); return performance.now() - from; });
  assert.ok(Math.min(...took) < 900, took.map((ms) => `${Math.round(ms)} ms`).join(', '));
});
