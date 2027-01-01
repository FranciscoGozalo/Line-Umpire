/* The site's pictures of the app (public/site/): Apple's own device images with the app's real screens inside, shown as they are.

     node tools/pictures.mjs --app <the app's web export> --watch <folder of Apple Watch simulator pictures> --bezels <folder of Apple's device images> [--only names]

   --app      the folder `npx expo export --platform web` writes for the app (its dist/), with its made-up matches (src/preview.web.js)
   --watch    PNGs from the Watch simulator, 416 by 496 (.github/workflows/ios-simulator.yml: watch-large-*.png)
   --bezels   Apple's device images, which are Apple's and not kept in this repository: iphone-frame.webp (iPhone, its screen see-through),
              watch-*.webp (Apple Watch with a screen in it; the glass is found from several of them) and duo-*-light.webp and
              duo-*-dark.webp (iPhone Duo with a light and a dark screen in it: where the two differ is the screen)
   --only     names from PICTURES below, a comma between them

   iPhone and iPhone Duo are photographed from the export in Chromium, at the points and safe areas each really has (tools/preview.mjs),
   light and dark, the scoreboard as it is at the court (live.mjs); Apple Watch's screens are the simulator's own. Each is laid into its device image at the screen's own place, nothing
   else of the image changed, and written as WebP. The names are invented (Morag, Sam, Priya…). */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { SHAPES, STATES } from '../../tools/preview.mjs';
import { next, playedTo, scoreboard, serve } from './live.mjs';

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const arg = (name, or = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : or; };
const here = (path) => new URL(path, import.meta.url).pathname;
const app = arg('--app') && resolve(arg('--app'));
const watch = arg('--watch') && resolve(arg('--watch'));
const bezels = arg('--bezels') && resolve(arg('--bezels'));
const out = resolve(arg('--out', here('../public/site')));
const only = arg('--only');

/* name: [the app's state (tools/preview.mjs STATES), more of its address]. Each is made light and dark. */
export const IPHONE = { 'iphone-toss': ['first-coin'], 'iphone-trends': ['trends'], 'iphone-insight': ['insight-firstIn'], 'iphone-bag': ['achievements-all'], 'iphone-patch': ['patch'] };
/* name: [shape, state]: iPhone Duo closed (open on its side, it's a scoreboard: BOARD). */
export const DUO = { 'duo-closed': ['duo-closed-upright', 'match'] };
/* name: [shape]: the scoreboard as it is at the court, out by the net with nobody touching it (live.mjs): Sam serves at 4–6, 1–2, and
   fifteen–thirty has just been called, which is the score on Apple Watch beside it (watch-score). */
export const BOARD = { 'iphone-board': 'iphone-upright', 'duo-open': 'duo-open-sideways' };
const CALLED = { was: playedTo({ serves: 0, games: '0101000110' + '001', points: '00' }), won: 1 };
/* name: the simulator's picture. */
export const WATCH = {
  'watch-score': 'watch-large-match', 'watch-start': 'watch-large-start', 'watch-toss': 'watch-large-tossed', 'watch-fault': 'watch-large-second',
  'watch-over': 'watch-large-over',
};
const wanted = (name) => !only || only.split(',').includes(name);

/* What iOS draws along the top of iPhone, which a browser doesn't: the time Apple's own pictures show, and the signal, Wi-Fi and battery. */
export const statusBar = (ink) => {
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;left:0;top:0;right:0;height:54px;z-index:2147483647;pointer-events:none;color:${ink}`;
  d.innerHTML = `<span style="position:absolute;left:0;width:139px;top:19px;text-align:center;font:600 17px/22px -apple-system,'SF Pro Text',Inter,system-ui,sans-serif;letter-spacing:-.3px">9:41</span>
<svg style="position:absolute;right:31px;top:23px" width="78" height="13" viewBox="0 0 78 13" fill="currentColor"><rect x="0" y="8.6" width="3.2" height="4.4" rx=".8"/><rect x="4.9" y="6" width="3.2" height="7" rx=".8"/><rect x="9.8" y="3.2" width="3.2" height="9.8" rx=".8"/><rect x="14.7" y="0" width="3.2" height="13" rx=".8"/>
<path transform="translate(25)" d="M8.2 2.6c2.5 0 4.8 1 6.5 2.6.1.1.3.1.4 0l1.2-1.2c.1-.1.1-.3 0-.5C14.2 1.4 11.3.2 8.2.2S2.2 1.4.1 3.5c-.1.1-.1.3 0 .5l1.2 1.2c.1.1.3.1.4 0 1.7-1.6 4-2.6 6.5-2.6Zm0 4.1c1.4 0 2.6.5 3.6 1.4.1.1.3.1.4 0l1.2-1.2c.1-.1.1-.3 0-.5-1.4-1.3-3.2-2.1-5.2-2.1s-3.8.8-5.2 2.1c-.1.1-.1.3 0 .5l1.2 1.2c.1.1.3.1.4 0 1-.9 2.2-1.4 3.6-1.4Zm2.4 2.7c.1-.1.1-.3 0-.5-.7-.6-1.5-.9-2.4-.9s-1.7.3-2.4.9c-.1.1-.1.3 0 .5l2.2 2.2c.1.1.3.1.4 0l2.2-2.2Z"/>
<rect x="48.5" y=".5" width="24" height="12" rx="3.8" fill="none" stroke="currentColor" stroke-opacity=".4"/><rect x="50" y="2" width="21" height="9" rx="2.5"/><path d="M74.5 4.5v4c.8-.3 1.500-1.100 1.500-2s-.7-1.700-1.500-2Z" fill-opacity=".45"/></svg>`;
  document.body.appendChild(d);
};

/* The Duo's own, where iOS draws them with nothing in the island: the time and the ring, each by its middle, in points (measured on
   Apple's images: closed, under the camera; open on its side, at the top of the system's column; open and upright, along its band). */
export const DUO_STATUS = { 'duo-closed-upright': [[417.5, 91], [417.5, 127]], 'duo-open-sideways': [[903, 39], [903, 77]], 'duo-open-upright': [[540, 41.5], [615, 41.5]] };
export const duoStatus = ([[tx, ty], [rx, ry], ink]) => {
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;inset:0;z-index:2147483647;pointer-events:none;color:${ink}`;
  const c = 20;
  const wifi = 'M8.2 2.6c2.5 0 4.8 1 6.5 2.6.1.1.3.1.4 0l1.2-1.2c.1-.1.1-.3 0-.5C14.2 1.4 11.3.2 8.2.2S2.2 1.4.1 3.5c-.1.1-.1.3 0 .5l1.2 1.2c.1.1.3.1.4 0 1.7-1.6 4-2.6 6.5-2.6Zm0 4.1c1.4 0 2.6.5 3.6 1.4.1.1.3.1.4 0l1.2-1.2c.1-.1.1-.3 0-.5-1.4-1.3-3.2-2.1-5.2-2.1s-3.8.8-5.2 2.1c-.1.1-.1.3 0 .5l1.2 1.2c.1.1.3.1.4 0 1-.9 2.2-1.4 3.6-1.4Zm2.4 2.7c.1-.1.1-.3 0-.5-.7-.6-1.5-.9-2.4-.9s-1.7.3-2.4.9c-.1.1-.1.3 0 .5l2.2 2.2c.1.1.3.1.4 0l2.2-2.2Z';
  d.innerHTML = `<span style="position:absolute;left:${tx - 40}px;width:80px;top:${ty - 11}px;text-align:center;font:600 15px/22px -apple-system,'SF Pro Text',Inter,system-ui,sans-serif;letter-spacing:-.3px">9:41</span>
<svg style="position:absolute;left:${rx - c}px;top:${ry - c}px" width="${c * 2}" height="${c * 2}" viewBox="0 0 ${c * 2} ${c * 2}" fill="none" stroke="currentColor"><circle cx="${c}" cy="${c}" r="${c - 3}" stroke-width="2.6" stroke-opacity=".22"/><circle cx="${c}" cy="${c}" r="${c - 3}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${0.82 * 2 * Math.PI * (c - 3)} 999" transform="rotate(-90 ${c} ${c})"/>
<g transform="translate(${c - 7.6} ${c - 5.2}) scale(.92)" fill="currentColor" stroke="none"><path d="${wifi}"/></g></svg>`;
  document.body.appendChild(d);
};

/* ---------- laid into Apple's images, in a page of the browser's own ---------- */

/* iPhone: the screen under the image, in the image's see-through screen (measured: 38 to 696 across, 34 to 1465 down, of 735 by 1500). */
export const intoIPhone = async ({ shot, frame }) => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [s, f] = await Promise.all([load(shot), load(frame)]);
  const c = document.createElement('canvas');
  c.width = f.naturalWidth; c.height = f.naturalHeight;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.save(); x.beginPath(); x.roundRect(37, 33, 661, 1434, 90); x.clip(); x.drawImage(s, 37, 33, 661, 1434); x.restore();
  x.drawImage(f, 0, 0);
  // as good as it can be and still light (test/site.test.mjs: no picture over 130 KB): a photograph on the screen is heavier than the app's pages
  let made = '';
  for (let quality = 0.9; quality > 0.6; quality -= 0.02) { made = c.toDataURL('image/webp', quality); if (made.length * 0.75 < 128 * 1024) break; }
  return made;
};

/* Apple Watch: its glass is whatever is as dark in every one of the given images (their screens differ, the glass's own edge doesn't);
   the simulator's screen goes in the middle of it at its own size, 416 by 496, its corners rounded as the display's are. */
const intoWatch = async ({ shot, withScreens }) => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [s, ...all] = await Promise.all([load(shot), ...withScreens.map(load)]);
  const [w, h] = [all[0].naturalWidth, all[0].naturalHeight];
  const data = all.map((im) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, w, h); });
  const base = data[0];
  // the glass, edge to edge (measured on Apple's image of 560 by 880)
  const [gx0, gx1, gy0, gy1] = [46, 515, 167, 712];
  for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) { const i = (y * w + x) * 4; for (let k = 0; k < 3; k++) { let m = 255; for (const d of data) m = Math.min(m, d.data[i + k]); base.data[i + k] = m; } }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.putImageData(base, 0, 0);
  // the time, the same in each of them
  x.fillStyle = '#000'; x.fillRect(340, 206, 120, 46);
  const [sx, sy] = [Math.round((gx0 + gx1 + 1 - s.naturalWidth) / 2), Math.round((gy0 + gy1 + 1 - s.naturalHeight) / 2)];
  x.save(); x.beginPath(); x.roundRect(sx, sy, s.naturalWidth, s.naturalHeight, 76); x.clip(); x.drawImage(s, sx, sy); x.restore();
  return c.toDataURL('image/webp', 0.92);
};

/* iPhone Duo: its screen is where Apple's image with a light screen and the one with a dark screen differ, a rectangle with each corner
   rounded its own way (the hinge's side barely); a camera inside its top corner is the same in both. The app's screen goes there, the
   camera kept. With no screen given, Apple's image comes back with a see-through one, for a screen to be laid under it at its own size. */
export const intoDuo = async ({ shot = null, light, dark, scheme }) => {
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const [s, l, d] = await Promise.all([shot && load(shot), load(light), load(dark)]);
  const [w, h] = [l.naturalWidth, l.naturalHeight];
  const read = (im) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, w, h); };
  const [L, D] = [read(l), read(d)];
  const apart = (i) => { const k = i * 4; return Math.abs(L.data[k] - D.data[k]) + Math.abs(L.data[k + 1] - D.data[k + 1]) + Math.abs(L.data[k + 2] - D.data[k + 2]); };
  const differs = (x, y) => apart(y * w + x) > 60;
  // its edges: the first and last column and row where most of the line differs
  const share = (at, across) => { let n = 0; const len = across ? w : h; for (let j = 0; j < len; j++) n += across ? differs(j, at) : differs(at, j); return n / len; };
  let [x0, x1, y0, y1] = [0, w - 1, 0, h - 1];
  while (share(x0, false) < 0.5) x0++; while (share(x1, false) < 0.5) x1--; while (share(y0, true) < 0.5) y0++; while (share(y1, true) < 0.5) y1--;
  // a corner's radius, from how far in the screen begins a few rows from its edge: for a circle, r − √(r² − (r − d)²)
  const radius = (left, top) => {
    for (const depth of [16, 8, 4, 2]) {
      const y = top ? y0 + depth : y1 - depth;
      let inset = 0;
      while (inset < 300 && !differs(left ? x0 + inset : x1 - inset, y)) inset++;
      if (!inset) continue;
      let [lo, hi] = [depth, 400];
      for (let n = 0; n < 40; n++) { const r = (lo + hi) / 2; if (r - Math.sqrt(r * r - (r - depth) ** 2) > inset) hi = r; else lo = r; }
      return Math.round(lo);
    }
    return 0;
  };
  const corners = [radius(true, true), radius(false, true), radius(false, false), radius(true, false)];
  const base = scheme === 'dark' ? d : l;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(base, 0, 0);
  x.save(); x.beginPath(); x.roundRect(x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3, corners);
  if (s) { x.clip(); x.drawImage(s, x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3); } else { x.globalCompositeOperation = 'destination-out'; x.fill(); }
  x.restore();
  // a camera: in the screen's top right corner, a disc that is the same whichever screen is behind it
  let [sumX, sumY, n] = [0, 0, 0];
  const r = corners[1];
  const onScreen = (xx, y) => !(xx > x1 - r && y < y0 + r && Math.hypot(xx - (x1 - r), y - (y0 + r)) > r - 6);
  for (let y = y0 + 14; y < y0 + 150; y++) for (let xx = x1 - 170; xx < x1 - 14; xx++) if (onScreen(xx, y) && apart(y * w + xx) < 24) { sumX += xx; sumY += y; n++; }
  let camera = null;
  if (n > 700) {
    const [cx, cy, rad] = [sumX / n, sumY / n, Math.sqrt(n / Math.PI)];
    let inside = 0;
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let xx = Math.floor(cx - rad); xx <= cx + rad; xx++) if (Math.hypot(xx - cx, y - cy) <= rad && apart(y * w + xx) < 24) inside++;
    if (inside > n * 0.85) {
      camera = [Math.round(cx), Math.round(cy), Math.round(rad)];
      const [B, now] = [read(base), x.getImageData(0, 0, w, h)];
      for (let y = Math.floor(cy - rad - 3); y <= cy + rad + 3; y++) for (let xx = Math.floor(cx - rad - 3); xx <= cx + rad + 3; xx++) {
        const a = Math.max(0, Math.min(1, rad + 0.5 - Math.hypot(xx - cx, y - cy)));
        if (!a) continue;
        const k = (y * w + xx) * 4;
        for (let j = 0; j < 3; j++) now.data[k + j] = s ? Math.round(now.data[k + j] * (1 - a) + B.data[k + j] * a) : B.data[k + j];
        if (!s) now.data[k + 3] = Math.max(now.data[k + 3], Math.round(a * 255));
      }
      x.putImageData(now, 0, 0);
    }
  }
  return { url: s ? c.toDataURL('image/webp', 0.9) : c.toDataURL('image/png'), size: [w, h], screen: [x0, y0, x1, y1], corners, camera };
};

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!app || !existsSync(join(app, 'index.html'))) { console.log('--app: the folder of the app’s web export (npx expo export --platform web)'); process.exit(2); }
  if (!bezels || !existsSync(join(bezels, 'iphone-frame.webp'))) { console.log('--bezels: the folder with Apple’s device images (iphone-frame.webp, watch-*.webp, duo-*.webp)'); process.exit(2); }
  mkdirSync(out, { recursive: true });
  const { address, close } = await serve(app);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const desk = await browser.newPage();
  const url = (file, type = 'image/webp') => `data:${type};base64,${readFileSync(file).toString('base64')}`;
  const keep = (name, data) => { const bytes = Buffer.from(data.split(',')[1], 'base64'); writeFileSync(join(out, `${name}.webp`), bytes); console.log(`${name}.webp  ${Math.round(bytes.length / 1024)} KB`); };
  const stateOf = (state) => { const found = STATES.find(([s]) => s === state); if (!found) throw new Error(`The app has no state called ${state}: see STATES in tools/preview.mjs, and the lists at the top of this file.`); return found[1]; };
  // a reel's opening has arrived by then; a report's cover once the studio has drawn it
  const settle = async (page, query) => {
    await page.waitForTimeout(/screen=reel/.test(query) ? 3600 : query.includes('menu=coin') ? 2400 : query.includes('menu=') ? 1000 : 700);
    if (/screen=report\b/.test(query) && /cover=(?!plain)/.test(query)) await page.waitForFunction(() => { const f = document.querySelector('iframe[title="Report"]'); return !!f && f.srcdoc.includes('class="ground"'); }, null, { timeout: 15000 }).then(() => page.waitForTimeout(700)).catch(() => {});
  };
  const photograph = async (shape, state, more, scheme, status) => {
    const [, width, height, inset] = SHAPES.find(([n]) => n === shape);
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 3, colorScheme: scheme, locale: 'en-GB' }); // the site's language: dates as a British iPhone writes them
    const page = await context.newPage();
    const query = `${stateOf(state)}${more ? `&${more}` : ''}`;
    await page.goto(`${address}/?${query}&inset=${inset.join(',')}`);
    await settle(page, query);
    await status(page);
    const shot = await page.screenshot({ type: 'png' });
    await context.close();
    return `data:image/png;base64,${shot.toString('base64')}`;
  };

  for (const [name, [state, more]] of Object.entries(IPHONE)) {
    if (!wanted(name)) continue;
    for (const scheme of ['light', 'dark']) {
      const shot = await photograph('iphone-upright', state, more, scheme, (page) => page.evaluate(statusBar, scheme === 'dark' || state === 'reel-made' ? '#FFFFFF' : '#0F1512'));
      keep(`${name}-${scheme}`, await desk.evaluate(intoIPhone, { shot, frame: url(join(bezels, 'iphone-frame.webp')) }));
    }
  }
  const statusOf = (shape, scheme) => (page) => (DUO_STATUS[shape] ? page.evaluate(duoStatus, [...DUO_STATUS[shape], scheme === 'dark' ? '#FFFFFF' : '#0F1512']) : null);
  const laid = async (name, shape, take) => {
    const of = { 'duo-closed-upright': 'duo-closed', 'duo-open-sideways': 'duo-open' }[shape];
    if (of && !existsSync(join(bezels, `${of}-light.webp`))) { console.log(`${name}: no ${of}-light.webp among Apple’s device images, left as it was`); return; }
    for (const scheme of ['light', 'dark']) {
      const shot = await take(scheme);
      if (!of) { keep(`${name}-${scheme}`, await desk.evaluate(intoIPhone, { shot, frame: url(join(bezels, 'iphone-frame.webp')) })); continue; }
      const made = await desk.evaluate(intoDuo, { shot, light: url(join(bezels, `${of}-light.webp`)), dark: url(join(bezels, `${of}-dark.webp`)), scheme });
      keep(`${name}-${scheme}`, made.url);
      console.log(`   its screen ${made.screen.join(' ')}, corners ${made.corners.join(' ')}${made.camera ? `, a camera at ${made.camera.join(' ')}` : ''}`);
    }
  };
  for (const [name, [shape, state, more]] of Object.entries(DUO)) if (wanted(name)) await laid(name, shape, (scheme) => photograph(shape, state, more, scheme, statusOf(shape, scheme)));
  for (const [name, shape] of Object.entries(BOARD)) {
    if (!wanted(name)) continue;
    const [, width, height, inset] = SHAPES.find(([n]) => n === shape);
    await laid(name, shape, async (scheme) => {
      const at = await scoreboard(browser, { address, size: [width, height], inset, scheme, scale: 3, match: CALLED.was });
      await at.says(next(CALLED.was, CALLED.won));
      await at.run(700);
      await statusOf(shape, scheme)(at.page);
      const shot = await at.page.screenshot({ type: 'png' });
      await at.close();
      if (at.wrong.length) throw new Error(`The app said: ${at.wrong.join('; ')}`);
      return `data:image/png;base64,${shot.toString('base64')}`;
    });
  }
  if (Object.keys(WATCH).some(wanted)) {
    if (!watch) { console.log('--watch: the folder of Apple Watch simulator pictures; Apple Watch’s pictures are left as they were'); } else {
      const withScreens = ['watch-clock', 'watch-courts', 'watch-next', 'watch-score', 'watch-timesup'].map((n) => join(bezels, `${n}.webp`)).filter(existsSync).map((f) => url(f));
      for (const [name, from] of Object.entries(WATCH)) {
        if (!wanted(name)) continue;
        const file = join(watch, `${from}.png`);
        if (!existsSync(file)) { console.log(`${name}: no ${from}.png in ${watch}, left as it was`); continue; }
        keep(name, await desk.evaluate(intoWatch, { shot: url(file, 'image/png'), withScreens }));
      }
    }
  }
  await browser.close();
  close();
}
