/* Looking back over a session (src/core/review.js): a calls file as calling keeps it, read back for the screen. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { COURT, calibrateFromCorners, cornerPoints, intrinsics, judge, rallyRect, serveRect } from '../src/core/geometry.js';
import { LiveUmpire } from '../src/core/umpire.js';
import { doubtAt, lineCall } from '../src/core/calls.js';
import {
  LABEL, PLAN_SHAPE, callDetail, callSpoken, callWords, clockWords, countsWords, courtLines, dayWords, distance, fitPlan, judgedCalls, lookBack,
  nearestShown, phoneLabelTop, placeOf, planFor, sessionWords, shownAt, shownCalls, stampOf, stepFrom, totalsOf, totalsWords,
} from '../src/core/review.js';

const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');
const CALLING = readFileSync(new URL('../src/screens/Calling.js', import.meta.url), 'utf8');
const MOUNT = { lens: 'front', fps: 120, height: 2.6, back: 4, offsetX: 0.3 };

/* A session of simulated play through the real umpire, kept as Calling keeps one (its frames listener and its
   saveNotes, line for line), then written out and read back as a file is. */
function playedSession({ seed = 5, points = 40, lines = 'singles', mutedFrom = Infinity } = {}) {
  const rand = SIM.makeRand(seed);
  const cam = SIM.makeCamera(MOUNT);
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const marks = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u, v: p.v }; });
  const cal = { ...calibrateFromCorners(marks, K, 'singles'), refined: true };
  const ump = new LiveUmpire(cal, MOUNT.fps, { lines });
  const match = new SIM.Match(seed + 7, { closeProb: 0.6, lines });
  const events = [];
  const r3 = (v) => Math.round(v * 1000) / 1000;
  let t0 = 1;
  for (let i = 0; i < points; i++) {
    const pt = match.next(t0);
    for (let k = Math.ceil(pt.t0 * MOUNT.fps); k <= Math.floor((pt.end + 0.1) * MOUNT.fps); k++) {
      const t = k / MOUNT.fps;
      const cands = SIM.detectFrame(cam, SIM.ballAt(pt, t), SIM.ballAt(pt, t - 1 / MOUNT.fps), rand, 0.01).map((c) => ({ u: c.u, v: c.v, d: c.D }));
      const ev = ump.frame(t, cands);
      if (!ev) continue;
      const note = { t: r3(ev.t), bounce: r3(ev.tb), x: r3(ev.x), y: r3(ev.y), half: ev.half };
      if (ev.type === 'call') {
        // a serve judged against its box, with the doubt the umpire used, as Calling keeps it
        const serve = !!ev.serve;
        const call = lineCall(ev, { serve, doubt: serve ? ev.doubt : doubtAt(cal, ev.x, ev.y) });
        const close = !!(call && !call.said);
        const said = !!(call && call.said) && i < mutedFrom;
        events.push({ ...note, out: ev.out, margin: r3(ev.margin), line: ev.line, called: close ? 'too close' : ev.out ? (said ? (serve ? 'fault' : 'out') : (serve ? 'fault, muted' : 'out, muted')) : 'in', ...(serve ? { serve: ev.serve } : null) });
      } else {
        events.push({ ...note, notCalled: ev.why });
      }
    }
    t0 = pt.end + 2.4;
  }
  const file = {
    app: 'Line Umpire test',
    started: '2026-11-28T14:05:09.000Z',
    ended: '2026-11-28T15:12:40.000Z',
    camera: { position: 'front', fps: MOUNT.fps, width: cam.W, height: cam.H, fovDegrees: cam.hfov },
    lines,
    calibration: { H: cal.H, K: cal.K, height: cal.height, offMiddle: cal.x, fenceBehindBaseline: cal.back, refined: true, crossingsFound: 12 },
    events,
    letGo: ump.letGo,
  };
  return { cam, file: JSON.parse(JSON.stringify(file)) };
}

test('distances read as the Calling screen writes them', () => {
  assert.equal(distance(-0.042), '4.2 cm');
  assert.equal(distance(0.31), '31 cm');
  assert.equal(distance(0.008), '0.8 cm');
  assert.equal(distance(1.2), '1.2 m');
  // Calling's own, read from its source: the two must never drift apart
  const own = /const cm = \(m\) => \{.*\};/.exec(CALLING);
  assert.ok(own, 'Calling still has its cm');
  const cm = new Function(`${own[0]} return cm;`)();
  for (let m = -3; m <= 3; m += 0.0007) assert.equal(distance(m), cm(m), `at ${m}`);
});

test('every word Calling keeps for a judged bounce has its verdict', () => {
  const line = CALLING.split('\n').find((l) => l.includes('called:'));
  assert.ok(line, 'Calling still keeps `called`');
  const words = [...line.slice(line.indexOf('called:')).matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(words.sort(), ['fault', 'fault, muted', 'in', 'out', 'out, muted', 'too close']);
  const verdicts = words.map((called) => judgedCalls({ events: [{ called, out: called === 'in', margin: 0.1 }] })[0].verdict);
  // `out` is set the wrong way round above, so each verdict here came from the word, not from what was measured
  assert.deepEqual(verdicts, ['out', 'out', 'in', 'out', 'out', 'close']);
});

test('a session played through the umpire reads back: the judged bounces, in order, where they landed', () => {
  const { file } = playedSession();
  const judged = file.events.filter((e) => e.called);
  assert.ok(file.events.length > judged.length, 'the file also holds bounces that were not judged');
  const calls = judgedCalls(file);
  assert.equal(calls.length, judged.length);
  assert.ok(calls.length >= 20, `${calls.length} calls`);
  calls.forEach((c, i) => {
    const e = judged[i];
    assert.equal(c.n, i + 1);
    assert.equal(c.x, e.x);
    assert.equal(c.y, e.y);
    assert.equal(c.margin, e.margin);
    assert.equal(c.line, e.line);
    assert.equal(c.half, e.half);
    assert.equal(c.by, distance(e.margin));
    assert.equal(c.verdict, e.called === 'too close' ? 'close' : e.called === 'in' ? 'in' : 'out');
    // where it landed and what was decided agree with the court's own rule (to the millimetre the file keeps): a
    // serve's box, or the half a rally ball landed in
    assert.equal(c.serve, e.serve || null);
    const j = judge(c.serve ? serveRect(c.half === 'far' ? 'near' : 'far', c.serve === 'either' ? null : c.serve, file.lines) : rallyRect(c.half === 'far' ? 'near' : 'far', file.lines), c.x, c.y);
    assert.ok(Math.abs(j.margin - c.margin) < 0.002, `call ${c.n}: ${j.margin} against ${c.margin}`);
    assert.equal(j.line, c.line);
    if (c.verdict === 'in') assert.ok(c.margin >= 0);
    else assert.ok(c.margin < 0);
  });
  const totals = totalsOf(calls);
  assert.equal(totals.calls, calls.length);
  assert.equal(totals.in + totals.out + totals.close, calls.length);
  assert.ok(totals.out >= 3 && totals.in >= 10 && totals.close >= 1, JSON.stringify(totals));
  // a ball too close to call was measured out, by a little
  for (const c of calls.filter((k) => k.verdict === 'close')) assert.ok(c.margin < 0 && c.margin >= -0.15);
});

test('a call that was muted is still an out', () => {
  const { file } = playedSession({ mutedFrom: 0 });
  const calls = judgedCalls(file);
  const outs = calls.filter((c) => c.verdict === 'out');
  assert.ok(outs.length >= 3);
  assert.ok(outs.every((c) => c.muted && c.name === (c.serve ? 'Fault' : 'Out')));
  assert.equal(totalsOf(calls).out, outs.length);
});

test('the words for a call', () => {
  const [out, inn, close] = judgedCalls({ events: [
    { x: 1.9, y: 11.942, half: 'far', out: true, margin: -0.042, line: 'baseline', called: 'out' },
    { x: -3.8, y: -4, half: 'near', out: false, margin: 0.31, line: 'sideline', called: 'in' },
    { x: 4.151, y: 6, half: 'far', out: true, margin: -0.021, line: 'sideline', called: 'too close' },
  ] });
  assert.equal(callWords(out), 'Out by 4.2 cm · baseline');
  assert.equal(callWords(inn), 'In by 31 cm · sideline');
  assert.equal(callWords(close), 'Too close to call · 2.1 cm out · sideline');
  assert.equal(callDetail(out), '4.2 cm · baseline');
  assert.equal(close.name, 'Too close');
  assert.equal(callSpoken(out), 'Out by 4.2 cm, baseline, far half');
  assert.equal(callSpoken(close), 'Too close to call: 2.1 cm out, sideline, far half');
  // these are Calling's own words for the call it holds on screen, its verdict read from its source: "Out", "In",
  // and for a serve out of its box "Fault", as readCall names them
  assert.ok(CALLING.includes('`Too close to call · ${cm(last.margin)} out · ${last.line}`'));
  assert.ok(CALLING.includes('`${verdict(last)} by ${cm(last.margin)} · ${last.line}'));
  const own = /const verdict = \(c\) => .*;/.exec(CALLING);
  assert.ok(own, 'Calling still has its verdict');
  const verdict = new Function(`${own[0]} return verdict;`)();
  assert.deepEqual([verdict({ out: true }), verdict({ out: false }), verdict({ out: true, serve: 'deuce' }), verdict({ out: true, close: true })], ['Out', 'In', 'Fault', 'Close']);
});

test('no time of day is made up for a call', () => {
  // `t` and `bounce` are the camera's clock, which the file never ties to the wall clock: the order is all there is
  const { file } = playedSession({ points: 12 });
  for (const c of judgedCalls(file)) assert.deepEqual(Object.keys(c).filter((k) => /time|clock|when|^t$|^at$/.test(k)), []);
});

test('what is not a session’s calls is read as none', () => {
  for (const file of [null, undefined, 7, 'x', [], {}, { events: 'none' }, { events: [null, 3, {}, { note: 'kept from an address' }, { notCalled: 'serve', x: 1, y: 2 }] }]) {
    assert.deepEqual(judgedCalls(file), []);
    const s = lookBack(file, 'calls-2026-11-28T16-41-07Z.json');
    assert.equal(s.totals.calls, 0);
    assert.equal(s.lines, 'singles');
    assert.equal(s.started, Date.UTC(2026, 10, 28, 16, 41, 7));
  }
  // a judged bounce with nothing else kept is still a call, just not one that can be drawn
  const [bare] = judgedCalls({ events: [{ called: 'in' }] });
  assert.deepEqual({ x: bare.x, y: bare.y, by: bare.by, line: bare.line, half: bare.half }, { x: null, y: null, by: null, line: null, half: null });
  assert.equal(callWords(bare), 'In');
  assert.equal(callDetail(bare), '');
  assert.deepEqual(planFor([bare]), planFor([]));
});

test('a session’s day, time and totals in words', () => {
  // on this machine’s own clock, as the iPhone shows its own
  const started = new Date(2026, 10, 28, 14, 5, 9);
  const { file } = playedSession({ points: 12, lines: 'doubles' });
  const s = lookBack({ ...file, started: started.toISOString() }, 'calls-2026-11-28T15-12-40Z.json');
  assert.equal(s.started, started.getTime());
  assert.equal(s.ended, Date.parse('2026-11-28T15:12:40.000Z'));
  assert.equal(s.lines, 'doubles');
  const sameDay = new Date(2026, 10, 28, 21, 0).getTime();
  const nextDay = new Date(2026, 10, 29, 9, 0).getTime();
  const nextYear = new Date(2027, 0, 2, 9, 0).getTime();
  assert.equal(dayWords(s.started, sameDay), 'Today');
  assert.equal(dayWords(s.started, nextDay), 'Sat 28 Nov');
  assert.equal(dayWords(s.started, nextYear), 'Sat 28 Nov 2026');
  assert.equal(clockWords(s.started), '14:05');
  const w = sessionWords(s, nextDay);
  assert.equal(w.title, 'Sat 28 Nov, 14:05');
  assert.equal(w.detail, '14:05 · Doubles');
  assert.equal(w.counts, countsWords(s.totals));
  assert.equal(sessionWords(s, sameDay).title, 'Today, 14:05');
  assert.equal(countsWords({ calls: 38, in: 26, out: 9, close: 3 }), '38 calls · 9 out');
  assert.equal(totalsWords({ calls: 38, in: 26, out: 9, close: 3 }), '38 calls · 9 out · 3 too close to call');
  assert.equal(totalsWords({ calls: 1, in: 1, out: 0, close: 0 }), '1 call · 0 out · 0 too close to call');
  assert.equal(countsWords({ calls: 0, in: 0, out: 0, close: 0 }), 'No calls');
  assert.equal(totalsWords({ calls: 0, in: 0, out: 0, close: 0 }), 'No calls were judged');
  // a file's name is when calling stopped, in UTC; without a Z it is this clock's own
  assert.equal(stampOf('calls-2026-11-28T16-41-07Z.json'), Date.UTC(2026, 10, 28, 16, 41, 7));
  assert.equal(stampOf('clip-2026-11-28T17-04-11.mov'), new Date(2026, 10, 28, 17, 4, 11).getTime());
  assert.equal(stampOf('calls.json'), null);
  assert.equal(sessionWords(lookBack({}, 'calls.json')).title, 'A session');
});

test('stepping through the calls, all of them or only some', () => {
  const calls = judgedCalls({ events: ['in', 'out', 'in', 'too close', 'out', 'in', 'out, muted'].map((called) => ({ called, margin: 0.1 })) });
  assert.equal(shownCalls(calls, 'all').length, 7);
  const outs = shownCalls(calls, 'out');
  assert.deepEqual(outs.map((c) => c.n), [2, 5, 7]);
  assert.deepEqual(shownCalls(calls, 'close').map((c) => c.n), [4]);
  assert.equal(stepFrom(calls, 1, -1), null);
  assert.equal(stepFrom(calls, 1, 1), 2);
  assert.equal(stepFrom(calls, 7, 1), null);
  assert.equal(stepFrom(outs, 2, 1), 5);
  assert.equal(stepFrom(outs, 5, -1), 2);
  assert.equal(stepFrom(outs, 3, 1), null);
  // a call that is no longer shown gives way to the next shown, else the last; nothing chosen yet: the first
  assert.equal(nearestShown(outs, 3), 5);
  assert.equal(nearestShown(outs, 2), 2);
  assert.equal(nearestShown(shownCalls(calls, 'close'), 6), 4);
  assert.equal(nearestShown(outs, null), 2);
  assert.equal(nearestShown([], 3), null);
  // along the session: the first call at one end, the last at the other
  assert.equal(placeOf(1, 7), 0);
  assert.equal(placeOf(7, 7), 1);
  assert.equal(placeOf(4, 7), 0.5);
  assert.equal(placeOf(1, 1), 0);
  assert.equal(shownAt(calls, 7, 0.52), 4);
  assert.equal(shownAt(outs, 7, 0), 2);
  assert.equal(shownAt(outs, 7, 0.6), 5);
  assert.equal(shownAt(outs, 7, 1), 7);
  assert.equal(shownAt([], 7, 0.5), null);
});

test('the phone’s end is the near one, on the plan’s left, with its right at the plan’s foot', () => {
  // the simulated phone stands behind the baseline where y is negative, and that is the half the umpire calls near
  const { cam, file } = playedSession({ points: 12 });
  assert.ok(cam.C[1] < -COURT.halfL);
  for (const c of judgedCalls(file)) assert.equal(c.half, c.y > 0 ? 'far' : 'near');
  const plan = planFor([]);
  assert.ok(plan.phone.y < -COURT.halfL && plan.phone.y > plan.y0);
  const fit = fitPlan(plan, 546, 546 * PLAN_SHAPE);
  const phone = fit.at(plan.phone.x, plan.phone.y);
  const near = fit.at(0, -COURT.halfL);
  const far = fit.at(0, COURT.halfL);
  assert.ok(phone.x < near.x && near.x < far.x, 'phone, near baseline, far baseline: left to right');
  assert.equal(phone.y, near.y);
  assert.equal(near.y, far.y);
  // the phone's right (+x) is further down the plan than its left
  assert.ok(fit.at(COURT.halfS, 0).y > fit.at(-COURT.halfS, 0).y);
  // the usual plan fills its box exactly, and a metre is as long across as along
  assert.ok(Math.abs(fit.at(plan.x1, plan.y1).x - 546) < 1e-6 && Math.abs(fit.at(plan.x1, plan.y1).y - 546 * PLAN_SHAPE) < 1e-6);
  assert.ok(Math.abs((far.x - near.x) / (2 * COURT.halfL) - fit.k) < 1e-9);
  assert.ok(Math.abs((fit.at(1, 0).y - fit.at(0, 0).y) - fit.k) < 1e-9);
});

test('the plan holds every ball the umpire judges', () => {
  const usual = planFor([]);
  const { file } = playedSession();
  // a ball as far off the court as the umpire will judge, at each corner, widens the plan to hold it
  const widest = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => ({ x: sx * (COURT.halfD + 2.5), y: sy * (COURT.halfL + 2.5) })));
  const plan = planFor([...judgedCalls(file), ...widest]);
  for (const c of [...judgedCalls(file), ...widest]) {
    assert.ok(c.x > plan.x0 && c.x < plan.x1 && c.y > plan.y0 && c.y < plan.y1, `${c.x}, ${c.y}`);
  }
  assert.ok(plan.x1 > usual.x1);
  assert.deepEqual([plan.y0, plan.y1], [usual.y0, usual.y1]);
  // fitted in the same box it is drawn smaller, still whole and in the middle
  const box = { w: 546, h: 546 * PLAN_SHAPE };
  const fit = fitPlan(plan, box.w, box.h);
  assert.ok(fit.k < fitPlan(usual, box.w, box.h).k);
  const a = fit.at(plan.x0, plan.y0);
  const b = fit.at(plan.x1, plan.y1);
  assert.ok(a.x >= -1e-9 && a.y >= -1e-9 && b.x <= box.w + 1e-9 && b.y <= box.h + 1e-9);
  assert.ok(Math.abs(a.x - (box.w - b.x)) < 1e-9 && Math.abs(a.y - (box.h - b.y)) < 1e-9);
  // with room kept clear all round, the plan's own edge stays that far inside the box
  const padded = fitPlan(plan, box.w + 24, box.h + 24, 12);
  assert.ok(Math.abs(padded.k - fit.k) < 1e-9);
  assert.ok(padded.at(plan.x0, plan.y0).x >= 12 - 1e-9 && padded.at(plan.x0, plan.y0).y >= 12 - 1e-9);
  assert.ok(Math.abs(padded.at(0, 0).x - fit.at(0, 0).x - 12) < 1e-9 && Math.abs(padded.at(0, 0).y - fit.at(0, 0).y - 12) < 1e-9);
  // nothing wide of the usual plan: every session is drawn at the same size
  assert.deepEqual(planFor(judgedCalls({ events: [{ called: 'in', x: 3, y: -9 }, { called: 'out', x: COURT.halfD + 0.5, y: 2 }] })), usual);
});

test('the court’s lines: all of them, and those of the court being played', () => {
  const singles = courtLines('singles');
  const doubles = courtLines('doubles');
  assert.equal(singles.painted.length, doubles.painted.length);
  // with doubles lines every painted line is in play, whole
  assert.deepEqual(doubles.play, doubles.painted);
  // with singles lines nothing in play reaches into an alley, and the doubles sidelines are left out
  assert.ok(singles.play.length < singles.painted.length);
  for (const [a, b] of singles.play) assert.ok(Math.abs(a[0]) <= COURT.halfS && Math.abs(b[0]) <= COURT.halfS);
  const long = (segs) => segs.filter(([a, b]) => a[0] === b[0] && Math.abs(a[1] - b[1]) > 20).map(([a]) => Math.abs(a[0]).toFixed(2));
  assert.deepEqual(long(singles.play), ['4.09', '4.09']);
  assert.deepEqual(long(doubles.play).sort(), ['4.09', '4.09', '5.46', '5.46']);
  // the baselines stay, as wide as the singles court
  const base = singles.play.filter(([a, b]) => a[1] === b[1] && Math.abs(Math.abs(a[1]) - (COURT.halfL - COURT.lw / 2)) < 1e-9);
  assert.equal(base.length, 2);
  for (const [a, b] of base) assert.deepEqual([a[0], b[0]], [-COURT.halfS, COURT.halfS]);
});

test('the word Phone goes under the phone’s mark, or over it where less is in its way there', () => {
  const phone = { x: 80, y: 150 };
  const under = phone.y + LABEL.gap;
  const over = phone.y - LABEL.gap - LABEL.h;
  const dot = (x, y) => ({ x, y, r: 3.2 });
  const ring = (x, y) => ({ x, y, r: 9, weight: 3 });
  assert.equal(phoneLabelTop(phone, []), under);
  // a ball far off: under, as ever
  assert.equal(phoneLabelTop(phone, [dot(300, under + 5)]), under);
  // the screenshot's case: the chosen ball's ring beside the word's end, and a dot by the corner over the mark
  assert.equal(phoneLabelTop(phone, [ring(80 + 25, under + 3), dot(80 + 29, over - 3)]), over);
  // a dot either side: under, drawn below them
  assert.equal(phoneLabelTop(phone, [dot(85, under + 4), dot(85, over + 4)]), under);
  // the ring under, two dots over: the ring counts for more
  assert.equal(phoneLabelTop(phone, [ring(85, under + 4), dot(70, over + 4), dot(90, over + 4)]), over);
  // a dot just clear of the word's own letters doesn't count
  assert.equal(phoneLabelTop(phone, [dot(80 + LABEL.text / 2 + 3.2 + LABEL.margin + 1, under + 5)]), under);
  // on a real plan, a ball 0.3 m behind the near baseline a metre to the phone's right moves the word
  const plan = planFor([]);
  const fit = fitPlan(plan, 380, 200, 12);
  const at = fit.at(plan.phone.x, plan.phone.y);
  const ball = fit.at(1.3, -COURT.halfL - 0.3);
  assert.equal(phoneLabelTop(at, [{ ...ball, r: 9, weight: 3 }]), at.y - LABEL.gap - LABEL.h);
  // a plan too small for the word between its edge and the near baseline: no word
  const small = fitPlan(plan, 200, 100, 12);
  const p2 = small.at(plan.phone.x, plan.phone.y);
  assert.equal(phoneLabelTop({ ...p2, baseline: small.at(0, -COURT.halfL).x }, []), null);
  // with room for it: the word as before
  assert.equal(phoneLabelTop({ ...at, baseline: fit.at(0, -COURT.halfL).x }, []), at.y + LABEL.gap);
});
