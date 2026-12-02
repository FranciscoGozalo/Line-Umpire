/* Serves (src/core/umpire.js, geometry.js serveRect, match.js afterCall): the box diagonally opposite the server, told
   from a match's scoreboard or from the ball's way in; "Fault" for a serve out of it, the second serve after a fault,
   and a double fault's point to the receiver; and nothing taken for a serve that wasn't one (the server bouncing the
   ball, a toss caught, a ball sent over to the server). Played on the simulator through the real umpire. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { COURT, FOOT, calibrateFromCorners, cornerPoints, intrinsics, judge, rallyRect, serveRect } from '../src/core/geometry.js';
import { doubtAt, doubtFor, lineCall } from '../src/core/calls.js';
import { closeUp, edgeNearest } from '../src/core/closeup.js';
import { flightInto } from '../src/core/path.js';
import { afterCall, faultOn, give, serveOf, setupOf, startMatch, stateOf, takeBack } from '../src/core/match.js';
import { announce } from '../src/core/score.js';
import { callWords, countsWords, readCall, serveWords, totalsOf, totalsWords } from '../src/core/review.js';
import { LiveUmpire } from '../src/core/umpire.js';
import { callForWatch } from '../src/core/watch.js';
import { runLive } from './helpers/live.mjs';

const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');
const FRONT = { lens: 'front', res: '1080', fps: 120, height: 2.6, back: 5, offsetX: 0.3, closeProb: 0.4, lines: 'singles', refine: true, refinePx: 0.3 };
const T0 = Date.parse('2026-11-30T14:00:00Z');
const singles = (more = {}) => setupOf({ kind: 'singles', players: [['Francisco'], ['Sam']], ...more });

test('the service box: diagonally opposite the server, the centre service line in both, always the singles court', () => {
  const S = COURT.halfS;
  const w = COURT.lw / 2;
  // the phone's end serving from the deuce court (its right, as the phone sees it) goes to the far box on the left
  const nd = serveRect('near', 'deuce');
  assert.deepEqual([nd.x0, nd.x1, nd.y0, nd.y1], [-S, w, 0, COURT.svc]);
  assert.deepEqual(nd.n, { x0: 'sideline', x1: 'centre line', y0: 'net', y1: 'service line' });
  const na = serveRect('near', 'ad');
  assert.deepEqual([na.x0, na.x1, na.y0, na.y1], [-w, S, 0, COURT.svc]);
  // the far end faces the phone: its deuce court is the phone's left, and its serve comes to the near box on the right
  const fd = serveRect('far', 'deuce');
  assert.deepEqual([fd.x0, fd.x1, fd.y0, fd.y1], [-w, S, -COURT.svc, 0]);
  const fa = serveRect('far', 'ad');
  assert.deepEqual([fa.x0, fa.x1, fa.y0, fa.y1], [-S, w, -COURT.svc, 0]);
  // long, wide and over the centre line, by how much; a ball on the centre line is in, in either box
  assert.deepEqual(judge(nd, -2, 5), { margin: FOOT + Math.min(-2 + S, w + 2, 5, COURT.svc - 5), out: false, line: 'service line' });
  const long = judge(nd, -2, COURT.svc + 0.06);
  assert.equal(long.line, 'service line');
  assert.ok(Math.abs(long.margin - (FOOT - 0.06)) < 1e-9);
  const wide = judge(fa, -S - 0.2, -4);
  assert.equal(wide.line, 'sideline');
  assert.ok(Math.abs(wide.margin - (FOOT - 0.2)) < 1e-9);
  const centre = judge(nd, 0.12, 4);
  assert.equal(centre.line, 'centre line');
  assert.ok(Math.abs(centre.margin - (FOOT - (0.12 - w))) < 1e-9);
  assert.equal(judge(nd, 0.02, 4).out, false);
  assert.equal(judge(na, -0.02, 4).out, false);
  // in doubles too the box is the singles court's, and says so
  const dbl = serveRect('near', 'deuce', 'doubles');
  assert.equal(dbl.x0, -S);
  assert.equal(judge(dbl, -S - 0.3, 3).line, 'singles sideline');
  // the box not known: only what the two share. A ball in the other box is never called; out of both, out of either
  const both = serveRect('near', null);
  assert.deepEqual([both.x0, both.x1], [-S, S]);
  assert.ok(!Object.values(both.n).includes('centre line'));
  assert.equal(judge(both, 1.5, 4).out, false);
  assert.equal(judge(both, 1.5, COURT.svc + 0.2).out, judge(na, 1.5, COURT.svc + 0.2).out);
  // the simulator's own boxes (the line-calling mock's) agree, ball for ball
  const rand = SIM.makeRand(4);
  for (let i = 0; i < 400; i++) {
    const server = rand() < 0.5 ? 'near' : 'far';
    const side = rand() < 0.5 ? 'deuce' : 'ad';
    const x = rand.range(-5, 5);
    const y = (server === 'near' ? 1 : -1) * rand.range(0.8, 8);
    const a = judge(serveRect(server, side), x, y);
    const b = SIM.judge(SIM.serveRect(server, side), x, y);
    assert.equal(a.out, b.out, `${server} ${side} at ${x}, ${y}`);
    // (a ball in, nearer the net than any line, is "in by so much from the net" here: the mock never names the net)
    if (a.out) assert.deepEqual([a.line, Math.round(a.margin * 1e9)], [b.line, Math.round(b.margin * 1e9)]);
  }
});

test('in a match: every serve judged against the box the score says, first and second, into each box from both ends', () => {
  const r = runLive({ ...FRONT, match: true, play: { serverX: [0.2, 1.5], preServe: 2, serveOut: 0.25 } }, 60, 41);
  assert.equal(r.serveCalls, r.serveBounces, `${r.serveCalls} of ${r.serveBounces} serves judged`);
  assert.equal(r.wrongBox, 0);
  assert.equal(r.boxes.either, 0);
  assert.ok(r.boxes.deuce >= 15 && r.boxes.ad >= 15, JSON.stringify(r.boxes));
  for (const end of ['near', 'far']) assert.ok(r.serveRows.filter((x) => x.b.server === end).length >= 15, `served from the ${end} end`);
  // second serves: those after a fault on the same point
  const second = r.serveRows.filter((x) => r.serveRows.some((y) => y.b.point === x.b.point && y.b.t < x.b.t));
  assert.ok(second.length >= 3, `${second.length} second serves judged`);
  // faults long, wide and on the centre line, all called; a good serve called a fault now and then at the far service
  // line, where a fast ball's bounce is placed least well along its way (as a rally ball's is at the far baseline)
  const lines = new Set(r.serveRows.filter((x) => x.c.out && -x.c.margin > x.c.doubt).map((x) => x.c.line));
  for (const line of ['service line', 'sideline', 'centre line']) assert.ok(lines.has(line), `a fault on the ${line}`);
  assert.equal(r.faultsMissed, 0);
  assert.ok(r.faults >= 8, `${r.faults} faults`);
  assert.ok(r.falseFaults <= Math.max(1, 0.03 * r.serveCalls), `${r.falseFaults} good serves called Fault`);
  assert.deepEqual(r.notServes, []);
  // the rally is called as before
  assert.ok(r.called >= 0.95 * r.rallyBounces, `called ${r.called} of ${r.rallyBounces}`);
});

test('without a match the box comes from the way in, and is never the wrong one: unsure, the centre line is not judged', () => {
  for (const [lines, serverX, told] of [['singles', [0.2, 1.5], 0.3], ['doubles', [1, 3], 0.85]]) {
    const r = runLive({ ...FRONT, lines, play: { serverX } }, 60, lines === 'singles' ? 7 : 8);
    assert.ok(r.serveCalls >= 0.9 * r.serveBounces, `${lines}: ${r.serveCalls} of ${r.serveBounces} serves judged`);
    assert.equal(r.wrongBox, 0, lines);
    assert.ok(r.boxes.deuce + r.boxes.ad >= told * r.serveCalls, `${lines}: the box told for ${r.boxes.deuce + r.boxes.ad} of ${r.serveCalls}`);
    // with the box not known, no serve is called on the centre line
    assert.ok(r.serveRows.filter((x) => x.c.serve === 'either').every((x) => x.c.line !== 'centre line'));
    assert.ok(r.falseFaults <= Math.max(1, 0.03 * r.serveCalls), `${lines}: ${r.falseFaults} good serves called Fault`);
    assert.deepEqual(r.notServes, []);
  }
});

test('the server bouncing the ball, a toss caught, a ball sent over: never taken for the serve, never called', () => {
  for (const match of [true, false]) {
    const r = runLive({ ...FRONT, match, play: { serverX: [0.2, 1.5], preServe: 2, retoss: true, feed: true } }, 40, 19);
    assert.equal(r.callsOn('hand'), 0, 'a ball bounced by hand is never judged');
    assert.equal(r.callsOn('feed'), 0, 'a ball sent to the server is never judged');
    assert.deepEqual(r.notServes, []);
    // the server's bounces are told by the phone's own baseline, where a ball's speed across the court is measured well
    const hand = r.before('hand');
    assert.ok(hand.filter((why) => why === 'bounced before serving').length >= 0.4 * hand.length, JSON.stringify(hand.slice(0, 5)));
    // and the serve after them is judged: every one in a match, nearly every one without
    assert.ok(r.serveCalls >= (match ? 1 : 0.85) * r.serveBounces, `${match ? 'match' : 'no match'}: ${r.serveCalls} of ${r.serveBounces}`);
    if (match) assert.ok(r.before('feed').every((why) => /^before the serve/.test(why) || /no net crossing/.test(why)), JSON.stringify(r.before('feed')));
  }
});

test('a second serve after a fault is a serve, even with the ball never out of sight between them', () => {
  const r = runLive({ ...FRONT, play: { preServe: 2, faultGap: 0.8, serveOut: 0.5 } }, 40, 23);
  const second = r.serveRows.filter((x) => r.serveRows.some((y) => y.b.point === x.b.point && y.b.t < x.b.t));
  assert.ok(second.length >= 8, `${second.length} second serves judged`);
  assert.ok(r.serveCalls >= 0.95 * r.serveBounces, `${r.serveCalls} of ${r.serveBounces}`);
  assert.equal(r.wrongBox, 0);
  assert.deepEqual(r.notServes, []);
});

test('the serve about to be made, a fault, and a double fault’s point to the receiver', () => {
  let m = startMatch(singles({ server: 1, near: 0 }), T0);
  // Sam serves first, from the far end, from the deuce court
  assert.deepEqual(serveOf(m), { server: 1, receiver: 0, end: 'far', court: 'deuce', second: false });
  // a first fault: no point, and the next serve is the second
  let r = afterCall(m, null, { serve: true, said: true, half: 'near' });
  assert.deepEqual([r.to, r.second], [null, false]);
  assert.equal(serveOf(m, r.faults).second, true);
  // the second: a double fault, the point to the receiver
  const r2 = afterCall(m, r.faults, { serve: true, said: true, half: 'near' });
  assert.deepEqual([r2.to, r2.by, r2.second, r2.faults], [0, 'fault', true, null]);
  m = give(m, r2.to, r2.by, T0 + 30000).match;
  assert.equal(m.points[0].by, 'fault');
  assert.deepEqual(serveOf(m), { server: 1, receiver: 0, end: 'far', court: 'ad', second: false });
  // a muted Fault (or one too close to call) counts for nothing
  r = afterCall(m, null, { serve: true, said: false, half: 'near' });
  assert.deepEqual([r.to, r.faults], [null, null]);
  // a point given or taken back between them starts the next serve afresh
  r = afterCall(m, null, { serve: true, said: true, half: 'near' });
  assert.equal(serveOf(give(m, 1, 'tap').match, r.faults).second, false);
  assert.equal(serveOf(takeBack(m).match, r.faults).second, false);
  // points from calls off: a double fault gives nothing, and the next serve is a first serve
  const off = startMatch(singles({ server: 1, fromOuts: false }), T0);
  const f1 = afterCall(off, null, { serve: true, said: true, half: 'near' });
  const f2 = afterCall(off, f1.faults, { serve: true, said: true, half: 'near' });
  assert.deepEqual([f2.to, f2.faults], [null, null]);
  // an Out in a rally gives the point to the side at that end (Francisco, at the phone's end), as ever
  assert.deepEqual(afterCall(m, null, { serve: false, said: true, half: 'near' }), { faults: null, to: 0, by: 'out', second: false });
  // a match won takes nothing
  const won = { ...m, points: Array.from({ length: 48 }, () => ({ to: 0, by: 'tap', t: 1 })) };
  assert.equal(stateOf(won).over, true);
  assert.equal(serveOf(won), null);
  assert.deepEqual(faultOn(won), { faults: null, double: false, to: null });
});

test('double faults in a match, through the real umpire: Fault, Fault, and the point to the receiver, scored as it goes', () => {
  const mount = { lens: 'front', fps: 120, height: 2.6, back: 4, offsetX: 0.3 };
  const rand = SIM.makeRand(29);
  const cam = SIM.makeCamera(mount);
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const marks = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u, v: p.v }; });
  const cal = { ...calibrateFromCorners(marks, K, 'singles'), refined: true };
  const ump = new LiveUmpire(cal, mount.fps, { lines: 'singles' });
  // every serve aimed out: each point a double fault, unless a serve lands too close to call (then it is good)
  const play = new SIM.Match(31, { closeProb: 0, lines: 'singles', serveOut: 1, preServe: 1 });
  let m = startMatch(singles({ server: 0, near: 1 }), T0);
  let faults = null;
  const said = [];
  let t0 = 1;
  for (let i = 0; i < 16; i++) {
    const at = serveOf(m, faults);
    // as Calling tells it: where the serve comes from, from the scoreboard
    ump.serveFrom(at);
    const pt = play.next(t0, { server: at.end, side: at.court });
    for (let k = Math.ceil(pt.t0 * mount.fps); k <= Math.floor((pt.end + 0.1) * mount.fps); k++) {
      const t = k / mount.fps;
      const cands = SIM.detectFrame(cam, SIM.ballAt(pt, t), SIM.ballAt(pt, t - 1 / mount.fps), rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D }));
      const ev = ump.frame(t, cands);
      if (!ev || ev.type !== 'call') continue;
      assert.ok(ev.serve === 'deuce' || ev.serve === 'ad', 'every call a serve, against its box');
      assert.equal(ev.serve, at.court);
      const call = lineCall(ev, { serve: true, doubt: ev.doubt });
      if (call) { assert.equal(call.id, 'fault'); said.push(call.words); }
      // as Calling does it
      const receiver = serveOf(m).receiver;
      const r = afterCall(m, faults, { serve: true, said: !!(call && call.said), half: ev.half });
      faults = r.faults;
      if (r.to != null) {
        assert.equal(r.to, receiver);
        const g = give(m, r.to, r.by);
        m = g.match;
        // the chair announces the score, as after any point: never "Double fault"
        assert.deepEqual(g.said, announce(g.state, g.events));
        assert.ok(!g.said.some((w) => /fault|second service/i.test(w)), g.said.join(' '));
      }
    }
    t0 = pt.end + 2.4;
  }
  assert.ok(m.points.length >= 10, `${m.points.length} double faults`);
  assert.ok(m.points.every((p) => p.by === 'fault'));
  // each point went to the side that was receiving it
  let s = startMatch(m.setup, T0);
  for (const p of m.points) {
    assert.equal(p.to, 1 - serveOf(s).server);
    s = give(s, p.to, p.by).match;
  }
  assert.ok(said.length >= 2 * m.points.length && said.every((w) => w === 'Fault'));
});

test('a serve kept as Calling keeps it reads back as a fault against its box, on the iPhone and on the Watch', () => {
  // a serve from the far end's deuce court, 4.2 cm long of the near box's service line
  const y = -(COURT.svc + FOOT + 0.042);
  const j = judge(serveRect('far', 'deuce'), 2.1, y);
  const kept = { t: 3.5, bounce: 3.46, x: 2.1, y, half: 'near', out: j.out, margin: Math.round(j.margin * 1000) / 1000, line: j.line, called: 'fault', doubt: 0.016, serve: 'deuce', from: 'match', second: true };
  const c = readCall(kept, 4);
  assert.deepEqual([c.verdict, c.name, c.serve, c.second, c.line], ['out', 'Fault', 'deuce', true, 'service line']);
  assert.deepEqual([c.box.x0, c.box.x1, c.box.y0, c.box.y1], [-COURT.lw / 2, COURT.halfS, -COURT.svc, 0]);
  assert.equal(callWords(c), 'Fault by 4.2 cm · service line');
  assert.equal(serveWords(c), 'Second serve · deuce court');
  assert.equal(serveWords(readCall({ ...kept, serve: 'either', second: false }, 4)), 'Serve · box not known');
  assert.equal(readCall({ ...kept, called: 'fault, muted' }, 4).muted, true);
  // the totals keep faults apart from the rally's outs
  const rally = readCall({ x: 0, y: 12, half: 'far', out: true, margin: -0.1, line: 'baseline', called: 'out' }, 5);
  assert.equal(countsWords(totalsOf([c, rally])), '2 calls · 1 out · 1 fault');
  assert.equal(totalsWords(totalsOf([c, rally])), '2 calls · 1 out · 1 fault · 0 too close');
  assert.equal(totalsWords(totalsOf([rally])), '1 call · 1 out · 0 too close to call');
  // close up: measured against the service line, the gap the call's own
  const close = closeUp(c);
  assert.deepEqual(close.n.map((v) => Math.round(v * 1e9) / 1e9), [0, -1]);
  assert.ok(Math.abs(close.foot[1] + COURT.svc) < 1e-9);
  assert.ok(Math.abs(close.gap - 0.042) < 1e-9);
  // the Watch: an "out" by the service line, which a Watch from before serves were called shows as it is, with the box
  const w = callForWatch(c);
  assert.deepEqual([w.verdict, w.line, w.serve], ['out', 'service line', 'deuce']);
  assert.deepEqual(w.box, [-0.025, COURT.halfS, -COURT.svc, 0]);
  // from the umpire's own event, the box is worked out from where it landed
  assert.deepEqual(callForWatch({ ...kept, verdict: undefined, close: false }).box, w.box);
  // a rally call has neither
  assert.equal(callForWatch(rally).serve, undefined);
});

test('serves and rally balls alike are judged with the doubt grown by their speed across the line', () => {
  // played through the real umpire as in a match; each call's doubt worked out again from what the umpire had then
  const mount = { lens: 'front', fps: 120, height: 2.6, back: 5, offsetX: 0.3 };
  const rand = SIM.makeRand(43);
  const cam = SIM.makeCamera(mount);
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const marks = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u, v: p.v }; });
  const cal = { ...calibrateFromCorners(marks, K, 'singles'), refined: true };
  const ump = new LiveUmpire(cal, mount.fps, { lines: 'singles' });
  const play = new SIM.Match(47, { closeProb: 0.4, lines: 'singles' });
  const seen = { serve: [], rally: [] };
  let t0 = 1;
  for (let i = 0; i < 30; i++) {
    const pt = play.next(t0);
    ump.serveFrom({ end: pt.server, court: pt.side });
    for (let k = Math.ceil(pt.t0 * mount.fps); k <= Math.floor((pt.end + 0.1) * mount.fps); k++) {
      const t = k / mount.fps;
      const cands = SIM.detectFrame(cam, SIM.ballAt(pt, t), SIM.ballAt(pt, t - 1 / mount.fps), rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D }));
      const ev = ump.frame(t, cands);
      if (!ev || ev.type !== 'call') continue;
      // the way in over the last quarter second, a serve's as a rally ball's, and the line it was judged against
      const f = flightInto(cal, ump.pts, ev);
      const rect = ev.serve ? serveRect(ev.half === 'far' ? 'near' : 'far', ev.serve, 'singles') : rallyRect(ev.half === 'far' ? 'near' : 'far', 'singles');
      const want = doubtFor(cal, ev.x, ev.y, { v: f ? f.v : null, n: edgeNearest(rect, ev.x, ev.y).n, fps: mount.fps });
      assert.ok(Math.abs(ev.doubt - want.doubt) < 1e-12, `${ev.doubt} and ${want.doubt}`);
      assert.equal(ev.doubtSpeed, want.speed == null ? undefined : want.speed);
      assert.ok(ev.doubt >= doubtAt(cal, ev.x, ev.y));
      // a serve is a fault, and a rally ball out, only when out by more than that doubt
      const call = lineCall(ev, { serve: !!ev.serve, doubt: ev.doubt });
      if (call) assert.equal(call.said, -ev.margin > ev.doubt);
      seen[ev.serve ? 'serve' : 'rally'].push(ev);
    }
    t0 = pt.end + 2.4;
  }
  for (const kind of ['serve', 'rally']) {
    const calls = seen[kind];
    assert.ok(calls.length >= 20, `${calls.length} ${kind} calls`);
    // the speed was known for nearly every one, and grew the doubt where the ball came across the line
    assert.ok(calls.filter((c) => c.doubtSpeed != null).length >= 0.9 * calls.length);
    const across = calls.filter((c) => /baseline|service line/.test(c.line) && c.doubtSpeed != null);
    const along = calls.filter((c) => /sideline|centre line/.test(c.line) && c.doubtSpeed != null);
    const mean = (a) => a.reduce((x, c) => x + c.doubtSpeed, 0) / a.length;
    assert.ok(across.length && along.length && mean(across) > 4 * mean(along), `${kind}: ${mean(across)} across a baseline or service line, ${mean(along)} across a sideline`);
  }
  // with the strength 0 the doubt is the spot's alone, as it was before 30 November 2026
  const flat = runLive({ ...FRONT, match: true }, 12, 3, { speedDoubt: 0 });
  assert.ok(flat.rows.length >= 30);
  for (const { c } of flat.rows) {
    assert.ok(Math.abs(c.doubt - doubtAt(flat.cal, c.x, c.y)) < 1e-12);
    assert.ok(c.doubtSpeed == null || c.doubtSpeed === 0);
  }
});

/* A serve with no pause before it (2 December 2026). On Francisco's clips the ball was in sight between points (sent
   back to the server, bounced, picked up), the umpire never saw the ball away for long enough to start a new point, and
   a serve a metre long was judged as a rally ball, in. In a match the scoreboard says when a point is over: the next
   bounce across the net is the serve, as after a let. */
test('in a match, the serve after a point given is judged even when the ball was never away', () => {
  // the next point's ball in sight 0.6 s after the last one went: never away the 1.5 s that starts a point by itself
  for (const play of [{ serverX: [0.2, 1.5] }, { serverX: [0.2, 1.5], preServe: 2, feed: true }]) {
    const r = runLive({ ...FRONT, match: true, rest: 0.6, play }, 50, 29);
    const what = JSON.stringify(play);
    assert.ok(r.serveCalls >= 0.95 * r.serveBounces, `${what}: ${r.serveCalls} of ${r.serveBounces} serves judged`);
    assert.equal(r.wrongBox, 0);
    assert.deepEqual(r.notServes, []);
    assert.equal(r.rows.filter((x) => x.c.serve && x.b.kind === 'shot').length, 0, `${what}: a rally ball judged as a serve`);
    assert.equal(r.callsOn('feed'), 0, `${what}: a ball sent to the server judged`);
    assert.ok(r.faultsMissed <= 2, `${what}: ${r.faultsMissed} faults missed`);
    assert.ok(r.called >= 0.95 * r.rallyBounces, `${what}: called ${r.called} of ${r.rallyBounces}`);
  }
  // without a match nothing says the point is over: a serve with no pause and no bounce by hand before it is still
  // judged as a rally ball, and no rally ball as a serve
  const r = runLive({ ...FRONT, rest: 0.6, play: { serverX: [0.2, 1.5] } }, 50, 29);
  assert.ok(r.serveCalls <= 0.3 * r.serveBounces, `${r.serveCalls} of ${r.serveBounces}`);
  assert.equal(r.rows.filter((x) => x.c.serve && x.b.kind === 'shot').length, 0);
});

test('a point given is the point that was played up to the frames already seen, and the next serve after them', () => {
  const rand = SIM.makeRand(3);
  const cam = SIM.makeCamera(FRONT);
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const corners = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u + rand.gauss(), v: p.v + rand.gauss() }; });
  const ump = new LiveUmpire(calibrateFromCorners(corners, K, 'singles'), 120, { lines: 'singles' });
  ump.serveFrom({ end: 'far', court: 'deuce', point: 3 });
  ump.frame(1, []);
  ump.point.serveDone = true;
  // the same point again (a fault, the match changed some other way): nothing
  ump.serveFrom({ end: 'far', court: 'ad', point: 3 });
  ump.frame(1.01, []);
  assert.equal(ump.point.serveDone, true);
  // a point given: not for the frames already seen, still to be followed; from the next one on, the serve is due
  ump.serveFrom({ end: 'near', court: 'deuce', point: 4 });
  assert.equal(ump.point.serveDone, true);
  ump.frame(1.02, []);
  assert.deepEqual([ump.point.serveDone, ump.point.server, ump.point.faults], [false, 'near', 0]);
  // taken back too
  ump.point.serveDone = true;
  ump.serveFrom({ end: 'far', court: 'ad', point: 3 });
  ump.frame(1.03, []);
  assert.deepEqual([ump.point.serveDone, ump.point.server], [false, 'far']);
  // no match: nothing
  ump.point.serveDone = true;
  ump.serveFrom(null);
  ump.frame(1.04, []);
  assert.equal(ump.point.serveDone, true);
});

test('without a match, the box from where the server bounced the ball, where the way in can\'t tell it', () => {
  // singles servers stand near the centre mark, where the way in followed back can't tell the box (sure, 1 m)
  const r = runLive({ ...FRONT, play: { serverX: [0.2, 1.5], preServe: 2 } }, 60, 23);
  assert.ok(r.serveCalls >= 0.95 * r.serveBounces, `${r.serveCalls} of ${r.serveBounces}`);
  assert.equal(r.wrongBox, 0);
  const told = r.boxes.deuce + r.boxes.ad;
  assert.ok(told >= 0.85 * r.serveCalls, `the box told for ${told} of ${r.serveCalls}`);
  assert.ok(r.serveRows.filter((x) => x.c.from === 'server').length >= 0.3 * r.serveCalls);
  // mostly at the phone's end, where a bounce by hand is told well (and never the wrong box: above)
  const fromServer = r.serveRows.filter((x) => x.c.from === 'server');
  assert.ok(fromServer.filter((x) => x.b.server === 'near').length >= 0.8 * fromServer.length);
  assert.deepEqual(r.notServes, []);
  assert.equal(r.faultsMissed, 0);
});
