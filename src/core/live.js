/* The live link: a second phone following the one on the fence, over the internet. The phone on the fence shares a
   link (a QR code); the second phone, in Safari or in the app, sees the calls as they are made, the court from above,
   each call close up and the score, and with a match on can give points, give a let and take the last one back. It
   can't pause, mute, stop or overrule anything: the phone on the fence calls the lines, and its chair calls the score.

   The second phone is another Apple Watch over the internet. What the fence phone sends is the Watch's STATE
   (src/core/watch.js), extended below; what the second phone sends are three of the Watch's COMMANDS, point, undo and
   let, which the fence phone answers through the very handlers that answer the Watch's (src/watch.js). Between the two
   phones is a small server (netlify/lib/live.mjs, on Netlify, with Netlify Blobs): the fence phone pushes to it, the
   second phone asks it, and nothing goes from one phone to the other directly. Set out here, in one place, and used
   by both phones and the server. Plain JavaScript: no React, no Expo.

   A LINK is https://line-umpire.netlify.app/l/<id>. The id is 18 random bytes in base64url (24 characters, 144 bits):
   it can't be guessed, and anyone holding it can follow. The fence phone alone also holds the write KEY (32 random
   bytes, 43 characters), which the server keeps only as its SHA-256: without it nothing can be pushed or stopped.

   THE STATE (the fence phone to the second, through the server): the Watch's STATE as watchState makes it, with
     v, ready, hint, calling, paused, muted, demo, session, total, outs, play   as the Watch's
     lines     'singles' or 'doubles' (the Watch has it only as metres, in play)
     faults    of the outs, how many were serves out of their box ("7 out · 2 faults")
     match     the Watch's MATCH (names, sets, games, points, server, line, over, winner, canUndo, second, canLet:
               second and canLet only from a fence phone that has Let, 30 November 2026), and with it, so the second
               phone can show a point it gives at once, before the fence phone has answered:
                 setup   the match's setup (src/core/match.js: kind, players' first names, server, near, format,
                         fromOuts)
                 won     who won each point so far, in order, one character a point: "0110…"
                 lets    how many lets the match has had (from a fence phone that has Let), so the second phone sees
                         its let taken; letLast, whether the latest thing done was a let (Undo would take it back)
     sentAt    when the fence phone sent it (ms, its own clock)
   and without two of the Watch's: `court` (the painted lines: the second phone has them, src/core/geometry.js) and
   `calls`, which go by number instead, below, so a long session isn't sent again with every change. Like the
   Watch's, only what is there: no nulls.

   A LIVE CALL: a judged call as a session's file keeps it (src/screens/Calling.js says what each field is), with its
   number in the session, so the second phone reads it with review.js readCall exactly as the phone's own screens do:
     n         its number in the session, from 1 (session's own: a newer call never renumbers it)
     called    'in', 'out', 'out, muted', 'fault', 'fault, muted' or 'too close'
     x, y      where it landed (metres); half 'near' or 'far'
     margin    metres from the line to the ball's mark, negative when out; line, the line it was judged against
     doubt     metres, where calling kept it, and doubtSpeed, its part from the ball's speed, where it has one; path
               [[s, x, y], …] its way in, where there is one (src/core/path.js)
     serve     only for a serve: 'deuce', 'ad' or 'either'; second: true for a second serve in a match
   What only the file needs (the camera's clock, the ball network's notes, the score as the call was made) isn't sent.

   THE SERVER (netlify/lib/live.mjs; every answer JSON, an error as { error: "what to do" } and nothing more):
     POST   /api/live                  the fence phone opens a link: { id, key, link }
     POST   /api/live/<id>             the fence phone pushes, with Authorization: Bearer <key>:
                                         { v, session, state?, calls?, answers? }
                                       state only when it has changed; calls those of `session` the server doesn't
                                       have yet (at most LIMITS.callsPerPush); answers to the second phone's commands.
                                       A push with nothing new is a heartbeat. Answer: { ok, now, session, have,
                                       commands }: `have`, the highest call number the server keeps of `session`, so
                                       the phone knows what to send next; `commands`, what the second phone asked
                                       for since the last push ({ id, action, player?, age }: age, ms since the server
                                       took it)
     DELETE /api/live/<id>             the fence phone stops sharing (with its key): everything but the fact that it
                                       stopped is deleted at once
     GET    /api/live/<id>?after=<n>&session=<s>&seen=<sentAt>
                                       the second phone asks: { v, now, heard, state, session, have, first, calls,
                                       more, answers }. calls: those after n of `session` (all from the first kept, if
                                       the session isn't s), at most LIMITS.callsPerRead, oldest first; more: there are
                                       more to ask for; heard: when the fence phone was last heard, on the server's
                                       clock, as now is; answers: the fence phone's answers to commands
                                       ({ id, ok, error? }) of the last minute. state is left out, with same: true,
                                       when its sentAt is `seen` (the second phone has it already)
     POST   /api/live/<id>/command     the second phone asks for a point, Undo or a let: { id, action: 'point', player:
                                       0 or 1 }, { id, action: 'undo' } or { id, action: 'let' } (id: its own, to find
                                       the answer by). 202 { ok, id }. The server takes only these three
                                       (LIVE_COMMANDS): 'let' from the site deployed with it, 30 November 2026
   A link that has stopped answers 410 { stopped: true }; one not heard from for LIMITS.idle (12 hours), 410
   { gone: true }, and it is deleted; one that never was, 404 { gone: true }. Nothing of a session is kept after it:
   the calls and commands go when the fence phone stops sharing, and an hourly clean-up deletes anything idle. */
import { give, lastLet, letsOf, setupOf, takeBack } from './match.js';
import { pathOf } from './path.js';
import { countsWords, readCall } from './review.js';
import { matchForWatch, watchState } from './watch.js';

export const LIVE_FORMAT = 1;
export const LIVE_ORIGIN = 'https://line-umpire.netlify.app';
export const LIVE_COMMANDS = ['point', 'undo', 'let'];

/* The limits, so a stray link (or a broken phone) can't fill the server's store, and nothing waits too long. */
export const LIMITS = {
  body: 65536, // a push's body, at most (characters)
  state: 16384, // a state
  call: 1024, // one call
  callsPerPush: 100, // the calls one push carries: more go in the next
  callsKept: 1000, // the calls the server keeps of a session, the latest (as Calling keeps them to look at)
  callsPerRead: 200, // the calls one read hands the second phone
  page: 50, // calls in one stored piece
  command: 512, // a command's body
  commandsQueued: 10, // commands waiting for the fence phone
  commandFresh: 20000, // a command older than this is let go: the second phone has stopped waiting for its answer
  answers: 10, // answers kept for the second phone, each for a minute
  answerKeeps: 60000,
  sessions: 200, // links open at once
  idle: 12 * 3600 * 1000, // a link not heard from for this long is gone
  heardEvery: 5000, // a heartbeat is written down at most this often
  liveWithin: 15000, // the second phone says Live while the fence phone was heard this recently
};

const ID = /^[A-Za-z0-9_-]{24}$/;
const KEY = /^[A-Za-z0-9_-]{43}$/;
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const r3 = (v) => Math.round(v * 1000) / 1000;
const SERVES = ['deuce', 'ad', 'either'];
// a call's way in: the points nearest the bounce, at most
const PATH_POINTS = 8;

export const idOk = (id) => typeof id === 'string' && ID.test(id);
export const keyOk = (key) => typeof key === 'string' && KEY.test(key);
export const linkFor = (id, origin = LIVE_ORIGIN) => `${origin}/l/${id}`;

// The id in a link as it was pasted or typed (with or without its address, with words round it), or null.
export function idFromLink(text) {
  const t = String(text == null ? '' : text).trim();
  const m = /\/l\/([A-Za-z0-9_-]{24})(?![A-Za-z0-9_-])/.exec(t);
  if (m) return m[1];
  return ID.test(t) ? t : null;
}

// A link iOS hands the app from 0.4.0 on (the site's address, /l/…; App.js useLinkFollowed), and whether a build of
// this version is tied to the site's address, so the iPhone's Camera opens a link in the app (Follow.js says so).
export const LINK_SITE = /^https:\/\/line-umpire\.netlify\.app\/l\//i;
export function tiedToSite(version) {
  const [a, b] = String(version || '0').split('.').map(Number);
  return a > 0 || (a === 0 && b >= 4);
}

// The id in a page's path, /l/<id>, or null.
export function idFromPath(path) {
  const m = /^\/l\/([A-Za-z0-9_-]{24})\/?$/.exec(String(path || ''));
  return m ? m[1] : null;
}

// ---------- what the fence phone sends ----------

/* A call for the second phone, from a call as review.js readCall makes it (Calling keeps the session's so): a LIVE
   CALL, or null for one without its number or with nowhere to put it. */
export function liveCall(c) {
  if (!c || !Number.isInteger(c.n) || c.n < 1 || !finite(c.x) || !finite(c.y)) return null;
  const serve = SERVES.includes(c.serve) ? c.serve : null;
  const called = c.verdict === 'close' ? 'too close' : c.verdict === 'in' ? 'in' : `${serve ? 'fault' : 'out'}${c.muted ? ', muted' : ''}`;
  const call = { n: c.n, called, x: r3(c.x), y: r3(c.y), half: c.half === 'near' || c.half === 'far' ? c.half : c.y > 0 ? 'far' : 'near' };
  if (finite(c.margin)) call.margin = r3(c.margin);
  if (typeof c.line === 'string' && c.line) call.line = c.line;
  if (finite(c.doubt) && c.doubt > 0) call.doubt = r3(c.doubt);
  if (call.doubt && finite(c.doubtSpeed) && c.doubtSpeed > 0) call.doubtSpeed = r3(c.doubtSpeed);
  const path = pathOf(c.path);
  if (path) call.path = path.slice(-PATH_POINTS).map(([s, x, y]) => [r3(s), r3(x), r3(y)]);
  if (serve) {
    call.serve = serve;
    if (c.second) call.second = true;
  }
  return call;
}

// A LIVE CALL read back, as the phone's own screens have it (review.js readCall); null for anything else.
export function readLiveCall(c) {
  if (!c || typeof c !== 'object' || !Number.isInteger(c.n) || c.n < 1 || typeof c.called !== 'string') return null;
  if (!finite(c.x) || !finite(c.y)) return null;
  return readCall(c, c.n);
}

/* The calls to send next: those after number `have` (the highest the server keeps of this session), oldest first,
   at most `most`. `calls` are the session's, oldest first, as readCall makes them. */
export function callsToSend(calls, have = 0, most = LIMITS.callsPerPush) {
  const out = [];
  for (const c of Array.isArray(calls) ? calls : []) {
    if (!c || !(c.n > have)) continue;
    const call = liveCall(c);
    if (call) out.push(call);
    if (out.length >= most) break;
  }
  return out;
}

/* The match as the second phone is sent it: the Watch's MATCH, its setup, who won each point and how many lets it has
   had. null for none. serve: what Calling knows of the serve to come ({ second, canLet }: the Watch's MATCH has it). */
export function liveMatch(match, serve = null) {
  const board = matchForWatch(match, serve);
  if (!board) return null;
  return { ...board, setup: setupOf(match.setup), won: match.points.map((p) => (p.to === 1 ? '1' : '0')).join(''), lets: letsOf(match).length, letLast: !!lastLet(match) };
}

/* The whole state, from the parts the screens give (src/watch.js): the Watch's, and `game`, the match being played
   itself (src/core/match.js), where the Watch has only its scoreboard. */
export function liveState(parts = {}) {
  const { calls, court, match, ...watch } = watchState(parts);
  const a = parts.app || {};
  const s = parts.session || {};
  const lines = (parts.calling && parts.calling.lines) || a.lines;
  const state = { ...watch, v: LIVE_FORMAT, lines: lines === 'doubles' ? 'doubles' : 'singles', faults: finite(s.faults) ? s.faults : 0 };
  const m = liveMatch(parts.game, parts.match);
  if (m) state.match = m;
  return state;
}

/* When the fence phone sends: never two at once, a change about a second after the one before at most (and a moment
   after it, so a burst of changes goes as one), a heartbeat when nothing has changed (every second while a match is
   on, as a point may be waiting on the server; every five seconds otherwise, to say it is still there), and after a
   failure, again after 1, 2, 4, 8 and then every 15 seconds. Each moment is given (ms), so it can be tested without a
   clock. */
export const PACE = { every: 1000, settle: 120, beat: 1000, idleBeat: 5000, retry: [1000, 2000, 4000, 8000, 15000] };

export class Pacer {
  constructor(pace = PACE) {
    this.pace = pace;
    this.last = -Infinity;
    this.dirtyAt = null;
    this.busy = false;
    this.fails = 0;
    this.failedAt = null;
  }

  // something to send has changed
  changed(now) {
    if (this.dirtyAt == null) this.dirtyAt = now;
  }

  // a send has started: it carries everything changed until now
  started(now) {
    this.busy = true;
    this.last = now;
    this.dirtyAt = null;
  }

  // it has finished: ok, or not (what it carried is sent again with the next)
  finished(now, ok) {
    this.busy = false;
    if (ok) {
      this.fails = 0;
      this.failedAt = null;
    } else {
      this.fails += 1;
      this.failedAt = now;
    }
  }

  // ms until the next send should start (0: now), or null while one is on its way. quick: a match is on.
  wait(now, quick = false) {
    if (this.busy) return null;
    const p = this.pace;
    if (this.fails > 0) return Math.max(0, this.failedAt + p.retry[Math.min(this.fails, p.retry.length) - 1] - now);
    const beat = this.last + (quick ? p.beat : p.idleBeat);
    if (this.dirtyAt == null) return Math.max(0, beat - now);
    const change = Math.max(this.dirtyAt + p.settle, this.last + p.every);
    return Math.max(0, Math.min(change, beat) - now);
  }
}

// ---------- what the second phone does with it ----------

/* The calls the second phone keeps: what it has (oldest first, as readCall makes them) with those just read, each
   once, in order, the latest `most`. */
export function mergeCalls(have, incoming, most = LIMITS.callsKept) {
  const byN = new Map();
  for (const c of have || []) if (c && Number.isInteger(c.n)) byN.set(c.n, c);
  for (const raw of Array.isArray(incoming) ? incoming : []) {
    const c = readLiveCall(raw);
    if (c) byN.set(c.n, c);
  }
  return [...byN.values()].sort((a, b) => a.n - b.n).slice(-most);
}

// "38 calls · 7 out · 2 faults", from the state's counts.
export function liveCounts(state) {
  if (!state) return '';
  const total = finite(state.total) ? state.total : 0;
  return countsWords({ calls: total, out: finite(state.outs) ? state.outs : 0, faults: finite(state.faults) ? state.faults : 0 });
}

// How long ago, in words short enough for the second phone's pill: "40 s ago", "2 min ago", "3 h ago".
export function agoWords(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  return `${Math.floor(m / 60)} h ago`;
}

/* What the second phone says about the link, as a pill and a sentence: { tone, title, detail }. tone: 'live' (green),
   'warn' (yellow), 'quiet' (grey) or 'gone'.
     reached   the server has answered at least once
     ended     the link has ended: 'stopped' (the fence phone stopped sharing) or 'gone' (it isn't there)
     offline   this phone can't reach the server just now
     age       ms since the fence phone was last heard
     state     the latest STATE, or null before the first */
export function followStatus({ reached = false, ended = null, offline = false, age = 0, state = null } = {}) {
  if (ended === 'stopped') return { tone: 'gone', title: 'Sharing has stopped', detail: 'The phone on the fence stopped sharing its calls. Ask for a new link to follow it again.' };
  if (ended) return { tone: 'gone', title: 'This link has ended', detail: 'The phone on the fence isn’t sharing on this link any more. Ask for a new one.' };
  if (offline) return { tone: 'warn', title: 'No connection', detail: 'This phone can’t reach the internet. It keeps trying, and catches up when it can.' };
  if (!reached) return { tone: 'quiet', title: 'Connecting…', detail: '' };
  if (state && age > LIMITS.liveWithin) {
    return { tone: 'warn', title: `Last heard from the phone ${agoWords(age)}`, detail: 'The phone on the fence may have lost its connection. Its calls carry on, and show here once it is back.' };
  }
  if (!state) return { tone: 'quiet', title: 'Waiting for the phone', detail: 'The calls show here as soon as the phone on the fence sends them.' };
  if (!state.calling) {
    return state.session
      ? { tone: 'quiet', title: 'Calling has stopped', detail: 'These are the calls of the last session. A new session shows here when calling starts again.' }
      : { tone: 'quiet', title: 'Waiting for calling to start', detail: 'The calls show here as soon as the phone on the fence starts calling.' };
  }
  if (state.paused) return { tone: 'warn', title: 'Live · Paused', detail: 'Calls are paused until the court is checked on the phone on the fence.' };
  if (state.demo) return { tone: 'live', title: 'Live · A made-up rally', detail: 'The phone on the fence is playing Try It Here: these calls are made up.' };
  return { tone: 'live', title: 'Live', detail: '' };
}

/* The match as the second phone's STATE has it, made into a match match.js can play on (when it was started and
   when each point was given aren't sent: nothing here needs them); null if it can't be. */
export function matchFromLive(m) {
  if (!m || typeof m !== 'object' || !m.setup || typeof m.won !== 'string' || !/^[01]*$/.test(m.won)) return null;
  return { started: new Date(0).toISOString(), setup: setupOf(m.setup), points: [...m.won].map((ch) => ({ to: ch === '1' ? 1 : 0, by: 'live', t: 0 })), ended: null };
}

/* A command from the second phone, as it will turn out if the fence phone takes it: the match (in the STATE's form)
   with the point given or taken back, worked out by the same scoring (match.js), so it shows at once. A let changes
   no score here (one more let, the latest thing done), as the second phone can't know whether it takes back a fault:
   the fence phone's state says; and Undo, where the latest thing done was a let (letLast), takes that let back. null
   where nothing would change (the match over, nothing to take back, a let not open now) or it can't be told. */
export function predicted(m, command) {
  const match = matchFromLive(m);
  if (!match || !command) return null;
  const lets = Number.isInteger(m.lets) ? m.lets : 0;
  if (command.action === 'let') return m.over || m.canLet !== true ? null : { ...m, lets: lets + 1, letLast: true, canUndo: true };
  if (command.action === 'undo' && m.letLast && lets > 0) return { ...m, lets: lets - 1, letLast: false, canUndo: match.points.length > 0 };
  let next = match;
  if (command.action === 'point' && (command.player === 0 || command.player === 1)) next = give(match, command.player, 'live', 0).match;
  else if (command.action === 'undo') next = takeBack(match).match;
  if (next === match) return null;
  const guess = liveMatch(next, { second: false, canLet: m.canLet !== false });
  // what only a fence phone with Let sends stays as it was sent (a let isn't a point)
  return Number.isInteger(m.lets) ? { ...guess, lets } : (({ second, canLet, lets: l, letLast, ...rest }) => rest)(guess);
}

// A command's own id: short, random enough that two from one phone never meet.
export function commandId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
