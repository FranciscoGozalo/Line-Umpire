/* Looking back over a session: what a session's calls file says, made ready for the screen that shows it
   (src/screens/Review.js). The file is the one calling keeps when it stops (App.js saveNotes, from Calling.js):
   { started, ended, camera, lines, calibration, events, letGo }. Plain JavaScript: no React, no Expo.

   Which end is the phone's. The court's axes are geometry.js's: metres from the middle of the net, x across and y
   along, away from the phone. So the phone's end is the near one, where y is negative: it stands behind the
   baseline at y = −11.885 and looks towards +y, with +x on its right. (The simulator puts its camera at
   [offsetX, −halfL − back, height], and the umpire calls a bounce's half 'far' when its y is above 0.)

   What a file can't say is the time of day of a call. An event's `t` and `bounce` are on the camera's own clock
   (each frame's time as the camera stamps it: seconds since the phone was last started, not a time of day), and
   nothing in the file ties that clock to the wall clock. `started` and `ended` are when the Calling screen came and
   went, which only fences the calls in. So the calls are given in their order, numbered, and no time is made up. */

import { COURT, lineSegments, serveRect } from './geometry.js';
import { doubtAt } from './calls.js';
import { pathOf } from './path.js';
import { finderOf, finderWords } from './finder.js';

/* How far, in words, exactly as the Calling screen writes it (its `cm`): "4.2 cm", "31 cm", "1.2 m".
   test/review.test.mjs reads Calling's own and holds this one to it. */
export function distance(m) {
  const v = Math.abs(m) * 100;
  return v >= 100 ? `${(v / 100).toFixed(1)} m` : `${v < 10 ? v.toFixed(1) : Math.round(v)} cm`;
}

const NAMES = { in: 'In', out: 'Out', close: 'Too close' };
const SERVE_BOXES = ['deuce', 'ad', 'either'];
const join = (parts, between) => parts.filter(Boolean).join(between);

// What the umpire decided: 'in', 'out' (said, or muted; for a serve, a fault), or 'close' (measured out by too little
// to call).
function verdictOf(e) {
  if (e.called === 'too close') return 'close';
  if (e.called === 'in') return 'in';
  if (/^(out|fault)\b/.test(e.called)) return 'out';
  // a word a later version might keep: what was measured decides
  return e.out ? 'out' : 'in';
}

/* One judged bounce, as a file keeps it (see Calling.js, where it is written), made ready for the screen: its number
   in the session (n, from 1), its verdict and that verdict's name, how far from the line (margin in metres as kept,
   negative when out; `by` in words), which line, which half, where it landed (x and y in metres; null if the file
   doesn't say), and for looking at it from above:
     path   the ball's way in over the court ([[s, x, y], ...], src/core/path.js), or null: older files don't have
            it, and nor does a call whose flight couldn't be fitted
     doubt  how far out the ball had to be measured before it was called (metres), or null: the spot's doubt, grown
            by the ball's speed across the line (calls.js doubtFor). Older files kept none, so it is worked out again
            from the session's court where the file has one (calls.js doubtAt, the same rule calling used then)
     doubtSpeed  the part of the doubt that came from the ball's speed (metres), or null: files from before 30
            November 2026 have none, nor does a call whose speed wasn't known
   and for a serve (kept with `serve`; null and false for a rally ball):
     serve  the box it was judged against: 'deuce' or 'ad' (the court served from, so the box diagonally opposite),
            or 'either' where it couldn't be told (then only the lines both boxes share were judged)
     box    that box, as geometry.js serveRect gives it ({ x0, x1, y0, y1, n }: metres, and each edge's line)
     second true for a second serve, where a match was being scored
   A serve out of its box is a fault: its verdict is 'out' and its name 'Fault'. */
export function readCall(e, n, calibration = null) {
  const verdict = verdictOf(e);
  const margin = Number.isFinite(e.margin) ? e.margin : null;
  const placed = Number.isFinite(e.x) && Number.isFinite(e.y);
  let doubt = Number.isFinite(e.doubt) && e.doubt > 0 ? e.doubt : null;
  if (doubt == null && placed && calibration && Array.isArray(calibration.H)) {
    try { const d = doubtAt(calibration, e.x, e.y); doubt = Number.isFinite(d) && d > 0 ? d : null; } catch (err) { doubt = null; }
  }
  const doubtSpeed = doubt != null && Number.isFinite(e.doubtSpeed) && e.doubtSpeed > 0 && e.doubtSpeed <= doubt ? e.doubtSpeed : null;
  const half = e.half === 'near' || e.half === 'far' ? e.half : placed ? (e.y > 0 ? 'far' : 'near') : null;
  const serve = SERVE_BOXES.includes(e.serve) && half ? e.serve : null;
  return {
    n,
    verdict,
    name: serve && verdict === 'out' ? 'Fault' : NAMES[verdict],
    muted: e.called === 'out, muted' || e.called === 'fault, muted',
    margin,
    by: margin == null ? null : distance(margin),
    line: typeof e.line === 'string' && e.line ? e.line : null,
    half,
    x: placed ? e.x : null,
    y: placed ? e.y : null,
    path: placed ? pathOf(e.path) : null,
    doubt,
    doubtSpeed,
    serve,
    // the box is on the receiver's half, where the serve landed: the server is at the other end
    box: serve ? serveRect(half === 'far' ? 'near' : 'far', serve === 'either' ? null : serve) : null,
    second: !!(serve && e.second),
  };
}

/* What the doubt at this spot means for this call, in a sentence (the close-up's, src/screens/CallView.js), and for a
   serve whose box couldn't be told, what that meant; nothing where the file can't say. Where the doubt grew with the
   ball's speed (doubtSpeed, kept since 30 November 2026: calls.js doubtFor) it says so: the ring is how far this
   camera can be off for a ball crossing the line that fast. Older files' calls read as they did. */
export function doubtWords(call) {
  const either = call.serve === 'either' ? 'Which box it was served to wasn’t known, so the centre line wasn’t judged.' : null;
  if (!call.doubt) return either;
  const d = distance(call.doubt);
  const fast = call.doubtSpeed > 0;
  const said = call.verdict === 'close'
    ? `Out by less than this camera can tell here${fast ? ' at that speed' : ''} (${d}), so it was played as ${call.serve ? 'good' : 'in'}.`
    : fast ? `At that speed, this camera can be off by ${d} here: the faint ring.` : `This camera is typically within ${d} here: the faint ring.`;
  return either ? `${said} ${either}` : said;
}

// A serve's box in words: "deuce court", "ad court", or "box not known"; null for a rally ball.
export function boxWords(c) {
  if (!c || !c.serve) return null;
  return c.serve === 'either' ? 'box not known' : `${c.serve} court`;
}

// "Serve · deuce court", "Second serve · ad court"; null for a rally ball.
export function serveWords(c) {
  if (!c || !c.serve) return null;
  return `${c.second ? 'Second serve' : 'Serve'} · ${boxWords(c)}`;
}

/* The calls of a session, in the order they were made: only the bounces the umpire judged (those kept with
   `called`, serves among them; a second bounce, a ball bounced before a serve, or a serve that wasn't judged, is kept
   with `notCalled` and is no call), each as readCall gives it. */
export function judgedCalls(file) {
  const events = file && Array.isArray(file.events) ? file.events : [];
  const calibration = file && file.calibration && typeof file.calibration === 'object' ? file.calibration : null;
  const calls = [];
  for (const e of events) {
    if (!e || typeof e.called !== 'string') continue;
    calls.push(readCall(e, calls.length + 1, calibration));
  }
  return calls;
}

// How many calls, and of them in, out (faults among them) and too close to call; faults: the serves out.
export function totalsOf(calls) {
  const totals = { calls: calls.length, in: 0, out: 0, close: 0, faults: 0 };
  for (const c of calls) {
    totals[c.verdict]++;
    if (c.serve && c.verdict === 'out') totals.faults++;
  }
  return totals;
}

// A call in Calling's own words: "Out by 4.2 cm · baseline", "In by 31 cm · sideline",
// "Too close to call · 2.1 cm out · sideline".
export function callWords(c) {
  const what = c.verdict === 'close' ? join(['Too close to call', c.by && `${c.by} out`], ' · ') : join([c.name, c.by && `by ${c.by}`], ' ');
  return join([what, c.line], ' · ');
}

// Beside the verdict's name in a list: "4.2 cm · baseline".
export const callDetail = (c) => join([c.by, c.line], ' · ');

// As VoiceOver reads it, which is how Calling's own label reads: "Out by 4.2 cm, baseline, far half".
export function callSpoken(c) {
  const what = c.verdict === 'close' ? join(['Too close to call', c.by && `${c.by} out`], ': ') : join([c.name, c.by && `by ${c.by}`], ' ');
  return join([what, c.line, c.half && `${c.half} half`], ', ');
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// "9 out", or with serves called "7 out · 2 faults"
const outsWords = (totals) => {
  const faults = totals.faults || 0;
  return faults ? `${totals.out - faults} out · ${count(faults, 'fault', 'faults')}` : `${totals.out} out`;
};

// "38 calls · 9 out" (or "38 calls · 7 out · 2 faults"), for a session's row.
export const countsWords = (totals) => (totals.calls ? `${count(totals.calls, 'call', 'calls')} · ${outsWords(totals)}` : 'No calls');

// "38 calls · 9 out · 3 too close to call", under a session's name; with faults, "43 calls · 8 out · 2 faults ·
// 5 too close", as the list and the choice above it say it, so it still fits on one line
export const totalsWords = (totals) => (totals.calls
  ? `${count(totals.calls, 'call', 'calls')} · ${outsWords(totals)} · ${totals.close} too close${totals.faults ? '' : ' to call'}`
  : 'No calls were judged');

// ---------- a session ----------

// "calls-2026-11-28T16-41-07Z.json" is named by when calling stopped, in UTC: that moment, or null.
export function stampOf(name) {
  const m = /(\d{4})-(\d{2})-(\d{2})T(\d{2})[-:.](\d{2})(?:[-:.](\d{2}))?(Z?)/.exec(name || '');
  if (!m) return null;
  const at = [+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)];
  const ms = m[7] ? Date.UTC(...at) : new Date(...at).getTime();
  return Number.isFinite(ms) ? ms : null;
}

const moment = (v) => {
  const ms = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(ms) ? ms : null;
};

/* A session, from its file and the file's name: when it started and ended (milliseconds; a file that doesn't say
   when it started is dated by its name), which lines were called, which ball finder called them, its calls and their
   totals. */
export function lookBack(file, name = '') {
  const calls = judgedCalls(file);
  const ended = moment(file && file.ended);
  const started = moment(file && file.started);
  const stamp = stampOf(name);
  return {
    started: started != null ? started : ended != null ? ended : stamp,
    ended: ended != null ? ended : stamp,
    lines: file && file.lines === 'doubles' ? 'doubles' : 'singles',
    finder: finderOf(file),
    calls,
    totals: totalsOf(calls),
  };
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n) => String(n).padStart(2, '0');

// The day on this iPhone's clock: "Today", "Sat 28 Nov", and with its year once it is another year's.
export function dayWords(ms, now = Date.now()) {
  const d = new Date(ms);
  const today = new Date(now);
  if (d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate()) return 'Today';
  const words = `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === today.getFullYear() ? words : `${words} ${d.getFullYear()}`;
}

// "14:05", as Test Clips writes a time.
export function clockWords(ms) {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/* The words a session goes by: its row ("Today", "14:05 · Singles", "38 calls · 9 out") and its heading. A session
   called with the neural ball finder says so (finder: "Neural ball finder"), on a line of its own under its row's
   detail (Review.js), so sessions can be compared side by side in the list; one called by the standard finder says
   nothing new, and its words, and every heading's, are exactly as before. */
export function sessionWords(session, now = Date.now()) {
  const known = session.started != null;
  const day = known ? dayWords(session.started, now) : 'A session';
  const clock = known ? clockWords(session.started) : '';
  const lines = session.lines === 'doubles' ? 'Doubles' : 'Singles';
  const finder = finderWords(session.finder);
  return {
    day,
    lines,
    finder,
    title: join([day, clock], ', '),
    detail: join([clock, lines], ' · '),
    counts: countsWords(session.totals),
    summary: totalsWords(session.totals),
  };
}

// ---------- stepping through the calls ----------

// The calls a choice shows: 'all', 'out' (called out), or 'close' (too close to call).
export function shownCalls(calls, show) {
  return show === 'out' || show === 'close' ? calls.filter((c) => c.verdict === show) : calls;
}

// The shown call to stand on when call n isn't shown: the next one after it, else the last; none: null.
export function nearestShown(shown, n) {
  if (!shown.length) return null;
  const after = shown.find((c) => c.n >= (n || 0));
  return (after || shown[shown.length - 1]).n;
}

// One call back (by −1) or on (by 1) among those shown: its number, or null at either end.
export function stepFrom(shown, n, by) {
  const i = shown.findIndex((c) => c.n === n);
  const next = i < 0 ? null : shown[i + by];
  return next ? next.n : null;
}

// Where call n sits along a session of `total` calls: 0 for the first, 1 for the last.
export const placeOf = (n, total) => (total > 1 ? Math.max(0, Math.min(1, (n - 1) / (total - 1))) : 0);

// The shown call nearest a place along the session (0 to 1): its number, or null.
export function shownAt(shown, total, place) {
  let best = null;
  for (const c of shown) {
    const d = Math.abs(placeOf(c.n, total) - place);
    if (!best || d < best.d) best = { d, n: c.n };
  }
  return best ? best.n : null;
}

// ---------- the court from above ----------

/* The painted lines, as segments [[x, y], [x, y]] in metres. `painted` is every line of the court; `play` is what
   of them belongs to the court being played: with singles lines the alleys are left out (their sidelines, and the
   baselines' ends across them). */
export function courtLines(lines = 'singles') {
  const hw = lines === 'doubles' ? COURT.halfD : COURT.halfS;
  const painted = lineSegments();
  const play = [];
  for (const [a, b] of painted) {
    if (a[0] === b[0]) {
      if (Math.abs(a[0]) <= hw) play.push([a, b]);
      continue;
    }
    const x0 = Math.max(Math.min(a[0], b[0]), -hw);
    const x1 = Math.min(Math.max(a[0], b[0]), hw);
    if (x1 > x0) play.push([[x0, a[1]], [x1, b[1]]]);
  }
  return { painted, play };
}

/* How much ground the plan shows round the court (metres): behind the phone's baseline (with room for the mark that
   says which end is the phone's), behind the far one, and beside the doubles sidelines. The umpire lets go of
   anything more than 2.5 m off the court, so `far` and `most` hold every ball it judges. */
const ROOM = { near: 4.3, far: 2.7, side: 1.1, most: 2.7 };
// the phone's mark: behind the middle of the near baseline. A sign of which end is the phone's, not where it stood
// (the file's own distance, often five metres or more, would take the court's room).
const PHONE_BACK = 3.1;

/* Where the word Phone goes, in points from the plan's top: under the phone's mark, or over it where less is in its
   way there. In the way is a ball whose dot (or the ring round the chosen ball, which counts for three) comes within
   `margin` of the word itself (`text` wide, centred on the mark). `points` are { x, y, r, weight } in points. The word
   is drawn below the balls, so a ball it can't avoid still shows. Where the plan is so small that the word doesn't fit
   between the plan's edge and the near baseline (`phone.baseline`, in points), null: no word, the mark alone. */
export const LABEL = { w: 60, text: 48, h: 16, gap: 13, margin: 2 };
export function phoneLabelTop(phone, points) {
  const mid = Math.max(LABEL.w / 2, phone.x);
  if (phone.baseline != null && mid + LABEL.text / 2 > phone.baseline - 2) return null;
  const half = LABEL.text / 2;
  const cost = (top) => points.reduce((sum, p) => {
    const r = (p.r || 3) + LABEL.margin;
    const hit = p.x > mid - half - r && p.x < mid + half + r && p.y > top - r && p.y < top + LABEL.h + r;
    return sum + (hit ? p.weight || 1 : 0);
  }, 0);
  const under = phone.y + LABEL.gap;
  const over = phone.y - LABEL.gap - LABEL.h;
  return cost(over) < cost(under) ? over : under;
}

// How tall the plan is for its width, when nothing landed wider than it usually shows.
export const PLAN_SHAPE = (2 * COURT.halfD + 2 * ROOM.side) / (2 * COURT.halfL + ROOM.near + ROOM.far);

/* The ground a session's plan covers, in court metres: x0 to x1 across, y0 to y1 along. It is the same for every
   session unless a ball landed wider than the plan usually shows; then it is widened to hold that ball. */
export function planFor(calls = []) {
  let side = ROOM.side;
  for (const c of calls) if (c.x != null) side = Math.max(side, Math.abs(c.x) - COURT.halfD + 0.2);
  side = Math.min(side, ROOM.most);
  return {
    x0: -COURT.halfD - side,
    x1: COURT.halfD + side,
    y0: -COURT.halfL - ROOM.near,
    y1: COURT.halfL + ROOM.far,
    phone: { x: 0, y: -COURT.halfL - PHONE_BACK },
  };
}

/* The plan fitted whole into a box width by height (points), in its middle, keeping `pad` points clear all round
   (room for the ring round a chosen ball at the plan's very edge). The court lies along the box with the phone's
   end on the left: the box's x is the court's y (along, away from the phone), and the box's y is the court's x, so
   the phone's right is the box's foot, as it is for someone standing at the phone and looking down the court.
   `k` is points to a metre; `at(x, y)` is where a court point goes. */
export function fitPlan(plan, width, height, pad = 0) {
  const long = plan.y1 - plan.y0;
  const wide = plan.x1 - plan.x0;
  const k = Math.max(0, Math.min((width - 2 * pad) / long, (height - 2 * pad) / wide));
  const left = (width - long * k) / 2;
  const top = (height - wide * k) / 2;
  return { k, at: (x, y) => ({ x: left + (y - plan.y0) * k, y: top + (x - plan.x0) * k }) };
}
