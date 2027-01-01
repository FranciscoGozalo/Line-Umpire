// How the app is laid out (src/ui/shape.js), the line of a match and the words on it (src/core/chart.js), and a match being
// set up on iPhone (src/core/setup.js).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { curve, flowIn, heartIn, heightAt, lengthOf, marksOf, placed, setEnds, setWords, standing, through, wordsBy } from '../src/core/chart.js';
import { asks, boardOf, editMatch, endMatch, formatOf, formatWords, give, playBegins, readMatch, resultOf, serverOf, servesFirst, setScore, setupOf, startMatch, stateOf, tossIs, waiting } from '../src/core/match.js';
import { rivalryOf, rosterOf, tallyOf } from '../src/core/players.js';
import { pastMatches, sampleFor } from '../src/core/sample.js';
import { warmBy, warmFor } from '../src/core/score.js';
import { youOf } from '../src/core/players.js';
import { afresh, emptySeat, lengths, named, nobody, ruled, rules, seat, seatOf, seatsOf, serverPicked, servers, warmUpFor } from '../src/core/setup.js';
import { asOpened, opens, takeIn } from '../src/core/state.js';
import { hours, statsOf } from '../src/core/stats.js';
import { CAP, columnHolds, FIGURES, fitted, groupLong, LINE, PAD, PLACES, shapeFor, sizeFor, STATUS, TOP_WIDE, widthOf } from '../src/ui/shape.js';
import { SHAPES } from '../tools/preview.mjs';

const inset = ([top, right, bottom, left]) => ({ top, right, bottom, left });
const all = SHAPES.map(([name, w, h, i]) => [name, shapeFor(w, h, inset(i)), w, h, i]);

test('each shape of screen has its own layout, by its size alone', () => {
  assert.deepEqual(Object.fromEntries(all.map(([name, s]) => [name, s.kind])), {
    'iphone-upright': 'phone', 'iphone-sideways': 'low', 'duo-closed-upright': 'closed', 'duo-closed-sideways': 'low', 'duo-open-upright': 'tall', 'duo-open-sideways': 'open',
  });
  // the smallest and the largest iPhones there are
  assert.equal(shapeFor(375, 667, { top: 20 }).kind, 'phone');
  assert.equal(shapeFor(440, 956, { top: 62, bottom: 34 }).kind, 'phone');
  assert.equal(shapeFor(667, 375, {}).kind, 'low');
});

test('on an open Duo nothing lies across the fold', () => {
  const open = all.find(([n]) => n === 'duo-open-sideways')[1];
  const tall = all.find(([n]) => n === 'duo-open-upright')[1];
  assert.equal(open.mid, open.w / 2);
  assert.equal(tall.mid, tall.h / 2);
  assert.ok(open.pad.l + open.room < open.mid && open.apart > 20 && tall.apart > 20);
});

test('the points are as large as they can be and stay inside their half, clear of the system', () => {
  for (const [name, s, w, h, i] of all) {
    const across = s.points * FIGURES;
    assert.ok(across <= s.room + 1, `${name}: two figures fit across`);
    assert.ok(s.points >= 120, `${name}: ${s.points}`);
    if (s.side) {
      assert.ok(s.pad.l + across <= s.mid, `${name}: theirs end before the middle`);
      assert.ok(s.mid + s.apart + across <= w - i[1], `${name}: yours end before the system's side`);
      assert.ok(s.points * CAP <= h - s.pad.t - s.pad.b, name);
    } else {
      assert.ok(s.points * CAP + s.apart <= Math.min(s.mid - s.pad.t, h - s.pad.b - s.mid), `${name}: each half holds its own`);
    }
    for (const [side, at] of [['t', 0], ['r', 1], ['b', 2], ['l', 3]]) assert.ok(s.pad[side] >= i[at], `${name}: words keep clear of the system's ${side}`);
  }
});

test('words are set as large as their room lets them, between two sizes', () => {
  assert.equal(sizeFor('Ana', 400, 56), 56);
  assert.equal(sizeFor('Maximiliana & Christopher', 100, 30, 15), 15);
  assert.ok(sizeFor('Maximiliana', 300, 80) < 80);
});

test('the line of a match takes all its room, and its words lie clear of it, of each other and of the edges', () => {
  for (const match of pastMatches()) {
    const stats = statsOf(match);
    for (const [w, h] of [[286, 150], [345, 210], [520, 180], [396, 260], [180, 110]]) {
      const { x, y } = flowIn(stats.flow, w, h);
      for (const i of stats.flow.keys()) assert.ok(x(i) >= 0 && x(i) <= w && y(i) >= 0 && y(i) <= h);
      const words = placed(marksOf(stats, stateOf(match).winner), stats.flow, w, h, setEnds(stats).slice(0, -1));
      for (const m of words) {
        assert.ok(m.left >= 0 && m.left + m.width <= w && m.top >= -4 && m.top + m.height <= h + 4);
        stats.flow.forEach((v, i) => assert.ok(!(x(i) > m.left && x(i) < m.left + m.width && y(i) > m.top && y(i) < m.top + m.height), 'over the line'));
      }
      if (words.length === 2) {
        const [a, b] = words;
        assert.ok(a.left + a.width < b.left || b.left + b.width < a.left || a.top + a.height < b.top || b.top + b.height < a.top);
      }
      const sets = setWords(match, stats, w);
      for (let i = 1; i < sets.length; i++) if (!sets[i].right) assert.ok(sets[i].left > sets[i - 1].left + sets[i - 1].words.length * 6);
    }
    assert.equal(setEnds(stats).at(-1), lengthOf(stats));
    assert.equal(lengthOf(stats), stats.played);
assert.equal(standing(match, stats, stats.played), boardOf(match).sets.map((x) => x.join('–')).join('   '));
  }
});

test('a match’s line is as long as the match, with the games nobody saw', () => {
  const started = (sets) => startMatch({ kind: 'singles', players: [['Ana', ''], ['Ben', '']], server: 0, format: { sets } }, Date.UTC(2026, 11, 30, 12));
  const played = (from, who) => [...who].reduce((m, g) => { for (let i = 0; i < 4; i++) m = give(m, Number(g), {}, m.at + 25000).match; return m; }, from);
  const stopped = (m) => endMatch(m, m.at).match;
  const first = '0101010100'; // 6–4
  const second = '110101011'; // 3–6
  const right = (m, games) => setScore(m, games, [0, 0], m.at + 1000);
  for (const [m, score] of [
    // put right on the Watch, and the third set played to its end after it
    [played(right(played(started(3), `${first}11`), [2, 4]), '11' + '00000' + '0'), '6–4 2–6 6–0'],
    [stopped(played(right(played(started(3), first + second), [3, 2]), '0')), '6–4 3–6 4–2'],
    // or put in on iPhone
    [editMatch(stopped(played(started(3), first + second)), { sets: [[6, 4], [3, 6], [6, 2]] }), '6–4 3–6 6–2'],
    [editMatch(stopped(played(started(3), first)), { sets: [[6, 4], [3, 6], [10, 7]], final: 'tiebreak' }), '6–4 3–6 10–7'],
    [editMatch(stopped(played(started(1), '01010')), { sets: [[6, 2]] }), '6–2'],
  ]) {
    assert.ok(resultOf(m).words.includes(score), `${resultOf(m).words}, not ${score}`);
    const stats = statsOf({ ...m, pulse: [...m.won].map((_, i) => 120 + (i % 30)) });
    assert.ok(stats.unseen, score);
    assert.equal(lengthOf(stats), m.won.length);
    const ends = setEnds(stats);
    assert.equal(ends.length, score.split(' ').length, `${score} ends at ${ends}`);
    assert.ok(ends.every((n, i) => !i || n > ends[i - 1]) && ends.at(-1) === lengthOf(stats));
    for (const w of [260, 345, 520]) {
      assert.ok(setWords(m, stats, w).every((s) => s.words));
      const heart = heartIn(stats.pulse, lengthOf(stats), w, 116);
      assert.ok(heart.end.x <= w && heart.top.x <= w);
    }
  }
});

test('how things stood at any point of a match, in figures', () => {
  const match = pastMatches()[0];
  const stats = statsOf(match);
  assert.equal(standing(match, stats, 0), '0–0');
  assert.match(standing(match, stats, 1), /^0–0 {3}(15–0|0–15)$/);
  for (let n = 0; n <= stats.played; n++) assert.ok(!/undefined|NaN|null/.test(standing(match, stats, n)));
});

const setup = setupOf({ kind: 'doubles', players: [['Ana', 'Ben'], ['Cat', 'Dan']], server: 0, format: { sets: 3, final: 'tiebreak' } });

test('who serves first is one of the players', () => {
  const on = (x) => servers(x).map((one) => one.name);
  assert.deepEqual(on(setup), ['Ana', 'Ben', 'Cat', 'Dan']);
  assert.deepEqual(on(setupOf(null)), ['You', 'Opponent']);
  assert.deepEqual(on({ ...setup, players: [['Ana', ''], ['', '']] }), ['Ana', 'Opponents'], 'a pair not both known, as a side');
  assert.deepEqual(serverPicked('11'), { server: 1, player: 1 });
  assert.deepEqual(serverPicked('0'), { server: 0, player: null });
});

// Francisco, 27 December 2026: "Shouldn't toss a coin be part of the match itself?"; "Warm up is before toss"
test('a match begun waits for who serves first, by the coin or by hand, and then for play', () => {
  const t = Date.UTC(2026, 11, 27, 10, 0);
  const one = setupOf({ players: [['Ana', ''], ['Ben', '']] });
  const kept = (m) => readMatch(JSON.parse(JSON.stringify(m)));
  const begun = waiting(startMatch(one, t));
  assert.deepEqual([kept(begun).waits, asks(begun)], ['server', null]);
  // the coin: what they chose, and play once they are in their places, which is when its time begins
  const tossed = tossIs(begun, { won: 0, serve: false }, t + 60000);
  assert.deepEqual([tossed.waits, tossed.setup.server, kept(tossed).toss], ['play', 1, { won: 0, serve: false }]);
  assert.equal(tossIs(tossed, { won: 1, serve: false }), tossed, 'once');
  const on = playBegins(tossed, t + 90000);
  assert.deepEqual([on.waits, on.from, kept(on).waits], [null, t + 90000, null]);
  // by hand, all of it at once
  const said = servesFirst(begun, 1, null, t + 5000);
  assert.deepEqual([said.waits, said.setup.server, said.toss, said.from], [null, 1, null, t + 5000]);
  // in doubles, after a toss which of the pair is still to be said; said by name there is nothing more to ask
  const two = tossIs(waiting(startMatch(setup, t)), { won: 1, serve: true }, t);
  assert.equal(asks(two), 1);
  const which = servesFirst(two, 1, 1, t + 9000);
  assert.deepEqual([which.waits, serverOf(which), which.toss], [null, 1, { won: 1, serve: true }]);
  const side = servesFirst(waiting(startMatch(setup, t)), 0, null, t);
  assert.deepEqual([side.waits, asks(side)], ['play', 0], 'a side alone, as the Watch has it');
  assert.equal(servesFirst(waiting(startMatch(setup, t)), 0, 1, t).waits, null);
  // a match over, or with a point in it, waits for nothing
  assert.equal(kept(endMatch(begun, t).match).waits, null);
  assert.equal(readMatch({ ...on, waits: 'server', won: '0' }).waits, null);
  assert.equal(readMatch({ ...begun, waits: 'anything' }).waits, null);
});

test('what is said here of how a match opens is shown at once, and goes to the Watch until it is done', () => {
  const t = Date.UTC(2026, 11, 27, 10, 0);
  const begun = waiting(startMatch(setupOf({ ...setup, kind: 'singles', format: { warm: true } }), t));
  const warm = { until: t + 300000 };
  // said while the Watch was away, one after another: it hears all of it at once
  let said = opens(null, begun, { warm: true }, t + 1000);
  assert.deepEqual(asOpened({ match: begun, warm, opens: said }), { match: begun, warm: null });
  said = opens(said, begun, { toss: { won: 1, serve: true } }, t + 2000);
  assert.deepEqual([asOpened({ match: begun, warm, opens: said }).match.waits, asOpened({ match: begun, warm, opens: said }).match.setup.server], ['play', 1]);
  said = opens(said, begun, { play: true }, t + 3000);
  assert.deepEqual(said, { warm: true, toss: { won: 1, serve: true }, play: true, id: begun.id, at: t + 3000 });
  assert.equal(asOpened({ match: begun, warm, opens: said }).match.waits, null);
  // nothing of one match is said of another, nor once it is being played
  assert.deepEqual(opens(said, { ...begun, id: 'x' }, { warm: true }, 5), { warm: true, id: 'x', at: 5 });
  assert.equal(asOpened({ match: playBegins(begun, t), warm: null, opens: said }).match.waits, null);
  // forgotten once the Watch has done it, or has another match, or none
  const mine = { match: begun, matches: [], people: [], warm, opens: said };
  const word = (match, more) => ({ by: 'watch', match, sentAt: t + 4000, ...more });
  assert.equal(takeIn(mine, word(begun, { opened: t + 2000, warm })).opens, said, 'an earlier one');
  assert.equal(takeIn(mine, word(begun, { opened: t + 3000 })).opens, null);
  assert.equal(takeIn(mine, word(startMatch(setup, t + 60000))).opens, null);
  assert.equal(takeIn(mine, word(null)).opens, null);
});

test('a word of the Watch’s that a later one has passed on the way puts nothing back', () => {
  const t = Date.UTC(2026, 11, 30, 10, 0);
  const begun = waiting(startMatch(setupOf({ ...setup, kind: 'singles', format: { warm: true } }), t));
  const word = (minutes, at) => ({ by: 'watch', match: begun, sentAt: t + at, opened: t + at - 100, minutes: true, warm: { until: t + minutes * 60000, added: minutes - 5 } });
  const first = { match: begun, matches: [], people: [], warm: { until: t + 5 * 60000 }, opens: null };
  // a minute added, and another: each is answered by a message and by the context, and the first one's context is the last to come
  const mine = takeIn(takeIn(first, word(6, 1000)), word(7, 1400));
  assert.equal(takeIn(mine, word(6, 1000)), mine);
  assert.deepEqual(takeIn(mine, word(7, 1400)).warm, mine.warm, 'the same one by its other way');
  assert.equal(takeIn(mine, word(8, 1800)).warm.added, 3);
  // the warm-up ended meanwhile, or the match let go of: it doesn't come back
  const ended = takeIn(mine, { ...word(7, 2000), warm: undefined });
  assert.equal(ended.warm, null);
  assert.equal(takeIn(ended, word(7, 1400)).warm, null);
  // a finished match comes by itself, and says nothing of when
  const over = { ...startMatch(setup, t - 7200000), won: '0' };
  assert.equal(takeIn(mine, { by: 'watch', finished: endMatch(over, t - 3600000).match }).matches.length, 1);
  // the Watch's clock put back: what it says counts all the same
  assert.equal(takeIn(mine, word(9, 1400 - 3600000)).warm.added, 4);
});

test('players are ticked into the seats one after another, and out again', () => {
  let s = setupOf({ kind: 'doubles' });
  let at = emptySeat(s);
  assert.ok(nobody(s));
  for (const name of ['Ana', 'Ben', 'Cat', 'Dan']) ({ setup: s, at } = seat(s, name, at));
  assert.deepEqual(s.players, [['Ana', 'Ben'], ['Cat', 'Dan']]);
  assert.equal(emptySeat(s), null);
  // full: the next takes the seat still being filled
  assert.deepEqual(seat(s, 'Eve', at).setup.players, [['Ana', 'Ben'], ['Cat', 'Eve']]);
  // one already in goes out, and theirs is the seat to fill
  const out = seat(s, 'ben', at);
  assert.deepEqual(out.setup.players, [['Ana', ''], ['Cat', 'Dan']]);
  assert.deepEqual(out.at, { side: 0, i: 1 });
  assert.deepEqual(seat(out.setup, 'Eve', out.at).setup.players[0], ['Ana', 'Eve']);
  // in singles a partner nobody sees is never left to come back twice
  const singles = { ...s, kind: 'singles' };
  assert.equal(seatsOf(singles).length, 2);
  assert.equal(seatOf(singles, 'Ben'), null);
  assert.deepEqual(seat(singles, 'Ben', { side: 1, i: 0 }).setup.players, [['Ana', ''], ['Ben', 'Dan']]);
});

test('the players kept, A to Z, each with how they have done', () => {
  const list = rosterOf(['Zoe', 'morag', 'Ewan'], pastMatches());
  assert.deepEqual(list.map((p) => p.name), ['Ewan', 'morag', 'Zoe']);
  assert.deepEqual([list[1].played, list[1].won], [3, 2]);
  assert.deepEqual([list[2].played, list[2].won], [0, 0]);
});

test('a name is cleaned as it is kept', () => {
  assert.equal(named(setup, 1, 0, 'eve').players[1][0].toLowerCase(), 'eve');
  assert.deepEqual(named(setup, 1, 0, 'Eve').players[0], ['Ana', 'Ben']);
});

test('how long a match is: one of four, and with sets to play they can be short ones', () => {
  const on = (x) => [...lengths(x), ...rules(x).score, ...rules(x).clock].filter((i) => i.on).map((i) => i.id);
  const ids = (x) => [...rules(x).score, ...rules(x).clock].map((i) => i.id);
  const pick = (...of) => of.reduce((x, id) => setupOf(ruled(x, id)), setup);
  const words = (...of) => formatWords(pick(...of).format);
  assert.equal(words('short'), 'Best of three short sets · match tie-break');
  assert.equal(words('one', 'short'), 'One short set');
  assert.equal(words('pro', 'deciding'), 'Pro set · sudden-death deuce');
  assert.equal(words('deciding', 'tiebreak'), 'Match tie-break');
  assert.deepEqual(on(setup), ['three', 'final']);
  assert.deepEqual(on(pick('tiebreak')), ['tiebreak']);
  // one thing changes at a time
  assert.equal(ruled(ruled(setup, 'one'), 'three').format.final, 'tiebreak');
  assert.deepEqual(on(pick('deciding', 'warm', 'timed')), ['three', 'final', 'deciding', 'warm', 'timed']);
  // and nothing is asked that it has no use for
  assert.deepEqual([ids(pick('one')), ids(pick('pro')), ids(pick('tiebreak'))], [['short', 'deciding', 'warm', 'timed'], ['deciding', 'warm', 'timed'], ['warm']]);
  assert.deepEqual([pick('short', 'one').format.games, pick('short', 'pro').format.games, pick('pro', 'three').format.games], [4, 8, 6]);
  // a match kept before there were any but sets to six, and what can’t be read
  for (const f of [{ sets: 1 }, { sets: 3, games: 8 }, { sets: 3, games: 0 }, { sets: 1, games: 5 }]) assert.equal(formatOf(f).games, 6);
});

test('the warm-up comes before a match, and is no part of how long it was', () => {
  const warm = setupOf(ruled(setup, 'warm'));
  assert.equal(warm.format.warm, true);
  assert.equal(formatWords(warm.format), formatWords(setup.format), 'nor of what kind it was');
  const t = Date.UTC(2026, 11, 26, 10, 0);
  let m = playBegins(startMatch(setupOf({ ...warm, kind: 'singles', format: { sets: 1, games: 0, warm: true } }), t), t + 300000);
  for (let i = 1; i <= 10; i++) m = give(m, 0, {}, t + 300000 + i * 30000).match;
  assert.deepEqual([m.when[0], m.when.at(-1), resultOf(m).minutes, statsOf(m).minutes], [30, 300, 5, 5]);
  assert.equal(readMatch(JSON.parse(JSON.stringify(m))).from, t + 300000);
  assert.equal(playBegins(m, t), m, 'and once there is a point there is no going back to it');
  // iPhone hears of it from the Watch, for as long as it lasts
  const begun = startMatch(warm, t);
  const mine = takeIn({ match: null, matches: [], people: [] }, { by: 'watch', match: begun, sentAt: t, warm: { until: t + 300000 } });
  assert.deepEqual(mine.warm, { until: t + 300000 });
  const over = (called) => takeIn(mine, { by: 'watch', match: begun, sentAt: t + 1000, warm: { until: t + 300000, called } }).warm;
  assert.deepEqual([over(true), over(false)], [{ until: t + 300000, called: true }, { until: t + 300000 }], 'whether it has been called as over');
  assert.equal(takeIn(mine, { by: 'watch', match: playBegins(begun, t + 100000), sentAt: t + 100000 }).warm, null);
  assert.equal(takeIn(mine, { by: 'watch', sentAt: t + 100000 }).warm, null, 'nor without a match');
});

// Francisco, 30 December 2026: "could the warm-up be variable, defined by the user"
test('a warm-up is as long as they set it, from one minute to twenty, and five until they do', () => {
  const minutes = (x) => warmFor(x.format);
  const kept = (x) => setupOf(JSON.parse(JSON.stringify(x)));
  const warm = setupOf(ruled(setup, 'warm'));
  assert.deepEqual([minutes(warm), 'warmFor' in warm.format], [5, false], 'nothing is kept of the usual five, as apps from before have it');
  const ten = warmUpFor(warm, 10);
  assert.deepEqual([minutes(ten), minutes(kept(ten)), ten.format.warm], [10, 10, true]);
  assert.deepEqual([minutes(warmUpFor(ten, 0)), minutes(warmUpFor(ten, 21)), 'warmFor' in warmUpFor(ten, 5).format], [1, 20, false], 'as far as it goes, and back to five');
  // turned off and on again it is as long as it was, and so it is for the next match
  assert.equal(minutes(setupOf(ruled(setupOf(ruled(ten, 'warm')), 'warm'))), 10);
  assert.deepEqual([minutes(afresh(ten)), afresh(ten).format.warm], [10, true]);
  assert.deepEqual([minutes(setupOf(ruled(ten, 'one'))), minutes(setupOf(ruled(ten, 'three')))], [10, 10], 'however long the match is');
  for (const x of [undefined, null, 'a', 0, -3, 21, 1e9, NaN, {}]) assert.equal(warmFor({ warm: true, warmFor: x }), 5, String(x));
  assert.equal(warmFor(null), 5);
  assert.equal(formatWords(ten.format), formatWords(setup.format), 'and no part of what kind of match it was');
});

// "Allow the warm-up to be increased and reduced after the warm up is already running like the tennis broker does"
test('a warm-up is made a minute longer or shorter as it runs, as The Tennis Broker’s clocks are', () => {
  // as its stepsFrom has it: a minute to go at least, 99 at most, and neither once its time is up
  const can = (left) => [warmBy(left, -1), warmBy(left, 1)];
  assert.deepEqual([can(300), can(120), can(119), can(1), can(0), can(-5), can(98 * 60), can(99 * 60)], [[true, true], [true, true], [false, true], [false, true], [false, false], [false, false], [true, true], [true, false]]);
  const t = Date.UTC(2026, 11, 30, 10, 0);
  const begun = waiting(startMatch(setupOf({ ...setup, kind: 'singles', format: { warm: true } }), t));
  const warm = { until: t + 300000 };
  // said on iPhone it is shown at once; and every word since goes together, the last of them the one that counts
  let said = opens(null, begun, { until: t + 360000 }, t + 1000);
  assert.deepEqual(asOpened({ match: begun, warm, opens: said }), { match: begun, warm: { until: t + 360000, added: 1 } });
  said = opens(said, begun, { until: t + 420000 }, t + 2000);
  assert.deepEqual(asOpened({ match: begun, warm, opens: said }).warm, { until: t + 420000, added: 2 });
  assert.deepEqual(asOpened({ match: begun, warm: { until: t + 420000, added: 2 }, opens: said }).warm, { until: t + 420000, added: 2 }, 'and nothing more once the Watch has it');
  assert.deepEqual(asOpened({ match: begun, warm: { until: t + 300000, called: true }, opens: said }).warm, { until: t + 420000, added: 2 }, 'called again at its new end');
  assert.deepEqual(asOpened({ match: begun, warm, opens: opens(null, begun, { until: t + 180000 }) }).warm, { until: t + 180000, added: -2 });
  assert.deepEqual(asOpened({ match: begun, warm: { until: t + 360000, added: 1 }, opens: opens(null, begun, { until: t + 300000 }) }).warm, { until: t + 300000 }, 'back to where it was');
  assert.equal(asOpened({ match: begun, warm, opens: opens(said, begun, { warm: true }) }).warm, null, 'and over is over');
  // as the Watch says it, until it has done what was said here
  const mine = { match: begun, matches: [], people: [], warm, opens: said };
  const told = (more) => takeIn(mine, { by: 'watch', match: begun, sentAt: t + 3000, ...more });
  assert.deepEqual([told({ warm: { until: t + 360000, added: 1 }, opened: t + 1000 }).opens, told({ warm: { until: t + 420000, added: 2 }, opened: t + 2000 }).opens], [said, null]);
  assert.deepEqual(told({ warm: { until: t + 420000, added: 2, called: false }, opened: t + 2000 }).warm, { until: t + 420000, added: 2 });
  assert.deepEqual(told({ warm: { until: t + 300000, added: 0 } }).warm, warm);
});

test('New Match offers how long a warm-up is where the Watch has one of any length', () => {
  const row = (x, any, behind) => rules(x, any, behind).clock.find((r) => r.id === 'warm');
  const ten = warmUpFor(setupOf(ruled(setup, 'warm')), 10);
  assert.deepEqual([row(ten).minutes, row(ten).on, row(setup).minutes, row(setup).on], [10, true, 5, false]);
  assert.equal(row(ten, false).minutes, null, 'and not with a Watch app from before it');
  assert.match(row(ten, false).detail, /^Five minutes /);
  assert.deepEqual([row(ten, false, true).minutes, row(ten, false, true).detail], [null, 'Five minutes. To set how long, open the latest version of Umpire on Apple Watch.'], 'and what to do about it');
  assert.doesNotMatch(row(ten).detail, /five|\d/i);
  // as the Watch says how things stand it says whether it has it; a finished match by itself says nothing of it
  const t = Date.UTC(2026, 11, 30, 10, 0);
  const mine = { match: null, matches: [], people: [], minutes: null };
  assert.equal(takeIn(mine, { by: 'watch', sentAt: t, minutes: true }).minutes, true);
  assert.equal(takeIn(mine, { by: 'watch', sentAt: t }).minutes, false);
  assert.equal(takeIn({ ...mine, minutes: true }, { by: 'watch', finished: null }).minutes, true);
  assert.equal(takeIn({ ...mine, minutes: true }, null).minutes, true);
});

test('a new match has nobody in it but oneself, and is played as the last was', () => {
  const next = afresh({ ...setup, server: 1, until: 5, step: 1, format: { sets: 1, games: 8 } });
  assert.ok(nobody(next));
  assert.deepEqual([next.kind, next.server, next.format.games, next.until, next.step], ['doubles', 0, 8, undefined, undefined]);
  // but oneself, where it is known who that is: the partner's place and theirs are still to fill
  const mine = afresh({ ...setup, server: 1 }, 'Morag');
  assert.deepEqual([mine.players, emptySeat({ ...mine, kind: 'singles' })], [[['Morag', ''], ['', '']], { side: 1, i: 0 }]);
});

test('You is whoever has sat there most in the latest ten, if they are still kept', () => {
  const as = (...names) => names.map((name, i) => ({ id: String(i), setup: { kind: 'doubles', players: [[name, 'Priya'], ['Sam', 'Ewan']] } }));
  const people = ['Ewan', 'Morag', 'Priya', 'Sam'];
  assert.equal(youOf(people, []), null);
  assert.equal(youOf(people, as('', '')), null);
  // lent for a match, the latest at that; whatever the capitals; those nobody was named in aside
  assert.equal(youOf(people, as('Ewan', '', 'morag', 'Morag')), 'Morag');
  assert.equal(youOf(people, as('Ewan', 'Morag')), 'Ewan');
  // long ago is not now, and somebody taken off the list doesn't come back
  assert.equal(youOf(people, as(...Array(6).fill('Morag'), ...Array(30).fill('Ewan'))), 'Morag');
  assert.equal(youOf(people.filter((p) => p !== 'Morag'), as('Morag', 'Morag')), null);
});

test('every page photographed can be made from the sample', () => {
  for (const q of ['screen=new&step=1', 'screen=board&match=ready', 'screen=board&match=third', 'screen=board&start=away', 'screen=match', 'screen=player', 'screen=voice']) assert.ok(sampleFor(q).state, q);
  assert.equal(sampleFor('match=play'), null);
});

// iOS centres words only in a line as tall as the font's own; in a shorter one large figures ride up, a browser's don't.
test('no words are set in a line shorter than the font’s own', () => {
  const files = ['src/screens', 'src/ui'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
  let seen = 0;
  for (const f of files) {
    const code = readFileSync(f, 'utf8');
    for (const [, size, line] of code.matchAll(/fontSize: ([\d.]+), lineHeight: ([\d.]+)/g)) { seen++; assert.ok(line / size >= LINE, `${f}: ${line} for ${size}`); }
    for (const [, by] of code.matchAll(/lineHeight: Math\.round\(\w+(?: \* ([\w.]+))?\)/g)) { seen++; assert.ok(by === 'LINE' || Number(by) >= LINE, `${f}: ${by}`); }
  }
  assert.ok(seen > 20, String(seen));
});

// Francisco's Duo, 25 December 2026: the page's round buttons ran into the battery's ring, closed and open on its side.
test('the page’s buttons in a Duo’s column stand on the status’s line, clear of it', () => {
  for (const [name, s] of all) {
    if (!s.column) continue;
    assert.equal(s.column.in, 48, name);
    const status = STATUS[s.kind];
    if (status) assert.ok(s.column.top >= status.end + 10, `${name}: ${s.column.top}`);
    assert.ok(s.column.top + 2 * 54 < s.h - s.inset.bottom, `${name}: room for two`);
  }
  assert.equal(all.filter(([, s]) => s.column).length, 3);
});

// Francisco, 29 December 2026: "Trends should be itself own button like home, players, history". Four places are longer than three.
test('the app’s places and a page’s buttons are never one over the other', () => {
  const code = readFileSync('src/ui/tabs.js', 'utf8');
  assert.equal(code.match(/export const TABS = (\[\[.*\]\]);/)[1].match(/\['/g).length, PLACES);
  for (const [name, s] of all) {
    const two = groupLong(2), places = groupLong(PLACES);
    if (s.kind === 'closed' || s.kind === 'open') assert.ok(columnHolds(s), name);
    // the closed Duo on its side: its column holds the places, and the buttons are at the end of the title's line
    if (s.kind === 'low' && s.column) assert.ok(!columnHolds(s) && s.pad.t - PAD + groupLong(1) < s.h - s.pad.b - places, name);
    // an iPhone on its side: both at its end, from the top and from the foot
    if (s.kind === 'low' && !s.column) assert.ok(18 - PAD + two + 12 <= s.h - 12 - places, name);
    // the open Duo upright: names along the top, in the middle, the buttons at the end of the same line
    if (s.kind === 'tall') assert.ok((s.w + TOP_WIDE) / 2 + 12 <= s.w - (s.pad.r - 4 - PAD) - two, name);
  }
});

// WCAG's contrast of a colour laid on another: 'rgba(…)' or '#…' over [r, g, b].
const parse = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(1) : c.match(/[\d.]+/g).map(Number));
const over = (c, ground) => { const [r, g, b, a = 1] = parse(c); return [r, g, b].map((v, i) => v * a + ground[i] * (1 - a)); };
const light = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('every small word on the green card reads, its lights at their strongest', () => {
  const code = readFileSync('src/ui/theme.js', 'utf8');
  const card = code.slice(code.indexOf('export const CARD'), code.indexOf('for (const C of'));
  const [, top, foot, right, , leftColour, left] = card.match(/top: '(#\w+)', foot: '(#\w+)', lamps: \[\[LIME, ([\d.]+)\], \[('(#\w+)'), ([\d.]+)\]\]/).map((x) => x.replace(/'/g, ''));
  const lime = [215, 242, 74];
  // where a lamp is brightest, at the card's top; both at once is more than there ever is
  const lit = [parse(foot).slice(0, 3), over(`rgba(${lime.join(', ')}, ${right})`, parse(top).slice(0, 3)), over(`rgba(${parse(leftColour).slice(0, 3).join(', ')}, ${left})`, parse(top).slice(0, 3))];
  for (const ground of lit) {
    assert.ok(contrast(over(card.match(/soft: '([^']+)'/)[1], ground), ground) >= 4.5, `soft ${contrast(over(card.match(/soft: '([^']+)'/)[1], ground), ground).toFixed(2)}`);
    assert.ok(contrast(lime, ground) >= 4.5, 'lime');
    assert.ok(contrast(over(card.match(/faint: '([^']+)'/)[1], ground), ground) >= 3, 'faint, which is only ever large');
  }
});

test('a name takes no more room than it is thought to', () => {
  for (const [name, room] of [['Morag', 92], ['Opponent', 92], ['Bartholomew', 252], ['Maximiliana', 252], ['Sam', 300]]) {
    const size = fitted(name, room, 60);
    assert.ok(size * widthOf(name) <= room + 0.01 && size >= 13, `${name}: ${size}`);
  }
});

test('two sides over the matches between them, whichever side each was on', () => {
  const past = pastMatches();
  const singles = (a, b) => setupOf({ kind: 'singles', players: [[a, ''], [b, '']] });
  assert.deepEqual(rivalryOf(past, singles('Morag', 'Sam')), { played: 1, won: [1, 0] });
  assert.deepEqual(rivalryOf(past, singles('sam', 'MORAG')), { played: 1, won: [0, 1] });
  assert.deepEqual(rivalryOf(past, singles('Morag', 'Priya')), { played: 0, won: [0, 0] });
  assert.equal(rivalryOf(past, singles('Morag', '')), null);
  assert.deepEqual(rivalryOf(past, setupOf({ kind: 'doubles', players: [['Callum', 'Priya'], ['Morag', 'Ewan']] })), { played: 1, won: [1, 0] });
  assert.equal(rivalryOf(past, setupOf({ kind: 'doubles', players: [['Callum', ''], ['Morag', 'Ewan']] })), null);
  assert.deepEqual(rivalryOf(past, singles('Morag', 'Sam'), past[0].id), { played: 0, won: [0, 0] });
  const all = tallyOf(past);
  assert.deepEqual([all.played, all.won], [4, 3]);
  assert.equal(all.minutes, past.reduce((n, m) => n + statsOf(m).minutes, 0));
  assert.deepEqual([45, 60, 95, 280].map(hours), ['45 min', '1 h', '1½ h', '4½ h']);
});

test('every line is the same curve, and one with a dot at each of its points goes through them and no higher', () => {
  const stats = statsOf(pastMatches()[0]);
  const { x, y, path } = flowIn(stats.flow, 345, 210);
  assert.match(path, /^M[\d.]+ [\d.]+(Q[\d. ]+)+L[\d.]+ [\d.]+$/);
  // y is where the curve is, point by point
  const quads = [...path.matchAll(/Q([\d. ]+)/g)].map((m) => m[1].trim().split(' ').map(Number));
  const start = path.slice(1).split('Q')[0].split(' ').map(Number);
  quads.forEach((q, n) => { const from = n ? quads[n - 1].slice(2) : start; if (!n) return; assert.ok(Math.abs((from[1] + 2 * q[1] + q[3]) / 4 - y(n + 1)) < 0.2 && Math.abs((from[0] + 2 * q[0] + q[2]) / 4 - x(n + 1)) < 0.2); });
  assert.deepEqual([curve([0, 1, 2]), curve([0, 3, 0])], [[0, 1, 2], [0, 1, 0]]);
  const points = [[0, 40], [10, 20], [20, 60], [30, 60], [40, 10]];
  const d = through(points);
  let from = null;
  for (const [, kind, n] of d.matchAll(/([MC])([^MC]+)/g)) {
    const v = n.trim().split(' ').map(Number);
    if (kind === 'C') { const lo = Math.min(from, v[5]); const hi = Math.max(from, v[5]); assert.ok(v[1] >= lo - 0.1 && v[1] <= hi + 0.1 && v[3] >= lo - 0.1 && v[3] <= hi + 0.1); }
    from = v[v.length - 1];
  }
  assert.equal((d.match(/C/g) || []).length, 4);
});

test('a figure stands on the side of its dot that the line isn’t on, inside its room', () => {
  const room = { wide: 46, tall: 22, from: 34, to: 361 };
  const at = (...ys) => ys.map((y, i) => [48 + (299 * i) / (ys.length - 1), y]);
  const runs = (points, n) => { const { left, top } = wordsBy(points, n, room); let k = 0; for (let x = Math.max(left, points[0][0]); x <= Math.min(left + room.wide, points[points.length - 1][0]); x++) { const y = heightAt(points, x); if (y > top && y < top + room.tall) k++; } return k; };
  const over = (points, n) => wordsBy(points, n, room).top < points[n][1];
  // the last match lower than the one before it: the line comes down to it, so the figure is under it
  assert.equal(over(at(60, 80, 70, 150), 3), false);
  assert.equal(over(at(150, 80, 120, 60), 3), true);
  // the highest has it over it; the lowest too where the dip is wide enough to hold it, and under it where it isn’t
  assert.equal(over(at(150, 60, 150), 1), true);
  assert.equal(over(at(60, 150, 60), 1), true);
  assert.equal(over(at(60, 60, 60, 60, 150, 60, 60, 60, 60), 4), false);
  // level all the way: over
  assert.equal(over(at(90, 90, 90), 2), true);
  // whichever it is, and wherever the line goes, it is clear of it and inside the room
  let seed = 7;
  const next = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  for (let n = 0; n < 300; n++) {
    const points = at(...Array.from({ length: 2 + Math.floor(next() * 7) }, () => 34 + next() * 132));
    points.forEach((p, i) => {
      const { left, top } = wordsBy(points, i, room);
      assert.ok(left >= 34 && left + 46 <= 361 && top >= 0 && top + 22 <= 200, `${left} ${top}`);
      if (i === points.length - 1 || i === 0) assert.equal(runs(points, i), 0, JSON.stringify([points, i]));
    });
  }
  // the curve is where it is drawn: at its points, and between them no higher or lower than they are
  const points = at(60, 150, 90, 95);
  for (const p of points) assert.ok(Math.abs(heightAt(points, p[0]) - p[1]) < 1e-9);
  for (let x = 48; x <= 347; x += 3) assert.ok(heightAt(points, x) >= 60 - 1e-9 && heightAt(points, x) <= 150 + 1e-9);
});

/* A page that names something as what it imports is named hides it, and what was imported is then no longer there to be called: New Match failed
   so as soon as two players were chosen (27 December 2026). */
test('no file hides what it imports behind a name of its own', () => {
  const files = [];
  const walk = (at) => { for (const f of readdirSync(at, { withFileTypes: true })) { if (f.isDirectory()) walk(`${at}/${f.name}`); else if (f.name.endsWith('.js')) files.push(`${at}/${f.name}`); } };
  walk(new URL('../src', import.meta.url).pathname);
  assert.ok(files.length > 90);
  const hidden = [];
  for (const f of files) {
    const s = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const ours = [...s.matchAll(/^import [^;]*?\{([^}]*)\} from/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop())).filter(Boolean);
    for (const name of ours) if (new RegExp(`^\\s+(?:const|let) (?:\\[?${name}\\b|\\{[^}=\\n]*\\b${name}\\b(?!:)[^}=\\n]*\\} =)`, 'm').test(s)) hidden.push(`${f.split('/src/')[1]}: ${name}`);
  }
  assert.deepEqual(hidden, []);
});
