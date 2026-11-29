/* Runs the phone's ball finder (tools/ball-finder.mjs, the twin of the Swift) over a test clip, on this computer, so
   its settings can be tried before they are sent to the phone in src/tuning.js. Needs ffmpeg.

     node tools/find-ball.mjs clip.mov                         what the finder sees, frame by frame, as a summary
     node tools/find-ball.mjs clip.mov --note clip.json        beside what the phone itself reported for that clip
     node tools/find-ball.mjs clip.mov --set yMin=70,crMax=160 with other settings
     node tools/find-ball.mjs clip.mov --out seen.json         every frame's spots, in the form the phone reports them
     node tools/find-ball.mjs clip.mov --pictures folder --every 12   every 12th frame as a picture, spots ringed

   A clip's note (its .json, shared from Test Clips) holds the search area and what the phone's finder reported
   while calling; with it, the area is used and the two are compared frame by frame. */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BallFinder, FINDER_DEFAULTS } from './ball-finder.mjs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1]?.startsWith('--') !== true) || args[0];
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : null; };
if (!file || file.startsWith('--')) { console.error('Which clip? node tools/find-ball.mjs clip.mov'); process.exit(2); }

const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate,avg_frame_rate,nb_frames', '-of', 'json', file], { encoding: 'utf8' });
if (probe.status !== 0) { console.error(`ffprobe could not read ${file}: ${probe.stderr}`); process.exit(1); }
const stream = JSON.parse(probe.stdout).streams[0];
const rate = (s) => { const [a, b] = String(s || '0/1').split('/').map(Number); return b ? a / b : a; };
const w = stream.width;
const h = stream.height;
const fps = rate(stream.avg_frame_rate) || rate(stream.r_frame_rate) || 30;

const settings = { ...FINDER_DEFAULTS };
for (const pair of (opt('set') || '').split(',').filter(Boolean)) { const [k, v] = pair.split('='); if (k in settings) settings[k] = Number(v); else { console.error(`No setting called ${k}. They are: ${Object.keys(settings).join(', ')}`); process.exit(2); } }
const note = opt('note') ? JSON.parse(readFileSync(opt('note'), 'utf8')) : null;
const finder = new BallFinder(settings);
const roiArg = opt('roi');
if (roiArg) finder.roi = roiArg.split(',').map(Number);

const pictures = opt('pictures');
const every = Number(opt('every') || 10);
if (pictures) mkdirSync(pictures, { recursive: true });

// each frame as the camera would hand it over: brightness, then colour at half size, all 0 to 255
const cw = w >> 1;
const ch = h >> 1;
const size = w * h + 2 * cw * ch;
const ff = spawn('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=in_range=auto:out_range=full', '-pix_fmt', 'yuvj420p', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });

const rows = [];
const counts = [];
let pending = Buffer.alloc(0);
let n = 0;

function ring(rgb, u, v, r, colour) {
  for (let a = 0; a < 64; a++) {
    const x = Math.round(u + r * Math.cos((a / 64) * 2 * Math.PI));
    const y = Math.round(v + r * Math.sin((a / 64) * 2 * Math.PI));
    if (x >= 0 && y >= 0 && x < w && y < h) { const i = (y * w + x) * 3; rgb[i] = colour[0]; rgb[i + 1] = colour[1]; rgb[i + 2] = colour[2]; }
  }
}

function picture(frame, spots, index) {
  const rgb = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const Y = frame.y[y * w + x];
      const c = (y >> 1) * cw + (x >> 1);
      const cb = frame.cb[c] - 128;
      const cr = frame.cr[c] - 128;
      const i = (y * w + x) * 3;
      rgb[i] = Math.max(0, Math.min(255, Y + 1.402 * cr));
      rgb[i + 1] = Math.max(0, Math.min(255, Y - 0.344 * cb - 0.714 * cr));
      rgb[i + 2] = Math.max(0, Math.min(255, Y + 1.772 * cb));
    }
  }
  for (const s of spots) { ring(rgb, s.u, s.v, Math.max(8, s.d), [255, 0, 255]); ring(rgb, s.u, s.v, Math.max(8, s.d) + 1, [255, 255, 255]); }
  writeFileSync(join(pictures, `frame-${String(index).padStart(5, '0')}.ppm`), Buffer.concat([Buffer.from(`P6\n${w} ${h}\n255\n`), rgb]));
}

ff.stdout.on('data', (chunk) => {
  pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
  while (pending.length >= size) {
    const buf = pending.subarray(0, size);
    pending = pending.subarray(size);
    const frame = { w, h, cw, ch, y: buf.subarray(0, w * h), cb: buf.subarray(w * h, w * h + cw * ch), cr: buf.subarray(w * h + cw * ch) };
    const spots = finder.find(frame);
    counts.push(spots.length);
    const row = [Math.round((n / fps) * 10000) / 10000, spots.length];
    for (const s of spots) row.push(Math.round(s.u * 10) / 10, Math.round(s.v * 10) / 10, Math.round(s.d * 10) / 10);
    rows.push(row);
    if (pictures && n % every === 0) picture(frame, spots, n);
    n++;
  }
});

ff.on('close', (code) => {
  if (code !== 0) { console.error(`ffmpeg stopped with ${code}`); process.exit(1); }
  const hist = [0, 0, 0, 0, 0, 0, 0];
  for (const c of counts) hist[Math.min(c, 6)]++;
  const pct = (k) => `${((100 * k) / Math.max(1, n)).toFixed(1)}%`;
  console.log(`${file}: ${w} × ${h}, ${fps.toFixed(1)} frames a second, ${n} frames (${(n / fps).toFixed(1)} s)`);
  console.log(`settings: ${Object.entries(settings).map(([k, v]) => `${k} ${v}`).join(', ')}${finder.roi ? `; search area ${finder.roi.join(', ')}` : ''}`);
  console.log('spots a frame:');
  hist.forEach((k, i) => console.log(`  ${i === 6 ? '6 (the most kept)' : i}: ${String(k).padStart(6)}  ${pct(k)}`));
  // a spot followed from one frame to the next is likely the ball: how long do such runs last?
  let run = 0;
  const runs = [];
  let last = null;
  for (const row of rows) {
    let near = null;
    if (last) for (let i = 0; i < row[1]; i++) { const u = row[2 + i * 3]; const v = row[3 + i * 3]; if (Math.hypot(u - last.u, v - last.v) < 120) { near = { u, v }; break; } }
    if (near) { run++; last = near; } else { if (run >= 3) runs.push(run); run = 0; last = row[1] ? { u: row[2], v: row[3] } : null; }
  }
  if (run >= 3) runs.push(run);
  runs.sort((a, b) => b - a);
  console.log(`runs of a spot followed frame to frame (3 frames or more): ${runs.length}; the longest ${runs.slice(0, 5).join(', ') || 'none'} frames`);
  if (note && Array.isArray(note.ballFinder)) {
    const phone = note.ballFinder;
    const ph = [0, 0, 0, 0, 0, 0, 0];
    for (const r of phone) ph[Math.min(r[1], 6)]++;
    console.log(`the phone reported ${phone.length} frames for this clip; spots a frame there: ${ph.map((k, i) => `${i}: ${k}`).join(', ')}`);
  }
  if (opt('out')) { writeFileSync(opt('out'), JSON.stringify({ file, width: w, height: h, fps, settings, frames: rows })); console.log(`every frame's spots are in ${opt('out')}`); }
  if (pictures) console.log(`pictures are in ${pictures} (PPM: ffmpeg -i frame-00000.ppm frame.png turns one into a PNG)`);
});
