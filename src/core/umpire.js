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
     · one landing more than `far` from the service boxes otherwise, or with no server known and nothing to show it
       was the serve (no way in fast enough from across the net), is taken as the serve and not judged, as every serve
       was before serves were called; the rally after it is called as ever.
   If in doubt, it's in: a serve measured out by less than the camera can tell is good. After a fault the next bounce
   across the net is a serve again, the second, from the same end, even after a pause of up to `again` seconds.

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
   Without opts.ballNet none of this runs, and the umpire is exactly as it was. */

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
  sizeTolerance: 0.35, // how far the ball's size may differ from a ball on the ground there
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
// crossings since the last bounce and which side of the net the ball was last seen on, the server's end where it is
// known (seen bouncing the ball there, or serving from there), and the faults served (a point carried over a pause
// after a fault has one).
const newPoint = (server = null) => ({ serveDone: false, servedAt: null, crossings: 0, netSide: 0, run: 0, server, faults: server ? 1 : 0 });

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
    this.p.serve = { ...UMPIRE_DEFAULTS.serve, ...(this.p.serve || {}) };
    // in a match: where the next serve comes from (serveFrom)
    this.serving = null;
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
      for (const ev of this.ready) this.letHeld(ev, 'the track started again before the call went out', null);
      this.held = [];
      this.ready = [];
      this.wants = [];
    }
    this.pts = [];
    this.miss = 0;
    this.F = new Map();
    this.noise = [];
    this.pending = -1;
    this.until = -1e9;
    this.lastPush = -1e9;
    this.lastBall = -1e9;
    this.point = newPoint();
  }

  /* In a match, where the next serve comes from: { end: 'near' | 'far' (the server's: 'near' is the phone's), court:
     'deuce' | 'ad' } from the scoreboard; null without a match (or once it is over). */
  serveFrom(serving) {
    const s = serving || {};
    this.serving = (s.end === 'near' || s.end === 'far') && (s.court === 'deuce' || s.court === 'ad') ? { end: s.end, court: s.court } : null;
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
    const ev = this.follow(t, cands);
    return this.bnet ? this.netGate(t, ev) : ev;
  }

  follow(t, cands) {
    const P = this.pts;
    const n = P.length;
    let best = null;
    let bd = Infinity;
    if (n >= 2) {
      const p1 = P[n - 1];
      const p0 = P[n - 2];
      const k = (t - p1.t) / (p1.t - p0.t);
      const pu = p1.u + (p1.u - p0.u) * k;
      const pv = p1.v + (p1.v - p0.v) * k;
      const gate = (8 + 0.6 * Math.hypot(p1.u - p0.u, p1.v - p0.v) * k) * (1 + this.miss);
      for (const c of cands) { const d = Math.hypot(c.u - pu, c.v - pv); if (d < gate && d < bd) { bd = d; best = c; } }
    } else if (n === 1) {
      for (const c of cands) { const d = Math.hypot(c.u - P[0].u, c.v - P[0].v); if (d < bd && d < 400) { bd = d; best = c; } }
    } else if (cands.length) {
      best = cands.reduce((a, b) => ((b.d || 0) > (a.d || 0) ? b : a));
    }
    if (best) {
      P.push({ t, u: best.u, v: best.v, d: best.d || 0 });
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
        this.countCrossing(best.u, best.v);
      }
    } else if (cands.length) {
      this.miss++;
      if (this.miss >= 3 && n < 4) { P.length = 0; this.miss = 0; }
    }
    if (P.length && t - this.lastPush > this.p.lost) { this.pts = []; this.F.clear(); this.noise = []; this.pending = -1; return null; }
    while (P.length && P[0].t < t - this.p.keep) P.shift();
    return this.test(t);
  }

  countCrossing(u, v) {
    const s = this.netSide(u, v);
    const pt = this.point;
    if (!s) return;
    if (pt.netSide === 0) { pt.netSide = s; pt.run = 0; return; }
    if (s === pt.netSide) { pt.run = 0; return; }
    pt.run++;
    // three frames running on the other side: it crossed
    if (pt.run >= 3) { pt.netSide = s; pt.run = 0; pt.crossings++; }
  }

  // the stretch of flight looked at around a moment depends on which half the ball is over
  windows() {
    const last = this.pts[this.pts.length - 1];
    const g = last ? toCourt(this.cal, last.u, last.v, BALL_R) : null;
    if (g) this.side = g[1] > 0 ? 'far' : 'near';
    const w = this.p[this.side];
    this.Kpre = Math.max(w.minPre, Math.round(w.pre * this.fps));
    this.Kpost = Math.max(w.minPost, Math.round(w.post * this.fps));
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

  // the camera's distance to a court point, along the way it looks
  depth(X) {
    const c = this.cal;
    return c.r1[2] * X[0] + c.r2[2] * X[1] + c.r3[2] * X[2] + c.t[2];
  }

  test(t) {
    if (this.pts.length < 8) return null;
    this.windows();
    const fps = this.fps;
    const key = Math.round(t * fps) - this.Kpost;
    const tb = (key - 0.5) / fps;
    if (tb > this.until) {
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
    if (this.pending >= 0 && key >= this.pending + this.D) return this.decide(t);
    return null;
  }

  decide(t) {
    const fps = this.fps;
    const D = this.D;
    let bestKey = this.pending;
    let bestF = -1;
    for (let k = this.pending - D; k <= this.pending + D; k++) { const F = this.F.get(k); if (F != null && F > bestF) { bestF = F; bestKey = k; } }
    this.pending = -1;
    const centre = (bestKey - 0.5) / fps;
    const pts = this.window(centre, 1);
    let best = null;
    for (let i = -12; i <= 12; i++) {
      const tb = centre + (i * 0.125) / fps;
      const r = this.fit(tb, pts, false);
      if (r && (!best || r.rss < best.r.rss)) best = { tb, r };
    }
    if (!best) return null;
    this.until = best.tb + this.p.refractory;
    const { U, V, kinkV } = best.r;
    const g = toCourt(this.cal, U, V, BALL_R);
    if (!g) return null;
    const at = { x: Math.round(g[0] * 100) / 100, y: Math.round(g[1] * 100) / 100 };
    if (Math.abs(g[0]) > COURT.halfD + 2.5 || Math.abs(g[1]) > COURT.halfL + 2.5) return this.let(t, best.tb, 'well off the court', at);
    const rise = this.risePx(g);
    if (!(kinkV < -this.p.kinkFrac * rise * 6)) return this.let(t, best.tb, 'too gentle a turn for a bounce', at);
    // Near the phone the ball's size gives its distance: on the ground it should look as big as the ground there
    // says. A ball hit by a racket a metre up looks much bigger than a ball on the court behind it.
    const dExp = (2 * this.cal.K.f * BALL_R) / Math.max(this.depth([g[0], g[1], BALL_R]), 0.1);
    const near = this.pts.filter((q) => Math.abs(q.t - best.tb) < 3.5 / fps && q.d > 0).map((q) => q.d);
    const dMeas = median(near);
    if (dExp >= 5 && dMeas) {
      const ratio = dMeas / dExp;
      if (ratio > 1 + this.p.sizeTolerance || ratio < 1 - this.p.sizeTolerance) {
        return this.let(t, best.tb, ratio > 1 ? 'the ball looked too big to be on the ground there' : 'the ball looked too small to be on the ground there', { ...at, size: Math.round(ratio * 100) / 100 });
      }
    }
    const half = g[1] > 0 ? 'far' : 'near';
    const ev = { t, tb: best.tb, x: g[0], y: g[1], half, U, V };
    const pt = this.point;
    // the server bouncing the ball before serving: the serve is next, from this end. Whatever the crossings say (a
    // toss goes up past the net's top in the picture, and the track can jump from one ball to another): a ball that
    // came straight down by a baseline never came across the net
    if (this.byHand(ev)) {
      pt.crossings = 0;
      pt.serveDone = false;
      pt.server = half;
      return { type: 'bounce', why: 'bounced before serving', ...ev };
    }
    // a second bounce, or a player bouncing the ball between points: never called
    if (pt.crossings === 0) return { type: 'bounce', why: 'no net crossing since the last bounce', ...ev };
    pt.crossings = 0;
    if (!pt.serveDone) return this.serve(ev, best, dMeas || dExp);
    const hitter = half === 'far' ? 'near' : 'far';
    const rect = rallyRect(hitter, this.lines);
    const j = judge(rect, g[0], g[1]);
    const call = { type: 'call', ...ev, margin: j.margin, out: j.out, line: j.line, ...this.doubtOf(ev, rect, flightInto(this.cal, this.pts, ev)) };
    return this.netCalling() ? this.hold(call, best, dMeas || dExp) : call;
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
    const f = flightInto(this.cal, this.pts, ev, sv.span);
    const across = !!f && (end === 'near' ? f.v[1] > 0 : f.v[1] < 0);
    const fast = across && Math.hypot(f.v[0], f.v[1]) >= sv.speed;
    if (Math.max(Math.abs(ev.x) - COURT.halfS, Math.abs(ev.y) - COURT.svc) > sv.far) {
      // deep, with no server known: a ball sent to the server between points (a serve never misses its box by that
      // much), so the server is at this end and the serve is still to come
      if (!known && Math.abs(ev.y) - COURT.svc > sv.sent) {
        pt.server = ev.half;
        return not('before the serve: sent to the server');
      }
      // otherwise taken as the serve, as ever, but too far from the boxes for anyone to need it called, or to be
      // sure it was one
      pt.serveDone = true;
      pt.servedAt = ev.tb;
      return not('serve: too far from the service boxes to judge');
    }
    if (!known && !fast) {
      pt.serveDone = true;
      pt.servedAt = ev.tb;
      return not('serve: not judged, as nothing showed it was the serve');
    }
    let court = this.serving ? this.serving.court : null;
    let from = court ? 'match' : null;
    if (!court && across) {
      court = this.courtFrom(f.v, ev, end);
      if (court) from = 'way in';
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
      this.netSeen.push({ t: r.t, looked: Array.isArray(r.looked) ? r.looked : [], spots: Array.isArray(r.spots) ? r.spots : [] });
      if (r.t > this.netLast) this.netLast = r.t;
      // answering again after it had gone quiet: calls wait for it once more
      if (this.netQuiet) {
        this.netQuiet = false;
        if (this.netIsReady) this.netChange('neural', 'the ball network is answering again');
      }
    }
    if (this.netSeen.length > 300) this.netSeen.splice(0, this.netSeen.length - 300);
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
