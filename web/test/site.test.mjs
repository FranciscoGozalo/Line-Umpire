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
import { dayOfMatches, playedOut } from '../../src/core/sample.js';
import { endMatch } from '../../src/core/match.js';
import { CHROME, LANGS, PATHS, TAGS, pathIn } from '../shared/chrome.js';
import { shell } from '../shared/shell.js';
import { NAME, SITE } from '../shared/site.js';
import { APP_STORE } from '../shared/store.js';
import { called } from '../site/heard.js';
import { said } from '../site/match.js';
import { CALLED } from '../tools/voice.mjs';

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
  assert.ok(html.includes(`<meta property="og:image" content="${SITE}/link-v1.png">`), `${where}: the logo for its link`);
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
  // but for ElevenLabs' own plan, which composing a song needs
  const words = (dir, at) => text(read(dir, `${at}index.html`)).replace('With a paid ElevenLabs plan', '');
  for (const dir of [soon, sale]) for (const at of FOLDERS) assert.doesNotMatch(words(dir, at), /[£$€]|\bprice|\bbuy\b|\bpurchase|\bsubscri|\bpaid\b|\bfree of charge|\bpreço|\bprecio|\bcomprar?\b|\bassinatura|\bsuscri|\bgr[aá]tis/i, 'the first page leaves the price to the App Store');
});

test('the first page: the promise, a match in order, and pictures that keep their room and say what they show', () => {
  const html = read(soon, 'index.html');
  for (const l of LANGS) assert.ok(read(soon, `${PATHS[l] ? `${PATHS[l].slice(1)}/` : ''}index.html`).includes(`<title>${NAME}: ${CHROME[l].promise}</title>`), 'its title is the name, then the promise');
  assert.match(html, /<h1 id="promise">Your own umpire, <span class="keep">on every court\.<\/span><\/h1>/);
  const order = ['toss', 'apple-watch', 'calls', 'crowd', 'after', 'share', 'trends', 'achievements', 'iphone-duo', 'privacy', 'more', 'questions', 'about', 'companion', 'get'];
  const found = [...html.matchAll(/<section class="[^"]*" id="([a-z-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(found, order, 'its chapters, one match from the coin to the weeks after it');
  assert.equal((html.match(/<h1\b/g) || []).length, 1, 'one headline');
  for (const id of order) assert.match(html, new RegExp(`<section class="[^"]*" id="${id}" aria-labelledby="[a-z-]+-title"`), `${id} is named by its heading`);
  const imgs = tags(html, 'img');
  assert.ok(imgs.length >= 17, 'its pictures');
  for (const i of imgs) {
    assert.ok(Number(i.width) > 0 && Number(i.height) > 0, `${i.src} keeps its room`);
    assert.ok(i.alt.length > 30, `${i.src} says what it shows`);
    assert.match(i.src, /^\/site\/(iphone|watch|duo|made|broker|park)-[a-z0-9-]+\.webp$/);
  }
  assert.deepEqual(imgs.filter((i) => !('loading' in i)).map((i) => i.src), ['/site/iphone-board-light.webp', '/site/watch-score.webp'], 'only the opening’s two pictures are asked for at once');
  for (const i of imgs.filter((x) => 'loading' in x)) assert.equal(i.loading, 'lazy');
  // an iPhone or iPhone Duo follows the reader's appearance, except in the dark band
  const followed = [...html.matchAll(/<picture><source srcset="([^"]+)" media="\(prefers-color-scheme: dark\)"><img src="([^"]+)"/g)];
  assert.ok(followed.length >= 7);
  for (const [, dark, light] of followed) assert.equal(dark, light.replace('-light.webp', '-dark.webp'));
  assert.match(html, /<a class="text-link" href="\/matches">See Your Matches<\/a>/, 'the way to your matches');
  // both drawn as the page is built, in its language, so that neither is an empty place before its script or without it
  for (const [at, live, won] of [['', 'Live', 'Morag won'], ['pt-br/', 'Ao vivo', 'Morag venceu'], ['es/', 'En directo', 'Ganó Morag']]) {
    const own = read(soon, `${at}index.html`);
    assert.match(own, new RegExp(`<div id="sample"><section class="card"><p class="sides"><b>Morag</b> [^<]*Sam</p><h3 class="h1">${won}</h3>`), `the match to slide along (${at || 'en'})`);
    assert.match(own, new RegExp(`<div class="crowd-board" id="crowd-board" role="img" aria-label="[^"]{30,}"><div class="card"><p class="sides"><i class="now"></i><b>${live}</b>`), `and the same match followed live, which says what it shows (${at || 'en'})`);
  }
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
  assert.match(words, /Who writes what Trends says\? On an iPhone with Apple.Intelligence turned on, Apple’s model writes what most figures mean, and Umpire checks it/);
  assert.match(words, /your heart rate is never given to the model/);
  assert.doesNotMatch(words, /reads the court calls|calls the courts/, 'The Tennis Broker voice speaks the alarms there, not the court calls');
});

/* What plays on the first page: whose chapter, its button, the film's files, whether it is heard, its size where that isn't the screen's own,
   how many seconds it may last, and its most KB. */
const PLAYS = {
  'toss-iphone': { in: 'toss', id: 'toss-again', says: 'Toss Again', files: ['-light', '-dark'], heard: false, long: [2, 7], most: 300 },
  'game-iphone': { in: 'calls', id: 'hear', says: 'Hear a Game', files: ['-light', '-dark'], heard: true, long: [10, 16], most: 600 },
  reel: { in: 'share', id: 'play-reel', says: 'Play With Sound', files: [''], heard: true, size: [720, 1280], long: [34, 48], most: 1600 },
};
test('what plays on the page is the app itself: a film on the screen’s own place in Apple’s image, its button under it, and the picture without it', async () => {
  const { PLACE } = await import('../tools/films.mjs');
  const html = read(soon, 'index.html');
  assert.deepEqual([...html.matchAll(/data-film="([a-z-]+)"/g)].map((m) => m[1]), Object.keys(PLAYS), 'films only where the script plays them');
  for (const [name, { in: chapter, id, says, files, heard, size, long, most }] of Object.entries(PLAYS)) {
    const own = new RegExp(`<section class="[^"]*" id="${chapter}"[\\s\\S]*?</section>`).exec(html)[0];
    const at = new RegExp(`<div class="plays">[\\s\\S]*?<figure class="device iphone${size ? ' screening' : ''}" data-film="${name}">(<picture>[\\s\\S]*?</picture>|<img[^>]*>)</figure>[\\s\\S]*?<p class="play"><button class="hear-button" id="${id}" type="button" hidden>[\\s\\S]*?<span class="hear-label">([^<]+)</span></button></p>`).exec(own);
    assert.ok(at, `${name} is in ${chapter}, with a button that waits for the script`);
    assert.match(at[1], /<img src="\/site\/iphone-[a-z-]+\.webp" alt="[^"]{30,}"/, `${name}: its picture stands without the film, and says what it shows`);
    assert.equal(at[2], says);
    if (heard) assert.match(own, /<p class="play-trouble" role="status"><\/p>/, `${name}: somewhere to say that it can’t play`);
    if (name === 'reel') assert.match(own, /your own ElevenLabs account/, 'the narrator heard in it needs an account of one’s own, and the page says so beside it');
    for (const file of files.map((f) => `${name}${f}.mp4`)) {
      const path = join(soon, 'site', file);
      assert.ok(existsSync(path), `${file} is with the site`);
      assert.ok(statSync(path).size < most * 1024, `${file} is light`);
      let about;
      try { about = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path], { encoding: 'utf8' })); } catch { console.log(`SKIP ${file}: no ffprobe here to read it with`); continue; }
      assert.deepEqual(about.streams.map((one) => one.codec_name), heard ? ['h264', 'aac'] : ['h264'], `${file}: H.264${heard ? ' and AAC' : ' alone, no sound'}, which every browser plays`);
      const [v] = about.streams;
      assert.equal(v.pix_fmt, 'yuv420p');
      assert.deepEqual([v.width, v.height], size || PLACE.iphone.at.slice(2), `${file}: the ${size ? 'reel’s own shape' : 'screen’s own size'}`);
      const lasts = Number(about.format.duration);
      assert.ok(lasts > long[0] && lasts < long[1], `${file}: ${lasts} s`);
    }
  }
  // where the film sits is said once, in the film tool, and the styles keep to it
  const css = readFileSync(join(web, 'site', 'first.css'), 'utf8');
  const pc = (n) => `${Math.round(n * 100000) / 1000}%`;
  const { of: [w, h], at: [x, y, fw, fh], corner } = PLACE.iphone;
  const rule = `.device.iphone video{left:${pc(x / w)};top:${pc(y / h)};width:${pc(fw / w)};height:${pc(fh / h)};border-radius:${pc(corner / fw)}/${pc(corner / fh)}}`;
  assert.ok(css.includes(rule), `first.css places iPhone’s film as ${rule}`);
  const js = readFileSync(join(web, 'site', 'first.js'), 'utf8');
  assert.match(js, /if \(!still\.matches\) toss\(\);/, 'with Reduce Motion nothing plays until it’s asked for');
  assert.match(js, /filmOf\(tossed, true\)/, 'only the toss plays by itself, without a sound');
  assert.match(js, /film\.playsInline = true;/, 'in its place on a phone, not over the page');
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
  assert.match(js, /function livePage\(\) \{(?:(?!\n\}\n)[\s\S])*\n  pace\(true\);\n\}/, 'a match being played');
  assert.match(js, /if \(link\.live\) livePage\(\);\n  else if \(!lasts\([^\n]+\)\) finished\(overPage\);\n\}\n[\s\S]{0,300}function overPage\(\) \{\n  pace\(false\);/, 'and calm again once it is over');
  assert.ok(LIVELY > 1);
});

test('a game is called in the app’s own words, where each point falls, from recordings kept with the site', async () => {
  const { CALLS, GAME } = await import('../tools/films.mjs');
  const { give } = await import('../../src/core/match.js');
  const html = read(soon, 'index.html');
  const own = recordings();
  for (const [id] of CALLS) assert.ok(own.has(id), `${id} is one of the umpire’s recordings`);
  assert.deepEqual(CALLS.map(([, at]) => at), [...CALLS.map(([, at]) => at)].sort((a, b) => a - b), 'in the order they are heard');
  assert.equal(CALLS.length, GAME.points.length, 'one for each point of it');
  let match = GAME.starts;
  GAME.points.forEach((side, i) => {
    const point = give(match, side, {}, match.at + 27000);
    match = point.match;
    assert.ok(JSON.stringify(point.call[0]).includes(`"${CALLS[i][0]}`), `${CALLS[i][0]} is what the app calls then: ${point.call.map((l) => l.words).join(' ')}`);
  });
  const recording = readFileSync(join(soon, 'site/hear-a-game.mp3'));
  assert.ok(recording.length > 30 * 1024 && recording.length < 200 * 1024, 'the calls by themselves are there, and light');
  assert.match(html, /<noscript><audio controls preload="none" src="\/site\/hear-a-game\.mp3"><\/audio><\/noscript>/, 'for a page without its script');
  assert.doesNotMatch(read(soon, 'first.js'), /elevenlabs|\/api\//i, 'nothing is made as someone listens');
});

test('nothing is published that no page uses', () => {
  const said = [];
  const walk = (dir, each) => { for (const f of readdirSync(join(soon, dir), { withFileTypes: true })) { const at = `${dir}/${f.name}`; if (f.isDirectory()) walk(at, each); else each(at); } };
  walk('.', (at) => { if (/\.(html|js|css|json|xml|txt|webmanifest)$/.test(at)) said.push(read(soon, at)); });
  const words = said.join('\n') + Object.entries(PLAYS).map(([name, { files }]) => files.map((f) => `/site/${name}${f}.mp4 `).join('')).join('');
  const unused = [];
  walk('site', (at) => { if (!at.endsWith('licence.txt') && !words.includes(`/${at}`)) unused.push(at); });
  assert.deepEqual(unused, []);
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

// Francisco, 31 December 2026, of a link in WhatsApp: "the mini image is the logo, of the app, and then the text is relatable to whatever is being
// shared"
test('a link to the site shows the logo: square, for the small square a chat has for it, and light enough for a message', () => {
  const b = readFileSync(join(soon, 'link-v1.png'));
  assert.equal(b.toString('latin1', 1, 4), 'PNG');
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [600, 600]);
  assert.ok(b.length < 300 * 1024);
  for (const dir of [soon, sale]) for (const file of pagesOf(dir)) assert.match(read(dir, file), /<meta property="og:image:width" content="600">\n<meta property="og:image:height" content="600">\n<meta property="og:image:alt" content="[^"]+">\n<meta name="twitter:card" content="summary">/, file);
});

test('a match’s link says what it is: one being played that it can be followed, and never the score, and one that is over who won', () => {
  const [match] = dayOfMatches();
  const over = said(match, false);
  assert.match(over.title, /^(Morag & Ewan|Priya & Callum) won \d+–\d+/);
  assert.match(over.about, /^Morag & Ewan v Priya & Callum, [A-Z][a-z]+day \d+ December\. See how it was won, game by game\.$/);
  const live = said({ ...match, won: match.won.slice(0, 20), when: match.when.slice(0, 20) }, true);
  assert.deepEqual(live, { title: 'Morag & Ewan v Priya & Callum, live', about: 'Follow every point in your browser. No app needed.' });
  assert.doesNotMatch(live.title + live.about, /\d/, 'a chat keeps what it was sent: a score would be wrong by the next game');
  const page = shell({ own: true, follow: true, ...live });
  assert.ok(page.includes('<meta property="og:title" content="Morag &amp; Ewan v Priya &amp; Callum, live">') && page.includes('<meta property="og:description" content="Follow every point in your browser. No app needed.">'));
});

test('what a script calls the four names set two and two is nobody else’s name: the page’s own two columns once laid the table out in theirs, half its figures out of sight', () => {
  const called = /document\.querySelectorAll\('\.four'\)[\s\S]{0,120}?classList\.remove\('([\w-]+)'\)[\s\S]{0,40}?classList\.toggle\('([\w-]+)'/.exec(readFileSync(join(web, 'site', 'match.js'), 'utf8'));
  assert.ok(called && called[1] === called[2], 'match.js takes the class off before it measures, then puts the same one on');
  const css = ['style.css', 'first.css'].map((f) => readFileSync(join(web, 'site', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')).join('\n');
  const uses = [...css.matchAll(new RegExp(`[^\\s,{}>+~]*\\.${called[1]}(?![\\w-])`, 'g'))].map(([selector]) => selector);
  assert.ok(uses.length > 0, 'style.css says how they are laid out');
  assert.deepEqual(uses.filter((selector) => !selector.startsWith('.four.')), [], 'and says it of the four names alone');
});

test('an iPhone that stops at iOS 16 has no light-dark(): the page’s colours are said once more the older way, the same ones, for it alone', () => {
  const written = /:root\{([^}]*)\}/.exec(readFileSync(join(web, 'site', 'style.css'), 'utf8'))[1];
  const [, light, dark] = /@supports not \(color:light-dark\(#000,#fff\)\)\{:root\{([^}]*)\}@media\(prefers-color-scheme:dark\)\{:root\{([^}]*)\}\}\}\s*$/.exec(read(soon, 'style.css')) || [];
  assert.ok(light && dark, 'last in the page’s own style');
  const names = [...written.matchAll(/(--[\w-]+):light-dark\(/g)].map(([, name]) => name);
  assert.ok(names.length > 12 && names.includes('--card') && names.includes('--ink'));
  const as = (said) => Object.fromEntries(said.split(/;(?=--)/).map((one) => [one.slice(0, one.indexOf(':')), one.slice(one.indexOf(':') + 1)]));
  const [day, night] = [as(light), as(dark)];
  assert.deepEqual([Object.keys(day), Object.keys(night)], [names, names], 'every colour that has two');
  for (const name of names) assert.ok(written.includes(`${name}:light-dark(${day[name]},${night[name]})`), `${name} as it is written`);
  assert.ok(!/(^|[;{])(color|background|border(-color)?|fill|stroke):[^;}]*light-dark\(/.test(readFileSync(join(web, 'site', 'style.css'), 'utf8').replace(written, '')), 'and no other rule takes a colour from light-dark() itself');
});

test('whoever hears a match’s calls has every recording they may need, and no others are sent', () => {
  const sent = readdirSync(join(web, 'public', 'voice')).map((f) => f.replace(/\.mp3$/, ''));
  assert.deepEqual(sent.sort(), [...CALLED].sort(), 'node tools/voice.mjs');
  const heard = new Set();
  const formats = [{}, { sets: 3 }, { sets: 1, games: 6 }, { sets: 1, games: 8 }, { sets: 1, games: 0 }, { sets: 3, games: 4 }, { deciding: true }, { sets: 5 }];
  for (let i = 0; i < 48; i++) {
    const m = playedOut({ at: '2026-12-20T10:00:00.000Z', players: i % 3 ? [['Morag', ''], ['Ewan', '']] : [['', ''], ['', '']], seed: 5 + i * 11, edge: [0, 0.1, -0.1, 0.25][i % 4], final: i % 2 ? 'tiebreak' : 'set', format: formats[i % 8], shots: true, faults: true });
    for (let n = 0; n <= m.won.length; n++) {
      const cut = (x) => (x ? x.slice(0, n) : x);
      const at = { ...m, won: cut(m.won), when: cut(m.when), faults: cut(m.faults), shots: cut(m.shots), order: '', at: n ? m.when[n - 1] : m.at };
      const said = called(at);
      assert.equal(!said.length, !n, `match ${i}: something is said of point ${n}`);
      said.forEach((id) => heard.add(id));
      if (n && n < m.won.length && n % 7 === 0) for (const by of [null, 0, 1]) called(endMatch(at, at.at, by).match).forEach((id) => heard.add(id));
    }
  }
  assert.ok(heard.size > 80, `${heard.size} heard`);
  assert.deepEqual([...heard].filter((id) => !sent.includes(id)), []);
});
