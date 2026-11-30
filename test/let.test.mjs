/* Lets (Francisco, 30 November 2026: "build a Let button now"). The phone can't see a let (the ball clipping the net
   and landing in its box) and takes that serve as good, which matters after a first fault: the second serve's let,
   played again, was taken for a new first serve, and a double fault was missed. The Let button says the last serve
   was a let: the same serve is played again (match.js giveLet), the umpire looks for it again (umpire.js letServe),
   and the chair says "Let. First service." or "Let. Second service." It comes the same way from the phone, the Apple
   Watch and the second phone, and Undo takes it back. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { CHAIR_LINES } from '../src/core/calls.js';
import { calibrateFromCorners, cornerPoints, intrinsics } from '../src/core/geometry.js';
import {
  afterCall, canTakeBack, give, giveLet, lastLet, letsOf, resultOf, serveOf, setupOf, startMatch, stateOf, takeBack,
} from '../src/core/match.js';
import { scoreLine } from '../src/core/score.js';
import { LiveUmpire } from '../src/core/umpire.js';
import { CHAIR_CLIPS, Voice } from '../src/core/voice.js';
import { COMMANDS, matchForWatch } from '../src/core/watch.js';
import { LIVE_COMMANDS, liveMatch, predicted } from '../src/core/live.js';
import { handleCommand, handleCreate, handleSession } from '../netlify/lib/live.mjs';
import { memoryStore } from '../netlify/lib/memory-store.mjs';

const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');
const root = resolve(new URL('..', import.meta.url).pathname);
const read = (p) => readFileSync(join(root, p), 'utf8');
const T0 = Date.parse('2026-11-30T14:00:00Z');
const singles = (more = {}) => setupOf({ kind: 'singles', players: [['Francisco'], ['Sam']], ...more });

/* What Calling does with each serve the umpire judges (Calling.js): the faults on the point, the last serve seen, and
   the point a double fault gives. said: the serve was called "Fault" out loud. */
function serveCalled(rig, said) {
  const m = rig.match;
  const r = afterCall(m, rig.faults, { serve: true, said, half: 'near' });
  rig.faults = r.faults;
  rig.last = { points: m.points.length, second: r.second, fault: r.by === 'fault', gave: r.to != null };
  if (r.to != null) rig.match = give(m, r.to, r.by, T0 + 60000).match;
  return r;
}
function letGiven(rig, by = 'tap') {
  const r = giveLet(rig.match, rig.faults, rig.last, by, T0 + 90000);
  rig.match = r.match;
  rig.faults = r.faults;
  rig.last = null;
  return r;
}
function undo(rig) {
  const r = takeBack(rig.match);
  rig.match = r.match;
  if (r.was === 'let') {
    rig.faults = r.faults;
    rig.last = r.last;
  }
  return r;
}
const rigFor = (setup = singles({ server: 1 })) => ({ match: startMatch(setup, T0), faults: null, last: null });

test('a let on a first serve: still the first serve, no point, and the chair says so', () => {
  const rig = rigFor();
  serveCalled(rig, false); // the let, taken as good
  const r = letGiven(rig);
  assert.deepEqual(r.said, ['Let. First service.']);
  assert.equal(r.said[0], CHAIR_LINES.letFirst);
  assert.equal(r.second, false);
  assert.equal(r.took, null);
  assert.equal(rig.match.points.length, 0, 'a let is not a point');
  assert.equal(serveOf(rig.match, rig.faults).second, false);
  assert.deepEqual(rig.match.lets, [{ at: 0, t: 90, by: 'tap', second: false }]);
  // a fault on the serve played again is a first fault: no point
  assert.equal(serveCalled(rig, true).to, null);
  assert.equal(serveOf(rig.match, rig.faults).second, true);
});

test('a let after a first fault keeps the second serve, and a fault on the replay is a double fault', () => {
  const rig = rigFor();
  serveCalled(rig, true); // Fault
  serveCalled(rig, false); // the second serve: a let, taken as good
  const r = letGiven(rig, 'watch');
  assert.deepEqual(r.said, [CHAIR_LINES.letSecond]);
  assert.equal(r.second, true);
  assert.equal(serveOf(rig.match, rig.faults).second, true, 'still the second serve');
  assert.equal(rig.match.lets[0].by, 'watch');
  // the replay is long: a double fault, the point to the receiver (Francisco: Sam serves)
  const d = serveCalled(rig, true);
  assert.deepEqual([d.to, d.by, d.second], [0, 'fault', true]);
  assert.deepEqual(rig.match.points.map((p) => [p.to, p.by]), [[0, 'fault']]);
  assert.equal(serveOf(rig.match, rig.faults).second, false, 'and the next point starts with a first serve');
  // (without the let, the umpire took the replay for a rally ball, and no Fault was called on it: below)
});

test('a fault the phone called on that very serve is taken back by the let, a double fault’s point with it', () => {
  // a first serve misjudged as a fault: the let takes the fault back, and the first serve is played again
  let rig = rigFor();
  serveCalled(rig, true);
  let r = letGiven(rig);
  assert.equal(r.took, 'fault');
  assert.equal(rig.faults, null);
  assert.deepEqual(r.said, [CHAIR_LINES.letFirst]);
  assert.equal(serveCalled(rig, true).to, null, 'a fault on the replay is a first fault');
  // a second serve misjudged: the double fault's point is taken back, and the second serve is played again
  rig = rigFor();
  serveCalled(rig, true);
  serveCalled(rig, true);
  assert.equal(rig.match.points.length, 1);
  const scoreBefore = scoreLine(stateOf(startMatch(singles({ server: 1 }), T0)));
  r = letGiven(rig, 'live');
  assert.equal(r.took, 'double');
  assert.equal(rig.match.points.length, 0);
  assert.equal(scoreLine(stateOf(rig.match)), scoreBefore);
  assert.deepEqual(r.said, [CHAIR_LINES.letSecond]);
  assert.deepEqual(rig.match.lets[0].point, { to: 0, by: 'fault', t: 60 });
  assert.equal(serveCalled(rig, true).to, 0, 'a fault on the replay is the double fault');
  // points from calls off: the double fault gave nothing, and is taken back to the second serve all the same
  rig = rigFor(singles({ server: 1, fromOuts: false }));
  serveCalled(rig, true);
  serveCalled(rig, true);
  assert.equal(serveOf(rig.match, rig.faults).second, false);
  r = letGiven(rig);
  assert.equal(r.took, 'double');
  assert.equal(serveOf(rig.match, rig.faults).second, true);
  // the let is about the last serve alone: a fault on an earlier point, or a serve seen since, isn't taken back
  rig = rigFor();
  serveCalled(rig, true);
  serveCalled(rig, false);
  r = letGiven(rig);
  assert.equal(r.took, null);
  assert.equal(r.second, true);
  rig = rigFor();
  serveCalled(rig, true);
  rig.match = give(rig.match, 1, 'tap').match;
  r = letGiven(rig);
  assert.deepEqual([r.took, r.second, rig.match.points.length], [null, false, 1]);
  // a let used up: given twice, the second takes nothing more back
  rig = rigFor();
  serveCalled(rig, true);
  letGiven(rig);
  r = letGiven(rig);
  assert.deepEqual([r.took, r.second], [null, false]);
  assert.equal(rig.match.lets.length, 2);
});

test('Undo after a let takes the let back, and the serve to come is the one it was', () => {
  // a let on the second serve, taken back: the second serve still to come
  let rig = rigFor();
  serveCalled(rig, true);
  serveCalled(rig, false);
  letGiven(rig);
  assert.equal(canTakeBack(rig.match), true);
  assert.ok(lastLet(rig.match));
  let u = undo(rig);
  assert.equal(u.was, 'let');
  assert.deepEqual(u.said, ['Correction.', 'Love–all.']);
  assert.equal(rig.match.lets, undefined, 'no lets left: as a match without any');
  assert.equal(serveOf(rig.match, rig.faults).second, true);
  assert.equal(canTakeBack(rig.match), false, 'nothing else to take back');
  // a fault taken back by the let comes back with Undo, and the let can be given again
  rig = rigFor();
  serveCalled(rig, true);
  letGiven(rig);
  undo(rig);
  assert.equal(serveOf(rig.match, rig.faults).second, true);
  assert.equal(letGiven(rig).took, 'fault');
  // a double fault taken back comes back with its point
  rig = rigFor();
  serveCalled(rig, true);
  serveCalled(rig, true);
  const doubled = rig.match;
  letGiven(rig);
  u = undo(rig);
  assert.deepEqual(rig.match, doubled);
  assert.deepEqual(u.said, ['Correction.', 'Love–fifteen.'], 'Sam serving, Francisco’s point back');
  assert.equal(serveOf(rig.match, rig.faults).second, false);
  assert.equal(letGiven(rig).took, 'double', 'and the let is about that serve again');
  // a point given after a let is taken back first, then the let
  rig = rigFor();
  letGiven(rig);
  rig.match = give(rig.match, 0, 'tap').match;
  assert.equal(lastLet(rig.match), null);
  assert.equal(undo(rig).was, 'point');
  assert.equal(undo(rig).was, 'let');
  assert.equal(undo(rig).was, null);
});

test('a match from before lets were kept reads as before, and a let is kept with it, never as a point', () => {
  // a match as an older version kept it: no `lets` at all
  const old = JSON.parse(JSON.stringify(give(give(startMatch(singles(), T0), 0, 'tap').match, 0, 'out').match));
  assert.equal(old.lets, undefined);
  assert.deepEqual(letsOf(old), []);
  assert.equal(scoreLine(stateOf(old)), '0–0 · 30–0');
  assert.equal(lastLet(old), null);
  assert.equal(takeBack(old).was, 'point');
  assert.equal(resultOf(old).lets, undefined);
  assert.equal(matchForWatch(old).canUndo, true);
  // a let kept, and read back from a file
  const r = giveLet(old, null, null, 'tap', T0 + 75000);
  const back = JSON.parse(JSON.stringify(r.match));
  assert.equal(scoreLine(stateOf(back)), '0–0 · 30–0', 'the score is the points’ alone');
  assert.equal(back.points.length, 2);
  assert.deepEqual(back.lets, [{ at: 2, t: 75, by: 'tap', second: false }]);
  assert.equal(resultOf(back).points, 2);
  assert.equal(resultOf(back).lets, 1);
  // points given after it keep it
  assert.equal(give(back, 1).match.lets.length, 1);
  // a match that is over takes no let
  let won = startMatch(singles({ format: { ...singles().format, bestOf: 1 } }), T0);
  for (let i = 0; i < 24; i++) won = give(won, 0).match;
  assert.equal(stateOf(won).over, true);
  const none = giveLet(won);
  assert.equal(none.match, won);
  assert.deepEqual(none.said, []);
});

test('the chair says the let in The Tennis Broker voice, and the iPhone voice says it where the recording can’t play', () => {
  const lengths = JSON.parse(read('assets/voice/lengths.json'));
  for (const id of ['letFirst', 'letSecond']) {
    assert.ok(lengths[CHAIR_CLIPS[id]] > 1.5, `${CHAIR_CLIPS[id]} is recorded`);
    const heard = [];
    const voice = new Voice({ say: (text) => heard.push({ say: text }), playClip: (name) => { heard.push({ clip: name }); return true; }, lengths, later: () => 0, cancel: () => {} });
    voice.loaded([CHAIR_CLIPS[id]]);
    voice.chair(id);
    assert.deepEqual(heard, [{ clip: CHAIR_CLIPS[id] }]);
    const bare = new Voice({ say: (text) => heard.push({ say: text }), playClip: () => false, lengths, later: () => 0, cancel: () => {} });
    bare.chair(id);
    assert.deepEqual(heard[heard.length - 1], { say: CHAIR_LINES[id] });
  }
  assert.equal(CHAIR_LINES.letFirst, 'Let. First service.');
  assert.equal(CHAIR_LINES.letSecond, 'Let. Second service.');
  // Calling says the one giveLet chose
  const calling = read('src/screens/Calling.js');
  assert.match(calling, /sayChair\(r\.second \? 'letSecond' : 'letFirst'\)/);
});

// ---------- the umpire ----------

const MOUNT = { lens: 'front', fps: 120, height: 2.6, back: 4, offsetX: 0.3 };
function court() {
  const cam = SIM.makeCamera(MOUNT);
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const marks = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u, v: p.v }; });
  return { cam, cal: { ...calibrateFromCorners(marks, K, 'singles'), refined: true } };
}
function feeder(ump, cam, rand) {
  const out = [];
  const feed = (pt, from, to) => {
    for (let k = Math.ceil(from * MOUNT.fps); k <= Math.floor(to * MOUNT.fps); k++) {
      const t = k / MOUNT.fps;
      const pos = pt ? SIM.ballAt(pt, t) : null;
      const cands = pos ? SIM.detectFrame(cam, pos, SIM.ballAt(pt, t - 1 / MOUNT.fps), rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D })) : [];
      const ev = ump.frame(t, cands);
      if (ev) out.push({ ...ev, pt });
    }
  };
  return { out, feed };
}

test('after a let the umpire looks for the serve again: the replay is judged against its box, not as a rally ball', () => {
  const { cam, cal } = court();
  const at = { server: 'near', side: 'deuce' };
  for (const seed of [3, 5, 8]) {
    const judged = {};
    for (const withLet of [true, false]) {
      const ump = new LiveUmpire(cal, MOUNT.fps, { lines: 'singles' });
      ump.serveFrom({ end: 'near', court: 'deuce' });
      const { out, feed } = feeder(ump, cam, SIM.makeRand(seed));
      // the let: a good serve, caught after its bounce; then the serve again, from the same end, half a second later,
      // the ball never out of sight long enough for a new point (and this time long of the box)
      const p1 = new SIM.Match(seed, { closeProb: 0, lines: 'singles', serveOut: 0 }).next(1, at);
      const bounce = p1.bounces.find((b) => b.kind === 'serve');
      feed(p1, p1.t0, bounce.t + 0.35);
      const first = out.find((e) => e.pt === p1 && e.type === 'call');
      assert.ok(first && first.serve === 'deuce' && !first.out, `seed ${seed}: the let was taken as a good serve`);
      assert.equal(ump.letOpen(), true, 'just after the serve, a let can be given');
      if (withLet) ump.letServe({ second: false });
      const p2 = new SIM.Match(seed + 1, { closeProb: 0, lines: 'singles', serveOut: 1 }).next(bounce.t + 0.85, at);
      feed(p2, p2.t0, p2.end + 0.1);
      const truth = p2.bounces.find((b) => b.kind === 'serve');
      judged[withLet] = out.find((e) => e.pt === p2 && e.type === 'call' && Math.abs(e.tb - truth.t) < 0.06);
      assert.ok(judged[withLet], `seed ${seed}: the replay's bounce was judged`);
      assert.ok(truth.out, 'the replay missed its box');
    }
    // with the let: a serve, against the box the score says, out of it: "Fault"
    assert.equal(judged.true.serve, 'deuce');
    assert.equal(judged.true.out, true);
    // without it the replay was taken for a ball in a rally
    assert.equal(judged.false.serve, undefined);
  }
});

test('a let can be given while a serve is due or a rally has just started, not in the middle of one', () => {
  const { cam, cal } = court();
  const ump = new LiveUmpire(cal, MOUNT.fps, { lines: 'singles' });
  ump.serveFrom({ end: 'near', court: 'deuce' });
  assert.equal(ump.letOpen(), true, 'before anything: a serve is due');
  const { out, feed } = feeder(ump, cam, SIM.makeRand(3));
  // a long rally after a good serve
  const pt = new SIM.Match(3, { closeProb: 0, lines: 'singles', serveOut: 0 }).next(1, { server: 'near', side: 'deuce' });
  const bounce = pt.bounces.find((b) => b.kind === 'serve');
  const end = pt.bounces[pt.bounces.length - 1].t;
  assert.ok(end - bounce.t > ump.p.serve.letWithin + 1, 'a rally longer than the let’s while');
  feed(pt, pt.t0, bounce.t + 1);
  assert.ok(out.some((e) => e.type === 'call' && e.serve));
  assert.equal(ump.letOpen(), true, 'a second after the serve');
  feed(pt, bounce.t + 1 + 1 / MOUNT.fps, bounce.t + ump.p.serve.letWithin + 0.5);
  assert.equal(ump.letOpen(), false, 'in the middle of the rally');
  // the ball gone: the next is a new point's serve
  feed(null, bounce.t + ump.p.serve.letWithin + 0.5 + 1 / MOUNT.fps, pt.end + ump.p.gap + 0.2);
  assert.equal(ump.letOpen(), true, 'once the ball has been away');
  // and after a let, a serve is due again
  ump.letServe({ second: true });
  assert.equal(ump.letOpen(), true);
  assert.equal(ump.point.serveDone, false);
  assert.equal(ump.point.faults, 1, 'the second serve: a fault on it is the point’s second');
});

// ---------- from the phone, the Apple Watch and the second phone ----------

test('a let comes the same way from the phone, the Apple Watch and the second phone', async () => {
  // the same let, whoever gave it: only `by` differs
  const rig = rigFor();
  serveCalled(rig, true);
  serveCalled(rig, false);
  const by = ['tap', 'watch', 'live'].map((b) => giveLet(rig.match, rig.faults, rig.last, b, T0 + 90000));
  for (const r of by) assert.deepEqual({ ...r.match, lets: r.match.lets.map(({ by: _, ...l }) => l) }, { ...by[0].match, lets: by[0].match.lets.map(({ by: _, ...l }) => l) });
  assert.deepEqual(by.map((r) => r.match.lets[0].by), ['tap', 'watch', 'live']);
  // the Watch's command and the second phone's are one command, answered by one handler on the iPhone
  assert.ok(COMMANDS.includes('let'));
  assert.ok(LIVE_COMMANDS.includes('let'));
  const glue = read('src/watch.js');
  assert.match(glue, /map\.let = \(command\) => \{/);
  assert.match(glue, /letServe\(command\.from === 'live' \? 'live' : 'watch'\)/);
  const calling = read('src/screens/Calling.js');
  assert.match(calling, /let: \(by\) => \{[\s\S]*?giveLetNow\(by === 'live' \? 'live' : 'watch'\)/);
  assert.match(calling, /onPress=\{\(\) => giveLetNow\('tap'\)\}/);
  assert.match(read('src/live.js'), /LIVE_COMMANDS\.includes\(c\.action\)/);
  assert.match(read('src/follow.js'), /send\(\{ action: 'let' \}\)/);
  // the Watch app sends it, and reads whether a let can be given and which serve is to come
  const swift = read('targets/watch/WatchLink.swift');
  assert.match(swift, /ask\(\["action": "let"\]/);
  assert.match(swift, /canLet = Plain\.flag\(dict\["canLet"\]\)/);
  assert.match(swift, /second = Plain\.flag\(dict\["second"\]\)/);
  assert.match(read('targets/watch/ScoreView.swift'), /link\.giveLet\(\)[\s\S]*?\.disabled\(!m\.canLet \|\| link\.busy != nil\)/);
  // the server takes it from the second phone and hands it to the fence phone with its next push
  const store = memoryStore();
  const req = (method, body) => new Request('https://line-umpire.netlify.app/api/live', { method, headers: { 'content-type': 'application/json' }, body: body == null ? undefined : JSON.stringify(body) });
  const open = await (await handleCreate({ req: req('POST', {}), store, now: T0 })).json();
  const asked = await handleCommand({ req: req('POST', { id: 'l1', action: 'let' }), store, id: open.id, now: T0 + 100 });
  assert.equal(asked.status, 202);
  const pushReq = new Request(`https://line-umpire.netlify.app/api/live/${open.id}`, { method: 'POST', headers: { authorization: `Bearer ${open.key}`, 'content-type': 'application/json' }, body: JSON.stringify({ session: 'S' }) });
  const pushed = await (await handleSession({ req: pushReq, store, id: open.id, now: T0 + 400 })).json();
  assert.deepEqual(pushed.commands, [{ id: 'l1', action: 'let', age: 300 }]);
});

test('the Watch and the second phone are told which serve is to come and whether a let can be given', () => {
  const rig = rigFor();
  serveCalled(rig, true);
  const w = matchForWatch(rig.match, { second: true, canLet: false });
  assert.deepEqual([w.second, w.canLet], [true, false]);
  assert.deepEqual([matchForWatch(rig.match).second, matchForWatch(rig.match).canLet], [false, true]);
  // the second phone sees its let taken by the count, and Undo knows a let is the latest thing done
  letGiven(rig);
  const live = liveMatch(rig.match, { second: false, canLet: true });
  assert.deepEqual([live.lets, live.letLast, live.canUndo], [1, true, true]);
  // what it shows at once: a let changes no score; Undo then takes the let back
  const guess = predicted(liveMatch(startMatch(singles(), T0), { canLet: true }), { action: 'let' });
  assert.deepEqual([guess.lets, guess.letLast, guess.won], [1, true, '']);
  const undone = predicted(live, { action: 'undo' });
  assert.deepEqual([undone.lets, undone.letLast, undone.won], [0, false, '']);
  // nothing to send while a let can't be given, or from a fence phone without Let (no canLet in its state)
  assert.equal(predicted({ ...live, canLet: false }, { action: 'let' }), null);
  const { canLet, second, lets, letLast, ...older } = live;
  assert.equal(predicted(older, { action: 'let' }), null);
  // a point from the second phone after a let keeps the count
  assert.equal(predicted(live, { action: 'point', player: 0 }).lets, 1);
});
