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

/* Taps, a second each (f the button, or a double pinch; 0 and 1 a point; u Undo; . nothing), whether faults are called, what is said ([after
   which tap, how many seconds after it, …]), and how the match stands after. */
const PLAYED = [
  ['a fault is called once it can’t be a let any more', 'f......', 'faults', [[1, 4, 'fault']], ' second serve'],
  ['a let straight after it is all that is called', 'f.f......', 'faults', [[2, 0, 'let_first']], ' first serve'],
  ['at its last moment too', 'f..f......', 'faults', [[2, 0, 'let_first']], ' first serve'],
  ['a double fault is called with its score, once it stands', 'f.....f......', 'faults', [[1, 4, 'fault'], [2, 4, 'fault', 'score_love_fifteen']], '1 first serve'],
  ['a second serve’s let is all that is called of it', 'f.....f.f......', 'faults', [[1, 4, 'fault'], [3, 0, 'let_second']], ' second serve'],
  ['a fault taken back is never called', 'f.u......', 'faults', [], ' first serve'],
  ['nor one with a point straight after it', 'f.0......', 'faults', [[2, 0, 'score_fifteen_love']], '0 first serve'],
  ['with faults not called, only a double fault’s score', 'f.f......f.....f......', 'quiet', [[4, 4, 'score_love_fifteen']], '1 first serve'],
];

test('a fault waits for its let before it is called', { skip: there ? false : 'no Swift compiler here' }, async (t) => {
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
    for (const [n, [what, , , calls, stands]] of PLAYED.entries()) {
      await t.test(what, () => {
        const heard = said[n].filter((l) => /^\d/.test(l)).map((l) => { const [tap, after, ...ids] = l.split(' '); return [Number(tap), Math.round(Number(after)), ...ids.map((id) => id.replace(/_t\d+$/, ''))]; });
        assert.deepEqual(heard, calls);
        assert.equal(said[n].at(-1), `match ${stands}`);
      });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
