/* The rally shown where a report or a reel is being made (src/core/rally.js, src/ui/making.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FALLS, LOOP, NET, REACH, RESTS, RUN, STRIKE, STROKES, TOP, TOPS, placeAt } from '../src/core/rally.js';

const near = (a, b, by = 1e-6) => Math.abs(a - b) < by;
const TINY = 1e-4;
const across = (t) => Math.abs(placeAt(t + TINY).x - placeAt(t).x) / TINY; // its speed across
const during = (s, n = 400) => Array.from({ length: n + 1 }, (_, i) => s.from + ((s.ends - s.from) * i) / n).slice(0, -1);

test('every stroke leaves where it is struck, clears the net with room, lands in and comes up to be struck back', () => {
  for (const s of STROKES) {
    const [start, landing, end] = [placeAt(s.from), placeAt(s.lands), placeAt(s.ends - 1e-9)];
    assert.ok(near(start.x, -s.way * REACH) && near(start.h, STRIKE), `struck at ${JSON.stringify(start)}`);
    assert.ok(near(end.x, s.way * REACH, 1e-3) && near(end.h, STRIKE, 1e-3), `met at ${JSON.stringify(end)}`);
    // it lands past the service line's half of the far court and well inside the baseline
    assert.ok(near(landing.h, 0) && s.way * landing.x > REACH * 0.4 && s.way * landing.x < REACH * 0.8, `lands at ${landing.x}`);
    const path = during(s).map((t) => ({ t, ...placeAt(t) }));
    const net = path.find((p) => s.way * p.x >= 0);
    assert.ok(net.h > NET * 1.6, `over the net at ${net.h}`);
    // one highest place, before the net, as high as the stroke is said to go and never over the drawing's top or under the court
    const top = path.reduce((a, b) => (b.h > a.h ? b : a));
    assert.ok(near(top.h, s.top, 0.05) && top.h <= TOP && s.way * top.x < 0 && path.every((p) => p.h >= 0));
  }
});

test('it is paced as tennis is: a ball’s own fall, a second and a half to a little over two from one side to the other', () => {
  const metre = NET / 0.914;
  assert.ok(near(FALLS / metre, 9.81));
  for (const s of STROKES) {
    const long = s.ends - s.from;
    assert.ok(long > 1.45 && long < 2.3, `a stroke of ${long} s`);
    // it falls as a ball does, on the way over and off the court alike
    for (const t of [s.from + 0.2, s.lands - 0.2, s.lands + 0.15]) {
      const d = 0.01;
      assert.ok(near((placeAt(t + d).h - 2 * placeAt(t).h + placeAt(t - d).h) / (d * d), -FALLS, 0.01), `falling at ${t}`);
    }
    // the bounce comes most of the way through, and never so late that it is met off the court's skin
    const share = (s.lands - s.from) / long;
    assert.ok(share > 0.55 && share < 0.72, `lands ${share} of the way through`);
    // off the strings at a social rally's pace, in the court's own length: 23.77 m from one baseline to the other
    const kmh = (across(s.from + 0.001) / ((2 * REACH) / 23.77)) * 3.6;
    assert.ok(kmh > 50 && kmh < 90, `${kmh} km/h off the strings`);
    // slowed by the air before it lands, and by the court where it does
    assert.ok(across(s.lands - 0.01) < across(s.from + 0.01) * 0.8);
    const kept = across(s.lands + 0.01) / across(s.lands - 0.01);
    assert.ok(kept > 0.5 && kept < 0.75, `keeps ${kept} of its speed across where it lands`);
    // and it comes up slower than it came down: between a half and nine tenths of it
    const [down, back] = [(placeAt(s.lands - TINY).h) / TINY, placeAt(s.lands + TINY).h / TINY];
    assert.ok(back / down > 0.5 && back / down < 0.9, `${back / down}`);
  }
  // a rally of four takes about as long as four shots do
  assert.ok(LOOP > 6.4 && LOOP < 8.4, `${LOOP} s`);
});

test('a rally goes there and back by turns, no two strokes running the same, and ends where it began', () => {
  assert.equal(STROKES.length % 2, 0);
  assert.deepEqual(STROKES.map((s) => s.way), STROKES.map((_, i) => (i % 2 ? -1 : 1)));
  assert.ok(STROKES.every((s, i) => near(s.from, i ? STROKES[i - 1].ends : 0)) && near(STROKES[STROKES.length - 1].ends, LOOP));
  assert.ok(TOPS.every((top, i) => Math.abs(top - TOPS[(i + 1) % TOPS.length]) >= 4 && top <= TOP));
  const [first, last] = [RUN[0], RUN[RUN.length - 1]];
  assert.ok(first.t === 0 && near(last.t, LOOP));
  assert.ok(near(first.x, last.x, 1e-3) && near(first.h, last.h, 1e-3) && near(first.x, -REACH));
  // every moment after the one before, and none crowded on another: iPhone is given them as they are
  assert.ok(RUN.every((p, i) => !i || p.t - RUN[i - 1].t > 0.003));
  // every strike and every landing is among them, so the ball is never drawn under the court, floating over it or cutting a corner
  assert.equal(RUN.filter((p) => near(p.h, 0)).length, STROKES.length);
  for (const s of STROKES) assert.ok(RUN.some((p) => near(p.t, s.from) && near(Math.abs(p.x), REACH, 1e-3)) && RUN.some((p) => near(p.t, s.lands)));
  // each is where the ball is then, and no two are far apart: a ball that isn't seen to jump
  assert.ok(RUN.every((p) => { const q = placeAt(Math.min(p.t, LOOP - 1e-9)); return near(q.x, p.x, 1e-3) && near(q.h, p.h, 1e-3); }));
  assert.ok(RUN.every((p, i) => !i || Math.hypot(p.x - RUN[i - 1].x, p.h - RUN[i - 1].h) < 6));
  // at rest, with Reduce Motion: over the net, clear of it
  assert.ok(RESTS.x === 0 && RESTS.h > NET * 1.6 && RESTS.h < TOP);
});
