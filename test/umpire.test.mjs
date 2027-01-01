/* The Watch's umpire itself (targets/watch/Umpire.swift), played here with no Watch: its own code with stand-ins for the little of Apple's it
   needs (tools/swift-check/match), tapped second by second, and what iPhone is asked to say, and when. Skipped where there is
   no Swift compiler, as watch.test.mjs is. Played in real time, a second a tap, so `npm test` runs it by itself after the others. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WARM } from '../src/core/score.js';

const root = new URL('..', import.meta.url).pathname;
const swiftc = process.env.SWIFTC || 'swiftc';
let there = true;
try { execFileSync(swiftc, ['--version'], { stdio: 'ignore' }); } catch (e) { there = false; }

/* Taps, a second each (f Fault; l Let; d a double pinch; v a wrist twisted twice; r an arm raised; 0 and 1 a point; u Undo; s the score put at 3–2, 40–15; c the court booked for
   one more second; e ended on iPhone, side 1 retired; . nothing), what is switched on
   (faults called; arm, a raised one watched for; twist, a wrist twisted twice), what is said ([after which tap, how many seconds after it, …]), and how the match
   stands after. */
const PLAYED = [
  ['a fault is called at once', 'f..', 'faults', [[1, 0, 'fault']], ' second serve'],
  ['a let is all that is called of one, and the score stays', 'l..', 'faults', [[1, 0, 'let_first']], ' first serve'],
  ['on a second serve too', 'f.l..', 'faults', [[1, 0, 'fault'], [2, 0, 'let_second']], ' second serve'],
  ['a double fault is called as its score alone', 'f.f..', 'faults', [[1, 0, 'fault'], [2, 0, 'score_love_fifteen']], '1 first serve'],
  ['a fault taken back, and the serve is the first again', 'f.u..', 'faults', [[1, 0, 'fault']], ' first serve'],
  ['a double fault taken back is put right out loud', 'f.f.u..', 'faults', [[1, 0, 'fault'], [2, 0, 'score_love_fifteen'], [3, 0, 'correction', 'score_love_all']], ' second serve'],
  ['with faults not called, a double fault is its score too', 'l.f.l.f..', 'quiet', [[4, 0, 'score_love_fifteen']], '1 first serve'],
  ['a raised arm is a fault of theirs', '....r..', 'faults arm theirs', [[1, 0, 'fault']], ' second serve'],
  ['and a double fault', '....r....r..', 'faults arm theirs', [[1, 0, 'fault'], [2, 0, 'score_love_fifteen']], '0 first serve'],
  ['but not straight after anything else', '....f.r.0.r.', 'faults arm theirs', [[1, 0, 'fault'], [3, 0, 'score_love_fifteen']], '0 first serve'],
  // Francisco, 1 January 2027: "when the user is serving it should ignore it"
  ['while you serve it is no fault, on either serve', '....r.f....r..', 'faults arm', [[2, 0, 'fault']], ' second serve'],
  ['a double pinch is a fault', 'd..', 'faults', [[1, 0, 'fault']], ' second serve'],
  ['and a let while a raised arm is for faults', '....r.d..', 'faults arm workout theirs', [[1, 0, 'fault'], [2, 0, 'let_second']], ' second serve'],
  ['but a fault again as you serve, when no arm is', 'd..', 'faults arm workout', [[1, 0, 'fault']], ' second serve'],
  ['but still a fault where no arm can be watched for', 'd..', 'faults arm', [[1, 0, 'fault']], ' second serve'],
  ['a wrist twisted twice is an ace, to whoever serves', '....v..', 'faults twist workout', [[1, 0, 'score_fifteen_love']], '0 first serve', undefined, undefined, '2'],
  ['theirs too', 'B....v..', 'faults twist opening', [[1, 0, 'best_of_three', 'play'], [2, 0, 'score_fifteen_love']], '1 first serve', undefined, undefined, '2'],
  ['and on a second serve', 'f....v..', 'faults twist', [[1, 0, 'fault'], [2, 0, 'score_fifteen_love']], '0 first serve', undefined, undefined, '2'],
  ['but not straight after a point', '0.v..', 'faults twist', [[1, 0, 'score_fifteen_love']], '0 first serve', undefined, undefined, '0'],
  ['and Undo takes it back', '....v.u..', 'faults twist', [[1, 0, 'score_fifteen_love'], [2, 0, 'correction', 'score_love_all']], ' first serve', undefined, undefined, ''],
  ['nor unless it was asked for', '....v..', 'faults', [], ' first serve'],
  ['a name changed on iPhone, in the match in play', '0.n.0.', 'named', [[1, 0, 'score_fifteen_love'], [3, 0, 'score_thirty_love']], '00 first serve', 'named ["Anna", "Ben"] ["Anna", "Ben"] ["Anna", "Ben"]'],
  ['nor unless it was asked for', '....r..', 'faults', [], ' first serve'],
  ['the score put right is called, and play goes on from it', '0.s.0..', 'quiet', [[1, 0, 'score_fifteen_love'], [2, 0, 'correction', 'score_fifteen_forty'], [3, 0, 'game', 'games_4_2']], '0000111100001111000001000 first serve'],
  ['and Undo takes the whole of it back', '0.s.u..', 'quiet', [[1, 0, 'score_fifteen_love'], [2, 0, 'correction', 'score_fifteen_forty']], '0 first serve'],
  ['the court’s time is up', '.....c...', 'quiet', [[1, 1, 'time']], ' first serve'],
  ['but a point just given is called first', '0.c.....', 'quiet', [[1, 0, 'score_fifteen_love'], [2, 3, 'time']], '0 first serve'],
  ['ended on iPhone, as the other side couldn’t go on', '0.e.', 'quiet', [[1, 0, 'score_fifteen_love']], '0 first serve', undefined, 'over Won 0–0, retired'],
];

/* And as it opens (Francisco: "Shouldn't toss a coin be part of the match itself?"; "Warm up is before toss"): w the warm-up ended; A and B who
   serves first, by hand; x and y which of the pair; t the coin settled on side 1, S and R what they chose; p Play; u Undo; and said on iPhone,
   W, T and P each with what went before, or b for side 1. How many times iPhone was asked to say something, at which taps, and where it stands;
   and of a warm-up, what was said as it began, and once it was over, whether iPhone has been told that it was, and how many minutes it then has to go
   and has been made longer by: + and - a minute more or less of it on the Watch, m and i on iPhone. g iPhone out of reach, and h
   here again: a call is kept for it a moment, a warm-up's for longer than a score. */
/* Raised Arm on or off, which New Match on iPhone has too (src/core/arm.js): a and o turned on and off there; q as iPhone had it long ago; O it and
   F Record Faults turned off on the Watch; r an arm raised. How the Watch then has it, and what it last told iPhone: on or off, "since" once it has
   been changed on either, and "cannot" as no workout here keeps the Watch awake to it. (The Watch tells iPhone when it is changed there, and with
   every call.) */
const ARMED = [
  ['turned on from iPhone, and an arm raised is a fault', 'a...r..', 'quiet theirs', 'arm on faults told on since cannot', ' second serve'],
  ['and off again from there', 'a.o.r..', 'quiet theirs', 'arm off faults told off as it was cannot', ' first serve'],
  ['what iPhone had before it was last changed here is not gone back to', 'O.q.r..', 'quiet arm theirs', 'arm off faults told off since cannot', ' first serve'],
  ['turned on from iPhone, the faults it is for are on too', 'F.a...r..', 'quiet theirs', 'arm on faults told on since cannot', ' second serve'],
  ['and with those turned off on the Watch, iPhone hears that it is off', 'a.F.r..', 'quiet theirs', 'arm on no faults told off since cannot', ' first serve'],
  ['no raised arm is a fault as you serve', '....r..', 'faults arm', 'arm on faults told on since cannot', ' first serve'],
  ['and in doubles none is as you serve', 'x....r..', 'faults arm pairs', 'arm on faults told on since cannot', ' first serve'],
  ['but one is as your partner does', 'y....r..', 'faults arm pairs', 'arm on faults told on since cannot', ' second serve'],
  ['and as they serve in their turn', '0000....r..', 'faults arm', 'arm on faults told on since cannot', '0000 second serve'],
];

/* And Double Twist the same: k and j it turned on and off on iPhone, H Aces and Winners turned off on the Watch, v a wrist twisted twice. */
const TWISTED = [
  ['turned on from iPhone, a wrist twisted twice is an ace', 'k...v..', 'quiet', 'wrist on aces told on since', '0 first serve'],
  ['and off again from there', 'k.j.v..', 'quiet', 'wrist off aces told off as it was', ' first serve'],
  ['turned on from iPhone, the aces it is for are on too', 'H.k...v..', 'quiet', 'wrist on aces told on since', '0 first serve'],
  ['and with those turned off on the Watch, iPhone hears that it is off', 'k.H.v..', 'quiet', 'wrist on no aces told off since', ' first serve'],
  ['Raised Arm is as it was', 'k.a..v...r..', 'quiet theirs', 'wrist on aces told on since', '1 second serve'],
];

/* Which court they receive in, in doubles (Francisco, 29 December 2026: "add a button on the watch that asks the user which side he'll be taking"):
   x and y which of a pair serves, D and C the deuce or the ad court; the court kept, whether it is being asked, and what iPhone was last told; and
   the match as it then stands. A set further on is the golden matches' (tools/golden.mjs). */
const SIDED = [
  ['asked as their pair first receives, once it is known who serves', 'x.0000.x..', 'pairs sides', 'none asked told none heart', '0000 first serve'],
  ['the answer is kept, and iPhone is told', 'x.0000.x.D..', 'pairs sides', 'D not asked told D heart', '0000 first serve'],
  ['Undo asks again', 'x.0000.x.C.u..', 'pairs sides', 'none asked told none heart', '0000 first serve'],
  ['it can be changed as they play, with the points as they were', 'x.0000.x.D.1.C..', 'pairs sides', 'A not asked told A heart', '00001 first serve'],
  ['or said before it is asked', 'x.D.0000.y..', 'pairs sides', 'D not asked told D heart', '0000 first serve'],
  ['a raised arm is no fault while it is asked', 'x.0000.x....r..', 'pairs sides arm', 'none asked told none heart', '0000 first serve'],
  ['and is one again after', 'x.0000.x.D....r..', 'pairs sides arm', 'D not asked told D heart', '0000 second serve'],
  ['a double tap on whoever serves doesn’t answer this too', 'x.0000.z..', 'pairs sides', 'none asked told none heart', '0000 first serve'],
  ['nobody is asked in singles', '0000.1..', 'sides', 'none not asked told none heart', '00001 first serve'],
];

const OPENED = [
  ['begun, it waits for who serves first, and nothing is called or scored', '0.f.', 'opening', [], 'server 0'],
  ['by hand, and play begins with its first call', 'B.0.', 'opening', [1, 2], 'play begun 1'],
  ['the warm-up is first, called as it starts and as it is ended, and then who serves', 'B.w.', 'opening warm', [2], 'server 0', 'warm_up', 'warmed_up'],
  ['its time up, it is called then, and not again as somebody ends it', 'f....w..', 'opening warming', [1], 'server 0', '', 'warmed_up'],
  ['but ended before its time it is called at once, and not again as its time comes', 'w....', 'opening warming', [1], 'server 0', '', 'warmed_up'],
  ['begun with iPhone out of reach, it is called as soon as it isn’t', '....h..', 'opening warm far', [1], 'warm server 0', '', 'warm_up'],
  ['and not at all once it is over', '.W.h..', 'opening warm far', [], 'server 0'],
  ['its time up, iPhone is told that it has been called', 'f...', 'opening warming', [1], 'warm server 0', '', 'warmed_up', 'called'],
  ['but not while iPhone is out of reach', 'g...', 'opening warming', [], 'warm server 0', '', undefined, 'not called'],
  ['which hears it once it is back, and not again as somebody ends it', 'g.....h.w..', 'opening warming', [2], 'server 0', '', 'warmed_up'],
  ['or, where somebody ends it first, that once', 'g...w.h..', 'opening warming', [3], 'server 0', '', 'warmed_up'],
  ['gone as its time came, before the Watch knew of it, it hasn’t been called', 'G...', 'opening warming', [], 'warm server 0', '', undefined, 'not called'],
  ['and is as somebody ends it', 'G...G.w..', 'opening warming', [3], 'server 0', '', 'warmed_up'],
  // Francisco, 30 December 2026: "Allow the warm-up to be increased and reduced after the warm up is already running like the tennis broker does"
  ['a minute longer, on the Watch, with nothing said of it', '+.', 'opening warm', [], 'warm server 0', 'warm_up', undefined, 'not called', '6 1'],
  ['and a minute shorter', '-.', 'opening warm', [], 'warm server 0', 'warm_up', undefined, 'not called', '4 -1'],
  ['on iPhone too, one after another', 'mm+', 'opening warm', [], 'warm server 0', 'warm_up', undefined, 'not called', '8 3'],
  ['whichever was tapped last', '+I.', 'opening warm', [], 'warm server 0', 'warm_up', undefined, 'not called', '6 1'],
  ['shorter only while a minute is left', '------', 'opening warm', [], 'warm server 0', 'warm_up', undefined, 'not called', '2 -3'],
  ['made longer just before its time, it isn’t called then', '+....', 'opening warming', [], 'warm server 0', '', undefined, 'not called', '1 1'],
  ['nor made longer here once its time is up', 'f..+.', 'opening warming', [1], 'warm server 0', '', 'warmed_up', 'called', '0 0'],
  ['but on iPhone, tapped as it came, it goes on, to be called at its new end', 'f..m.', 'opening warming', [1], 'warm server 0', '', 'warmed_up', 'not called', '1 1'],
  ['with nothing still to be said of the one before it', 'g...m.h..', 'opening warming', [], 'warm server 0', '', undefined, 'not called', '1 1'],
  ['and heard of a moment after it was to be over, it is called at once', 'J..', 'opening warm', [1], 'warm server 0', 'warm_up', 'warmed_up', 'called', '0 -5'],
  ['the coin says who won it and what they chose, and Play begins', 't..R..p.', 'opening named', [1, 2, 3], 'play begun 0 toss 1 false'],
  ['no point before play', 't..S..0.', 'opening named', [1, 2], 'play 1 toss 1 true'],
  ['Undo is another toss, or another server', 't..S..u.', 'opening named', [1, 2], 'server 1'],
  ['and one tapped by mistake can be said again', 'B.u.A.', 'opening', [1, 3], 'play begun 0'],
  ['in doubles which of the pair is asked too', 'B.y.', 'opening pairs', [2], 'play begun 1 1'],
  ['and after a toss, which is Play itself', 't..S..x.', 'opening pairs', [1, 2, 3], 'play begun 1 0 toss 1 true'],
  ['said on iPhone, a step at a time, which calls the end of the warm-up itself', 'W.T.P.', 'opening warm', [3], 'play begun 1 toss 1 true', 'warm_up'],
  ['or by hand there', 'W.b.', 'opening warm', [2], 'play begun 1', 'warm_up'],
  ['but not once it is being played', 'A.0.b.', 'opening', [1, 2], 'play begun 0'],
];

/* What is asked before it is done (?), the match's end or its warm-up's: it stays open until it is answered, or until there is nothing left to end,
   as when iPhone has ended it meanwhile. Left open, it would come up by itself over the next match, whose dots its page has put away. */
const ASKED = [
  ['whether the match is to end is asked until it is answered', '0.?.1.', 'quiet', 'asking match'],
  ['but no more once iPhone has ended it', '0.?.e.', 'quiet'],
  ['whether the warm-up is to end, though it is made longer meanwhile', '?.m.', 'opening warm', 'asking warmUp'],
  ['but no more once iPhone has ended that', '?.W.', 'opening warm'],
  ['nor once it is over here', '?.w.', 'opening warm'],
];

/* Raised Arm calibrated (U), and that reset (V): what an arm goes by, and what is kept of it for the next time. iPhone is never told. */
const CALIBRATED = [
  ['a calibration is gone by at once, and kept', '0U.', 'quiet', 'calibrated 0.95 kept 0.95 not told'],
  ['one kept is gone by as the app opens again', '0..', 'quiet calibrated', 'calibrated 0.85 kept 0.85 not told'],
  ['another takes its place', '0U.', 'quiet calibrated', 'calibrated 0.95 kept 0.95 not told'],
  ['reset, it is everybody’s again, and nothing is kept', '0V.', 'quiet calibrated', 'calibrated everybody’s kept everybody’s not told'],
];

// asyncAfter may be late by a tenth of its wait, which no simulator shows, so the end of a long warm-up came too late to be said (30 December 2026)
test('nothing the Watch does at its time waits for it by asyncAfter', () => {
  const swift = readFileSync(join(root, 'targets/watch/Umpire.swift'), 'utf8');
  assert.deepEqual(swift.split('\n').filter((line) => /asyncAfter/.test(line) && /timeIntervalSinceNow|\bleft\b/.test(line)), []);
});

// a view drawn each second from a start still to come is drawn once and stands still until then: a minute added as a warm-up began, its time
// would have stood for most of one, and no photograph shows it (found in review, 30 December 2026)
test('what counts down on the Watch does so from a moment that is past', () => {
  const starts = readdirSync(join(root, 'targets/watch')).filter((file) => file.endsWith('.swift'))
    .flatMap((file) => [...readFileSync(join(root, 'targets/watch', file), 'utf8').matchAll(/\.periodic\(from: (.+?), by:/g)].map((found) => found[1]));
  assert.deepEqual(starts.sort(), ['rest.from', 'warm.until.addingTimeInterval(-6000)']); // a rest begins as it is begun
  assert.equal((WARM.clock + 1) * 60, 6000, 'the longest there is of a warm-up to come');
});

test('faults, lets and a raised arm, as they are called', { skip: there ? false : 'no Swift compiler here' }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'umpire-'));
  try {
    // its own code, without the names of Apple's parts, keeping its match in the program alone
    const own = join(dir, 'Umpire.swift'), play = join(dir, 'play');
    writeFileSync(own, readFileSync(join(root, 'targets/watch/Umpire.swift'), 'utf8').replace(/^import (Accessibility|SwiftUI|WatchConnectivity|WatchKit)$/gm, '').replace(/\bUserDefaults\b/g, 'Kept'));
    execFileSync(swiftc, ['tools/swift-check/match/main.swift', 'tools/swift-check/match/apple.swift', own, ...['Score', 'Calls', 'Match', 'Start', 'Coin', 'Raise', 'Calibration', 'Twist'].map((f) => `targets/watch/${f}.swift`), '-o', play], { cwd: root, stdio: 'pipe' });
    const said = await Promise.all([...PLAYED, ...OPENED, ...ARMED, ...SIDED, ...TWISTED, ...ASKED, ...CALIBRATED].map(([, taps, says]) => new Promise((ok, no) => {
      execFile(play, [taps, says], { timeout: 60000 }, (e, out) => (e ? no(e) : ok(out.trim().split('\n'))));
    })));
    for (const [n, [what, , , calls, stands, names, over, shots]] of PLAYED.entries()) {
      await t.test(what, () => {
        const heard = said[n].filter((l) => /^\d/.test(l)).map((l) => { const [tap, after, ...ids] = l.split(' '); return [Number(tap), Math.round(Number(after)), ...ids.filter((id) => !id.startsWith('line_')).map((id) => id.replace(/_[bc]$/, ''))]; }); // in whichever wording the match has
        assert.deepEqual(heard, calls);
        assert.equal(said[n].find((l) => l.startsWith('match')), `match ${stands}`);
        assert.equal(said[n].find((l) => l.startsWith('named')), names);
        assert.equal(said[n].find((l) => l.startsWith('over')), over);
        assert.equal(said[n].find((l) => l.startsWith('shots'))?.slice(6), shots);
        assert.ok(!said[n].some((l) => /^(the arm|a twist) is/.test(l)), said[n].join('; '));
      });
    }
    for (const [n, [what, , , calls, stands, began = '', over, tells, ends]] of OPENED.entries()) {
      await t.test(what, () => {
        const lines = said[PLAYED.length + n];
        const all = lines.filter((l) => /^\d/.test(l)).map((l) => l.split(' '));
        const plain = (id) => id.replace(/_[b-f]$/, ''); // in whichever wording the match has
        assert.deepEqual([...new Set(all.map(([tap]) => Number(tap)))], calls, lines.join('; '));
        assert.equal(plain(lines.find((l) => l.startsWith('begins')).slice(7)), began, lines.join('; '));
        if (over) assert.deepEqual(all.map(([, , ...ids]) => ids.map(plain).join(' ')), [over], lines.join('; '));
        if (tells) assert.equal(lines.find((l) => l.startsWith('told')), `told ${tells}`, lines.join('; '));
        if (ends) assert.equal(lines.find((l) => l.startsWith('ends in')), `ends in ${ends.replace(' ', ' added ')}`, lines.join('; '));
        assert.equal(lines.find((l) => l.startsWith('opens')).replace(/^opens| {2,}|\s+$/g, ' ').replace(/ +/g, ' ').trim(), stands);
      });
    }
    for (const [n, [what, , , arm, stands]] of ARMED.entries()) {
      await t.test(what, () => {
        const lines = said[PLAYED.length + OPENED.length + n];
        assert.equal(lines.find((l) => l.startsWith('arm')), arm, lines.join('; '));
        assert.equal(lines.find((l) => l.startsWith('match')), `match ${stands}`, lines.join('; '));
      });
    }
    for (const [n, [what, , , wrist, stands]] of TWISTED.entries()) {
      await t.test(what, () => {
        const lines = said[PLAYED.length + OPENED.length + ARMED.length + SIDED.length + n];
        assert.equal(lines.find((l) => l.startsWith('wrist')), wrist, lines.join('; '));
        assert.equal(lines.find((l) => l.startsWith('match')), `match ${stands}`, lines.join('; '));
      });
    }
    for (const [n, [what, , , asking]] of ASKED.entries()) {
      await t.test(what, () => {
        const lines = said[PLAYED.length + OPENED.length + ARMED.length + SIDED.length + TWISTED.length + n];
        assert.equal(lines.find((l) => l.startsWith('asking')), asking, lines.join('; '));
      });
    }
    for (const [n, [what, , , own]] of CALIBRATED.entries()) {
      await t.test(what, () => {
        const lines = said[PLAYED.length + OPENED.length + ARMED.length + SIDED.length + TWISTED.length + ASKED.length + n];
        assert.equal(lines.find((l) => l.startsWith('calibrated')), own, lines.join('; '));
      });
    }
    for (const [n, [what, , , side, stands]] of SIDED.entries()) {
      await t.test(what, () => {
        const lines = said[PLAYED.length + OPENED.length + ARMED.length + n];
        assert.equal(lines.find((l) => l.startsWith('sides')), `sides ${side}`, lines.join('; '));
        assert.equal(lines.find((l) => l.startsWith('match')), `match ${stands}`, lines.join('; '));
      });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
