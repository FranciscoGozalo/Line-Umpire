/* A wrist twisted over and back twice for an ace (targets/watch/Twist.swift), told from what else turns a wrist: a glance at the Watch, one
   twist alone, which is watchOS's own Wrist Flick, a wave, a stroke. The arms are drawn, not a player's: how a real wrist turns is
   Francisco's to try, on the Watch's own page for it, and what it has to do can be set from iPhone without a new build (src/core/arm.js).
   Skipped where there is no Swift compiler, as watch.test.mjs is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TWIST_FEEL, armFeel } from '../src/core/arm.js';

const root = new URL('..', import.meta.url).pathname;
const swiftc = process.env.SWIFTC || 'swiftc';
let there = true;
try { execFileSync(swiftc, ['--version'], { stdio: 'ignore' }); } catch (e) { there = false; }

const twice = (deg, s, swing = 0) => [1, -1, 1, -1].map((way) => `${way * deg}:${s}${swing ? `:${swing}` : ''}`).join(' ');
/* Each: what it is, the arm (tools/swift-check/twist/main.swift: "degrees about itself:seconds" or with ":degrees it swings", or seconds
   still), and what is made of it, each time it stops. */
const ARMS = [
  ['twisted twice', `1 ${twice(70, 0.17)} 1`, 'ace4'],
  ['a small, quick one', `1 ${twice(45, 0.13)} 1`, 'ace4'],
  ['a wide one', `1 ${twice(95, 0.22)} 1`, 'ace4'],
  ['the other way first, as on the other wrist', `1 ${twice(-70, 0.17)} 1`, 'ace4'],
  ['with the arm moving a little as it goes', `1 ${twice(70, 0.18, 25)} 1`, 'ace4'],
  ['with a breath between the two', '1 70:0.17 -70:0.17 0.18 70:0.17 -70:0.17 1', 'ace4'],
  ['got ready for, and settling after', '1 20:0.1 -80:0.18 80:0.17 -80:0.17 80:0.18 -15:0.12 1', 'ace4'],
  ['and once more over than was meant', '1 70:0.17 -70:0.17 70:0.17 -70:0.17 70:0.17 1', 'ace5'],
  ['two of them are two', `1 ${twice(70, 0.17)} 2 ${twice(70, 0.17)} 1`, 'ace4 ace4'],
  // once, which is a glance, a call sent away, or a key turned
  ['once', '1 80:0.16 -80:0.16 1', 'once2'],
  ['once, and once again a second later', '1 80:0.16 -80:0.16 1 80:0.16 -80:0.16 1', 'once2 once2'],
  ['a glance at the Watch, and down again', '1 90:0.35:60 1.5 -90:0.35:60 1', 'once1 once1'],
  ['a quick glance', '1 90:0.25:50 0.5 -90:0.25:50 1', 'once1 once1'],
  // slower, or never still
  ['a wave', `1 ${twice(50, 0.35)} ${twice(50, 0.35)} 1`, 'slow'],
  ['a hand turned over as somebody talks', '1 60:0.5 -60:0.5 60:0.5 -60:0.5 1', 'slow'],
  ['a bottle opened', '1 90:0.25 0.45 -90:0.25 0.45 90:0.25 0.45 -90:0.25 0.45 1', 'once1 once1 once1 once1'],
  ['a hand shaken dry', `1 ${twice(60, 0.12)} ${twice(60, 0.12)} ${twice(60, 0.12)} 1`, 'more12'],
  // the arm that holds no racquet, in play
  ['a ball bounced before a serve', `1 ${'8:0.15:40 -8:0.15:40 '.repeat(5)}1`, '-'],
  ['the toss of a serve', '1 15:0.6:140 0.6 -30:0.3:110 1', '-'],
  ['a two-handed backhand', '1 -40:0.3:50 90:0.25:160 0.5 -50:0.5:60 1', 'arm1'],
  ['a backhand volley, helped by the other hand', '1 -35:0.2:40 40:0.2:70 1', 'arm1'],
  ['the balance of a forehand', '1 -40:0.4:70 50:0.3:90 -20:0.4:40 1', 'slow'],
  ['running', `1 ${'12:0.33:40 -12:0.33:40 '.repeat(4)}1`, '-'],
  ['a brow wiped', '1 80:0.4:70 0.2 20:0.4:30 0.2 -90:0.4:80 1', 'once1 once1'],
  ['a ball into a pocket', '1 -70:0.3:50 20:0.2:20 60:0.35:50 1', 'once1'],
  ['a clap or two', `1 ${'15:0.12:25 -15:0.12:25 '.repeat(4)}1`, '-'],
  ['twisted as the arm is flung about', `1 ${twice(60, 0.17, 90)} 1`, 'arm4'],
  // as iPhone can set it
  ['told to be harder, an easy one is let by', `1 ${twice(50, 0.2)} 1,turn=9`, 'slow'],
  ['told to be easier, a slow one counts', `1 ${twice(50, 0.35)} 1,turn=4`, 'ace4'],
];

test('a wrist twisted twice, told from every other', { skip: there ? false : 'no Swift compiler here' }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'twist-'));
  try {
    const arms = join(dir, 'arms');
    execFileSync(swiftc, ['tools/swift-check/twist/main.swift', 'targets/watch/Twist.swift', '-o', arms], { cwd: root, stdio: 'pipe' });
    const run = (list) => execFileSync(arms, list, { encoding: 'utf8' }).trim().split('\n');
    const made = run(ARMS.map(([, arm]) => arm));
    for (const [n, [what, , as]] of ARMS.entries()) {
      await t.test(what, () => {
        const each = made[n].split('|');
        // an ace, or none, wherever the Watch's moments fall; what is said of one that isn't may differ by a hair at the edge
        for (const one of each) assert.equal((one.match(/ace/g) || []).length, (as.match(/ace/g) || []).length, made[n]);
        assert.ok(each.includes(as), made[n]);
      });
    }
    await t.test('nothing slower than a real twist is an ace, however far it goes', () => {
      const slow = [];
      for (const deg of [30, 45, 60, 90, 120]) for (const peak of [2, 3, 4, 5]) slow.push(`1 ${twice(deg, (1.875 * deg * Math.PI / 180 / peak).toFixed(3))} 1`);
      assert.deepEqual(run(slow).filter((l) => l.includes('ace')), []);
    });
    const feel = (told) => Object.fromEntries(run([`feel${told}`])[0].split(' ').map((pair) => pair.split('=')).map(([k, v]) => [k, Number(v)]));
    await t.test('how it has to turn is the Watch’s own, until iPhone says otherwise', () => {
      assert.deepEqual(feel(''), TWIST_FEEL);
      assert.deepEqual(armFeel({ turn: 8, over: TWIST_FEEL.over }), { turn: 8 });
      assert.deepEqual(feel(',turn=8'), { ...TWIST_FEEL, turn: 8 });
      assert.deepEqual(feel(',turn=0,over=99,sway=nan,apart=-1'), { turn: 2.5, over: 2, sway: 1, apart: 0.1 });
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
