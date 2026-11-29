/* The ball finder's JavaScript twin (tools/ball-finder.mjs), on made-up frames: what it must find and what it must
   leave alone. The Swift in the app is the same rule line for line. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BallFinder, FIRST_BUILD, toYCbCr } from '../tools/ball-finder.mjs';

const W = 640;
const H = 360;
const COURT = toYCbCr(47, 110, 150); // a blue court
const BALL = toYCbCr(214, 236, 82); // tennis-ball yellow
const WHITE = toYCbCr(240, 240, 240);

function frame(draw) {
  const cw = W / 2;
  const ch = H / 2;
  const f = { w: W, h: H, cw, ch, y: new Uint8Array(W * H).fill(COURT[0]), cb: new Uint8Array(cw * ch).fill(COURT[1]), cr: new Uint8Array(cw * ch).fill(COURT[2]) };
  const disc = (cx, cy, r, c) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
        f.y[y * W + x] = c[0];
        const i = (y >> 1) * cw + (x >> 1);
        f.cb[i] = c[1];
        f.cr[i] = c[2];
      }
    }
  };
  if (draw) draw(disc);
  return f;
}

test('tennis-ball yellow is inside the finder’s colour, a court and a white line are not', () => {
  const f = new BallFinder();
  const inside = ([y, cb, cr]) => cb <= f.cbMax && cr >= f.crMin && cr <= f.crMax && y >= f.yMin;
  assert.ok(inside(BALL), `ball ${BALL}`);
  assert.ok(!inside(COURT), `court ${COURT}`);
  assert.ok(!inside(WHITE), `white ${WHITE}`);
});

test('a moving ball is found where it is, frame after frame', () => {
  const finder = new BallFinder();
  for (let i = 0; i < 12; i++) {
    const x = 100 + i * 22;
    const y = 80 + i * 9;
    const spots = finder.find(frame((disc) => disc(x, y, 6, BALL)));
    assert.equal(spots.length >= 1, true, `frame ${i}`);
    const s = spots[0];
    assert.ok(Math.hypot(s.u - x, s.v - y) < 3, `frame ${i}: found at ${s.u}, ${s.v}, was at ${x}, ${y}`);
    assert.ok(s.d >= 8 && s.d <= 16, `frame ${i}: ${s.d} across`);
  }
});

test('a yellow thing that stays put is forgotten after two frames', () => {
  const finder = new BallFinder();
  const still = () => frame((disc) => disc(300, 200, 6, BALL));
  finder.find(still());
  finder.find(still());
  assert.deepEqual(finder.find(still()), []);
  assert.deepEqual(finder.find(still()), []);
});

test('a big moving yellow area (a shirt) is not a ball, and a white ball-sized spot is not either', () => {
  const finder = new BallFinder();
  for (let i = 0; i < 4; i++) {
    const spots = finder.find(frame((disc) => { disc(200 + i * 30, 180, 60, BALL); disc(500 - i * 20, 100, 6, WHITE); }));
    // the shirt's fresh edge can leave slivers; nothing may be reported at the white spot or as wide as the shirt
    for (const s of spots) {
      assert.ok(Math.hypot(s.u - (500 - i * 20), s.v - 100) > 20, 'the white spot was taken for a ball');
      assert.ok(s.d < 60, `a spot ${s.d} across was reported`);
    }
  }
});

test('only the search area is looked at', () => {
  const finder = new BallFinder();
  finder.roi = [0, 0, 320, 360];
  for (let i = 0; i < 4; i++) {
    const spots = finder.find(frame((disc) => { disc(100 + i * 20, 100, 6, BALL); disc(400 + i * 20, 100, 6, BALL); }));
    assert.equal(spots.length, 1);
    assert.ok(spots[0].u < 320);
  }
});

test('a large, slow ball is seen whole, where the first build saw slivers of it', () => {
  // 18 pixels across, moving 3 a frame: most of it covers where it was two frames ago
  const whole = new BallFinder();
  const slivers = new BallFinder(FIRST_BUILD);
  let wholeOff = 0;
  let sliverSmall = 0;
  for (let i = 0; i < 20; i++) {
    const x = 200 + i * 3;
    const y = 180;
    const f = () => frame((disc) => disc(x, y, 9, BALL));
    const a = whole.find(f());
    const b = slivers.find(f());
    if (i < 3) continue;
    assert.equal(a.length, 1, `frame ${i}: one spot`);
    assert.ok(a[0].d >= 16 && a[0].d <= 20, `frame ${i}: ${a[0].d} across`);
    wholeOff = Math.max(wholeOff, Math.hypot(a[0].u - x, a[0].v - y));
    if (!b.length || b[0].d < 12) sliverSmall++;
  }
  assert.ok(wholeOff < 1.5, `whole: off centre by up to ${wholeOff}`);
  assert.ok(sliverSmall >= 5, `the first build's way saw it small in ${sliverSmall} of 17 frames`);
});

test('yellow that never moves is not a spot, even beside the ball', () => {
  const finder = new BallFinder();
  for (let i = 0; i < 8; i++) {
    const spots = finder.find(frame((disc) => { disc(500, 300, 7, BALL); disc(100 + i * 25, 100, 6, BALL); }));
    if (i < 2) continue;
    assert.equal(spots.length, 1, `frame ${i}`);
    assert.ok(Math.hypot(spots[0].u - (100 + i * 25), spots[0].v - 100) < 3);
  }
});

test('looking further back keeps a slow ball in sight', () => {
  // 6 across, moving a fifth of a pixel a frame: in two frames it has rarely changed a pixel; in eight it has
  const near = new BallFinder({ lag: 2 });
  const far = new BallFinder({ lag: 8 });
  let seenNear = 0;
  let seenFar = 0;
  for (let i = 0; i < 40; i++) {
    const f = () => frame((disc) => disc(200 + i * 0.2, 180, 3, BALL));
    if (near.find(f()).length && i >= 10) seenNear++;
    if (far.find(f()).length && i >= 10) seenFar++;
  }
  assert.ok(seenFar >= 24, `eight back: seen in ${seenFar} of 30`);
  assert.ok(seenFar > seenNear, `two back: ${seenNear}, eight back: ${seenFar}`);
});
