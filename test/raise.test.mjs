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
import { ARM_FEEL, FEEL, armFeel } from '../src/core/arm.js';

const root = new URL('..', import.meta.url).pathname;
const swiftc = process.env.SWIFTC || 'swiftc';
let there = true;
try { execFileSync(swiftc, ['--version'], { stdio: 'ignore' }); } catch (e) { there = false; }

/* Each: what it is, the arm (tools/swift-check/raise/Drawn.swift: where it starts, then "to:seconds" or "to:seconds:round"), and how many
   faults are called of it where it has to be thrown up (THROWN), as the Watch had it until 1.5.0 (21): the numbers are others now, and the
   code that goes by them the same. A turn is in radians a second: 150° in 0.3 s is 16 at its fastest, and a ball tossed 1.5 m up leaves a
   straight arm turning at about 8. */
const THROWN = { high: 0.85, low: 0.35, down: -0.5, within: 0.3, quick: 11, calm: 3, straight: 0.8, held: 0.35, still: 2.5, gives: 1.2 };
const say = (feel) => Object.entries(feel).map(([k, v]) => `,${k}=${v}`).join('');
// what an arm says of itself after its first comma stands over them
const thrown = (arm) => { const [move, ...rest] = arm.split(','); return `${move}${say(THROWN)}${rest.map((r) => ',' + r).join('')}`; };
const ARMS = [
  ['thrown up from the side', '-70 1 80:0.3 1 -70:0.5 1', 1],
  ['thrown up from hanging in front', '-50 1 82:0.33 1 -50:0.5 1', 1],
  ['thrown up with a bend left in it', '-70 1 66:0.3 1 -70:0.4 1', 1],
  ['thrown up from the side with the elbow a little bent to begin with', '-40 1 82:0.3 1 -40:0.4 1', 1],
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
  // not from the side: an arm that goes up from level, in front, is a toss flicked up, a racquet got ready or a hand put up to a partner
  ['thrown up from the ready position, however fast', '10 1 84:0.17 1 10:0.4 1', 0],
  ['thrown up from the waist, however fast', '-20 1 85:0.2 1 -20:0.4 1', 0],
  ['thrown up and down again at once', '-70 1 80:0.3 0.1 -70:0.3 1', 0],
  // a serve, on the arm that tosses
  ['the toss of a serve', '-60 1 78:0.7 0.5 -20:0.25 1', 0],
  ['a quick toss, and the arm left up for the ball', '-60 1 80:0.55 0.8 -20:0.25 1', 0],
  ['a toss as fast as a ball can be tossed', '-60 1 80:0.5 0.8 -20:0.25 1', 0],
  ['a toss from the waist', '-20 1 80:0.45 0.8 -20:0.25 1', 0],
  ['an easy toss, and the arm up for longer than most', '-60 1 80:0.9 1.3 -20:0.25 1', 0],
  ['a toss caught again', '-60 1 78:0.7 0.4 20:0.5 0.5 -60:0.6 1', 0],
  ['a toss flicked up from the elbow, and the arm left up for the ball', '-60 1 -5:0.5 78:0.2 0.6 -20:0.25 1', 0],
  ['a toss flicked harder still, from level', '-60 1 0:0.4 80:0.17 0.5 -20:0.25 1', 0],
  // a serve and a smash, on the arm that hits: up to the ball faster than any raise, and straight through
  ['a serve hit', '-40 1 30:0.4 0.3 85:0.12 -50:0.3 1', 0],
  ['a serve hit after the racquet drops behind the back', '-40 1 60:0.5 0.2 -60:0.17 85:0.1 -50:0.27 1', 0],
  ['a smash hit, the racquet held up for the lob first', '10 1 70:0.3 0.8 -50:0.17 85:0.1 -40:0.3 1', 0],
  ['a smash, on the other arm: pointing at the lob', '10 1 70:0.3 0.6 60:0.4 0.2 -30:0.25 1', 0],
  ['pointing at a lob in a hurry', '10 1 72:0.23 0.9 -30:0.25 1', 0],
  ['a racquet snapped up for a smash and held there, then the hit', '10 1 80:0.17 0.9 -50:0.17 85:0.1 -40:0.3 1', 0],
  ['a hand shot up at a lob as fast as an arm goes', '0 1 85:0.17 0.9 -30:0.25 1', 0],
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
  ['a fist pumped and kept up', '10 1 80:0.17 0.6 10:0.3 1', 0],
  // what it can't tell from a raise, as it is one: from the side, straight up, fast, and stopped
  ['an arm thrown up from the side for anything else is taken for one', '-75 1 82:0.33 0.6 -75:0.4 1', 1],
  // an arm raised fast, but not as fast as an arm can go: the Watch's own numbers let it by, and iPhone's took it (Francisco's own arm)
  ['raised fast, in half a second, by the Watch’s own numbers', '-75 1 80:0.5 1 -70:0.5 1', 0],
  // and those iPhone told until 31 December 2026
  ['raised fast, in half a second, as iPhone said', '-75 1 80:0.5 1 -70:0.5 1,within=0.4,quick=9', 1],
  ['raised fast from hanging in front, as iPhone said', '-55 1 80:0.45 1 -55:0.5 1,within=0.4,quick=9', 1],
  ['raised fast after dipping back first, as iPhone said', '-75 1 -88:0.15 80:0.5 1 -70:0.5 1,within=0.4,quick=9', 1],
  ['raised without hurry, as iPhone said', '-70 1 80:0.7 1.4 -70:0.5 1,within=0.4,quick=9', 0],
  // as iPhone can set it
  ['told to be easier, a brisk raise counts', '-70 1 80:0.5 1 -70:0.5 1,quick=8,within=0.6', 1],
  ['told to be as it was until 1.5.0, it waits a second', '-70 1 80:0.4 1.4 -70:0.5 1,quick=6,within=0.6,held=1,still=0.75,straight=0,gives=2.5,down=0.35', 1],
  ['told to be as it was until 1.5.0, from the ready position too', '10 1 84:0.3 1.4 10:0.4 1,quick=6,within=0.6,held=1,still=0.75,straight=0,gives=2.5,down=0.35', 1],
  ['told it may begin anywhere low, a raise from the ready position counts again', '10 1 84:0.17 1 10:0.4 1,down=0.35', 1],
];

test('an arm thrown up, told from every other', { skip: there ? false : 'no Swift compiler here' }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'raise-'));
  try {
    const arms = join(dir, 'arms');
    execFileSync(swiftc, ['tools/swift-check/raise/main.swift', 'tools/swift-check/raise/Drawn.swift', 'targets/watch/Raise.swift', '-o', arms], { cwd: root, stdio: 'pipe' });
    const run = (list) => execFileSync(arms, list, { encoding: 'utf8' }).trim().split('\n');
    const called = run(ARMS.map(([, arm]) => thrown(arm))).map((l) => (l === '-' ? [] : l.split(' ').map(Number)));
    for (const [n, [what, arm, times]] of ARMS.entries()) {
      await t.test(what, () => {
        assert.equal(called[n].length, times, called[n].join(' '));
        // it starts up at 1: called within three quarters of a second of that, where it was a second and a half
        if (times && !arm.includes('=')) assert.ok(called[n][0] > 1.3 && called[n][0] <= 1.75, String(called[n][0]));
      });
    }
    // and as the Watch has it now, and iPhone tells one from before (src/core/arm.js FEEL): at any pace, from anywhere low, and told by staying up
    const told = say(armFeel()), count = (list) => run(list.map((arm) => arm + told)).map((l) => (l === '-' ? 0 : l.split(' ').length));
    await t.test('as iPhone says, a raised arm counts at any pace, from the side, the waist or the ready position, on either wrist', () => {
      const arms = [];
      for (const from of [-80, -60, -30, 0, 15]) for (const to of [65, 75, 88]) for (const pace of [0.25, 0.4, 0.55]) for (const worn of ['', ',right', ',turned']) arms.push(`${from} 1 ${to}:${pace} 1.6 ${from}:0.6 1${worn}`);
      // with the racquet's throat in that hand, the forearm already a little up, it takes a brisker one: the Watch asks 3 radians a second at least
      for (const to of [65, 75, 88]) arms.push(`25 1 ${to}:0.25 1.6 25:0.6 1`);
      // and from the side with no hurry at all
      for (const from of [-80, -60]) for (const to of [65, 75, 88]) for (const pace of [0.7, 0.9, 1.1]) arms.push(`${from} 1 ${to}:${pace} 1.6 ${from}:0.6 1`);
      assert.deepEqual(count(arms).flatMap((n, k) => (n === 1 ? [] : [`${arms[k]}: ${n}`])), []);
    });
    await t.test('as iPhone says, it is felt within a second and a half of the arm being up', () => {
      const [at] = run([`-70 1 80:0.5 3 -70:0.5 1${told}`])[0].split(' ').map(Number);
      assert.ok(at > 2.4 && at < 3, String(at));
    });
    await t.test('as iPhone says, no toss is taken for a raised arm, however fast it is flicked, where the arm comes down for the hit', () => {
      const tosses = [];
      // from the side or the waist, turning at up to 14 radians a second: a forearm flicked from the elbow, as fast as a raised arm goes. The
      // arm stays up for the ball for as long as a second
      for (const from of [-75, -60, -45, -30, -10]) for (const to of [70, 80, 88]) for (const stay of [0.4, 0.6, 0.8, 1]) for (const peak of [5, 8, 11, 14]) tosses.push(`${from} 1 ${to}:${(1.875 * (to - from) * Math.PI / 180 / peak).toFixed(3)} ${stay} -20:0.25 1`);
      const taken = count(tosses);
      assert.deepEqual(tosses.filter((_, k) => taken[k]), []);
      // which is what the numbers before these did: a good part of the fast ones went for faults
      const before = run(tosses.map((arm) => thrown(`${arm},within=0.4,quick=9`))).filter((l) => l !== '-').length;
      assert.ok(before > 40, String(before));
    });
    await t.test('as iPhone says, nothing else a player does is one, but for what stays straight up and still for longer than a second', () => {
      const others = ARMS.filter(([, arm, times]) => !times && !arm.includes('=')), n = count(others.map(([, arm]) => arm));
      const taken = others.filter((_, k) => n[k]).map(([what]) => what);
      // these two are raised arms
      const raised = ['raised from the side, briskly but not thrown', 'raised from the ready position, briskly but not thrown'];
      for (const what of raised) assert.ok(taken.includes(what), what);
      // and these may be, as they are drawn, with an arm that doesn't move at all for a second and a fifth or longer (README, Raised Arm)
      const may = ['an easy toss, and the arm up for longer than most', 'a smash, on the other arm: pointing at the lob', 'lifted slowly to a cap'];
      assert.deepEqual(taken.filter((what) => !raised.includes(what) && !may.includes(what)), []);
    });
    await t.test('as iPhone says, where it is practised', () => {
      const said = (arm) => run([`${arm}${told},why`])[0].split(' ').map((one) => one.split(':')[0]).join(' ');
      assert.equal(said('-70 1 80:0.6 1.6 -70:0.5 1'), 'fault');
      assert.equal(said('-70 1 80:0.6 0.7 -70:0.5 1'), 'dropped', 'Hold it straight up, and still, until you feel a tap');
      assert.equal(said('-70 1 80:3 1.6 -70:0.5 1'), 'slow');
      assert.equal(said('-80 1 15:0.4 2 -80:0.5 1'), '-', 'a glance at the Watch');
    });
    // what is said of each where it is practised (Practise.swift): why it didn't count, where it has to be thrown up, which has the most reasons
    await t.test('where it is practised, an arm that doesn’t count is told why', async (t) => {
      const why = (arm) => run([thrown(`${arm},why`)])[0].split(' ').map((one) => one.split(':'));
      const said = (arm) => why(arm).map(([made]) => made).join(' ');
      for (const [what, arm, says] of [
        ['thrown up from the side', '-70 1 80:0.3 1 -70:0.5 1', 'fault'],
        ['two are two', '-70 1 80:0.3 1 -70:0.5 3 80:0.3 1 -70:0.5 1', 'fault fault'],
        ['raised without hurry', '-70 1 80:0.7 1.4 -70:0.5 1', 'slow'],
        ['raised slowly, as nobody at rest is', '-70 1 80:2 1.4 -70:0.5 1', 'slow'],
        ['stopping on the way', '-70 1 0:0.25 0.4 80:0.25 1 -70:0.5 1', 'slow'],
        ['begun with the forearm level', '10 1 84:0.27 1.4 10:0.4 1', 'start'],
        ['begun a little too high, and as fast as an arm goes', '-33 1 84:0.2 1.4 -33:0.5 1', 'start'],
        ['begun from reading the Watch, however fast', '-70 1 10:0.4 1.5 84:0.27 1.4 -70:0.5 1', 'start'],
        ['swung round as it goes', '-70 1 80:0.3:200 1 -70:0.5 1', 'round'],
        ['fast, and stopped short of straight up', '-70 1 50:0.25 1 -70:0.4 1', 'low'],
        ['up, and down again at once', '-70 1 80:0.3 0.1 -70:0.3 1', 'dropped'],
        ['up, and never still there', '-70 1 85:0.3 62:0.15 85:0.15 62:0.15 85:0.15 62:0.15 85:0.15 62:0.15 85:0.15 62:0.15 85:0.15 -70:0.4 1', 'dropped'],
        // and nothing said of what wasn't one at all: the Watch brought up to be read, once or after a raise, or an arm that walks
        ['a glance at the Watch', '-80 1 15:0.4 2 -80:0.5 1', '-'],
        ['a raise, and then a glance at what was made of it', '-70 1 80:0.3 1 15:0.4 2 -70:0.5 1', 'fault'],
        ['walking', '-70 1 -30:0.4 -70:0.4 -30:0.4 -70:0.4 1', '-'],
      ]) await t.test(what, () => assert.equal(said(arm), says));
      const [, quick, took] = why('-70 1 80:0.3 1 -70:0.5 1')[0].map(Number);
      // 150° in three tenths of a second is 16 radians a second at its fastest; it is up a little before it stops
      assert.ok(quick > 14 && quick < 17, String(quick));
      assert.ok(took > 0.15 && took <= 0.34, String(took));
      const [, slow, long] = why('-70 1 80:0.7 1.4 -70:0.5 1')[0].map(Number);
      assert.ok(slow > 6 && slow < 9 && long > 0.34, `${slow} ${long}`);
    });
    const feel = (told) => Object.fromEntries(run([`feel${told}`])[0].split(' ').map((pair) => pair.split('=')).map(([k, v]) => [k, Number(v)]));
    await t.test('what iPhone says of it is what it changes, over the Watch’s own', () => {
      assert.deepEqual(armFeel({}), {});
      assert.deepEqual(armFeel(), FEEL);
      assert.deepEqual(feel(''), ARM_FEEL);
      assert.deepEqual(feel(told), ARM_FEEL);
      assert.deepEqual(feel(say(THROWN)), THROWN);
    });
    await t.test('what iPhone says is kept within what makes sense, and what it doesn’t say stays', () => {
      const wild = feel(',quick=0,held=99,straight=7,high=2,low=5,down=5,within=-1,calm=nan,still=x,gives=0');
      assert.deepEqual(wild, { ...ARM_FEEL, down: 0.6, quick: 1, held: 2, straight: 0.95, high: 0.98, low: 0.6, within: 0.15, gives: 2.2 });
      assert.deepEqual(feel(',quick=9.5'), { ...ARM_FEEL, quick: 9.5 });
      // where it has to begin is never above where it counts as low, nor so far down that no arm hangs there
      assert.deepEqual(feel(',down=5'), { ...ARM_FEEL, down: ARM_FEEL.low });
      assert.deepEqual(feel(',down=-3'), { ...ARM_FEEL, down: -0.95 });
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
