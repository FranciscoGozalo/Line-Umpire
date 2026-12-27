/* The arm raised for a fault (targets/watch/Raise.swift), told from the arms that go up for something else, above all the one that
   tosses the ball. The arms are drawn, not a player's: how a real one does is Francisco's to try. Skipped where there is no Swift
   compiler, as watch.test.mjs is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const swiftc = process.env.SWIFTC || 'swiftc';
let there = true;
try { execFileSync(swiftc, ['--version'], { stdio: 'ignore' }); } catch (e) { there = false; }

/* Each: what it is, the arm (tools/swift-check/raise/main.swift), and how many faults are called of it. */
const ARMS = [
  ['raised from the side and held', '-70 1 80:0.4 1.4 -70:0.5 1', 1],
  ['raised from the ready position', '10 1 82:0.3 1.4 10:0.4 1', 1],
  ['raised a little slower', '-60 1 80:0.55 1.4 -60:0.5 1', 1],
  ['raised with a bend left in it', '0 1 66:0.3 1.4 0:0.4 1', 1],
  ['raised past straight up, and settling', '-70 1 88:0.35 78:0.3 1.4 -70:0.5 1', 1],
  ['a little unsteady', '-70 1 80:0.4 0.2 76:0.5 80:0.5 77:0.5 0.6 -70:0.5 1', 1],
  ['kept up is still one', '-70 1 80:0.4 5 -70:0.5 1', 1],
  ['two raises are two', '-70 1 80:0.4 1.4 -70:0.5 3 80:0.4 1.4 -70:0.5 1', 2],
  ['on the right wrist', '-70 1 80:0.4 1.4 -70:0.5 1,right', 1],
  ['with the Digital Crown on the other side', '-70 1 80:0.4 1.4 -70:0.5 1,turned', 1],
  ['on the right wrist, and the other way round', '-70 1 80:0.4 1.4 -70:0.5 1,right,turned', 1],
  ['the toss of a serve', '-60 1 78:0.7 0.5 -20:0.25 1', 0],
  ['a quick toss, and the arm left up for the ball', '-60 1 80:0.45 0.8 -20:0.25 1', 0],
  ['an easy toss, and the arm up for longer than most', '-60 1 80:0.9 1.3 -20:0.25 1', 0],
  ['a toss caught again', '-60 1 78:0.7 0.4 20:0.5 0.5 -60:0.6 1', 0],
  ['pointing at a lob', '10 1 70:0.3 0.6 60:0.4 0.2 -30:0.25 1', 0],
  ['a serve hit, on the racquet’s arm', '-40 1 30:0.4 0.3 85:0.12 -50:0.3 1', 0],
  ['lifted slowly to a cap', '-60 1 70:1.4 2 -60:0.8 1', 0],
  ['a drink', '-40 1 45:0.5 3 -40:0.6 1', 0],
  ['hanging', '-80 8', 0],
  ['hanging, on the right wrist', '-80 8,right', 0],
  ['walking', '-70 1 -30:0.4 -70:0.4 -30:0.4 -70:0.4 -30:0.4 -70:0.4 1', 0],
];

test('a raised arm, told from every other', { skip: there ? false : 'no Swift compiler here' }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'raise-'));
  try {
    const arms = join(dir, 'arms');
    execFileSync(swiftc, ['tools/swift-check/raise/main.swift', 'targets/watch/Raise.swift', '-o', arms], { cwd: root, stdio: 'pipe' });
    const called = execFileSync(arms, ARMS.map(([, arm]) => arm), { encoding: 'utf8' }).trim().split('\n').map((l) => (l === '-' ? [] : l.split(' ').map(Number)));
    for (const [n, [what, , times]] of ARMS.entries()) {
      await t.test(what, () => {
        assert.equal(called[n].length, times, called[n].join(' '));
        // a second and a bit after it starts up, which is at 1
        if (times) assert.ok(called[n][0] > 2 && called[n][0] < 2.8, String(called[n][0]));
      });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
