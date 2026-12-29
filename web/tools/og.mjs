/* The picture a link to the site shows in a message: the promise on the site's own ground (its lights and its fine lines, the ball's
   seam at the top right and its echo at the foot), with the chair and the name at its top left, 1200 × 630, in each of the site's languages
   (og-v2-es.jpg). node tools/og.mjs [language] writes public/og-v2.jpg (v1 had the first promise, "Your score, called out loud."). A new picture takes a new name (and shared/shell.js the same), since chat apps
   keep the old one for a link they've seen. */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { CHROME, LANGS, PATHS } from '../shared/chrome.js';
import { NAME } from '../shared/site.js';
import { drawing } from './ground.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const CHAIR = '<svg viewBox="0 0 1024 1024" width="72" height="72" style="border-radius:19px;display:block"><rect width="1024" height="1024" fill="#D7F24A"/><path transform="translate(-17 0)" d="M290 150V868M290 424H600M290 286H560V424M600 424L768 868M290 606H669M290 756H726" stroke="#0F1512" stroke-width="48" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
// the ground's lines as every page has them, at the widest a page shows them (a measure of 560), in the site's own green
const made = drawing();
const LINES = (place) => `<div style="position:absolute;${place};width:${Math.round(560 * made.wide)}px;aspect-ratio:${made.shape.join('/')};color:#2F6B4F">${made.svg.replace('stroke="#fff"', 'stroke="currentColor" style="display:block;width:100%;height:100%"')}</div>`;
const htmlOf = ([first, rest]) => `<!DOCTYPE html><html><body style="margin:0"><div style="position:relative;width:1200px;height:630px;overflow:hidden;background:#F7F7F3;color:#0F1512;font-family:-apple-system,BlinkMacSystemFont,system-ui,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased">
<div style="position:absolute;right:-300px;top:-420px;width:1000px;height:1000px;border-radius:50%;background:radial-gradient(closest-side,rgba(215,242,74,.6),transparent)"></div>
<div style="position:absolute;left:-420px;bottom:-520px;width:1000px;height:1000px;border-radius:50%;background:radial-gradient(closest-side,rgba(47,107,79,.26),transparent)"></div>
${LINES('right:0;top:0;opacity:.11')}${LINES('left:0;bottom:0;rotate:180deg;opacity:.066')}
<div style="position:absolute;left:80px;top:72px;display:flex;align-items:center;gap:22px;font-size:38px;font-weight:600;letter-spacing:-.02em">${CHAIR}<span>${NAME}</span></div>
<div style="position:absolute;left:80px;right:80px;bottom:84px;font-size:124px;line-height:.98;font-weight:700;letter-spacing:-.05em;white-space:nowrap">${first},<br><span style="color:#24744F">${rest}</span></div>
</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const lang of process.argv[2] ? [process.argv[2]] : LANGS) {
  await page.setContent(htmlOf(CHROME[lang].promise.split(', ')));
  const out = new URL(`../public/og-v2${PATHS[lang].replace('/', '-')}.jpg`, import.meta.url);
  writeFileSync(out, await page.screenshot({ type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: 1200, height: 630 } }));
  console.log(`${out.pathname}: 1200 × 630`);
}
await browser.close();
