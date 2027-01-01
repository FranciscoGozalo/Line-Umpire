/* The App Store's screenshots: each of the listing's ten headlines (docs/app-store-listing/en.json) over Apple's own device image with
   the app's real screen inside, on the site's ground (its lights and the fine lines of a ball's seam); and Apple Watch's own set, the simulator's screens as they are.

     node tools/store-shots.mjs --app <the app's web export> --bezels <Apple's device images> [--duo] [--watch <Watch simulator pictures>] [--out <folder>] [--only 1,2]

   --app      the folder `npx expo export --platform web` writes, with its made-up matches (src/preview.web.js)
   --bezels   Apple's device images, which are Apple's and not kept in this repository: iphone-frame.webp, its screen see-through; for --duo,
              duo-open-*.webp and duo-upright-*.webp, iPhone Duo open with a light and a dark screen in it (web/tools/pictures.mjs intoDuo)
   --duo      iPhone Duo's own set in place of iPhone's: the same ten, with the app as it is on its open display
   --watch    PNGs from the Watch simulator, 416 by 496 (.github/workflows/ios-simulator.yml: watch-large-*.png), for Apple Watch's set
   --out      where they go: NN-name.png, 1320 by 2868 (iPhone 6.9-inch); duo/NN-name.png, 2007 by 2853 (iPhone Duo); and watch/NN-name.png,
              416 by 496 (Apple Watch Series 10)

   iPhone is photographed from the export in Chromium at its own points and safe areas (tools/preview.mjs), three pixels to a point, and
   laid into Apple's image at the screen's own place, the image whole and unchanged but for its size; the two Apple Watches of the second
   are the site's own pictures of it (web/public/site, made by web/tools/pictures.mjs). No shadows, tilts or overlaps, as Apple's
   marketing guidelines ask. The names are invented (Morag, Sam, Priya…). */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { SHAPES, STATES } from './preview.mjs';
import { DUO_STATUS, duoStatus, intoDuo, statusBar } from '../web/tools/pictures.mjs';
import { drawing } from '../web/tools/ground.mjs';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const arg = (name, or = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : or; };
const here = (path) => new URL(path, import.meta.url).pathname;
const app = arg('--app') && resolve(arg('--app'));
const bezels = arg('--bezels') && resolve(arg('--bezels'));
const watch = arg('--watch') && resolve(arg('--watch'));
const duo = args.includes('--duo');
const out = join(resolve(arg('--out', 'store-shots')), duo ? 'duo' : '');
const only = arg('--only') && arg('--only').split(',').map(Number);

/* In the listing's order. state: the app's (tools/preview.mjs STATES); turnOn: a switch of that page shown on; watches: the site's
   pictures of Apple Watch, each with a few words under it; duo: how iPhone Duo is held for it, on its side where the app has two halves to
   show, upright where it isn't said. Light and dark take turns, so the row of them reads as one set. */
export const SHOTS = [
  { name: 'score', state: 'board', scheme: 'light', duo: 'sideways' },
  { name: 'watch', watches: [['watch-score', 'A tap for each point'], ['watch-over', 'Your match, measured']], scheme: 'dark' },
  { name: 'calls', state: 'playing', scheme: 'light', turnOn: 'Call the Score' },
  { name: 'setup', state: 'who', scheme: 'dark' },
  { name: 'toss', state: 'first-coin', scheme: 'light' },
  { name: 'match', state: 'match-seen', scheme: 'dark', duo: 'sideways' },
  { name: 'achievements', state: 'achievements-all', scheme: 'light' },
  { name: 'trends', state: 'trends', scheme: 'dark' },
  { name: 'share', state: 'reel', scheme: 'light' },
  { name: 'matches', state: 'matches', scheme: 'dark', duo: 'sideways' },
];
/* Apple Watch's own set: the simulator's pictures, in the order a match goes. */
export const WATCH = ['match', 'called', 'advantage', 'doubles', 'more', 'over'];

/* The page a set is laid out on, and what its words and Apple Watch measure there: iPhone's, and the size of iPhone Duo's open display. */
const SET = duo
  ? { W: 2007, H: 2853, head: 780, h1: 146, across: 1500, p: 66, along: 1360, wrist: 735, at: [[190, 800], [1082, 1385]], under: 58 }
  : { W: 1320, H: 2868, head: 716, h1: 124, across: 1190, p: 55, along: 1080, wrist: 640, at: [[15, 790], [639, 1400]], under: 50 };
const { W, H } = SET;
const LOCALE = 'en-GB'; // the listing's own: dates and times read as they do there
const PHONE = { w: 1000, frame: [735, 1500], screen: [37, 33, 661, 1434, 90] }; // Apple's image, and the screen's place in it
const LOOK = {
  light: { ground: '#F7F7F3', ink: '#0F1512', soft: 'rgba(15,21,18,.64)', lime: 'rgba(215,242,74,.62)', green: 'rgba(47,107,79,.24)' },
  dark: { ground: '#0C120F', ink: '#F7F7F3', soft: 'rgba(247,247,243,.68)', lime: 'rgba(215,242,74,.20)', green: 'rgba(47,107,79,.62)' },
};
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// a headline of two sentences breaks between them, never inside one ("You play. It / just knows.")
const sentences = (t) => { const all = t.split(/(?<=[.!?]) /); return all.length > 1 ? all.map((s) => `<span>${esc(s)}</span>`).join(' ') : esc(t); };
/* The ground's fine lines, the app's own (src/core/ground.js): a ball's seam at the top right and its echo, turned over and fainter, at the
   bottom left, as a page three pixels to a point has them. */
const made = drawing();
const LINES = { light: ['#2F6B4F', 0.11], dark: ['#D7F24A', 0.1] };
const lines = (scheme, place, by = 1) => `<div class="lines" style="${place};opacity:${LINES[scheme][1] * by};color:${LINES[scheme][0]}">${made.svg.replace('stroke="#fff" stroke-width="0.8"', 'stroke="currentColor" stroke-width="2.4"')}</div>`;

const page = ({ headline, line, scheme, device }) => {
  const c = LOOK[scheme];
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;background:${c.ground};color:${c.ink};font-family:"Inter Display",Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.glow{position:absolute;border-radius:50%}
.a{right:${-520 * W / 1320}px;top:${-640 * W / 1320}px;width:${1700 * W / 1320}px;height:${1700 * W / 1320}px;background:radial-gradient(closest-side,${c.lime},transparent)}
.b{left:${-760 * W / 1320}px;bottom:${-900 * W / 1320}px;width:${2100 * W / 1320}px;height:${2100 * W / 1320}px;background:radial-gradient(closest-side,${c.green},transparent)}
.lines{position:absolute;width:${Math.round(W * made.wide)}px;aspect-ratio:${made.shape.join('/')}}
.lines svg{display:block;width:100%;height:100%}
.words{position:absolute;left:70px;right:70px;top:0;height:${SET.head}px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding-top:56px}
h1{font-size:${SET.h1}px;line-height:1.04;font-weight:800;letter-spacing:-.032em;text-wrap:balance;max-width:${SET.across}px}
h1 span{display:inline-block}
p{margin-top:38px;font-size:${SET.p}px;line-height:1.24;font-weight:400;letter-spacing:-.018em;color:${c.soft};text-wrap:balance;max-width:${SET.along}px}
.phone{position:absolute;left:${(W - PHONE.w) / 2}px;top:716px;width:${PHONE.w}px;height:${Math.round(PHONE.w * PHONE.frame[1] / PHONE.frame[0])}px}
.phone img{position:absolute;display:block}
.screen{left:${(PHONE.screen[0] / PHONE.frame[0]) * 100}%;top:${(PHONE.screen[1] / PHONE.frame[1]) * 100}%;width:${(PHONE.screen[2] / PHONE.frame[0]) * 100}%;height:${(PHONE.screen[3] / PHONE.frame[1]) * 100}%;border-radius:${Math.round(PHONE.screen[4] * PHONE.w / PHONE.frame[0])}px}
.frame{left:0;top:0;width:100%;height:100%}
.duo{position:absolute}
.duo img{position:absolute;display:block}
.wrist{position:absolute;width:${SET.wrist}px;text-align:center}
.wrist img{display:block;width:${SET.wrist}px}
.wrist span{display:block;margin-top:30px;padding-left:26px;font-size:${SET.under}px;line-height:1.2;font-weight:600;letter-spacing:-.02em;color:${c.soft}}
</style></head><body><div class="glow a"></div><div class="glow b"></div>${lines(scheme, 'right:0;top:0')}${lines(scheme, 'left:0;bottom:0;rotate:180deg', made.echo)}
<div class="words"><h1>${sentences(headline)}</h1><p>${esc(line)}</p></div>
${device}</body></html>`;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!app || !existsSync(join(app, 'index.html'))) { console.log('--app: the folder of the app’s web export (npx expo export --platform web)'); process.exit(2); }
  if (!bezels || !existsSync(join(bezels, 'iphone-frame.webp'))) { console.log('--bezels: the folder with Apple’s device images (iphone-frame.webp)'); process.exit(2); }
  const listing = JSON.parse(readFileSync(here('../docs/app-store-listing/en.json'), 'utf8'));
  if (listing.screenshots.length !== SHOTS.length) throw new Error(`The listing has ${listing.screenshots.length} screenshots and this has ${SHOTS.length}.`);
  mkdirSync(out, { recursive: true });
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
  const url = (file, type = 'image/webp') => `data:${type};base64,${readFileSync(file).toString('base64')}`;
  const stateOf = (state) => { const found = STATES.find(([s]) => s === state); if (!found) throw new Error(`The app has no state called ${state}: see STATES in tools/preview.mjs.`); return found[1]; };

  // the app's screen, as iPhone shows it: a reel's opening has arrived by then, a coin has landed
  const photograph = async ({ state, scheme, turnOn }, shape = 'iphone-upright') => {
    const [, width, height, inset] = SHAPES.find(([n]) => n === shape);
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 3, colorScheme: scheme, locale: LOCALE });
    const tab = await context.newPage();
    const query = stateOf(state);
    await tab.goto(`http://localhost:${server.address().port}/?${query}&inset=${inset.join(',')}`);
    await tab.waitForTimeout(/screen=reel/.test(query) ? 3600 : query.includes('menu=coin') ? 2400 : 900);
    if (turnOn) { await tab.getByRole('switch', { name: turnOn }).first().click(); await tab.waitForTimeout(700); }
    const ink = scheme === 'dark' ? '#FFFFFF' : '#0F1512';
    if (DUO_STATUS[shape]) await tab.evaluate(duoStatus, [...DUO_STATUS[shape], ink]); else await tab.evaluate(statusBar, ink);
    const shot = await tab.screenshot({ type: 'png' });
    await context.close();
    return `data:image/png;base64,${shot.toString('base64')}`;
  };

  const desk = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  // iPhone Duo, open: Apple's image with a see-through screen, the app's own laid under it at its full size, in the room under the words
  const opened = async (shot) => {
    const sideways = shot.duo === 'sideways';
    const image = (name) => url(join(bezels, `${sideways ? 'duo-open' : 'duo-upright'}-${name}.webp`));
    const { url: frame, size: [w, h], screen: [x0, y0, x1, y1], corners } = await desk.evaluate(intoDuo, { light: image('light'), dark: image('dark'), scheme: shot.scheme });
    const wide = sideways ? 1820 : 1412;
    const by = wide / w;
    const top = sideways ? SET.head + (H - SET.head - 100 - h * by) / 2 : SET.head + 10;
    const at = [x0 - 2, y0 - 2, x1 - x0 + 5, y1 - y0 + 5].map((v) => v * by);
    return `<div class="duo" style="left:${(W - wide) / 2}px;top:${top}px;width:${wide}px;height:${h * by}px"><img style="left:${at[0]}px;top:${at[1]}px;width:${at[2]}px;height:${at[3]}px;border-radius:${corners.map((r) => `${r * by}px`).join(' ')}" src="${await photograph(shot, sideways ? 'duo-open-sideways' : 'duo-open-upright')}"><img class="frame" src="${frame}"></div>`;
  };
  for (const [i, shot] of SHOTS.entries()) {
    if (only && !only.includes(i + 1)) continue;
    const { headline, line } = listing.screenshots[i];
    let device;
    if (shot.watches) {
      const site = here('../web/public/site');
      // each whole on the page, the second below the first, neither over the other
      device = shot.watches.map(([name, words], n) => `<div class="wrist" style="left:${SET.at[n][0]}px;top:${SET.at[n][1]}px"><img src="${url(join(site, `${name}.webp`))}"><span>${esc(words)}</span></div>`).join('');
    } else if (duo) {
      device = await opened(shot);
    } else {
      device = `<div class="phone"><img class="screen" src="${await photograph(shot)}"><img class="frame" src="${url(join(bezels, 'iphone-frame.webp'))}"></div>`;
    }
    await desk.setContent(page({ headline, line, scheme: shot.scheme, device }));
    await desk.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((im) => im.decode().catch(() => null))]));
    const name = `${String(i + 1).padStart(2, '0')}-${shot.name}.png`;
    writeFileSync(join(out, name), await desk.screenshot({ type: 'png', clip: { x: 0, y: 0, width: W, height: H } }));
    console.log(`${name}  ${headline}`);
  }

  // Apple Watch's own: the simulator's pictures, without their see-through layer (the App Store takes none)
  if (watch && !only) {
    mkdirSync(join(out, 'watch'), { recursive: true });
    const small = await browser.newPage({ viewport: { width: 416, height: 496 }, deviceScaleFactor: 1 });
    for (const [i, name] of WATCH.entries()) {
      const file = join(watch, `watch-large-${name}.png`);
      if (!existsSync(file)) { console.log(`watch: no watch-large-${name}.png in ${watch}`); continue; }
      await small.setContent(`<body style="margin:0;background:#000"><img src="${url(file, 'image/png')}" style="display:block;width:416px;height:496px"></body>`);
      await small.evaluate(() => Promise.all([...document.images].map((im) => im.decode())));
      const as = `${String(i + 1).padStart(2, '0')}-${name}.png`;
      writeFileSync(join(out, 'watch', as), await small.screenshot({ type: 'png', omitBackground: false }));
      console.log(`watch/${as}`);
    }
  }
  await browser.close();
  server.close();
}
