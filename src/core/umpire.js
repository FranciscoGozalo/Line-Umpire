/* The umpire: follows the ball frame by frame, finds each bounce, and decides whether to call it.

   It works on what the camera's ball finder reports: for each frame, its time and the spots that look like a
   ball (position in pixels, size). Nothing here knows when a racket hits the ball; instead it counts the times
   the ball crosses the net in the picture:
     · a bounce with no crossing since the last one is a second bounce, or a player bouncing the ball: it is not
       called. Near a baseline and straight down, it is the server bouncing the ball before serving: the serve is
       next, and from that end;
     · the first bounce that has crossed the net after the ball has been away for a while (or after the server
       bounced it, or after a fault) is the serve's, judged against its service box (below);
     · any other bounce is called against the half it landed in (the baseline and the sidelines).
   Finding the bounce: a smooth curve is fitted to the flight just before a moment and another to the flight
   just after; where two curves fit much better than one, and the ball turns upward there, it bounced.

   The serve. Its box is diagonally opposite the server (geometry.js serveRect: the service line, the centre service
   line, the singles sideline and the net). Which box:
     · in a match, from the scoreboard (serveFrom: the server's end and court), exactly;
     · otherwise from the ball's way in (path.js flightInto, over the serve's flight), followed back to the server's
       baseline: from right of the centre mark, as the server sees it, is a serve from the deuce court. Where it
       passes within `sure` of the centre mark, or can't be fitted, the box can't be told, and only the lines the two
       boxes share are judged (the service line, the singles sideline, the net), never the centre line: a wrong box is
       never called. On the simulator the way in, followed back, was never more than 0.15 m to the wrong side of the
       centre mark; `sure` is 1 m, as a real serve curves sideways in flight, which the simulator's doesn't.
   Which end serves: the match's; else the end the server was seen bouncing the ball at, or served from before a
   fault; else the end across the net from the bounce. Before the serve:
     · a ball landing on the server's own half (one sent back to the server between points, or a toss caught and
       bounced again) is not the serve, and is not called;
     · with no server known, one landing more than `sent` past a service line was sent to the server: the server is at
       that end, and the serve is still to come;
     · one landing more than `far` from the service boxes otherwise, or with nothing to show it was the serve (no way
       in fast enough from across the net: in a match too, since 2 December 2026, as what the camera took for the
       serve's bounce may be something else, and judged against a box, smaller than the court, would more often be a
       "Fault"), is taken as the serve and not judged, as every serve was before serves were called; the rally after
       it is called as ever.
   If in doubt, it's in: a serve measured out by less than the camera can tell is good. After a fault the next bounce
   across the net is a serve again, the second, from the same end, even after a pause of up to `again` seconds.
   The point's start. Without a match, the ball away for `gap` seconds, or the server seen bouncing the ball. In a
   match, also a point given or taken back on the scoreboard (serveFrom's `point`), from the next frame on, whether or
   not the ball was away: between points it is often in sight (sent back to the server, bounced, picked up), and a
   serve was then judged as a rally ball. Without a match nothing else says a point is over. The court a serve is
   from: the match's; else its way in followed back to the server's baseline; else, where that passes too near the
   centre mark, where the server was seen bouncing the ball (more than serve.side from the centre mark).

   A let. The phone can't see one (the ball clipping the net and landing in its box): it takes that serve as good. In
   a match, the Let button says so (match.js giveLet), and the umpire is told (letServe): the serve is to come again,
   from the same end into the same box, so the next bounce across the net is judged as that serve, not as a rally
   ball. A let is given only while it is about the last serve (letOpen): while a serve is due, while the ball has been
   away, or within `letWithin` seconds of the serve's bounce; not in the middle of a rally, where it would have the
   next rally ball judged as a serve.

   The doubt. Every call, a rally ball's and a serve's alike, carries the doubt it is to be judged with (`doubt`,
   metres: calls.js doubtFor): the spot's, grown by the ball's speed across the line it was judged against, from its
   way in over the last quarter second (path.js flightInto, as Calling keeps it), and that speed's part on its own
   (`doubtSpeed`, absent where the way in couldn't be fitted, when the doubt is the spot's alone). Its strength is
   `speedDoubt` (calls.js SPEED_DOUBT; 0, the spot's alone, as before 30 November 2026).

   The ball network as a second opinion (opts.ballNet: src/tuning.js BALL_NET, given only while Neural Ball Finder is
   switched on and the build has the network; docs/ball-net.md): a bounce the umpire would call is held until the
   network has judged the frames either side of it, and called only if the network saw the ball in both, where the
   umpire's own two curves put it. Otherwise it is not called, and is kept in letGo with what the network saw, as any
   other bounce let go. Its answers come from the camera (netSaid), and the umpire asks the camera to look at the
   frames around each bounce it holds (netAsks). Only while the network is working: until the camera says it is ready
   (netReady, from the status's netState; ready unless told otherwise), once it has failed, and while it has gone
   quiet (no answer at all from a little before a held bounce's frames to the end of its hold: Core ML refusing, say),
   calls are made by the standard finder alone, at once, as without it; calls held when it stops are made then, not
   lost, and each time the standard finder takes over, or the network back, it is noted in netChanges.
   Without opts.ballNet none of this runs, and the umpire is exactly as it was.

   The ball network as a finder too (ballNet.finds, on unless set false; 1 December 2026, after a real clip on which
   the standard finder found none of 8 bounces and called "Out" on a yellow top): while the network is working, the
   track is made from both finders together, as timed observations. A spot of the network's (confidence minConfidence
   or more) is the ball, seen, at its frame's time, with the size of the standard finder's spot under it where there
   is one; a spot of the standard finder's is kept where the network confirms it or hasn't looked, and dropped where
   the network looked at it, in that frame or within `drop` seconds of it, and saw no ball there (a shirt, a racket,
   a ball lying still). Where the standard finder sees nothing (the far half, mostly), the network's spots, one every
   1/30 of a second, carry the track alone. Its answers come a few frames after the frames they are about, so the
   track is followed that much behind the camera (the most an answer has lately taken, `wait` at most), every frame
   in order; the stretch of flight fitted around a moment is made long enough to hold as many of the track's spots as
   it would at the camera's own rate (minPre, minPost), however far apart they are; and a track is begun only from a
   spot of the network's. Calls still go out only once the network has seen the ball either side of the bounce.

   A racket hit is never a bounce. Near the phone a hit looks like one: the ball comes towards the phone, turns, and
   goes up and away. Three things tell them apart, with or without the network:
     · the turn itself (2 December 2026; decide says what a bounce can and can't do to the ball's way in the
       picture): a hit sends the ball up and back faster than it came, which no bounce does;
     · its size: the ball at the racket, a metre up, is nearer the phone than the ground its picture lands on, so it
       looks bigger than a ball on the ground there would. Checked for one too big wherever it is, allowing for the
       smear of a fast ball and the soft edge of a squeezed video (blur, soft: on Francisco's 60 fps clips real
       bounces measured 1.4 to 3.7 times a ground ball's size), and more than two of the finder's steps across (it
       measures in steps of 2 pixels, `sizeStep`). Too small is still checked only where a ground ball would be
       `smallFrom` pixels (5) or more, as before;
     · the net crossings in order: only a crossing before the bounce counts for it. The umpire decides a bounce a few
       frames after it; by then the ball, hit up and away, may have crossed the net's top in the picture, and that
       crossing, after the hit, made the hit look like a ball that had come across the net. Not called, the hit leaves
       the crossings as they were, so the ball it sent over is judged where it lands.
   Not called either: a second bounce (secondBounce: the ball's flight into it, fitted as one throw, comes back down
   to the last bounce taken on that half) and a ball at the net's foot (netFoot), which came off the net. */

import { BALL_R, COURT, lstsq, toCourt, calProject, judge, rallyRect, serveRect } from './geometry.js';
import { doubtFor, SPEED_DOUBT } from './calls.js';
import { edgeNearest } from './closeup.js';
import { flightInto } from './path.js';

export const UMPIRE_DEFAULTS = {
  // On the near half the ball is big and the bounce sharp; on the far half it is a few pixels, so the umpire
  // looks at a longer stretch of flight around it.
  near: { pre: 0.05, post: 0.032, minPre: 5, minPost: 4, fth: 20 },
  far: { pre: 0.12, post: 0.06, minPre: 10, minPost: 6, fth: 20 },
  kinkFrac: 0.35, // how much of a 6 m/s turn upward a bounce must show
  gap: 1.5, // seconds without the ball that end a point
  lost: 0.3, // seconds without the ball before the track starts again
  keep: 1.2, // seconds of track kept
  refractory: 0.12, // seconds after an event in which no other is looked for
  // the ball's size against a ball on the ground there (a racket hit a metre up is nearer, so bigger): too big when
  // bigger than (1 + sizeTolerance) times a ground ball's size with its smear added, and `soft` pixels more
  sizeTolerance: 1.0,
  blur: 1, // the share of a frame's travel a moving ball's spot may be smeared along its way (1: the whole frame)
  soft: 4, // pixels a spot's soft edge may add (two of the finder's steps: a squeezed video's yellow bleeds)
  sizeStep: 2, // pixels: the finder's sizes step by this much (a spot of two steps or less is never too big)
  smallTolerance: 0.35, // how much smaller than a ground ball a ball may look, where one would be smallFrom pixels
  smallFrom: 5, // pixels: where a ball on the ground would be this big or more, one too small isn't a bounce
  // the turn itself: what a bounce can and can't do to the ball's way in the picture (decide says why)
  turn: {
    rise: 16, // m/s: the fastest a bounce sends a ball up, measured as a ball on the ground there would move up the picture
    away: 30, // m/s: the fastest a ball goes on away from the phone after a bounce on the far half (which also moves it up)
    back: 1.0, // on the phone's half: how much faster than it came down the picture a bounced ball may go back up it
    across: 6, // m/s (as rise measures it), and 3 pixels a frame: how much faster across the picture a bounce may leave
    fall: 1, // m/s: on the far half, a ball still coming down the picture this fast after the turn didn't bounce (on the
    // phone's half, one not coming down it this fast into the turn)
    still: 1.2, // m/s: on the far half, a ball moving slower than this after the turn has come to rest, not bounced
    turned: 0.6, // on the phone's half, where its way in is known: the turn is at least this share of the ball's fall
  },
  netFoot: 0.4, // metres from the net within which a bounce is a ball that came off the net (no shot lands so close)
  second: {
    within: 1.5, // seconds after a bounce on the same half within which the next may be the ball coming down again
    near: 0.5, // metres up, at most, the flight into it, followed back to the last bounce, may be there
    by: 10, // pixels, at least, from the last bounce the flight into it may come back to (and four of the ball's sizes)
  },
  speedDoubt: SPEED_DOUBT, // how much the doubt grows with the ball's speed across the line (calls.js doubtFor)
  serve: {
    hand: 2.5, // metres inside a baseline, or anywhere behind it, where a ball bounced by hand is the server's
    handSpeed: 2.5, // metres a second across the court, at most, for a ball bounced straight down by hand
    far: 1.2, // metres beyond the service boxes past which a bounce isn't judged as a serve
    sent: 2.5, // metres past the service line beyond which a ball before the serve, no server known, was sent to one
    sure: 1.0, // metres from the centre mark the way in, followed back to the server's baseline, must pass: the box
    span: 0.4, // seconds of the serve's flight fitted for its way in
    speed: 12, // metres a second across the court a serve comes in at, at least, where nothing else says it was one
    again: 25, // seconds after a fault in which the second serve is looked for from the same end
    letWithin: 8, // seconds after the serve's bounce in which a let can still be given while the rally goes on
    side: 0.15, // metres from the centre mark the server's bounce by hand must be to tell the court from it
  },
};

const other = (end) => (end === 'near' ? 'far' : 'near');

export const BALL_NET_DEFAULTS = {
  minConfidence: 0.5, // how sure of a spot the network must be for it to count (its heatmap's peak there, 0 to 1)
  near: 6, // pixels its spot may be from where the curves put the ball; at least the ball's own size there
  within: 0.04, // seconds either side of the bounce whose frames count, at least (more where the curves run longer)
  hold: 0.25, // seconds a call waits for the network before it is let go
  ask: true, // ask the camera to judge the frames around each bounce held, where the curves put the ball
  quiet: 0.5, // seconds before a held bounce's frames from which no answer at all means the network has gone quiet
  finds: true, // its spots are the ball, seen: the track is made from both finders together (false: it only confirms)
  wait: 0.15, // seconds, at most, the track is followed behind the camera, for the network's answers to arrive
  drop: 0, // seconds from a frame it judged within which a finder's spot where it looked and saw no ball is dropped
  trust: 0.12, // seconds since it last saw the ball on a track within which the finder's spots may carry the track on
};

// What the network did either side of a bounce, in words, for letGo.
const NET_DID = { 'not seen': 'did not see the ball', 'not looked': 'did not look at the ball' };
function netWhy(before, after) {
  if (before !== 'seen' && before === after) return `the ball network ${NET_DID[before]} either side of the bounce`;
  const parts = [];
  if (before !== 'seen') parts.push(`${NET_DID[before]} before the bounce`);
  if (after !== 'seen') parts.push(`${NET_DID[after]} after ${parts.length ? 'it' : 'the bounce'}`);
  return `the ball network ${parts.join(' and ')}`;
}

// A point's state: whether its serve has been made (a fault leaves it to be made again) and when it bounced, the net
// crossings since the last bounce (cross: when each was, the time of the first frame on the other side) and which side
// of the net the ball was last seen on (run: frames running on the other side since runT), the server's end where it
// is known (seen bouncing the ball there, or serving from there), and the faults served (a point carried over a pause
// after a fault has one).
const newPoint = (server = null) => ({ serveDone: false, servedAt: null, cross: [], netSide: 0, run: 0, runT: null, server, faults: server ? 1 : 0 });

function median(a) {
  if (!a.length) return null;
  const b = a.slice().sort((x, y) => x - y);
  return b[b.length >> 1];
}

export class LiveUmpire {
  constructor(cal, fps, opts = {}) {
    this.cal = cal;
    this.fps = fps;
    this.lines = opts.lines || 'singles';
    this.p = { ...UMPIRE_DEFAULTS, ...(opts.params || {}) };
    for (const k of ['serve', 'turn', 'second']) this.p[k] = { ...UMPIRE_DEFAULTS[k], ...(this.p[k] || {}) };
    // in a match: where the next serve comes from, and how many points the scoreboard had (serveFrom)
    this.serving = null;
    this.points = null;
    this.nextPoint = null;
    this.lastFault = null;
    const a = calProject(cal, [-6.4, 0, 0.99]);
    const b = calProject(cal, [6.4, 0, 0.99]);
    this.net = a && b ? { a, b } : null;
    this.side = 'near';
    // turns in the ball's flight that were looked at and not taken for a bounce, with why: kept for the session's
    // notes, to tell a ball finder that needs tuning from an umpire that does
    this.letGo = [];
    // the ball network: its settings (null: not asked), what it said lately, the calls waiting for it, the calls it
    // has confirmed and not yet given out, and the frames to ask the camera about
    const bn = opts.ballNet;
    this.bnet = bn && typeof bn === 'object' && bn.on !== false ? { ...BALL_NET_DEFAULTS, ...bn } : null;
    this.netSeen = [];
    this.held = [];
    this.ready = [];
    this.wants = [];
    // whether the network is working: ready (as the camera says: netReady), and not gone quiet; the time of the
    // latest frame it answered about; and each time the standard finder took over calling, or the network came back
    this.netIsReady = opts.netReady !== false;
    this.netQuiet = false;
    this.netLast = -Infinity;
    this.netChanges = [];
    this.lastT = null;
    // following the ball from both finders (only while the network finds it too: ballNet.finds): the standard finder's
    // frames waiting for the network's answers about them (q), those answers by time (netRows), how long lately they
    // took to arrive (lags), and whether the track is being made from both now
    this.q = [];
    this.netRows = [];
    this.lags = [];
    this.both = false;
    this.thin = 1;
    // the first frame with a spot of the finder's since the network last answered, and in how many of the camera's
    // thirtieths of a second there have been some since (only while it finds the ball too)
    this.spotsAt = null;
    this.slots = 0;
    this.lastSlot = null;
    this.reset();
  }

  let(t, tb, why, more) {
    const r3 = (v) => Math.round(v * 1000) / 1000;
    this.letGo.push({ t: r3(t), bounce: r3(tb), why, ...more });
    if (this.letGo.length > 300) this.letGo.shift();
    return null;
  }

  reset() {
    // a call still waiting for the network, or confirmed and not yet given out, is not made after the track has
    // started again (a shake, or calling paused): it would come far too late
    if (this.bnet) {
      for (const h of this.held) this.letHeld(h.ev, 'the track started again before the ball network answered', null);
      for (const ev of this.ready) if (ev.type === 'call') this.letHeld(ev, 'the track started again before the call went out', null);
      this.held = [];
      this.ready = [];
      this.wants = [];
      // the frames still waiting to be followed are from before: not followed
      this.q = [];
    }
    this.pts = [];
    this.miss = 0;
    this.F = new Map();
    this.noise = [];
    this.pending = -1;
    this.lastKey = null;
    this.until = -1e9;
    this.lastPush = -1e9;
    this.lastBall = -1e9;
    this.point = newPoint();
    this.lastTaken = null;
  }

  /* In a match, where the next serve comes from: { end: 'near' | 'far' (the server's: 'near' is the phone's), court:
     'deuce' | 'ad', point: how many points the scoreboard has } from the scoreboard; null without a match (or once it
     is over). A point given (by a call, a tap or the Watch) or taken back changes the scoreboard: the point being
     played is over, so the next bounce across the net is the serve, from the server's end, as after a let, whether or
     not the ball has been away (between points it is often in sight: sent back to the server, bounced, picked up). */
  serveFrom(serving) {
    const s = serving || {};
    this.serving = (s.end === 'near' || s.end === 'far') && (s.court === 'deuce' || s.court === 'ad') ? { end: s.end, court: s.court } : null;
    const n = this.serving && Number.isInteger(s.point) ? s.point : null;
    // from the next frame on: the frames already seen (some still to be followed, a little behind the camera) are the
    // point that was played
    if (n != null && this.points != null && n !== this.points) this.nextPoint = { end: this.serving.end, at: this.lastT == null ? -Infinity : this.lastT };
    this.points = n;
  }

  /* A let given (the Let button, in a match: match.js giveLet): the last serve is to be played again, from the same
     end, so the next bounce across the net is a serve again (the second where `second`: a fault then is the point's
     second), and nothing is judged against the rally's lines until it has been made. Where the ball was is forgotten
     (it may be anywhere: caught, knocked back to the server): the next crossing is counted afresh. */
  letServe({ second = false } = {}) {
    const end = this.serving ? this.serving.end : this.point.server;
    this.point = { ...newPoint(end), faults: second ? 1 : 0 };
    this.lastFault = second && end && this.lastT != null ? { t: this.lastT, end } : null;
  }

  /* Whether a let can be given now, being about the last serve: a serve is due (none made yet on the point, or a
     fault left the second to come), or the ball has been away long enough that the next one starts a point (gap), or
     the serve bounced no more than serve.letWithin seconds ago, as the frames' clock has it. Not in the middle of a
     rally. Before any frame, a serve is due. */
  letOpen() {
    const pt = this.point;
    if (!pt.serveDone || this.lastT == null || this.lastT - this.lastBall > this.p.gap) return true;
    return pt.servedAt != null && this.lastT - pt.servedAt <= this.p.serve.letWithin;
  }

  // which side of the net's top edge the ball is on, in the picture
  netSide(u, v) {
    if (!this.net) return 0;
    const { a, b } = this.net;
    return (b.u - a.u) * (v - a.v) - (b.v - a.v) * (u - a.u) > 0 ? 1 : -1;
  }

  /* One frame: its time in seconds and the ball-like spots in it, each {u, v, d} (d: diameter in pixels).
     Returns an event when a bounce is decided ({type: 'call' | 'bounce', ...}), otherwise null. With the ball network
     on, a call comes out once the network has confirmed it (a frame or more later), with what it saw (`net`). */
  frame(t, cands) {
    this.lastT = t;
    // the network working, finding the ball too and answering lately: the track is made from both, a few frames
    // behind the camera (not answering at all, it only confirms the calls, as it did before it found the ball itself)
    if (this.bnet && this.bnet.finds !== false && this.netCalling() && (this.both || this.netLast >= t - this.bnet.quiet)) {
      // the camera has had something to look at (a spot of the finder's, in frames it would judge, 30 a second) all
      // through the last `quiet` seconds and not a word from the network about any frame: it has stopped answering,
      // and the standard finder carries on alone
      if (cands.length) {
        const slot = Math.floor(t * 30);
        if (this.spotsAt == null) { this.spotsAt = t; this.slots = 0; }
        if (slot !== this.lastSlot) { this.lastSlot = slot; this.slots++; }
      }
      if (this.spotsAt == null || t - this.spotsAt <= this.bnet.quiet || this.slots < this.bnet.quiet * 15) return this.netGate(t, this.followBoth(t, cands));
      this.netQuiet = true;
      this.netChange('standard', 'the ball network stopped answering');
      this.releaseHeld();
    }
    this.both = false;
    const ev = this.q.length ? this.flush(t, cands) : this.follow(t, cands);
    return this.bnet ? this.netGate(t, ev) : ev;
  }

  // ---------- following the ball from both finders (only with the network: ballNet.finds) ----------

  /* One frame of the standard finder's, while the network finds the ball too: it waits until the network's answers
     about it can have arrived, and each frame then due is followed in order, its spots and the network's together.
     The first event comes out now; any more, the next frames. */
  followBoth(t, cands) {
    this.both = true;
    this.q.push({ t, cands });
    const h = t - this.lag();
    let first = null;
    while (this.q.length && this.q[0].t <= h + 1e-9) {
      const f = this.q.shift();
      const ev = this.follow(f.t, this.merged(f.t, f.cands));
      if (ev && !first) first = ev;
      else if (ev) this.ready.push(ev);
    }
    return first;
  }

  /* The network has stopped finding the ball (not ready, failed or quiet): the frames still waiting are followed at
     once, as the standard finder saw them, and from now on each as it comes. */
  flush(t, cands) {
    this.both = false;
    const frames = this.q.concat([{ t, cands }]);
    this.q = [];
    let first = null;
    for (const f of frames) {
      const ev = this.follow(f.t, f.cands);
      if (ev && !first) first = ev;
      else if (ev) this.ready.push(ev);
    }
    return first;
  }

  // How far behind the camera the track is followed: the longest the network's answers have lately taken to arrive
  // (wait at most; that until it has answered).
  lag() {
    if (!this.lags.length) return this.bnet.wait;
    return Math.min(this.bnet.wait, Math.max(...this.lags));
  }

  /* A frame's spots, the network's and the standard finder's together: the network's in this very frame (the ball,
     seen: net, its confidence; the size of the finder's spot under it), then the finder's that aren't one of those and
     that the network, where it looked about now, didn't find to be no ball. */
  merged(t, cands) {
    const bn = this.bnet;
    const half = 0.5 / this.fps;
    const rows = this.netRows.filter((r) => Math.abs(r.t - t) <= bn.drop + half);
    const out = [];
    for (const r of rows) {
      if (Math.abs(r.t - t) >= half) continue;
      for (const s of r.spots) {
        if (!(s[2] >= bn.minConfidence) || out.some((o) => Math.hypot(o.u - s[0], o.v - s[1]) < 2)) continue;
        let under = null;
        for (const c of cands) {
          const d = Math.hypot(c.u - s[0], c.v - s[1]);
          if (d <= Math.max(bn.near, c.d || 0) && (!under || d < under.dist)) under = { dist: d, c };
        }
        out.push({ u: s[0], v: s[1], d: under ? under.c.d || 0 : 0, net: s[2] });
      }
    }
    for (const c of cands) {
      if (out.some((o) => o.net && Math.hypot(o.u - c.u, o.v - c.v) <= Math.max(bn.near, c.d || 0))) continue;
      if (this.notBall(c, rows, t)) continue;
      out.push(c);
    }
    return out;
  }

  /* Whether the network found a finder's spot to be no ball: of its answers within `drop` of the frame, the nearest in
     time that looked there (inside a square it looked at, a tenth of the square in from its edges) saw no ball in that
     square; in the frame itself, none where the spot is. */
  notBall(c, rows, t) {
    const half = 0.5 / this.fps;
    let by = null;
    for (const r of rows) {
      const dt = Math.abs(r.t - t);
      if (by && dt >= by.dt) continue;
      const w = r.looked.find((q) => {
        const m = 0.1 * q[2];
        return c.u >= q[0] + m && c.u <= q[0] + q[2] - m && c.v >= q[1] + m && c.v <= q[1] + q[2] - m;
      });
      if (w) by = { dt, r, w };
    }
    if (!by) return false;
    // in the frame itself, a spot of the network's at it has already been taken for the ball
    if (by.dt < half) return true;
    const { r, w } = by;
    return !r.spots.some((s) => s[2] >= this.bnet.minConfidence && s[0] >= w[0] && s[0] <= w[0] + w[2] && s[1] >= w[1] && s[1] <= w[1] + w[2]);
  }

  // How far apart, on average, the track's frames have lately been, in camera frames (1 at the camera's own rate; 4
  // at 120 a second where the network alone carries it). Only while following from both finders; else 1.
  thinness() {
    const P = this.pts;
    const n = P.length;
    if (!this.both || n < 4) return 1;
    let i = n - 1;
    while (i > 0 && P[n - 1].t - P[i - 1].t <= 0.5) i--;
    if (n - 1 - i < 3) return this.thin;
    const now = Math.min(Math.max(((P[n - 1].t - P[i].t) / (n - 1 - i)) * this.fps, 1), this.fps / 20);
    // kept steady: changed only when it has changed by more than a quarter
    return Math.abs(now - this.thin) > 0.25 * this.thin ? now : this.thin;
  }

  // Where the track says the ball should be at time t (straight on from its last two frames), and how far from there
  // a spot may be to be taken for it; null with fewer than two frames.
  reach(t) {
    const P = this.pts;
    const n = P.length;
    if (n < 2) return null;
    const p1 = P[n - 1];
    const p0 = P[n - 2];
    const k = (t - p1.t) / (p1.t - p0.t);
    return {
      u: p1.u + (p1.u - p0.u) * k,
      v: p1.v + (p1.v - p0.v) * k,
      gate: (8 + 0.6 * Math.hypot(p1.u - p0.u, p1.v - p0.v) * k) * (1 + this.miss),
    };
  }

  /* Following from both finders, the spots a track may take: the standard finder's carry a track on only while the
     network has seen the ball on it within the last `trust` seconds (else a shirt's spots, where the network didn't
     look, could make a track of their own); and a track it hasn't, with a ball of the network's out of its reach, is
     begun again from that ball. Not while the network has said nothing about any frame for `trust` seconds: the
     standard finder's spots then follow the ball as without it (and should it say nothing for longer, it has stopped
     answering: frame). */
  forTrack(t, cands) {
    if (this.netLast < t - this.bnet.trust) return cands;
    const P = this.pts;
    for (let i = P.length - 1; i >= 0 && t - P[i].t <= this.bnet.trust; i--) if (P[i].net) return cands;
    const net = cands.filter((c) => c.net);
    const r = this.reach(t);
    if (net.length && r && !net.some((c) => Math.hypot(c.u - r.u, c.v - r.v) < r.gate)) {
      this.pts = [];
      this.F.clear();
      this.noise = [];
      this.pending = -1;
      this.lastKey = null;
      this.miss = 0;
    }
    return net;
  }

  follow(t, cands) {
    // a point given or taken back on the scoreboard: the next bounce across the net is the serve (serveFrom)
    const np = this.nextPoint;
    if (np && t > np.at) {
      this.point = { ...newPoint(np.end), faults: 0 };
      this.lastFault = null;
      this.nextPoint = null;
    }
    if (this.both) cands = this.forTrack(t, cands);
    const P = this.pts;
    const n = P.length;
    let best = null;
    let bd = Infinity;
    // following from both finders, a spot of the network's counts as nearer than the finder's (it is surely a ball),
    // and only one of its spots begins a track
    const both = this.both;
    const far = (c, d) => (both && c.net ? d / 2 : d);
    if (n >= 2) {
      const { u: pu, v: pv, gate } = this.reach(t);
      for (const c of cands) { const d = Math.hypot(c.u - pu, c.v - pv); if (d < gate && far(c, d) < bd) { bd = far(c, d); best = c; } }
    } else if (n === 1) {
      for (const c of cands) { const d = Math.hypot(c.u - P[0].u, c.v - P[0].v); if (far(c, d) < bd && d < 400) { bd = far(c, d); best = c; } }
    } else if (both) {
      for (const c of cands) if (c.net && (!best || c.net > best.net)) best = c;
    } else if (cands.length) {
      best = cands.reduce((a, b) => ((b.d || 0) > (a.d || 0) ? b : a));
    }
    if (best) {
      P.push(best.net ? { t, u: best.u, v: best.v, d: best.d || 0, net: best.net } : { t, u: best.u, v: best.v, d: best.d || 0 });
      this.lastPush = t;
      this.miss = 0;
      // a ball rather than a stray spot, once it has been followed for a few frames
      if (P.length >= 3) {
        if (t - this.lastBall > this.p.gap) {
          // after a fault the same server serves again, from the same end, whatever went on between
          const f = this.lastFault;
          this.point = newPoint(f && t - f.t < this.p.serve.again ? f.end : null);
        }
        this.lastBall = t;
        this.countCrossing(best.u, best.v, t);
      }
    } else if (cands.length) {
      this.miss++;
      if (this.miss >= 3 && n < 4) { P.length = 0; this.miss = 0; }
    }
    if (P.length && t - this.lastPush > this.p.lost) { this.pts = []; this.F.clear(); this.noise = []; this.pending = -1; this.lastKey = null; return null; }
    while (P.length && P[0].t < t - this.p.keep) P.shift();
    return this.test(t);
  }

  countCrossing(u, v, t) {
    const s = this.netSide(u, v);
    const pt = this.point;
    if (!s) return;
    if (pt.netSide === 0) { pt.netSide = s; pt.run = 0; return; }
    if (s === pt.netSide) { pt.run = 0; return; }
    if (pt.run === 0) pt.runT = t;
    pt.run++;
    // three frames running on the other side: it crossed, when the first of them was seen
    if (pt.run >= 3) {
      pt.netSide = s;
      pt.run = 0;
      pt.cross.push(pt.runT);
      if (pt.cross.length > 20) pt.cross.shift();
    }
  }

  // the stretch of flight looked at around a moment depends on which half the ball is over
  windows() {
    const last = this.pts[this.pts.length - 1];
    const g = last ? toCourt(this.cal, last.u, last.v, BALL_R) : null;
    if (g) this.side = g[1] > 0 ? 'far' : 'near';
    const w = this.p[this.side];
    // as many of the track's frames as at the camera's own rate, however far apart they are (only from both finders)
    const thin = this.thinness();
    this.thin = thin;
    this.Kpre = Math.max(Math.round(w.minPre * thin), Math.round(w.pre * this.fps));
    this.Kpost = Math.max(Math.round(w.minPost * thin), Math.round(w.post * this.fps));
    this.fth = w.fth;
    this.D = Math.max(2, Math.round(this.Kpost / 2));
  }

  window(tb, extra = 0) {
    const fps = this.fps;
    const Tpre = (this.Kpre + 0.5 + extra) / fps;
    const Tpost = (this.Kpost + 0.5 + extra) / fps;
    const out = [];
    for (let i = this.pts.length - 1; i >= 0; i--) {
      const q = this.pts[i];
      if (q.t > tb + Tpost) continue;
      if (q.t < tb - Tpre) break;
      out.push(q);
    }
    return out;
  }

  // two curves meeting at tb (before and after), and optionally one curve through it all
  fit(tb, pts, single) {
    const fps = this.fps;
    const rows = [];
    const rows1 = [];
    const us = [];
    const vs = [];
    let npre = 0;
    let npost = 0;
    for (const q of pts) {
      const s = (q.t - tb) * fps;
      if (s < 0) { rows.push([1, s, s * s, 0, 0]); npre++; } else { rows.push([1, 0, 0, s, s * s]); npost++; }
      if (single) rows1.push([1, s, s * s, (s * s * s) / 10]);
      us.push(q.u);
      vs.push(q.v);
    }
    if (npre < 4 || npost < 3) return null;
    const fu = lstsq(rows, us);
    const fv = lstsq(rows, vs);
    if (!fu || !fv) return null;
    const r = { U: fu.x[0], V: fv.x[0], cu: fu.x, cv: fv.x, rss: fu.rss + fv.rss, rssV: fv.rss, kinkV: fv.x[3] - fv.x[1], n: rows.length };
    if (single) { const sv = lstsq(rows1, vs); r.rss1V = sv ? sv.rss : r.rssV; }
    return r;
  }

  // how far up the picture a ball moves per frame when it rises at 1 m/s at this spot on the court
  risePx(g) {
    const a = calProject(this.cal, [g[0], g[1], BALL_R]);
    const b = calProject(this.cal, [g[0], g[1], BALL_R + 0.01]);
    if (!a || !b) return 0;
    return (a.v - b.v) / 0.01 / this.fps;
  }

  // how far up the picture a ball on the ground moves per frame when it goes away from the phone at 1 m/s there
  alongPx(g) {
    const a = calProject(this.cal, [g[0], g[1], BALL_R]);
    const b = calProject(this.cal, [g[0], g[1] + 0.01, BALL_R]);
    if (!a || !b) return 0;
    return Math.max(0, (a.v - b.v) / 0.01 / this.fps);
  }

  // the camera's distance to a court point, along the way it looks
  depth(X) {
    const c = this.cal;
    return c.r1[2] * X[0] + c.r2[2] * X[1] + c.r3[2] * X[2] + c.t[2];
  }

  test(t) {
    if (this.pts.length < 8) return null;
    this.windows();
    let key = Math.round(t * this.fps) - this.Kpost;
    if (!this.both) this.testAt(key);
    else {
      // from both finders: every moment in turn, each once, none skipped as the stretch looked at grows or shrinks
      const from = this.lastKey == null || key - this.lastKey > 60 ? key : this.lastKey + 1;
      for (let k = from; k <= key; k++) this.testAt(k);
      if (this.lastKey != null && this.lastKey > key) key = this.lastKey;
      this.lastKey = key;
    }
    if (this.pending >= 0 && key >= this.pending + this.D) return this.decide(t);
    return null;
  }

  // How much better two curves meeting at the moment `key` (frames) fit the flight around it than one: F, kept.
  testAt(key) {
    const tb = (key - 0.5) / this.fps;
    if (!(tb > this.until)) return;
    const r = this.fit(tb, this.window(tb), true);
    let F = 0;
    if (r) {
      this.noise.push(r.rss1V / Math.max(r.n - 4, 1));
      if (this.noise.length > 60) this.noise.shift();
      const s2 = Math.max(median(this.noise.slice(-40)), 0.04);
      F = (r.rss1V - r.rssV) / s2;
      if (F > this.fth && r.kinkV < 0) { if (this.pending < 0) this.pending = key; } else F = Math.min(F, this.fth);
    }
    this.F.set(key, F);
    if (this.F.size > 200) this.F.delete(this.F.keys().next().value);
  }

  decide(t) {
    // the call is made now: following from both finders, the frames are followed a little behind the camera
    if (this.lastT != null && this.lastT > t) t = this.lastT;
    const fps = this.fps;
    const D = this.D;
    let bestKey = this.pending;
    let bestF = -1;
    for (let k = this.pending - D; k <= this.pending + D; k++) { const F = this.F.get(k); if (F != null && F > bestF) { bestF = F; bestKey = k; } }
    this.pending = -1;
    const centre = (bestKey - 0.5) / fps;
    const pts = this.window(centre, 1);
    // looked for within a frame and a half either side, in eighths of a frame; from both finders, within as many of
    // the track's own spacing and half the frames the strongest turn was looked for in, as the track's frames can be
    // far apart there (the network alone: 1/30 of a second)
    const span = this.both ? 1.5 * this.thin + 0.5 * D : 1.5;
    let best = null;
    for (let i = -12; i <= 12; i++) {
      const tb = centre + (i * span) / 12 / fps;
      const r = this.fit(tb, pts, false);
      if (r && (!best || r.rss < best.r.rss)) best = { tb, r };
    }
    if (!best) return null;
    // nothing else looked for just after it: from both finders, for as long as the stretch after a bounce is (where the
    // track's frames are far apart, the stretch before the next moment looked at would still take this one in)
    this.until = best.tb + (this.both ? Math.max(this.p.refractory, this.Kpost / fps) : this.p.refractory);
    const { U, V, kinkV } = best.r;
    const g = toCourt(this.cal, U, V, BALL_R);
    if (!g) return null;
    const at = { x: Math.round(g[0] * 100) / 100, y: Math.round(g[1] * 100) / 100 };
    if (Math.abs(g[0]) > COURT.halfD + 2.5 || Math.abs(g[1]) > COURT.halfL + 2.5) return this.let(t, best.tb, 'well off the court', at);
    const rise = this.risePx(g);
    if (!(kinkV < -this.p.kinkFrac * rise * 6)) return this.let(t, best.tb, 'too gentle a turn for a bounce', at);
    /* The turn itself. Before it the ball comes down into the ground; after it the ball goes up from it no faster than
       it came down (a ball keeps at most three quarters of its fall), and keeps going the way it was going across the
       court. Measured as the picture's way up at the bounce (rise: how fast a ball on the ground there moves up the
       picture for every metre a second it rises; the curves' speeds are in pixels a frame):
         · no bounce sends a ball up faster than turn.rise (a ball dropped from 10 m comes down at 14 m/s and goes back
           up at 10), and on the far half, where going on away from the phone also takes it up the picture, than
           that and turn.away along the court (a serve keeps about 30 m/s past its bounce). A ball hit by a racket goes
           up and away from the player far faster, and a racket hit near the phone, a metre up, is placed on the ground
           far beyond where it was, where the picture's metre is smaller still: it looks like a ball shot up at 20 to
           50 m/s;
         · on the phone's half the ball comes towards the phone, down the picture, and after a bounce goes on coming
           towards it while it rises: back up the picture slower than it came down. A racket sends it away from the
           phone and up, both up the picture: faster than it came. A ball not coming down the picture into the turn
           (as fast as one falling at turn.fall) wasn't coming down to the ground there at all;
         · a bounce keeps the ball's way across the court, and slows it: across the picture it never turns back faster
           than it came, nor goes on faster than it came, by more than turn.across (a ball rising from a bounce near
           the picture's edge drifts across it a little; a far ball's few pixels a frame don't count). A racket sends a
           ball coming in from one side back the way it came, or out across the court;
         · on the phone's half, where the ball's way in is known (path.js flightInto), the turn is most of its fall:
           a bounce turns a ball coming down at so many metres a second into one going up at three quarters of that,
           a change in the picture of one and three quarters of its fall; a ball whose fall in the picture only
           slows (a ball in the air the track lost for a moment) didn't bounce;
         · on the far half the ball goes away from the phone after a bounce while it rises, both up the picture: a ball
           still coming down the picture after the turn (a far ball in the air whose fall the curves saw slow) didn't
           bounce, nor did one hardly moving after it (a ball come to rest by the net, the track jumping onto it).
       None of this needs the ball's size, so a spot smeared by its speed or softened by a squeezed video changes
       nothing here. */
    const { cu, cv } = best.r;
    const up = rise > 0 ? -cv[3] / rise : 0;
    const tn = this.p.turn;
    // where the network alone carries the track (its spots 1/30 of a second apart: thin, in the camera's frames), the
    // curves are fitted to fewer spots and the moment of the bounce, and so the speeds at it, are less sure
    const along = g[1] > 0 && rise > 0 ? tn.away * this.alongPx(g) / rise : 0;
    if (up > tn.rise * Math.max(1, this.thin) + along) return this.let(t, best.tb, 'it went up from the turn faster than a bounce sends a ball: a racket hit', { ...at, up: Math.round(up * 10) / 10 });
    if (g[1] < 0 && cv[1] < tn.fall * rise) return this.let(t, best.tb, 'it was not coming down the picture into the turn: not a bounce', at);
    if (g[1] < 0 && cv[1] > 0 && -cv[3] > tn.back * cv[1]) return this.let(t, best.tb, 'it went back up the picture faster than it came down: a racket hit', at);
    const sideways = Math.max(tn.across * rise, 3);
    if (cu[1] * cu[3] < 0 ? Math.abs(cu[3]) > Math.max(Math.abs(cu[1]), sideways) : Math.abs(cu[3]) - Math.abs(cu[1]) > sideways) {
      return this.let(t, best.tb, 'it went across the picture faster after the turn than before: a racket hit', at);
    }
    if (g[1] >= 0 && up < -tn.fall) return this.let(t, best.tb, 'it kept coming down after the turn: not a bounce', at);
    if (g[1] >= 0 && Math.hypot(cu[3], cv[3]) < tn.still * rise) return this.let(t, best.tb, 'it hardly moved after the turn: a ball come to rest, not a bounce', at);
    if (g[1] < 0) {
      const f = flightInto(this.cal, this.pts, { tb: best.tb, x: g[0], y: g[1] });
      if (f && f.v[2] < 0 && cv[1] - cv[3] < tn.turned * -f.v[2] * rise) return this.let(t, best.tb, 'its fall only slowed at the turn: not a bounce', at);
    }
    /* Its size, against a ball on the ground there: a racket hit a metre up is nearer the phone than the ground its
       picture lands on, so it looks bigger. A spot is measured bigger than the ball for two reasons that have nothing
       to do with where it is: a moving ball smears along its way while the shutter is open (the finder measures the
       smaller side of what it draws round the spot, so only the part of the smear across both sides counts: up to a
       frame's travel the shorter way, `blur`), and a squeezed video's yellow bleeds past the ball's edge (`soft`).
       Too big: bigger than (1 + sizeTolerance) times a ground ball with its smear, and `soft` more, and more than two
       of the finder's steps (it measures in steps of two pixels). Too small only where a ground ball would be
       smallFrom pixels or more (a small ball can measure a step smaller). */
    const dExp = (2 * this.cal.K.f * BALL_R) / Math.max(this.depth([g[0], g[1], BALL_R]), 0.1);
    const near = this.pts.filter((q) => Math.abs(q.t - best.tb) < (3.5 * this.thin) / fps && q.d > 0).map((q) => q.d);
    const dMeas = median(near);
    if (dMeas) {
      const ratio = dMeas / dExp;
      const across = (u, v) => Math.min(Math.abs(u), Math.abs(v));
      const smear = this.p.blur * Math.max(across(cu[1], cv[1]), across(cu[3], cv[3]));
      const big = dMeas > Math.max((1 + this.p.sizeTolerance) * (dExp + smear) + this.p.soft, 2 * this.p.sizeStep);
      const small = dExp >= this.p.smallFrom && ratio < 1 - this.p.smallTolerance;
      if (big || small) {
        return this.let(t, best.tb, big ? 'the ball looked too big to be on the ground there' : 'the ball looked too small to be on the ground there', { ...at, size: Math.round(ratio * 100) / 100 });
      }
    }
    // at the foot of the net: no shot over it comes down so close to it (it would have to fall a metre in a few
    // centimetres); a ball that hit the net and dropped
    if (Math.abs(g[1]) < this.p.netFoot) return this.let(t, best.tb, 'at the foot of the net: a ball off the net', at);
    const half = g[1] > 0 ? 'far' : 'near';
    const ev = { t, tb: best.tb, x: g[0], y: g[1], half, U, V };
    const pt = this.point;
    // only the crossings before the bounce are its own: one after it, before it was decided (a ball hit up and away
    // past the net's top in the picture), never makes a racket hit look like a ball that came across the net. A bounce
    // taken as one (called, judged as a serve, or bounced by hand) uses up every crossing so far, as ever: one just
    // after it is the ball rising from it (a far bounce is seen through the net, below its top)
    const before = pt.cross.filter((c) => c < best.tb).length;
    // the server bouncing the ball before serving: the serve is next, from this end. Whatever the crossings say (a
    // toss goes up past the net's top in the picture, and the track can jump from one ball to another): a ball that
    // came straight down by a baseline never came across the net
    if (this.byHand(ev)) {
      pt.cross = [];
      pt.serveDone = false;
      pt.server = half;
      // where the server stands: right or left of the centre mark, so which court the serve is from
      pt.serverX = ev.x;
      this.taken(ev);
      return { type: 'bounce', why: 'bounced before serving', ...ev };
    }
    // the ball coming down again after the last bounce, on the same half: the point is over, and it is never called
    // (a far ball rising from its bounce goes up past the net's top in the picture, and comes back down past it)
    if (this.secondBounce(ev)) {
      pt.cross = [];
      this.taken(ev);
      return { type: 'bounce', why: 'a second bounce: the ball came down again from the last one', ...ev };
    }
    // a second bounce, or a player bouncing the ball between points, or a racket hit: never called
    if (before === 0) return { type: 'bounce', why: 'no net crossing since the last bounce', ...ev };
    pt.cross = [];
    this.taken(ev);
    if (!pt.serveDone) return this.serve(ev, best, dMeas || dExp);
    const hitter = half === 'far' ? 'near' : 'far';
    const rect = rallyRect(hitter, this.lines);
    const j = judge(rect, g[0], g[1]);
    const call = { type: 'call', ...ev, margin: j.margin, out: j.out, line: j.line, ...this.doubtOf(ev, rect, flightInto(this.cal, this.pts, ev)) };
    return this.netCalling() ? this.hold(call, best, dMeas || dExp) : call;
  }

  // A bounce taken as one (called, judged as a serve, or bounced by hand): kept, for the next to be told from the ball
  // coming down again after it.
  taken(ev) {
    this.lastTaken = { tb: ev.tb, x: ev.x, y: ev.y, U: ev.U, V: ev.V, half: ev.half };
  }

  /* A second bounce: on the same half as the last bounce taken, within second.within seconds of it, and the ball's
     flight into it, fitted as one throw under gravity over all the time since (path.js flightInto), followed back to
     that moment, comes down to the ground where that bounce was (within second.near metres up, and second.by pixels
     or four of the ball's sizes of it in the picture). Between a ball's bounce and the next shot's there is a racket
     hit, and the frames since don't fit one throw; nor, followed back, would a new shot come out of the last bounce. */
  secondBounce(ev) {
    const last = this.lastTaken;
    const sc = this.p.second;
    if (!last || last.half !== ev.half) return false;
    const dt = ev.tb - last.tb;
    if (!(dt > 0.15) || dt > sc.within) return false;
    const f = flightInto(this.cal, this.pts, ev, dt - 1.5 / this.fps);
    if (!f || f.earliest > -0.6 * dt) return false;
    const s = -dt;
    const p = [ev.x + f.v[0] * s, ev.y + f.v[1] * s, BALL_R + f.v[2] * s - 4.905 * s * s];
    if (!(p[2] <= sc.near)) return false;
    const q = calProject(this.cal, p);
    if (!q) return false;
    const size = (2 * this.cal.K.f * BALL_R) / Math.max(this.depth([last.x, last.y, BALL_R]), 0.1);
    return Math.hypot(q.u - last.U, q.v - last.V) <= Math.max(sc.by, 4 * size);
  }

  /* The doubt a call is judged with (calls.js doubtFor): the spot's, grown by the ball's speed across the line of
     `rect` it is nearest (f: its flight in, path.js flightInto, or null). { doubt, doubtSpeed } (metres), doubtSpeed
     only where the speed was known. */
  doubtOf(ev, rect, f) {
    const { n } = edgeNearest(rect, ev.x, ev.y);
    const d = doubtFor(this.cal, ev.x, ev.y, { v: f ? f.v : null, n, fps: this.fps, strength: this.p.speedDoubt });
    return { doubt: d.doubt, ...(d.speed != null ? { doubtSpeed: d.speed } : null) };
  }

  // ---------- the serve ----------

  /* A bounce near a baseline (or behind it) that came straight down: bounced by hand. Its speed across the court is
     measured well by the phone's own baseline; at the far one the fit can't tell a few metres a second from none (it
     looks along the court there), so most bounces by hand there aren't told, and are let go as any other. */
  byHand(ev) {
    const sv = this.p.serve;
    if (Math.abs(ev.y) < COURT.halfL - sv.hand) return false;
    const f = flightInto(this.cal, this.pts, ev);
    return !!f && Math.hypot(f.v[0], f.v[1]) <= sv.handSpeed;
  }

  /* The box from the serve's way in (v, its velocity at the bounce), followed back to the server's baseline: the court
     it was served from, or null where it passes too near the centre mark to tell, or nowhere a server stands. */
  courtFrom(v, ev, end) {
    const yb = end === 'near' ? -COURT.halfL : COURT.halfL;
    if (!(Math.abs(v[1]) > 1e-6)) return null;
    const xb = ev.x + (v[0] / v[1]) * (yb - ev.y);
    if (!(Math.abs(xb) >= this.p.serve.sure) || Math.abs(xb) > COURT.halfD + 2) return null;
    // the server's right is the phone's right at the near end, its left at the far end; the deuce court is the right
    return (xb > 0) === (end === 'near') ? 'deuce' : 'ad';
  }

  // A serve taken as made and good without being judged: play is on, from that end, and no fault is carried to the
  // next point (a first fault before it was a fault on this point, not a second serve still to come).
  servedUnjudged(end, ev) {
    const pt = this.point;
    pt.serveDone = true;
    pt.servedAt = ev.tb;
    pt.server = end;
    pt.faults = 0;
    this.lastFault = null;
  }

  /* The first bounce across the net before the serve has been made: the serve's, judged against its box, or why it
     isn't. Returns the event; for a serve judged, a call with `serve` (the box's court, or 'either' where it couldn't
     be told), `from` ('match' or 'way in': how the box was known, absent for 'either'), `doubt` and `doubtSpeed`. */
  serve(ev, best, size) {
    const pt = this.point;
    const sv = this.p.serve;
    const not = (why) => ({ type: 'bounce', why, ...ev });
    const known = this.serving ? this.serving.end : pt.server;
    // not the serve, which is still to come: on the server's own half
    if (known && ev.half === known) return not('before the serve: on the server’s own half');
    const end = known || other(ev.half);
    // its way in over the serve's flight, or on the phone's half over the shorter stretch where the longer takes in
    // the hit and can't be fitted (path.js SPAN; on the far half that stretch can't tell the ball's speed along the
    // court): from across the net, at a serve's speed
    const g = flightInto(this.cal, this.pts, ev, sv.span) || flightInto(this.cal, this.pts, ev, 0.8 * sv.span) || (ev.half === 'near' ? flightInto(this.cal, this.pts, ev) : null);
    const fast = !!g && (end === 'near' ? g.v[1] > 0 : g.v[1] < 0) && Math.hypot(g.v[0], g.v[1]) >= sv.speed;
    if (Math.max(Math.abs(ev.x) - COURT.halfS, Math.abs(ev.y) - COURT.svc) > sv.far) {
      // deep, with no server known: a ball sent to the server between points (a serve never misses its box by that
      // much), so the server is at this end and the serve is still to come
      if (!known && Math.abs(ev.y) - COURT.svc > sv.sent) {
        pt.server = ev.half;
        return not('before the serve: sent to the server');
      }
      // otherwise taken as the serve, as ever, but too far from the boxes for anyone to need it called, or to be
      // sure it was one
      this.servedUnjudged(end, ev);
      return not('serve: too far from the service boxes to judge');
    }
    // with no way in from across the net at a serve's speed, nothing shows it was the serve: taken as it, not judged.
    // In a match too, where the server's end is known: what the camera took for the serve's bounce may be something
    // else (a spot on a player), and judged against a box, smaller than the court, it would more often be a "Fault"
    if (!fast) {
      this.servedUnjudged(end, ev);
      return not('serve: not judged, as nothing showed it was the serve');
    }
    let court = this.serving ? this.serving.court : null;
    let from = court ? 'match' : null;
    if (!court && fast) {
      court = this.courtFrom(g.v, ev, end);
      if (court) from = 'way in';
    }
    // the way in not sure enough: where the server was seen bouncing the ball, more than serve.side from the centre
    // mark (a server stands to one side of it, and bounces the ball in front of their feet)
    if (!court && pt.server === end && Number.isFinite(pt.serverX) && Math.abs(pt.serverX) >= sv.side) {
      court = (pt.serverX > 0) === (end === 'near') ? 'deuce' : 'ad';
      from = 'server';
    }
    const rect = serveRect(end, court, this.lines);
    const j = judge(rect, ev.x, ev.y);
    // the doubt grows with the serve's speed across the line, as a rally ball's does, from its way in over the last
    // quarter second (path.js SPAN), which can be fitted where the longer span, for the box, takes in the hit
    const doubt = this.doubtOf(ev, rect, flightInto(this.cal, this.pts, ev));
    // a fault: the next bounce across the net is the second serve, from the same end. Too close to call, it is good,
    // and play is on
    const fault = j.out && -j.margin > doubt.doubt;
    pt.serveDone = !fault;
    pt.servedAt = fault ? null : ev.tb;
    pt.faults = fault ? pt.faults + 1 : 0;
    // after a second fault the next point may be served from the other end (a new game): nothing is carried
    pt.server = fault && pt.faults >= 2 ? null : end;
    this.lastFault = fault && pt.faults === 1 ? { t: ev.t, end } : null;
    const call = { type: 'call', ...ev, serve: court || 'either', ...(from ? { from } : null), margin: j.margin, out: j.out, line: j.line, ...doubt };
    return this.netCalling() ? this.hold(call, best, size) : call;
  }

  // ---------- the ball network (only with opts.ballNet) ----------

  /* The network's answers, as the camera sends them with the frames (onFrames' `net`): for each frame it judged,
     { t, looked: [[x0, y0, side], ...] (the squares it looked at, picture pixels), spots: [[u, v, confidence], ...],
     ball, asked }. The latest few hundred are kept, for the calls held. */
  netSaid(rows) {
    if (!this.bnet || !Array.isArray(rows)) return;
    for (const r of rows) {
      if (!r || !Number.isFinite(r.t)) continue;
      const row = { t: r.t, looked: Array.isArray(r.looked) ? r.looked.filter((w) => Array.isArray(w) && w.length >= 3 && w.every(Number.isFinite)) : [], spots: Array.isArray(r.spots) ? r.spots.filter((s) => Array.isArray(s) && s.length >= 3 && s.every(Number.isFinite)) : [] };
      this.netSeen.push(row);
      if (r.t > this.netLast) this.netLast = r.t;
      this.spotsAt = null;
      // for following the ball from both finders: kept in order of time, and how long an answer took to arrive (it
      // comes before the next frame: Calling gives the answers before the frames that came with them)
      if (this.bnet.finds !== false) {
        let i = this.netRows.length;
        while (i > 0 && this.netRows[i - 1].t > row.t) i--;
        this.netRows.splice(i, 0, row);
        if (!r.asked && this.lastT != null) {
          this.lags.push(Math.max(0, this.lastT + 1 / this.fps - r.t));
          if (this.lags.length > 20) this.lags.shift();
        }
      }
      // answering again after it had gone quiet: calls wait for it once more
      if (this.netQuiet) {
        this.netQuiet = false;
        if (this.netIsReady) this.netChange('neural', 'the ball network is answering again');
      }
    }
    if (this.netSeen.length > 300) this.netSeen.splice(0, this.netSeen.length - 300);
    // the answers about frames long followed are no longer needed for it
    const old = (this.lastT == null ? -Infinity : this.lastT) - 1;
    let k = 0;
    while (k < this.netRows.length && this.netRows[k].t < old) k++;
    if (k) this.netRows.splice(0, k);
  }

  // Whether calls are held for the network now: it is on, ready, and answering.
  netCalling() {
    return !!this.bnet && this.netIsReady && !this.netQuiet;
  }

  /* Whether the network is ready, as the camera's status says (netState 'ready'; 'loading', 'idle', 'failed: why' or
     none are not): until it is, and once it isn't, the standard finder calls on its own, and any call held is made
     now rather than lost. why: what the camera said, kept in netChanges. */
  netReady(ready, why = null) {
    const was = this.netCalling();
    this.netIsReady = !!ready;
    if (!this.bnet || was === this.netCalling()) return;
    if (was) {
      this.netChange('standard', why || 'the ball network is not ready');
      this.releaseHeld();
    } else this.netChange('neural', why || 'the ball network is ready');
  }

  netChange(to, why) {
    this.netChanges.push({ t: this.lastT == null ? null : Math.round(this.lastT * 1000) / 1000, to, why });
    if (this.netChanges.length > 100) this.netChanges.shift();
  }

  // The calls held for the network, made as the standard finder would have made them (a moment late), in order.
  releaseHeld() {
    for (const h of this.held) this.ready.push(h.ev);
    this.held = [];
  }

  // The frames to ask the camera to judge, one list for each bounce held since the last ask: [t, u, v, across] for
  // each camera frame around the bounce, where the umpire's curves put the ball and how big it looks there.
  netAsks() {
    const w = this.wants;
    this.wants = [];
    return w;
  }

  // A call held for the network, with the two curves either side of the bounce (to say where the ball was at any
  // moment near it) and the stretch of time whose frames count.
  hold(call, best, d) {
    const fps = this.fps;
    const h = {
      ev: call, t: call.t, tb: call.tb, cu: best.r.cu, cv: best.r.cv, d: d || 0,
      pre: Math.max(this.bnet.within, (this.Kpre + 1) / fps),
      post: Math.max(this.bnet.within, (this.Kpost + 1) / fps),
    };
    this.held.push(h);
    if (this.bnet.ask) {
      const path = [];
      for (let k = -Math.ceil(h.pre * fps); k <= Math.ceil(h.post * fps); k++) {
        const tt = h.tb + k / fps;
        const p = this.curvesAt(h, tt);
        path.push([tt, p.u, p.v, h.d]);
      }
      this.wants.push(path);
      if (this.wants.length > 8) this.wants.shift();
    }
    return null;
  }

  // Where the umpire's curves put the ball at time t: the one before the bounce, or the one after.
  curvesAt(h, t) {
    const s = (t - h.tb) * this.fps;
    const at = (c) => c[0] + (s < 0 ? c[1] * s + c[2] * s * s : c[3] * s + c[4] * s * s);
    return { u: at(h.cu), v: at(h.cv) };
  }

  // What the network did either side of a held bounce: 'seen' (a spot of its own where the curves put the ball, in a
  // frame judged), 'not seen' (it looked there and saw none) or 'not looked'.
  netSides(h) {
    const out = { before: 'not looked', after: 'not looked' };
    const near = Math.max(this.bnet.near, h.d);
    for (const a of this.netSeen) {
      const dt = a.t - h.tb;
      if (dt === 0 || dt < -h.pre || dt > h.post) continue;
      const side = dt < 0 ? 'before' : 'after';
      if (out[side] === 'seen') continue;
      const p = this.curvesAt(h, a.t);
      if (a.spots.some((q) => q[2] >= this.bnet.minConfidence && Math.hypot(q[0] - p.u, q[1] - p.v) <= near)) out[side] = 'seen';
      else if (a.looked.some((w) => p.u >= w[0] && p.u <= w[0] + w[2] && p.v >= w[1] && p.v <= w[1] + w[2])) out[side] = 'not seen';
    }
    return out;
  }

  letHeld(c, why, sides) {
    const r3 = (v) => Math.round(v * 1000) / 1000;
    this.let(c.t, c.tb, why, {
      x: Math.round(c.x * 100) / 100, y: Math.round(c.y * 100) / 100, call: c.out ? 'out' : 'in', margin: r3(c.margin), line: c.line,
      ...(sides || {}),
    });
  }

  // Each frame: the calls the network has confirmed go out (one a frame), those it hasn't within `hold` are let go.
  netGate(t, ev) {
    for (let i = 0; i < this.held.length;) {
      const h = this.held[i];
      const sides = this.netSides(h);
      if (sides.before === 'seen' && sides.after === 'seen') {
        this.held.splice(i, 1);
        this.ready.push({ ...h.ev, net: { ...sides, at: Math.round(t * 1000) / 1000 } });
      } else if (t - h.t >= this.bnet.hold && this.netLast < h.tb - h.pre - this.bnet.quiet) {
        // not a word from the network about any frame since a little before this bounce's: it has gone quiet, not
        // missed the ball. The standard finder calls on its own until it answers again, this call and those held
        // after it included
        this.netQuiet = true;
        this.netChange('standard', 'the ball network stopped answering');
        this.releaseHeld();
        break;
      } else if (t - h.t >= this.bnet.hold) {
        this.held.splice(i, 1);
        this.letHeld(h.ev, netWhy(sides.before, sides.after), sides);
      } else i++;
    }
    return ev || this.ready.shift() || null;
  }
}
