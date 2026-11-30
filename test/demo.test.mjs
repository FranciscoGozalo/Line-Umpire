/* Try It Here (src/demo/play.js): the made-up rally, through the app's own court finding and umpire, makes calls. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DemoPlay, DEMO_FPS, DEMO_STATUS, demoCourt } from '../src/demo/play.js';
import { LiveUmpire } from '../src/core/umpire.js';
import { lineCall } from '../src/core/calls.js';

test('the made-up court is found as the app finds a real one', () => {
  const cal = demoCourt();
  assert.ok(cal.ok && cal.refined);
  assert.ok(Math.abs(cal.height - 2.6) < 0.05, `height ${cal.height}`);
  assert.ok(Math.abs(cal.back - 5) < 0.1, `back ${cal.back}`);
  assert.equal(cal.K.w, DEMO_STATUS.w);
});

test('two minutes of the made-up rally: calls are made, some out, some too close to call', () => {
  const cal = demoCourt();
  const ump = new LiveUmpire(cal, DEMO_FPS, { lines: 'singles' });
  const play = new DemoPlay();
  const said = { out: 0, close: 0, in: 0 };
  let frames = 0;
  let last = 0;
  // moved on as the app does: a few hundredths of a second at a time
  for (let i = 0; i < 120 * 40; i++) {
    for (const row of play.step(0.025)) {
      frames++;
      assert.ok(row[0] > last, 'time moves on');
      last = row[0];
      const cands = [];
      for (let k = 0; k < row[1]; k++) cands.push({ u: row[2 + k * 3], v: row[3 + k * 3], d: row[4 + k * 3] });
      const ev = ump.frame(row[0], cands);
      if (ev && ev.type === 'call') {
        // with the doubt the umpire judged it with, as Calling calls it
        const call = lineCall(ev, { doubt: ev.doubt });
        if (!call) said.in++; else if (call.said) said.out++; else said.close++;
      }
    }
  }
  assert.ok(Math.abs(frames - 120 * 120) <= 2, `${frames} frames in two minutes`);
  assert.ok(said.out >= 3, `${said.out} called out`);
  assert.ok(said.in >= 10, `${said.in} in`);
  assert.ok(said.close >= 1, `${said.close} too close to call`);
});
