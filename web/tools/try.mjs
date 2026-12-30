/* The first page's own script (site/first.js) tried in a browser, before and after the app is on sale: node tools/try.mjs, after
   npm run build, in each of the site's languages, or in one of them (--lang es), so that the three can run at once. The site is built once more into a folder of its own with an App Store address, since that state can't be seen any
   other way until the day the address is set (shared/store.js).

   What plays: the toss by itself as it comes on screen, and on Toss Again; Hear a Game and Play With Sound only when tapped, with their
   sound, one at a time, asked for only then, over their pictures, and each stopped by its button, by the other's, or by leaving the screen.
   A button keeps its width as it says Stop, so the same place stops it, and one whose film something else has stopped says so.
   The match followed live saves its match points one by one while it is on screen, and stands there from the start with less motion.
   The match's line is moved along with the arrow keys as with a finger, and says how things stood. The page has one headline, whatever its
   script has drawn, and its opening shows Apple Watch beside iPhone at its true size, from the width where both can stand at the 200 points
   Apple asks for (390); on a narrower phone, iPhone alone.
   The bar: the language's flag and then the account end it at its right edge, and it keeps its height; once on sale, Get the App is there
   from when the opening's badge has left the screen until the closing one is on it, never on screen with a badge: before the flag where
   there is room, and on a phone in the flag's and the account's place, clear of the name on the narrowest; and not on Your Matches. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, PATHS } from '../shared/chrome.js';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const ADDRESS = 'https://apps.apple.com/app/id6840455085';
const sale = mkdtempSync(join(tmpdir(), 'umpire-on-sale-'));
execFileSync(process.execPath, ['build.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, OUT: sale, APP_STORE: ADDRESS }, stdio: 'pipe' });

const HEAR = { en: ['Hear a Game', 'Play With Sound', 'Stop'], 'pt-BR': ['Ouvir um game', 'Reproduzir com som', 'Parar'], es: ['Escuchar un juego', 'Reproducir con sonido', 'Detener'] };
const only = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : null;
let failed = 0;
const check = (ok, words) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', words); };
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [state, folder] of [['coming soon', null], ['on sale', sale]]) {
  const site = await serve(0, folder);
  for (const lang of LANGS.filter((l) => !only || l === only)) await Promise.all([[320, 640], [360, 740], [393, 852], [669, 951], [951, 669], [1280, 860], [1920, 1080]].map(async ([width, height]) => {
    const page = await browser.newPage({ viewport: { width, height }, locale: { en: 'en-GB', 'pt-BR': 'pt-BR', es: 'es-ES' }[lang] });
    const said = [];
    page.on('console', (m) => { if (m.type() === 'error' && !/status of 401/.test(m.text())) said.push(m.text()); });
    page.on('pageerror', (e) => said.push(String(e)));
    await page.goto(`${site.address}/`);
    // the English address goes on to the reader's language
    await page.waitForURL(`${site.address}${PATHS[lang]}/`);
    await page.waitForLoadState('load');
    await page.waitForTimeout(200);
    const read = () => page.evaluate(() => {
      const on = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; };
      const wrap = document.querySelector('#top .wrap');
      const edge = wrap.getBoundingClientRect().right - parseFloat(getComputedStyle(wrap).paddingRight);
      const [flag, account] = [document.querySelector('.lang-button'), document.getElementById('account')].map((el) => el.getBoundingClientRect());
      const get = document.querySelector('#top .get');
      const shown = get && !get.hidden && on(get);
      const last = account.width ? account : get.getBoundingClientRect();
      return {
        get: shown ? get.href : null, gap: shown && flag.width ? Math.round(flag.left - get.getBoundingClientRect().right) : null, ends: !!flag.width && flag.right < account.left && document.querySelector('.lang-button').getAttribute('aria-label'), left: shown ? Math.round(get.getBoundingClientRect().left - (document.querySelector('.brand').getBoundingClientRect().right)) : null,
        badges: [...document.querySelectorAll('a.badge')].filter(on).length, edge: Math.round(edge - last.right), high: Math.round(document.getElementById('top').getBoundingClientRect().height),
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    // two frames drawn there, however busy the computer is, so that what watches the screen has been told
    const to = async (share) => {
      await page.evaluate((s) => new Promise((ok) => { scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * s); requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 0))); }), share);
      await page.waitForTimeout(200);
      return read();
    };
    const [top, mid, end] = [await read(), await to(0.45), await to(1)];
    const where = `${state}, ${lang}, ${width} wide`;
    check([top, mid, end].every((s) => s.edge === 0 && s.high === top.high && s.wide <= 0) && top.ends && end.ends, `${where}: the flag and the account end the bar, and it keeps its height (${top.high})`);
    if (folder) {
      check(top.get === null && top.badges === 1, `${where}: at the top, Apple's badge and no button`);
      check(mid.get === ADDRESS && mid.badges === 0 && (width < 900 ? !mid.ends : mid.ends && mid.gap > 0) && mid.left >= 0, `${where}: between the badges, Get the App ${width < 900 ? 'in their place' : 'before them'}, clear of the name (${mid.left} from it)`);
      check(end.get === null && end.badges === 1, `${where}: at the foot, Apple's badge and no button`);
      await page.evaluate(() => { scrollTo(0, 0); document.querySelector('a[href$="/matches"].text-link').click(); });
      await page.waitForTimeout(200);
      const mine = await to(1);
      check(mine.get === null && mine.ends, `${where}: on Your Matches, no Get the App, and the account in its place`);
    } else check([top, mid, end].every((s) => s.get === null && s.badges === 0), `${where}: no button and no badge`);
    if (!folder) {
      const drawn = await page.evaluate(() => {
        const [phone, watch] = [...document.querySelectorAll('.hero-devices figure')].map((f) => f.getBoundingClientRect());
        return { ones: document.querySelectorAll('h1').length, watch: +(watch.width / phone.width).toFixed(3), beside: watch.left >= phone.right, tall: Math.round(Math.min(phone.height, watch.height || Infinity)) };
      });
      const both = width >= 390;
      check(drawn.ones === 1 && drawn.tall >= 200 && (both ? drawn.beside && Math.abs(drawn.watch - 0.533) < 0.004 : drawn.watch === 0), `${where}: one headline, and ${both ? 'Apple Watch beside iPhone' : 'iPhone alone'} in the opening, at its true size (${drawn.watch}, ${drawn.tall} points tall)`);
    }
    if (!folder && (width === 393 || width === 1280)) {
      const [game, reel, stop] = HEAR[lang];
      const now = (name) => page.evaluate((n) => {
        const figure = document.querySelector(`figure[data-film="${n}"]`);
        const film = figure.querySelector('video');
        const plays = figure.closest('.plays');
        const [a, b] = [figure, plays.querySelector('.hear-button')].map((el) => el.getBoundingClientRect());
        return { wide: Math.round(b.width), offered: !plays.querySelector('.hear-button').hidden, says: plays.querySelector('.hear-label').textContent, over: figure.classList.contains('filming'), playing: !!film && !film.paused, at: film ? film.currentTime : 0, heard: !!film && !film.muted, asked: !!film, trouble: plays.querySelector('.play-trouble')?.textContent || '', together: b.bottom - a.top < innerHeight };
      }, name);
      const tap = async (id, wait) => { await page.click(`#${id}`); await page.waitForTimeout(wait); };
      const see = async (id) => { await page.locator(`#${id}`).scrollIntoViewIfNeeded(); await page.waitForTimeout(150); };
      const quiet = [await now('game-iphone'), await now('reel')];
      check(quiet.every((s) => s.offered && !s.asked) && quiet[0].says === game && quiet[1].says === reel, `${where}: ${game} and ${reel} are offered, and nothing of either is asked for yet`);
      await see('hear');
      await tap('hear', 1600);
      const heard = await now('game-iphone');
      check(heard.playing && heard.heard && heard.over && heard.says === stop && heard.at > 0.6 && !heard.trouble, `${where}: ${game} plays, with its sound, and says ${stop} (${heard.at.toFixed(1)} s in)`);
      await tap('hear', 200);
      const quieted = await now('game-iphone');
      check(!quieted.playing && !quieted.over && quieted.says === game, `${where}: stopped, it is ${game} again, over its picture`);
      check(heard.wide === quiet[0].wide && quieted.wide === quiet[0].wide, `${where}: the button is as wide while it says ${stop} (${quiet[0].wide})`);
      await tap('hear', 700);
      await page.evaluate(() => document.querySelector('figure[data-film="game-iphone"] video').pause());
      await page.waitForTimeout(150);
      const paused = await now('game-iphone');
      check(paused.says === game && !paused.over && !paused.trouble, `${where}: stopped from somewhere else, it says ${game}`);
      await tap('hear', 700);
      // the other's button, pressed without the screen moving, as a keyboard may
      await page.evaluate(() => document.getElementById('play-reel').click());
      await page.waitForTimeout(400);
      check(!(await now('game-iphone')).playing, `${where}: ${reel} stops the game: one is heard at a time`);
      await see('play-reel');
      if (!(await now('reel')).playing) await tap('play-reel', 1600); else await page.waitForTimeout(1200);
      const shown = await now('reel');
      check(shown.playing && shown.heard && shown.over && shown.says === stop && shown.at > 0.6 && !shown.trouble, `${where}: ${reel} plays the reel, with its sound (${shown.at.toFixed(1)} s in)`);
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(400);
      const left = await now('reel');
      check(!left.playing && left.says === reel, `${where}: off the screen, it stops`);
      const line = () => page.evaluate(() => { const at = document.querySelector('#sample .flow input'); return { on: document.activeElement === at, name: at.getAttribute('aria-label'), says: at.getAttribute('aria-valuetext'), shown: document.getElementById('flow-say').textContent, dot: document.getElementById('dot').style.display !== 'none' }; });
      await page.locator('#sample .flow').scrollIntoViewIfNeeded();
      await page.evaluate(() => document.querySelector('#sample .flow input').focus());
      const rests = await line();
      for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowLeft');
      const moved = await line();
      check(rests.on && rests.name && rests.says && moved.says !== rests.says && moved.shown === moved.says && moved.dot && /\d/.test(moved.says), `${where}: the arrow keys move along the match (${rests.says}, then ${moved.says})`);
      const board = () => page.evaluate(() => [...document.querySelectorAll('#crowd-board .board b')].map((b) => b.textContent).join(' '));
      await page.locator('#crowd-board').scrollIntoViewIfNeeded();
      const before = await board();
      await page.waitForTimeout(5200);
      const after = await board();
      check(before && after && before !== after, `${where}: the match followed live goes on, a point at a time (${before}, then ${after})`);
    }
    check(!said.length, `${where}: nothing went wrong in the page${said.length ? ` (${said.join(' | ')})` : ''}`);
    await page.close();
  }));
  await site.stop();
}
await browser.close();
rmSync(sale, { recursive: true, force: true });
console.log(failed ? `${failed} failed` : 'all as it should be');
process.exit(failed ? 1 : 0);
