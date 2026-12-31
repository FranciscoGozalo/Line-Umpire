/* Every page's frame: its head, the bar and the foot. Written by build.mjs into each page, and by the link's function into the page a
   match's link opens, whose name and preview are that match's.

   The bar stays at the top as a page scrolls, frosted once anything is under it (site/app.js says when). No page reads the screen's top
   inset: in a browser it is 0, except on iPhone Duo open and upright, where it comes and goes as Safari's own bar does, and a bar padded by
   it would change height as the page is scrolled. Skip to the content is the first thing Tab reaches, seen only then. */
import { CHROME, TAGS, LANGS, WRITTEN, brokerIn, pathIn } from './chrome.js';
import { BROKER, NAME, SITE } from './site.js';
import { APP_STORE } from './store.js';

export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CHAIR = '<svg viewBox="0 0 1024 1024" aria-hidden="true"><rect width="1024" height="1024" fill="#D7F24A"/><path transform="translate(-17 0)" d="M290 150V868M290 424H600M290 286H560V424M600 424L768 868M290 606H669M290 756H726" stroke="#0F1512" stroke-width="48" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
const PERSON = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.925 20.056a6 6 0 0 0-11.851.001"/><circle cx="12" cy="11" r="4"/><circle cx="12" cy="12" r="10"/></svg>';
const named = (words) => words.replaceAll('{NAME}', esc(NAME));
/* The bar's and the foot's words in a language (shared/chrome.js): written into a page by the build, and by site/app.js into the pages
   that keep one address in every language. The flag's place is filled by /language.js; the account is the same button signed in or
   out, as The Tennis Broker's is, and your matches' tabs are there once you're signed in. */
export const tabsIn = (lang) => `<a href="/matches">${CHROME[lang].matches}</a><a href="/players">${CHROME[lang].players}</a>`;
export const accountIn = (lang) => `${PERSON}<span class="account-word">${CHROME[lang].account}</span>`;
export const footIn = (lang, store = APP_STORE) => {
  const c = CHROME[lang];
  const [help, contact, accessibility, privacy, terms] = c.foot.map(([to, words]) => `<a href="${pathIn(lang, to)}">${words}</a>`);
  const dot = '<span class="dot-of" aria-hidden="true"> · </span>';
  const of = '<span class="dot-in" aria-hidden="true"> · </span>';
  return `<nav aria-label="${named(c.about)}"><span class="pair-of">${help}${of}${contact}</span>${dot}<span class="pair-of">${accessibility}</span>${dot}<span class="pair-of">${privacy}${of}${terms}</span></nav>
<p class="also">${c.also.replace('{BROKER}', `<a href="${brokerIn(lang)}">${esc(BROKER.name)}</a>`)}</p>
<p class="credit">${c.credit(store)}</p>
<p class="credit">© 2026 Francisco Gozalo</p>`;
};

/* lang: the language it is written in; own: it puts its own words in, in whichever the reader has (your matches, a match's link).
   title: the page's own, or null for the first page. index: whether search engines may list it: never somebody's matches. path: its own
   address, for those listed. first: the first page, which has a look and a script of its own and runs edge to edge. store: where the
   app is sold, as the site was built (shared/store.js unless a test builds with another). follow: a match's link, which may be to one being
   played (site/live.css). */
export function shell({ lang = 'en', own = false, title = null, about = null, main = '<div class="wait"></div>', index = false, script = true, path = null, first = false, follow = false, store = APP_STORE }) {
  const c = CHROME[lang];
  const name = title ? `${title} – ${NAME}` : `${NAME}: ${c.promise}`;
  const at = path == null ? null : `${SITE}${pathIn(lang, path)}`;
  // the same page in each language, named for the reader's browser and for search engines alike
  const others = path != null && WRITTEN.includes(path) ? [...LANGS.map((l) => [l, l]), ['x-default', 'en']].map(([code, l]) => `<link rel="alternate" hreflang="${code}" href="${SITE}${pathIn(l, path)}">\n`).join('') : '';
  // the logo, which a chat shows whole in its small square, where a wide picture lost its words (Francisco, 31 December 2026); a new one takes a
  // new name, since chat apps keep the old one for a link they've seen
  const picture = `${SITE}/link-v1.png`;
  return `<!DOCTYPE html>
<html lang="${TAGS[lang]}" data-language="${own ? '' : lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(name)}</title>
<meta name="description" content="${esc(about || c.promise)}">
${others}${index ? '' : '<meta name="robots" content="noindex">\n'}${index && at ? `<link rel="canonical" href="${esc(at)}">\n<meta property="og:url" content="${esc(at)}">\n` : ''}<meta property="og:site_name" content="${esc(NAME)}">
<meta property="og:title" content="${esc(title || NAME)}">
<meta property="og:description" content="${esc(about || c.promise)}">
<meta property="og:type" content="website">
<meta property="og:image" content="${picture}">
<meta property="og:image:width" content="600">
<meta property="og:image:height" content="600">
<meta property="og:image:alt" content="${esc(NAME)}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#F7F7F3">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0F1512">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon.png">
<link rel="stylesheet" href="/style.css">
<script src="/language.js"></script>
${first ? '<link rel="stylesheet" href="/first.css">\n' : ''}${follow ? '<link rel="stylesheet" href="/live.css">\n' : ''}${script ? '<script src="/app.js" defer></script>\n' : ''}${first ? '<script src="/first.js" defer></script>\n' : ''}</head>
<body>
<a class="skip" href="#page">${c.skip}</a>
<div class="whole">
<div class="ground"><b></b><b></b><b></b><i></i><i></i></div>
<header id="top"><div class="wrap">
<a class="brand" href="${pathIn(lang, '/')}" aria-label="${esc(NAME)}">${CHAIR}<span>${esc(NAME)}</span></a>
<nav id="nav" aria-label="${c.yours}" hidden>${tabsIn(lang)}</nav>
<div class="top-actions"><span data-language-switch></span><button id="account" class="account" type="button" aria-label="${c.account}">${accountIn(lang)}</button></div>
</div></header>
<main class="${first ? 'bare' : 'wrap'}" id="page" tabindex="-1">${main}</main>
<footer><div class="wrap">
${footIn(lang, store)}
</div></footer>
</div>
<dialog id="box"></dialog>
<div class="toast" id="toast" role="status"></div>
</body>
</html>
`;
}
