/* A finger on a half of the Watch's court, judged by the Watch's own code (targets/watch/Finger.swift): a tap and a hold stay on it
   though the finger drifts, a slide leaves it, and a flick upwards is the page below. Skipped where there is no Swift compiler. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const swiftc = process.env.SWIFTC || 'swiftc';
let there = true;
try { execFileSync(swiftc, ['--version'], { stdio: 'ignore' }); } catch (e) { there = false; }

// what it is, its moves ("seconds:across:down" from where and when it came down), and what it has come to
const FINGERS = [
  ['a tap', '0:0:0 0.08:2:-3', 'on'],
  ['a tap that skids a little', '0:0:0 0.05:6:8 0.1:8:10', 'on'],
  ['held still', '0:0:0 0.5:1:0 1:1:1', 'on'],
  ['held, drifting 16 points as it holds', '0:0:0 0.35:2:-4 0.6:6:-11 0.9:9:-13', 'on'],
  ['held, drifting 26', '0:0:0 0.4:5:-8 0.8:12:-16 1.2:16:-20', 'on'],
  ['held, and slid off sideways to take it back', '0:0:0 0.7:2:1 0.9:20:2 1.1:40:3', 'off'],
  ['held, and slid off upwards: taken back, and no page turned', '0:0:0 0.7:0:-4 0.9:0:-25 1.1:0:-50', 'swiped'],
  ['held, and slid a little way upwards: taken back', '0:0:0 0.7:0:-4 0.9:0:-30', 'off'],
  ['a slow drag upwards, begun after a moment: no page turned', '0:0:0 0.6:0:-10 1:0:-40', 'swiped'],
  ['a slow drag upwards from the start, six tenths of a second: no page turned', '0:0:0 0.15:0:-15 0.3:0:-35 0.6:0:-60', 'swiped'],
  ['slid off, it stays off though it comes back', '0:0:0 0.7:40:0 0.9:3:0', 'off'],
  ['a flick up turns the page', '0:0:0 0.03:0:-10 0.06:1:-22 0.09:2:-40', 'turned'],
  ['a slower swipe, moving from the start, does too', '0:0:0 0.2:0:-15 0.4:1:-35', 'turned'],
  ['a flick up that leans', '0:0:0 0.05:8:-20 0.1:18:-45', 'turned'],
  ['a flick that pauses before it lifts is no flick', '0:0:0 0.05:0:-40 0.5:0:-42', 'swiped'],
  ['a tap that glances upwards is neither a point nor a page', '0:0:0 0.05:1:-20 0.08:1:-24', 'off'],
  ['a swipe down', '0:0:0 0.05:0:20 0.1:0:50', 'off'],
  ['a swipe across', '0:0:0 0.05:25:-5 0.1:60:-12', 'off'],
];

test('a finger on a half of the Watch’s court', { skip: there ? false : 'no Swift compiler here' }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'finger-'));
  try {
    const bin = join(dir, 'finger');
    execFileSync(swiftc, ['tools/swift-check/finger/main.swift', 'targets/watch/Finger.swift', '-o', bin], { cwd: root, stdio: 'pipe' });
    for (const [what, moves, comes] of FINGERS) {
      await t.test(what, () => assert.equal(execFileSync(bin, moves.split(' '), { encoding: 'utf8' }).trim(), comes));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
