/* The Watch's umpire itself (targets/watch/Umpire.swift), played here with no Watch: its own code with stand-ins for the little of Apple's it
   needs (tools/swift-check/match), tapped second by second, and what iPhone is asked to say, and when. Skipped where there is
   no Swift compiler, as watch.test.mjs is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const swiftc = process.env.SWIFTC || 'swiftc';
let there = true;
try { execFileSync(swiftc, ['--version'], { stdio: 'ignore' }); } catch (e) { there = false; }

/* Taps, a second each (f Fault, or a double pinch; l Let; r an arm raised; 0 and 1 a point; u Undo; s the score put at 3–2, 40–15; c the court booked for
   one more second; e ended on iPhone, side 1 retired; . nothing), what is switched on
   (faults called; arm, a raised one watched for), what is said ([after which tap, how many seconds after it, …]), and how the match
   stands after. */
const PLAYED = [
  ['a fault is called at once', 'f..', 'faults', [[1, 0, 'fault']], ' second serve'],
  ['a let is all that is called of one, and the score stays', 'l..', 'faults', [[1, 0, 'let_first']], ' first serve'],
  ['on a second serve too', 'f.l..', 'faults', [[1, 0, 'fault'], [2, 0, 'let_second']], ' second serve'],
  ['a double fault is called with its score', 'f.f..', 'faults', [[1, 0, 'fault'], [2, 0, 'fault', 'score_love_fifteen']], '1 first serve'],
  ['a fault taken back, and the serve is the first again', 'f.u..', 'faults', [[1, 0, 'fault']], ' first serve'],
  ['a double fault taken back is put right out loud', 'f.f.u..', 'faults', [[1, 0, 'fault'], [2, 0, 'fault', 'score_love_fifteen'], [3, 0, 'correction', 'score_love_all']], ' second serve'],
  ['with faults not called, only a double fault’s score', 'l.f.l.f..', 'quiet', [[4, 0, 'score_love_fifteen']], '1 first serve'],
  ['a raised arm is a fault', '....r..', 'faults arm', [[1, 0, 'fault']], ' second serve'],
  ['and a double fault', '....r....r..', 'faults arm', [[1, 0, 'fault'], [2, 0, 'fault', 'score_love_fifteen']], '1 first serve'],
  ['but not straight after anything else', '....f.r.0.r.', 'faults arm', [[1, 0, 'fault'], [3, 0, 'score_fifteen_love']], '0 first serve'],
  ['a name changed on iPhone, in the match in play', '0.n.0.', 'named', [[1, 0, 'score_fifteen_love'], [3, 0, 'score_thirty_love']], '00 first serve', 'named ["Anna", "Ben"] ["Anna", "Ben"] ["Anna", "Ben"]'],
  ['nor unless it was asked for', '....r..', 'faults', [], ' first serve'],
  ['the score put right is called, and play goes on from it', '0.s.0..', 'quiet', [[1, 0, 'score_fifteen_love'], [2, 0, 'correction', 'score_fifteen_forty'], [3, 0, 'game', 'games_4_2']], '0000111100001111000001000 first serve'],
  ['and Undo takes the whole of it back', '0.s.u..', 'quiet', [[1, 0, 'score_fifteen_love'], [2, 0, 'correction', 'score_fifteen_forty']], '0 first serve'],
  ['the court’s time is up', 'c...', 'quiet', [[1, 1, 'time']], ' first serve'],
  ['but a point just given is called first', '0.c.....', 'quiet', [[1, 0, 'score_fifteen_love'], [2, 3, 'time']], '0 first serve'],
  ['ended on iPhone, as the other side couldn’t go on', '0.e.', 'quiet', [[1, 0, 'score_fifteen_love']], '0 first serve', undefined, 'over Won 0–0, retired'],
];

test('faults, lets and a raised arm, as they are called', { skip: there ? false : 'no Swift compiler here' }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'umpire-'));
  try {
    // its own code, without the names of Apple's parts
    const own = join(dir, 'Umpire.swift'), play = join(dir, 'play');
    writeFileSync(own, readFileSync(join(root, 'targets/watch/Umpire.swift'), 'utf8').replace(/^import (Accessibility|SwiftUI|WatchConnectivity|WatchKit)$/gm, ''));
    execFileSync(swiftc, ['tools/swift-check/match/main.swift', 'tools/swift-check/match/apple.swift', own, ...['Score', 'Calls', 'Match', 'Start', 'Recordings', 'Coin'].map((f) => `targets/watch/${f}.swift`), '-o', play], { cwd: root, stdio: 'pipe' });
    const said = await Promise.all(PLAYED.map(([, taps, says], n) => new Promise((ok, no) => {
      const home = join(dir, `home${n}`);
      mkdirSync(home); // each keeps its own match
      execFile(play, [taps, says], { env: { ...process.env, HOME: home, CFFIXED_USER_HOME: home }, timeout: 60000 }, (e, out) => (e ? no(e) : ok(out.trim().split('\n'))));
    })));
    for (const [n, [what, , , calls, stands, names, over]] of PLAYED.entries()) {
      await t.test(what, () => {
        const heard = said[n].filter((l) => /^\d/.test(l)).map((l) => { const [tap, after, ...ids] = l.split(' '); return [Number(tap), Math.round(Number(after)), ...ids.map((id) => id.replace(/_t\d+$/, '').replace(/_on$/, '').replace('correction_is', 'correction')).filter((id) => !id.startsWith('in_set'))]; });
        assert.deepEqual(heard, calls);
        assert.equal(said[n].find((l) => l.startsWith('match')), `match ${stands}`);
        assert.equal(said[n].find((l) => l.startsWith('named')), names);
        assert.equal(said[n].find((l) => l.startsWith('over')), over);
        assert.ok(!said[n].some((l) => l.startsWith('the arm')), said[n].join('; '));
      });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
