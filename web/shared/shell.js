/* Every page's frame: its head, the bar and the foot. Written by build.mjs into each page, and by the link's function into the page a
   match's link opens, whose name and preview are that match's. */
import { NAME, PROMISE } from './site.js';

export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CHAIR = '<svg viewBox="0 0 1024 1024" aria-hidden="true"><rect width="1024" height="1024" fill="#D7F24A"/><path transform="translate(-17 0)" d="M290 150V868M290 424H600M290 286H560V424M600 424L768 868M290 606H669M290 756H726" stroke="#0F1512" stroke-width="48" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

/* title: the page's own, or null for the first page. index: whether search engines may list it: never somebody's matches. */
export function shell({ title = null, about = PROMISE, main = '<div class="wait"></div>', index = false, script = true }) {
  const name = title ? `${title} – ${NAME}` : `${NAME}: ${PROMISE}`;
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(name)}</title>
<meta name="description" content="${esc(about)}">
${index ? '' : '<meta name="robots" content="noindex">\n'}<meta property="og:site_name" content="${esc(NAME)}">
<meta property="og:title" content="${esc(title || NAME)}">
<meta property="og:description" content="${esc(about)}">
<meta property="og:type" content="website">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#F7F7F3">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0F1512">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon.png">
<link rel="stylesheet" href="/style.css">
${script ? '<script src="/app.js" defer></script>\n' : ''}</head>
<body>
<a class="skip" href="#page">Skip to the content</a>
<div class="whole">
<div class="ground"></div>
<header id="top"><div class="wrap">
<a class="brand" href="/" aria-label="${esc(NAME)}">${CHAIR}<span>${esc(NAME)}</span></a>
<nav id="nav" aria-label="Your matches" hidden><a href="/matches">Matches</a><a href="/players">Players</a></nav>
<button id="account" class="plain" style="margin-left:auto" hidden></button>
</div></header>
<main class="wrap" id="page">${main}</main>
<footer><div class="wrap"><span>© 2026 Francisco Gozalo</span><a href="/help">Help</a><a href="/contact">Contact Us</a><a href="/accessibility">Accessibility</a><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Service</a></div></footer>
</div>
<dialog id="box"></dialog>
<div class="toast" id="toast" role="status"></div>
</body>
</html>
`;
}
