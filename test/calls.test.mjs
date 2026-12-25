import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { allTakes, recordings, sayable, takeId, takes, takesOf, tossed, whoFor, words } from '../src/core/calls.js';
import { begin, canTakeBack, changeServer, endMatch, fault, give, newer, isOver, readMatch, resultOf, sayAgain, startMatch, stateOf, takeBack } from '../src/core/match.js';
import { nameId, nameTexts, recordingsOf } from '../src/core/names.js';
import { readMatches, remember, takeIn, withMatch } from '../src/core/state.js';
import { golden, text } from '../tools/golden.mjs';
import { COPIES, mastersHere, webList } from '../tools/voice-files.mjs';

const root = new URL('..', import.meta.url).pathname;
const setup = { kind: 'singles', players: [['Ana', ''], ['Ben', '']], server: 0, format: { sets: 3, final: 'set', deciding: false } };
// begun at 0 a match starts on the calls' second wording, at 1000 on their first (match.js wayOf)
const run = (won, said = [true, true], s = setup, from = 1000) => {
  let m = startMatch(s, from);
  let call = [];
  for (const w of won) ({ match: m, call } = give(m, Number(w), said, {}, m.at + 1000));
  return { m, said: words(call), say: call.flatMap((l) => l.say) };
};
const games = (who) => [...who].map((g) => g.repeat(4)).join('');

test('the umpire calls the server first, and names whoever is ahead', () => {
  assert.equal(words(begin(startMatch(setup, 0), [true, true]).call), 'Best of three sets. Ana to serve. Play.');
  assert.equal(run('0').said, 'Fifteen–love.');
  assert.equal(run('1').said, 'Love–fifteen.');
  assert.equal(run('0000' + '0').said, 'Love–fifteen.', 'Ben serves now');
  assert.equal(run('000111').said, 'Deuce.');
  assert.equal(run('0001110').said, 'Advantage Ana.');
  assert.equal(run(games('0')).said, 'Game, Ana. First game. Change ends.');
  assert.equal(run(games('01')).said, 'Game, Ben. One game all, first set.');
  assert.equal(run(games('010')).said, 'Game, Ana. Ana leads two games to one. Change ends.');
  assert.equal(run(games('000000')).said, 'Game and first set, Ana. Six games to love. Ana leads one set to love.');
  assert.equal(run(games('010101010101')).said, 'Game, Ben. Six games all. Tie-break.');
  assert.equal(run(`${games('010101010101')}001`).said, 'Two–one, Ana.');
  assert.equal(run(games('000000111111')).said, 'Game and second set, Ben. Six games to love. One set all.');
  assert.equal(run(games('000000000000')).said, 'Game, set, match, Ana. Six–love, six–love.');
});

test('the words of a game’s end turn with every game, and with every match', () => {
  const other = (won) => run(won, [true, true], setup, 0).said;
  assert.equal(words(begin(startMatch(setup, 1000), [true, true]).call), 'Best of three sets. Ana to serve. Ready? Play.');
  assert.equal(other(games('0')), 'Game, Ana. Ana leads one game to love. Change ends, please.');
  assert.equal(other(games('01')), 'Game, Ben. One game all.');
  assert.equal(other(games('010')), 'Game, Ana. Ana leads two games to one, first set. Change ends, please.');
  assert.equal(other(games('000000000000')), 'Game, set and match, Ana. Six–love, six–love.');
  // the score itself is only ever said as it is
  for (const won of ['0', '01', '0011', '000111', '0001110']) assert.equal(other(won), run(won).said);
});

test('a recording is never heard twice running, and each take is heard before any comes back', () => {
  const all = new Set(allTakes().map((t) => t.id));
  for (const id of ['score_deuce', 'game_to', 'ends', 'game', 'leads_2_1']) {
    const pick = takes((x) => all.has(x));
    const n = takesOf(id);
    const heard = Array.from({ length: n * 12 }, () => pick(id));
    heard.forEach((x, i) => { if (i) assert.notEqual(x, heard[i - 1], id); });
    for (let i = 0; i < heard.length; i += n) assert.equal(new Set(heard.slice(i, i + n)).size, n, `${id}: every take in each round`);
  }
  // with one take there, or none, there is nothing to choose
  assert.equal(takes((x) => x === 'ends')('ends'), 'ends');
  assert.equal(takes(() => false)('ends'), 'ends');
  assert.equal(new Set(allTakes().map((t) => t.id)).size, allTakes().length);
  assert.equal(takeId('ends', 1), 'ends');
});

test('the toss: who won it, what they chose, and who serves', () => {
  const who = whoFor(['Ana', 'Ben'], [true, true]);
  assert.equal(words(tossed(1, true, who, 0)), 'Ben won the toss and elected to serve.');
  assert.equal(words(tossed(0, false, who, 1)), 'Ana won the toss and chose to receive.');
  assert.deepEqual(startMatch(setup, 0, { won: 1, serve: false }).toss, { won: 1, serve: false });
  assert.equal(startMatch(setup, 0, { won: 4 }).toss, null);
});

test('a point taken back, and the score said again', () => {
  const { m } = run('001');
  assert.equal(words(takeBack(m, [true, true]).call), 'Correction. Thirty–love.');
  assert.equal(words(takeBack(takeBack(m, [true, true]).match, [true, true]).call), 'Correction. The score is, fifteen–love.');
  assert.equal(words(takeBack(run('0').m, [true, true]).call), 'Correction. Love–all.');
  assert.equal(words(sayAgain(m, [true, true]).call), 'Thirty–fifteen.');
  assert.equal(words(sayAgain(run(games('01')).m, [true, true]).call), 'One game all, first set.');
});

test('a name with no recording: on the screen all the same, and the call goes without it', () => {
  const r = run('0001110', [false, true]);
  assert.equal(r.said, 'Advantage Ana.');
  assert.deepEqual(r.say, ['advantage_server']);
  const none = run('000111', [true, true], { ...setup, players: [['', ''], ['', '']] });
  assert.equal(none.said, 'Deuce.');
  const plain = run(games('0'), [true, true], { ...setup, players: [['', ''], ['', '']] });
  assert.equal(plain.said, 'Game. First game. Change ends.');
});

test('every call of every match has its recordings on the list, in no other voice', () => {
  const all = recordings();
  for (const m of golden({ matches: 60, seed: 5 })) {
    const heard = [m.start[1], ...m.steps.flatMap((s) => [s[3], s[5], s[7]])].filter(Boolean).join(' ').split(/[ +]/).filter(Boolean);
    for (const id of heard) {
      const plain = id.replace(/\+$/, '');
      assert.ok(all.has(id) || plain === '@0' || plain === '@1' || plain === '@', `${id} has no recording`);
    }
  }
  for (const dir of ['src', 'modules/umpire', 'targets/watch']) {
    for (const f of readdirSync(join(root, dir), { recursive: true })) {
      if (!/\.(js|swift)$/.test(f)) continue;
      const code = readFileSync(join(root, dir, f), 'utf8');
      assert.ok(!/AVSpeech|expo-speech|speechSynthesis/.test(code), `${dir}/${f} speaks in another voice`);
    }
  }
});

test('what has no recording is left out, a sentence at a time', () => {
  const { call } = give(run('0').m, 0, [true, true]);
  assert.deepEqual(sayable(call, (id) => id === 'score_thirty_love').map((l) => l.words), ['Thirty–love.']);
  const game = give(run('000').m, 0, [true, true]).call;
  assert.deepEqual(sayable(game, (id) => id === 'game_to').map((l) => l.words), ['Game, Ana.']);
  assert.deepEqual(recordingsOf(sayable(game, (id) => id === 'game_to'), ['Ana', 'Ben']), [['game_to', nameId('Ana')]]);
});

test('a name is known by its words, in both of its recordings', () => {
  assert.equal(nameId('Ana'), nameId('ana'));
  assert.notEqual(nameId('Ana'), nameId('Anna'));
  assert.match(nameId('Zoë', true), /^name_[0-9a-f]{8}_on$/);
  const texts = nameTexts('Ana and Ben');
  assert.deepEqual([...new Set(texts.map((t) => t.words))], ['Ana and Ben.', 'Ana and Ben,']);
  assert.equal(new Set(texts.map((t) => t.id)).size, 6, 'three takes of each');
  // what iPhone's native side keeps (modules/umpire/ios/Voice.swift nameForm)
  for (const { id } of texts) assert.match(id, /^name_[0-9a-f]{8}(_on)?(_t[23])?$/);
});

test('the recordings are the same in the iPhone app, the Watch app and the browser', () => {
  const here = mastersHere();
  const all = new Set(allTakes().map((t) => t.id));
  for (const id of here) assert.ok(all.has(id), `${id} is on no call`);
  for (const dir of COPIES) {
    assert.deepEqual(readdirSync(dir).map((f) => f.replace('.m4a', '')).sort(), here);
    for (const id of here) assert.ok(statSync(join(dir, `${id}.m4a`)).size > 2000, id);
  }
  assert.equal(readFileSync(join(root, 'modules/umpire/clips.web.js'), 'utf8'), webList(here));
});

test('a match is kept as who won each point, and read back whole', () => {
  const { m } = run(games('0101') + '001');
  const back = readMatch(JSON.parse(JSON.stringify(m)));
  assert.deepEqual(back, m);
  assert.deepEqual(stateOf(back), stateOf(m));
  assert.equal(back.when.length, 19);
  // a point taken back takes its time with it
  assert.equal(takeBack(m, [true, true]).match.when.length, 18);
  assert.equal(readMatch({ id: 'x', won: '012' }), null);
  assert.equal(readMatch(null), null);
});

test('a serve that misses: the net once is a second serve, twice gives the point away', () => {
  const yes = [true, true];
  let m = startMatch(setup, 1000);
  let r = fault(m, yes);
  assert.equal(words(r.call), '', 'nothing is said of a fault unless asked for');
  assert.deepEqual([r.match.second, r.match.won, r.match.faults, r.match.rev], [true, '', '', 2]);
  // a point begun on it is the point's, and the next begins on a first serve
  m = give(r.match, 0, yes).match;
  assert.deepEqual([m.second, m.won, m.faults], [false, '0', '1']);
  m = give(m, 0, yes).match;
  // twice: to whoever is receiving, called as any point is
  r = fault(fault(m, yes).match, yes);
  assert.deepEqual([r.match.second, r.match.won, r.match.faults], [false, '001', '102']);
  assert.equal(words(r.call), 'Thirty–fifteen.');
  assert.equal(r.match.when.length, 3);
  // said out loud for those who ask
  assert.equal(words(fault(m, yes, { faults: true }).call), 'Fault.');
  assert.equal(words(fault(fault(m, yes, { faults: true }).match, yes, { faults: true }).call), 'Fault. Thirty–fifteen.');
  assert.equal(words(give(fault(m, yes, { faults: true }).match, 0, yes, { faults: true }).call), 'Forty–love.');
});

test('Undo takes back the last tap alone, a fault or a point', () => {
  const yes = [true, true];
  const m = fault(startMatch(setup, 1000), yes).match;
  assert.ok(canTakeBack(m), 'a fault before the first point');
  let r = takeBack(m, yes);
  assert.deepEqual([r.match.second, words(r.call), canTakeBack(r.match)], [false, '', false]);
  // a double fault taken back is a second serve again, and then a first
  r = takeBack(fault(m, yes).match, yes);
  assert.deepEqual([r.match.second, r.match.won, r.match.faults], [true, '', '']);
  assert.match(words(r.call), /^Correction\. /);
  assert.equal(takeBack(r.match, yes).match.second, false);
  // a point on a first serve goes back to a first serve
  assert.equal(takeBack(give(startMatch(setup, 1000), 1, yes).match, yes).match.second, false);
});

test('a double fault can lose the match, and one over takes no more', () => {
  const yes = [true, true];
  // Ben serves at love–forty, match point to Ana
  const { m } = run(`${games('0000000000' + '0')}000`);
  assert.equal(isOver(m), false);
  const over = fault(fault(m, yes).match, yes);
  assert.ok(isOver(over.match));
  assert.match(words(over.call), /^Game, set( and|,) match, Ana\. /);
  assert.equal(fault(over.match, yes).match, over.match);
});

test('a match kept before faults were, or with fewer than its points, says nothing of them', () => {
  const { m } = run('0011');
  const { faults, second, ...old } = m;
  const back = readMatch(old);
  assert.deepEqual([back.faults, back.second], ['', false]);
  assert.equal(give(back, 0, [true, true]).match.faults, '', 'not known for all of them, so not kept for some');
  assert.equal(readMatch({ ...m, faults: '01' }).faults, '');
  assert.equal(readMatch({ ...m, faults: '0129' }).faults, '');
  const played = fault(run('01').m, [true, true]).match;
  assert.deepEqual(readMatch(JSON.parse(JSON.stringify(played))), played);
});

test('of two copies of a match the one changed more is kept', () => {
  const a = run('00').m;
  const b = give(a, 1, [true, true]).match;
  assert.equal(newer(a, b), b);
  assert.equal(newer(b, a), b);
  assert.equal(newer(null, a), a);
  const back = takeBack(b, [true, true]).match;
  assert.equal(newer(b, back), back, 'a point taken back is a change too');
  assert.equal(changeServer(a).match.setup.server, 1);
  assert.equal(changeServer(a).match.won, a.won);
});

test('a finished match in a line', () => {
  assert.equal(resultOf(run(games('000000000000')).m).words, 'Ana beat Ben 6–0 6–0');
  assert.equal(resultOf(endMatch(run(games('010')).m).match).words, 'Ana v Ben 2–1, not finished');
  assert.equal(resultOf(startMatch(setup)), null);
});

test('iPhone takes in the match as the Watch keeps it, and keeps the finished ones', () => {
  const none = { match: null, matches: [], people: ['Ana'], gone: [], dropped: [], cleared: '' };
  const { m } = run('0');
  const further = give(m, 0, [true, true]).match;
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
  assert.equal(takeIn(won, { match: takeBack(over, [true, true]).match }).matches.length, 0);
  // and the news of the win, arriving after that, doesn't make it a past one
  assert.equal(takeIn(takeIn(on, { match: takeBack(over, [true, true]).match }), { finished: over }).matches.length, 0);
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

test('the matches the Watch is held to are the ones these rules play (npm run golden)', () => {
  assert.equal(readFileSync(join(root, 'test/golden.json'), 'utf8'), text(golden()));
});
