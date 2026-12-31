/* Raised Arm calibrated (targets/watch/Calibration.swift; Francisco, 31 December 2026: "set a calibration for the raised arm to increase accuracy
   and be set to the user's preference", then "Make it 10"): players of every kind raise an arm ten times and serve ten times, and what that comes
   to is tried on arms of theirs it hasn't seen, beside the Watch's own numbers. Their arms are drawn, not real ones: how it does on a real
   player's is Francisco's to try. Skipped where there is no Swift compiler, as raise.test.mjs is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const swiftc = process.env.SWIFTC || 'swiftc';
let there = true;
try { execFileSync(swiftc, ['--version'], { stdio: 'ignore' }); } catch (e) { there = false; }

const ten = (one) => Array.from({ length: 10 }, () => one);
// a raise from the side at an ordinary pace, held a little longer than it is asked to be; and a serve, the arm up for the ball for so long
const RAISE = 'raise -70 0.8 80:0.5 1.2 -70:0.5 0.8';
const serve = (stay, to = 80) => `serve -70 0.4 -40:0.2 -70:0.2 5:0.4 0.5 -50:0.4 ${to}:0.4 ${stay} -20:0.25 2.4`;

test('Raised Arm calibrated to a player', { skip: there ? false : 'no Swift compiler here' }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'calibration-'));
  try {
    const bin = join(dir, 'players');
    execFileSync(swiftc, ['-O', 'tools/swift-check/calibration/main.swift', 'tools/swift-check/raise/Drawn.swift', 'targets/watch/Raise.swift', 'targets/watch/Calibration.swift', '-o', bin], { cwd: root, stdio: 'pipe' });
    const run = (players) => execFileSync(bin, players.map((p) => (Array.isArray(p) ? p.join('|') : p)), { encoding: 'utf8', maxBuffer: 1e8 }).trim().split('\n').map((l) => {
      const [seen, told, tried] = l.split(/; ?/), [raises, short, serves] = seen.split(' ').map(Number);
      const feel = told.includes('=') ? Object.fromEntries(told.split(' ').map((pair) => pair.split('=')).map(([k, v]) => [k, Number(v)])) : null;
      return { raises, short, serves, told: feel ? 'found' : told, feel, tried: (tried || '').split(' ').filter(Boolean).map((x) => x.split('/').map(Number)) };
    });

    await t.test('ten of each are seen as ten of each, and the arm is held only for a little longer than their serve', () => {
      const [one, quick, slow] = run([[...ten(RAISE), ...ten(serve(0.7))], [...ten(RAISE), ...ten(serve(0.2))], [...ten(RAISE), ...ten(serve(1.3))]]);
      for (const p of [one, quick, slow]) assert.deepEqual([p.raises, p.short, p.serves, p.told], [10, 0, 10, 'found']);
      assert.ok(one.feel.held > 0.85 && one.feel.held <= 1.1, String(one.feel.held));
      assert.ok(one.feel.serve >= 0.65 && one.feel.serve <= 0.85, String(one.feel.serve));
      // never so short that a hand put up and taken down again is one, and never shorter than their serve
      assert.equal(quick.feel.held, 0.7);
      assert.ok(slow.feel.held > 1.4, String(slow.feel.held));
    });
    await t.test('their own way of raising it is what counts: slowly, from the ready position, or not quite straight up', () => {
      const slowly = 'raise 10 0.8 58:1.1 1.2 10:0.6 0.8', bent = 'raise -40 0.8 52:0.5 1.2 -40:0.5 0.8';
      const tried = (r) => r.replace('raise', 'try').replace(' 1.2 ', ' 2.2 ');
      for (const p of run([[...ten(slowly), ...ten(serve(0.6)), tried(slowly), 'try -60 1 80:0.5 0.6 -20:0.25 1'], [...ten(bent), ...ten(serve(0.6)), tried(bent), 'try -60 1 80:0.5 0.6 -20:0.25 1']])) {
        assert.equal(p.told, 'found');
        // counted now, where by the Watch's own numbers it wasn't; and their serve isn't
        assert.deepEqual(p.tried, [[1, 0], [0, 0]]);
      }
    });
    await t.test('one brought down before it is felt isn’t counted, and neither is a glance at the Watch', () => {
      const [p] = run([['raise -70 1 80:0.5 0.5 -70:0.5 1', 'raise -80 1 15:0.4 2 -80:0.5 1', RAISE, ...ten(serve(0.6))]]);
      assert.deepEqual([p.raises, p.short], [1, 1]);
    });
    await t.test('the arm that hits is seen to serve too', () => {
      const hit = 'serve -40 1.2 35:0.4 0.3 -50:0.17 85:0.1 -50:0.27 2.4';
      const [p] = run([[...ten(RAISE), ...ten(hit), 'try -70 1 80:0.5 1.6 -70:0.5 1', hit.replace('serve', 'try')]]);
      assert.deepEqual([p.serves, p.told, p.feel.held], [10, 'found', 0.7]);
      assert.deepEqual(p.tried, [[1, 1], [0, 0]]);
    });
    await t.test('a hand in the air for something else, once among ten serves, changes nothing', () => {
      const cap = 'serve -60 1 75:0.6 3 -60:0.6 2.4', nine = ten(serve(0.7)).slice(1);
      const [with_, without] = run([[...ten(RAISE), ...nine.slice(0, 4), cap, ...nine.slice(4)], [...ten(RAISE), ...ten(serve(0.7))]]);
      assert.equal(with_.serves, 10);
      assert.ok(Math.abs(with_.feel.held - without.feel.held) <= 0.05, `${with_.feel.held} ${without.feel.held}`);
    });
    await t.test('a serve whose arm stays up for as long as anyone could be asked to is said to be, and nothing changes', () => {
      assert.equal(run([[...ten(RAISE), ...ten(serve(1.9))]])[0].told, 'alike');
    });
    await t.test('with few serves to go by it is held for no less than everybody’s', () => {
      const [p] = run([[...ten(RAISE), serve(0.3), serve(0.3)]]);
      assert.deepEqual([p.serves, p.told, p.feel.held], [2, 'found', 1.2]);
    });

    // players drawn at random, the same ones every time, each raise and each serve a little unlike the last
    const people = (seed, count, wild) => {
      let s = seed;
      const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
      const between = (a, b) => a + (b - a) * rnd(), near = (x, by) => x + (rnd() + rnd() - 1) * by * wild, f = (n, d = 2) => n.toFixed(d);
      return Array.from({ length: count }, () => {
        const r = { from: between(-80, 20), to: between(55, 86), pace: between(0.25, 1), round: rnd() < 0.3 ? between(20, 60) : 0 };
        const v = { from: between(-75, 20), to: between(60, 86), peak: between(4, 12), stay: between(0.15, 1.2), hits: rnd() < 0.2 };
        const raise = (stay) => {
          const from = f(Math.min(24, near(r.from, 8)), 0), to = f(Math.min(89, near(r.to, 6)), 0);
          return `${from} 0.8 ${to}:${f(Math.max(0.2, near(r.pace, r.pace * 0.25)))}${r.round ? `:${f(near(r.round, 15), 0)}` : ''} ${stay} ${from}:0.5 0.8`;
        };
        const serves = () => {
          const from = near(v.from, 8), to = Math.min(89, near(v.to, 6)), stay = Math.max(0.1, near(v.stay, v.stay * 0.3));
          if (v.hits) return `-40 1.2 ${f(near(35, 10), 0)}:0.4 ${f(stay / 2)} -50:0.17 85:0.1 -50:0.27 2.4`;
          return `-70 0.4 -40:0.2 -70:0.2 -40:0.2 -70:0.2 ${f(near(5, 8), 0)}:0.4 0.5 ${f(from, 0)}:0.4 ${f(to, 0)}:${f(1.875 * (to - from) * Math.PI / 180 / Math.max(2, near(v.peak, 1.5)))} ${f(stay)} -20:0.25 2.4`;
        };
        const some = (n, what, how) => Array.from({ length: n }, () => `${what} ${how()}`);
        return [`shake ${f(between(0.3, 1.5), 1)}`, ...some(10, 'raise', () => raise(1.2)), ...some(10, 'serve', serves), ...some(30, 'try', () => raise(2.4)), ...some(30, 'try', serves)];
      });
    };
    for (const [what, seed, wild, slips] of [['', 7, 1, 0.005], [', however unlike the last each of theirs is', 8, 1.8, 0.015]]) await t.test(`two hundred players, tried on sixty arms each it hasn’t seen${what}`, () => {
      const players = run(people(seed, 200, wild)), found = players.filter((p) => p.told === 'found');
      assert.ok(players.every((p) => p.raises === 10 && p.serves === 10), 'ten of each');
      assert.ok(found.length >= 170, `${found.length} calibrated`);
      const share = (part, by) => found.reduce((sum, p) => sum + part(p.tried).filter((x) => x[by] > 0).length, 0) / (found.length * 30);
      const raises = (tried) => tried.slice(0, 30), serves = (tried) => tried.slice(30);
      // nearly every raised arm of theirs, and next to none of their serves; by everybody's numbers it is neither
      assert.ok(share(raises, 0) > 0.99, `${share(raises, 0)} of their raised arms`);
      assert.ok(share(serves, 0) < slips, `${share(serves, 0)} of their serves`);
      assert.ok(share(raises, 1) < 0.95 && share(serves, 1) > 0.03, `${share(raises, 1)} and ${share(serves, 1)} by the Watch's own`);
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('what a calibration comes to is kept on the Watch, and iPhone isn’t told of it', () => {
  const swift = readFileSync(join(root, 'targets/watch/Umpire.swift'), 'utf8');
  assert.match(swift, /out\["taught"\] = taught\.plain/);
  // what the Watch sends iPhone is made in tell(): nothing of it is there
  const tell = swift.slice(swift.indexOf('func tell('));
  assert.ok(tell.length > 100 && !tell.slice(0, tell.indexOf('\n    }\n')).includes('taught'));
});
