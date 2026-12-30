/* The built site, looked at and measured: each page at each width, light and dark, as a picture of the whole page, and nothing wider
   than its screen. After npm run build:

     node tools/look.mjs [--out <folder>] [--widths 320,393,…] [--pages /,/help,…] [--langs en,pt-BR,es] [--schemes light,dark] [--from <built site>] [--no-pictures]

   It fails (exit 1) if any page scrolls sideways, anything but a row made to be swiped reaches past the screen's edge, a device's picture is under 200 points tall, or a page comes in
   another language than its reader's. Each language has a browser of its own, as each visitor has: in one shared by the three, an English
   address opened after a Spanish one goes on to Spanish, and the English page is never looked at. One page of Chromium at a time. */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { LANGS, PATHS, TAGS } from '../shared/chrome.js';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (name, otherwise) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? otherwise : process.argv[i + 1]; };
const widths = arg('widths', '320,393,669,951,1280,1440,1920').split(',').map(Number);
// each page in each language: at an address of its own, or, for the last two, at the one it keeps
const pages = arg('pages', '/,/help,/contact,/accessibility,/privacy,/thanks,/nowhere,/terms,/matches').split(',');
const langs = arg('langs', LANGS.join(',')).split(',');
const at = (lang, path) => (['/terms', '/matches'].includes(path) ? path : PATHS[lang] + path);
const named = (lang, path) => `${PATHS[lang] ? `${PATHS[lang].slice(1)}-` : ''}${path === '/' ? 'first' : path.slice(1).replace('/', '-')}`;
const schemes = arg('schemes', 'light,dark').split(',');
const out = arg('out', null);
const pictures = out && !process.argv.includes('--no-pictures');
if (out) mkdirSync(out, { recursive: true });

const site = await serve(0, arg('from', null));
const browser = await chromium.launch();
let wrong = 0;
for (const scheme of schemes) {
  for (const width of widths) {
    for (const lang of langs) {
    const context = await browser.newContext({ viewport: { width, height: width < 700 ? 852 : 900 }, deviceScaleFactor: 1, colorScheme: scheme, locale: TAGS[lang] });
    const page = await context.newPage();
    const said = [];
    page.on('console', (m) => { if (m.type() === 'error') said.push(m.text()); });
    page.on('pageerror', (e) => said.push(String(e)));
    for (const path of pages) {
      await page.goto(site.address + at(lang, path), { waitUntil: 'load' });
      // every picture here before the page is measured or photographed
      await page.evaluate(async () => {
        for (const i of document.images) { i.loading = 'eager'; i.decoding = 'sync'; }
        await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((done) => { i.onload = i.onerror = done; }))));
        await Promise.all([...document.images].map((i) => i.decode().catch(() => null)));
        await document.fonts.ready;
      });
      await page.waitForTimeout(250);
      const found = await page.evaluate(() => {
        const wide = document.documentElement.clientWidth;
        const out = [];
        if (document.documentElement.scrollWidth > wide) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
        // Apple's marketing guidelines: a device's picture is at least 200 points tall
        for (const e of document.querySelectorAll('.device')) { const tall = e.getBoundingClientRect().height; if (tall && tall < 200) out.push(`${e.className} is ${Math.round(tall)} tall`); }
        const swiped = (el) => { for (let p = el.parentElement; p; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) return true; return false; };
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || getComputedStyle(el).position === 'fixed') continue;
          if ((r.right > wide + 0.5 || r.left < -0.5) && !swiped(el) && !el.closest('.ground') && !el.closest('.skip') && !el.closest('.unseen')) out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : ''} ${Math.round(r.left)}..${Math.round(r.right)}`);
        }
        const broken = [...document.images].filter((i) => !i.naturalWidth).map((i) => `no picture at ${i.getAttribute('src')}`);
        return [...out.slice(0, 6), ...broken];
      });
      const read = await page.evaluate(() => [window.umpireLanguage && window.umpireLanguage.want, location.pathname]);
      if (read[0] !== lang || read[1] !== at(lang, path)) found.push(`it came in ${read[0]}, at ${read[1]}`);
      // asking who you are when nobody is signed in is answered 401, and a page that isn't there 404: neither is a fault
      const errors = said.splice(0).filter((t) => !(/status of 401/.test(t) || (path.endsWith('/nowhere') && /status of 404/.test(t))));
      const all = [...found, ...errors.map((e) => `said: ${e}`)];
      if (all.length) { wrong++; console.log(`✗ ${path} in ${lang} at ${width}, ${scheme}: ${all.join('; ')}`); }
      if (pictures) await page.screenshot({ path: `${out}/${named(lang, path)}-${width}-${scheme}.png`, fullPage: true });
    }
    await context.close();
    }
  }
}
await browser.close();
await site.stop();
console.log(wrong ? `${wrong} not right` : `${pages.length} pages in ${langs.length} languages at ${widths.length} widths, ${schemes.join(' and ')}: nothing wider than its screen, each in its reader's language, no errors`);
process.exit(wrong ? 1 : 0);
