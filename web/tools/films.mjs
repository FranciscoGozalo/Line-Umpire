/* The films the first page plays inside its devices (public/site/): the app itself, filmed as it runs.

     node tools/films.mjs --app <the app's web export> --bezels <folder of Apple's device images> [--watch <the Watch's toss filmed on a Mac, a .mov>]
                          [--only toss,game,reel,watch] [--scheme light|dark] [--frames <folder to keep the frames in>]

   toss   iPhone's toss is the app's own (src/screens/Toss.js), in Chromium at iPhone's points and safe areas (live.mjs). The page's
          clock is held and moved on 16 thousandths of a second at a time, which is one frame of the browser's; each frame is
          photographed, laid into Apple's image exactly as tools/pictures.mjs lays a picture, and cut to the screen. So the film is 62.5
          frames a second, the toss at its own speed, and sits over the screen of the picture beside it (iphone-toss-*.webp) to the
          pixel: 656 by 1430, from 39, 35 of the picture's 735 by 1500.
   game   the end of a match on iPhone's scoreboard (src/screens/Board.js), as it is at the court: a stand-in for Apple Watch says each
          point (live.mjs), and the umpire's own recordings are put where each is called (CALLS). It starts from the picture it plays
          over, which is made with it: iphone-called-*.webp. And the calls by themselves, for a page without its script.
   reel   a match's reel, made by the app's own studio (tools/film.mjs), as iPhone plays a film: across the screen, on black. Its narrator
          is The Tennis Broker, as the app records one with an ElevenLabs key (web/assets/narrator: the lines the app itself told of this
          match, asked for as src/narrator.js asks, one MP3 each). Its last
          page has no App Store badge until the app is on the App Store. The picture it plays over is one of its own pages, made with it:
          iphone-reel-playing.webp.
   watch  Apple Watch's toss is its own too, filmed by a Mac's simulator (.github/workflows/ios-simulator.yml, pages: tossfilm; the app
          tosses by itself there): the stretch from just before the coin leaves until everything is at rest, at the simulator's 416 by
          496, which is the screen of watch-toss.webp from 73, 192 of its 560 by 880. Its last frame is written beside it as
          watch-large-tossed.png, for tools/pictures.mjs to make that picture from, so the two end alike.

   The page shows a film only once it is playing, over its picture (site/first.js), so a film needs no picture of its own. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { recordings } from '../../src/core/calls.js';
import { SHAPES, STATES } from '../../tools/preview.mjs';
import { held, next, playedTo, scoreboard, serve } from './live.mjs';
import { intoIPhone, statusBar } from './pictures.mjs';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const arg = (name, or = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : or; };
const here = (path) => new URL(path, import.meta.url).pathname;
const app = arg('--app') && resolve(arg('--app'));
const bezels = arg('--bezels') && resolve(arg('--bezels'));
const watch = arg('--watch') && resolve(arg('--watch'));
const out = resolve(arg('--out', here('../public/site')));
const only = arg('--only') ? arg('--only').split(',') : ['toss', 'game', 'reel', 'watch'];
const schemes = arg('--scheme') ? [arg('--scheme')] : ['light', 'dark'];
const kept = arg('--frames') && resolve(arg('--frames'));

export const STEP = 16; // thousandths of a second: one frame of the browser's
export const RATE = '125/2'; // frames a second, which is one each STEP
/* Where a film sits in its picture, in the picture's own pixels (tools/pictures.mjs lays the screens there): x, y, width, height and
   the screen's corner. iPhone's is two pixels inside its screen's edge, clear of where Apple's image meets it. */
export const PLACE = { iphone: { of: [735, 1500], at: [39, 35, 656, 1430], corner: 88 }, watch: { of: [560, 880], at: [73, 192, 416, 496], corner: 76 } };
const LEAD = 0.55; // seconds the coin rests before it is flicked
const TAIL = 0.4; // and that everything stays as it ended

/* The end of a match: Morag serves for it at 6–4 5–4, and thirty–all has just been called. When each call is heard, in thousandths of a
   second from the film's start; the point it calls was won CALLED before it (the first of them before the film begins). */
export const GAME = { starts: playedTo({ serves: 1, games: '0101000110' + '010101001', points: '010' }), points: [1, 1, 0, 0, 0] };
export const CALLS = [['score_thirty_all', 300], ['score_thirty_forty', 2590], ['score_deuce', 5020], ['advantage_server', 6820], ['match', 9560]];
const CALLED = 140; // from Apple Watch, to iPhone, to the first of the umpire's voice
const GAME_MS = 12900;
const SETTLED = 700; // after a point, when the score has risen into its place
/* A reel worth a minute of anybody's time: who played, who led, where it turned and how it ended, told by the app itself. */
export const REEL = ['--match', '0', '--sections', 'meet,flow,turn', '--style', 'trailer', '--colour', 'lime', '--photo', 'racquet', '--narrator', 'web/assets/narrator', '--no-badge'];
const REEL_AT = 0.5; // how far into it the picture it plays over was taken

const ffmpeg = (list) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...list], { stdio: ['ignore', 'inherit', 'inherit'] });
/* A film of numbered PNGs, small and exact in its colours: H.264 that any browser plays, BT.709 said and used. sound: a file to go with it. */
const film = (frames, rate, to, sound = null) => ffmpeg(['-framerate', rate, '-i', join(frames, '%04d.png'), ...(sound ? ['-i', sound] : []), '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
  '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '20', '-profile:v', 'high', '-tune', 'animation', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-movflags', '+faststart', ...(sound ? ['-c:a', 'aac', '-b:a', '96k', '-ar', '48000', '-ac', '1'] : ['-an']), to]);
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

/* A whole screen as Apple's image shows it: the frame with the film's own picture on its place, for a film to play over. */
const pictureOn = async ({ still, frame, at, corner }) => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [s, f] = await Promise.all([load(still), load(frame)]);
  const c = document.createElement('canvas');
  c.width = f.naturalWidth; c.height = f.naturalHeight;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.save(); x.beginPath(); x.roundRect(37, 33, 661, 1434, 90); x.clip(); x.fillStyle = '#000'; x.fillRect(37, 33, 661, 1434);
  // across the screen, in the middle of it, as iPhone plays a film and as the page lays this one (object-fit: contain)
  const tall = (at[2] * s.naturalHeight) / s.naturalWidth;
  x.drawImage(s, at[0], at[1] + (at[3] - tall) / 2, at[2], tall);
  x.restore();
  x.drawImage(f, 0, 0);
  return c.toDataURL('image/webp', 0.9);
};

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(out, { recursive: true });
  const work = kept || mkdtempSync(join(tmpdir(), 'umpire-films-'));
  mkdirSync(work, { recursive: true });
  const png = (n) => `${String(n).padStart(4, '0')}.png`;
  const fresh = (name) => { const dir = join(work, name); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); return dir; };
  const devices = only.some((x) => x === 'toss' || x === 'game' || x === 'reel');
  if (devices && (!bezels || !existsSync(join(bezels, 'iphone-frame.webp')))) { console.log('--bezels: the folder with Apple’s device images (iphone-frame.webp)'); process.exit(2); }
  const { chromium } = devices ? require('playwright') : {};
  const browser = devices ? await chromium.launch() : null;
  const desk = browser && await browser.newPage();
  const frame = devices && `data:image/webp;base64,${readFileSync(join(bezels, 'iphone-frame.webp')).toString('base64')}`;
  const bytesOf = (url) => Buffer.from(url.split(',')[1], 'base64');
  if (only.includes('toss') || only.includes('game')) {
    if (!app || !existsSync(join(app, 'index.html'))) { console.log('--app: the folder of the app’s web export (npx expo export --platform web)'); process.exit(2); }
    const { address, close } = await serve(app);
    const [, ...size] = SHAPES.find(([n]) => n === 'iphone-upright');
    const as = { address, size: size.slice(0, 2), inset: size[2] };
    // the screen as it is now, laid into Apple's image and cut to the film's place
    const shotOf = async (page) => `data:image/png;base64,${(await page.screenshot({ type: 'png' })).toString('base64')}`;
    const cut = async (page) => bytesOf(await desk.evaluate(frameIn, { shot: await shotOf(page), frame, at: PLACE.iphone.at }));
    if (only.includes('toss')) {
      const query = STATES.find(([x]) => x === 'first-coin')[1];
      for (const scheme of schemes) {
        const frames = fresh(`iphone-${scheme}`);
        // the clock is held from before the app opens, so that the toss begins when it is asked to: the coin waits on the thumb
        const { page, run, wrong, close: shut } = await held(browser, { ...as, scheme, query });
        await page.waitForFunction(() => document.querySelectorAll('svg').length > 0 && document.body.innerText.includes('Who Serves First?'));
        await page.evaluate(statusBar, scheme === 'dark' ? '#FFFFFF' : '#0F1512');
        let n = 0;
        const take = async () => { const now = await cut(page); writeFileSync(join(frames, png(++n)), now); return now; };
        // at rest first: the same frame for as long as the coin waits
        const first = await take();
        for (let i = 1; i < Math.round((LEAD * 1000) / STEP); i++) writeFileSync(join(frames, png(++n)), first);
        // then the toss, a frame at a time, until the coin is still, whoever won is named and the two buttons are there
        let last = null;
        let same = 0;
        for (let i = 0; i < 400 && same < Math.round((TAIL * 1000) / STEP); i++) {
          await run(STEP);
          const now = await take();
          // nothing counts as over before the coin has landed
          same = last && i > 120 && now.equals(last) ? same + 1 : 0;
          last = now;
        }
        await shut();
        if (wrong.length) throw new Error(`The app said: ${wrong.join('; ')}`);
        film(frames, RATE, join(out, `toss-iphone-${scheme}.mp4`));
        console.log(`toss, ${scheme}: ${n} frames, ${((n * STEP) / 1000).toFixed(2)} s`);
        said(join(out, `toss-iphone-${scheme}.mp4`));
      }
    }
    if (only.includes('game')) {
      // the calls, each where it is heard
      const voices = recordings();
      for (const [id] of CALLS) if (!voices.has(id)) throw new Error(`The app has no recording called ${id}`);
      const sound = join(work, 'calls.wav');
      ffmpeg([...CALLS.flatMap(([id]) => ['-i', here(`../../assets/voice/${id}.wav`)]), '-filter_complex',
        `${CALLS.map(([, at], i) => `[${i}:a]aresample=48000,adelay=${at}:all=1[c${i}];`).join('')}${CALLS.map((_, i) => `[c${i}]`).join('')}amix=inputs=${CALLS.length}:normalize=0,apad,atrim=0:${GAME_MS / 1000}[a]`, '-map', '[a]', sound]);
      if (schemes.includes('light')) { ffmpeg(['-i', sound, '-c:a', 'libmp3lame', '-b:a', '64k', '-ac', '1', join(out, 'hear-a-game.mp3')]); said(join(out, 'hear-a-game.mp3')); }
      const EACH = STEP * 2; // the light behind the score moves, so every frame of it is its own
      for (const scheme of schemes) {
        const frames = fresh(`game-${scheme}`);
        const { page, run, says, wrong, close: shut } = await scoreboard(browser, { ...as, scheme, match: GAME.starts });
        let m = next(GAME.starts, GAME.points[0]);
        await says(m);
        await run(SETTLED);
        writeFileSync(join(out, `iphone-called-${scheme}.webp`), bytesOf(await desk.evaluate(intoIPhone, { shot: await shotOf(page), frame })));
        said(join(out, `iphone-called-${scheme}.webp`));
        let n = 0;
        let won = 1;
        for (let at = 0; at < GAME_MS; at += EACH) {
          writeFileSync(join(frames, png(++n)), await cut(page));
          if (won < GAME.points.length && at + EACH > CALLS[won][1] - CALLED) { m = next(m, GAME.points[won++]); await says(m); }
          await run(EACH);
        }
        await shut();
        if (wrong.length) throw new Error(`The app said: ${wrong.join('; ')}`);
        film(frames, `${1000 / EACH}`, join(out, `game-iphone-${scheme}.mp4`), sound);
        console.log(`game, ${scheme}: ${n} frames, ${((n * EACH) / 1000).toFixed(2)} s`);
        said(join(out, `game-iphone-${scheme}.mp4`));
      }
    }
    close();
  }
  if (only.includes('reel')) {
    const whole = join(work, 'reel.mp4');
    execFileSync(process.execPath, [here('../../tools/film.mjs'), ...REEL, '--crf', '16', '--out', whole], { stdio: 'inherit', cwd: here('../..') });
    const lasts = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', whole], { encoding: 'utf8' }));
    // as large as iPhone's screen in Apple's image shows it on a sharp screen, and no larger
    ffmpeg(['-i', whole, '-vf', 'scale=720:1280:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '24', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', join(out, 'reel.mp4')]);
    said(join(out, 'reel.mp4'));
    const still = join(work, 'reel.png');
    ffmpeg(['-ss', String(Number(arg('--still', lasts * REEL_AT))), '-i', whole, '-frames:v', '1', still]);
    writeFileSync(join(out, 'iphone-reel-playing.webp'), bytesOf(await desk.evaluate(pictureOn, { still: `data:image/png;base64,${readFileSync(still).toString('base64')}`, frame, at: PLACE.iphone.at })));
    said(join(out, 'iphone-reel-playing.webp'));
    console.log(`reel: ${lasts.toFixed(2)} s`);
  }
  if (browser) await browser.close();
  if (only.includes('watch') && watch) {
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
