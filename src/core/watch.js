/* The Apple Watch app (targets/watch) and the iPhone app speak in two small formats, set out here and nowhere else.
   The iPhone sends the Watch its STATE whenever it changes; the Watch sends the iPhone COMMANDS. Both are plain values
   (strings, numbers, true and false, lists and objects of them), as WatchConnectivity carries them: never null, and
   never undefined (the iPhone's module drops either). The Swift that reads the state and sends the commands is
   targets/watch/WatchLink.swift; src/watch.js sends and answers on the iPhone. Plain JavaScript: no React, no Expo.

   THE STATE (the iPhone to the Watch)
     v         1, this format
     sentAt    when the iPhone sent it (ms since 1970, the iPhone's clock): one arriving after a newer one is ignored
     ready     a court is set on the iPhone, so Start Calling can go
     hint      what to do on the iPhone first, when something is needed there ('' when nothing is): "Set up the court
               on your iPhone first.", "Check the court’s lines on your iPhone."
     calling   the Calling screen is up on the iPhone (Try It Here's made-up rally too: see demo)
     paused    calls are paused until the court is checked on the iPhone
     muted     the iPhone doesn't say "Out" (the calls are still judged, and still tapped on the wrist)
     demo      the calls are Try It Here's made-up rally, not a court's
     session   when the calls' session began (an ISO time; '' before the first): a new one starts a new list. The
               last session's calls stay after calling stops, until the next begins
     total     how many calls the session has had; outs: how many of them were out
     calls     the session's latest calls (at most CALLS_KEPT), oldest first; call n of the session is
               calls[n - 1 - (total - calls.length)]. Each is a CALL, below
     play      [half the width, half the length] of the court being played, metres to the lines' outer edges: a
               call's line is drawn from these (singles 4.115, doubles 5.485; 11.885)
     court     the court's painted lines as rectangles [x0, x1, y0, y1], metres (geometry.js STRIPS), for drawing a
               call from above
     route     where the iPhone's sound goes ("JBL Flip 6", "Speaker"): added by the iPhone's module itself
     match     the match being scored on the iPhone, as a MATCH below; absent while none is

   A CALL, in the form the calls are kept for looking back (src/core/review.js readCall): what was decided, and where
   the ball landed on the court as src/core/geometry.js measures it (metres from the middle of the net: x across,
   right as seen from the iPhone; y along, away from it):
     verdict   'out', 'in', or 'close' (measured out, by less than the camera can tell there: not called)
     margin    metres from the line to the ball's mark, negative when out ("Out by 4.2 cm": −0.042)
     line      'baseline' or 'sideline': the line it was judged against
     x, y      where it landed
     doubt     metres: how far off the camera's measurement may be at that spot (the call's own `doubt`, as calling
               kept it, else worked out from the court)
     path      optional: [[x, y], …] the ball's way across the ground into the bounce, in order, ending where it
               landed: the call's own way in (src/core/path.js, kept as [[s, x, y], …] with s the seconds before the
               bounce), its points before the bounce with the bounce after them. Drawn when there
     serve     only for a serve: the box it was judged against, 'deuce' or 'ad' (the court served from), or 'either'
               (the box couldn't be told: only the lines both boxes share were judged). A serve out of its box is a
               fault: verdict 'out', and `line` the box's ('service line', 'centre line', 'sideline', or in doubles
               'singles sideline'), so a Watch app from before serves were called (0.3.0) shows it as an "OUT" by the
               service line; from the next build the Watch shows "FAULT" and draws the box's line
     box       with serve: that box, [x0, x1, y0, y1], metres to its lines' outer edges (geometry.js serveRect)

   A MATCH, the match being played (src/core/match.js), as its scoreboard shows it (score.js scoreboard,
   docs/scoring.md), side 0 and side 1 always in that order:
     names     each side's name, [side 0's, side 1's]: a first name, or "Ana & Ben" in doubles; the Point buttons'
               words
     sets      each finished set's games, [[6, 4], …] (a match tie-break's points in its place)
     games     the set in play, [side 0's, side 1's]
     points    the game in play as a scoreboard shows it: ['30', '15'], ['40', '40'] at deuce, ['Ad', '40'] at
               advantage, a tie-break's points ['5', '4']; ['', ''] once the match is over
     server    the side serving the next point (0 or 1)
     line      the whole score on one line, as the iPhone shows it: "6–4 · 3–2 · 30–15"
     over      the match is over; winner: 0 or 1 (−1 until then)
     canUndo   something can be taken back (the iPhone's Undo: any point played, the winning one too, or a let given
               since the last point)
     second    the serve to come is a second serve: a fault has been called on the point being played (new with lets,
               30 November 2026; a Watch app from before reads only what it knows, and ignores this and the next)
     canLet    a let can be given now (the iPhone's Let: a match being played, and the last serve is what it would be
               about: not in the middle of a rally, src/core/umpire.js letOpen)

   THE COMMANDS (the Watch to the iPhone). Each carries `at` (ms since 1970, the Watch's clock) and an `id`; the
   iPhone answers each with { ok: true } or { ok: false, error: "what to do instead" } (src/watch.js). A command not
   answered within 15 seconds is answered by the iPhone's module, { ok: false, unanswered: true }, and the iPhone
   lets go of a command more than 14 seconds old, as the Watch has been told it didn't happen.
     { action: 'start' }               Start Calling (the iPhone goes to Calling, once a court is set)
     { action: 'stop' }                Stop calling
     { action: 'mute', on: true }      Mute the calls (on: false to hear them again)
     { action: 'point', player: 0 }    a point to side 0 or 1: the iPhone keeps the score and announces it, as for its
                                       own Point button (match.js give, by 'watch')
     { action: 'undo' }                take the last point back, however it was given, or a let given since it
                                       (match.js takeBack)
     { action: 'let' }                 a let: the last serve is played again, the same serve, first or second
                                       (match.js giveLet, by 'watch'); answered, when done, with `said`, what the
                                       chair says ("Let. Second service."). From the next Watch build; the iPhone
                                       takes it from any Watch, and from the live link's second phone
     { action: 'sync' }                send the state again (the Watch app opening): answered by the module itself */

import { doubtAt } from './calls.js';
import { COURT, STRIPS, serveRect } from './geometry.js';
import { canTakeBack, scoreboard, stateOf } from './match.js';
import { pathOf } from './path.js';

export const WATCH_FORMAT = 1;
// the calls the Watch is sent at most: about 300 bytes each, and a state must stay well inside WatchConnectivity's
// 65,536 bytes
export const CALLS_KEPT = 50;
// a call's path: the points nearest the bounce, at most
const PATH_POINTS = 16;
export const COMMANDS = ['start', 'stop', 'mute', 'point', 'undo', 'let', 'sync'];

const r3 = (v) => Math.round(v * 1000) / 1000;
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const VERDICTS = ['out', 'in', 'close'];

/* A call for the Watch, from a call as review.js readCall makes it (Calling keeps the session's so, and the Watch is
   sent the latest), or one as Calling lists it ({ out, close, margin, line, x, y, … }, the umpire's call event), or
   one already in the CALL form. cal (the court found) gives the doubt where a call doesn't carry its own. A call with
   nowhere to put it is null. */
export function callForWatch(c, cal = null) {
  if (!c || !finite(c.x) || !finite(c.y)) return null;
  const verdict = VERDICTS.includes(c.verdict) ? c.verdict : c.close ? 'close' : c.out ? 'out' : 'in';
  let doubt = finite(c.doubt) ? c.doubt : 0;
  if (!finite(c.doubt) && cal && cal.ok) {
    try { doubt = doubtAt(cal, c.x, c.y); } catch (e) { doubt = 0; }
  }
  const call = {
    verdict,
    margin: finite(c.margin) ? r3(c.margin) : 0,
    line: typeof c.line === 'string' ? c.line : '',
    x: r3(c.x),
    y: r3(c.y),
    doubt: finite(doubt) ? r3(Math.max(0, doubt)) : 0,
  };
  const path = wayForWatch(c.path, call.x, call.y);
  if (path) call.path = path;
  const box = SERVE_BOXES.includes(c.serve) ? boxForWatch(c) : null;
  if (box) {
    call.serve = c.serve;
    call.box = box;
  }
  return call;
}

const SERVE_BOXES = ['deuce', 'ad', 'either'];

/* A serve's box as the Watch draws it, [x0, x1, y0, y1]: a call's own (a CALL's list, or readCall's { x0, … }), else
   worked out from where it landed: the box is on the receiver's half, so the server is at the other end. */
function boxForWatch(c) {
  const four = Array.isArray(c.box) ? c.box : c.box && typeof c.box === 'object' ? [c.box.x0, c.box.x1, c.box.y0, c.box.y1] : null;
  if (four && four.length === 4 && four.every(finite)) return four.map(r3);
  const half = c.half === 'near' || c.half === 'far' ? c.half : c.y > 0 ? 'far' : 'near';
  const r = serveRect(half === 'far' ? 'near' : 'far', c.serve === 'either' ? null : c.serve);
  return [r.x0, r.x1, r.y0, r.y1].map(r3);
}

/* A call's way in as the Watch draws it: [[x, y], …] in order, into the bounce and ending at it (x, y). From the way
   in as calls keep it ([[s, x, y], …], s seconds before the bounce: path.js pathOf), or from a CALL's own [[x, y], …].
   Points after the bounce, which a later version may keep (s > 0), follow it. At most PATH_POINTS, those nearest the
   bounce; null for none. */
function wayForWatch(path, x, y) {
  if (!Array.isArray(path) || !path.length) return null;
  let points;
  const kept = Array.isArray(path[0]) && path[0].length >= 3 ? pathOf(path) : null;
  if (kept) {
    const before = kept.filter((p) => p[0] < 0).map((p) => [r3(p[1]), r3(p[2])]);
    const after = kept.filter((p) => p[0] > 0).map((p) => [r3(p[1]), r3(p[2])]);
    points = before.concat([[x, y]], after);
  } else {
    points = path.filter((p) => Array.isArray(p) && p.length === 2 && finite(p[0]) && finite(p[1])).map((p) => [r3(p[0]), r3(p[1])]);
  }
  if (points.length < 2) return null;
  // the points nearest the bounce, in their order
  let from = 0;
  if (points.length > PATH_POINTS) {
    let near = 0;
    points.forEach((p, i) => { if (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(points[near][0] - x, points[near][1] - y)) near = i; });
    from = Math.max(0, Math.min(points.length - PATH_POINTS, near - Math.floor(PATH_POINTS / 2)));
  }
  return points.slice(from, from + PATH_POINTS);
}

const sideName = (name, i) => {
  const n = String(name == null ? '' : name).trim();
  return n || `Player ${i + 1}`;
};

/* A match for the Watch, from the match being played (src/core/match.js: { started, setup, points, lets, ended }), as
   its scoreboard shows it (scoreboard(stateOf(match))); null for no match. serve: what Calling knows of the serve to
   come, { second, canLet } (without it, a first serve, and a let can be given while the match is on). */
export function matchForWatch(match, serve = null) {
  if (!match || !match.setup || !Array.isArray(match.points)) return null;
  const state = stateOf(match);
  if (!state) return null;
  const b = scoreboard(state);
  return {
    names: [sideName(b.names[0], 0), sideName(b.names[1], 1)],
    sets: b.sets.map((g) => [g[0] | 0, g[1] | 0]),
    games: [b.games[0] | 0, b.games[1] | 0],
    points: [String(b.points[0]), String(b.points[1])],
    server: b.server === 1 ? 1 : 0,
    line: String(b.line || ''),
    over: !!b.over,
    winner: b.over && (b.winner === 0 || b.winner === 1) ? b.winner : -1,
    canUndo: canTakeBack(match),
    second: !b.over && !!(serve && serve.second),
    canLet: !b.over && !(serve && serve.canLet === false),
  };
}

// The painted lines, to the millimetre.
const COURT_LINES = STRIPS.map((r) => r.map(r3));

/* The whole state, from its parts as the screens give them (src/watch.js):
     app      { ready, hint, lines }: from the app's shell, always there
     calling  { paused, muted, demo, hint, lines }: while the Calling screen is up, else null
     session  { session, demo, calls, total, outs }: the latest session's calls, kept after calling stops
     match    a MATCH (matchForWatch), or null */
export function watchState({ app = null, calling = null, session = null, match = null } = {}) {
  const a = app || {};
  const lines = (calling && calling.lines) || a.lines;
  const s = session || {};
  const calls = Array.isArray(s.calls) ? s.calls.filter(Boolean).slice(-CALLS_KEPT) : [];
  const total = Math.max(calls.length, finite(s.total) ? s.total : 0);
  const state = {
    v: WATCH_FORMAT,
    ready: !!a.ready,
    hint: String((calling ? calling.hint : a.hint) || ''),
    calling: !!calling,
    paused: !!(calling && calling.paused),
    muted: !!(calling && calling.muted),
    demo: calling ? !!calling.demo : !!s.demo,
    session: typeof s.session === 'string' ? s.session : '',
    total,
    outs: finite(s.outs) ? s.outs : calls.filter((c) => c.verdict === 'out').length,
    calls,
    play: [lines === 'doubles' ? COURT.halfD : COURT.halfS, COURT.halfL],
    court: COURT_LINES,
  };
  if (match) state.match = match;
  return state;
}
