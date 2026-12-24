/* A past match's reel as a film, drawn by the app's own studio/ in Chromium, frame by frame, with its sound: to look at
   without an iPhone.

     node tools/film.mjs --match 0 [--effort] [--still 2000,6000] --out reel.mp4

   --match is one of the sample matches (src/core/sample.js). --still writes pictures of those moments instead (ms).
   The music is npm run music's; the umpire's call is there where its recordings are. */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { sayable } from '../src/core/calls.js';
import { MUSIC, openingCall, reelOf } from '../src/core/reel.js';
import { pastMatches } from '../src/core/sample.js';

const require = createRequire(import.meta.url);
const root = resolve(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2);
const arg = (name, or) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : or; };
const out = resolve(arg('--out', 'reel.mp4'));
const match = pastMatches()[Number(arg('--match', 0))];
const day = new Date(match.id).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const content = reelOf(match, { day, effort: args.includes('--effort') });
const ms = content.scenes.reduce((n, s) => n + s.ms, 0);
const FPS = 30;
const PAGES = 3;

const made = await build({ stdin: { contents: "import { drawFrame } from './reel.js'; window.drawFrame = drawFrame;", resolveDir: join(root, 'studio') }, bundle: true, write: false, format: 'iife' });
const { chromium } = require('playwright');
const browser = await chromium.launch();
async function pageOf() {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  await page.setContent('<canvas id="c"></canvas>');
  await page.addScriptTag({ content: made.outputFiles[0].text });
  await page.evaluate((c) => { window.content = c; }, content);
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
  for (const t of still.split(',')) writeFileSync(join(out, `${t.padStart(6, '0')}.png`), await frame(page, Number(t), 'image/png'));
} else {
  const count = Math.round((ms / 1000) * FPS);
  const dir = join(tmpdir(), `umpire-film-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  let next = 0;
  await Promise.all(Array.from({ length: PAGES }, async () => {
    const page = await pageOf();
    while (next < count) { const n = next++; writeFileSync(join(dir, `${String(n).padStart(5, '0')}.jpg`), await frame(page, (n * 1000) / FPS, 'image/jpeg')); }
  }));
  const track = join(root, `modules/umpire/ios/music/music_${MUSIC.find((n) => n * 1000 >= ms)}.mp3`);
  const voice = sayable(openingCall(match, [false, false]), (id) => existsSync(join(root, `assets/voice/${id}.wav`))).map((l) => l.say.map((id) => join(root, `assets/voice/${id}.wav`)));
  // laid as studio/film.js lays it: the call from CALL_AT, the music down under it
  const long = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }));
  const [CALL_AT, PAUSE, LOUD, UNDER] = ['CALL_AT', 'PAUSE', 'MUSIC', 'UNDER'].map((n) => Number(new RegExp(`\\b${n} = ([\\d.]+)`).exec(readFileSync(join(root, 'studio/film.js'), 'utf8'))[1]));
  const parts = [];
  let at = CALL_AT;
  voice.forEach((sentence, n) => { if (n) at += PAUSE; for (const f of sentence) { parts.push([f, at]); at += long(f); } });
  const down = parts.length ? `if(lt(t,${CALL_AT - 0.3}),${LOUD},if(lt(t,${CALL_AT}),${LOUD}-(${LOUD - UNDER})*(t-${CALL_AT - 0.3})/0.3,if(lt(t,${at}),${UNDER},min(${LOUD},${UNDER}+(${LOUD - UNDER})*(t-${at})/0.6))))` : String(LOUD);
  const mix = `[1:a]aresample=48000,volume='${down}':eval=frame[m];${parts.map(([, from], n) => `[${n + 2}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(from * 1000)}:all=1[v${n}];`).join('')}[m]${parts.map((x, n) => `[v${n}]`).join('')}amix=inputs=${parts.length + 1}:normalize=0:duration=first,alimiter=limit=0.95:level=0[a]`;
  const sound = existsSync(track) ? ['-i', track, ...parts.flatMap(([f]) => ['-i', f]), '-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '160k', '-shortest'] : [];
  await new Promise((ok, no) => {
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%05d.jpg'), ...sound, '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', arg('--crf', '18'), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], { stdio: 'inherit' });
    ff.on('exit', (code) => (code ? no(new Error('ffmpeg')) : ok()));
  });
  rmSync(dir, { recursive: true, force: true });
  console.log(`${out}: ${ms / 1000} s, ${execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=size', '-of', 'csv=p=0', out], { encoding: 'utf8' }).trim()} bytes`);
}
await browser.close();
