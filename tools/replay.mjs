/* Reads what the phone kept, and says it plainly.

     node tools/replay.mjs calls-2026-11-29T10-15-00Z.json      a session's calls: every bounce judged or let go
     node tools/replay.mjs clip-….json                          a clip's note: what the ball finder reported in each
                                                                frame, played through the umpire again
     node tools/replay.mjs clip-….json --seen seen.json         the same, with tools/find-ball.mjs's frames instead
     node tools/replay.mjs clip-….json --set near.fth=14,gap=1.2  with other settings for the umpire

   Both files are shared from Test Clips in the app (Share Calls, Share Note). */
import { readFileSync } from 'node:fs';
import { UMPIRE_DEFAULTS } from '../src/core/umpire.js';
import { eventLine, framesSummary, replayNote } from './replay-lib.mjs';

const args = process.argv.slice(2);
const file = args[0];
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : null; };
if (!file || file.startsWith('--')) { console.error('Which file? node tools/replay.mjs calls-….json'); process.exit(2); }
const data = JSON.parse(readFileSync(file, 'utf8'));

const params = {};
for (const pair of (opt('set') || '').split(',').filter(Boolean)) {
  const [k, v] = pair.split('=');
  const [a, b] = k.split('.');
  if (b) params[a] = { ...UMPIRE_DEFAULTS[a], ...params[a], [b]: Number(v) }; else params[a] = Number(v);
}

console.log(`${data.app || 'Line Umpire'} · ${file}`);
if (Array.isArray(data.events)) {
  // a session's calls
  const ev = data.events;
  const called = (c) => ev.filter((e) => e.called === c).length;
  console.log(`from ${data.started} to ${data.ended}; ${data.lines || 'singles'} lines; camera ${data.camera ? `${data.camera.position}, ${data.camera.fps} frames a second` : 'unknown'}`);
  if (data.calibration) console.log(`the phone was ${data.calibration.height.toFixed(2)} m up, ${Math.abs(data.calibration.offMiddle).toFixed(1)} m off the middle, ${data.calibration.fenceBehindBaseline.toFixed(1)} m behind the baseline; court ${data.calibration.refined ? `found from ${data.calibration.crossingsFound} line crossings` : 'from the marks alone'}`);
  // a serve not judged was kept as 'serve' before serves were called, and as 'serve: …' with why since
  const unjudged = (e) => e.notCalled && /^serve\b/.test(e.notCalled);
  console.log(`${ev.length} bounces: ${called('out') + called('out, muted')} called out, ${called('fault') + called('fault, muted')} faults, ${called('in')} in, ${called('too close')} too close to call (${ev.filter((e) => e.called && e.serve).length} of them serves), ${ev.filter(unjudged).length} serves not judged, ${ev.filter((e) => e.notCalled && !unjudged(e)).length} second bounces or balls bounced or sent before a serve`);
  const t0 = ev.length ? ev[0].bounce : 0;
  for (const e of ev) console.log(`  ${eventLine(e, t0)}`);
  if (Array.isArray(data.letGo) && data.letGo.length) {
    const why = {};
    for (const l of data.letGo) why[l.why] = (why[l.why] || 0) + 1;
    console.log(`${data.letGo.length} turns in the ball's flight were looked at and not taken for a bounce:`);
    for (const [w, k] of Object.entries(why).sort((a, b) => b[1] - a[1])) console.log(`  ${String(k).padStart(4)}  ${w}`);
  }
} else {
  // a clip's note
  console.log(`recorded ${data.recordedAt}; ${data.seconds || '?'} s; camera ${data.camera}, ${data.fps} frames a second, ${data.width} × ${data.height}`);
  const phone = Array.isArray(data.ballFinder) ? framesSummary(data.ballFinder) : null;
  const frames = opt('seen') ? JSON.parse(readFileSync(opt('seen'), 'utf8')).frames : null;
  const show = (label, s) => console.log(`${label}: ${s.frames} frames over ${s.seconds.toFixed(1)} s (${s.fps.toFixed(0)} a second, ${s.dropped} dropped); spots a frame: ${s.spots.map((k, i) => `${i === 6 ? '6+' : i}: ${k}`).join(', ')}`);
  if (phone && phone.frames) show('what the phone’s finder reported', phone);
  if (frames) show('what find-ball.mjs reported', framesSummary(frames));
  const r = replayNote(data, { params, frames });
  if (r.error) { console.log(r.error); process.exit(0); }
  console.log(`played through the umpire${Object.keys(params).length ? ` with ${opt('set')}` : ''}: ${r.events.length} bounces`);
  const t0 = (frames || data.ballFinder)[0][0];
  for (const e of r.events) console.log(`  ${eventLine(e, t0)}`);
}
