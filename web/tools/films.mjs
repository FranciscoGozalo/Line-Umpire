/* The films the first page plays inside its devices (public/site/): the app itself, filmed as it runs.

     node tools/films.mjs --app <the app's web export> --bezels <folder of Apple's device images> [--watch <the Watch's toss filmed on a Mac, a .mov>]
                          [--only iphone|watch] [--frames <folder to keep the frames in>]

   iPhone's toss is the app's own (src/screens/Toss.js), in Chromium at iPhone's points and safe areas (tools/preview.mjs). The page's
   clock is held and moved on 16 thousandths of a second at a time, which is one frame of the browser's; each frame is photographed, laid
   into Apple's image exactly as tools/pictures.mjs lays a picture, and cut to the screen. So the film is 62.5 frames a second, the toss
   at its own speed, and sits over the screen of the picture beside it (iphone-toss-*.webp) to the pixel: 656 by 1430, from 39, 35 of
   the picture's 735 by 1500.

   Apple Watch's toss is its own too, filmed by a Mac's simulator (.github/workflows/ios-simulator.yml, pages: tossfilm; the app tosses
   by itself there): the stretch from just before the coin leaves until everything is at rest, at the simulator's 416 by 496, which is
   the screen of watch-toss.webp from 73, 192 of its 560 by 880. Its last frame is written beside it as watch-large-tossed.png, for
   tools/pictures.mjs to make that picture from, so the two end alike.

   The page shows a film only once it is playing, over the picture it ends as (site/first.js), so a film needs no picture of its own. */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { SHAPES, STATES } from '../../tools/preview.mjs';
import { statusBar } from './pictures.mjs';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const arg = (name, or = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : or; };
const here = (path) => new URL(path, import.meta.url).pathname;
const app = arg('--app') && resolve(arg('--app'));
const bezels = arg('--bezels') && resolve(arg('--bezels'));
const watch = arg('--watch') && resolve(arg('--watch'));
const out = resolve(arg('--out', here('../public/site')));
const only = arg('--only');
const kept = arg('--frames') && resolve(arg('--frames'));

export const STEP = 16; // thousandths of a second: one frame of the browser's
export const RATE = '125/2'; // frames a second, which is one each STEP
/* Where a film sits in its picture, in the picture's own pixels (tools/pictures.mjs lays the screens there): x, y, width, height and
   the screen's corner. iPhone's is two pixels inside its screen's edge, clear of where Apple's image meets it. */
export const PLACE = { iphone: { of: [735, 1500], at: [39, 35, 656, 1430], corner: 88 }, watch: { of: [560, 880], at: [73, 192, 416, 496], corner: 76 } };
const LEAD = 0.55; // seconds the coin rests before it is flicked
const TAIL = 0.4; // and that everything stays as it ended

const ffmpeg = (list) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...list], { stdio: ['ignore', 'inherit', 'inherit'] });
/* A film of numbered PNGs, small and exact in its colours: H.264 that any browser plays, BT.709 said and used. */
const film = (frames, rate, to) => ffmpeg(['-framerate', rate, '-i', join(frames, '%04d.png'), '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '20', '-profile:v', 'high', '-tune', 'animation', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-movflags', '+faststart', '-an', to]);
const said = (file) => console.log(`${file.split('/').pop()}  ${Math.round(readFileSync(file).length / 1024)} KB`);

/* One frame as tools/pictures.mjs would lay it into iPhone's image, cut to the film's place. */
const frameIn = async ({ shot, frame, at }) => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [s, f] = await Promise.all([load(shot), load(frame)]);
  const c = document.createElement('canvas');
  c.width = f.naturalWidth; c.height = f.naturalHeight;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.save(); x.beginPath(); x.roundRect(37, 33, 661, 1434, 90); x.clip(); x.drawImage(s, 37, 33, 661, 1434); x.restore();
  x.drawImage(f, 0, 0);
  const cut = document.createElement('canvas');
  [cut.width, cut.height] = [at[2], at[3]];
  cut.getContext('2d').drawImage(c, at[0], at[1], at[2], at[3], 0, 0, at[2], at[3]);
  return cut.toDataURL('image/png');
};

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(out, { recursive: true });
  const work = kept || mkdtempSync(join(tmpdir(), 'umpire-films-'));
  if (!only || only === 'iphone') {
    if (!app || !existsSync(join(app, 'index.html'))) { console.log('--app: the folder of the app’s web export (npx expo export --platform web)'); process.exit(2); }
    if (!bezels || !existsSync(join(bezels, 'iphone-frame.webp'))) { console.log('--bezels: the folder with Apple’s device images (iphone-frame.webp)'); process.exit(2); }
    const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wav': 'audio/wav', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf' };
    const server = createServer((req, res) => {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const file = join(app, path === '/' ? 'index.html' : path);
      if (!file.startsWith(app) || !existsSync(file)) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
    });
    await new Promise((ok) => server.listen(0, ok));
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const desk = await browser.newPage();
    const frame = `data:image/webp;base64,${readFileSync(join(bezels, 'iphone-frame.webp')).toString('base64')}`;
    const [, width, height, inset] = SHAPES.find(([n]) => n === 'iphone-upright');
    const query = STATES.find(([s]) => s === 'first-coin')[1];
    for (const scheme of ['light', 'dark']) {
      const frames = join(work, `iphone-${scheme}`);
      rmSync(frames, { recursive: true, force: true });
      mkdirSync(frames, { recursive: true });
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'en-GB' });
      const page = await context.newPage();
      const wrong = [];
      page.on('pageerror', (e) => wrong.push(e.message));
      // the clock is held from before the app opens, so that the toss begins when it is asked to
      await page.clock.install({ time: new Date('2026-12-20T10:32:00Z') });
      await page.clock.pauseAt(new Date('2026-12-20T10:32:01Z'));
      await page.goto(`http://localhost:${server.address().port}/?${query}&inset=${inset.join(',')}`);
      // one hop of the page's own queue, in which React draws what a frame asked for (the clock's timers are not in it)
      const drawn = () => page.evaluate(() => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { const d = new MessageChannel(); d.port1.onmessage = () => ok(true); d.port2.postMessage(0); }; c.port2.postMessage(0); }));
      // the app draws itself with the clock held, the coin waiting on the thumb: nothing of the toss has happened until the clock moves
      let there = false;
      for (let i = 0; i < 200 && !there; i++) { await new Promise((ok) => setTimeout(ok, 50)); there = await page.evaluate(() => document.querySelectorAll('svg').length > 0 && document.body.innerText.includes('Who Serves First?')); }
      if (!there) throw new Error(`The toss never opened (${wrong.join('; ') || 'nothing was said'})`);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await new Promise((ok) => setTimeout(ok, 300));
      await page.evaluate(statusBar, scheme === 'dark' ? '#FFFFFF' : '#0F1512');
      let n = 0;
      const take = async () => {
        const shot = `data:image/png;base64,${(await page.screenshot({ type: 'png' })).toString('base64')}`;
        const png = await desk.evaluate(frameIn, { shot, frame, at: PLACE.iphone.at });
        writeFileSync(join(frames, `${String(++n).padStart(4, '0')}.png`), Buffer.from(png.split(',')[1], 'base64'));
      };
      // at rest first: the same frame for as long as the coin waits
      await take();
      const first = readFileSync(join(frames, '0001.png'));
      for (let i = 1; i < Math.round((LEAD * 1000) / STEP); i++) writeFileSync(join(frames, `${String(++n).padStart(4, '0')}.png`), first);
      // then the toss, a frame at a time, until the coin is still, whoever won is named and the two buttons are there
      let last = null;
      let same = 0;
      for (let i = 0; i < 400 && same < Math.round((TAIL * 1000) / STEP); i++) {
        await page.clock.runFor(STEP);
        await drawn();
        await take();
        const now = readFileSync(join(frames, `${String(n).padStart(4, '0')}.png`));
        // nothing counts as over before the coin has landed
        same = last && i > 120 && now.equals(last) ? same + 1 : 0;
        last = now;
      }
      await context.close();
      if (wrong.length) throw new Error(`The app said: ${wrong.join('; ')}`);
      film(frames, RATE, join(out, `toss-iphone-${scheme}.mp4`));
      console.log(`iPhone, ${scheme}: ${n} frames, ${(n * STEP / 1000).toFixed(2)} s`);
      said(join(out, `toss-iphone-${scheme}.mp4`));
    }
    await browser.close();
    server.close();
  }
  if ((!only || only === 'watch') && watch) {
    if (!existsSync(watch)) { console.log(`--watch: ${watch} is not there`); process.exit(2); }
    const frames = join(work, 'watch');
    rmSync(frames, { recursive: true, force: true });
    mkdirSync(frames, { recursive: true });
    // every frame of the Mac's film at an even 62.5 a second, as the simulator's own picture
    ffmpeg(['-i', watch, '-vf', `fps=${RATE},scale=${PLACE.watch.at[2]}:${PLACE.watch.at[3]}:flags=lanczos`, join(frames, 'all-%05d.png')]);
    const all = readdirSync(frames).filter((f) => f.startsWith('all-')).sort();
    const bytes = all.map((f) => readFileSync(join(frames, f)));
    // the toss: from the last frame that is as the one before the coin leaves, to where nothing changes any more
    const differs = (a, b) => !a.equals(b);
    let end = all.length - 1;
    while (end > 0 && !differs(bytes[end], bytes[end - 1])) end--;
    let start = end;
    // back from the end over the whole of the movement: a gap of more than half a second with nothing changing is before it
    let still = 0;
    for (let i = end; i > 0; i--) { if (differs(bytes[i], bytes[i - 1])) { start = i - 1; still = 0; } else if (++still > 31) break; }
    const from = Math.max(0, start - Math.round((LEAD * 1000) / STEP));
    const to = Math.min(all.length - 1, end + Math.round((TAIL * 1000) / STEP));
    let n = 0;
    for (let i = from; i <= to; i++) writeFileSync(join(frames, `${String(++n).padStart(4, '0')}.png`), bytes[i]);
    film(frames, RATE, join(out, 'toss-watch.mp4'));
    writeFileSync(join(work, 'watch-large-tossed.png'), bytes[to]);
    console.log(`Apple Watch: frames ${from} to ${to} of ${all.length}, ${(n * STEP / 1000).toFixed(2)} s; its last frame is ${join(work, 'watch-large-tossed.png')}`);
    said(join(out, 'toss-watch.mp4'));
  }
  if (!kept) rmSync(work, { recursive: true, force: true });
}
