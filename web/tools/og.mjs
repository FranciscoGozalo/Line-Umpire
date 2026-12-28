/* The picture a link to the site shows in a message: the promise on the site's own ground, with the chair and the name at its top left,
   1200 × 630. node tools/og.mjs writes public/og-v1.jpg. A new picture takes a new name (and shared/shell.js the same), since chat apps
   keep the old one for a link they've seen. */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { NAME, PROMISE } from '../shared/site.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const CHAIR = '<svg viewBox="0 0 1024 1024" width="72" height="72" style="border-radius:19px;display:block"><rect width="1024" height="1024" fill="#D7F24A"/><path transform="translate(-17 0)" d="M290 150V868M290 424H600M290 286H560V424M600 424L768 868M290 606H669M290 756H726" stroke="#0F1512" stroke-width="48" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
const [first, ...rest] = PROMISE.split(', ');
const html = `<!DOCTYPE html><html><body style="margin:0"><div style="position:relative;width:1200px;height:630px;overflow:hidden;background:#F7F7F3;color:#0F1512;font-family:-apple-system,BlinkMacSystemFont,system-ui,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased">
<div style="position:absolute;right:-300px;top:-420px;width:1000px;height:1000px;border-radius:50%;background:radial-gradient(closest-side,rgba(215,242,74,.6),transparent)"></div>
<div style="position:absolute;left:-420px;bottom:-520px;width:1000px;height:1000px;border-radius:50%;background:radial-gradient(closest-side,rgba(47,107,79,.26),transparent)"></div>
<div style="position:absolute;left:80px;top:72px;display:flex;align-items:center;gap:22px;font-size:38px;font-weight:600;letter-spacing:-.02em">${CHAIR}<span>${NAME}</span></div>
<div style="position:absolute;left:80px;right:80px;bottom:84px;font-size:124px;line-height:.98;font-weight:700;letter-spacing:-.05em">${first},<br><span style="color:#24744F">${rest.join(', ')}</span></div>
</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
const out = new URL('../public/og-v1.jpg', import.meta.url);
writeFileSync(out, await page.screenshot({ type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: 1200, height: 630 } }));
await browser.close();
console.log(`${out.pathname}: 1200 × 630`);
