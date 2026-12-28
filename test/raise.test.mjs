/* The arm thrown up for a fault (targets/watch/Raise.swift), told from the arms that go up for something else: the one that tosses the
   ball, the one that hits it, a stroke finishing over the shoulder. The arms are drawn, not a player's: how a real one does is
   Francisco's to try, and what it has to do can be set from iPhone without a new build (src/core/arm.js). Skipped where there is no
   Swift compiler, as watch.test.mjs is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ARM_FEEL, armFeel } from '../src/core/arm.js';

const root = new URL('..', import.meta.url).pathname;
const swiftc = process.env.SWIFTC || 'swiftc';
let there = true;
try { execFileSync(swiftc, ['--version'], { stdio: 'ignore' }); } catch (e) { there = false; }

/* Each: what it is, the arm (tools/swift-check/raise/main.swift: where it starts, then "to:seconds" or "to:seconds:round"), and how many
   faults are called of it. A turn is in radians a second: 150° in 0.3 s is 16 at its fastest, and a ball tossed 1.5 m up leaves a
   straight arm turning at about 8. */
const ARMS = [
  ['thrown up from the side', '-70 1 80:0.3 1 -70:0.5 1', 1],
  ['thrown up from hanging in front', '-50 1 82:0.33 1 -50:0.5 1', 1],
  ['thrown up from the ready position', '10 1 84:0.17 1 10:0.4 1', 1],
  ['thrown up with a bend left in it', '0 1 66:0.17 1 0:0.4 1', 1],
  ['thrown past straight up, and settling', '-70 1 88:0.3 78:0.3 1 -70:0.5 1', 1],
  ['a little unsteady once it is up', '-70 1 80:0.3 0.2 76:0.5 80:0.5 77:0.5 0.6 -70:0.5 1', 1],
  ['up for under half a second is enough', '-70 1 80:0.3 0.45 -70:0.4 1', 1],
  ['kept up is still one', '-70 1 80:0.3 5 -70:0.5 1', 1],
  ['two are two', '-70 1 80:0.3 1 -70:0.5 3 80:0.3 1 -70:0.5 1', 2],
  ['on the right wrist', '-70 1 80:0.3 1 -70:0.5 1,right', 1],
  ['with the Digital Crown on the other side', '-70 1 80:0.3 1 -70:0.5 1,turned', 1],
  ['on the right wrist, and the other way round', '-70 1 80:0.3 1 -70:0.5 1,right,turned', 1],
  // not fast enough, or not stopped
  ['raised from the side, briskly but not thrown', '-70 1 80:0.5 1.4 -70:0.5 1', 0],
  ['raised from the ready position, briskly but not thrown', '10 1 84:0.27 1.4 10:0.4 1', 0],
  ['thrown up and down again at once', '-70 1 80:0.3 0.1 -70:0.3 1', 0],
  // a serve, on the arm that tosses
  ['the toss of a serve', '-60 1 78:0.7 0.5 -20:0.25 1', 0],
  ['a quick toss, and the arm left up for the ball', '-60 1 80:0.55 0.8 -20:0.25 1', 0],
  ['a toss as fast as a ball can be tossed', '-60 1 80:0.5 0.8 -20:0.25 1', 0],
  ['a toss from the waist', '-20 1 80:0.45 0.8 -20:0.25 1', 0],
  ['an easy toss, and the arm up for longer than most', '-60 1 80:0.9 1.3 -20:0.25 1', 0],
  ['a toss caught again', '-60 1 78:0.7 0.4 20:0.5 0.5 -60:0.6 1', 0],
  // a serve and a smash, on the arm that hits: up to the ball faster than any raise, and straight through
  ['a serve hit', '-40 1 30:0.4 0.3 85:0.12 -50:0.3 1', 0],
  ['a serve hit after the racquet drops behind the back', '-40 1 60:0.5 0.2 -60:0.17 85:0.1 -50:0.27 1', 0],
  ['a smash hit, the racquet held up for the lob first', '10 1 70:0.3 0.8 -50:0.17 85:0.1 -40:0.3 1', 0],
  ['a smash, on the other arm: pointing at the lob', '10 1 70:0.3 0.6 60:0.4 0.2 -30:0.25 1', 0],
  ['pointing at a lob in a hurry', '10 1 72:0.23 0.9 -30:0.25 1', 0],
  ['a ball thrown overarm', '-30 1 40:0.3 0.1 -70:0.13 80:0.1 -60:0.2 1', 0],
  // a stroke that finishes with the arm up swings round far more than it rises
  ['a forehand finishing over the shoulder', '-10 1 -20:0.3:-60 62:0.3:170 0.4 10:0.4 1', 0],
  ['a forehand finishing higher, and held there', '-10 1 -20:0.3:-60 70:0.25:110 0.4 10:0.4 1', 0],
  ['a two-handed backhand, on the arm that helps', '0 1 -15:0.3:50 65:0.27:-160 0.4 10:0.4 1', 0],
  // and the rest
  ['a hand slapped in the air with a partner’s', '10 1 78:0.2 0.1 10:0.27 1', 0],
  ['a fist pumped and dropped', '10 1 80:0.17 0.13 10:0.3 1', 0],
  ['lifted slowly to a cap', '-60 1 70:1.4 2 -60:0.8 1', 0],
  ['a drink', '-40 1 45:0.5 3 -40:0.6 1', 0],
  ['hanging', '-80 8', 0],
  ['hanging, on the right wrist', '-80 8,right', 0],
  ['walking', '-70 1 -30:0.4 -70:0.4 -30:0.4 -70:0.4 -30:0.4 -70:0.4 1', 0],
  ['running', '-50 1 -10:0.33 -50:0.33 -10:0.33 -50:0.33 -10:0.33 -50:0.33 1', 0],
  // what it can't tell from a raise, as it is one: straight up, fast, and stopped
  ['a fist pumped and kept up is taken for one', '10 1 80:0.17 0.6 10:0.3 1', 1],
  // as iPhone can set it
  ['told to be easier, a brisk raise counts', '-70 1 80:0.5 1 -70:0.5 1,quick=8,within=0.6', 1],
  ['told to be as it was until 1.5.0, it waits a second', '-70 1 80:0.4 1.4 -70:0.5 1,quick=6,within=0.6,held=1,still=0.75,straight=0,gives=2.5', 1],
];

test('an arm thrown up, told from every other', { skip: there ? false : 'no Swift compiler here' }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'raise-'));
  try {
    const arms = join(dir, 'arms');
    execFileSync(swiftc, ['tools/swift-check/raise/main.swift', 'targets/watch/Raise.swift', '-o', arms], { cwd: root, stdio: 'pipe' });
    const run = (list) => execFileSync(arms, list, { encoding: 'utf8' }).trim().split('\n');
    const called = run(ARMS.map(([, arm]) => arm)).map((l) => (l === '-' ? [] : l.split(' ').map(Number)));
    for (const [n, [what, arm, times]] of ARMS.entries()) {
      await t.test(what, () => {
        assert.equal(called[n].length, times, called[n].join(' '));
        // it starts up at 1: called within three quarters of a second of that, where it was a second and a half
        if (times && !arm.includes('=')) assert.ok(called[n][0] > 1.3 && called[n][0] <= 1.75, String(called[n][0]));
      });
    }
    const feel = (told) => Object.fromEntries(run([`feel${told}`])[0].split(' ').map((pair) => pair.split('=')).map(([k, v]) => [k, Number(v)]));
    await t.test('what iPhone says of it is the Watch’s own, until it is changed there', () => {
      assert.deepEqual(armFeel(), {});
      assert.deepEqual(feel(''), ARM_FEEL);
    });
    await t.test('what iPhone says is kept within what makes sense, and what it doesn’t say stays', () => {
      const wild = feel(',quick=0,held=99,straight=7,high=2,low=5,within=-1,calm=nan,still=x,gives=0');
      assert.deepEqual(wild, { ...ARM_FEEL, quick: 3, held: 2, straight: 0.95, high: 0.98, low: 0.6, within: 0.15, gives: 2.2 });
      assert.deepEqual(feel(',quick=9.5'), { ...ARM_FEEL, quick: 9.5 });
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
