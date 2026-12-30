/* Umpire on the web: your matches, your players, and a match opened from somebody's link. One script draws them all, each at an
   address of its own; the first page and the words to read are pages already, and it only puts your matches' tabs in their bar. What it says
   is in the language being read (tongue.js t). */
import { hours } from '../../src/core/stats.js';
import { recordsOf } from '../../src/core/history.js';
import { LIVELY } from '../../src/core/wash.js';
import { finished, lasts, away, show } from './live.js';
import { playerOf, tallyOf } from '../../src/core/players.js';
import { CHROME, pathIn } from '../shared/chrome.js';
import { accountIn, esc, footIn, tabsIn } from '../shared/shell.js';
import { NAME } from '../shared/site.js';
import { seatsIn } from '../shared/turn.js';
import { FROM, addressOf, boardOf, cardOf, dated, day, drawFlow, drawLine, figuresOf, month, rowOf, said, toAnyone, wordsOf } from './match.js';
import { make, offered, use } from './passkeys.js';
import { LOCALE, lang, t } from './tongue.js';
import SAMPLE from './sample.json';

const $ = (id) => document.getElementById(id);
const page = $('page');
const wide = () => innerWidth >= 900;
const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5 7.5 12l7 7"/></svg>';
const LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 7.5 12 3.5l4 4M7 11H5.5v9h13v-9H17"/></svg>';

// whether to ask for matches as a page opens: the sign-in itself is a cookie this script can't read
const MARK = 'umpire:in';
const was = { get in() { try { return localStorage.getItem(MARK) === '1'; } catch { return false; } }, set in(v) { try { if (v) localStorage.setItem(MARK, '1'); else localStorage.removeItem(MARK); } catch { /* asked each time, then */ } } };

let me = null; // { name, matches }, or null signed out
let link = null; // { token, match, mark, live, name, has }: the link that is open
let draw = () => {};

/* ---------- the server ---------- */
class Trouble extends Error { constructor(status, words) { super(words); this.status = status; } }
async function ask(method, path, body) {
  let r;
  try { r = await fetch(`/api/${path}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); } catch { throw new Trouble(0, t('The server couldn’t be reached. Check your connection and try again.')); }
  const out = await r.json().catch(() => null);
  if (r.ok && out) return out;
  if (r.status === 401) { me = null; was.in = false; }
  throw new Trouble(r.status, r.status === 429 ? t('That was a lot at once. Wait a minute and try again.') : t((out && out.error) || 'Something went wrong on the server. Try again in a moment.'));
}
async function load() { const { name, matches } = await ask('GET', 'matches'); me = { name, matches }; was.in = true; }

/* ---------- pages ---------- */
const empty = (title, words, more = '') => `<div class="empty"><h1>${title}</h1><p>${words}</p>${more}</div>`;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const isIn = (m, name) => seatsIn(m).some((s) => (s.side || s.i) && s.name && same(s.name, name));

function matchesPage(address, search) {
  const against = search.get('with');
  const kind = search.get('kind');
  const all = me.matches;
  if (!all.length) { page.innerHTML = empty(t('No Matches Yet'), t('Score one with Umpire on Apple Watch. Signed in on iPhone, it comes here by itself.')); return; }
  const list = all.filter((m) => (!kind || m.setup.kind === kind) && (!against || isIn(m, against)));
  const chosen = address && all.find((m) => addressOf(m.id) === address);
  if (address && !chosen) { page.innerHTML = empty(t('This Match Isn’t Here'), t('It may have been deleted.'), `<a class="go" href="/matches">${t('Your Matches')}</a>`); return; }
  const at = chosen || list[0];
  const tally = tallyOf(list);
  const months = [...new Set(list.map((m) => m.id.slice(0, 7)))];
  const q = (k) => { const s = new URLSearchParams(); if (k) s.set('kind', k); return `/matches${s.size ? `?${s}` : ''}`; };
  const chip = (k, words) => `<a class="chip" href="${q(k)}"${(kind || '') === k ? ' aria-current="true"' : ''}>${words}</a>`;
  const both = all.some((m) => m.setup.kind === 'doubles') && all.some((m) => m.setup.kind === 'singles');
  page.className = `wrap${chosen ? ' open' : ''}`;
  page.innerHTML = `<div class="two"><div class="stack list">
      ${at === chosen && !wide() ? '<h2 class="h1">' : '<h1>'}${against ? t('With {name}', { name: esc(against) }) : t('Your Matches')}${at === chosen && !wide() ? '</h2>' : '</h1>'}
      <div class="panel tally num"><div><b>${tally.played}</b><span>${t('Played')}</span></div><div class="on"><b>${tally.won}</b><span>${t('Won')}</span></div><div><b>${hours(tally.minutes)}</b><span>${t('On court')}</span></div></div>
      ${against ? `<div class="chips"><a class="chip" href="/matches">${t('Everyone')}</a></div>` : both ? `<div class="chips">${chip('', t('All'))}${chip('singles', t('Singles'))}${chip('doubles', t('Doubles'))}</div>` : ''}
      ${months.map((mo) => `<div class="stack" style="gap:8px"><h2 class="sub">${month(`${mo}-15`)}</h2><ul class="panel">${list.filter((m) => m.id.startsWith(mo)).map((m) => rowOf(m, wide() && m === at)).join('')}</ul></div>`).join('')}
    </div>${at ? `<div class="stack detail"><div class="acts" style="justify-content:space-between;align-items:center"><a class="back phoneonly" href="/matches">${BACK}${t('Matches')}</a><p class="sub wideonly" style="padding-block:0">${day(at.id, true)}</p><button class="plain" data-share="${at.id}">${LINK}${t(at.link ? 'Shared' : 'Share Link')}</button></div><p class="sub phoneonly" style="padding-block:0">${day(at.id, true)}</p>
      ${cardOf(at)}${wordsOf(at)}${figuresOf(at)}
      <p class="foot">${t('Heart rate, calories and distance stay on your iPhone. They’re never sent here.')}</p>
      <button class="quiet" data-delete="${at.id}">${t(at.kept ? 'Remove Match' : 'Delete Match')}</button></div>` : ''}</div>`;
  if (at) drawFlow(at);
}

function playersPage() {
  const own = me.matches.map((m) => m.setup.players[0][0]).find(Boolean);
  const p = own && playerOf(me.matches, own);
  if (!p) { page.innerHTML = empty(t('No Players Yet'), t('Once you’ve named who’s playing in Umpire, how you’ve done against each of them is here.')); return; }
  const face = (o, what) => `<li><a class="face" href="/matches?with=${encodeURIComponent(o.name)}"><span class="disc" aria-hidden="true">${esc(o.name[0])}</span><span><b>${esc(o.name)}</b><small class="num">${what}</small></span><span class="n num" aria-label="${t('{won} won, {lost} lost', { won: o.won, lost: o.played - o.won })}">${o.won}–${o.played - o.won}</span></a></li>`;
  const records = recordsOf(me.matches, t);
  page.className = 'wrap open';
  page.innerHTML = `<div class="two even"><div class="stack">
      <section class="card"><h1>${esc(p.name)}</h1><p class="tale" style="margin-top:4px">${t('Matches won')}</p><div class="big num" style="margin-top:0"><span><b>${p.won}</b> <span style="color:#fff;letter-spacing:-.03em">${t('of {n}', { n: p.played })}</span></span></div>
      ${p.line.length > 1 ? `<div class="over"><b>${t('Points won on serve')}</b></div><div class="line" id="line"></div>` : ''}</section>
      ${p.rows.length ? `<h2 class="sub">${t('On serve, over them all')}</h2><div class="panel">${p.rows.map((r) => `<div class="kv num"><span>${esc(t(r.title))}</span><b>${esc(t(r.value))}</b></div>`).join('')}</div>` : ''}
    </div><div class="stack">
      ${p.opponents.length ? `<h2 class="sub">${t('Head to head')}</h2><ul class="panel">${p.opponents.map((o) => face(o, t('Last time {score}', { score: o.last.words }))).join('')}</ul>` : ''}
      ${p.partners.length ? `<h2 class="sub">${t('Playing with')}</h2><ul class="panel">${p.partners.map((o) => face(o, t(o.played === 1 ? '1 match together' : '{n} matches together', { n: o.played }))).join('')}</ul>` : ''}
      <p class="foot">${t('Won and lost. Choose somebody to see every match you’ve played with them.')}</p>
      ${records.length ? `<h2 class="sub">${t('Records')}</h2><ul class="panel">${records.map((r) => `<li><a class="kv num" href="/matches/${addressOf(r.match)}"><span>${esc(r.title)}<small>${esc(r.by)}, ${dated(r.match)}</small></span><b>${esc(t(r.value))}</b></a></li>`).join('')}</ul>` : ''}</div></div>`;
  if (p.line.length > 1) drawLine(p.line);
}

/* The light on the ground (style.css .ground b) is livelier while the page shows a match being played, as it is in the app: faster
   from wherever it is, never from the start again. */
function pace(lively) {
  try { for (const a of document.querySelector('.ground').getAnimations({ subtree: true })) if (/^wash-/.test(a.animationName)) a.updatePlaybackRate(lively ? LIVELY : 1); } catch { /* a browser from before this: the light stays calm */ }
}

function linkPage() {
  if (link.live) livePage();
  else if (!lasts(toAnyone(link.match), linkPage)) finished(overPage);
}
// it is among yours, as it is now: one kept before it was finished, or put right since, can be kept again
const has = (m) => !!me && me.matches.some((x) => x.id === m.id && !(x.kept && x.rev < m.rev));
function overPage() {
  pace(false);
  const m = toAnyone(link.match);
  const others = seatsIn(link.match).filter((s) => s.side || s.i);
  const one = others.length === 1;
  const button = (s) => `<button class="go" data-seat="${s.side}${s.i}">${one ? (s.name ? t('Yes, I’m {name}', { name: esc(s.name) }) : t('Yes, That Was Me')) : s.name ? esc(s.name) : t(s.side ? 'An Opponent' : 'The Partner')}</button>`;
  const mine = has(m);
  const keep = mine || link.has
    ? `<section class="panel ask"><h2>${t('This match is with yours.')}</h2><a class="go" href="/matches/${addressOf(m.id)}" style="margin-top:14px">${t('See It There')}</a></section>`
    : `<section class="panel ask"><h2>${one ? (others[0].name ? t('Were you {name}?', { name: esc(others[0].name) }) : t('Were you on the other side?')) : t('Did you play in this?')}</h2><p>${t('Keep the match with yours, seen from your side of the net.')}${one ? '' : ` ${t('Choose who you were.')}`}</p><div class="seats">${others.map(button).join('')}</div></section>`;
  page.className = 'wrap open';
  page.innerHTML = `<div class="stack" style="max-width:860px;margin:0 auto"><p class="sub" style="padding-block:6px 0">${day(m.id, true)}</p>${cardOf(m)}${wordsOf(m)}${keep}${figuresOf(m)}<p class="foot">${t('Anyone with this link can see this match, and nothing else.')}</p></div>`;
  drawFlow(m);
}

/* A match followed as it is played: asked for again every few seconds while the page is being looked at, and drawn again only when something
   has changed. Over, it is a match like any other, but for the first few minutes: a match point may yet be taken back. */
const EACH = 6000;
const QUIET = 10 * 60000; // without a point for as long, when the last one was is said
let next = 0;
const going = () => !!link && (link.live || Date.now() - link.match.at < QUIET);
function livePage() {
  const m = toAnyone(link.match);
  const quiet = Date.now() - m.at > QUIET;
  const news = link.lost ? t('No connection. Trying again.') : quiet ? t('Last heard at {time}', { time: new Date(m.at).toLocaleTimeString(lang === 'en' ? [] : LOCALE, { hour: 'numeric', minute: '2-digit' }) }) : m.won ? '' : t('The first point is on its way.');
  page.className = 'wrap open';
  show(m, { words: link.words, news, toast });
  pace(true);
}
async function hearMore(back) {
  clearTimeout(next);
  // looked at again, it is asked for once however long ago it was over: it may have gone on since
  if (!(going() || (link && back)) || !location.pathname.startsWith('/m/') || document.hidden) return;
  const { token } = link;
  const lost = !!link.lost;
  try {
    const got = await ask('GET', `shared/${encodeURIComponent(token)}?at=${encodeURIComponent(link.mark)}`);
    if (link?.token !== token) return;
    if (!got.same) { link = { token, ...got }; draw(); document.title = `${said(link.match, link.live).title} – ${NAME}`; } else if (lost || link.live) { link.lost = false; draw(); } // (when the last point came may be worth saying by now)
  } catch (e) {
    if (link?.token !== token) return;
    if (e.status === 404) { link = null; away(); troublePage(e); return; }
    if (!lost && link.live) { link.lost = true; draw(); }
    next = setTimeout(hearMore, EACH, back); // a phone just woken may have no signal yet
    return;
  }
  next = setTimeout(hearMore, EACH);
}
const signedOutPage = () => { page.className = 'wrap'; page.innerHTML = empty(t('Your Matches'), t('Every match you score with Umpire, point by point, and how you’ve done against everyone you play.'), `<button class="go" data-sign>${t('Sign In')}</button>`); };
const troublePage = (e) => { page.className = 'wrap'; page.innerHTML = empty(t(e.status === 404 ? 'This Link Doesn’t Work' : 'That Didn’t Work'), esc(e.message), e.status === 404 ? '' : `<button class="go" data-again>${t('Try Again')}</button>`); };

/* ---------- the way about ---------- */
function bar() {
  const at = location.pathname;
  $('nav').hidden = !me;
  for (const a of $('nav').children) { if (at.startsWith(a.getAttribute('href'))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  $('account').setAttribute('aria-label', me ? t('{name}, your account', { name: me.name }) : CHROME[lang].account);
}
/* A page that keeps one address in every language: its frame, which came in English, in the one being read; and only then is it seen
   (language.js held it back). */
function dress() {
  const root = document.documentElement;
  if (root.dataset.language || lang === 'en') return;
  const c = CHROME[lang];
  root.lang = LOCALE;
  document.querySelector('.skip').textContent = c.skip;
  document.querySelector('.brand').setAttribute('href', pathIn(lang, '/'));
  $('nav').setAttribute('aria-label', c.yours);
  $('nav').innerHTML = tabsIn(lang);
  $('account').innerHTML = accountIn(lang);
  document.querySelector('footer .wrap').innerHTML = footIn(lang);
  window.umpireLanguage.show();
}
async function go(top = true) {
  const { pathname, search } = location;
  const [, what, which = ''] = pathname.split('/');
  const mine = what === 'matches' || what === 'players';
  try {
    if (what === 'm' && link?.token !== which) { page.innerHTML = '<div class="wait"></div>'; link = { token: which, ...(await ask('GET', `shared/${encodeURIComponent(which)}`)) }; }
    if (!me && (was.in || (mine && !go.asked))) { go.asked = true; await load().catch((e) => { if (e.status !== 401 && mine) throw e; }); }
    draw = what === 'm' ? linkPage : !mine ? sample : !me ? signedOutPage : what === 'players' ? playersPage : () => matchesPage(which, new URLSearchParams(search));
    if (what !== 'm') { pace(false); away(); }
    draw();
  } catch (e) { draw = () => {}; away(); troublePage(e); }
  bar();
  clearTimeout(next);
  if (what === 'm' && going()) next = setTimeout(hearMore, EACH);
  if (mine) document.title = `${t(what === 'players' ? 'Players' : 'Your Matches')} – ${NAME}`;
  else if (link && what === 'm' && lang !== 'en') document.title = `${said(link.match, link.live).title} – ${NAME}`;
  if (top) scrollTo(0, 0);
}
/* swapped: this page's own words have given way to your matches, so going back to its address means asking for the page again. */
let swapped = false;
function to(address) { swapped = true; history.pushState(null, '', address); go(!(wide() && /^\/matches\//.test(address))); }

/* Contact Us opened from the app: its version and what last went wrong come after the address's #, which no server is sent. They are shown,
   and go with the message only while they are ticked. */
function about() {
  const box = $('about');
  let words = '';
  try { words = decodeURIComponent(location.hash.slice(1)).slice(0, 800); } catch { /* not one of the app's */ }
  if (!box || !words) return;
  box.hidden = false;
  box.querySelector('p').textContent = words;
  const [tick, sent] = [box.querySelector('input'), document.querySelector('[name=problem]')];
  const put = () => { sent.value = tick.checked ? words : ''; };
  tick.addEventListener('change', put);
  put();
}

// the first page's match, to try
function sample() { const at = $('sample'); if (at) { at.innerHTML = cardOf(SAMPLE, 'h3'); drawFlow(SAMPLE); } crowd(); }

/* The first page's match as whoever has its link follows it: a match tie-break, three match points down, and each of them saved, a point
   landing every couple of seconds while it is looked at, until it is match point the other way. What came of it is in the chapter after
   (sample). With Reduce Motion it stands there from the start. */
const LANDS = 2300;
let shown = 0;
function crowd() {
  const at = $('crowd-board');
  if (!at || shown) return;
  const last = SAMPLE.won.length - 1;
  const show = (n) => {
    if (shown) requestAnimationFrame(() => at.querySelector(SAMPLE.won[n - 1] === '0' ? '.mine b' : '.side:not(.mine) b')?.classList.add('landed'));
    shown = n;
    at.innerHTML = boardOf({ ...SAMPLE, won: SAMPLE.won.slice(0, n) }, '', true);
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window);
  show(still ? last : SAMPLE.won.length - FROM);
  if (still) return;
  let each = 0;
  const seen = new IntersectionObserver(([one]) => {
    clearInterval(each);
    if (one.isIntersecting) each = setInterval(() => { if (document.hidden) return; show(shown + 1); if (shown >= last) { clearInterval(each); seen.disconnect(); } }, LANDS);
  }, { threshold: 0.6 });
  seen.observe(at);
}

/* ---------- what is asked over the page ---------- */
let off = 0;
function toast(words) { $('toast').textContent = words; $('toast').classList.add('on'); clearTimeout(off); off = setTimeout(() => $('toast').classList.remove('on'), Math.max(2800, words.length * 70)); } // two lines take longer to read
function box(title, html) { $('box').innerHTML = `<h2 id="box-title">${title}</h2>${html}`; $('box').setAttribute('aria-labelledby', 'box-title'); if (!$('box').open) $('box').showModal(); }
const close = () => $('box').close();
const DONE = `<button class="plain" data-close>${t('Done')}</button>`;
const TROUBLE = '<p class="trouble" id="trouble" role="alert"></p>';
let seat = null; // who somebody said they were, before signing in

const signInBox = () => box(t('Sign In'), offered()
  ? `<p>${t('With your account of {app}. A passkey is all it needs: no email address, no password.', { app: NAME })}</p>${TROUBLE}<div class="stack"><button class="go wide" data-in>${t('Sign In with a Passkey')}</button><button class="plain" data-new>${t('Create Account')}</button><button class="plain" data-close>${t('Not Now')}</button></div>`
  : `<p>${t('This browser has no passkeys. Open this page in Safari or Chrome on a phone or computer with a screen lock.')}</p><div class="stack">${DONE}</div>`);
function newBox() {
  const name = seat && link ? seatsIn(link.match).find((s) => `${s.side}${s.i}` === seat).name : '';
  const page = (path, words) => `<a href="${pathIn(lang, path)}" target="_blank">${t(words)}</a>`;
  box(t('Create Account'), `<p>${t('{app} keeps your first name, your passkey and your matches. The {privacy} says how, and the {terms} apply.', { app: NAME, privacy: page('/privacy', 'Privacy Policy'), terms: page('/terms', 'Terms of Service') })}</p><form data-join><label>${t('First name')}<input name="name" maxlength="20" autocomplete="given-name" required value="${esc(name)}"></label>${TROUBLE}<div class="stack"><button class="go wide">${t('Create with a Passkey')}</button><button class="plain" type="button" data-sign>${t('I Have an Account')}</button></div></form>`);
}
function accountBox() {
  box(esc(me.name), `<p>${t('Matches you score with Umpire come here by themselves once you’re signed in on iPhone.')}</p><div class="stack"><button class="plain" data-out>${t('Sign Out')}</button>${DONE}<button class="quiet" style="justify-self:center" data-leave>${t('Delete Account')}</button></div>`);
}
const matchOf = (id) => me.matches.find((m) => m.id === id);
function shareBox(m) {
  const address = `${location.origin}/m/${m.link}`;
  box(t('Share This Match'), `<p>${t('Anyone with the link sees this match and its numbers, with no account. Stop Sharing ends the link at once.')}</p><input class="address" readonly aria-label="${t('Link')}" value="${esc(address)}"><label class="tick"><input type="checkbox" data-initials="${m.id}"${m.initials ? ' checked' : ''}>${t('Show initials instead of names')}</label>${TROUBLE}<div class="stack"><button class="go wide" autofocus data-copy="${esc(address)}">${t('Copy Link')}</button><button class="plain" data-stop="${m.id}">${t('Stop Sharing')}</button>${DONE}</div>`);
}

// One thing at a time, its button waiting; what stops it is said where it was asked.
let busy = false;
async function doing(button, fn) {
  if (busy) return;
  busy = true;
  if (button) button.disabled = true;
  try { await fn(); } catch (e) {
    const words = e instanceof Trouble ? e.message : t('The passkey couldn’t be used. Try again.');
    if ($('box').open && $('trouble')) $('trouble').textContent = words; else toast(words);
    if (e.status === 401) { close(); go(); }
  }
  busy = false;
  if (button) button.disabled = false;
}
async function entered() {
  await load();
  if (seat && link) {
    const who = seat;
    seat = null;
    // whose link it is may be the one signing in
    if (!has(link.match)) { await ask('POST', 'keep', { token: link.token, side: Number(who[0]), i: Number(who[1]) }); await load(); }
    link.has = true;
    close();
    toast(t('Kept with your matches'));
    to(`/matches/${addressOf(link.match.id)}`);
    return;
  }
  close();
  if (document.querySelector('main.bare')) to('/matches'); else go();
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && !a.target && a.origin === location.origin && /^\/(matches|players)(\/|$)/.test(a.pathname)) { e.preventDefault(); to(a.pathname + a.search); return; }
  const b = e.target.closest('button');
  if (!b) { if (e.target === $('box')) close(); return; }
  const d = b.dataset;
  if (b.id === 'account') { if (me) accountBox(); else { seat = null; signInBox(); } }
  else if ('close' in d) close();
  else if ('sign' in d) signInBox();
  else if ('new' in d) newBox();
  else if ('again' in d) go();
  else if ('in' in d) doing(b, async () => { const passkey = await use(await ask('POST', 'passkey', {})); if (!passkey) return; await ask('POST', 'sign-in', { passkey }); await entered(); });
  else if ('out' in d) doing(b, async () => { await ask('POST', 'sign-out', {}); me = null; was.in = false; close(); if (link) link.has = false; go.asked = true; if (location.pathname.startsWith('/m/')) go(); else location.assign(pathIn(lang, '/')); });
  else if ('leave' in d) box(t('Delete Your Account?'), `<p>${t('Your account, its matches here and every link you’ve shared are deleted for good. Matches on your iPhone stay there.')}</p>${TROUBLE}<div class="stack"><button class="plain" data-close>${t('Keep Account')}</button><button class="quiet" style="justify-self:center" data-leave-now>${t('Delete Account')}</button></div>`);
  else if ('leaveNow' in d) doing(b, async () => { await ask('DELETE', 'me', {}); me = null; was.in = false; location.assign(pathIn(lang, '/')); });
  else if (d.seat) { seat = d.seat; if (me) doing(b, entered); else signInBox(); }
  else if (d.share) { const m = matchOf(d.share); if (m.link) shareBox(m); else doing(b, async () => { m.link = (await ask('POST', 'links', { match: m.id })).link; m.initials = false; draw(); shareBox(m); }); }
  else if (d.stop) doing(b, async () => { await ask('DELETE', 'links', { match: d.stop }); matchOf(d.stop).link = null; draw(); close(); toast(t('The link has stopped working')); });
  else if (d.copy) navigator.clipboard.writeText(d.copy).then(() => { close(); toast(t('Link copied')); }, () => { const i = document.querySelector('.address'); i.focus(); i.select(); $('trouble').textContent = t('Copy the link above.'); });
  else if (d.delete) { const m = matchOf(d.delete); box(t(m.kept ? 'Remove This Match?' : 'Delete This Match?'), `<p>${t(m.kept ? 'It leaves your matches. Whoever scored it keeps theirs.' : 'It’s deleted here and on your iPhone, and its link stops working. This can’t be undone.')}</p>${TROUBLE}<div class="stack"><button class="plain" data-close>${t('Keep Match')}</button><button class="quiet" style="justify-self:center" data-delete-now="${m.id}">${t(m.kept ? 'Remove Match' : 'Delete Match')}</button></div>`); }
  else if (d.deleteNow) doing(b, async () => { await ask('PUT', 'matches', { gone: [d.deleteNow] }); me.matches = me.matches.filter((m) => m.id !== d.deleteNow); close(); to('/matches'); toast(t('Match deleted')); });
});
document.addEventListener('change', (e) => {
  const { initials } = e.target.dataset;
  if (!initials) return;
  const m = matchOf(initials);
  const on = e.target.checked;
  doing(e.target, async () => { try { await ask('POST', 'links', { match: m.id, initials: on }); m.initials = on; } catch (x) { e.target.checked = !on; throw x; } });
});
document.addEventListener('submit', (e) => {
  if (!('join' in e.target.dataset)) return;
  e.preventDefault();
  const name = new FormData(e.target).get('name').trim();
  if (name) doing(e.target.querySelector('.go'), async () => { const passkey = await make(await ask('POST', 'passkey', { new: true, name })); if (!passkey) return; await ask('POST', 'join', { name, passkey }); await entered(); });
});
addEventListener('popstate', () => { if (swapped && !/^\/(matches|players|m)(\/|$)/.test(location.pathname)) location.reload(); else go(false); });
document.addEventListener('visibilitychange', hearMore);
addEventListener('scroll', () => $('top').classList.toggle('on', scrollY > 12), { passive: true });
dress();
about();
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; if (!$('tv')) draw(); } }); // (live.js sees to its own)
go(false);
