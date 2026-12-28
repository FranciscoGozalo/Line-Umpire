/* Umpire on the web: your matches, your players, and a match opened from somebody's link. One script draws them all, each at an
   address of its own; the first page and the words to read are pages already, and it only puts your account in their bar. */
import { hours } from '../../src/core/stats.js';
import { recordsOf } from '../../src/core/history.js';
import { LIVELY } from '../../src/core/wash.js';
import { playerOf, tallyOf } from '../../src/core/players.js';
import { esc } from '../shared/shell.js';
import { NAME } from '../shared/site.js';
import { seatsIn } from '../shared/turn.js';
import { addressOf, boardOf, cardOf, dated, day, drawFlow, drawLine, figuresOf, rowOf, toAnyone, wordsOf } from './match.js';
import { make, offered, use } from './passkeys.js';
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
  try { r = await fetch(`/api/${path}`, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); } catch { throw new Trouble(0, 'The server couldn’t be reached. Check your connection and try again.'); }
  const out = await r.json().catch(() => null);
  if (r.ok && out) return out;
  if (r.status === 401) { me = null; was.in = false; }
  throw new Trouble(r.status, r.status === 429 ? 'That was a lot at once. Wait a minute and try again.' : (out && out.error) || 'Something went wrong on the server. Try again in a moment.');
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
  if (!all.length) { page.innerHTML = empty('No Matches Yet', 'Score one with Umpire on Apple Watch. Signed in on iPhone, it comes here by itself.'); return; }
  const list = all.filter((m) => (!kind || m.setup.kind === kind) && (!against || isIn(m, against)));
  const chosen = address && all.find((m) => addressOf(m.id) === address);
  if (address && !chosen) { page.innerHTML = empty('This Match Isn’t Here', 'It may have been deleted.', '<a class="go" href="/matches">Your Matches</a>'); return; }
  const at = chosen || list[0];
  const t = tallyOf(list);
  const months = [...new Set(list.map((m) => m.id.slice(0, 7)))];
  const q = (k) => { const s = new URLSearchParams(); if (k) s.set('kind', k); return `/matches${s.size ? `?${s}` : ''}`; };
  const chip = (k, words) => `<a class="chip" href="${q(k)}"${(kind || '') === k ? ' aria-current="true"' : ''}>${words}</a>`;
  const both = all.some((m) => m.setup.kind === 'doubles') && all.some((m) => m.setup.kind === 'singles');
  page.className = `wrap${chosen ? ' open' : ''}`;
  page.innerHTML = `<div class="two"><div class="stack list">
      ${at === chosen && !wide() ? '<h2 class="h1">' : '<h1>'}${against ? `With ${esc(against)}` : 'Your Matches'}${at === chosen && !wide() ? '</h2>' : '</h1>'}
      <div class="panel tally num"><div><b>${t.played}</b><span>Played</span></div><div class="on"><b>${t.won}</b><span>Won</span></div><div><b>${hours(t.minutes)}</b><span>On court</span></div></div>
      ${against ? '<div class="chips"><a class="chip" href="/matches">Everyone</a></div>' : both ? `<div class="chips">${chip('', 'All')}${chip('singles', 'Singles')}${chip('doubles', 'Doubles')}</div>` : ''}
      ${months.map((mo) => `<div class="stack" style="gap:8px"><h2 class="sub">${new Date(`${mo}-15`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2><ul class="panel">${list.filter((m) => m.id.startsWith(mo)).map((m) => rowOf(m, wide() && m === at)).join('')}</ul></div>`).join('')}
    </div>${at ? `<div class="stack detail"><div class="acts" style="justify-content:space-between;align-items:center"><a class="back phoneonly" href="/matches">${BACK}Matches</a><p class="sub wideonly" style="padding-block:0">${day(at.id, true)}</p><button class="plain" data-share="${at.id}">${LINK}${at.link ? 'Shared' : 'Share Link'}</button></div><p class="sub phoneonly" style="padding-block:0">${day(at.id, true)}</p>
      ${cardOf(at)}${wordsOf(at)}${figuresOf(at)}
      <p class="foot">Heart rate, calories and distance stay on your iPhone. They’re never sent here.</p>
      <button class="quiet" data-delete="${at.id}">${at.kept ? 'Remove Match' : 'Delete Match'}</button></div>` : ''}</div>`;
  if (at) drawFlow(at);
}

function playersPage() {
  const own = me.matches.map((m) => m.setup.players[0][0]).find(Boolean);
  const p = own && playerOf(me.matches, own);
  if (!p) { page.innerHTML = empty('No Players Yet', 'Once you’ve named who’s playing in Umpire, how you’ve done against each of them is here.'); return; }
  const face = (o, what) => `<li><a class="face" href="/matches?with=${encodeURIComponent(o.name)}"><span class="disc" aria-hidden="true">${esc(o.name[0])}</span><span><b>${esc(o.name)}</b><small class="num">${what}</small></span><span class="n num" aria-label="${o.won} won, ${o.played - o.won} lost">${o.won}–${o.played - o.won}</span></a></li>`;
  const records = recordsOf(me.matches);
  page.className = 'wrap open';
  page.innerHTML = `<div class="two even"><div class="stack">
      <section class="card"><h1>${esc(p.name)}</h1><p class="tale" style="margin-top:4px">Matches won</p><div class="big num" style="margin-top:0"><span><b>${p.won}</b> <span style="color:#fff;letter-spacing:-.03em">of ${p.played}</span></span></div>
      ${p.line.length > 1 ? '<div class="over"><b>Points won on serve</b></div><div class="line" id="line"></div>' : ''}</section>
      ${p.rows.length ? `<h2 class="sub">On serve, over them all</h2><div class="panel">${p.rows.map((r) => `<div class="kv num"><span>${esc(r.title)}</span><b>${esc(r.value)}</b></div>`).join('')}</div>` : ''}
    </div><div class="stack">
      ${p.opponents.length ? `<h2 class="sub">Head to head</h2><ul class="panel">${p.opponents.map((o) => face(o, `Last time ${o.last.words}`)).join('')}</ul>` : ''}
      ${p.partners.length ? `<h2 class="sub">Playing with</h2><ul class="panel">${p.partners.map((o) => face(o, `${o.played} ${o.played === 1 ? 'match' : 'matches'} together`)).join('')}</ul>` : ''}
      <p class="foot">Won and lost. Choose somebody to see every match you’ve played with them.</p>
      ${records.length ? `<h2 class="sub">Records</h2><ul class="panel">${records.map((r) => `<li><a class="kv num" href="/matches/${addressOf(r.match)}"><span>${esc(r.title)}<small>${esc(r.by)}, ${dated(r.match)}</small></span><b>${esc(r.value)}</b></a></li>`).join('')}</ul>` : ''}</div></div>`;
  if (p.line.length > 1) drawLine(p.line);
}

/* The light on the ground (style.css .ground b) is livelier while the page shows a match being played, as it is in the app: faster
   from wherever it is, never from the start again. */
function pace(lively) {
  try { for (const a of document.querySelector('.ground').getAnimations({ subtree: true })) if (/^wash-/.test(a.animationName)) a.updatePlaybackRate(lively ? LIVELY : 1); } catch { /* a browser from before this: the light stays calm */ }
}

function linkPage() {
  if (link.live) { livePage(); return; }
  pace(false);
  const m = toAnyone(link.match);
  const others = seatsIn(link.match).filter((s) => s.side || s.i);
  const one = others.length === 1;
  const button = (s) => `<button class="go" data-seat="${s.side}${s.i}">${one ? (s.name ? `Yes, I’m ${esc(s.name)}` : 'Yes, That Was Me') : esc(s.name || (s.side ? 'An Opponent' : 'The Partner'))}</button>`;
  const mine = me && me.matches.some((x) => x.id === m.id);
  const keep = mine || link.has
    ? `<section class="panel ask"><h2>This match is with yours.</h2><a class="go" href="/matches/${addressOf(m.id)}" style="margin-top:14px">See It There</a></section>`
    : `<section class="panel ask"><h2>${one ? (others[0].name ? `Were you ${esc(others[0].name)}?` : 'Were you on the other side?') : 'Did you play in this?'}</h2><p>Keep the match with yours, seen from your side of the net.${one ? '' : ' Choose who you were.'}</p><div class="seats">${others.map(button).join('')}</div></section>`;
  page.className = 'wrap open';
  page.innerHTML = `<div class="stack" style="max-width:860px;margin:0 auto"><p class="sub" style="padding-block:6px 0">${day(m.id, true)}</p>${cardOf(m)}${wordsOf(m)}${keep}${figuresOf(m)}<p class="foot">Anyone with this link can see this match, and nothing else.</p></div>`;
  drawFlow(m);
}

/* A match followed as it is played: asked for again every few seconds while the page is being looked at, and drawn again only when something
   has changed. Over, it is a match like any other. */
const EACH = 6000;
const QUIET = 10 * 60000; // without a point for as long, when the last one was is said
let next = 0;
function livePage() {
  const m = toAnyone(link.match);
  const quiet = Date.now() - m.at > QUIET;
  const said = link.lost ? 'No connection. Trying again.' : quiet ? `Last heard at ${new Date(m.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : m.won ? '' : 'The first point is on its way.';
  page.className = 'wrap open';
  page.innerHTML = `<div class="stack" style="max-width:860px;margin:0 auto">${boardOf(m, said)}${m.won.length >= 8 ? figuresOf(m) : ''}<p class="foot">Each point comes here as it’s scored on Apple Watch. Afterwards this link shows the match.</p></div>`;
  drawFlow(m);
  pace(true);
}
async function hearMore() {
  clearTimeout(next);
  if (!link?.live || !location.pathname.startsWith('/m/') || document.hidden) return;
  const { token } = link;
  const lost = !!link.lost;
  try {
    const got = await ask('GET', `shared/${encodeURIComponent(token)}?at=${encodeURIComponent(link.mark)}`);
    if (link?.token !== token) return;
    if (!got.same) { link = { token, ...got }; draw(); } else if (lost) { link.lost = false; draw(); }
  } catch (e) {
    if (link?.token !== token) return;
    if (e.status === 404) { link = null; troublePage(e); return; }
    if (!lost) { link.lost = true; draw(); }
  }
  next = setTimeout(hearMore, EACH);
}
const signedOutPage = () => { page.className = 'wrap'; page.innerHTML = empty('Your Matches', 'Every match you score with Umpire, point by point, and how you’ve done against everyone you play.', '<button class="go" data-sign>Sign In</button>'); };
const troublePage = (e) => { page.className = 'wrap'; page.innerHTML = empty(e.status === 404 ? 'This Link Doesn’t Work' : 'That Didn’t Work', esc(e.message), e.status === 404 ? '' : '<button class="go" data-again>Try Again</button>'); };

/* ---------- the way about ---------- */
function bar() {
  const at = location.pathname;
  $('nav').hidden = !me;
  for (const a of $('nav').children) { if (at.startsWith(a.getAttribute('href'))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  const b = $('account');
  b.hidden = false;
  b.className = me ? 'me' : 'plain';
  b.style.marginLeft = me ? '' : 'auto';
  b.textContent = me ? me.name[0].toUpperCase() : 'Sign In';
  b.setAttribute('aria-label', me ? `${me.name}, your account` : 'Sign In');
}
async function go(top = true) {
  const { pathname, search } = location;
  const [, what, which = ''] = pathname.split('/');
  const mine = what === 'matches' || what === 'players';
  try {
    if (what === 'm' && link?.token !== which) { page.innerHTML = '<div class="wait"></div>'; link = { token: which, ...(await ask('GET', `shared/${encodeURIComponent(which)}`)) }; }
    if (!me && (was.in || (mine && !go.asked))) { go.asked = true; await load().catch((e) => { if (e.status !== 401 && mine) throw e; }); }
    draw = what === 'm' ? linkPage : !mine ? sample : !me ? signedOutPage : what === 'players' ? playersPage : () => matchesPage(which, new URLSearchParams(search));
    if (what !== 'm') pace(false);
    draw();
  } catch (e) { draw = () => {}; troublePage(e); }
  bar();
  clearTimeout(next);
  if (what === 'm' && link?.live) next = setTimeout(hearMore, EACH);
  if (mine) document.title = `${what === 'players' ? 'Players' : 'Your Matches'} – ${NAME}`;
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
function sample() { const at = $('sample'); if (at) { at.innerHTML = cardOf(SAMPLE); drawFlow(SAMPLE); } }

/* ---------- what is asked over the page ---------- */
let off = 0;
function toast(words) { $('toast').textContent = words; $('toast').classList.add('on'); clearTimeout(off); off = setTimeout(() => $('toast').classList.remove('on'), 2800); }
function box(title, html) { $('box').innerHTML = `<h2 id="box-title">${title}</h2>${html}`; $('box').setAttribute('aria-labelledby', 'box-title'); if (!$('box').open) $('box').showModal(); }
const close = () => $('box').close();
const DONE = '<button class="plain" data-close>Done</button>';
const TROUBLE = '<p class="trouble" id="trouble" role="alert"></p>';
let seat = null; // who somebody said they were, before signing in

const signInBox = () => box('Sign In', offered()
  ? `<p>With your account of ${NAME}. A passkey is all it needs: no email address, no password.</p>${TROUBLE}<div class="stack"><button class="go wide" data-in>Sign In with a Passkey</button><button class="plain" data-new>Create Account</button><button class="plain" data-close>Not Now</button></div>`
  : '<p>This browser has no passkeys. Open this page in Safari or Chrome on a phone or computer with a screen lock.</p><div class="stack"><button class="plain" data-close>Done</button></div>');
function newBox() {
  const name = seat && link ? seatsIn(link.match).find((s) => `${s.side}${s.i}` === seat).name : '';
  box('Create Account', `<p>${NAME} keeps your first name, your passkey and your matches. The <a href="/privacy" target="_blank">Privacy Policy</a> says how, and the <a href="/terms" target="_blank">Terms of Service</a> apply.</p><form data-join><label>First name<input name="name" maxlength="20" autocomplete="given-name" required value="${esc(name)}"></label>${TROUBLE}<div class="stack"><button class="go wide">Create with a Passkey</button><button class="plain" type="button" data-sign>I Have an Account</button></div></form>`);
}
function accountBox() {
  box(esc(me.name), `<p>Matches you score with Umpire come here by themselves once you’re signed in on iPhone.</p><div class="stack"><button class="plain" data-out>Sign Out</button><button class="plain" data-close>Done</button><button class="quiet" style="justify-self:center" data-leave>Delete Account</button></div>`);
}
const matchOf = (id) => me.matches.find((m) => m.id === id);
function shareBox(m) {
  const address = `${location.origin}/m/${m.link}`;
  box('Share This Match', `<p>Anyone with the link sees this match and its numbers, with no account. Stop Sharing ends the link at once.</p><input class="address" readonly aria-label="Link" value="${esc(address)}"><label class="tick"><input type="checkbox" data-initials="${m.id}"${m.initials ? ' checked' : ''}>Show initials instead of names</label>${TROUBLE}<div class="stack"><button class="go wide" autofocus data-copy="${esc(address)}">Copy Link</button><button class="plain" data-stop="${m.id}">Stop Sharing</button>${DONE}</div>`);
}

// One thing at a time, its button waiting; what stops it is said where it was asked.
let busy = false;
async function doing(button, fn) {
  if (busy) return;
  busy = true;
  if (button) button.disabled = true;
  try { await fn(); } catch (e) {
    const words = e instanceof Trouble ? e.message : 'The passkey couldn’t be used. Try again.';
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
    if (!me.matches.some((m) => m.id === link.match.id)) { await ask('POST', 'keep', { token: link.token, side: Number(who[0]), i: Number(who[1]) }); await load(); }
    link.has = true;
    close();
    toast('Kept with your matches');
    to(`/matches/${addressOf(link.match.id)}`);
    return;
  }
  close();
  if (location.pathname === '/') to('/matches'); else go();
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
  else if ('out' in d) doing(b, async () => { await ask('POST', 'sign-out', {}); me = null; was.in = false; close(); if (link) link.has = false; go.asked = true; if (location.pathname.startsWith('/m/')) go(); else location.assign('/'); });
  else if ('leave' in d) box('Delete Your Account?', `<p>Your account, its matches here and every link you’ve shared are deleted for good. Matches on your iPhone stay there.</p>${TROUBLE}<div class="stack"><button class="plain" data-close>Keep Account</button><button class="quiet" style="justify-self:center" data-leave-now>Delete Account</button></div>`);
  else if ('leaveNow' in d) doing(b, async () => { await ask('DELETE', 'me', {}); me = null; was.in = false; location.assign('/'); });
  else if (d.seat) { seat = d.seat; if (me) doing(b, entered); else signInBox(); }
  else if (d.share) { const m = matchOf(d.share); if (m.link) shareBox(m); else doing(b, async () => { m.link = (await ask('POST', 'links', { match: m.id })).link; m.initials = false; draw(); shareBox(m); }); }
  else if (d.stop) doing(b, async () => { await ask('DELETE', 'links', { match: d.stop }); matchOf(d.stop).link = null; draw(); close(); toast('The link has stopped working'); });
  else if (d.copy) navigator.clipboard.writeText(d.copy).then(() => { close(); toast('Link copied'); }, () => { const i = document.querySelector('.address'); i.focus(); i.select(); $('trouble').textContent = 'Copy the link above.'; });
  else if (d.delete) { const m = matchOf(d.delete); box(m.kept ? 'Remove This Match?' : 'Delete This Match?', `<p>${m.kept ? 'It leaves your matches. Whoever scored it keeps theirs.' : 'It’s deleted here and on your iPhone, and its link stops working. This can’t be undone.'}</p>${TROUBLE}<div class="stack"><button class="plain" data-close>Keep Match</button><button class="quiet" style="justify-self:center" data-delete-now="${m.id}">${m.kept ? 'Remove Match' : 'Delete Match'}</button></div>`); }
  else if (d.deleteNow) doing(b, async () => { await ask('PUT', 'matches', { gone: [d.deleteNow] }); me.matches = me.matches.filter((m) => m.id !== d.deleteNow); close(); to('/matches'); toast('Match deleted'); });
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
about();
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; draw(); } });
go(false);
