import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TOSS_WAYS, allTakes, recordings, sayable, soundTakes, takeId, takes, takesOf, tossWon, tossed, whoFor, words } from '../src/core/calls.js';
import { answered, asks, begin, canTakeBack, endMatch, fault, formatWords, give, letServe, newer, isOver, readMatch, resultOf, sampleOf, sayAgain, serverOf, serves, startMatch, stateOf, takeBack, timeUp, voices } from '../src/core/match.js';
import { nameId, nameIds, nameTexts, nextOf, recordingsOf } from '../src/core/names.js';
import { LEFT, SOON, START_FRESH, calledOn, leftIn, letGo, letGoIfLeft, readEnded, readMatches, readStart, remember, restOf, saysOf, startOf, takeIn, withMatch } from '../src/core/state.js';
import { serverNow } from '../src/core/score.js';
import { golden, text } from '../tools/golden.mjs';
import { COPIES, WATCH_LIST, mastersHere, watchList, webList } from '../tools/voice-files.mjs';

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
  // once the winner has been named, it isn't told again
  assert.deepEqual([0, 1, 2].map((way) => words(tossed(0, true, who, way, true))), ['Ana elected to serve.', 'Ana chose to serve.', 'Ana will serve first.']);
  assert.equal(words(tossed(1, false, who, 2, true)), 'Ben will receive.');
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

test('short sets and a pro set are said in full: how long, the games past six, and a set lost', () => {
  const as = (format, players = setup.players) => ({ ...setup, players, format: { ...setup.format, ...format } });
  const no = [['', ''], ['', '']];
  const all = recordings();
  const say = (won, s) => { const { m, said, say: ids } = run(games(won), [true, true], s, 0); for (const id of ids) assert.ok(all.has(id) || id.startsWith('@'), id); return { m, said, ids }; };
  const opening = (format) => begin(startMatch(as(format), 0), [true, true]).call[0];
  assert.deepEqual([{ sets: 3, games: 4 }, { sets: 1, games: 4 }, { sets: 1, games: 8 }, { sets: 1, games: 0 }].map((f) => [opening(f).words, opening(f).say[0]]), [
    ['Best of three short sets.', 'best_of_three_short'], ['One short set.', 'one_short_set'], ['Pro set. First to eight.', 'pro_set'], ['Match tie-break. First to ten.', 'tiebreak_match']]);
  // every score a pro set can stand at past where a set to six ends, for either side, named or not
  const pro = { sets: 1, games: 8 };
  for (let hi = 6; hi <= 8; hi++) for (let lo = hi === 8 ? 7 : 0; lo < hi; lo++) {
    // level for as long as it goes, then the leader's games in a row
    const order = `${'01'.repeat(lo)}${'0'.repeat(hi - lo)}`;
    const words = `${['six', 'seven', 'eight'][hi - 6]} games to ${['love', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][lo]}.`;
    const named = say(order, as(pro));
    assert.ok(named.said.includes(`Ana leads ${words}`) && named.ids.includes(`leads_${hi}_${lo}`), named.said);
    const plain = say(order, as(pro, no));
    assert.ok(plain.said.toLowerCase().includes(words) && plain.ids.includes(`games_${hi}_${lo}`), plain.said);
  }
  assert.ok(say('01'.repeat(7), as(pro)).said.includes('Seven games all.'));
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
    const heard = [m.start[1], ...m.tossed.map((t) => t[1]), ...m.steps.flatMap((s) => [...s.heard.map((h) => h.split(' = ')[1]), s.back?.[1], s.again?.[1], s.time?.[1], s.asked?.[3]])].filter(Boolean).join(' ').split(/[ +]/).filter(Boolean);
    assert.ok(heard.length > (m.setup.format.games === 0 ? 12 : 50));
    for (const id of heard) assert.ok(all.has(id) || /^@[0-5]?$/.test(id), `${id} has no recording`);
  }
  for (const dir of ['src', 'modules/umpire', 'targets/watch']) {
    for (const f of readdirSync(join(root, dir), { recursive: true })) {
      if (!/\.(js|swift)$/.test(f)) continue;
      const code = readFileSync(join(root, dir, f), 'utf8');
      assert.ok(!/AVSpeech|expo-speech|speechSynthesis/.test(code), `${dir}/${f} speaks in another voice`);
    }
  }
});

test('whoever is playing is recorded once each before anyone is again, and nothing twice', () => {
  const there = new Set(nameTexts('Ben').slice(0, 1).map((t) => t.id));
  const have = (ids) => new Set(ids.filter((id) => there.has(id)));
  const list = ['Ana', 'Ben'].map((spoken) => ({ spoken, said: spoken }));
  const asked = [];
  for (let n = nextOf(list, have); n; n = nextOf(list, have)) { asked.push([n.spoken, n.texts.length]); n.texts.forEach((t) => { assert.ok(!there.has(t.id)); there.add(t.id); }); }
  assert.deepEqual(asked, [['Ana', 2], ['Ben', 1], ['Ana', 4], ['Ben', 4]]);
  // one that never comes is given up, and doesn't hold up the rest
  const given = nameIds('Ana')[0];
  assert.deepEqual(nextOf(list, () => new Set(), (id) => id === given).texts.map((t) => t.id), [nameIds('Ana')[1]]);
  assert.equal(nextOf([], have), null);
});

test('whoever wins the toss is always named, a new way each time', () => {
  const all = new Set(allTakes().map((t) => t.id));
  for (const [names, said, doubles] of [[['Ana', 'Ben'], [true, true], false], [['Ana & Cat', 'Ben & Dan'], [true, true], true], [['Ana', 'Ben'], [false, false], false], [['', ''], [false, false], false], [['', ''], [false, false], true]]) {
    for (const won of [0, 1]) {
      const heard = Array.from({ length: TOSS_WAYS }, (_, way) => tossWon(won, whoFor(names, said), way, doubles));
      for (const call of heard) {
        assert.equal(call.length, 1);
        assert.ok(call[0].say.length && call[0].say.every((id) => all.has(id) || id.startsWith(`@${won}`)), call[0].say.join());
        if (names[won]) assert.ok(call[0].words.includes(names[won]), call[0].words);
        else assert.match(call[0].words, won ? (doubles ? /[Yy]our opponents/ : /[Yy]our opponent\b/) : /[Yy]ou/);
      }
      const ways = heard.map((c) => c[0].say.join('+'));
      ways.forEach((w, i) => assert.notEqual(w, ways[(i + 1) % TOSS_WAYS], 'never two running alike'));
      assert.equal(new Set(ways).size, said[won] ? 5 : won ? 3 : 4);
    }
  }
  assert.equal(words(tossWon(0, whoFor(['Ana & Cat', 'Ben & Dan']), 2, true)), 'Ana & Cat have won the toss.');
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
  assert.equal(new Set(texts.map((t) => t.id)).size, 6, 'three takes of each');
  // each with a delivery of its own before it, as all of the umpire's recordings were asked for
  for (const { words: w } of texts) assert.match(w, /^\[(calm|measured|firm|brisk)\] Ana and Ben[.,]$/);
  for (const on of [false, true]) assert.equal(new Set(texts.filter((t) => t.id.includes('_on') === on).map((t) => t.words)).size, 3, 'no two takes asked for alike');
  assert.equal(nameId('Ana'), 'name_a5ea527d', 'the Watch looks for the same (targets/watch/Voice.swift)');
  // what iPhone's native side keeps (modules/umpire/ios/Voice.swift nameForm)
  for (const { id } of texts) assert.match(id, /^name_[0-9a-f]{8}(_on)?(_t[23])?$/);
});

test('the recordings are the same in the iPhone app, the Watch app and the browser', () => {
  const here = mastersHere();
  const all = new Set([...allTakes().map((t) => t.id), ...soundTakes()]);
  for (const id of here) assert.ok(all.has(id), `${id} is on no call`);
  assert.deepEqual(readdirSync(COPIES).map((f) => f.replace('.m4a', '')).sort(), here);
  for (const id of here) assert.ok(statSync(join(COPIES, `${id}.m4a`)).size > 2000, id);
  // the Watch, which never makes a sound, knows them by name and has none
  assert.equal(readFileSync(WATCH_LIST, 'utf8'), watchList(here));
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
  assert.equal(takeBack(m, [true, true]).match.when.length, 18);
  assert.equal(readMatch({ id: 'x', won: '012' }), null);
  assert.equal(readMatch(null), null);
});

test('a serve that misses: Fault once is a second serve, twice gives the point away', () => {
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

const four = { kind: 'doubles', players: [['Morag', 'Ewan'], ['Priya', 'Callum']], server: 0, format: { sets: 3, final: 'set', deciding: false } };
const all = [true, true, true, true, true, true];

test('in doubles whoever serves is asked for once a pair, and then known all match', () => {
  let m = startMatch(four, 1000);
  assert.deepEqual([asks(m), serverOf(m)], [0, null]);
  // nothing is said of a server nobody has named
  assert.equal(words(begin(m, all).call), 'Best of three sets. Ready? Play.');
  m = serves(m, 0, 1).match;
  assert.deepEqual([asks(m), serverOf(m)], [null, 1]);
  assert.equal(words(answered(m, all).call), 'Best of three sets. Ewan to serve. Ready? Play.');
  const game = (side, options = { server: true }) => { let r; for (let i = 0; i < 4; i++) { r = give(m, side, all, options, m.at + 30000); m = r.match; } return words(r.call); };
  // the other pair's turn: it has to be asked, so its name isn't in the call
  assert.equal(game(0), 'Game, Morag & Ewan. First game. Change ends.');
  assert.equal(asks(m), 1);
  m = serves(m, 1, 0).match;
  const r = answered(m, all, { server: true });
  assert.equal(words(r.call), 'Priya to serve.');
  assert.deepEqual(r.call[0].say, ['@4+', 'to_serve'], 'her own name, not the pair’s');
  assert.equal(voices(four)[4], 'Priya');
  assert.equal(game(1), 'Game, Priya & Callum. One game all, first set. Morag to serve.');
  assert.equal(game(0), 'Game, Morag & Ewan. Morag & Ewan lead two games to one. Change ends. Callum to serve.');
  assert.equal(game(1), 'Game, Priya & Callum. Two games all, first set. Ewan to serve.');
  assert.deepEqual([asks(m), serverOf(m)], [null, 1]);
  // Say Who Serves off: the same, without it
  assert.doesNotMatch(game(0, {}), /to serve/);
  // it was Callum's partner after all: put right, with the points as they were
  const put = serves(m, 1, 0).match;
  assert.deepEqual([serverOf(m), serverOf(put), put.won], [0, 0, m.won]);
  assert.equal(serverOf(serves(m, 1, 1).match), 1);
});

test('each of a pair serves in turn into a tie-break and through it, and a new set starts as the last did', () => {
  let m = startMatch(four, 1000);
  m = serves(m, 0, 0).match;
  const who = () => four.players[serverNow(stateOf(m))][serverOf(m)];
  const point = (side) => { m = give(m, side, all, {}, m.at + 30000).match; if (asks(m) != null) m = serves(m, asks(m), 0).match; };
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

test('a fault that was a let: the serve again, and a double fault’s point given back', () => {
  const yes = [true, true];
  let r = letServe(fault(startMatch(setup, 1000), yes).match, { faults: true });
  assert.deepEqual([r.match.second, r.match.won, words(r.call)], [false, '', 'Let, first service.']);
  const twice = fault(fault(startMatch(setup, 1000), yes).match, yes).match;
  assert.equal(twice.won, '1');
  r = letServe(twice, { faults: true });
  assert.deepEqual([r.match.second, r.match.won, r.match.faults, words(r.call)], [true, '', '', 'Let, second service.']);
  assert.equal(words(letServe(twice).call), '', 'and nothing is said of it unless asked for');
  // never of a match put away, or with nothing to take back
  assert.equal(letServe(startMatch(setup, 1000)).match.rev, 1);
});

test('Time, with who serves next', () => {
  let m = serves(startMatch(four, 1000), 0, 0).match;
  for (let i = 0; i < 4; i++) m = give(m, 0, all, {}, m.at + 30000).match;
  assert.equal(words(timeUp(m, all, { server: true }).call), 'Time.', 'not yet known');
  m = serves(m, 1, 1).match;
  assert.equal(words(timeUp(m, all, { server: true }).call), 'Time. Callum to serve.');
  assert.equal(words(timeUp(m, all).call), 'Time.');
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
  assert.match(run('000111', [true, true], sudden).said, /^Deuce\. Deciding point/);
  assert.match(run('0001111', [true, true], sudden).said, /^Game, Ben\. /);
});

test('of two copies of a match the one changed more is kept', () => {
  const a = run('00').m;
  const b = give(a, 1, [true, true]).match;
  assert.equal(newer(a, b), b);
  assert.equal(newer(b, a), b);
  assert.equal(newer(null, a), a);
  const back = takeBack(b, [true, true]).match;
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

test('a match the Watch no longer has, ended here or left, isn’t held on to, and nothing played is lost', () => {
  const none = { match: null, matches: [], people: [], gone: [], dropped: [], cleared: '', ended: null };
  const at = Date.parse('2026-12-26T09:00:00Z');
  let m = startMatch(setup, at);
  const seen = [m];
  for (let i = 1; i <= 6; i++) { m = give(m, i % 2, [true, true], {}, at + i * 60000).match; seen.push(m); }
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
  assert.deepEqual([ended.match, ended.matches.length, ended.ended], [null, 1, { id: m.id, at: m.at + 60000, asked: true }]);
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
  const further = give(m, 0, [true, true], {}, m.at + 90000).match;
  const back = takeIn(ended, word(further, further.at));
  assert.deepEqual([back.match.won, back.matches.length, back.ended], [further.won, 0, null]);
  // still in play there, it is what another couldn't begin for
  const busy = takeIn({ ...ended, start: startOf(setup, null, m.at + 70000) }, word(m, m.at + 71000, { refused: new Date(m.at + 70000).toISOString() }));
  assert.deepEqual([busy.start, busy.match.id, busy.matches.length], [null, m.id, 0]);
  // deleted since, it stays so
  assert.equal(takeIn({ ...ended, matches: [], gone: [m.id] }, word(m, m.at)).matches.length, 0);

  // left for hours, it is let go of by itself, and a point scored on the Watch after all brings it back
  assert.equal(letGoIfLeft(on, m.at + LEFT), on);
  const left = letGoIfLeft(on, m.at + LEFT + 1);
  assert.deepEqual([left.match, left.matches.length, left.ended.asked], [null, 1, false]);
  assert.equal(takeIn(left, word(m, m.at)).match, null);
  const next = give(m, 0, [true, true], {}, m.at + LEFT + 60000).match;
  assert.equal(takeIn(left, word(next, next.at)).match.won, next.won);
  assert.equal(letGoIfLeft(none, at), none);
  // and a match set up here is waited for no longer than the Watch would begin it
  const start = startOf(setup, null, at);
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
});

test('a match set up on iPhone is on its way until the Watch has it', () => {
  const none = { match: null, matches: [], people: [], cleared: '' };
  const start = startOf({ ...setup, players: [[' Ana ', ''], ['Ben', '']] }, { won: 1, serve: false }, 5000);
  assert.equal(start.id, new Date(5000).toISOString());
  assert.deepEqual(start.setup.players, [['Ana', ''], ['Ben', '']]);
  assert.equal(start.setup.server, 0, 'who won the toss chose to receive');
  assert.equal(startOf(setup, null, 5000).toss, null);
  const on = { ...none, start };
  // begun: it comes back under the same id
  const begun = { ...startMatch(start.setup, 9000, start.toss), id: start.id };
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
  assert.deepEqual(theirs[theirs.length - 1], [nameId('Morag', true), 'to_serve']);
  for (let n = 0; n < 40; n++) for (const id of said({ ends: true, server: true, faults: true }, 'Morag')[1].flat()) assert.ok(id.startsWith('name_') || have(id), id);
});

test('a match nobody has opened is called only if it was set up here, or follows one that was called', () => {
  const setup = { kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 0, format: { sets: 1 } };
  const at = Date.UTC(2026, 11, 26, 10);
  const first = give(startMatch(setup, at), 0, [true, true], {}, at + 60000).match;
  const over = endMatch(first, at + 120000).match;
  const next = startMatch(setup, over.at + SOON - 1);
  assert.equal(calledOn({ match: first, matches: [], calls: '' }, null), false, 'the Watch’s own');
  assert.equal(calledOn({ match: first, matches: [], calls: first.id }, null), false, 'called already');
  assert.equal(calledOn({ match: null, matches: [over], calls: over.id }, null), false);
  assert.equal(calledOn({ match: first, matches: [], calls: '' }, startOf(setup, null, at)), true, 'set up here');
  assert.equal(calledOn({ match: first, matches: [], calls: '' }, startOf(setup, null, at + 1000)), false, 'another, in play when one was set up');
  assert.equal(calledOn({ match: next, matches: [over], calls: over.id }, null), true, 'the next one');
  assert.equal(calledOn({ match: startMatch(setup, over.at + SOON), matches: [over], calls: over.id }, null), false, 'an hour later');
  assert.equal(calledOn({ match: next, matches: [over], calls: '' }, null), false, 'after one that wasn’t called');
  assert.equal(calledOn({ match: next, matches: [], calls: over.id }, null), false, 'after one since deleted');
});
