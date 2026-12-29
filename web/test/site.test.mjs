/* The site as it is built (build.mjs), held to what every page owes its reader: the one frame (the bar, Skip to the content, the foot
   with Apple's credit line), pictures that keep their room and say what they show, nothing a page isn't allowed to load, nobody's email
   address, no price, and the way to the App Store in both its states: words until the app is on sale, Apple's own badge after. Built
   twice into folders of its own, so dist/ is left as it was. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { recordings } from '../../src/core/calls.js';
import { CHROME, LANGS, PATHS, TAGS, pathIn } from '../shared/chrome.js';
import { shell } from '../shared/shell.js';
import { NAME, SITE } from '../shared/site.js';
import { APP_STORE } from '../shared/store.js';

const web = fileURLToPath(new URL('..', import.meta.url));
const ADDRESS = 'https://apps.apple.com/app/id6840455085';
let soon; let sale; let room;
const built = (store) => {
  const dir = join(room, store ? 'sale' : 'soon');
  execFileSync(process.execPath, ['build.mjs'], { cwd: web, env: { ...process.env, OUT: dir, APP_STORE: store, NODE_NO_WARNINGS: '1' }, stdio: 'pipe' });
  return dir;
};
before(() => { room = mkdtempSync(join(tmpdir(), 'umpire-site-')); soon = built(''); sale = built(ADDRESS); });
after(() => rmSync(room, { recursive: true, force: true }));

// every page, in every language: help.html, pt-br/help.html
const FOLDERS = Object.values(PATHS).map((p) => (p ? `${p.slice(1)}/` : ''));
const pagesOf = (dir) => FOLDERS.flatMap((at) => readdirSync(join(dir, at)).filter((f) => f.endsWith('.html')).map((f) => at + f));
const langOf = (file) => LANGS.find((l) => PATHS[l] && file.startsWith(`${PATHS[l].slice(1)}/`)) || 'en';
const pathOf = (file) => `/${file.replace(/(^|\/)index\.html$/, '$1').replace('.html', '')}`;
const read = (dir, file) => readFileSync(join(dir, file), 'utf8');
const text = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, 'g'))].map((m) => Object.fromEntries([...m[1].matchAll(/([a-z-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] ?? ''])));

function framed(html, where, lang = 'en', own = false) {
  const c = CHROME[lang];
  assert.ok(html.startsWith(`<!DOCTYPE html>\n<html lang="${TAGS[lang]}" data-language="${own ? '' : lang}">`), `${where}: its language`);
  assert.ok(html.includes(`<body>\n<a class="skip" href="#page">${c.skip}</a>`), `${where}: Skip to the content comes first`);
  const bar = /<header id="top">[\s\S]*?<\/header>/.exec(html)?.[0] || '';
  assert.ok(bar.includes(`<a class="brand" href="${pathIn(lang, '/')}"`), `${where}: the name, and the way home`);
  // the bar's end is one and the same signed in or out: the language's flag, then the account
  assert.match(bar, /<nav id="nav" [^>]*hidden>[\s\S]*<div class="top-actions"><span data-language-switch><\/span><button id="account" class="account" type="button" aria-label="[^"]+"><svg [\s\S]*?<\/svg><span class="account-word">[^<]+<\/span><\/button><\/div>/, `${where}: the flag, then the account`);
  assert.ok(html.indexOf('<script src="/language.js"></script>') < html.indexOf('</head>') && html.includes('<script src="/language.js"></script>'), `${where}: its language is known before it is drawn`);
  assert.match(html, /<main class="(wrap|bare)" id="page" tabindex="-1">/, `${where}: its content, where Skip to the content lands`);
  const foot = /<footer>([\s\S]*?)<\/footer>/.exec(html)?.[1];
  assert.ok(foot, `${where}: the foot`);
  for (const [to, words] of c.foot) assert.ok(foot.includes(`<a href="${pathIn(lang, to)}">${words}</a>`), `${where}: ${words} in the foot`);
  assert.match(foot, /© 2026 /, `${where}: whose it is`);
  assert.match(text(foot), /Apple Watch, .*iPhone, /, `${where}: Apple's credit line`);
  if (lang === 'en') assert.match(text(foot), /are trademarks of Apple Inc\., registered in the U\.S\. and other countries and regions\. App Store is a service mark of Apple Inc\./, `${where}: Apple's credit line`);
  else assert.ok(foot.includes(c.credit('')) || foot.includes(c.credit(ADDRESS)), `${where}: Apple's credit line in its language`);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/, `${where}: fits a phone`);
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]{20,}">/, `${where}: says what it is`);
  assert.ok(html.includes(`<meta property="og:image" content="${SITE}/og-v2${PATHS[lang].replace('/', '-')}.jpg">`), `${where}: a picture for its link`);
}

test('every page is in the one frame: the bar, Skip to the content, and the foot with Apple’s credit line', () => {
  const pages = pagesOf(soon);
  for (const must of ['index.html', 'app.html', 'help.html', 'contact.html', 'accessibility.html', 'privacy.html', 'terms.html', 'thanks.html', '404.html']) assert.ok(pages.includes(must), `${must} is built`);
  for (const at of FOLDERS.slice(1)) assert.deepEqual(pages.filter((f) => f.startsWith(at)).map((f) => f.slice(at.length)).sort(), ['404.html', 'accessibility.html', 'contact.html', 'help.html', 'index.html', 'privacy.html', 'thanks.html'], `${at}: the pages written out in it`);
  for (const dir of [soon, sale]) for (const file of pagesOf(dir)) framed(read(dir, file), file, langOf(file), file === 'app.html');
  framed(shell({ own: true, title: 'Morag v Sam', about: 'Morag won 2–6 6–4 12–10, from a set down.' }), 'the page a match’s link opens', 'en', true);
  assert.match(readFileSync(join(web, 'netlify/functions/link.mjs'), 'utf8'), /shell\(\{ own: true,/, 'which puts its words in as the reader’s language has them');
});

test('a page loads only what the site’s rules allow: its own scripts and styles, nothing written into it', () => {
  for (const dir of [soon, sale]) for (const file of pagesOf(dir)) {
    const html = read(dir, file);
    for (const s of [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]) {
      assert.match(s[1], /\bsrc="\/[^/"][^"]*"/, `${file}: a script from the site itself`);
      assert.equal(s[2].trim(), '', `${file}: no script written into the page`);
    }
    assert.doesNotMatch(html, /<[^>]+\son[a-z]+="/, `${file}: nothing run from an attribute`);
    for (const l of tags(html, 'link').filter((t) => t.rel === 'stylesheet')) assert.match(l.href, /^\/[^/]/, `${file}: a stylesheet from the site itself`);
    for (const el of [...tags(html, 'img'), ...tags(html, 'audio'), ...tags(html, 'source')]) for (const src of [el.src, ...(el.srcset || '').split(',').map((s) => s.trim().split(' ')[0])].filter(Boolean)) {
      assert.match(src, /^\/[^/]/, `${file}: ${src} is the site's own`);
      assert.ok(existsSync(join(dir, src)), `${file}: ${src} is there`);
    }
  }
});

test('nobody’s email address is on a page, and nothing says a price', () => {
  for (const dir of [soon, sale]) for (const file of [...pagesOf(dir), 'robots.txt', 'sitemap.xml']) {
    const html = read(dir, file);
    assert.doesNotMatch(html, /[A-Z0-9._%+-]+@[A-Z0-9-]+\.[A-Z]{2,}/i, `${file}: no email address`);
    assert.doesNotMatch(html, /mailto:/i, `${file}: no link that writes an email`);
  }
  for (const dir of [soon, sale]) for (const at of FOLDERS) assert.doesNotMatch(text(read(dir, `${at}index.html`)), /[£$€]|\bprice|\bbuy\b|\bpurchase|\bsubscri|\bpaid\b|\bfree of charge|\bpreço|\bprecio|\bcomprar?\b|\bassinatura|\bsuscri|\bgr[aá]tis/i, 'the first page leaves the price to the App Store');
});

test('the first page: the promise, a match in order, and pictures that keep their room and say what they show', () => {
  const html = read(soon, 'index.html');
  for (const l of LANGS) assert.ok(read(soon, `${PATHS[l] ? `${PATHS[l].slice(1)}/` : ''}index.html`).includes(`<title>${NAME}: ${CHROME[l].promise}</title>`), 'its title is the name, then the promise');
  assert.match(html, /<h1 id="promise">Your own umpire, on&nbsp;every&nbsp;court\.<\/h1>/);
  const order = ['set-up', 'toss', 'apple-watch', 'calls', 'after', 'try', 'share', 'kept', 'trends', 'iphone-duo', 'privacy', 'more', 'questions', 'about', 'companion', 'get'];
  const found = [...html.matchAll(/<section class="[^"]*" id="([a-z-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(found, order, 'its chapters, in the order a match is played');
  assert.equal((html.match(/<h1\b/g) || []).length, 1, 'one headline');
  for (const id of order) assert.match(html, new RegExp(`<section class="[^"]*" id="${id}" aria-labelledby="[a-z-]+-title"`), `${id} is named by its heading`);
  const imgs = tags(html, 'img');
  assert.ok(imgs.length >= 20, 'its pictures');
  for (const i of imgs) {
    assert.ok(Number(i.width) > 0 && Number(i.height) > 0, `${i.src} keeps its room`);
    assert.ok(i.alt.length > 30, `${i.src} says what it shows`);
    assert.match(i.src, /^\/site\/(iphone|watch|duo|broker|park)-[a-z0-9-]+\.webp$/);
  }
  assert.deepEqual(imgs.filter((i) => !('loading' in i)).map((i) => i.src), ['/site/iphone-board-light.webp', '/site/watch-score.webp'], 'only the opening’s two pictures are asked for at once');
  for (const i of imgs.filter((x) => 'loading' in x)) assert.equal(i.loading, 'lazy');
  // an iPhone or iPhone Duo follows the reader's appearance, except in the dark band
  const followed = [...html.matchAll(/<picture><source srcset="([^"]+)" media="\(prefers-color-scheme: dark\)"><img src="([^"]+)"/g)];
  assert.ok(followed.length >= 10);
  for (const [, dark, light] of followed) assert.equal(dark, light.replace('-light.webp', '-dark.webp'));
  assert.match(html, /<a class="text-link" href="\/matches">See Your Matches<\/a>/, 'the way to your matches');
  assert.match(html, /<div id="sample"><\/div>/, 'the match to slide along');
  assert.match(html, /href="https:\/\/the-tennis-broker\.netlify\.app\/"/, 'The Tennis Broker, by the same developer');
  for (const at of FOLDERS) {
    const page = read(soon, `${at}index.html`);
    assert.ok(Buffer.byteLength(page) < 40 * 1024, 'the page itself is light');
    assert.deepEqual([...page.matchAll(/<section class="[^"]*" id="([a-z-]+)"/g)].map((m) => m[1]), order, 'the same chapters in each language');
  }
  for (const at of FOLDERS.slice(1)) assert.match(text(read(soon, `${at}index.html`)), /O app está em inglês\.|La app está en inglés\./, 'which say that the app itself is in English');
  for (const at of FOLDERS.slice(1)) assert.match(read(soon, `${at}index.html`), new RegExp(`src="/site/${at}broker-draw-light\\.webp"`), 'with The Tennis Broker as it is in the language');
  // the photograph across the page is chosen by the width it's shown at, so it has a limit of its own
  const heavy = readdirSync(join(soon, 'site')).filter((f) => f.endsWith('.webp') && !f.startsWith('park-') && statSync(join(soon, 'site', f)).size > 130 * 1024);
  assert.deepEqual(heavy, [], 'no picture is heavy');
  for (const [f, most] of [['park-wide-1440', 240], ['park-wide-2576', 560], ['park-tall-860', 200], ['park-tall-1290', 440]]) assert.ok(statSync(join(soon, 'site', `${f}.webp`)).size < most * 1024, `${f} is under ${most} KB`);
});

test('everything else has a picture of Lucide’s beside each name, with its licence kept, and nothing that only an eye can read', () => {
  const html = read(soon, 'index.html');
  const more = /<section class="[^"]*" id="more"[\s\S]*?<\/section>/.exec(html)[0];
  const items = [...more.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.ok(items.length >= 12, 'its features');
  const drawn = items.map((li) => {
    const m = /^<svg class="icon" viewBox="0 0 24 24" width="28" height="28"[^>]*aria-hidden="true">([\s\S]+?)<\/svg><h3>[^<]+<\/h3><p>/.exec(li);
    assert.ok(m, `a picture, a name and a line: ${li.slice(0, 80)}`);
    return m[1];
  });
  assert.equal(new Set(drawn).size, drawn.length, 'no picture stands for two things');
  assert.match(read(soon, 'site/lucide-licence.txt'), /ISC License[\s\S]*Lucide/);
});

test('what the page says of Raised Arm, of who writes Trends and of the voice is so', async () => {
  const words = text(read(soon, 'index.html'));
  assert.match(words, /Turn on Raised Arm/, 'an option, off until it is turned on');
  // Apple's model writes what a figure means, from words that never hold a heart rate; what to try is Umpire's own, and no model is asked for it
  const app = (file) => readFileSync(join(web, '../src', file), 'utf8');
  assert.match(app('core/insights.js'), /no model is asked/);
  assert.match(app('core/reading.js'), /insightOf\(t, key, \{ measured: false \}\)/, 'what the model is given is without what Apple Watch measured');
  assert.match(app('screens/Insight.js'), /useInsight\(/, 'and the app shows what it writes');
  assert.match(words, /Who writes what Trends says\? On an iPhone with Apple.Intelligence, Apple’s model writes what a figure means, and Umpire checks it/);
  assert.match(words, /your heart rate is never given to the model/);
  assert.doesNotMatch(words, /reads the court calls|calls the courts/, 'The Tennis Broker voice speaks the alarms there, not the court calls');
});

test('the toss chapter plays the app’s own toss: a film on the screen’s own place in Apple’s image, and the picture without it', async () => {
  const { PLACE } = await import('../tools/films.mjs');
  const html = read(soon, 'index.html');
  const toss = /<section class="[^"]*" id="toss"[\s\S]*?<\/section>/.exec(html)[0];
  const filmed = [...toss.matchAll(/<figure class="device (iphone|watch)" data-film="([a-z-]+)">(<picture>[\s\S]*?<\/picture>|<img[^>]*>)<\/figure>/g)];
  assert.ok(filmed.length >= 1, 'a device with a film');
  assert.equal([...html.matchAll(/data-film=/g)].length, filmed.length, 'films only where the script plays them');
  for (const [, kind, name, picture] of filmed) {
    assert.match(picture, /<img src="\/site\/[a-z-]+\.webp" alt="[^"]{30,}"/, `${name}: its picture stands without the film, and says what it shows`);
    const files = kind === 'iphone' ? [`${name}-light.mp4`, `${name}-dark.mp4`] : [`${name}.mp4`];
    for (const file of files) {
      const path = join(soon, 'site', file);
      assert.ok(existsSync(path), `${file} is with the site`);
      assert.ok(statSync(path).size < 300 * 1024, `${file} is light`);
      let about;
      try { about = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path], { encoding: 'utf8' })); } catch { console.log(`SKIP ${file}: no ffprobe here to read it with`); continue; }
      assert.equal(about.streams.length, 1, `${file}: a film alone, no sound`);
      const [v] = about.streams;
      assert.equal(v.codec_name, 'h264', `${file}: H.264, which every browser plays`);
      assert.equal(v.pix_fmt, 'yuv420p');
      assert.deepEqual([v.width, v.height], PLACE[kind].at.slice(2), `${file}: the screen’s own size`);
      const long = Number(about.format.duration);
      assert.ok(long > 2 && long < 7, `${file}: a toss, ${long} s`);
    }
  }
  // where the film sits is said once, in the film tool, and the styles keep to it
  const css = readFileSync(join(web, 'site', 'first.css'), 'utf8');
  const pc = (n) => `${Math.round(n * 100000) / 1000}%`;
  for (const kind of Object.keys(PLACE)) {
    const { of: [w, h], at: [x, y, fw, fh], corner } = PLACE[kind];
    const rule = `.device.${kind} video{left:${pc(x / w)};top:${pc(y / h)};width:${pc(fw / w)};height:${pc(fh / h)};border-radius:${pc(corner / fw)}/${pc(corner / fh)}}`;
    assert.ok(css.includes(rule), `first.css places ${kind}’s film as ${rule}`);
  }
  assert.match(toss, /<button class="hear-button" id="toss-again" type="button" hidden>[\s\S]*?<span class="hear-label">Toss Again<\/span><\/button>/, 'Toss Again, there once the script can play it');
  const js = readFileSync(join(web, 'site', 'first.js'), 'utf8');
  assert.match(js, /prefers-reduced-motion: reduce/, 'with Reduce Motion nothing plays until it’s asked for');
  assert.match(js, /film\.muted = true;[\s\S]*film\.playsInline = true;/, 'silent and in its place, so a phone plays it');
});

test('the ground’s fine lines are the app’s own: a ball’s seam from the top right corner, turned over at the foot', async () => {
  const { drawing } = await import('../tools/ground.mjs');
  const made = drawing();
  assert.equal(readFileSync(join(web, 'public', 'site', 'ground-lines.svg'), 'utf8'), made.svg, 'ground-lines.svg is what the app’s own geometry draws (node tools/ground.mjs)');
  assert.ok(Buffer.byteLength(made.svg) < 24 * 1024, 'and is light');
  const css = readFileSync(join(web, 'site', 'style.css'), 'utf8');
  assert.ok(css.includes(`.ground i{position:absolute;right:0;top:0;width:calc(var(--measure)*${made.wide});aspect-ratio:${made.shape.join('/')};`), 'laid at the top right at the app’s own size');
  assert.ok(css.includes(`.ground i+i{right:auto;top:auto;left:0;bottom:0;rotate:180deg;opacity:${String(made.echo).replace(/^0/, '')}}`), 'and turned over at the foot, fainter, as the app’s echo is');
  assert.match(css, /@media\(prefers-contrast:more\)\{\.ground i,\.ground b\{display:none\}\}/, 'none where more contrast is asked for');
  for (const page of pagesOf(soon)) assert.match(read(soon, page), /<div class="ground"><b><\/b><b><\/b><b><\/b><i><\/i><i><\/i><\/div>/, `${page}: the ground, its light and its lines`);
});

test('the light on the ground is the app’s own, and moves as the app’s does', async () => {
  const { LIVELY, LONG, PARTS, PERIOD } = await import('../../src/core/wash.js');
  const css = readFileSync(join(web, 'site', 'style.css'), 'utf8');
  const short = (n) => String(Number(n.toFixed(4))).replace(/^0\./, '.');
  // each picture as long as the app's, for as much of a screen's height, sliding by its period in the app's own time, from where it rests
  assert.ok(css.includes(`.ground b{position:absolute;left:0;width:${LONG * 100}%;`));
  const far = `-${(PERIOD / LONG) * 100}%`;
  assert.ok(css.includes(`@keyframes wash-left{from{transform:translateX(0)}to{transform:translateX(${far})}}`));
  assert.ok(css.includes(`@keyframes wash-right{from{transform:translateX(${far})}to{transform:translateX(0)}}`));
  assert.ok(css.includes(`transform:translateX(calc(${far}*var(--lies)))`), 'where it rests is where it lies with no motion');
  for (const [i, [name, part]] of Object.entries(PARTS).entries()) {
    const lies = part.left ? part.rest : 1 - part.rest;
    const where = name === 'foot' ? `bottom:0;height:calc(var(--screen)*${short(part.tall)})` : `top:${part.top ? `calc(var(--screen)*${short(part.top)})` : '0'};height:calc(var(--screen)*${short(part.tall)})`;
    assert.ok(css.includes(`.ground b:nth-of-type(${i + 1}){${where};--wash:url(/site/ground/${name}-light.png);--way:wash-${part.left ? 'left' : 'right'};--takes:${part.seconds}s;--rest:${short(part.rest)};--lies:${short(lies)}}`), `${name}: ${where}`);
    assert.ok(css.includes(`.ground b:nth-of-type(${i + 1}){--wash:url(/site/ground/${name}-dark.png)}`), `${name} in dark`);
    for (const look of ['light', 'dark']) assert.ok(existsSync(join(web, 'public', 'site', 'ground', `${name}-${look}.png`)), `${name}-${look}.png (the app's node tools/wash.mjs)`);
  }
  // still where less motion is asked for: nothing on a page moves then
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\*\{transition:none!important;animation:none!important\}/);
  // livelier while a match is being played, by as much as in the app, from wherever it is
  const js = readFileSync(join(web, 'site', 'app.js'), 'utf8');
  assert.match(js, /import \{ LIVELY \} from '\.\.\/\.\.\/src\/core\/wash\.js';/);
  assert.match(js, /a\.updatePlaybackRate\(lively \? LIVELY : 1\)/);
  assert.match(js, /drawFlow\(m\);\n  pace\(true\);\n\}/, 'a match being played');
  assert.match(js, /if \(link\.live\) \{ livePage\(\); return; \}\n  pace\(false\);/, 'and calm again once it is over');
  assert.ok(LIVELY > 1);
});

test('Hear a Call says the app’s own words, from a recording kept with the site', () => {
  const html = read(soon, 'index.html');
  const said = [...html.matchAll(/<span data-at="([\d.]+)">“([^”]+)”<\/span>/g)].map((m) => [Number(m[1]), m[2]]);
  const own = new Set(recordings().values());
  assert.equal(said.length, 5);
  for (const [, words] of said) assert.ok(own.has(words), `“${words}” is one of the umpire's recordings`);
  assert.deepEqual(said.map(([at]) => at), [...said.map(([at]) => at)].sort((a, b) => a - b), 'in the order they are heard');
  assert.equal(said[0][0], 0);
  const recording = readFileSync(join(soon, 'site/hear-a-call.mp3'));
  assert.ok(recording.length > 30 * 1024 && recording.length < 200 * 1024, 'the recording is there, and light');
  assert.match(html, /<button class="hear-button" id="hear" type="button" hidden>/, 'the button waits for the page’s script');
  assert.match(html, /<noscript><audio controls preload="none" src="\/site\/hear-a-call\.mp3"><\/audio><\/noscript>/, 'and without it, the recording can still be played');
  assert.doesNotMatch(read(soon, 'first.js'), /elevenlabs|\/api\//i, 'nothing is made as someone listens');
});

test('until the app is on sale the page says so in words; once it is, Apple’s own badge stands there', () => {
  assert.equal(APP_STORE, '', 'the setting is empty until the app is on the App Store (then this line changes with it)');
  const [before, onSale] = [read(soon, 'index.html'), read(sale, 'index.html')];
  assert.equal((before.match(/<p class="store soon">Coming soon to the App&nbsp;Store\.<\/p>/g) || []).length, 2, 'at the opening and at the close');
  assert.doesNotMatch(before, /app-store-badge|apps\.apple\.com|class="badge"/);
  for (const l of LANGS.slice(1)) {
    const at = `${PATHS[l].slice(1)}/index.html`;
    const file = `app-store-badge${PATHS[l].replace('/', '-')}.svg`;
    assert.equal(read(soon, at).split(`<p class="store soon">${CHROME[l].soon}</p>`).length, 3, `${l}: the same words in it`);
    assert.equal(read(sale, at).split(`<img src="/${file}" alt="${CHROME[l].badge}"`).length, 3, `${l}: Apple’s own badge in it`);
    assert.ok(!existsSync(join(soon, file)) && existsSync(join(sale, file)));
  }
  assert.ok(!existsSync(join(soon, 'app-store-badge.svg')), 'no badge is published before there is somewhere for it to lead');
  assert.doesNotMatch(text(before), /the Apple logo/, 'Apple’s logo isn’t credited where it isn’t shown');
  const badges = [...onSale.matchAll(/<p class="store"><a class="badge" href="([^"]+)"><img src="\/app-store-badge\.svg" alt="Download on the App Store" width="120" height="40"><\/a><\/p>/g)];
  assert.deepEqual(badges.map((b) => b[1]), [ADDRESS, ADDRESS], 'one badge at the opening and one at the close, a page of chapters apart');
  assert.doesNotMatch(onSale, /Coming soon/);
  assert.deepEqual(readFileSync(join(sale, 'app-store-badge.svg')), readFileSync(join(web, 'public/app-store-badge.svg')), 'Apple’s artwork, unaltered');
  assert.match(text(onSale), /Apple, the Apple logo, /, 'and its logo is credited with it');
});

test('search engines are told what may be listed: the pages anyone may read, never somebody’s matches', () => {
  const sitemap = read(soon, 'sitemap.xml');
  const map = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual([...map].sort(), [...['/', '/help', '/contact', '/privacy', '/accessibility'].flatMap((p) => LANGS.map((l) => SITE + pathIn(l, p))), `${SITE}/terms`].sort());
  assert.equal((sitemap.match(/<xhtml:link /g) || []).length, 5 * 3 * 3, 'each naming its page in the three languages');
  const robots = read(soon, 'robots.txt');
  assert.ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`));
  for (const kept of ['/m/', '/api/', '/matches', '/players']) assert.ok(robots.includes(`Disallow: ${kept}`), `${kept} is kept from them`);
  for (const file of pagesOf(soon)) {
    const html = read(soon, file);
    const listed = map.includes(SITE + pathOf(file));
    assert.equal(/<meta name="robots" content="noindex">/.test(html), !listed, `${file}: ${listed ? 'listed' : 'not listed'}`);
    if (listed) assert.ok(html.includes(`<link rel="canonical" href="${SITE}${pathOf(file)}">`), `${file}: its one address`);
    const others = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]);
    const path = pathOf(file).slice(PATHS[langOf(file)].length) || '/';
    if (['app.html', 'terms.html'].includes(file)) assert.deepEqual(others, [], `${file}: one address`);
    else assert.deepEqual(others, [...LANGS.map((l) => [l, SITE + pathIn(l, path)]), ['x-default', SITE + path]], `${file}: named in each language, itself among them`);
  }
});

test('a link to the site shows the promise: a picture 1200 by 630, and light enough for a message', () => {
  for (const lang of LANGS) {
    const b = readFileSync(join(soon, `og-v2${PATHS[lang].replace('/', '-')}.jpg`));
    assert.equal(b.readUInt16BE(0), 0xffd8, 'a JPEG');
    let at = 2; let size = null;
    while (at < b.length && !size) {
      const marker = b.readUInt16BE(at); const length = b.readUInt16BE(at + 2);
      if (marker >= 0xffc0 && marker <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(marker)) size = [b.readUInt16BE(at + 7), b.readUInt16BE(at + 5)];
      at += 2 + length;
    }
    assert.deepEqual(size, [1200, 630]);
    assert.ok(b.length < 300 * 1024);
  }
});
