/* A past match's reel as a film, drawn by the app's own studio/ in Chromium, frame by frame, with its sound: to look at
   without an iPhone.

     node tools/film.mjs --match 0 [--effort] [--still 2000,6000] --out reel.mp4

   --match is one of the sample matches (src/core/sample.js). --still writes pictures of those moments instead (ms).
   The music is npm run music's; the umpire's call is there where its recordings are. */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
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
  if (voice.length) console.log(`the umpire: ${voice.flat().length} recordings are here; a film has none until the call is whole`);
  const sound = existsSync(track) ? ['-i', track, '-af', 'volume=0.63', '-c:a', 'aac', '-b:a', '160k', '-shortest'] : [];
  await new Promise((ok, no) => {
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%05d.jpg'), ...sound, '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', arg('--crf', '18'), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], { stdio: 'inherit' });
    ff.on('exit', (code) => (code ? no(new Error('ffmpeg')) : ok()));
  });
  rmSync(dir, { recursive: true, force: true });
  console.log(`${out}: ${ms / 1000} s, ${execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=size', '-of', 'csv=p=0', out], { encoding: 'utf8' }).trim()} bytes`);
}
await browser.close();
