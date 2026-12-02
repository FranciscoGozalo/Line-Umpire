/* The browser preview: open any screen in any state from the page's address, with the stand-in camera
   (modules/line-umpire-camera/index.web.js). Never in the iPhone's bundle: there Metro takes src/preview.js.

   ?screen=home|speaker|aim|mark|checks|calling|clips|review|match|key
   &camera=front|back|backWide &lines=singles|doubles &voice=0
   &speaker=JBL+Flip+6 (a Bluetooth speaker is connected) &roll=3 (degrees off level) &battery=22 &heat=serious
   &cal=1 (a court has been marked; checks and calling have one anyway) &cal=marks (marks only, no crossings found)
   &phase=result (Mark: what the phone found) &drag=0..3 (Mark: a circle being dragged) &marks=off (Mark: bad marks)
   &crossings=0 (Mark: the line finder finds no crossings, so the court is from the marks alone)
   &height=2.2 (the phone that far up the back fence, metres; 2.6 without it: at 2.2 the net hides the far baseline)
   &calls=8 &last=out|in|close|fault (Calling: the latest call held on screen; fault: a serve long of its box) &paused=1 &seeing=1
   &remembered=1 (the court is one remembered from an earlier opening)
   &mount=solid|wobbly|moved|testing (Checks) &clips=3 &recording=1 &note=Some+words
   &sessions=4 (looking back: that many made-up sessions, none without it; the first screen of an iPhone Duo that is
   open, and ?screen=review everywhere) &session=2 (which is chosen, from 0; away from the open Duo, its own page is
   showing) &quiet=1 (nothing was judged in it) &show=out|close &call=12
   &view=1 (the call chosen is open from above; in Calling, the newest call, and &view=3 call 3)
   &setup=1 (the first screen's own page, as opened from looking back) &larger=1 (the arrangement it takes with
   Larger Text on; the words themselves are not drawn larger in a browser)
   &swiped=1 (that session's row swiped open, its Delete showing) &ask=1 (the question before deleting, already asked:
   of the row swiped, which is then swiped all the way, else of the session shown; under Test Clips, of the first
   session's calls)
   The made-up sessions' calls carry the way in and the doubt, as calling keeps them now, except session 3's, which
   is an older file without them. Today's (session 0) has serves judged from call 16 on: call 22 a fault long of the
   near box's service line, call 28 one over the far box's centre line, call 34 too close to call, call 40 in, its box
   not known. Two made-up test clips were recorded during the first.
   &picture=landscape|portrait (which way the camera's picture is, whatever the window's shape)
   &find=aiming|searching|found|lost|live (Aim: aiming, looking for the court, found it and counting down, can't find
   it; live: it looks for itself, through the stand-in line finder)
   &match=setup|setup-doubles (the Match page filled in) |new|play|doubles|over|long (a match being played, or won;
   Calling then shows its score) &results=1 (a result kept from an earlier match)
   &key=none|ready|novoice|refused|offline (the ElevenLabs Key page: no key, or one kept and what ElevenLabs said)
   &net=off|on|loading|failed (a build with the ball network, as 0.3.0 is: Neural Ball Finder shows on the first
   screen, off or on; on, Calling is given the network, ready, still loading or failed to start; and in Sessions,
   today's session and the one three days before were called with it)
   The live link (README, "Second phone"):
   ?screen=viewer&live=match|let|rally|calls|waiting|stale|quiet|paused|stopped|gone|refused (a second phone following:
   live with a match, a let just taken there ("Let. Second service."), a rally on (Let waits), live without a match,
   waiting for calling to start, last heard 2 minutes ago, calling stopped, paused, sharing stopped with the calls
   kept, a link that has ended, a point the fence phone didn't take) &view=1 (the latest call
   open from above) &app=1 (in the app, with its way back; without it, as Safari shows the link) &lines=doubles
   &share=on|starting|offline|failed (the share's sheet open) &shared=on|offline (sharing, the sheet closed: Calling's
   glass button and Home's row say so)
   ?screen=follow&link=… (Follow Another Phone, with that pasted) */
import { COURT, FOOT, calibrateFromCorners, cornerPoints, intrinsics, judge, predictKeypoints, rallyRect, refineCalibration, serveRect } from './core/geometry';
import { pictureSize, project, sim } from '../modules/line-umpire-camera';
import { DEFAULT_FORMAT } from './core/score';
import { give, giveLet, resultOf, startMatch } from './core/match';
import { judgedCalls } from './core/review';
import { MOST_DOUBT, SPEED_DOUBT } from './core/calls';
import { linkFor, liveCall, liveState } from './core/live';
import { BALL_NET } from './tuning';

/* Matches for the preview: a setup, and points played through the real scoring. Each game is won to love by the side
   listed; then the points of the game in play. */
const SINGLES = { kind: 'singles', players: [['Francisco', ''], ['Sam', '']], server: 0, near: 0, fromOuts: true, format: DEFAULT_FORMAT };
const DOUBLES = { kind: 'doubles', players: [['Ana', 'Ben'], ['Cat', 'Dan']], server: 1, near: 1, fromOuts: true, format: { ...DEFAULT_FORMAT, finalSet: 'matchTiebreak', noAd: true } };
function played(setup, games, points, minutesAgo = 52) {
  const t0 = Date.now() - minutesAgo * 60000;
  let m = startMatch(setup, t0);
  let t = t0;
  const add = (to) => { t += 38000; m = give(m, to, 'tap', t).match; };
  for (const g of games) for (let i = 0; i < 4; i++) add(g);
  for (const p of points) add(p);
  return m;
}
const MATCHES = {
  new: () => played(SINGLES, [], []),
  play: () => played(SINGLES, [0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0], [0, 0, 1]),
  doubles: () => played(DOUBLES, [1, 0, 1, 0, 0, 1, 1], [1, 0, 1]),
  over: () => played(SINGLES, [0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0], [], 96),
  // a long name each side, to see the buttons and the score shrink to fit
  long: () => played({ ...SINGLES, players: [['Maximiliano', ''], ['Bartholomew', '']] }, [0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0], [0, 1, 0, 1, 0, 1, 0]),
};
const KEYS = {
  none: { key: null, state: 'none' },
  ready: { key: 'sk_…9f3a', state: 'ready' },
  novoice: { key: 'sk_…9f3a', state: 'novoice' },
  refused: { key: 'sk_…9f3a', state: 'refused' },
  offline: { key: 'sk_…9f3a', state: 'offline' },
};

function trueMarks(w, h, off = 5) {
  const c = cornerPoints('singles');
  const jitter = [[off, -off], [-off, off], [off, off], [-off, -off]];
  return ['farLeft', 'farRight', 'nearRight', 'nearLeft'].map((k, i) => {
    const p = project([c[k][0], c[k][1], 0], w, h);
    return { u: p.u + jitter[i][0], v: p.v + jitter[i][1] };
  });
}

function makeCal(w, h, refine) {
  const cal0 = calibrateFromCorners(trueMarks(w, h), intrinsics(w, h, 72), 'singles');
  if (!refine) return { ...cal0, refined: false, found: 3, expected: 16 };
  const pred = predictKeypoints(cal0);
  const found = pred.map((p) => { const q = project([p.X, p.Y, 0], w, h); return { X: p.X, Y: p.Y, u: q.u, v: q.v, ok: true }; });
  const cal = refineCalibration(cal0, found);
  cal.expected = pred.length;
  cal.foundPoints = found;
  return cal;
}

const LINES = ['baseline', 'sideline'];

// how little the made-up camera can tell at a spot: about 1.5 cm near the phone, about 5 cm at the far baseline
const doubtHere = (y) => 0.015 + 0.035 * ((y + COURT.halfL) / (2 * COURT.halfL));

/* and how much more for a ball crossing the line at `across` metres a second, as calling grows it (calls.js doubtFor,
   at 120 frames a second): a pixel covers about 1 cm of court by the phone's baseline and 23 cm by the far one */
const pixelHere = (y) => { const f = (y + COURT.halfL) / (2 * COURT.halfL); return (0.9 + 7.2 * f + 15.2 * f * f) / 100; };
const speedHere = (y, across) => Math.min(MOST_DOUBT - doubtHere(y), SPEED_DOUBT * (across / 120) * (pixelHere(y) / 0.1));
// how fast a way in (madeWay's, serveWay's) crossed the line it was judged against: its speed onto the line's normal
const acrossOf = (path, x, y, line) => {
  const [s, px, py] = path[path.length - 1];
  return Math.abs(/sideline|centre/.test(line) ? (x - px) / -s : (y - py) / -s);
};

/* A ball's way in, as calling keeps it (src/core/path.js): hit from behind the other baseline, at about 20 m/s across
   the court, the point under it 0.15, 0.1 and 0.05 seconds before the bounce. */
function madeWay(x, y, r) {
  const hx = Math.max(-3.5, Math.min(3.5, 0.4 * x + (r() * 2 - 1) * 2.2));
  const hy = y > 0 ? -12.2 - r() : 12.2 + r();
  const len = Math.hypot(x - hx, y - hy);
  const speed = 17 + r() * 8;
  const r2 = (v) => Math.round(v * 100) / 100;
  return [-0.15, -0.1, -0.05].map((s) => [s, r2(x + ((x - hx) / len) * speed * s), r2(y + ((y - hy) / len) * speed * s)]);
}

/* A serve's way in, as calling keeps it: from the server's place behind their baseline (a metre from the centre
   mark, on the side the court served from says), at about 30 m/s across the court. */
function serveWay(x, y, end, court) {
  const right = court === 'ad' ? -1 : 1;
  const hx = (end === 'near' ? 1 : -1) * right * (court ? 1 : 0.4);
  const hy = end === 'near' ? -12.2 : 12.2;
  const len = Math.hypot(x - hx, y - hy);
  const r2 = (v) => Math.round(v * 100) / 100;
  return [-0.15, -0.1, -0.05].map((s) => [s, r2(x + ((x - hx) / len) * 30 * s), r2(y + ((y - hy) / len) * 30 * s)]);
}

/* Today's serves judged (session 0), before rally call i: where the server stood (end, court; null: the box not
   known) and where the ball landed. */
const SERVES_TODAY = {
  15: ['near', 'deuce', -2.0, 5.1],
  20: ['far', 'ad', -1.6, -(COURT.svc + FOOT + 0.09)],
  25: ['near', 'ad', -(COURT.lw / 2 + FOOT + 0.06), 4.0],
  30: ['far', 'deuce', COURT.halfS + FOOT + 0.008, -4.0],
  35: ['near', null, 1.2, 5.6],
};

/* Looking back: made-up sessions, each a calls file as calling keeps one (App.js saveNotes). The balls are placed by
   hand and judged by the court's own rule, so each dot sits where its words say. The first is today's; the others
   are earlier days'. Session 3 is an older file, from before calls kept their way in and doubt. */
const SESSIONS = [
  // days ago, hour, minute, lines, calls, outs, too close, minutes long
  [0, 14, 5, 'singles', 38, 9, 3, 67],
  [1, 16, 41, 'singles', 52, 11, 4, 74],
  [3, 15, 6, 'doubles', 71, 14, 5, 92],
  [4, 14, 7, 'singles', 127, 31, 12, 118],
  [6, 18, 30, 'singles', 0, 0, 0, 12],
  [8, 13, 20, 'doubles', 29, 6, 2, 48],
  [11, 17, 2, 'singles', 63, 17, 6, 80],
  [12, 9, 48, 'singles', 18, 3, 1, 33],
  [15, 10, 15, 'doubles', 44, 10, 2, 61],
];

function madeSession(index, quiet) {
  const [daysAgo, hour, minute, lines, calls, outs, closes, minutes] = SESSIONS[index % SESSIONS.length];
  // quiet: a session where the umpire judged nothing (serves only)
  const total = quiet ? 0 : calls;
  let seed = 7 + index * 131;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const L = COURT.halfL;
  const hw = lines === 'doubles' ? COURT.halfD : COURT.halfS;
  // which calls are out and which too close to call: spread through the session
  const kinds = new Array(total).fill('in');
  const spread = (kind, n, phase) => {
    for (let i = 0, k = phase; i < n; i++, k += total / n) {
      let at = Math.floor(k) % total;
      while (kinds[at] !== 'in') at = (at + 1) % total;
      kinds[at] = kind;
    }
  };
  // as in the picture this screen was agreed from: call 12 of today's session is out
  if (index === 0) kinds[11] = 'out';
  if (total) spread('out', index === 0 ? outs - 1 : outs, 1.5);
  if (total) spread('close', closes, 5.2);
  // and call 5 just in, its mark on the far sideline; call 7 too close to call at the far baseline
  if (index === 0 && total) { kinds[4] = 'in'; kinds[6] = 'close'; }
  const old = index === 3;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const events = [];
  let t = 5120 + index * 977;
  for (let i = 0; i < total; i++) {
    const far = r() < 0.5 ? 1 : -1;
    // how little the camera can tell there: about 1.5 cm near the phone, about 5 cm at the far baseline
    const doubt = (y) => 0.015 + 0.035 * ((y + L) / (2 * L));
    let x = (r() * 2 - 1) * (hw - 0.3);
    let y = far * (1.6 + r() * (L - 2));
    if (kinds[i] === 'in' && i % 6 === 2) y = far * (L - r() * 0.12);
    if (kinds[i] !== 'in') {
      const long = r() < 0.55;
      let by = kinds[i] === 'close' ? doubt(far * L) * (0.3 + 0.5 * r()) : 0.055 + r() * r() * (long ? 1.7 : 1.1);
      // an out stays out, beyond the doubt a ball crossing the line there that fast is given
      if (kinds[i] === 'out') by = Math.max(by, doubt(long ? far * L : y) + speedHere(long ? far * L : y, long ? 25 : 10) + 0.015);
      if (long) y = far * (L + FOOT + by); else x = (r() < 0.5 ? -1 : 1) * (hw + FOOT + by);
    }
    // call 12 of today's session: out by 4.2 cm at the phone's baseline
    if (index === 0 && i === 11) { x = 1.9; y = -(L + FOOT + 0.042); }
    if (index === 0 && i === 4) { x = hw + FOOT - 0.012; y = 8.3; }
    if (index === 0 && i === 6) { x = -2.3; y = L + FOOT + 0.026; }
    // one ball far wide, in the doubles session: the plan widens to hold it
    if (index === 2 && i === 30) { x = COURT.halfD + 2.1; y = 6.5; }
    const half = y > 0 ? 'far' : 'near';
    const j = judge(rallyRect(half === 'far' ? 'near' : 'far', lines), x, y);
    t += 4 + r() * 38;
    // a serve: judged against its box in today's session from call 16 on, otherwise kept but not judged (as every
    // serve was before serves were called)
    const sv = index === 0 && i % 5 === 0 ? SERVES_TODAY[i] : null;
    if (sv) {
      const [end, court, sx, sy] = sv;
      const box = serveRect(end, court);
      const k = judge(box, sx, sy);
      const path = serveWay(sx, sy, end, court);
      const fast = speedHere(sy, acrossOf(path, sx, sy, k.line));
      events.push({
        t: r3(t - 3.1), bounce: r3(t - 3.14), x: r3(sx), y: r3(sy), half: sy > 0 ? 'far' : 'near', out: k.out, margin: r3(k.margin), line: k.line,
        called: k.out ? (-k.margin <= doubt(sy) + fast ? 'too close' : 'fault') : 'in', doubt: r3(doubt(sy) + fast), ...(r3(fast) > 0 ? { doubtSpeed: r3(fast) } : null), path,
        serve: court || 'either', ...(court ? { from: 'match' } : null),
      });
    } else if (i % 5 === 0) events.push({ t: r3(t - 3.1), bounce: r3(t - 3.14), x: r3(r() * 3 - 1.5), y: r3(far * 5.2), half, notCalled: 'serve' });
    // an older file kept neither the way in nor the doubt; since 30 November 2026 the doubt grows with the speed
    const path = old ? null : madeWay(x, y, r);
    const fast = path ? speedHere(y, acrossOf(path, x, y, j.line)) : 0;
    events.push({
      t: r3(t), bounce: r3(t - 0.04), x: r3(x), y: r3(y), half, out: j.out, margin: r3(j.margin), line: j.line,
      called: j.out ? (-j.margin <= doubt(y) + fast ? 'too close' : 'out') : 'in',
      ...(old ? null : { doubt: r3(doubt(y) + fast), ...(r3(fast) > 0 ? { doubtSpeed: r3(fast) } : null), path }),
    });
  }
  if (!total) events.push({ t: r3(t), bounce: r3(t - 0.04), x: 0.4, y: 5.1, half: 'far', notCalled: 'serve' });
  const started = new Date();
  started.setHours(hour, minute, 9, 0);
  started.setDate(started.getDate() - daysAgo);
  const ended = new Date(started.getTime() + minutes * 60000);
  return {
    name: `calls-${ended.toISOString().slice(0, 19).replace(/:/g, '-')}Z.json`,
    file: { uri: 'file:///calls.json' },
    data: {
      app: 'Line Umpire preview', started: started.toISOString(), ended: ended.toISOString(),
      camera: { position: 'front', fps: 120, width: 1920, height: 1080, fovDegrees: 72 }, lines, calibration: null,
      events, letGo: [{ t: r3(t + 2), bounce: r3(t + 1.9), why: 'well off the court', x: 9.2, y: 3.1 }],
    },
  };
}

/* Calling's made-up calls, i from the newest: every third out, the fourth too close to call, the rest in, at the
   distances below; `hold` makes the newest one out, in or too close, and holds it on screen. */
function madeCalls(count, hold, lines) {
  const L = COURT.halfL;
  const hw = lines === 'doubles' ? COURT.halfD : COURT.halfS;
  let seed = 11;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const calls = [];
  const callEvents = [];
  for (let i = count - 1; i >= 0; i--) {
    const kind = i === 0 && hold ? hold : i === 3 ? 'close' : i % 3 === 0 ? 'out' : 'in';
    const n = count - i;
    if (kind === 'fault') {
      // a serve from the far end's deuce court, long of the near box's service line by 4.2 cm
      const x = 2.1;
      const y = -(COURT.svc + FOOT + 0.042);
      const k = judge(serveRect('far', 'deuce'), x, y);
      const path = serveWay(x, y, 'far', 'deuce');
      const doubt = Math.min(doubtHere(y) + speedHere(y, acrossOf(path, x, y, k.line)), -k.margin - 0.004);
      const fast = r3(doubt - doubtHere(y)) > 0 ? { doubtSpeed: r3(doubt - doubtHere(y)) } : null;
      callEvents.push({ t: 100 + n * 7, bounce: 100 + n * 7 - 0.04, x: r3(x), y: r3(y), half: 'near', out: true, margin: r3(k.margin), line: k.line, called: 'fault', doubt: r3(doubt), ...fast, path, serve: 'deuce', from: 'match' });
      calls.unshift({ type: 'call', n, x, y, out: true, close: false, margin: k.margin, line: k.line, half: 'near', serve: 'deuce', at: Date.now() + 1e9 });
      continue;
    }
    const by = [0.042, 0.31, 0.008, 0.021, 0.66, 0.027][i % 6];
    const line = LINES[i % 2];
    // the newest out lands by the phone, where 4.2 cm is plenty to call
    const far = i === 0 && kind === 'out' ? false : i % 2 === 0;
    const sy = far ? 1 : -1;
    const s = kind === 'in' ? FOOT - by : FOOT + by;
    let x;
    let y;
    if (line === 'baseline') { x = (r() * 2 - 1) * (hw - 0.6); y = sy * (L + s); } else { x = (i % 4 < 2 ? 1 : -1) * (hw + s); y = sy * (4 + r() * 6); }
    const half = far ? 'far' : 'near';
    const j = judge(rallyRect(far ? 'near' : 'far', lines), x, y);
    const path = madeWay(x, y, r);
    // the doubt grown by the ball's speed across the line, then held either side of the ball's call, as it is drawn
    const grown = doubtHere(y) + speedHere(y, acrossOf(path, x, y, j.line));
    const doubt = kind === 'close' ? Math.max(grown, by + 0.004) : Math.min(grown, j.out ? -j.margin - 0.004 : 1);
    const called = !j.out ? 'in' : -j.margin <= doubt ? 'too close' : 'out';
    const fast = r3(doubt - doubtHere(y)) > 0 ? { doubtSpeed: r3(doubt - doubtHere(y)) } : null;
    callEvents.push({ t: 100 + n * 7, bounce: 100 + n * 7 - 0.04, x: r3(x), y: r3(y), half, out: j.out, margin: r3(j.margin), line: j.line, called, doubt: r3(doubt), ...fast, path });
    calls.unshift({
      type: 'call', n, x, y, out: j.out, close: called === 'too close', margin: j.margin, line: j.line, half,
      at: i === 0 && hold ? Date.now() + 1e9 : Date.now() - 60000 - i * 9000,
    });
  }
  return { calls, callEvents };
}

/* The live link as a second phone is sent it (src/follow.js's made-up answer): today's made-up session (session 0
   above, its serves among the calls) as the server hands its calls over, and a match being played on the fence. */
const LIVE_ID = 'q3Vx9TfL2mWk8Rb0YcJ7sNhA';
function madeLive(kind, lines) {
  if (kind === 'gone') return { reached: true, ended: 'gone', state: null, calls: [] };
  const waiting = kind === 'waiting';
  const kept = waiting ? [] : judgedCalls(madeSession(0, false).data);
  // the latest: call 12 again, out by 4.2 cm at the phone's baseline, as Calling's own pictures have it
  if (kept.length) kept.push({ ...kept[11], n: kept.length + 1 });
  const calls = kept.map(liveCall).filter(Boolean);
  const outs = calls.filter((c) => /^(out|fault)/.test(c.called)).length;
  const faults = calls.filter((c) => /^fault/.test(c.called)).length;
  const calling = !waiting && kind !== 'quiet';
  const withMatch = ['match', 'let', 'rally', 'stale', 'paused', 'refused', 'stopped'].includes(kind);
  const state = liveState({
    app: { ready: true, hint: '', lines },
    calling: calling ? { paused: kind === 'paused', muted: false, demo: false, hint: '', lines } : null,
    session: waiting ? null : { session: '2026-11-30T14:05:09.000Z', demo: false, calls: [], total: calls.length, outs, faults },
    game: withMatch && calling ? (kind === 'let' ? ((m) => giveLet(m, { points: m.points.length, n: 1 }).match)(MATCHES.play()) : MATCHES.play()) : null,
    // what the fence phone knows of the serve to come: after a let on a second serve, the second; a rally on, no let
    match: kind === 'let' ? { second: true, canLet: true } : kind === 'rally' ? { second: false, canLet: false } : null,
  });
  return {
    reached: true,
    ended: kind === 'stopped' ? 'stopped' : null,
    age: kind === 'stale' ? 2 * 60000 + 4000 : 1200,
    state: { ...state, sentAt: Date.now() - 1200 },
    calls,
    note: kind === 'refused' ? 'The match is over on the phone on the fence.' : null,
    said: kind === 'let' ? 'Let. Second service.' : null,
  };
}

// &net=: the switch on, with the network as the camera reports it
const NET_STATES = { on: 'ready', loading: 'loading', failed: 'failed: The ball network isn’t in this build.' };

const SHARES = {
  on: { phase: 'on', link: linkFor(LIVE_ID) },
  offline: { phase: 'offline', link: linkFor(LIVE_ID) },
  starting: { phase: 'starting', link: null },
  failed: { phase: 'failed', link: null, error: 'This phone can’t reach the internet. Calling carries on: try again once it’s connected.' },
};

export function previewState() {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  if (!q.get('screen')) return null;

  // Inter stands in for San Francisco, so widths in the pictures are close to the iPhone's
  const style = document.createElement('style');
  style.textContent = 'html, body, #root { background: #000; } body, [dir], input, button { font-family: Inter, -apple-system, system-ui, sans-serif !important; }';
  document.head.appendChild(style);

  const screen = q.get('screen');
  // a build with the ball network (0.3.0), and the network as the camera would report it
  const net = q.get('net');
  if (net && !sim.features.includes('ballNet')) sim.features.push('ballNet');
  if (NET_STATES[net]) sim.netState = NET_STATES[net];
  if (q.get('speaker')) sim.route = { name: q.get('speaker'), type: 'BluetoothA2DPOutput' };
  if (q.get('roll')) sim.roll = +q.get('roll');
  if (q.get('battery')) sim.battery = { level: +q.get('battery') / 100, state: 'unplugged' };
  if (q.get('heat')) sim.heat = q.get('heat');
  if (q.get('picture')) sim.picture = q.get('picture');
  if (q.get('crossings') === '0') sim.crossings = false;
  if (q.get('height')) sim.height = +q.get('height');

  const { w, h } = pictureSize(window.innerWidth, window.innerHeight);
  const wantsCal = q.get('cal') || screen === 'checks' || screen === 'calling';
  const cal = wantsCal && q.get('cal') !== '0' ? makeCal(w, h, q.get('cal') !== 'marks') : null;

  // Calling's made-up calls: newest first on screen, and as calling keeps them (oldest first), so each can be opened
  const { calls, callEvents } = madeCalls(+(q.get('calls') || 0), q.get('last'), q.get('lines') || 'singles');
  // a ball on its way down the court, as the ball finder would report it
  const track = [];
  for (let i = 0; i < 30; i++) {
    const t = i / 29;
    const p = project([-2 + 3.4 * t, -9 + 17 * t, 0.9 + 5.2 * t * (1 - t)], w, h);
    track.push({ u: p.u, v: p.v });
  }
  const clips = q.get('clips') != null
    ? Array.from({ length: +q.get('clips') }, (_, i) => (i === 1
      ? {
        name: 'calls-2026-11-28T16-41-07Z.json', size: 18400, calls: true, file: { uri: 'file:///calls.json' },
        // what its file would say, for the question before it is deleted
        session: { started: Date.UTC(2026, 10, 28, 15, 27, 9), ended: Date.UTC(2026, 10, 28, 16, 41, 7), totals: { calls: 52 } },
      }
      : {
        name: `clip-2026-11-${28 - i}T1${7 - i}-0${4 + i}-11.mov`, size: (212 - i * 37) * 1e6,
        file: { uri: 'file:///clip.mov' }, note: { exists: i !== 2, uri: 'file:///clip.json' },
      }))
    : null;

  // looking back: never the browser's own files. With &net=, today's session and the one three days ago were called
  // with the neural ball finder
  const sessions = Array.from({ length: +(q.get('sessions') || 0) }, (_, i) => madeSession(i, !!q.get('quiet') && i === +(q.get('session') || 0)))
    .map((it, i) => (net && (i === 0 || i === 2) ? { ...it, data: { ...it.data, finder: 'neural', ballNet: { settings: BALL_NET, state: 'ready', changes: [] } } } : it));
  // two test clips recorded during the first session, 10 and 31 minutes in, named as the camera names them
  const clipNames = sessions.length
    ? [10, 31].map((m) => `clip-${new Date(Date.parse(sessions[0].data.started) + m * 60000).toISOString().slice(0, 19).replace(/:/g, '-')}Z.mov`)
    : [];

  return {
    screen,
    settings: { camera: q.get('camera') || 'front', lines: q.get('lines') || 'singles', voice: q.get('voice') !== '0', ...(net ? { ballNet: net !== 'off' } : null) },
    cal: cal && q.get('remembered') ? { ...cal, remembered: true } : cal,
    calls,
    callEvents,
    view: q.get('view') ? +q.get('view') || 1 : null,
    paused: !!q.get('paused'),
    seeing: !!q.get('seeing'),
    track: q.get('seeing') ? track : [],
    cands: q.get('seeing') ? [track[track.length - 1]] : [],
    markPhase: q.get('phase'),
    markActive: q.get('drag') != null ? +q.get('drag') : null,
    marks: q.get('marks') === 'off'
      ? (pw, ph) => [{ u: 0.3 * pw, v: 0.3 * ph }, { u: 0.32 * pw, v: 0.31 * ph }, { u: 0.34 * pw, v: 0.3 * ph }, { u: 0.36 * pw, v: 0.31 * ph }]
      : q.get('phase') || q.get('drag') != null ? (pw, ph) => trueMarks(pw, ph, q.get('drag') != null ? 26 : 5) : null,
    shake: q.get('mount') ? { state: q.get('mount') } : null,
    clips,
    recording: q.get('recording') ? { until: Date.now() + 24000 } : null,
    sessions,
    clipNames,
    session: +(q.get('session') || 0),
    opened: q.get('session') != null,
    show: q.get('show'),
    call: q.get('call') ? +q.get('call') : null,
    setUp: !!q.get('setup'),
    swiped: q.get('swiped') != null ? +q.get('swiped') : null,
    ask: !!q.get('ask'),
    largerText: !!q.get('larger'),
    find: q.get('find'),
    foundCal: q.get('find') === 'found' ? { ...makeCal(w, h, true), auto: true } : null,
    note: q.get('note'),
    // a match being played, the Match page filled in, a result kept, the ElevenLabs Key page
    match: MATCHES[q.get('match')] ? MATCHES[q.get('match')]() : null,
    matchSetup: q.get('match') === 'setup' ? SINGLES : q.get('match') === 'setup-doubles' ? DOUBLES : null,
    results: q.get('results') ? [resultOf({ ...MATCHES.over(), ended: new Date(Date.now() - 86400000).toISOString() })] : [],
    keyState: KEYS[q.get('key')] || null,
    // the live link: a second phone following, the share's sheet, Follow Another Phone
    liveMade: q.get('live') ? madeLive(q.get('live'), q.get('lines') || 'singles') : null,
    followId: screen === 'viewer' ? LIVE_ID : null,
    viewerInApp: !!q.get('app'),
    shareMade: SHARES[q.get('share')] || SHARES[q.get('shared')] || null,
    shareOpen: !!SHARES[q.get('share')],
    followText: q.get('link') || '',
  };
}
