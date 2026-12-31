import test from 'node:test';
import assert from 'node:assert/strict';
import { statsOf } from '../src/core/stats.js';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { COINS, TOSS_WAYS, coins, linesOf, recordings, toServe, tossWon, tossed, warmUp, warmedUp, whoFor, words } from '../src/core/calls.js';
import { linesAhead, linesFor, linesWith, tossLines } from '../src/core/ahead.js';
import { AWAY, answered, asks, begin, canSettle, canTakeBack, closing, editMatch, endMatch, fault, formatWords, give, letServe, newer, isOver, readMatch, resultOf, sampleOf, sayAgain, serverOf, serves, setScore, settle, startMatch, startingOn, stateOf, takeBack, timeUp, waiting, warmed, warming, wrongWith } from '../src/core/match.js';
import { HOW, heardOf, idsOf, lineId, nextOf } from '../src/core/lines.js';
import { RATE, partsOf, passageOf, wavOf } from '../src/core/passage.js';
import { LEFT, SOON, START_FRESH, calledOn, leftIn, letGo, letGoIfLeft, readEnded, readMatches, readStart, remember, restOf, saysOf, startOf, takeIn, withMatch } from '../src/core/state.js';
import { serverNow } from '../src/core/score.js';
import { golden, goldenRules, text } from '../tools/golden.mjs';
import { COPIES, mastersHere, webList } from '../tools/voice-files.mjs';

const root = new URL('..', import.meta.url).pathname;
const setup = { kind: 'singles', players: [['Ana', ''], ['Ben', '']], server: 0, format: { sets: 3, final: 'set', deciding: false } };
// way: which of the calls' wordings the match starts on (match.js wayOf)
const run = (won, s = setup, way = 0) => {
  let m = startMatch(s, startingOn(way));
  let call = [];
  for (const w of won) ({ match: m, call } = give(m, Number(w), {}, m.at + 1000));
  return { m, call, said: words(call), say: call.flatMap((l) => l.say) };
};
const games = (who) => [...who].map((g) => g.repeat(4)).join('');

test('the umpire calls the server first, and names whoever is ahead', () => {
  assert.equal(words(begin(startMatch(setup, startingOn(0))).call), 'Best of three sets. Ana to serve. Play.');
  assert.equal(run('0').said, 'Fifteen–love.');
  assert.equal(run('1').said, 'Love–fifteen.');
  assert.equal(run('0000' + '0').said, 'Love–fifteen.', 'Ben serves now');
  assert.equal(run('000111').said, 'Deuce.');
  assert.equal(run('0001110').said, 'Advantage Ana.');
  assert.equal(run(games('0'), setup, 11).said, 'Game, Ana. First game. Change ends.');
  // whoever served has won it: who serves next, and the games from their side
  assert.equal(run(games('01')).said, 'Ana serving. One–all.');
  assert.equal(run(games('010')).said, 'Ben to serve. One–two. Change ends.');
  // serve was broken: the names
  assert.equal(run(games('00')).said, 'Game to Ana. Ana leads two games to love.');
  assert.equal(run(games('000000'), setup, 6).said, 'Game and first set, Ana. Six games to love. Ana leads one set to love.');
  assert.equal(run(games('010101010101')).said, 'Game, Ben. Six games all. Tie-break.');
  assert.equal(run(`${games('010101010101')}001`).said, 'Two–one, Ana.');
  assert.equal(run(games('000000111111')).said, 'Game and second set, Ben. Six games to love. One set all. Final set.');
  assert.equal(run(games('000000000000')).said, 'Game, set and match, Ana. Six–love, six–love.');
});

test('the score is only ever worded one way, and what surrounds it is not', () => {
  const heard = (won, pick = (r) => r.said) => new Set(Array.from({ length: 12 }, (_, way) => pick(run(won, setup, way))));
  for (const won of ['0', '01', '0011', '000111', '0001110', '00011100001', games('010101010101') + '001']) assert.equal(heard(won).size, 1, won);
  // the start, a game, the games, a change of ends, a set and the match
  assert.deepEqual([...new Set(Array.from({ length: 12 }, (_, way) => words(begin(startMatch(setup, startingOn(way))).call)))], [
    'Best of three sets. Ana to serve. Play.', 'This will be the best of three sets. Ana to serve. Ready? Play.', 'Best of three sets. Ana to serve. Players ready? Play.',
    'This will be the best of three sets. Ana to serve. Play.', 'Best of three sets. Ana to serve. Ready? Play.', 'This will be the best of three sets. Ana to serve. Players ready? Play.']);
  const part = (n) => (r) => r.call[n].words;
  assert.deepEqual(heard(games('0'), part(0)), new Set(['Game, Ana.', 'Game to Ana.']));
  assert.deepEqual(heard(games('0'), part(1)), new Set(['First game.', 'Ana leads one game to love.']));
  assert.deepEqual(heard(games('0'), part(2)), new Set(['Change ends.', 'Change ends, please.', 'Players, change ends.']));
  assert.deepEqual(heard(games('01'), part(1)), new Set(['One–all.']));
  assert.deepEqual(heard(games('10'), part(1)), new Set(['One game all.', 'One game all, first set.']));
  assert.deepEqual(heard(games('000000'), part(0)), new Set(['Game and first set, Ana.', 'First set to Ana.']));
  assert.deepEqual(heard(games('000000000000'), part(0)), new Set(['Game, set and match, Ana.', 'Game, set, match, Ana.', 'Game, set and match to Ana.']));
  // ends are changed after odd games alone: within one set they are called every way, none twice running, and nor is who serves
  let m = startMatch(setup, startingOn(0));
  const ends = [];
  const games_ = { 0: [], 1: [] };
  const serves = { 0: [], 1: [] };
  // serve broken every time, so that each game ends with the names
  [...'1010101010'].forEach((w, g) => { for (let n = 0; n < 4; n++) { const r = give(m, Number(w), { server: true }, m.at + 1000); m = r.match; if (n === 3) { const all = r.call.map((l) => l.words); ends.push(all.find((x) => /change ends/i.test(x))); games_[w].push(all[0]); serves[g % 2].push(all[all.length - 1]); } } });
  const each = (list) => { list.forEach((x, i) => i && assert.notEqual(x, list[i - 1], list.join(' '))); return new Set(list).size; };
  assert.equal(each(ends.filter(Boolean)), 3);
  for (const side of [0, 1]) { assert.equal(each(games_[side]), 2); assert.equal(each(serves[side]), 2); }
});

test('the set that decides it is called as it begins, and at one set all it can be a match tie-break instead', () => {
  const all = games('000000111111');
  const how = { ends: true, server: true };
  const played = (won, format = {}, more = {}) => { let m = startMatch({ ...setup, format: { ...setup.format, ...format } }, startingOn(0)); let call = []; for (const w of won) ({ match: m, call } = give(m, Number(w), { ...how, ...more }, m.at + 1000)); return { m, said: words(call) }; };
  assert.match(played(all).said, /One set all\. Final set\. Ana to serve\.$/);
  // after a change of ends, before who serves
  assert.match(played(games('0000001111101')).said, /One set all\. .*[Cc]hange ends.*\. Final set\. (Ana|Ben) (to serve|serving)\.$/);
  assert.doesNotMatch(played(all, { final: 'tiebreak' }).said, /Final set/);
  for (const [won, format] of [[games('000000'), {}], [games('000000000000'), {}], [games('000000'), { sets: 1 }], [`${all}${games('0')}`, {}]]) assert.doesNotMatch(played(won, format).said, /Final set\./, won.length);

  // only there: not before, not once a point of it has been played, nor in one that is over, still opening, or of one set
  const { m } = played(all);
  assert.ok(canSettle(m));
  for (const x of [played(all.slice(0, -1)).m, give(m, 0).match, endMatch(m).match, startMatch(setup), waiting(startMatch(setup)), played(games('000000'), { sets: 1 }).m, null]) {
    assert.equal(canSettle(x), false);
    if (x) assert.deepEqual(settle(x, 'tiebreak'), { match: x, call: [] });
  }
  const to = settle(m, 'tiebreak', how, m.at + 5000);
  assert.equal(words(to.call), 'Match tie-break. First to ten. Ana to serve.');
  assert.deepEqual([to.match.setup.format.final, to.match.won, to.match.when, to.match.rev, to.match.at], ['tiebreak', m.won, m.when, m.rev + 1, m.at + 5000]);
  assert.deepEqual([stateOf(to.match).tiebreak.to, stateOf(to.match).sets.length, serverOf(to.match)], [10, 2, serverOf(m)]);
  assert.deepEqual(settle(to.match, 'tiebreak').call, [], 'as it is already');
  // and back, as it was
  const back = settle(to.match, 'set', { server: false }, m.at + 9000);
  assert.equal(words(back.call), 'Final set.');
  assert.deepEqual(stateOf(back.match), stateOf(m));
  // a fault before they agreed is no part of it, whichever way they settled it
  const faulted = fault(m, how, m.at + 1000).match;
  assert.deepEqual([faulted.second, settle(faulted, 'tiebreak', how).match.second, words(give(settle(faulted, 'tiebreak', how).match, 0, how).call)], [true, false, 'One–zero, Ana.']);
  // it is then a match like any other of its kind
  let on = to.match;
  for (const w of '0010100000100') if (!isOver(on)) on = give(on, Number(w), {}, on.at + 1000).match;
  assert.equal(resultOf(on).words, 'Ana beat Ben 6–0 0–6 10–3');
  assert.deepEqual(on, readMatch(JSON.parse(JSON.stringify(on))));
});

test('a match ended by hand is closed aloud: how it stands, or who couldn’t go on and who has won', () => {
  const at = (won, s = setup, way = 0) => run(won, s, way).m;
  const said = (m, side = null) => words(closing(m, side, m.at + 1000));
  const plain = { ...setup, players: [['', ''], ['', '']] };
  // the points of a game nobody won count for nothing, and aren't said
  assert.equal(said(at('001')), 'Play ends there, players.');
  assert.equal(said(at(games('0'))), 'Players, that concludes play. Ana leads one game to love.');
  assert.equal(said(at(games('01'))), 'Play ends there, players. One game all.');
  assert.equal(said(at(`${games('00000001')}00`)), 'Play ends there, players. Ana leads one set to love. One game all.');
  assert.equal(said(at(games('000000111111'))), 'Play ends there, players. One set all.');
  assert.equal(said(at(`${games('010101010101')}001`)), 'Play ends there, players. Six games all. Two–one, Ana.');
  assert.equal(said(at('0010', { ...setup, format: { sets: 1, games: 0 } })), 'Play ends there, players. Three–one, Ana.');
  // with nobody named, "First game." would say nothing of how it stands
  assert.equal(said(at(games('0'), plain)), 'Players, that concludes play.');
  assert.equal(said(at(games('0010'), plain)), 'Play ends there, players. Three games to one.');
  // down in sets and ahead in games: whose games they are is said, or, with nobody named, nothing, so that they aren't heard as the other side's
  assert.equal(said(at(games('0000001110'))), 'Play ends there, players. Ana leads one set to love. Ben leads three games to one.');
  assert.equal(said(at(games('0000001110'), plain)), 'Play ends there, players. One set to love.');
  assert.equal(said(at(games('0000001000'), plain)), 'Play ends there, players. One set to love. Three games to one.');
  assert.equal(said(at(`${games('000000010101010101')}110`)), 'Play ends there, players. Ana leads one set to love. Six games all. Two–one, Ben.');
  assert.equal(said(at(`${games('000000010101010101')}110`, plain)), 'Play ends there, players. One set to love. Six games all.');
  // somebody couldn't go on: no score, as they may be hurt or well beaten
  for (const won of ['0', games('000001'), games('000000111111')]) {
    assert.equal(said(at(won), 1), 'Ben retires. Game, set and match, Ana.');
    assert.equal(said(at(won, plain), 0), 'The match ends with a retirement. Game, set and match.');
  }
  assert.equal(said(at('0', { kind: 'doubles', players: [['Ana', 'Cat'], ['Ben', '']], server: 0 }), 0), 'Ana & Cat retire. Game, set and match, Ben.');
  assert.deepEqual(idsOf(closing(at('0'), 1, 1000)), [[lineId('Ben retires.'), 'retires'], [lineId('Game, set and match, Ana.'), 'match']]);
  // what is said of a match only left where it is: nothing, nor of one without a point, nor of one over
  const m = at(games('01'));
  assert.deepEqual([closing(m, null, m.at + AWAY).length, closing(m, null, m.at + AWAY + 1), closing(m, 0, m.at + 86400000)], [2, [], []]);
  assert.deepEqual([closing(startMatch(setup)), closing(null), closing(endMatch(m).match), closing(run(games('000000000000')).m)], [[], [], [], []]);
  for (const id of ['final_set', 'stops', 'stops_b', 'retires']) assert.ok(recordings().has(id), id);
});

test('a match left waiting takes up where it stopped, and is no longer for it', () => {
  const how = { ends: true };
  const t = Date.UTC(2026, 11, 20, 10, 0, 0);
  let m = startMatch(setup, t);
  for (const w of games('0101')) m = give(m, Number(w), how, m.at + 30000).match;
  const left = m;
  assert.equal(resultOf(left).minutes, 8);
  const week = 7 * 86400000;
  // whatever it is that is tapped first
  const taps = { 'a point': (x, now) => give(x, 0, how, now).match, 'a fault': (x, now) => fault(x, how, now).match, 'who serves': (x, now) => serves(x, 1, 0, now).match, Undo: (x, now) => takeBack(x, now).match,
    'the score': (x, now) => setScore(x, [3, 2], null, now), 'its end': (x, now) => endMatch(x, now).match };
  for (const [what, tap] of Object.entries(taps)) {
    let on = tap(left, left.at + week);
    assert.equal(on.from, t + week, what);
    assert.equal(resultOf(on).minutes, 8, what);
    if (isOver(on)) continue;
    // once: what follows is as long as it takes
    for (let i = 0; i < 6; i++) on = give(on, 1, how, on.at + 60000).match;
    assert.equal(on.from, t + week, what);
    assert.equal(resultOf(on).minutes, 14, what);
    assert.ok(on.when.every((x, i, all) => !i || x >= all[i - 1]) && on.when[on.when.length - 1] === 8 * 60 + 6 * 60, what);
  }
  // a changeover, a chat or a toilet break is part of a match
  const chat = give(left, 0, how, left.at + AWAY).match;
  assert.deepEqual([chat.from, resultOf(chat).minutes], [left.from, 23]);
  // games nobody tapped were played, and the score put right after them is when they are heard of; not those of another day
  const put = setScore(left, [4, 3], null, left.at + 40 * 60000);
  assert.deepEqual([put.from, resultOf(put).minutes], [left.from, 48]);
  assert.equal(resultOf(setScore(left, [4, 3], null, left.at + 5 * 3600000)).minutes, 8);
  // one still opening hasn't begun, however long its warm-up
  const opening = { ...waiting(startMatch(setup, t)), at: t };
  assert.equal(endMatch(opening, t + 3600000).match.from, opening.from);
  assert.deepEqual(readMatch(JSON.parse(JSON.stringify(give(left, 0, how, left.at + week).match))).from, t + week);
});

test('Edit Match: a third set they settled with a match tie-break, and the other way about', () => {
  const { m } = run(`${games('000000111111')}${games('0010')}01`);
  const left = endMatch(m, m.at).match;
  const to = editMatch(left, { sets: [[6, 0], [0, 6], [10, 7]], final: 'tiebreak' });
  assert.equal(resultOf(to).words, 'Ana beat Ben 6–0 0–6 10–7');
  assert.deepEqual([to.setup.format.final, to.won.length, to.filled.indexOf('1'), to.won.startsWith(games('000000111111'))], ['tiebreak', 48 + 17, 48, true], 'nothing of the set that was begun is in the tie-break');
  // which a set isn't, and a tie-break has scores of its own
  assert.equal(editMatch(left, { sets: [[6, 0], [0, 6], [10, 7]] }), null);
  assert.equal(editMatch(left, { sets: [[6, 0], [0, 6], [12, 7]], final: 'tiebreak' }), null);
  const back = editMatch(to, { sets: [[6, 0], [0, 6], [6, 4]], final: 'set' });
  assert.deepEqual([resultOf(back).words, back.setup.format.final], ['Ana beat Ben 6–0 0–6 6–4', 'set']);
  // left as it is, what was seen of it stays, and a change of who played says nothing of how it was settled
  assert.equal(editMatch(left, { sets: [[6, 0], [0, 6], [3, 1]] }).won, left.won);
  assert.equal(editMatch(left, { players: [['Ana', ''], ['Cat', '']], final: 'tiebreak' }).setup.format.final, 'set');
});

test('Edit Match: every set put in is kept, whatever was there before it, and what can’t be is told apart', () => {
  const at = (won) => run(won).m;
  const put = (m, sets, more = {}) => editMatch(m, { sets, ...more });
  // but for the next set, where there is one, of which nothing has been played
  const setsOf = (m) => resultOf(m).sets.filter((g) => g[0] + g[1]);
  // a set with the score of the last one played, put in after it
  for (const [won, sets, words_] of [
    ['000000111111000000', [[6, 0], [0, 6], [6, 0]], 'Ana beat Ben 6–0 0–6 6–0'],
    ['000000111111', [[6, 0], [0, 6], [0, 6]], 'Ben beat Ana 0–6 6–0 6–0'],
    ['000000111111', [[6, 0], [0, 6], [6, 0]], 'Ana beat Ben 6–0 0–6 6–0'],
  ]) {
    const to = put(endMatch(at(games(won))).match, sets);
    assert.deepEqual([resultOf(to).sets, resultOf(to).words], [sets, words_]);
  }
  const over = at(games('000000000000'));
  assert.ok(isOver(over));
  for (const last of [[6, 0], [2, 6], [6, 3]]) assert.deepEqual(setsOf(put(over, [[6, 0], [2, 6], last])), [[6, 0], [2, 6], last], 'a set after the one that won it, whatever that one’s score was');
  // a tie-break there turns out not to have been: its points are nobody's game, and the sets after it are as they were put in
  const tied = at(`${games('010101010101')}0000000${games('111111')}`);
  assert.deepEqual(setsOf(tied), [[7, 6], [0, 6]]);
  for (const sets of [[[7, 5], [0, 6]], [[7, 5], [0, 6], [6, 3]], [[5, 7], [0, 6]], [[6, 4], [0, 6], [6, 3]]]) assert.deepEqual(setsOf(put(tied, sets)), sets, JSON.stringify(sets));
  // one game missed: the one that finished the set still finishes it, with the points it was won by
  const missed = at(games('010101000'));
  const right = put(missed, [[6, 4]]);
  assert.deepEqual(setsOf(right), [[6, 4]]);
  assert.equal(right.filled[right.filled.length - 1], '0');
  // a match tie-break put right by a point keeps the points that were seen in it
  const settled = run('', { ...setup, format: { sets: 3, games: 6, final: 'tiebreak' } }).m;
  let tenth = settled;
  for (const c of `${games('000000111111')}${'01'.repeat(7)}000`) tenth = give(tenth, Number(c)).match;
  assert.deepEqual(resultOf(tenth).sets, [[6, 0], [0, 6], [10, 7]]);
  const eight = put(tenth, [[6, 0], [0, 6], [10, 8]]);
  assert.deepEqual(resultOf(eight).sets, [[6, 0], [0, 6], [10, 8]]);
  assert.ok(eight.filled.slice(48).split('1').length - 1 <= 2, eight.filled.slice(48));
  // a set put right to fewer games is as long as it was played
  const long = at(games(`${'0101010100'}${'010101010100'}`));
  const less = put(long, [[6, 4], [6, 4]]);
  assert.deepEqual([statsOf(less).minutes, resultOf(less).minutes], [resultOf(long).minutes, resultOf(long).minutes]);
  // and the last point of it took no longer than it did
  assert.equal(less.when.at(-1) - less.when.at(-2), long.when.at(-1) - long.when.at(-2));
  // the last of it took the time that was left
  const late = endMatch(at(games('0000001111')), at(games('0000001111')).at + 40 * 60000).match;
  const done = put(give(late, 0).match, [[6, 0], [6, 4]]);
  assert.equal(done.when[done.when.length - 1], late.when[late.when.length - 1]);
  assert.ok(done.when.every((x, i, all) => !i || x >= all[i - 1]));
  // what is wrong with one no match can have
  for (const [sets, final, wrong] of [
    [[[6, 0], [0, 6], [6, 4]], 'set', null], [[[6, 0], [0, 6], [10, 7]], 'set', 'set'], [[[6, 0], [0, 6], [12, 7]], 'tiebreak', 'tiebreak'], [[[6, 0], [0, 6], [10, 7]], 'tiebreak', null],
    [[[6, 5], [0, 6]], 'set', 'set'], [[[6, 5], [0, 6], [10, 7]], 'tiebreak', 'set'], [[[6, 0], [6, 0], [6, 0]], 'set', 'over'], [[[7, 4]], 'set', 'set'],
  ]) assert.equal(wrongWith(at(games('0')), sets, final), wrong, JSON.stringify(sets));
});

test('every line is said one way only, and the coin alone is heard in several', () => {
  const all = recordings();
  for (const [id, text] of all) { assert.ok(!/_t\d$/.test(id), id); assert.match(text, /^[A-Z][^[\]]*\.$/, `${id} is a whole phrase`); }
  assert.equal(new Set(all.values()).size, all.size - [...all.values()].filter((t, i, list) => list.indexOf(t) !== i).length);
  const pick = coins((id) => COINS.includes(id));
  const heard = Array.from({ length: 60 }, pick);
  heard.forEach((x, i) => { if (i) assert.notEqual(x, heard[i - 1]); });
  for (let i = 0; i < 60; i += 5) assert.equal(new Set(heard.slice(i, i + 5)).size, 5, 'every one in each round');
  assert.equal(coins((id) => id === 'coin')(), 'coin');
  assert.equal(coins(() => false)(), null);
});

test('the toss: who won it, what they chose, and who serves', () => {
  const who = whoFor(['Ana', 'Ben']);
  // whoever won has been named by then, so the toss isn't told again
  assert.deepEqual([0, 1, 2].map((way) => words(tossed(0, true, who, way))), ['Ana elected to serve.', 'Ana chose to serve.', 'Ana will serve first.']);
  assert.equal(words(tossed(1, false, who, 2)), 'Ben will receive.');
  assert.deepEqual(tossed(0, true, whoFor(['', 'Ben'])), []);
  // every line a toss may need is asked for ahead, whoever wins and whatever they choose
  for (let way = 0; way < TOSS_WAYS; way++) for (const won of [0, 1]) {
    const there = new Set([...tossLines(setup, way), ...tossLines(setup, way, won)].map((l) => l.words));
    for (const l of [...tossWon(won, who, way), ...tossed(won, true, who, way), ...tossed(won, false, who, way)]) assert.ok(there.has(l.words), l.words);
  }
  assert.deepEqual(startMatch(setup, 0, { won: 1, serve: false }).toss, { won: 1, serve: false });
  assert.equal(startMatch(setup, 0, { won: 4 }).toss, null);
});

test('a point taken back, and the score said again', () => {
  const { m } = run('001');
  assert.equal(words(takeBack(m).call), 'Correction. Thirty–love.');
  assert.equal(words(takeBack(takeBack(m).match).call), 'Correction. Fifteen–love.');
  assert.equal(words(takeBack(run('0').m).call), 'Correction. Love–all.');
  assert.equal(words(sayAgain(m).call), 'Thirty–fifteen.');
  assert.equal(words(sayAgain(run(games('01'), setup, 1).m).call), 'One game all, first set.');
});

// Francisco, 30 December 2026: "on start have a line saying it has started as well as one for when it finishes. The tennis broker has many lines for this;
// for the finish part it may need new ones… this one should say prepare for the match and suggest the toss"
test('a warm-up is called as it starts, and once it is over with the match and the toss to come, each in several ways', () => {
  const all = recordings();
  const ways = (call) => { const list = []; for (let way = 0; way < 60; way++) { const [one, ...more] = call(way); assert.equal(more.length, 0); assert.equal(all.get(one.say[0]), one.words); if (!list.includes(one.words)) list.push(one.words); } return list; };
  const [starts, ends] = [ways(warmUp), ways(warmedUp)];
  assert.deepEqual([starts.length, ends.length], [5, 6]);
  for (const x of starts) assert.match(x, /^Players, .*warm-up.*\. The clock (starts now|is running)\.$/, x);
  for (const x of ends) {
    assert.match(x, /^(Players, |Time, players\. ).*the warm-up/i, x);
    assert.match(x, /prepare|get ready|about to begin/, `${x}: the match is next`);
    assert.match(x, /for the toss/, `${x}: and the toss before it`);
    assert.match(x, /come to the net|way to the net/, `${x}: which is at the net`);
  }
  // for one court and no rounds, unlike The Tennis Broker's, and none too long to be one breath or two
  for (const x of [...starts, ...ends]) { assert.doesNotMatch(x, /courts|round|places/i, x); assert.ok(x.length <= 110, `${x.length}: ${x}`); }
  // a match keeps its own: the same each time it is asked for
  const m = startMatch(setup, Date.UTC(2026, 11, 30, 10, 0));
  assert.deepEqual([warming(m), warmed(m)], [warming(m), warmed(m)]);
  const days = Array.from({ length: 40 }, (_, i) => startMatch(setup, Date.UTC(2026, 11, 30, 10, i)));
  assert.deepEqual([new Set(days.map((x) => words(warming(x)))).size, new Set(days.map((x) => words(warmed(x)))).size], [5, 6], 'and one match and the next differ');
});

// Francisco, 31 December 2026, after four matches: "just call the score based on who's going to serve next… every so often you do this, and
// from time to time you do call the full player names"
test('a game that was held is called short, from the side of whoever serves next, and one that was broken with the names', () => {
  const all = recordings();
  // one set, game by game: who won each, Ana serving the first; what of each call is said of the games
  const set = (won, s = setup, says = {}) => {
    let m = startMatch(s, startingOn(0));
    return [...won].map((w) => { let r; for (let n = 0; n < 4; n++) { r = give(m, Number(w), says, m.at + 1000); m = r.match; } for (const id of r.call.flatMap((l) => l.say)) assert.ok(all.has(id), id); return words(r.call.filter((l) => !/change ends/i.test(l.words))); });
  };
  const plain = { ...setup, format: { ...setup.format, sets: 1 } };
  assert.deepEqual(set('0101011', plain).map((x) => (/^(Ana|Ben) (to serve|serving)\. /.test(x) ? x.replace(/^(\w+) .*?\. /, '$1: ') : x)), [
    'Game, Ana. Ana leads one game to love.', // a set's first: the names
    'Ana: One–all.', 'Ben: One–two.', 'Ana: Two–all.', // held
    'Game, Ana. Ana leads three games to two.', // the fourth in a row: the names again
    'Ana: Three–all.', // and short from there
    'Game to Ben. Ben leads four games to three.', // broken
  ]);
  // never more than three in a row, whatever is held; and never at the end of a set, or of a match, or at six all
  const held = set('010101010101', plain);
  assert.deepEqual(held.map((x) => /^(Ana|Ben) (to serve|serving)\./.test(x)), [false, true, true, true, false, true, true, true, false, true, true, false], held.join(' '));
  assert.match(held[11], /Six games all\. Tie-break\./);
  // ahead, behind and level, each the server's own first
  const [ahead, behind] = [set('0001', plain)[3], set('011011', plain)[5]];
  assert.deepEqual([ahead, behind], ['Ana to serve. Three–one.', 'Ana serving. Two–four.']);
  // who serves is said with it whether or not it is asked for, and never twice
  for (const server of [false, true]) assert.equal(set('01', plain, { server })[1].match(/Ana/g).length, 1);
  // a side with no name: as it always was
  assert.match(set('01', { ...plain, players: [['', ''], ['Ben', '']] })[1], /^Game(,| to) Ben\. One game all\.$/);
  // and until the name is recorded, "Game." is heard in its place
  let m = startMatch(plain, startingOn(0)); let r;
  for (const w of '00001111') { r = give(m, Number(w), {}, m.at + 1000); m = r.match; }
  assert.deepEqual(heardOf(idsOf(r.call), () => false).length, 0);
  assert.deepEqual(heardOf(idsOf(r.call), (id) => !id.startsWith('line_')), [['game'], ['tb_all_1']]);
  // every score it can come to is recorded, in the longest set there is, whoever is ahead
  const pro = { ...setup, format: { sets: 1, games: 8 } };
  let seed = 3; const chance = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff < 0.5 ? '0' : '1'; };
  for (let n = 0; n < 150; n++) set(Array.from({ length: 15 }, chance).join(''), pro);
});

test('a sentence with a name is one whole recording, never pieces; until it is there, what is said goes without the name', () => {
  const r = run('0001110');
  assert.equal(r.said, 'Advantage Ana.');
  assert.deepEqual(idsOf(r.call), [[lineId('Advantage Ana.'), 'advantage_server']]);
  assert.deepEqual(heardOf(idsOf(r.call), (id) => id === lineId('Advantage Ana.') || id === 'advantage_server'), [[lineId('Advantage Ana.')]]);
  assert.deepEqual(heardOf(idsOf(r.call), (id) => id === 'advantage_server'), [['advantage_server']]);
  assert.deepEqual(heardOf(idsOf(r.call), () => false), []);
  // a result of more than one set is said in one go too, or as so many phrases
  const over = run(games('000000000000'));
  assert.deepEqual(idsOf(over.call)[1], [lineId('Six–love, six–love.'), 'result_6_0', 'result_6_0']);
  // nobody named, nothing of their own to record in the first half of a match's wordings
  const none = { ...setup, players: [['', ''], ['', '']] };
  assert.equal(run('000111', none).said, 'Deuce.');
  assert.equal(run('0001110', none).said, 'Advantage, server.');
  assert.equal(run(games('0'), none).said, 'Game. First game. Change ends, please.');
});

test('short sets and a pro set are said in full: how long, the games past six, and a set lost', () => {
  const as = (format, players = setup.players) => ({ ...setup, players, format: { ...setup.format, ...format } });
  const no = [['', ''], ['', '']];
  const all = recordings();
  const say = (won, s) => { const { m, said, say: ids } = run(games(won), s, 1); for (const id of ids) assert.ok(all.has(id), id); return { m, said, ids }; };
  const opening = (format) => begin(startMatch(as(format), startingOn(0))).call[0];
  assert.deepEqual([{ sets: 3, games: 4 }, { sets: 1, games: 4 }, { sets: 1, games: 8 }, { sets: 1, games: 0 }].map((f) => [opening(f).words, opening(f).say[0]]), [
    ['Best of three short sets.', 'best_of_three_short'], ['One short set.', 'one_short_set'], ['Pro set. First to eight.', 'pro_set'], ['Match tie-break. First to ten.', 'tiebreak_match']]);
  // every score a pro set can stand at past where a set to six ends, for either side, named or not
  const pro = { sets: 1, games: 8 };
  for (let hi = 6; hi <= 8; hi++) for (let lo = hi === 8 ? 7 : 0; lo < hi; lo++) {
    // level for as long as it goes, then the leader's games in a row, serve broken in the last of them
    const order = `${'01'.repeat(lo)}${'0'.repeat(hi - lo)}`;
    const server = order.length % 2; // whoever is behind serves that last game, or it would be called short
    const words = `${['six', 'seven', 'eight'][hi - 6]} games to ${['love', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][lo]}.`;
    const named = say(order, { ...as(pro), server });
    assert.ok(named.said.includes(`Ana leads ${words}`) && named.ids.includes(`games_${hi}_${lo}`), named.said);
    const plain = say(order, { ...as(pro, no), server });
    assert.ok(plain.said.toLowerCase().includes(words) && plain.ids.includes(`games_${hi}_${lo}`), plain.said);
  }
  assert.ok(say(`${'01'.repeat(6)}10`, as(pro)).said.includes('Seven games all.'));
  // the results, whoever won: with a set lost, and to love
  const result = (won, format) => { const { said, ids } = say(won, as(format)); return [said.replace(/^.*? (Ana|Ben)\. /, ''), ids.filter((id) => /^(result|tb|games)_/.test(id))]; };
  assert.deepEqual(result('0'.repeat(8), pro), ['Eight–love.', ['result_8_0']]);
  assert.deepEqual(result('0101000000', pro), ['Eight–two.', ['tb_8_2']]);
  const short = { sets: 3, games: 4, final: 'set' };
  assert.deepEqual(result('00001111' + '0000', short), ['Four–love, love–four, four–love.', ['result_4_0', 'result_0_4', 'result_4_0']]);
  assert.deepEqual(result('1' + '0000' + '0' + '1111' + '01' + '111', short), ['One–four, four–one, four–one.', ['result_1_4', 'tb_4_1', 'tb_4_1']]);
  for (const id of ['result_2_4', 'result_3_5', 'result_4_5']) assert.ok(all.has(id));
});

test('every call of every match has its recordings on the list, in no other voice', () => {
  const all = recordings();
  for (const m of golden({ matches: 60, seed: 5 })) {
    const heard = [m.start[1], ...m.tossed.map((t) => t[1]), ...m.steps.flatMap((s) => [...s.heard.map((h) => h.split(' = ')[1]), s.back?.[1], s.again?.[1], s.time?.[1], s.asked?.[3], ...(s.closed || []).map((c) => c[1]), s.settled?.[1], s.settled?.[4]])].filter(Boolean).join(' ').split(/[ +]/).filter(Boolean);
    assert.ok(heard.length > (m.setup.format.games === 0 ? 8 : 30));
    for (const id of heard) assert.ok(all.has(id) || /^line_[0-9a-f]{16}$/.test(id), `${id} has no recording`);
  }
  for (const dir of ['src', 'modules/umpire', 'targets/watch']) {
    for (const f of readdirSync(join(root, dir), { recursive: true })) {
      if (!/\.(js|swift)$/.test(f)) continue;
      const code = readFileSync(join(root, dir, f), 'utf8');
      assert.ok(!/AVSpeech|expo-speech|speechSynthesis/.test(code), `${dir}/${f} speaks in another voice`);
    }
  }
});

test('a match’s own sentences are looked for ahead, so that each is there before it is said, and none twice', () => {
  const says = { ends: true, server: true, faults: false };
  let seed = 7;
  const chance = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (const [kind, players, format] of [['singles', [['Ana', ''], ['Ben', '']], {}], ['singles', [['Ana', ''], ['', '']], { deciding: true }], ['doubles', [['Ana', 'Cat'], ['Ben', 'Dan']], { final: 'tiebreak' }], ['singles', [['Ana', ''], ['Ben', '']], { sets: 1, games: 8 }], ['singles', [['Ana', ''], ['Ben', '']], { sets: 1, games: 0 }]]) {
    for (let n = 0; n < 12; n++) {
      const s = { kind, players, server: n % 2, format };
      const there = new Set(linesFor(startMatch(s).setup, says).map((l) => l.id));
      let m = startMatch(s, startingOn(n));
      if (kind === 'doubles') for (const side of [n % 2, 1 - (n % 2)]) m = serves(m, side, 0).match;
      const say = (call) => { for (const l of call) if (l.own) assert.ok(there.has(lineId(l.words)), l.words); };
      say(begin(m).call);
      while (!isOver(m)) {
        linesAhead(m, says).forEach((l) => { assert.ok(l.own); there.add(l.id); });
        // and how it stands, should they both stop here
        say(closing(m, null, m.at));
        if (asks(m) != null) m = serves(m, asks(m), 0).match;
        const r = give(m, chance() < 0.5 ? 0 : 1, says, m.at + 30000);
        m = r.match;
        say(r.call);
        // somebody may have to stop at any point, and is recorded by the next
        if (m.won.length > 1 && !isOver(m)) for (const side of [0, 1]) say(closing(m, side, m.at));
        if (asks(m) != null) say(answered(serves(m, asks(m), 1).match, says).call);
      }
      assert.deepEqual(linesAhead(m, says), []);
    }
  }
  // the first still to come is next, and one that never comes is given up without holding up the rest
  const list = linesWith('Ana');
  const have = (ids) => new Set(ids.filter((id) => id === list[0].id));
  assert.deepEqual(nextOf(list, have).map((l) => l.id), [list[1].id]);
  assert.deepEqual(nextOf(list, have, undefined, 8).map((l) => l.id), [list[1].id, list[2].id]);
  assert.equal(nextOf(list, have, (id) => id === list[1].id)[0].id, list[2].id);
  assert.deepEqual(nextOf([], have), []);
});

test('a player’s name is heard in sentences the umpire says, and all there are of it can be recorded again', () => {
  assert.deepEqual(linesWith('Ana').map((l) => l.words), ['Game, Ana.', 'Advantage Ana.', 'Ana to serve.']);
  const every = new Set(linesOf('Ana').map((l) => l.words));
  for (const m of golden({ matches: 40, seed: 9 })) {
    const who = m.setup.players.flat().filter(Boolean)[0];
    if (!who) continue;
    const mine = new Set(linesOf(who).map((l) => l.words));
    if (m.setup.kind !== 'doubles') for (const l of linesAhead(startMatch(m.setup, startingOn(3)), { ends: true, server: true })) if (l.own[1] === who) assert.ok(mine.has(l.words), l.words);
  }
  for (const x of ['Game, Ana.', 'Game to Ana.', 'Ana serving.', 'First set to Ana.', 'Game, set and match to Ana.', 'Ana leads five games to four, final set.', 'Four–three, Ana.', 'The toss goes to Ana.', 'Ana retires.']) assert.ok(every.has(x), x);
  for (const x of ['Ana & Cat lead three games to two.', 'Ana & Cat retire.']) assert.ok(linesOf('Ana and Cat').some((l) => l.words === x), x);
});

test('whoever wins the toss is always named, a new way each time', () => {
  const all = recordings();
  for (const [names, doubles] of [[['Ana', 'Ben'], false], [['Ana & Cat', 'Ben & Dan'], true], [['', ''], false], [['', ''], true]]) {
    for (const won of [0, 1]) {
      const heard = Array.from({ length: TOSS_WAYS }, (_, way) => tossWon(won, whoFor(names), way, doubles));
      for (const call of heard) {
        assert.equal(call.length, 1);
        assert.ok(call[0].say.length === 1 && all.has(call[0].say[0]), 'there is always something to say');
        assert.equal(!!call[0].own, !!names[won]);
        if (names[won]) assert.ok(call[0].words.includes(names[won]), call[0].words);
        const plain = all.get(call[0].say[0]);
        assert.match(plain, won ? (doubles ? /[Yy]our opponents/ : /[Yy]our opponent\b/) : /[Yy]ou/);
      }
      const ways = heard.map((c) => c[0].words);
      ways.forEach((w, i) => assert.notEqual(w, ways[(i + 1) % TOSS_WAYS], 'never two running alike'));
      assert.equal(new Set(ways).size, names[won] ? 5 : won ? 3 : 4);
    }
  }
  assert.equal(words(tossWon(0, whoFor(['Ana & Cat', 'Ben & Dan']), 2, true)), 'Ana & Cat have won the toss.');
  // what is recorded for one: whoever may win it, then, as the coin is up, what they may choose
  assert.deepEqual(tossLines(setup, 0).map((l) => l.words), ['Ana wins the toss.', 'Ben wins the toss.']);
  assert.deepEqual(tossLines(setup, 0, 1).map((l) => l.words), ['Ben wins the toss.', 'Ben elected to serve.', 'Ben elected to receive.']);
  assert.deepEqual(tossLines({ ...setup, players: [['', ''], ['', '']] }, 0), []);
});

test('a sentence of the players’ own goes by its words, and is asked for in The Tennis Broker’s own delivery', () => {
  assert.equal(lineId('Game, Ana.'), lineId('game, ana.'));
  assert.equal(lineId('Ana & Cat to serve.'), lineId('Ana and Cat to serve.'));
  assert.notEqual(lineId('Game, Ana.'), lineId('Game, Anna.'));
  // what iPhone's native side keeps (modules/umpire/ios/Voice.swift lineForm)
  assert.match(lineId('Zoë to serve.'), /^line_[0-9a-f]{16}$/);
  assert.equal(HOW, '[measured] [calm] [authoritative] [slow]');
  // several are read as one passage, and one or two after others that are let go of
  const [a, b, c] = [toServe('Ana & Cat'), { own: ['Four–three, ', 'Siobhan', '.'] }, { own: ['Six–four, four–six.', '', ''] }];
  assert.equal(passageOf([a, b, c], (name) => (name === 'Siobhan' ? 'Shivawn' : name)), `${HOW} Ana and Cat to serve. [long pause] Four three, Shivawn. [long pause] Six four, four six.`);
  assert.equal(passageOf([a]), `${HOW} Thirty love. [long pause] Change ends, please. [long pause] Ana and Cat to serve.`);
});

test('a passage is parted where the voice pauses, and never where it can’t be told which line is which', () => {
  // so many seconds of sound, then of silence, over and over
  const read = (...times) => {
    const out = [];
    times.forEach((t, i) => { for (let n = 0; n < t * RATE; n++) out.push(i % 2 ? Math.round(6 * Math.sin(n)) : Math.round(9000 * Math.sin(n / 25))); });
    const bytes = new Uint8Array(new Int16Array(out).buffer);
    return bytes;
  };
  const three = [{}, {}, {}];
  const parts = partsOf(read(1, 0.9, 0.4, 0.2, 0.5, 1.1, 2, 0.4), three);
  assert.deepEqual(parts.map((x) => Math.round((x.length / RATE) * 10) / 10), [1.2, 1.4, 2.3], 'each whole, a short pause inside one and all');
  // one or two come after what they were read after
  assert.equal(partsOf(read(1, 0.9, 1.5, 0.9, 0.5, 0.3), [{}]).length, 1);
  assert.ok(Math.abs(partsOf(read(1, 0.9, 1.5, 0.9, 0.5, 0.3), [{}])[0].length / RATE - 0.8) < 0.05);
  assert.equal(partsOf(read(1, 0.9, 1.1, 0.8, 1.2), three.concat({})), null, 'a line too few');
  assert.equal(partsOf(read(1, 0.9, 1, 0.8, 1.2, 0.85, 1), three), null, 'a pause inside one as long as those between');
  assert.equal(partsOf(read(1, 0.3, 1, 0.3, 1.2), three), null, 'hardly a pause at all');
  assert.equal(partsOf(read(1, 0.9, 0.05, 0.9, 1.2), three), null, 'a click is nobody’s line');
  assert.equal(partsOf(new Uint8Array(0), three), null);
  assert.equal(partsOf(new Uint8Array(RATE * 2), three), null, 'silence');
  const wav = wavOf(new Int16Array([1, -2, 3]));
  assert.deepEqual([String.fromCharCode(...wav.slice(0, 4)), wav.length, new DataView(wav.buffer).getUint32(24, true), new DataView(wav.buffer).getInt16(46, true)], ['RIFF', 50, 24000, -2]);
});

test('the recordings are the same in the iPhone app, the Watch app and the browser', () => {
  const here = mastersHere();
  const all = new Set([...recordings().keys(), ...COINS]);
  for (const id of here) assert.ok(all.has(id), `${id} is on no call`);
  assert.deepEqual(readdirSync(COPIES).map((f) => f.replace('.m4a', '')).sort(), here);
  for (const id of here) assert.ok(statSync(join(COPIES, `${id}.m4a`)).size > 2000, id);
  // the Watch, which never makes a sound, has none
  assert.deepEqual(readdirSync(join(root, 'targets/watch'), { recursive: true }).filter((f) => /\.(m4a|mp3|wav|caf)$/.test(f)), []);
  for (const f of readdirSync(join(root, 'targets/watch')).filter((x) => x.endsWith('.swift'))) assert.doesNotMatch(readFileSync(join(root, 'targets/watch', f), 'utf8'), /AVFoundation|AVAudio|AVSpeech/, f);
  assert.equal(readFileSync(join(root, 'modules/umpire/clips.web.js'), 'utf8'), webList(here));
});

test('a match is kept as who won each point, and read back whole', () => {
  const { m } = run(games('0101') + '001');
  const back = readMatch(JSON.parse(JSON.stringify(m)));
  assert.deepEqual(back, m);
  assert.deepEqual(stateOf(back), stateOf(m));
  assert.equal(back.when.length, 19);
  // a point taken back takes its time with it
  assert.equal(takeBack(m).match.when.length, 18);
  assert.equal(readMatch({ id: 'x', won: '012' }), null);
  assert.equal(readMatch(null), null);
});

test('a serve that misses: Fault once is a second serve, twice gives the point away', () => {
  let m = startMatch(setup, 1000);
  let r = fault(m);
  assert.equal(words(r.call), '', 'nothing is said of a fault unless asked for');
  assert.deepEqual([r.match.second, r.match.won, r.match.faults, r.match.rev], [true, '', '', 2]);
  // a point begun on it is the point's, and the next begins on a first serve
  m = give(r.match, 0).match;
  assert.deepEqual([m.second, m.won, m.faults], [false, '0', '1']);
  m = give(m, 0).match;
  // twice: to whoever is receiving, called as any point is
  r = fault(fault(m).match);
  assert.deepEqual([r.match.second, r.match.won, r.match.faults], [false, '001', '102']);
  assert.equal(words(r.call), 'Thirty–fifteen.');
  assert.equal(r.match.when.length, 3);
  // said out loud for those who ask
  assert.equal(words(fault(m, { faults: true }).call), 'Fault.');
  assert.equal(words(fault(fault(m, { faults: true }).match, { faults: true }).call), 'Thirty–fifteen.', 'a second is its score alone');
  assert.equal(words(give(fault(m, { faults: true }).match, 0, { faults: true }).call), 'Forty–love.');
});

test('Undo takes back the last tap alone, a fault or a point', () => {
  const m = fault(startMatch(setup, 1000)).match;
  assert.ok(canTakeBack(m), 'a fault before the first point');
  let r = takeBack(m);
  assert.deepEqual([r.match.second, words(r.call), canTakeBack(r.match)], [false, '', false]);
  // a double fault taken back is a second serve again, and then a first
  r = takeBack(fault(m).match);
  assert.deepEqual([r.match.second, r.match.won, r.match.faults], [true, '', '']);
  assert.match(words(r.call), /^Correction\. /);
  assert.equal(takeBack(r.match).match.second, false);
  // a point on a first serve goes back to a first serve
  assert.equal(takeBack(give(startMatch(setup, 1000), 1).match).match.second, false);
  // of two Set Scores in a row only the last goes, all of it
  const twice = setScore(setScore(startMatch(setup, 1000), [6, 4], null, 61000), [2, 1], [1, 0], 91000);
  assert.deepEqual([twice, takeBack(twice).match, takeBack(takeBack(twice).match).match].map((x) => x.won && resultOf(x).words), ['Ana v Ben 6–4 2–1, not finished', 'Ana v Ben 6–4 0–0, not finished', '']);
});

test('a double fault can lose the match, and one over takes no more', () => {
  // Ben serves at love–forty, match point to Ana
  const { m } = run(`${games('0000000000' + '0')}000`);
  assert.equal(isOver(m), false);
  const over = fault(fault(m).match);
  assert.ok(isOver(over.match));
  assert.match(words(over.call), /^Game, set( and|,) match, Ana\. /);
  assert.equal(fault(over.match).match, over.match);
});

test('a match kept before faults were, or with fewer than its points, says nothing of them', () => {
  const { m } = run('0011');
  const { faults, second, ...old } = m;
  const back = readMatch(old);
  assert.deepEqual([back.faults, back.second], ['', false]);
  assert.equal(give(back, 0).match.faults, '', 'not known for all of them, so not kept for some');
  assert.equal(readMatch({ ...m, faults: '01' }).faults, '');
  assert.equal(readMatch({ ...m, faults: '0129' }).faults, '');
  const played = fault(run('01').m).match;
  assert.deepEqual(readMatch(JSON.parse(JSON.stringify(played))), played);
});

const four = { kind: 'doubles', players: [['Morag', 'Ewan'], ['Priya', 'Callum']], server: 0, format: { sets: 3, final: 'set', deciding: false } };

test('in doubles whoever serves is asked for once a pair, and then known all match', () => {
  let m = startMatch(four, startingOn(4));
  assert.deepEqual([asks(m), serverOf(m)], [0, null]);
  // nothing is said of a server nobody has named
  assert.equal(words(begin(m).call), 'Best of three sets. Ready? Play.');
  m = serves(m, 0, 1).match;
  assert.deepEqual([asks(m), serverOf(m)], [null, 1]);
  assert.equal(words(answered(m).call), 'Best of three sets. Ewan to serve. Ready? Play.');
  const game = (side, options = { server: true }) => { let r; for (let i = 0; i < 4; i++) { r = give(m, side, options, m.at + 30000); m = r.match; } return words(r.call); };
  // the other pair's turn: it has to be asked, so its name isn't in the call
  assert.equal(game(0), 'Game, Morag & Ewan. Morag & Ewan lead one game to love. Players, change ends.');
  assert.equal(asks(m), 1);
  m = serves(m, 1, 0).match;
  const r = answered(m, { server: true });
  assert.equal(words(r.call), 'Priya serving.', 'their own name, not the pair’s');
  assert.equal(game(1), 'Morag serving. One–all.', 'held: whichever of the pair serves next, and the games from their side');
  assert.equal(game(0), 'Callum to serve. One–two. Change ends, please.');
  assert.equal(game(1), 'Ewan to serve. Two–all.');
  assert.deepEqual([asks(m), serverOf(m)], [null, 1]);
  // three short ones, and the names again; Say Who Serves off: the same, without it
  assert.equal(game(0, {}), 'Game, Morag & Ewan. Morag & Ewan lead three games to two, first set. Change ends.');
  // it was Callum's partner after all: put right, with the points as they were
  const put = serves(m, 1, 0).match;
  assert.deepEqual([serverOf(m), serverOf(put), put.won], [0, 0, m.won]);
  assert.equal(serverOf(serves(m, 1, 1).match), 1);
});

test('each of a pair serves in turn into a tie-break and through it, and a new set starts as the last did', () => {
  let m = startMatch(four, 1000);
  m = serves(m, 0, 0).match;
  const who = () => four.players[serverNow(stateOf(m))][serverOf(m)];
  const point = (side) => { m = give(m, side, {}, m.at + 30000).match; if (asks(m) != null) m = serves(m, asks(m), 0).match; };
  const seen = [who()];
  for (const g of '010101010101') { for (let i = 0; i < 4; i++) point(Number(g)); if (!stateOf(m).tiebreak) seen.push(who()); }
  assert.deepEqual(seen, ['Morag', 'Priya', 'Ewan', 'Callum', 'Morag', 'Priya', 'Ewan', 'Callum', 'Morag', 'Priya', 'Ewan', 'Callum']);
  // the tie-break: one point, then two each, the four in the same order
  const inTurn = [];
  for (const p of '010101010101') { inTurn.push(four.players[serverNow(stateOf(m))][serverOf(m)]); point(Number(p)); }
  assert.deepEqual(inTurn, ['Morag', 'Priya', 'Priya', 'Ewan', 'Ewan', 'Callum', 'Callum', 'Morag', 'Morag', 'Priya', 'Priya', 'Ewan']);
  point(0); point(0);
  assert.equal(stateOf(m).sets.length, 1);
  assert.equal(who(), 'Priya', 'whoever received first in the tie-break serves first in the next set');
});

test('a let: the serve again, the first or the second, and nothing of the score changes', () => {
  const first = startMatch(setup, 1000);
  let r = letServe(first, { faults: true });
  assert.deepEqual([r.match, words(r.call)], [first, 'Let, first service.']);
  const second = fault(first).match;
  r = letServe(second, { faults: true });
  assert.deepEqual([r.match, words(r.call)], [second, 'Let, second service.']);
  assert.equal(words(letServe(second).call), '', 'and nothing is said of it unless asked for');
  assert.equal(words(letServe({ ...second, ended: 2000 }, { faults: true }).call), '', 'nor of a match that is over');
});

test('Time, with who serves next', () => {
  let m = serves(startMatch(four, startingOn(2)), 0, 0).match;
  for (let i = 0; i < 4; i++) m = give(m, 0, {}, m.at + 30000).match;
  assert.equal(words(timeUp(m, { server: true }).call), 'Time.', 'not yet known');
  m = serves(m, 1, 1).match;
  assert.equal(words(timeUp(m, { server: true }).call), 'Time. Callum to serve.');
  assert.equal(words(timeUp(m).call), 'Time.');
  // iPhone's scoreboard counts it down with the Watch, for as long as the Watch says
  const none = { match: null, matches: [], people: [], gone: [], dropped: [], cleared: '' };
  const on = takeIn(none, { match: m, rest: { until: 5000, set: false } });
  assert.deepEqual(on.rest, { until: 5000, set: false });
  assert.equal(takeIn(on, { match: m }).rest, null);
  assert.deepEqual(takeIn(on, { finished: null, people: ['Ana'] }).rest, on.rest, 'what comes by itself says nothing of it');
  assert.equal(takeIn(on, { cleared: m.id }).rest, null);
  assert.equal(restOf({ until: 'soon' }), null);
});

test('a sudden-death deuce, called and named', () => {
  const sudden = { ...setup, format: { sets: 3, final: 'set', deciding: true } };
  assert.equal(formatWords(sudden.format), 'Best of three · sudden-death deuce');
  assert.match(run('000111', sudden).said, /^Deuce\. Deciding point/);
  assert.match(run('0001111', sudden).said, /^Game, Ben\. /);
});

test('of two copies of a match the one changed more is kept', () => {
  const a = run('00').m;
  const b = give(a, 1).match;
  assert.equal(newer(a, b), b);
  assert.equal(newer(b, a), b);
  assert.equal(newer(null, a), a);
  const back = takeBack(b).match;
  assert.equal(newer(b, back), back, 'a point taken back is a change too');
  const other = serves(a, 1 - stateOf(a).server, null).match;
  assert.deepEqual([other.setup.server, other.won, other.rev], [1, a.won, a.rev + 1], 'the other side serves, and the points stay');
});

test('a finished match in a line', () => {
  assert.equal(resultOf(run(games('000000000000')).m).words, 'Ana beat Ben 6–0 6–0');
  assert.equal(resultOf(endMatch(run(games('010')).m).match).words, 'Ana v Ben 2–1, not finished');
  assert.equal(resultOf(startMatch(setup)), null);
});

test('iPhone takes in the match as the Watch keeps it, and keeps the finished ones', () => {
  const none = { match: null, matches: [], people: ['Ana'], gone: [], dropped: [], cleared: '' };
  const { m } = run('0');
  const further = give(m, 0).match;
  const on = takeIn(none, { match: m });
  assert.equal(on.match.won, '0');
  assert.equal(on.matches.length, 0, 'a match in play is not a past one');
  assert.equal(takeIn(on, { match: further }).match.won, '00');
  assert.equal(takeIn(takeIn(on, { match: further }), { match: m }).match.won, '00', 'an older copy changes nothing');

  const over = run(games('000000000000')).m;
  const won = takeIn(on, { match: over });
  assert.equal(won.matches[0].id, over.id, 'kept the moment it is won');
  const away = takeIn(won, { cleared: over.id });
  assert.equal(away.match, null);
  assert.equal(away.matches.length, 1);
  assert.equal(takeIn(away, { match: over, cleared: over.id }).match, null, 'put away on the Watch, it stays so');
  // the last point taken back: it is being played again
  assert.equal(takeIn(won, { match: takeBack(over).match }).matches.length, 0);
  // and the news of the win, arriving after that, doesn't make it a past one
  assert.equal(takeIn(takeIn(on, { match: takeBack(over).match }), { finished: over }).matches.length, 0);
  // sent by itself, with iPhone away the whole time; and with what the Watch measured, once
  const alone = takeIn(none, { finished: over });
  assert.equal(alone.match, null);
  const measured = { ...over, rev: over.rev + 1, body: { kcal: 400, heart: 130, peak: 160, metres: 3000 } };
  const later = takeIn(alone, { finished: measured });
  assert.equal(later.matches.length, 1);
  assert.equal(later.matches[0].body.kcal, 400);
  assert.equal(takeIn(later, { finished: over }).matches[0].body.kcal, 400);
  // deleted here, it doesn't come back
  assert.equal(takeIn({ ...none, gone: [over.id] }, { finished: over }).matches.length, 0);

  assert.deepEqual(takeIn(none, { people: ['Ben', 'Ana'] }).people, ['Ben', 'Ana']);
  assert.deepEqual(takeIn({ ...none, dropped: ['Ben'] }, { people: ['Ben', 'Ana'] }).people, ['Ana']);
  assert.equal(takeIn(none, null), none);
  assert.deepEqual(remember(['Ana', 'Ben'], ['Cal']), ['Cal', 'Ana', 'Ben']);
  assert.equal(withMatch([], endMatch(startMatch(setup, 0)).match).length, 0, 'a match without a point is not kept');
  assert.equal(readMatches([over, { id: 1 }, null]).length, 1);
  assert.ok(isOver(over));
});

test('a match the Watch no longer has, ended here or left, isn’t held on to, and nothing played is lost', () => {
  const none = { match: null, matches: [], people: [], gone: [], dropped: [], cleared: '', ended: null };
  const at = Date.parse('2026-12-26T09:00:00Z');
  let m = startMatch(setup, at);
  const seen = [m];
  for (let i = 1; i <= 6; i++) { m = give(m, i % 2, {}, at + i * 60000).match; seen.push(m); }
  const word = (match, sentAt, more) => ({ by: 'watch', people: [], sentAt, ...(match ? { match } : {}), ...more });
  const on = takeIn(none, word(m, m.at));
  assert.equal(on.match.won, m.won);

  // the Watch says how things stand, and no match: it was opened again, or put on afresh, and has forgotten which it put away
  const lost = takeIn(on, word(null, m.at + 5000));
  assert.equal(lost.match, null);
  assert.deepEqual(lost.matches.map((x) => [x.id, x.won, isOver(x), x.at]), [[m.id, m.won, true, m.at]], 'kept as it stood, as long as it was played');
  assert.equal(takeIn(on, word(null, m.at - 5000)).match, on.match, 'word from before its last point says nothing of it');
  const over = run(games('000000000000')).m;
  assert.equal(takeIn(on, { by: 'watch', finished: over }).match, on.match, 'nor does a finished match sent by itself');
  assert.equal(takeIn(takeIn(none, word(seen[0], at)), word(null, at + 9000)).matches.length, 0, 'without a point there is nothing to keep');
  const won = takeIn(takeIn(none, word(over, over.at)), word(null, over.at + 9000));
  assert.deepEqual([won.match, won.matches.length, won.matches[0]], [null, 1, over], 'one already over is only put away');

  const other = startMatch(setup, m.at + 3600000);
  const moved = takeIn(on, word(other, other.at));
  assert.deepEqual([moved.match.id, moved.matches.map((x) => x.id)], [other.id, [m.id]], 'another begun without a word of how it ended');

  // ended here
  const ended = letGo(on, m.at + 60000, true);
  assert.deepEqual([ended.match, ended.matches.length, ended.ended], [null, 1, { id: m.id, at: m.at + 60000, asked: true, retired: null }]);
  assert.equal(resultOf(ended.matches[0]).words, 'Ana v Ben 0–0, not finished');
  // the Watch's last word is told again each time the app opens
  const opened = takeIn(JSON.parse(JSON.stringify(ended)), word(m, m.at));
  assert.deepEqual([opened.match, opened.matches.length, opened.ended], [null, 1, ended.ended]);
  // points iPhone hadn't heard of, scored before it was ended here, are kept with it
  const behind = takeIn(letGo(takeIn(none, word(seen[3], seen[3].at)), m.at + 60000, true), word(m, m.at));
  assert.deepEqual([behind.match, behind.matches.map((x) => x.won)], [null, [m.won]]);
  // the Watch ends it too, then puts it away
  const there = endMatch(m, m.at + 61000).match;
  const both = takeIn(ended, word(there, there.at));
  assert.deepEqual([both.match, both.matches.map((x) => x.at)], [null, [there.at]]);
  assert.equal(takeIn(both, word(null, there.at + 5000, { cleared: m.id })).matches.length, 1);
  // a point scored since: it is still being played, and not among the finished ones
  const further = give(m, 0, {}, m.at + 90000).match;
  const back = takeIn(ended, word(further, further.at));
  assert.deepEqual([back.match.won, back.matches.length, back.ended], [further.won, 0, null]);
  // still in play there, it is what another couldn't begin for
  const busy = takeIn({ ...ended, start: startOf(setup, m.at + 70000) }, word(m, m.at + 71000, { refused: new Date(m.at + 70000).toISOString() }));
  assert.deepEqual([busy.start, busy.match.id, busy.matches.length], [null, m.id, 0]);
  // deleted since, it stays so
  assert.equal(takeIn({ ...ended, matches: [], gone: [m.id] }, word(m, m.at)).matches.length, 0);

  // left for hours, it is let go of by itself, and a point scored on the Watch after all brings it back
  assert.equal(letGoIfLeft(on, m.at + LEFT), on);
  const left = letGoIfLeft(on, m.at + LEFT + 1);
  assert.deepEqual([left.match, left.matches.length, left.ended.asked], [null, 1, false]);
  assert.equal(takeIn(left, word(m, m.at)).match, null);
  const next = give(m, 0, {}, m.at + LEFT + 60000).match;
  assert.equal(takeIn(left, word(next, next.at)).match.won, next.won);
  assert.equal(letGoIfLeft(none, at), none);
  // and a match set up here is waited for no longer than the Watch would begin it
  const start = startOf(setup, at);
  const waits = { ...none, start };
  assert.equal(letGoIfLeft(waits, at + START_FRESH - 1), waits);
  assert.equal(letGoIfLeft(waits, at + START_FRESH).start, null);
  assert.deepEqual([leftIn(none, at), leftIn(waits, at + 1000), leftIn(on, m.at + 1000), leftIn(on, m.at + 2 * LEFT)], [null, START_FRESH - 1000, LEFT + 1 - 1000, 0]);

  assert.deepEqual(readEnded(JSON.parse(JSON.stringify(ended.ended))), ended.ended);
  for (const bad of [null, 'x', {}, { id: 'x' }, { at: 5 }]) assert.equal(readEnded(bad), null);
  // the Watch lets one left go for another as iPhone does
  assert.ok(readFileSync(join(root, 'targets/watch/Start.swift'), 'utf8').includes('left: Double = 3 * 60 * 60 * 1000') && LEFT === 10800000);
});

test('the matches the Watch is held to are the ones these rules play (npm run golden)', () => {
  assert.equal(readFileSync(join(root, 'test/golden.json'), 'utf8'), text(golden()));
  assert.equal(readFileSync(join(root, 'test/rules.json'), 'utf8'), text(goldenRules()));
});

test('a match set up on iPhone is on its way until the Watch has it', () => {
  const none = { match: null, matches: [], people: [], cleared: '' };
  const start = startOf({ ...setup, players: [[' Ana ', ''], ['Ben', '']] }, 5000);
  assert.equal(start.id, new Date(5000).toISOString());
  assert.deepEqual(start.setup.players, [['Ana', ''], ['Ben', '']]);
  assert.deepEqual([startOf(setup, 5000, 4000).until, startOf(setup, 5000, 6000).until], [null, 6000]);
  const on = { ...none, start };
  // begun: it comes back under the same id
  const begun = { ...startMatch(start.setup, 9000), id: start.id };
  const now = takeIn(on, { match: begun });
  assert.equal(now.start, null);
  assert.equal(now.match.id, start.id);
  // word of an older match, and of nothing at all, leaves it waiting
  assert.equal(takeIn(on, { match: startMatch(setup, 1000) }).start, start);
  assert.equal(takeIn(on, { people: ['Cat'] }).start, start);
  // over before iPhone heard of it; put away; begun by hand instead; and another in play on the Watch
  assert.equal(takeIn(on, { finished: { ...begun, won: games('000000000000') } }).start, null);
  assert.equal(takeIn(on, { cleared: start.id }).start, null);
  assert.equal(takeIn(on, { match: startMatch(setup, 6000) }).start, null);
  const busy = takeIn(on, { match: startMatch(setup, 1000), refused: start.id });
  assert.equal(busy.start, null);
  assert.equal(busy.match.id, new Date(1000).toISOString());
  // kept while it may still begin by itself, and no longer
  assert.deepEqual(readStart(JSON.parse(JSON.stringify(start)), 6000), start);
  assert.equal(readStart(start, 5000 + START_FRESH), null);
  for (const bad of [null, {}, { id: 'x' }, { id: 'x', at: 5000 }]) assert.equal(readStart(bad, 6000), null);
  assert.equal(readFileSync(join(root, 'targets/watch/Start.swift'), 'utf8').includes('fresh: Double = 10 * 60 * 1000'), START_FRESH === 600000);
});

test('what is called besides the score', () => {
  assert.deepEqual(saysOf(null), { ends: true, server: true, faults: false });
  assert.deepEqual(saysOf({ ends: false, server: false, faults: true }), { ends: false, server: false, faults: true });
});

test('Hear the Umpire says the end of a game with what is switched on, and nothing else', () => {
  const have = (id) => existsSync(join(root, 'assets/voice', `${id}.wav`));
  const said = (on, name) => { const { call, recordings: ids } = sampleOf({ ends: false, server: false, faults: false, ...on }, name); return [words(call), ids]; };
  const [plain, ids] = said({});
  assert.match(plain, /^Forty–love\. Game\. /);
  assert.doesNotMatch(plain, /Fault|ends|serve/i);
  assert.equal(ids.length, plain.split('. ').length, 'a list of recordings for each sentence');
  assert.match(said({ faults: true })[0], /^Forty–love\. Fault\. /);
  assert.match(said({ ends: true })[0], /ends/i);
  // who serves is said by name, where one is recorded
  assert.doesNotMatch(said({ server: true })[0], /serve/);
  const [named, theirs] = said({ server: true }, 'Morag');
  assert.match(named, /Morag to serve\.$/);
  assert.deepEqual(theirs[theirs.length - 1], [lineId('Morag to serve.')]);
  for (let n = 0; n < 40; n++) for (const id of said({ ends: true, server: true, faults: true }, 'Morag')[1].flat()) assert.ok(id.startsWith('line_') || recordings().has(id), id);
});

test('a match nobody has opened is called only if it was set up here, or follows one that was called', () => {
  const setup = { kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 0, format: { sets: 1 } };
  const at = Date.UTC(2026, 11, 26, 10);
  const first = give(startMatch(setup, at), 0, {}, at + 60000).match;
  const over = endMatch(first, at + 120000).match;
  const next = startMatch(setup, over.at + SOON - 1);
  const called = { calls: over.id, calledAt: over.at };
  assert.equal(calledOn({ match: first, calls: '', calledAt: 0 }, null), false, 'the Watch’s own');
  assert.equal(calledOn({ match: first, calls: first.id, calledAt: first.at }, null), false, 'called already');
  assert.equal(calledOn({ match: null, ...called }, null), false);
  assert.equal(calledOn({ match: first, calls: '', calledAt: 0 }, startOf(setup, at)), true, 'set up here');
  assert.equal(calledOn({ match: first, calls: '', calledAt: 0 }, startOf(setup, at + 1000)), false, 'another, in play when one was set up');
  assert.equal(calledOn({ match: next, ...called }, null), true, 'the next one');
  assert.equal(calledOn({ match: startMatch(setup, over.at + SOON), ...called }, null), false, 'an hour later');
  assert.equal(calledOn({ match: next, calls: '', calledAt: 0 }, null), false, 'after one that wasn’t called');
  assert.equal(calledOn({ match: next, calls: over.id, calledAt: 0 }, null), false, 'as an app from before 1.5.0 (20) kept it, without when');
});

test('a match ended before a point was played is still one that was called: the next is called too', () => {
  const setup = { kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: null, format: { sets: 1, warm: 1 } };
  const at = Date.UTC(2026, 11, 30, 12);
  const first = startMatch(setup, at);
  const mine = { match: first, matches: [], people: [], calls: first.id, calledAt: first.at };
  const word = (more, sentAt) => ({ by: 'watch', sentAt, ...more });
  const next = startMatch(setup, at + 90000);
  const begun = (was, cleared) => takeIn(was, word({ match: next, cleared }, at + 90000));
  // ended on the Watch while it was warming up, and put away there
  const over = takeIn(mine, word({ match: endMatch(first, at + 70000).match }, at + 70000));
  const there = begun(takeIn(over, word({ match: null, cleared: first.id }, at + 80000)), first.id);
  assert.deepEqual(there.matches, [], 'nothing of it is kept');
  assert.equal(there.match.id, next.id);
  assert.equal(calledOn(there, null), true);
  // or ended here
  const here = begun(letGo(mine, at + 70000, true));
  assert.deepEqual(here.matches, []);
  assert.equal(calledOn(here, null), true);
  // more than an hour later it is another day's
  const late = takeIn(here, word({ match: startMatch(setup, at + 70000 + SOON) }, at + 70000 + SOON));
  assert.equal(calledOn(late, null), false);
});
