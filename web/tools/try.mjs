/* The first page's own script (site/first.js) tried in a browser, before and after the app is on sale: node tools/try.mjs, after
   npm run build. The site is built once more into a folder of its own with an App Store address, since that state can't be seen any
   other way until the day the address is set (shared/store.js).

   Hear a Call: offered, plays the recording kept with the site, lights the words being said, and stops.
   The bar: Sign In stays at its right edge and it keeps its height; once on sale, Get the App is there from when the opening's badge
   has left the screen until the closing one is on it, never on screen with a badge, and fits beside Sign In on the narrowest phone. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const ADDRESS = 'https://apps.apple.com/app/id6840455085';
const sale = mkdtempSync(join(tmpdir(), 'umpire-on-sale-'));
execFileSync(process.execPath, ['build.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, OUT: sale, APP_STORE: ADDRESS }, stdio: 'pipe' });

let failed = 0;
const check = (ok, words) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', words); };
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [state, folder] of [['coming soon', null], ['on sale', sale]]) {
  const site = await serve(0, folder);
  for (const [width, height] of [[320, 640], [360, 740], [393, 852], [669, 951], [951, 669], [1280, 860], [1920, 1080]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const said = [];
    page.on('console', (m) => { if (m.type() === 'error' && !/status of 401/.test(m.text())) said.push(m.text()); });
    page.on('pageerror', (e) => said.push(String(e)));
    await page.goto(`${site.address}/`);
    await page.waitForTimeout(200);
    const read = () => page.evaluate(() => {
      const on = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; };
      const wrap = document.querySelector('#top .wrap');
      const edge = wrap.getBoundingClientRect().right - parseFloat(getComputedStyle(wrap).paddingRight);
      const account = document.getElementById('account').getBoundingClientRect();
      const get = document.querySelector('#top .get');
      const shown = get && !get.hidden && on(get);
      return {
        get: shown ? get.href : null, gap: shown ? Math.round(account.left - get.getBoundingClientRect().right) : null, left: shown ? Math.round(get.getBoundingClientRect().left - (document.querySelector('.brand').getBoundingClientRect().right)) : null,
        badges: [...document.querySelectorAll('a.badge')].filter(on).length, account: Math.round(edge - account.right), high: Math.round(document.getElementById('top').getBoundingClientRect().height),
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    const to = async (share) => { await page.evaluate((s) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * s), share); await page.waitForTimeout(200); return read(); };
    const [top, mid, end] = [await read(), await to(0.45), await to(1)];
    const where = `${state}, ${width} wide`;
    check([top, mid, end].every((s) => s.account === 0 && s.high === top.high && s.wide <= 0), `${where}: Sign In stays at the bar's right edge, and the bar keeps its height (${top.high})`);
    if (folder) {
      check(top.get === null && top.badges === 1, `${where}: at the top, Apple's badge and no button`);
      check(mid.get === ADDRESS && mid.badges === 0 && mid.gap > 0 && mid.left >= 0, `${where}: between the badges, Get the App beside Sign In, clear of the name (${mid.left} from it)`);
      check(end.get === null && end.badges === 1, `${where}: at the foot, Apple's badge and no button`);
    } else check([top, mid, end].every((s) => s.get === null && s.badges === 0), `${where}: no button and no badge`);
    if (width === 393 || width === 1280) {
      await page.locator('#hear').scrollIntoViewIfNeeded();
      const words = () => page.evaluate(() => ({ offered: !document.getElementById('hear').hidden, label: document.querySelector('#hear .hear-label').textContent, now: document.querySelector('#hear-words .now')?.textContent || null, trouble: document.getElementById('hear-trouble').textContent }));
      const before = await words();
      await page.click('#hear');
      await page.waitForTimeout(3300);
      const during = await words();
      await page.click('#hear');
      await page.waitForTimeout(150);
      const after = await words();
      check(before.offered && before.label === 'Hear a Call' && before.now === null, `${where}: Hear a Call is offered`);
      check(during.label === 'Stop' && during.now === '“Fifteen–love.”' && !during.trouble, `${where}: three seconds in it says Stop, and “Fifteen–love.” is lit`);
      check(after.label === 'Hear a Call' && after.now === null, `${where}: stopped, it is Hear a Call again`);
    }
    check(!said.length, `${where}: nothing went wrong in the page${said.length ? ` (${said.join(' | ')})` : ''}`);
    await page.close();
  }
  await site.stop();
}
await browser.close();
rmSync(sale, { recursive: true, force: true });
console.log(failed ? `${failed} failed` : 'all as it should be');
process.exit(failed ? 1 : 0);
