/* The Watch keeps the score by itself, in Swift (targets/watch): this builds its rules and plays every match of
   test/golden.json through them. Where there is no Swift compiler it is skipped, and says so; the workflow that builds
   the apps on a Mac runs it too. SWIFTC names a compiler that isn't on the path. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { courtTimes } from '../src/core/match.js';
import { idsOf } from '../src/core/lines.js';
import { announce, whoFor } from '../src/core/calls.js';

const root = new URL('..', import.meta.url).pathname;
const swiftc = process.env.SWIFTC || 'swiftc';
let there = true;
try { execFileSync(swiftc, ['--version'], { stdio: 'ignore' }); } catch (e) { there = false; }

test('the Watch’s score, words and recordings are the iPhone’s', { skip: there ? false : 'no Swift compiler here' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'umpire-'));
  try {
    const check = join(dir, 'check');
    execFileSync(swiftc, ['tools/swift-check/main.swift', ...['Score', 'Calls', 'Match', 'Start', 'Coin'].map((f) => `targets/watch/${f}.swift`), '-j4', '-o', check], { cwd: root });
    assert.match(execFileSync(check, ['test/golden.json', idsOf(announce({ sets: [{ games: [6, 0] }], games: [0, 0], won: [1, 0] }, [{ type: 'set', winner: 0 }], whoFor(['Ana & Ben', ''])))[2].join(' '), 'test/coin.json', courtTimes(1798000000000).join(','), 'test/rules.json'], { cwd: root, encoding: 'utf8' }), /agree/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
