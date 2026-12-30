/* The website, into dist/: every page in the one frame (shared/shell.js), the first page with its pictures and its way to the App Store
   filled in, the script that draws your matches, and what they are drawn with. node build.mjs.

   Two settings from outside, for the tests alone: OUT, another folder to build into, and APP_STORE, an address to build with in place of
   shared/store.js's. */
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { pastMatches } from '../src/core/sample.js';
import { CHROME, LANGS, PATHS, linksIn } from './shared/chrome.js';
import { esc, shell } from './shared/shell.js';
import { APP_ID, NAME, SITE } from './shared/site.js';
import { APP_STORE } from './shared/store.js';
import { eachUnit } from './shared/units.js';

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

/* <pic kind name alt [scheme] [one] [eager]>: a device with the app's screen inside (public/site, made by tools/pictures.mjs and films.mjs).
   iPhone and iPhone Duo follow the reader's appearance, light or dark, unless the page asks for one or the screen is the same in both (one);
   Apple Watch's screen is black either way, and what a match makes (made; tools/made.mjs) is what it is. */
function pictures(html, lang = 'en') {
  return html.replace(/<pic\s+([^>]*?)>/g, (whole, said) => {
    const a = Object.fromEntries([...said.matchAll(/([a-z]+)(?:="([^"]*)")?/g)].map((m) => [m[1], m[2] ?? true]));
    const stem = ['watch', 'iphone', 'made'].includes(a.kind) ? `${a.kind}-${a.name}` : a.name;
    const both = !a.one && !['watch', 'made'].includes(a.kind);
    // a language's own picture where it has one (The Tennis Broker's, which is in the three)
    const own = lang !== 'en' && existsSync(here(`public/site${PATHS[lang]}/${stem}${both ? '-light' : ''}.webp`)) ? PATHS[lang] : '';
    const file = (scheme) => `site${own}/${stem}${both ? `-${scheme}` : ''}.webp`;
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

/* The way to the App Store (shared/store.js): words until the app is on sale, then Apple's own badge in the page's language, unaltered. */
const badge = (lang) => `app-store-badge${PATHS[lang].replace('/', '-')}.svg`;
const storeIn = (lang) => (store
  ? `<p class="store"><a class="badge" href="${esc(store)}"><img src="/${badge(lang)}" alt="${CHROME[lang].badge}" width="${lang === 'en' ? 120 : badgeWide(lang)}" height="40"></a></p>`
  : `<p class="store soon">${CHROME[lang].soon}</p>`);
// each language's badge has a width of its own, forty high
const badgeWide = (lang) => { const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(readFileSync(here(`public/${badge(lang)}`), 'utf8')); return Math.round((40 * w) / h); };

/* Every page to read, in each language: at the top in English, and in a language's own folder in it (/pt-br/help). The first page is
   written once, and its words looked up piece by piece in words/first.<language>.json (shared/units.js); the others are written out whole
   in pages/<language>/, so that each reads as it would have been written. A piece without its words, or a page without its translation,
   stops the build. The Terms are in English alone, which each says to a reader of another. */
const without = (html) => html.replace(/<!--[\s\S]*?-->\s*/g, '');
const words = (name, lang = 'en') => without(readFileSync(here(`pages/${lang === 'en' ? '' : `${lang}/`}${name}.html`), 'utf8')).replaceAll('{NAME}', NAME);
const page = (name, frame, folder = '') => writeFileSync(out(`${folder}${name}.html`), shell({ store, ...frame }));
const SAID = {
  en: {
    first: `Play the point, touch your Apple Watch, and iPhone calls the score, the way a chair umpire does. ${NAME}, for iPhone and Apple Watch.`,
    help: ['Help', `Answers about your matches and your account in ${NAME}.`], contact: ['Contact Us', 'Write to us, and we’ll reply by email.'], privacy: ['Privacy Policy', `What ${NAME} keeps, where, and for how long.`],
    accessibility: ['Accessibility', `What ${NAME} supports on iPhone and Apple Watch.`], thanks: ['Message Sent'], 404: ['Page Not Found'],
  },
  'pt-BR': {
    first: `Jogue o ponto, toque no Apple Watch, e o iPhone anuncia o placar, como faz um juiz de cadeira. ${NAME}, para iPhone e Apple Watch.`,
    help: ['Ajuda', `Respostas sobre suas partidas e sua conta no ${NAME}.`], contact: ['Fale conosco', 'Escreva para a gente, e respondemos por e-mail.'], privacy: ['Política de privacidade', `O que o ${NAME} guarda, onde e por quanto tempo.`],
    accessibility: ['Acessibilidade', `O que o ${NAME} oferece no iPhone e no Apple Watch.`], thanks: ['Mensagem enviada'], 404: ['Página não encontrada'],
  },
  es: {
    first: `Juega el punto, toca el Apple Watch, y el iPhone canta el marcador, como un juez de silla. ${NAME}, para iPhone y Apple Watch.`,
    help: ['Ayuda', `Respuestas sobre tus partidos y tu cuenta en ${NAME}.`], contact: ['Contactar con nosotros', 'Escríbenos y te respondemos por correo electrónico.'], privacy: ['Política de privacidad', `Qué guarda ${NAME}, dónde y durante cuánto tiempo.`],
    accessibility: ['Accesibilidad', `Lo que ofrece ${NAME} en el iPhone y el Apple Watch.`], thanks: ['Mensaje enviado'], 404: ['Página no encontrada'],
  },
};
const LISTED = ['help', 'contact', 'privacy', 'accessibility'];

/* The first page's match, invented: the one its reel, its picture and its report tell (tools/films.mjs, tools/made.mjs), from a set down with
   three match points saved. What the script draws of it (site/app.js) stands in the page as it is built, in the page's language: the match
   followed live as the script begins it, and its card. So neither is an empty place before the script is here, or without it. */
const sample = pastMatches()[0];
async function drawnIn(lang) {
  const { outputFiles: [made] } = await build({
    stdin: { contents: "export { FROM, boardOf, cardOf } from './site/match.js';", resolveDir: here('.').pathname }, bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'warning',
    banner: { js: `const document = { documentElement: { dataset: { language: '${lang}' } } };` }, // the language a page says it is in (site/tongue.js)
  });
  const { FROM, boardOf, cardOf } = await import(`data:text/javascript;base64,${Buffer.from(made.contents).toString('base64')}`);
  return { '{BOARD}': boardOf({ ...sample, won: sample.won.slice(0, sample.won.length - FROM) }, '', true), '{CARD}': cardOf(sample, 'h3') };
}
for (const lang of LANGS) {
  const folder = `${PATHS[lang].slice(1)}${lang === 'en' ? '' : '/'}`;
  if (folder) mkdirSync(out(folder), { recursive: true });
  let main = without(readFileSync(here('pages/first.html'), 'utf8'));
  if (lang !== 'en') {
    const own = JSON.parse(readFileSync(here(`words/first.${lang}.json`), 'utf8'));
    main = linksIn(lang, eachUnit(main, (said) => { if (!own[said]) throw new Error(`words/first.${lang}.json has no words for: ${said}`); return own[said]; }));
  }
  for (const [place, html] of Object.entries(await drawnIn(lang))) main = main.replace(place, () => html);
  const first = icons(pictures(main.replaceAll('{NAME}', NAME).replaceAll('{STORE}', storeIn(lang)), lang));
  if (/\{[A-Z]+\}|<(pic|icon)\b/.test(first)) throw new Error(`The first page (${lang}) has something left to fill in`);
  page('index', { lang, main: first, index: true, path: '/', first: true, about: SAID[lang].first }, folder);
  for (const name of LISTED) { const [title, about] = SAID[lang][name]; page(name, { lang, title, about, main: linksIn(lang, words(name, lang)), index: true, path: `/${name}` }, folder); }
  for (const name of ['thanks', '404']) page(name, { lang, title: SAID[lang][name][0], main: linksIn(lang, words(name, lang)), path: `/${name}` }, folder);
}
page('terms', { title: 'Terms of Service', about: `What you agree to when you use ${NAME}.`, main: words('terms'), index: true, path: '/terms' });
page('app', { own: true, title: 'Your Matches', about: 'Every match you’ve scored, point by point.' });

const browsers = ['safari16', 'chrome110', 'firefox115'];
await build({
  entryPoints: [here('site/app.js').pathname], outfile: out('app.js').pathname, bundle: true, minify: true, format: 'iife', target: browsers, legalComments: 'none', logLevel: 'warning',
  plugins: [{ name: 'sample', setup(b) { b.onResolve({ filter: /^\.\/sample\.json$/ }, () => ({ path: 'sample', namespace: 'sample' })); b.onLoad({ filter: /.*/, namespace: 'sample' }, () => ({ contents: JSON.stringify(sample), loader: 'json' })); } }],
});
for (const script of ['first', 'language']) await build({ entryPoints: [here(`site/${script}.js`).pathname], outfile: out(`${script}.js`).pathname, bundle: true, minify: true, format: 'iife', target: browsers, legalComments: 'none', logLevel: 'warning' });
// (live.css is written with its rules one inside another, which an iPhone that stops at iOS 16 can't read)
for (const sheet of ['style', 'first', 'live']) await build({ entryPoints: [here(`site/${sheet}.css`).pathname], outfile: out(`${sheet}.css`).pathname, minify: true, logLevel: 'warning', target: sheet === 'live' ? ['safari16', 'chrome111', 'firefox113'] : ['safari17.5', 'chrome123', 'firefox120'] });
/* An iPhone that stops at iOS 16 (8 and X) has no light-dark(), and without its colours what stands on a card is seen through: the
   languages' menu, a message, signing in. So they are said once more the older way, for those browsers alone, from the same line. */
const PAIR = /(--[\w-]+):light-dark\((rgba?\([^)]*\)|[^,()]+),(rgba?\([^)]*\)|[^,()]+)\)/g;
const [, colours] = /:root\{([^}]*)\}/.exec(readFileSync(here('site/style.css'), 'utf8'));
const pairs = [...colours.matchAll(PAIR)];
if (pairs.length !== colours.split('light-dark(').length - 1) throw new Error('A colour in site/style.css isn’t written as light-dark(one,other)');
const rootOf = (n) => `:root{${pairs.map((pair) => `${pair[1]}:${pair[n]}`).join(';')}}`;
appendFileSync(out('style.css'), `@supports not (color:light-dark(#000,#fff)){${rootOf(2)}@media(prefers-color-scheme:dark){${rootOf(3)}}}\n`);
cpSync(here('public/'), out(''), { recursive: true });
if (!store) for (const lang of LANGS) rmSync(out(badge(lang))); // Apple's badge is published only once there is somewhere for it to lead
cpSync(here('../assets/icon.svg'), out('icon.svg'));
cpSync(here('../assets/icon.png'), out('icon.png'));
// the app may use this address's passkeys
writeFileSync(out('.well-known/apple-app-site-association'), JSON.stringify({ webcredentials: { apps: [APP_ID] } }));
/* For search: the pages anyone may read, never somebody's matches or a match's link. */
// each at every address it has, naming the others as its own head does
const listed = ['/', ...LISTED.map((name) => `/${name}`)];
const at = (lang, path) => `${SITE}${PATHS[lang]}${path}`;
const others = (path) => LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${at(l, path)}"/>`).join('');
writeFileSync(out('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[...listed.flatMap((path) => LANGS.map((l) => `<url><loc>${at(l, path)}</loc>${others(path)}</url>`)), `<url><loc>${SITE}/terms</loc></url>`].join('\n')}\n</urlset>\n`);
writeFileSync(out('robots.txt'), `User-agent: *\nDisallow: /m/\nDisallow: /api/\nDisallow: /matches\nDisallow: /players\n\nSitemap: ${SITE}/sitemap.xml\n`);
const weigh = (dir) => readdirSync(dir, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? weigh(new URL(`${f.name}/`, dir)) : readFileSync(new URL(f.name, dir)).length), 0);
console.log(`${NAME}'s website: ${readdirSync(out('')).length} files at its top, ${Math.round(weigh(out('')) / 1024)} KB in all, its script ${Math.round(readFileSync(out('app.js')).length / 1024)} KB, in ${LANGS.length} languages`);
