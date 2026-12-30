/* The site's language, on every page, before anything is drawn (Francisco, 29 December 2026: "Have the site languages available and
   presented like the tennis broker"). The Tennis Broker's public/language.js, for this site:

   1. It says which language this visitor reads (window.umpireLanguage.want): the one chosen with the flag, kept in this browser, else the
      one this tab has been reading, else the browser's own, else English. ?lang= asks for one.
   2. It sends them to the page in that language where there is one (shared/decide.js). Your matches, your players and a match's link keep
      one address, and put the words in as they open (tongue.js); until they have, nothing of the English is shown.
   3. It draws the switch in the bar, before the account: the flag of the language being read, in the same glass; a tap opens the
      languages, each by its own name. A page in English alone (the Terms) says so in the visitor's. */
import { brokerIn, CHROME, LANGS } from '../shared/chrome.js';
import { decide, takenAlong } from '../shared/decide.js';
import './light.js';

const KEY = 'umpire:siteLanguage';
const NAMES = { en: 'English', 'pt-BR': 'Português (Brasil)', es: 'Español' };
/* Each language's flag, round, as its own drawing (emoji flags don't show on every computer): the United Kingdom's for the site's British
   English, Brazil's, Spain's. n keeps ids apart where a flag is drawn twice. */
const round = (n, inside) => `<clipPath id="lf-c${n}"><circle cx="30" cy="15" r="15"/></clipPath>${inside[0]}<g clip-path="url(#lf-c${n})">${inside[1]}</g>`;
const FLAGS = {
  en: (n) => round(n, [`<clipPath id="lf-t${n}"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z"/></clipPath>`, `<path d="M0,0 v30 h60 v-30 z" fill="#012169"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFFFFF" stroke-width="6"/><path d="M0,0 L60,30 M60,0 L0,30" clip-path="url(#lf-t${n})" stroke="#C8102E" stroke-width="4"/><path d="M30,0 v30 M0,15 h60" stroke="#FFFFFF" stroke-width="10"/><path d="M30,0 v30 M0,15 h60" stroke="#C8102E" stroke-width="6"/>`]),
  'pt-BR': (n) => round(n, [`<clipPath id="lf-d${n}"><circle cx="30" cy="15" r="6.1"/></clipPath>`, `<rect x="15" width="30" height="30" fill="#009739"/><path d="M30,4.6 L43.4,15 L30,25.4 L16.6,15 z" fill="#FEDD00"/><circle cx="30" cy="15" r="6.1" fill="#012169"/><path d="M22.6,13.2 C27.2,11.9 33.2,13.4 37.2,17.6" clip-path="url(#lf-d${n})" fill="none" stroke="#FFFFFF" stroke-width="1.5"/>`]),
  es: (n) => round(n, ['', '<rect x="15" width="30" height="30" fill="#AA151B"/><rect x="15" y="7.5" width="30" height="15" fill="#F1BF00"/>']),
};
let drawn = 0;
const flag = (lang) => `<svg class="lang-flag" viewBox="15 0 30 30" aria-hidden="true" focusable="false">${FLAGS[lang](++drawn)}<circle cx="30" cy="15" r="14.5" fill="none" stroke="rgba(15,21,18,0.16)" stroke-width="1"/></svg>`;
const TICK = '<svg class="lang-tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

const root = document.documentElement;
const read = (store) => { try { return window[store].getItem(KEY) || ''; } catch { return ''; } };
const write = (store, value) => { try { window[store].setItem(KEY, value); } catch { /* it lasts for this page */ } };
const page = root.dataset.language || '';
const asked = new URLSearchParams(location.search).get('lang') || '';
// named in full for a search engine; followed here on this site's own address
const alternates = Object.fromEntries([...document.querySelectorAll('link[rel="alternate"][hreflang]')].filter((l) => LANGS.includes(l.hreflang)).map((l) => [l.hreflang, new URL(l.href).pathname]));
const tags = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
const d = decide({ page, alternates, asked, chosen: read('localStorage'), tab: read('sessionStorage'), tags, offered: LANGS });
const words = CHROME[d.current];

// An address with what this one carries after it, but for ?lang=, which it answers.
function carried(address) {
  const q = new URLSearchParams(location.search);
  q.delete('lang');
  return `${address}${q.size ? `?${q}` : ''}${location.hash}`;
}
// Nothing in English is shown on the way, and it comes back if the other never arrives.
const show = () => { root.style.visibility = ''; };
if (d.go || (!page && d.want !== 'en')) { root.style.visibility = 'hidden'; setTimeout(show, 3000); }
if (d.go) location.replace(carried(d.go));
if (page && d.family) write('sessionStorage', page);
else if (LANGS.includes(asked)) write('sessionStorage', asked);
window.umpireLanguage = { want: d.want, current: d.current, show };
// As the link is touched, or its menu opened from the keyboard, so that opening it in a new tab goes there too.
for (const touched of ['pointerdown', 'contextmenu', 'click']) {
  document.addEventListener(touched, (e) => {
    const a = e.target.closest?.(`a[href^="${brokerIn('en')}"]`);
    if (a) a.href = takenAlong(a.href, { current: d.current, tags, offered: LANGS });
  }, true);
}

function choose(lang) {
  write('localStorage', lang);
  write('sessionStorage', lang);
  const there = carried(d.family && alternates[lang] ? alternates[lang] : location.pathname);
  if (d.family && alternates[lang] && lang !== page) location.assign(there);
  else if (asked) location.replace(there);
  else location.reload();
}

function build(slot) {
  const button = document.createElement('button');
  Object.assign(button, { type: 'button', className: 'lang-button', innerHTML: flag(d.current) });
  const menu = document.createElement('ul');
  Object.assign(menu, { className: 'lang-menu', id: 'lang-menu', hidden: true });
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', words.language);
  for (const [k, v] of [['aria-haspopup', 'menu'], ['aria-expanded', 'false'], ['aria-controls', 'lang-menu'], ['aria-label', `${words.language}: ${NAMES[d.current]}`]]) button.setAttribute(k, v);
  const close = (back) => { if (menu.hidden) return; menu.hidden = true; button.setAttribute('aria-expanded', 'false'); if (back) button.focus(); };
  for (const lang of LANGS) {
    const li = document.createElement('li');
    li.setAttribute('role', 'none');
    const a = document.createElement('a');
    a.setAttribute('role', 'menuitemradio');
    a.setAttribute('aria-checked', String(lang === d.current));
    a.lang = lang;
    a.hreflang = lang;
    a.href = carried(d.family && alternates[lang] ? alternates[lang] : location.pathname);
    a.innerHTML = `${flag(lang)}<span>${NAMES[lang]}</span>${lang === d.current ? TICK : ''}`;
    a.addEventListener('click', (e) => { e.preventDefault(); if (lang === d.current) close(true); else choose(lang); });
    li.append(a);
    menu.append(li);
  }
  const all = [...menu.querySelectorAll('a')];
  button.addEventListener('click', () => {
    if (!menu.hidden) { close(true); return; }
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    menu.querySelector('[aria-checked="true"]').focus();
  });
  slot.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { close(true); return; }
    if (menu.hidden || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const at = all.indexOf(document.activeElement);
    all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus();
  });
  document.addEventListener('click', (e) => { if (!slot.contains(e.target)) close(false); });
  slot.addEventListener('focusout', (e) => { if (e.relatedTarget && !slot.contains(e.relatedTarget)) close(false); });
  slot.replaceChildren(button, menu);
}
function start() {
  document.querySelectorAll('[data-language-switch]').forEach(build);
  const title = document.querySelector('main h1 + .when') || document.querySelector('main h1');
  if (!d.note || !title) return;
  const note = document.createElement('p');
  Object.assign(note, { className: 'language-note', lang: d.want, textContent: CHROME[d.want].inEnglish });
  title.after(note);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
