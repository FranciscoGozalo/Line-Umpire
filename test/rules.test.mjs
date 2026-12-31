/* The rules of a match changed as it is played, and one that is over taken up again (core/match.js playUnder): what has been played stays,
   and the rest is played as it now is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { AGAIN, canSettle, editMatch, endMatch, formatWords, give, isOver, playUnder, readMatch, resultOf, serverOf, setScore, setupOf, startMatch, stateOf, takeBack, turned, whyNot, withSets } from '../src/core/match.js';
import { board, serverNow } from '../src/core/score.js';
import { words } from '../src/core/calls.js';
import { idsOf } from '../src/core/lines.js';
import { statsOf, taleOf, tellingOf, momentsOf } from '../src/core/stats.js';
import { gamesIn } from '../src/core/log.js';
import { showOf } from '../src/core/tv.js';
import { plotOf } from '../src/core/story.js';
import { flowIn, setEnds, setWords, standing } from '../src/core/chart.js';
import { USUAL, reelOf } from '../src/core/reel.js';
import { reportOf } from '../src/core/report.js';
import { summaryOf, inParagraphs, askSummary } from '../src/core/summary.js';
import { factsOf, trendsOf } from '../src/core/trends.js';
import { liveOf } from '../src/core/live.js';
import { askLive } from '../src/core/livewords.js';
import { soFar } from '../src/core/sofar.js';
import { ownTelling } from '../src/core/telling.js';
import { playerOf } from '../src/core/players.js';
import { overallOf } from '../src/core/overall.js';
import { partsOf } from '../src/core/figures.js';
import { linesAhead } from '../src/core/ahead.js';
import { askOf, calledOn, letGo, newRules, playOnOf, readRules, readStart, takeIn } from '../src/core/state.js';

const MANY = Number(process.env.MANY) || 700;
const T0 = Date.UTC(2026, 11, 31, 18, 0, 0);
const names = [['Morag', ''], ['Sam', '']];
const match = (format, players = names) => startMatch(setupOf({ kind: players[0][1] ? 'doubles' : 'singles', players, server: 0, format: { sets: 1, games: 6, ...format } }), T0);
const later = (m) => m.at + 40000;
const points = (m, list) => [...list].reduce((x, side) => give(x, Number(side), {}, later(x)).match, m);
// whole games, by who won each
const games = (m, list) => [...list].reduce((x, side) => points(x, side.repeat(stateOf(x).tiebreak ? (stateOf(x).tiebreak.match ? 10 : 7) : 4)), m);
const on = (m, format, options = {}) => playUnder(m, format, options, m.at + 60000);
const shown = (m) => { const b = board(stateOf(m)); return [b.sets.map((x) => x.join('–')).join(' '), b.games ? b.games.join('–') : '', b.points.join('–')].join(' | '); };
const said = (call) => words(call);

test('one short set that was won goes on as a set to six, from where it stood', () => {
  const won = games(match({ games: 4 }), '01000');
  assert.ok(isOver(won));
  assert.equal(shown(won), '4–1 |  | –');
  const { match: m, call } = on(won, { games: 6 }, { server: true });
  assert.equal(shown(m), ' | 4–1 | 0–0');
  assert.equal(isOver(m), false);
  assert.equal(m.won, won.won);
  assert.ok(m.rev > won.rev + AGAIN - 1);
  assert.equal(said(call), 'One set. Morag leads four games to one. Sam to serve.');
  const end = games(m, '00');
  assert.equal(resultOf(end).words, 'Morag beat Sam 6–1');
});

test('one set that was won goes on as the best of three, with that set won', () => {
  const won = games(match(), '000000');
  const { match: m, call } = on(won, { sets: 3 }, { server: true });
  assert.equal(shown(m), '6–0 | 0–0 | 0–0');
  assert.equal(said(call), 'Best of three sets. Morag leads one set to love. Morag serving.');
  assert.equal(resultOf(games(m, '111111' + '000000')).words, 'Morag beat Sam 6–0 0–6 6–0');
  // and in short sets, which that one is past; a match of three isn't one of one set
  assert.equal(whyNot(games(match({ sets: 3 }), '000000' + '000000'), { sets: 1, games: 8 }), 'sets');
  assert.equal(shown(on(won, { sets: 3, games: 4 }).match), '6–0 | 0–0 | 0–0');
  assert.equal(resultOf(games(on(won, { sets: 3, games: 4 }).match, '0000')).words, 'Morag beat Sam 6–0 4–0');
});

test('a short set won on its tie-break goes on at five games to four', () => {
  const won = games(match({ games: 4 }), '010101010');
  assert.equal(shown(won), '5–4 |  | –');
  const m = on(won, { games: 6 }).match;
  assert.equal(shown(m), ' | 5–4 | 0–0');
  assert.equal(stateOf(m).tiebreak, null);
  // whoever didn't serve the first point of it serves next, as after any game
  assert.equal(serverNow(stateOf(m)), 1);
  assert.equal(resultOf(games(m, '0')).words, 'Morag beat Sam 6–4');
  assert.equal(resultOf(games(on(won, { sets: 3 }).match, '0000')).words, 'Morag beat Sam 5–4 4–0');
});

test('a match ended by hand goes on by the same rules', () => {
  const half = points(games(match({ sets: 3 }), '0010'), '01');
  const over = endMatch(half, later(half), 1).match;
  const { match: m, call } = on(over, over.setup.format, { server: true });
  assert.equal(shown(m), ' | 3–1 | 15–15');
  assert.deepEqual([m.ended, m.retired, m.earlier], [null, null, undefined]);
  assert.equal(said(call), 'Fifteen–all.');
  // one that was won doesn't
  const won = games(match(), '000000');
  assert.equal(whyNot(won, won.setup.format), 'over');
  assert.equal(on(won, {}).match, won);
});

test('changed as it is played: the sets finished stay, and the rest is as it now is', () => {
  const m = points(games(match({ sets: 3 }), '000000' + '0101'), '001');
  const short = on(m, { games: 4 }).match;
  assert.equal(shown(short), '6–0 | 2–2 | 30–15');
  assert.equal(formatWords(short.setup.format), 'Best of three short sets');
  assert.equal(resultOf(games(points(short, '00'), '0')).words, 'Morag beat Sam 6–0 4–2');
  // called short, and as it stands
  assert.equal(said(on(m, { games: 4 }, { server: true }).call), 'Best of three short sets. Thirty–fifteen.');
  // back again is as if nothing had been changed
  assert.equal(on(short, { games: 6 }).match.earlier, undefined);
});

test('at four games all, the tie-break that was to come doesn’t, or comes', () => {
  const short = games(match({ games: 4 }), '01010101');
  assert.ok(stateOf(short).tiebreak);
  const full = on(short, { games: 6 }).match;
  assert.equal(stateOf(full).tiebreak, null);
  assert.equal(shown(full), ' | 4–4 | 0–0');
  assert.equal(serverNow(stateOf(full)), serverNow(stateOf(short)));
  assert.ok(stateOf(on(games(match(), '01010101'), { games: 4 }).match).tiebreak);
  // not once a point of it has been played
  assert.equal(whyNot(points(short, '0'), { games: 6 }), 'tiebreak');
  assert.equal(whyNot(points(games(match(), '01010101'), '0'), { games: 4 }), 'past');
});

test('sudden death from now on, and what was won before stays won', () => {
  // from deuce for the second time
  const deuce = points(games(match(), '0'), '00011101');
  assert.equal(shown(deuce), ' | 1–0 | 40–40');
  const sudden = on(deuce, { deciding: true }).match;
  assert.equal(shown(points(sudden, '1')), ' | 1–1 | 0–0');
  assert.equal(whyNot(points(deuce, '0'), { deciding: true }), 'game');
  // a game won at deuce stays won once there is an advantage again
  const m = on(points(match({ deciding: true }), '0001110'), { deciding: false }).match;
  assert.equal(shown(m), ' | 1–0 | 0–0');
  assert.equal(shown(points(m, '0001110')), ' | 1–0 | Ad–');
  // and where it was the very point a set was won by
  const won = points(games(match({ games: 4, deciding: true }), '000'), '0001110');
  const more = on(won, { games: 6, deciding: false }).match;
  assert.equal(shown(more), ' | 4–0 | 0–0');
  assert.deepEqual(more.earlier.map((x) => [x.to, x.format.games, x.format.deciding]), [[won.won.length - 1, 4, true], [won.won.length, 6, true]]);
});

test('what can’t be, and why', () => {
  const second = games(match({ sets: 3 }), '000000' + '1');
  assert.equal(whyNot(second, { sets: 1 }), 'sets');
  assert.equal(whyNot(games(match({ sets: 3 }), '01'), { sets: 1 }), null);
  assert.equal(whyNot(games(match(), '0101010'), { games: 4 }), null); // 4–3
  assert.equal(whyNot(games(match(), '01010'), { games: 4 }), null);
  assert.equal(whyNot(games(match(), '00100'), { games: 4 }), 'past'); // 4–1 would have been over
  assert.equal(whyNot(games(match(), '010101010'), { games: 4 }), 'past');
  const decider = games(match({ sets: 3 }), '000000' + '111111');
  assert.equal(whyNot(decider, { final: 'tiebreak' }), null);
  assert.ok(stateOf(on(decider, { final: 'tiebreak' }).match).tiebreak.match);
  assert.equal(said(on(decider, { final: 'tiebreak' }, { server: true }).call), 'Match tie-break. First to ten. Morag to serve.');
  assert.equal(whyNot(points(decider, '0'), { final: 'tiebreak' }), 'final');
  const tie = on(decider, { final: 'tiebreak' }).match;
  assert.ok(canSettle(tie));
  assert.equal(stateOf(on(tie, { final: 'set' }).match).tiebreak, null);
  const alone = points(match({ games: 0 }), '01');
  assert.equal(whyNot(alone, { games: 6 }), 'tiebreak');
  assert.equal(whyNot(games(match({ games: 0 }), '0'), { games: 6 }), 'over');
  // before the first point, anything
  for (const format of [{ sets: 3 }, { games: 0 }, { games: 8 }, { games: 4, deciding: true }]) { const m = on(match(), format); assert.equal(whyNot(match(), format), null); assert.equal(m.match.earlier, undefined); assert.deepEqual(m.call, []); }
  assert.ok(stateOf(on(match(), { games: 0 }).match).tiebreak.match);
});

test('a point taken back after the rules were changed leaves them changed', () => {
  const m = on(games(match({ sets: 3 }), '01'), { games: 4 }).match;
  const next = points(m, '0');
  assert.deepEqual({ ...takeBack(next, later(next)).match, rev: 0, at: 0 }, { ...m, rev: 0, at: 0 });
  const before = takeBack(m, later(m)).match;
  assert.equal(shown(before), ' | 1–0 | 0–40');
  assert.equal(before.setup.format.games, 4);
  assert.equal(before.earlier[0].to, before.won.length);
  assert.equal(shown(games(points(before, '1'), '000')), '4–1 | 0–0 | 0–0');
});

test('put right on the Watch, or on its page, each set is what it was to', () => {
  const m = games(on(games(match({ sets: 3, games: 4 }), '0000' + '01'), { games: 6 }).match, '01');
  assert.equal(shown(m), '4–0 | 2–2 | 0–0');
  const put = setScore(m, [5, 4], [0, 0], later(m));
  assert.equal(shown(put), '4–0 | 5–4 | 0–0');
  assert.equal(resultOf(games(put, '0')).words, 'Morag beat Sam 4–0 6–4');
  const over = games(m, '0000');
  assert.equal(resultOf(over).words, 'Morag beat Sam 4–0 6–2');
  const edited = editMatch(over, { sets: [[4, 2], [6, 2]] });
  assert.equal(resultOf(edited).words, 'Morag beat Sam 4–2 6–2');
  assert.equal(resultOf(editMatch(over, { sets: [[4, 0], [7, 5]] })).words, 'Morag beat Sam 4–0 7–5');
  assert.equal(withSets(over, [[6, 4], [6, 2]]), null); // the first was to four
  // who played, alone
  assert.equal(resultOf(editMatch(over, { players: [['Ana', ''], ['Ben', '']] })).words, 'Ana beat Ben 4–0 6–2');
});

test('taken up again days later, the days between are no part of it', () => {
  const won = games(match({ games: 4 }), '0000');
  const m = playUnder(won, { games: 6 }, {}, won.at + 5 * 86400000).match;
  const end = games(m, '00');
  const long = (x) => statsOf(x).minutes;
  assert.ok(long(end) - long(won) < 10, `${long(end)} minutes`);
});

test('any match, any rules, any time: what was played stays, and every figure of it can be worked out', () => {
  const random = (seed) => { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const LENGTHS = [{ sets: 3, games: 6 }, { sets: 3, games: 4 }, { sets: 1, games: 6 }, { sets: 1, games: 4 }, { sets: 1, games: 8 }];
  let changes = 0;
  const kept = [];
  let again = 0;
  for (let seed = 1; seed <= MANY; seed++) {
    const rnd = random(seed * 7919);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const format = () => ({ ...pick(LENGTHS), final: pick(['set', 'tiebreak']), deciding: rnd() < 0.5 });
    let m = match(format(), seed % 3 ? names : [['Morag', 'Ewan'], ['Priya', 'Sam']]);
    const lean = 0.5 + (rnd() - 0.5) * 0.2;
    for (let n = 0; n < 420; n++) {
      if (rnd() < (isOver(m) ? 0.8 : 0.03)) {
        const to = format();
        const was = stateOf(m);
        const won = isOver(m);
        const why = whyNot(m, to);
        const { match: next, call } = playUnder(m, to, { server: true }, m.at + 60000);
        if (why) { assert.equal(next, m); assert.deepEqual(call, []); continue; }
        changes++;
        again += won ? 1 : 0;
        const s = stateOf(next);
        const at = `match ${seed}, point ${m.won.length}: ${formatWords(m.setup.format)} to ${formatWords(next.setup.format)}, ${shown(m)} to ${shown(next)}`;
        assert.equal(s.over, false, at);
        assert.equal(next.won, m.won, at);
        assert.deepEqual([s.format.sets, s.format.games, s.format.deciding], [next.setup.format.sets, next.setup.format.games, next.setup.format.deciding], at);
        // every game that was won still is, and where a set was finished it is still that, but for the last of one taken up again
        const total = (x) => [0, 1].map((side) => x.sets.filter((q) => !q.match).reduce((k, q) => k + q.games[side], 0) + x.games[side] - (x.over && !x.sets.at(-1).match ? x.sets.at(-1).games[side] : 0));
        assert.deepEqual(total(s), total(was), at);
        const stays = was.over ? was.sets.slice(0, -1) : was.sets;
        assert.deepEqual(s.sets.slice(0, stays.length), stays, at);
        if (!was.over) assert.deepEqual(board(s).points, board(was).points, at);
        assert.equal(serverNow(s) === serverNow(was) || was.over, true, at);
        assert.deepEqual(readMatch(JSON.parse(JSON.stringify(next))), readMatch(next), at);
        assert.deepEqual(stateOf(readMatch(JSON.parse(JSON.stringify(next)))), s, at);
        for (const l of call) assert.ok(l.words, at);
        idsOf(call);
        m = next;
        if (rnd() < 0.3) { // put right, and as it is on its page
          const g = s.tiebreak && s.tiebreak.match ? s.games : s.games.map((x, i) => (i === (seed & 1) ? x + 1 : x));
          const put = setScore(m, g, null, m.at + 5000);
          if (put !== m) assert.ok(stateOf(put).over || stateOf(put).sets.length > s.sets.length || (s.tiebreak && s.tiebreak.match) || stateOf(put).games.join() === g.join(), `${at}: put to ${g}`);
        }
      } else if (rnd() < 0.05 && m.won) m = takeBack(m, m.at + 1000).match;
      else if (!isOver(m)) m = give(m, rnd() < lean ? 0 : 1, {}, m.at + 30000).match;
      else break;
    }
    if (!m.won) continue;
    if (!isOver(m)) m = endMatch(m, m.at + 1000).match;
    const result = resultOf(m);
    const same = editMatch(m, { sets: result.sets });
    assert.ok(same, `match ${seed}: ${result.words} can’t be put as it is: ${JSON.stringify(m.earlier)}`);
    assert.equal(resultOf(same).words, result.words, `match ${seed}: ${JSON.stringify(m.earlier)} ${JSON.stringify(m.setup.format)} ${m.won.length} ${m.ended} | ${JSON.stringify(same.earlier)} ${same.won === m.won}`);
    assert.equal(same.won, m.won, `match ${seed}: put as it is, its points are others`);
    assert.deepEqual(resultOf(turned(m)).sets, result.sets.map(([a, b]) => [b, a]));
    try {
      const stats = statsOf(m);
      for (const f of [() => tellingOf(stats), () => momentsOf(m, stats), () => taleOf(m, stats), () => gamesIn(m, ['Morag', 'Sam']), () => showOf(m), () => serverOf(m), () => partsOf(m, stats),
        () => flowIn(stats.flow, 300, 200), () => setEnds(stats), () => setWords(m, stats, 300), () => standing(m, stats, stats.flow.length - 1), () => inParagraphs(summaryOf(m)), () => factsOf(m), () => liveOf(m), () => soFar(m)]) f();
      // the heavier ones, of one in seven
      if (seed % 7 === 0) {
        const plot = plotOf(m);
        reelOf(m, plot); ownTelling(m, plot, USUAL); reportOf(m, { paragraphs: inParagraphs(summaryOf(m)) }); askSummary(m); askLive(m); linesAhead(games(startMatch(m.setup, T0), '0'));
      }
    } catch (e) { throw new Error(`match ${seed}: ${result.words} ${JSON.stringify(m.earlier)} ${JSON.stringify(m.setup.format)} ${m.won}\n${e.stack.split('\n').slice(0, 6).join(' <- ')}`); }
    kept.push(m);
  }
  assert.ok(changes > 700 && again > 150, `${changes} changes, ${again} taken up again`);
  trendsOf(kept.slice(0, 40)); playerOf(kept.slice(0, 60), 'Morag'); overallOf(kept.slice(0, 6));
});

/* What iPhone and the Watch say to each other of it (state.js). */
const FORMAT = { sets: 1, games: 6, final: 'set', deciding: false, timed: false, warm: false };
const begun = (format = FORMAT, at = T0) => startMatch({ kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 0, format }, at);
const plays = (m, sides, side = (g) => Number(g)) => { let out = m; for (const g of sides) for (let i = 0; i < 4; i++) out = give(out, side(g), {}, out.at + 20000).match; return out; };
const mine = (more) => ({ match: null, matches: [], people: [], renames: [], gone: [], dropped: [], cleared: '', calls: '', start: null, ended: null, rules: null, ...more });
const word = (match, sentAt, more) => ({ by: 'watch', match, people: [], ruled: 0, sentAt, ...more });

test('a match taken up again stands over the copy of it that is over, put away there or not, and is over once', () => {
  const won = plays(begun(), '000000');
  let m = takeIn(takeIn(mine(), word(won, won.at + 1000)), word(null, won.at + 5000, { cleared: won.id }));
  assert.deepEqual([m.match, m.matches.length, m.cleared, m.changes], [null, 1, won.id, true]);
  // asked for here: on its way with the match in it, which stays where it is until the Watch has it
  const start = playOnOf(m.matches[0], { sets: 3 }, won.at + 60000);
  assert.deepEqual([start.id, start.setup.format.sets, start.match.won, askOf(start)], [won.id, 3, won.won, `${won.id} ${won.at + 60000}`]);
  assert.deepEqual(readStart(JSON.parse(JSON.stringify(start)), won.at + 61000), start);
  assert.equal(readStart({ ...start, match: begun() }, won.at + 61000), null, 'one that isn’t over');
  m = { ...m, start };
  // what is still on its way of how it stood changes nothing
  for (const late of [word(won, won.at + 61000, { cleared: '' }), { by: 'watch', finished: won }, word(null, won.at + 62000, { cleared: won.id })]) {
    m = takeIn(m, late);
    assert.deepEqual([m.start, m.matches.length], [start, 1]);
  }
  const on = playUnder(won, start.setup.format, {}, won.at + 70000).match;
  const playing = takeIn(m, word(on, on.at + 1000, { ruled: start.at }));
  assert.deepEqual([playing.match.id, playing.match.setup.format.sets, playing.start, playing.matches.length, playing.cleared], [won.id, 3, null, 0, '']);
  assert.deepEqual(takeIn(playing, { by: 'watch', finished: won }).matches, [], 'as it was won before, come late');
  const done = plays(on, '000000');
  const over = takeIn(takeIn(playing, word(done, done.at + 1000, { ruled: start.at })), { by: 'watch', finished: done });
  assert.deepEqual([over.matches.length, resultOf(over.matches[0]).sets], [1, [[6, 0], [6, 0]]]);
  // taken up again there by itself, and taken back there: over as it was
  const back = takeIn(takeIn(mine(), word(won, won.at + 1000)), word(on, on.at + 1000));
  assert.deepEqual([back.match.won, isOver(back.match), back.matches.length], [won.won, false, 0]);
  const undone = { ...won, rev: on.rev + 1 };
  assert.deepEqual(takeIn(back, word(undone, on.at + 9000)).matches.map((x) => x.rev), [undone.rev]);
});

test('one ended here is played on; another in play there is shown in its place, and called only if it is the one asked for', () => {
  const m = plays(begun({ ...FORMAT, sets: 3 }), '00100');
  let my = letGo(takeIn(mine(), word(m, m.at + 1000)), m.at + 2000, true);
  assert.deepEqual([my.match, my.matches.length, my.ended.id], [null, 1, m.id]);
  const start = playOnOf(my.matches[0], {}, m.at + 5000);
  my = { ...my, start };
  // the Watch was away: it has it in play as it was, which isn't it taken up again
  const away = takeIn(my, word(m, m.at + 6000));
  assert.deepEqual([away.start, away.match], [start, null]);
  const on = playUnder(my.matches[0], start.setup.format, {}, m.at + 7000).match;
  const playing = takeIn(away, word(on, on.at + 500, { ruled: start.at }));
  assert.deepEqual([playing.match.won, playing.start, playing.matches.length, playing.ended], [m.won, null, 0, null]);
  // done there and taken back at once, and only that is heard; or not to be had there after all
  const back = takeIn(away, word({ ...my.matches[0], rev: on.rev + 1 }, on.at + 9000, { ruled: start.at }));
  assert.deepEqual([back.start, back.matches.length, isOver(back.matches[0])], [null, 1, true]);
  assert.equal(takeIn(my, word(null, m.at + 8000, { ruled: start.at })).start, null);
  assert.equal(takeIn(my, word(null, m.at + 8000, { ruled: start.at - 1 })).start, start);
  // refused
  const other = plays(begun(FORMAT, m.at + 3000), '0');
  const busy = takeIn(my, word(other, other.at + 1000, { refused: askOf(start) }));
  assert.deepEqual([busy.start, busy.match.id, busy.matches.length], [null, other.id, 1]);
  assert.equal(calledOn({ match: other, calls: '', calledAt: 0 }, start), false);
  assert.equal(calledOn({ match: on, calls: '', calledAt: 0 }, start), true);
});

test('its rules changed here are told until the Watch has taken them in, or the match is over', () => {
  const m = plays(begun({ ...FORMAT, sets: 3 }), '0010');
  const rules = newRules(m, { format: { games: 4 }, until: null }, m.at + 1000);
  assert.deepEqual([rules.id, rules.format.sets, rules.format.games, rules.until], [m.id, 3, 4, 0]);
  assert.equal('until' in newRules(m, { format: {} }), false);
  assert.deepEqual(readRules(JSON.parse(JSON.stringify(rules))), rules);
  assert.equal(readRules({ id: m.id }), null);
  const my = { ...takeIn(mine(), word(m, m.at + 500)), rules };
  assert.equal(takeIn(my, word(give(m, 0, {}, m.at + 3000).match, m.at + 3500)).rules, rules);
  assert.equal(takeIn(my, word(m, m.at + 3500, { ruled: rules.at })).rules, null);
  assert.equal(takeIn(my, word(endMatch(m, m.at + 3000).match, m.at + 3500)).rules, null);
  assert.equal(letGo(my, m.at + 4000).rules, null);
  const { ruled, ...old } = word(m, m.at + 3500);
  assert.equal(takeIn(my, old).changes, false, 'a Watch app from before it');
});
