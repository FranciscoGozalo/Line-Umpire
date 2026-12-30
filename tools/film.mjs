/* A past match's reel as a film, drawn by the app's own studio/ in Chromium, frame by frame, with its sound: to look at
   without an iPhone.

     node tools/film.mjs [--match 0 | --shaped] [--lines told.json] [--sections meet,sets,turn | --sections all] [--turn 0] [--style trailer] [--colour lime] [--hue 300] [--photo racquet] [--narrator <folder>] [--place rain,9,22]
                         [--still 2000,6000] [--no-badge] --out reel.mp4

   --match is one of the sample matches (src/core/sample.js), --shaped the match built point by point for the tests
   (test/support/shape.mjs: a set down, 7–5, then a match tie-break); --lines a telling written by hand or by an AI, as
   { "lines": [{ "slot", "line", "tone" }] }, held to the app's own truth check before it is drawn (the app's own telling
   without it); --still pages draws every page once it has settled; --sections those ticked (src/core/reel.js), the usual ones
   without it; --turn how many times Write Another was tapped. --narrator is a folder of the lines recorded, each by its slot
   (meet.mp3, turned.mp3…); without it they are only on the screen. --place is where it was and in what (src/core/sample.js sampleConditions). --no-badge leaves Apple's badge off the last page (the website's, until the app is on the App Store). --still writes pictures of those moments instead (ms).
   The music is npm run music's; the umpire's calls are the app's own recordings. */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { spokenNames } from '../src/core/match.js';
import { ownTelling } from '../src/core/telling.js';
import { lookOf } from '../src/core/looks.js';
import { cuesOf, reelOf, SECTIONS, USUAL } from '../src/core/reel.js';
import { sceneOf } from '../src/core/conditions.js';
import { pastMatches, sampleConditions } from '../src/core/sample.js';
import { statsOf } from '../src/core/stats.js';
import { checked, plotOf } from '../src/core/story.js';
import { tellable } from '../src/core/brief.js';
import { levels, playings, toVoice } from '../studio/film.js';

const require = createRequire(import.meta.url);
const root = resolve(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2);
const arg = (name, or) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : or; };
const out = resolve(arg('--out', 'reel.mp4'));
const past = pastMatches();
const match = args.includes('--shaped') ? (await import('../test/support/shape.mjs')).shaped() : past[Number(arg('--match', 0))];
const day = new Date(match.id).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const long = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }));

const { minutes } = statsOf(match);
const time = new Date(match.id).toLocaleTimeString(arg('--region', 'en-GB'), { hour: 'numeric', minute: '2-digit' });
const scene = sceneOf(match, minutes, { ...sampleConditions(match, minutes, arg('--place', '')), units: { mph: true }, time });
const plot = plotOf(match, { matches: args.includes('--shaped') ? [] : past, scene });
const asked = arg('--sections', '');
const chosen = asked === 'all' ? SECTIONS.map((x) => x.id) : asked ? asked.split(',') : USUAL;
const given = arg('--lines', '');
const own = () => ownTelling(match, plot, chosen, { turn: Number(arg('--turn', 0)), style: arg('--style', undefined) });
const { lines, title } = given ? (() => {
  const tell = tellable(match, plot, chosen);
  const script = JSON.parse(readFileSync(resolve(given), 'utf8'));
  const { ok, problems, lines: kept } = checked(script, plot, tell.slots, tell.known);
  if (!ok) { console.error(problems.join('\n')); process.exit(1); }
  return { lines: kept || script.lines, title: script.title || own().title };
})() : own();
const told = arg('--narrator', '');
const files = (part) => (part.who === 'umpire' ? part.say.map((id) => join(root, `assets/voice/${id}.wav`)) : [join(told, `${part.slot}.mp3`)]).filter(existsSync);
const seconds = (part) => files(part).reduce((n, f) => n + long(f), 0) || null;
const content = reelOf(match, plot, { chosen, lines, title, day: `${day}, ${time}`, narrator: !!told, seconds, look: lookOf(arg('--colour', 'lime'), Number(arg('--hue', 300))), photo: arg('--photo') });
const { ms } = content;
const FPS = 30;
const PAGES = 3;

// before the app is on the App Store there is no badge to show: the last page as it is without it
const bare = { name: 'bare', setup(b) { b.onLoad({ filter: /[\\/]studio[\\/]badge\.js$/ }, () => ({ contents: "export const BADGE = { width: 0, height: 1, paths: [] }; export const CREDIT = '';" })); } };
const made = await build({ stdin: { contents: "import { take } from './photograph.js'; import { drawFrame } from './reel.js'; Object.assign(window, { drawFrame, take });", resolveDir: join(root, 'studio') }, bundle: true, write: false, format: 'iife', plugins: args.includes('--no-badge') ? [bare] : [] });
const { chromium } = require('playwright');
const browser = await chromium.launch();
async function pageOf() {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  await page.setContent('<canvas id="c"></canvas>');
  await page.addScriptTag({ content: made.outputFiles[0].text });
  await page.evaluate((c) => { window.content = c; }, content);
  if (content.photo) await page.evaluate(([id, data]) => window.take(id, data), [content.photo, readFileSync(join(root, `assets/photographs/${content.photo}.jpg`)).toString('base64')]);
  return page;
}
const frame = (page, at, type) => page.evaluate(([t, kind]) => {
  const c = document.getElementById('c');
  window.drawFrame(c, window.content, t);
  return c.toDataURL(kind, 0.96).split(',')[1];
}, [at, type]).then((x) => Buffer.from(x, 'base64'));

const still = arg('--still');
if (still) {
  mkdirSync(out, { recursive: true });
  const page = await pageOf();
  // every page once it has settled: nine tenths of the way through it
  const when = still === 'pages' ? content.scenes.map((s) => [String(Math.round(s.at + s.ms * 0.9)), s.id]) : still.split(',').map((t) => [t, '']);
  for (const [t, id] of when) writeFileSync(join(out, `${t.padStart(6, '0')}${id ? `-${id}` : ''}.png`), await frame(page, Number(t), 'image/png'));
} else {
  const count = Math.round((ms / 1000) * FPS);
  const dir = join(tmpdir(), `umpire-film-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  let next = 0;
  await Promise.all(Array.from({ length: PAGES }, async () => {
    const page = await pageOf();
    while (next < count) { const n = next++; writeFileSync(join(dir, `${String(n).padStart(5, '0')}.jpg`), await frame(page, (n * 1000) / FPS, 'image/jpeg')); }
  }));
  // mixed as studio/film.js mixes it, each voice brought to the loudness of the rest by its own rule
  const RATE = 48000;
  const heard = (f) => { const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.length)); };
  const loudness = (f) => { const samples = heard(f); return toVoice({ sampleRate: RATE, getChannelData: () => samples }); };
  const track = join(root, `modules/umpire/ios/music/music_${content.music}.mp3`);
  const spans = [];
  const voices = [];
  for (const cue of cuesOf(content, files)) {
    let end = cue.at;
    for (const f of cue.data) { voices.push([f, end]); end += long(f); }
    if (end > cue.at) spans.push([cue.at, end, 0.22]);
  }
  let sound = [];
  if (existsSync(track)) {
    const lasts = long(track);
    const points = levels(spans);
    const level = points.slice(1).reduceRight((rest, [t, v], i) => { const [a, b] = points[i]; return t > a ? `if(lt(t,${t}),${b}+(${v - b})*(t-${a})/${t - a},${rest})` : rest; }, String(points.at(-1)[1]));
    const plays = playings(ms / 1000, lasts, spans);
    const inputs = [...plays.map(() => track), ...voices.map(([f]) => f)];
    const music = plays.map((p, i) => `[${i + 1}:a]aresample=48000,adelay=${Math.round(p.at * 1000)}:all=1${p.from != null ? `,afade=t=in:st=${p.from}:d=0.8` : ''}${p.to != null ? `,afade=t=out:st=${p.to - 0.8}:d=0.8` : ''}[p${i}];`).join('');
    const said = voices.map(([f, at], i) => `[${plays.length + i + 1}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${loudness(f).toFixed(3)},adelay=${Math.round(at * 1000)}:all=1[v${i}];`).join('');
    const mix = `${music}${plays.map((_, i) => `[p${i}]`).join('')}amix=inputs=${plays.length}:normalize=0,volume='${level}':eval=frame[m];${said}[m]${voices.map((_, i) => `[v${i}]`).join('')}amix=inputs=${voices.length + 1}:normalize=0:duration=longest,alimiter=limit=0.95:level=0,atrim=0:${ms / 1000}[a]`;
    sound = [...inputs.flatMap((f) => ['-i', f]), '-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '160k', '-shortest'];
  }
  await new Promise((ok, no) => {
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%05d.jpg'), ...sound, '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', arg('--crf', '18'), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], { stdio: 'inherit' });
    ff.on('exit', (code) => (code ? no(new Error('ffmpeg')) : ok()));
  });
  rmSync(dir, { recursive: true, force: true });
  console.log(`${out}: ${ms / 1000} s, ${execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=size', '-of', 'csv=p=0', out], { encoding: 'utf8' }).trim()} bytes`);
}
await browser.close();
