/* What a test clip's note, or a session's calls, says: read back and, for a note, played through the umpire again.
   Used by tools/replay.mjs, and tested on notes made from simulated play. */
import { calibrationFrom } from '../src/core/geometry.js';
import { LiveUmpire } from '../src/core/umpire.js';
import { doubtAt, lineCall, uncalled } from '../src/core/calls.js';

// The frames the ball finder reported ([time, how many, then x, y, size of each]): how many, how fast, how full.
export function framesSummary(frames) {
  const n = frames.length;
  if (!n) return { frames: 0 };
  const spots = [0, 0, 0, 0, 0, 0, 0];
  for (const r of frames) spots[Math.min(r[1], 6)]++;
  const gaps = [];
  for (let i = 1; i < n; i++) gaps.push(frames[i][0] - frames[i - 1][0]);
  gaps.sort((a, b) => a - b);
  const step = gaps.length ? gaps[gaps.length >> 1] : 0;
  // frames the camera dropped: a gap much longer than the usual one
  const dropped = gaps.filter((g) => step > 0 && g > 1.6 * step).length;
  return { frames: n, seconds: frames[n - 1][0] - frames[0][0], fps: step > 0 ? 1 / step : 0, dropped, spots, empty: spots[0] / n, full: spots[6] / n };
}

/* Plays a note's frames through the umpire as the phone did. Returns every bounce it judged or let go, each with
   what would be said. params: the umpire's own settings to try (UMPIRE_DEFAULTS); frames: other frames than the
   note's own (tools/find-ball.mjs's, for the same clip). */
export function replayNote(note, { params, frames, lines } = {}) {
  const c = note.calibration;
  if (!c || !c.H || !c.K) return { error: 'This note has no court in it: the clip was recorded before the court was marked.' };
  const rows = frames || note.ballFinder;
  if (!Array.isArray(rows) || !rows.length) return { error: 'This note has nothing from the ball finder: the clip was not recorded while calling.' };
  const cal = calibrationFrom(c.H, c.K, { refined: !!c.refined, farRough: !!c.farRough });
  const fps = note.fps || Math.round(framesSummary(rows).fps) || 120;
  const ump = new LiveUmpire(cal, fps, { lines: lines || note.lines || 'singles', params });
  const events = [];
  for (const row of rows) {
    const cands = [];
    for (let i = 0; i < row[1]; i++) cands.push({ u: row[2 + i * 3], v: row[3 + i * 3], d: row[4 + i * 3] });
    const ev = ump.frame(row[0], cands);
    if (!ev) continue;
    if (ev.type === 'call' && !uncalled(ev)) {
      // a serve judged against its box, a rally ball against its half, each with the doubt the umpire used (grown by
      // the ball's speed: calls.js doubtFor)
      const serve = !!ev.serve;
      const call = lineCall(ev, { serve, doubt: Number.isFinite(ev.doubt) ? ev.doubt : doubtAt(cal, ev.x, ev.y) });
      events.push({ t: ev.t, bounce: ev.tb, x: ev.x, y: ev.y, half: ev.half, out: ev.out, margin: ev.margin, line: ev.line, called: call ? (call.said ? (serve ? 'fault' : 'out') : 'too close') : 'in', ...(serve ? { serve: ev.serve } : null) });
    } else {
      events.push({ t: ev.t, bounce: ev.tb, x: ev.x, y: ev.y, half: ev.half, notCalled: uncalled(ev) || ev.why });
    }
  }
  return { cal, fps, events, summary: framesSummary(rows) };
}

const cm = (m) => `${(Math.abs(m) * 100).toFixed(1)} cm`;

// One line an event, as it would be read out to someone.
export function eventLine(e, t0 = 0) {
  const when = `${(e.bounce - t0).toFixed(2).padStart(7)} s`;
  const where = `${e.half} half, ${e.x >= 0 ? '+' : '−'}${Math.abs(e.x).toFixed(2)} m across, ${e.y >= 0 ? '+' : '−'}${Math.abs(e.y).toFixed(2)} m along`;
  if (e.notCalled) return `${when}  a bounce, not judged (${e.notCalled}); ${where}`;
  const what = /^out\b/.test(e.called) ? `OUT by ${cm(e.margin)}` : /^fault\b/.test(e.called) ? `FAULT by ${cm(e.margin)}` : e.called === 'too close' ? `too close to call (${cm(e.margin)} out)` : `in by ${cm(e.margin)}`;
  const box = e.serve ? `, a serve (${e.serve === 'either' ? 'box not known' : `${e.serve} court`})` : '';
  return `${when}  ${what}, ${e.line}${box}; ${where}`;
}
