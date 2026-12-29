/* What a match makes, shown on the site as itself (public/site/made-*.webp): the picture of its result and the cover of its report, drawn
   by the app's own studio and report from the invented match its reel tells (films.mjs REEL).

     node tools/made.mjs [--out <folder>] */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { pastMatches } from '../../src/core/sample.js';
import { statsOf } from '../../src/core/stats.js';
import { pictureOf } from '../../src/core/picture.js';
import { PAPER, coverOf } from '../../src/core/report.js';
import { lookOf } from '../../src/core/looks.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = (path) => new URL(path, import.meta.url).pathname;
const out = resolve(process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : here('../public/site'));
const DAY = { picture: 'Sun 20 Dec', report: 'Sun 20 Dec 2026', time: '10:32' }; // as the app writes them on a British iPhone
const PICTURE = { colour: 'coral', shape: 'post', wide: 720 };
const REPORT = { colour: 'sky', photo: 'net', wide: 720 };

mkdirSync(out, { recursive: true });
const match = pastMatches()[0];
const studio = await build({ stdin: { contents: "import { take, under } from './photograph.js'; import { drawPicture } from './picture.js'; Object.assign(window, { drawPicture, take, under });", resolveDir: here('../../studio') }, bundle: true, write: false, format: 'iife', logLevel: 'warning', loader: { '.woff2': 'dataurl', '.ttf': 'dataurl' } });
const browser = await chromium.launch();
const wrong = [];
const page = await browser.newPage({ deviceScaleFactor: REPORT.wide / PAPER.w, viewport: { width: PAPER.w, height: PAPER.h } });
page.on('pageerror', (e) => wrong.push(e.message));
await page.setContent('<canvas id="c"></canvas>');
await page.addScriptTag({ content: studio.outputFiles[0].text });
const webp = (from, wide, tall) => page.evaluate(async ([src, w, h]) => {
  const i = new Image();
  i.src = src;
  await i.decode();
  const c = document.createElement('canvas');
  c.width = w; c.height = h ?? Math.round((w * i.naturalHeight) / i.naturalWidth);
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(i, 0, 0, c.width, c.height);
  return c.toDataURL('image/webp', 0.9);
}, [from, wide, tall]);
const keep = (name, url) => { const bytes = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(join(out, `${name}.webp`), bytes); console.log(`${name}.webp  ${Math.round(bytes.length / 1024)} KB`); };

const content = pictureOf(match, statsOf(match), { day: DAY.picture, look: lookOf(PICTURE.colour, 300), shape: PICTURE.shape });
keep('made-picture', await webp(await page.evaluate((c) => { const k = document.getElementById('c'); window.drawPicture(k, c); return k.toDataURL('image/png'); }, content), PICTURE.wide));

// the photograph is under its layer in the report's colour, as Share has it; no code, since it would open a match that isn't there
const look = lookOf(REPORT.colour, 300);
await page.evaluate(([i, d]) => window.take(i, d), [REPORT.photo, readFileSync(here(`../../assets/photographs/${REPORT.photo}.jpg`)).toString('base64')]);
const ground = await page.evaluate(([id, of, [w, h], [wide, tall]]) => {
  // cut from the middle of the reel's, as studio/entry.js cuts it
  const c = Object.assign(document.createElement('canvas'), { width: wide * 2, height: tall * 2 });
  const deep = Math.round((w * tall) / wide);
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(window.under(id, of, w, h), 0, Math.round((h - deep) / 2), w, deep, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.92);
}, [REPORT.photo, look, [1080, 1920], [PAPER.w, PAPER.h]]);
const sheet = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: PAPER.w, height: PAPER.h }, locale: 'en-GB' });
sheet.on('pageerror', (e) => wrong.push(e.message));
await sheet.setContent(coverOf(match, { day: DAY.report, time: DAY.time, look, ground, code: null }));
await sheet.waitForTimeout(400);
keep('made-report', await webp(`data:image/png;base64,${(await sheet.screenshot({ type: 'png' })).toString('base64')}`, REPORT.wide));
await browser.close();
if (wrong.length) { console.log(`The app said: ${wrong.join('; ')}`); process.exit(1); }
