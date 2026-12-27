/* The rally shown where a report or a reel is being made (src/core/rally.js, src/ui/making.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { heightAt, LANDS, NET, REACH, RUN, STRIKE, TOP } from '../src/core/rally.js';

const near = (a, b) => Math.abs(a - b) < 1e-6;

test('a stroke leaves where it is struck, clears the net with room, lands and comes up to be struck back', () => {
  assert.ok(near(heightAt(-REACH), STRIKE) && near(heightAt(REACH), STRIKE) && near(heightAt(LANDS), 0));
  assert.ok(heightAt(0) > NET * 1.8, `over the net at ${heightAt(0)}`);
  // one highest place, before the net, and never under the court
  const along = Array.from({ length: 2 * REACH + 1 }, (_, i) => heightAt(i - REACH));
  assert.ok(near(Math.max(...along.map((h) => Math.round(h * 1e6) / 1e6)), Math.round(Math.max(...along) * 1e6) / 1e6) && Math.max(...along) <= TOP + 1e-9 && Math.max(...along) > TOP - 0.1);
  assert.ok(along.indexOf(Math.max(...along)) - REACH < 0 && along.every((h) => h >= 0));
  // it comes off the court slower than it met it, as a ball does: between a half and nine tenths of its speed
  const [down, back] = [heightAt(LANDS - 0.001) / 0.001, heightAt(LANDS + 0.001) / 0.001];
  assert.ok(back / down > 0.5 && back / down < 0.9, `${back / down}`);
});

test('a rally is two strokes, there and back, and ends where it began', () => {
  const [first, last] = [RUN[0], RUN[RUN.length - 1]];
  assert.deepEqual([first.t, last.t], [0, 2]);
  assert.ok(near(first.x, last.x) && near(first.h, last.h) && near(first.x, -REACH));
  // every moment after the one before: iPhone is given them as they are
  assert.ok(RUN.every((p, i) => !i || p.t > RUN[i - 1].t));
  // the second stroke is the first, the other way
  const mid = RUN.findIndex((p) => p.t === 1);
  assert.ok(near(RUN[mid].x, REACH) && near(RUN[mid].h, STRIKE));
  for (const p of RUN.filter((q) => q.t <= 1)) { const twin = RUN.find((q) => near(q.t, p.t + 1)); assert.ok(twin && near(twin.x, -p.x) && near(twin.h, p.h)); }
  // where it lands is among them, on each side, so it is never drawn under the court or floating over it
  assert.equal(RUN.filter((p) => near(p.h, 0)).length, 2);
  // and no two moments are far apart: a ball that isn't seen to jump (points, at 60 pictures a second between them)
  assert.ok(RUN.every((p, i) => !i || Math.hypot(p.x - RUN[i - 1].x, p.h - RUN[i - 1].h) < 9));
});
