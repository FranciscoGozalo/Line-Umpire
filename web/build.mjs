/* The website, into dist/: every page in the one frame (shared/shell.js), the first page with its pictures and its way to the App Store
   filled in, the script that draws your matches, and what they are drawn with. node build.mjs.

   Two settings from outside, for the tests alone: OUT, another folder to build into, and APP_STORE, an address to build with in place of
   shared/store.js's. */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { recordings } from '../src/core/calls.js';
import { playedOut } from '../src/core/sample.js';
import { esc, shell } from './shared/shell.js';
import { APP_ID, NAME, SITE } from './shared/site.js';
import { APP_STORE } from './shared/store.js';

const here = (path) => new URL(path, import.meta.url);
const into = process.env.OUT ? new URL(`${process.env.OUT.replace(/\/?$/, '/')}`, `file://${process.cwd()}/`) : here('dist/');
const out = (path) => new URL(path, into);
const store = process.env.APP_STORE ?? APP_STORE;
rmSync(out(''), { recursive: true, force: true });
mkdirSync(out('.well-known'), { recursive: true });

/* A picture's own size, read from the file, so a page keeps its room before the picture is here. */
function sizeOf(file) {
  const b = readFileSync(file);
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') throw new Error(`${file.pathname} is not a WebP picture`);
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  const bits = b.readUInt32LE(21); // VP8L
  return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
}

/* <pic kind name alt [scheme] [eager]>: a device with the app's screen inside (public/site, made by tools/pictures.mjs). iPhone and iPhone
   Duo follow the reader's appearance, light or dark, unless the page asks for one; Apple Watch's screen is black either way. */
function pictures(html) {
  return html.replace(/<pic\s+([^>]*?)>/g, (whole, said) => {
    const a = Object.fromEntries([...said.matchAll(/([a-z]+)(?:="([^"]*)")?/g)].map((m) => [m[1], m[2] ?? true]));
    const stem = a.kind === 'watch' ? `watch-${a.name}` : a.kind === 'iphone' ? `iphone-${a.name}` : a.name;
    const both = a.kind !== 'watch';
    const file = (scheme) => `site/${stem}${both ? `-${scheme}` : ''}.webp`;
    for (const scheme of both ? ['light', 'dark'] : ['']) if (!existsSync(here(`public/${file(scheme)}`))) throw new Error(`The first page asks for ${file(scheme)}, which tools/pictures.mjs hasn't made`);
    const [width, height] = sizeOf(here(`public/${file(a.scheme || 'light')}`));
    const img = (scheme) => `<img src="/${file(scheme)}" alt="${a.alt}" width="${width}" height="${height}"${a.eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
    if (!both || a.scheme) return img(a.scheme || 'light');
    return `<picture><source srcset="/${file('dark')}" media="(prefers-color-scheme: dark)">${img('light')}</picture>`;
  });
}

/* <icon name>: one of Lucide's (assets/lucide; ISC, its licence beside them and at /site/lucide-licence.txt), drawn into the page at 28
   points with strokes of 1.8, as the ones on The Tennis Broker's site are. The words beside it say what it means, so it's hidden from
   VoiceOver. */
const icons = (html) => html.replace(/<icon name="([a-z0-9-]+)">/g, (whole, name) => {
  const drawn = /<svg[^>]*>([\s\S]*?)<\/svg>/.exec(readFileSync(here(`assets/lucide/${name}.svg`), 'utf8'))[1];
  return `<svg class="icon" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawn.replace(/\s*\n\s*/g, '').replace(/ \/>/g, '/>')}</svg>`;
});

/* The way to the App Store (shared/store.js): words until the app is on sale, then Apple's own badge, unaltered. */
const STORE = store
  ? `<p class="store"><a class="badge" href="${esc(store)}"><img src="/app-store-badge.svg" alt="Download on the App Store" width="120" height="40"></a></p>`
  : '<p class="store soon">Coming soon to the App&nbsp;Store.</p>';

/* Hear a Call: five of the app's own recordings, joined into one (public/site/hear-a-call.mp3), with their words from the app's own list
   and the moment each begins. */
const said = recordings();
const CALLS = [['play_c', 0], ['score_fifteen_love', 2.54], ['score_deuce', 5.07], ['advantage_server', 6.48], ['match', 8.88]].map(([id, at]) => {
  if (!said.has(id)) throw new Error(`The app has no recording called ${id}`);
  return `<span data-at="${at}">“${esc(said.get(id))}”</span>`;
}).join(' ');

const words = (name) => readFileSync(here(`pages/${name}.html`), 'utf8').replace(/<!--[\s\S]*?-->\s*/g, '').replaceAll('{NAME}', NAME);
const page = (name, frame) => writeFileSync(out(`${name}.html`), shell({ store, ...frame }));
const first = icons(pictures(words('first').replaceAll('{STORE}', STORE).replaceAll('{CALLS}', CALLS)));
if (/\{[A-Z]+\}|<(pic|icon)\b/.test(first)) throw new Error('The first page has something left to fill in');
page('index', { main: first, index: true, path: '/', first: true, about: `${NAME} keeps the score of your tennis match with a tap on Apple Watch, and iPhone calls every point, the way a chair umpire does.` });
page('app', { title: 'Your Matches', about: 'Every match you’ve scored, point by point.' });
const LISTED = [
  ['help', 'Help', `Answers about your matches and your account in ${NAME}.`], ['contact', 'Contact Us', 'Write to us, and we’ll reply by email.'], ['privacy', 'Privacy Policy', `What ${NAME} keeps, where, and for how long.`],
  ['terms', 'Terms of Service', `What you agree to when you use ${NAME}.`], ['accessibility', 'Accessibility', `What ${NAME} supports on iPhone and Apple Watch.`],
];
for (const [name, title, about] of LISTED) page(name, { title, about, main: words(name), index: true, path: `/${name}` });
page('thanks', { title: 'Message Sent', main: words('thanks') });
page('404', { title: 'Page Not Found', main: words('404') });

/* The first page's match, invented. */
const sample = playedOut({ at: '2026-12-20T10:32:00.000Z', players: [['Morag', ''], ['Sam', '']], seed: 36, edge: 0.02, final: 'tiebreak', shots: true });
const browsers = ['safari16', 'chrome110', 'firefox115'];
await build({
  entryPoints: [here('site/app.js').pathname], outfile: out('app.js').pathname, bundle: true, minify: true, format: 'iife', target: browsers, legalComments: 'none', logLevel: 'warning',
  plugins: [{ name: 'sample', setup(b) { b.onResolve({ filter: /^\.\/sample\.json$/ }, () => ({ path: 'sample', namespace: 'sample' })); b.onLoad({ filter: /.*/, namespace: 'sample' }, () => ({ contents: JSON.stringify(sample), loader: 'json' })); } }],
});
await build({ entryPoints: [here('site/first.js').pathname], outfile: out('first.js').pathname, bundle: true, minify: true, format: 'iife', target: browsers, legalComments: 'none', logLevel: 'warning' });
for (const sheet of ['style', 'first']) await build({ entryPoints: [here(`site/${sheet}.css`).pathname], outfile: out(`${sheet}.css`).pathname, minify: true, logLevel: 'warning', target: ['safari17.5', 'chrome123', 'firefox120'] });
cpSync(here('public/'), out(''), { recursive: true });
if (!store) rmSync(out('app-store-badge.svg')); // Apple's badge is published only once there is somewhere for it to lead
cpSync(here('../assets/icon.svg'), out('icon.svg'));
cpSync(here('../assets/icon.png'), out('icon.png'));
// the app may use this address's passkeys
writeFileSync(out('.well-known/apple-app-site-association'), JSON.stringify({ webcredentials: { apps: [APP_ID] } }));
/* For search: the pages anyone may read, never somebody's matches or a match's link. */
const listed = ['/', ...LISTED.map(([name]) => `/${name}`)];
writeFileSync(out('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map((path) => `<url><loc>${SITE}${path}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(out('robots.txt'), `User-agent: *\nDisallow: /m/\nDisallow: /api/\nDisallow: /matches\nDisallow: /players\n\nSitemap: ${SITE}/sitemap.xml\n`);
const weigh = (dir) => readdirSync(dir, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? weigh(new URL(`${f.name}/`, dir)) : readFileSync(new URL(f.name, dir)).length), 0);
console.log(`${NAME}'s website: ${readdirSync(out('')).length} files at its top, ${Math.round(weigh(out('')) / 1024)} KB in all, its script ${Math.round(readFileSync(out('app.js')).length / 1024)} KB`);
