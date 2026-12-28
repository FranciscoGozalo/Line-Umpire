/* Every page's frame: its head, the bar and the foot. Written by build.mjs into each page, and by the link's function into the page a
   match's link opens, whose name and preview are that match's.

   The bar stays at the top as a page scrolls, frosted once anything is under it (site/app.js says when). No page reads the screen's top
   inset: in a browser it is 0, except on iPhone Duo open and upright, where it comes and goes as Safari's own bar does, and a bar padded by
   it would change height as the page is scrolled. Skip to the content is the first thing Tab reaches, seen only then. */
import { BROKER, NAME, PROMISE, SITE } from './site.js';
import { APP_STORE } from './store.js';

export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CHAIR = '<svg viewBox="0 0 1024 1024" aria-hidden="true"><rect width="1024" height="1024" fill="#D7F24A"/><path transform="translate(-17 0)" d="M290 150V868M290 424H600M290 286H560V424M600 424L768 868M290 606H669M290 756H726" stroke="#0F1512" stroke-width="48" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
// Apple's own line for its names, wherever they are used; its logo only once its badge, which carries it, is shown
export const credit = (store = APP_STORE) => `Apple, ${store ? 'the Apple logo, ' : ''}Apple Intelligence, Apple&nbsp;Watch, Face&nbsp;ID, iCloud, iPhone, iPhone&nbsp;Duo, Touch&nbsp;ID and VoiceOver are trademarks of Apple Inc., registered in the U.S. and other countries and regions. App&nbsp;Store is a service mark of Apple Inc.`;
export const FOOT = [['/help', 'Help'], ['/contact', 'Contact Us'], ['/accessibility', 'Accessibility'], ['/privacy', 'Privacy Policy'], ['/terms', 'Terms of Service']];

/* title: the page's own, or null for the first page. index: whether search engines may list it: never somebody's matches. path: its own
   address, for those listed. first: the first page, which has a look and a script of its own and runs edge to edge. store: where the
   app is sold, as the site was built (shared/store.js unless a test builds with another). */
export function shell({ title = null, about = PROMISE, main = '<div class="wait"></div>', index = false, script = true, path = null, first = false, store = APP_STORE }) {
  const name = title ? `${title} – ${NAME}` : `${NAME}: ${PROMISE}`;
  const at = path == null ? null : `${SITE}${path}`;
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(name)}</title>
<meta name="description" content="${esc(about)}">
${index ? '' : '<meta name="robots" content="noindex">\n'}${index && at ? `<link rel="canonical" href="${esc(at)}">\n<meta property="og:url" content="${esc(at)}">\n` : ''}<meta property="og:site_name" content="${esc(NAME)}">
<meta property="og:title" content="${esc(title || NAME)}">
<meta property="og:description" content="${esc(about)}">
<meta property="og:type" content="website">
<meta property="og:image" content="${SITE}/og-v2.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(`${NAME}. ${PROMISE}`)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#F7F7F3">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0F1512">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon.png">
<link rel="stylesheet" href="/style.css">
${first ? '<link rel="stylesheet" href="/first.css">\n' : ''}${script ? '<script src="/app.js" defer></script>\n' : ''}${first ? '<script src="/first.js" defer></script>\n' : ''}</head>
<body>
<a class="skip" href="#page">Skip to the content</a>
<div class="whole">
<div class="ground"><b></b><b></b><b></b><i></i><i></i></div>
<header id="top"><div class="wrap">
<a class="brand" href="/" aria-label="${esc(NAME)}">${CHAIR}<span>${esc(NAME)}</span></a>
<nav id="nav" aria-label="Your matches" hidden><a href="/matches">Matches</a><a href="/players">Players</a></nav>
<button id="account" class="plain" style="margin-left:auto" hidden></button>
</div></header>
<main class="${first ? 'bare' : 'wrap'}" id="page" tabindex="-1">${main}</main>
<footer><div class="wrap">
<nav aria-label="About ${esc(NAME)}">${FOOT.map(([to, words]) => `<a href="${to}">${words}</a>`).join('')}</nav>
<p class="also">From the same developer: <a href="${BROKER.site}">${esc(BROKER.name)}</a>. ${esc(BROKER.promise)}</p>
<p>© 2026 Francisco Gozalo</p>
<p class="credit">${credit(store)}</p>
</div></footer>
</div>
<dialog id="box"></dialog>
<div class="toast" id="toast" role="status"></div>
</body>
</html>
`;
}
