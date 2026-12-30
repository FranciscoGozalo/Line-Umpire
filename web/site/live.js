/* A match followed from its link as it is played, as television shows one (Francisco, 30 December 2026: "provide stats as it's being played,
   like we see on tv matches", "Allow the user watching to expand and see more (ensure it's all animated, etc)"). The board stays; a small tag
   comes out of it when the next point matters; under it is the match so far in a sentence, new as each game ends (src/core/sofar.js), and
   one figure at a time, chosen for what has just happened (src/core/tv.js), which opens into all of them; and one button has each point
   called aloud. It is told of the match each time there is something new, the whole of it:

     show(match, { words, news, toast })   the match as it stands. words: what Apple's model has written of it on the iPhone at the court
                                    (src/core/livewords.js), if anything; news: what there is to say of the connection, if anything; toast: how
                                    a word is said over the page
     lasts(match, then)             it is over. Where the page saw it won, its last point and the last set's own figures stay up a while
                                    before then() is called: true. Otherwise false, and nothing is done
     finished(draws)                the page gives way to the one a finished match has, which draws() puts there
     away()                         another page is coming */
import { isOver, sideLabels, stateOf } from '../../src/core/match.js';
import { liveOf } from '../../src/core/live.js';
import { ENGLISH, linesAs, soFar } from '../../src/core/sofar.js';
import { statsFor } from '../../src/core/players.js';
import { taleOf } from '../../src/core/stats.js';
import { showOf } from '../../src/core/tv.js';
import { esc } from '../shared/shell.js';
import { called } from './heard.js';
import { boardOf, drawFlow, fitFour, groupsOf } from './match.js';
import { WORDS, lang, t } from './tongue.js';

const $ = (id) => document.getElementById(id);
const page = $('page');
const body = document.body;
const still = matchMedia('(prefers-reduced-motion: reduce)');

const AFTER = 650; // a figure comes up this long after its point, once the score has been seen to change
const MOVES = 700; // and what has changed in it, this long after that
const TURN = 5000; // each of the three at a change of ends
const PAUSE = 280; // between two sentences of a call, as on iPhone (modules/umpire/ios/Voice.swift)

const OVER = 10000; // the last set's own figures, before the page is that of a match like any other

let toast = () => {};
let match = null; // as it is on the page
let heard = ''; // what was last drawn, so that the same is never drawn twice
let said = null; // what tv.js has to say of it
let lasting = 0; // it is over, and the page is about to say so

/* ---------- how things move: calmly, and only a fade where less motion is asked for ---------- */
const CALM = 'cubic-bezier(.22,1,.36,1)';
const move = (el, from, to, duration, more) => el.animate([from, to], { duration, easing: CALM, fill: 'backwards', ...more });
const rise = (el) => move(el, still.matches ? { opacity: 0 } : { opacity: 0, transform: 'translateY(.18em)' }, { opacity: 1, transform: 'none' }, 420);
const appear = (el, duration = 280) => move(el, { opacity: 0 }, { opacity: 1 }, duration);
// gone, then taken away
const leave = (el, duration = 200) => move(el, { opacity: getComputedStyle(el).opacity }, { opacity: 0 }, duration, { fill: 'forwards', easing: 'ease-out' }).finished.then(() => el.remove(), () => el.remove());
const made = (html) => { const box = document.createElement('template'); box.innerHTML = html.trim(); return box.content.firstElementChild; };

/* ---------- the board ---------- */
const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.5h3.2l4.8-4v13l-4.8-4H3.5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M14.8 9a4.2 4.2 0 0 1 0 6"/><path d="M17.4 6.4a8 8 0 0 1 0 11.2"/></g></svg>';
const CHEVRON = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4.2 6 8.2 10 4.2"/></svg>';
const LARGER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="out" d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/><path class="in" d="M19 11h-6V5M13 11l7-7M5 13h6v6M11 13l-7 7"/></svg>';

/* The page as it is first drawn: the site's own board, a place of its own for the match's line, which is as tall as there is room for, and
   the two buttons at the end of its first line. */
function frame(m, news) {
  body.classList.add('follow');
  page.className = 'wrap open';
  page.innerHTML = `<div class="tv" id="tv">${boardOf(m, news)}<div class="column" id="column"><section class="panel figure" id="figure" aria-label="${t('As it’s played')}" hidden><div class="word" id="word" aria-live="polite" hidden></div>
    <div class="naming" id="about"><h2 id="title"></h2><button class="all" id="all" type="button" aria-controls="table groups"></button></div>
    <div class="shots" id="shots"></div><div class="table" id="table"></div></section><div class="groups" id="groups"></div></div></div>
    <p class="foot every">${t('Each point comes here as it’s scored on Apple Watch. Afterwards this link shows the match.')}</p>`;
  const card = page.querySelector('.card');
  card.id = 'board';
  const head = made('<div class="head"></div>');
  const tools = made(`<div class="tools"><button class="glass hear" id="hear" type="button">${SPEAKER}<span></span></button>${document.fullscreenEnabled ? `<button class="glass larger" id="larger" type="button" aria-label="${t('Full Screen')}">${LARGER}</button>` : ''}</div>`);
  head.append(card.querySelector('.sides'), tools);
  card.prepend(head);
  card.querySelector('.over').append(made('<span class="tag" id="tag" hidden></span>'));
  if ($('flow')) { // there is none before the first point: the page is drawn again as it comes (show)
    const graph = made('<div class="graph"><div></div></div>');
    graph.firstElementChild.append($('flow'), $('flow-sets'));
    card.append(graph);
    sized.observe($('flow'));
    beside.observe($('flow-say'));
  }
  $('all').innerHTML = `<span class="either"><span class="more">${t('Show All')}</span><span class="less">${t('Show Less')}</span></span>${CHEVRON}`;
  $('all').setAttribute('aria-label', t('Show All Statistics'));
  $('all').setAttribute('aria-expanded', false);
  if (!$('pinned')) {
    document.querySelector('.brand').after(made('<button id="pinned" class="pinned" type="button" hidden></button>'));
    $('pinned').addEventListener('click', () => { scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }); page.focus({ preventScroll: true }); });
  }
  hearing();
  beside.observe($('tag'));
  passed.observe(card.querySelector('.board'));
}
// whether the board's first line has room for the button's words as well
function roomFor() {
  const head = page.querySelector('.head');
  if (!head) return;
  head.classList.remove('snug', 'short');
  for (const less of ['snug', 'short']) if (head.offsetHeight > 1.4 * head.querySelector('.tools').offsetHeight) head.classList.add(less);
}
// the line is drawn again for the room it has
const sized = new ResizeObserver(() => { if (match && $('flow')) drawn(); });
function drawn(further) {
  const on = document.activeElement && document.activeElement.type === 'range'; // whoever is moving along the line stays on it
  drawFlow(match);
  clear();
  if (further && !still.matches) goesOn();
  if (on) page.querySelector('.flow input')?.focus();
}
/* A new point: the line's last stretch is drawn on, and the dot at its end goes along with it. */
function goesOn() {
  const n = match.won.length;
  const svg = page.querySelector('.flow svg');
  const dot = svg?.querySelector('circle[r="5"]');
  if (!dot || n < 3) return;
  const [x, y] = ['cx', 'cy'].map((k) => Number(dot.getAttribute(k)));
  const before = 2 + (x - 2) * (n - 1) / n; // where the point before this one stands
  [...svg.querySelectorAll('path[stroke-width][clip-path]')].forEach((p, i) => {
    const all = p.getTotalLength();
    let [lo, hi] = [0, all];
    for (let k = 0; k < 20; k++) { const mid = (lo + hi) / 2; if (p.getPointAtLength(mid).x < before) lo = mid; else hi = mid; }
    p.style.strokeDasharray = `${all} ${all}`;
    p.animate([{ strokeDashoffset: all - lo + 4 }, { strokeDashoffset: 4 }], { duration: 420, easing: 'linear', fill: 'backwards' }).finished.then(() => { p.style.strokeDasharray = ''; }, () => {});
    if (!i) dot.animate(Array.from({ length: 13 }, (_, k) => { const at = p.getPointAtLength(lo + (all - lo) * k / 12); return { transform: `translate(${at.x - x}px,${at.y - y}px)` }; }), { duration: 420, easing: 'linear', fill: 'backwards' });
  });
}
/* The upright line at a set's end leaves room for words that lie across it. */
function clear() {
  const flow = $('flow');
  for (const line of flow?.querySelectorAll('path[stroke="rgba(255,255,255,.2)"]') || []) {
    const x = line.getBBox().x;
    const h = flow.querySelector('svg').viewBox.baseVal.height;
    const words = [...flow.querySelectorAll('.said')].find((s) => s.offsetLeft - 4 < x && x < s.offsetLeft + s.offsetWidth + 4);
    if (words) line.setAttribute('d', `M${x} 0V${Math.max(0, words.offsetTop - 3)}M${x} ${Math.min(h, words.offsetTop + words.offsetHeight + 3)}V${h}`);
  }
}

/* The score as it now is: what has changed rises into its place, as on the app's own board (src/screens/Board.js). Where a set or the match
   has ended, the numbers already there glide to where they now stand, and only what is new comes in beside them. */
const middle = (x) => { const r = x.getBoundingClientRect(); return r.left + r.width / 2; };
const numbersOf = (row) => [...row.children].slice(1).filter((x) => x.tagName !== 'B');
function score(m, news, quiet) {
  const fresh = made(boardOf(m, news));
  const [now, next] = [$('board'), fresh].map((x) => x.querySelector('.board'));
  for (const box of next.querySelectorAll('b')) if (box.textContent) box.innerHTML = `<span>${box.innerHTML}</span>`; // the box stays, and what is in it rises
  for (const who of next.querySelectorAll('.who')) { // a long name shortens by itself: who serves always shows
    const [name, marks] = [document.createElement('span'), document.createElement('span')];
    name.append(who.firstChild);
    marks.append(...who.childNodes);
    who.append(name, marks);
  }
  const written = (board) => [...board.children].map((row) => [...row.children].slice(1).map((x) => x.textContent));
  const [was, is] = [now, next].map(written);
  const served = [...now.children].findIndex((row) => row.querySelector('.ball'));
  const stood = [...now.children].map((row) => {
    const box = row.querySelector('b');
    const [a, b] = [row, box].map((x) => x.getBoundingClientRect());
    return { numbers: numbersOf(row).map(middle), box, at: `position:absolute;left:${b.left - a.left}px;top:${b.top - a.top}px;width:${b.width}px;height:${b.height}px` };
  });
  now.replaceChildren(...next.children);
  const ball = now.querySelector('.ball');
  if (m.second && ball) ball.insertAdjacentHTML('afterend', `<small class="second">${t('2nd')}</small>`);
  const [title, other] = [$('board'), fresh].map((x) => x.querySelector('.sides'));
  // over, it isn't live, and each set belongs to whoever won it
  if (isOver(m)) {
    other.innerHTML = `<b>${other.textContent.split(' · ').pop()}</b>`;
    const [top, foot] = [...now.children].map((row) => row.querySelectorAll('.was'));
    top.forEach((x, i) => (Number(x.textContent) > Number(foot[i].textContent) ? x : foot[i]).classList.add('won'));
  }
  if (title.textContent !== other.textContent) { title.replaceWith(other); roomFor(); }
  $('heard').textContent = news;
  if (quiet) return;
  [...now.children].forEach((row, r) => {
    if (row.contains(ball) && r !== served) appear(ball, 420);
    const box = row.querySelector('b');
    const over = !box.textContent && !!stood[r].box.textContent;
    if (was[r].length === is[r].length && !over) {
      [...row.children].slice(1).forEach((x, i) => { if (was[r][i] !== is[r][i]) rise(x.firstElementChild || x); });
      return;
    }
    numbersOf(row).forEach((x, i) => {
      const from = stood[r].numbers[i];
      if (still.matches || from === undefined) { move(x, still.matches ? { opacity: 0 } : { opacity: 0, transform: 'translateY(.18em)' }, { opacity: 1, transform: 'none' }, 420, { delay: 160 }); return; }
      move(x, { transform: `translateX(${from - middle(x)}px)` }, { transform: 'none' }, 520, { delay: over ? 160 : 0 });
      if (was[r][i] !== is[r][i]) move(x, { opacity: 0.2 }, { opacity: 1 }, 420);
    });
    if (!over) { rise(box.firstElementChild || box); return; }
    // the match is over: the points go first, from where they were
    row.style.position = 'relative';
    stood[r].box.style.cssText = stood[r].at;
    row.append(stood[r].box);
    leave(stood[r].box, 160);
  });
  if (m.second && ball) appear(now.querySelector('.second'), 420);
}

/* Break Point, Set Point or Match Point: it settles into its place once the score has been seen to change, and fades when it is played. Its
   colour is whose it is, which can change from one point to the next while its words stay the same. */
function tagged(matters, news, quiet) {
  const tag = $('tag');
  const words = matters && !news ? matters.words : '';
  if (words) tag.classList.toggle('theirs', matters.side === 1);
  if ((tag.dataset.words || '') === words) return;
  tag.dataset.words = words;
  if (words) {
    tag.textContent = words;
    tag.hidden = false;
    if (!quiet) move(tag, still.matches ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }, 420, { delay: 260 });
  } else if (quiet) tag.hidden = true;
  else move(tag, { opacity: 1 }, { opacity: 0 }, 220, { easing: 'ease-out', fill: 'forwards' }).finished.then((gone) => { if (!tag.dataset.words) tag.hidden = true; gone.cancel(); }, () => {});
}

/* It stands at the end of the line's own words. Where there isn't room for both they give way to it, but for the score at a point someone is
   pointing to on the line, which it gives way to. */
const RESTS = t('Point by point');
const beside = new ResizeObserver(() => {
  const [words, tag] = [$('flow-say'), $('tag')];
  if (!words || !tag) return;
  words.parentElement.classList.toggle('tight', !tag.hidden && words.offsetWidth + tag.offsetWidth + 10 > words.parentElement.clientWidth);
  words.parentElement.classList.toggle('along', words.textContent !== RESTS);
});

/* The score in the bar, once the board has gone under it: it never leaves. A tap goes back to the board. */
const passing = ([one]) => {
  if (!one.target.isConnected) return;
  const gone = !one.isIntersecting && one.boundingClientRect.top < 100;
  if (gone === !$('pinned').hidden) return;
  $('top').classList.toggle('tight', gone);
  $('pinned').hidden = !gone;
  if (gone) move($('pinned'), still.matches ? { opacity: 0 } : { opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }, 300);
  else appear(document.querySelector('.brand span'));
  titled();
};
const passed = (() => {
  const rootMargin = '-64px 0px 0px 0px'; // the bar's own height: in a frame it counts only where the page itself is the root
  try { return new IntersectionObserver(passing, { root: document, rootMargin }); } catch { return new IntersectionObserver(passing, { rootMargin }); }
})();
function pinned(m, quiet) {
  const { rows, words } = liveOf(m, t);
  const box = $('pinned');
  const written = () => [...box.children].map((row) => [...row.children].map((x) => x.textContent + (x.querySelector('.ball') ? '•' : '')));
  const was = written();
  box.innerHTML = [...rows].reverse().map((r) => `<span class="${r.side ? '' : 'mine'}"><em><span>${esc(r.name)}</span>${r.serves ? '<i class="ball"></i>' : ''}</em>${r.sets.map((n) => `<i class="was">${n}</i>`).join('')}${r.games >= 0 ? `<i>${r.games}</i>` : ''}${r.points ? `<b><u>${esc(r.points)}</u></b>` : ''}</span>`).join('');
  box.setAttribute('aria-label', `${words}. ${t('Back to the Board')}`);
  if (quiet || box.hidden) return;
  written().forEach((row, r) => row.forEach((x, i) => {
    if (was[r] && was[r].length === row.length && was[r][i] === x) return;
    const el = box.children[r].children[i];
    if (i) rise(el.firstElementChild || el); else if (el.querySelector('.ball')) appear(el.querySelector('.ball'), 420);
  }));
}
// the board has the room to itself until there is anything to go under it
function under() {
  const none = !up && $('word').hidden;
  $('about').hidden = !up;
  $('figure').hidden = none;
  $('tv').classList.toggle('alone', none);
  const words = $('all').firstElementChild; // the button is as wide as what it says, and changes from one to the other
  if (!none && !words.style.cssText) for (const x of words.children) if (x.offsetWidth) words.style.setProperty(`--${x.className}`, `${(x.offsetWidth + 0.5) / parseFloat(getComputedStyle(words).fontSize)}em`);
}

/* ---------- the match so far, in a sentence ---------- */
/* Three sentences as each game ends. A page left open has the first as they come, what the game meant. One that is opened has another each
   time, the match until now before the rest: never the one this browser had last.

   Apple's model writes them on the iPhone at the court, where it has one, and they come with the match: they have the sparkles, as in the
   app, which say whose they are. From the game's end until they are here the sparkles twinkle where they will be; and where none come, or
   the page is being read in another language, the words are Umpire's own (src/core/sofar.js), as is any one of the three that is missing. */
const TONGUE = WORDS[lang] ? WORDS[lang].live : ENGLISH;
const OPENED = [1, 2, 0]; // the order they come up in as the page is opened again
const LAST_HAD = 'umpire:words';
const lastHad = () => { try { return JSON.parse(localStorage.getItem(LAST_HAD)) || {}; } catch { return {}; } };
const nowHas = (what) => { try { localStorage.setItem(LAST_HAD, JSON.stringify(what)); } catch { /* then it begins again with the first */ } };

const star = (x, y, r, k = r * 0.17) => `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}z`; // (src/ui/icons.js)
const SPARKLES = `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width=".9" stroke-linejoin="round" aria-hidden="true"><path d="${star(9.6, 13.2, 8.4)}"/><path d="${star(18.6, 5.8, 4.2)}"/><path d="${star(18.4, 19.4, 3)}"/></svg>`;
const SOON = 16000; // the longest they are waited for: past it Umpire's own are up, and stay up until the next game's
const LATE = 60000; // after the last point, they aren't coming

let given = null; // what Apple's model has written, as it came with the match
let told = null; // the game whose words are up, by the points played as it ended; 'over' for the match's own, 'soon' while they are written
let telling = 0;
function worded(m, opened) {
  const own = isOver(m) ? { game: 'over', lines: [taleOf(m, statsFor(m), t)] } : soFar(m, TONGUE, t);
  const theirs = own && lang === 'en' && given && given.game === own.game ? given : null;
  const game = own && own.game;
  if (!opened && told === game) return;
  if (theirs && theirs.writing && Date.now() - m.at < LATE) {
    if (!opened && told === `soon ${game}`) return;
    clearTimeout(telling);
    told = `soon ${game}`;
    telling = setTimeout(() => { soon(); telling = setTimeout(() => { given = null; worded(match); }, SOON); }, opened ? 0 : AFTER);
    return;
  }
  const apple = theirs && theirs.lines ? linesAs(theirs.lines, m) : [];
  const words = own && { game, lines: own.lines.map((line, i) => apple[i] || line) };
  clearTimeout(telling);
  told = game;
  if (!words) { $('word').hidden = true; under(); return; } // nothing is said of a match before its first game is over
  const had = lastHad();
  const again = had.id === m.id && had.game === game;
  const n = opened ? OPENED[again ? (OPENED.indexOf(had.n) + 1) % OPENED.length : 0] : 0;
  nowHas({ id: m.id, game, n });
  const line = words.lines[n % words.lines.length];
  const mark = !!apple[n];
  if (opened) write(line, mark, true); else telling = setTimeout(() => write(line, mark), $('word').querySelector('.soon') ? 0 : AFTER);
}
function comes(fresh, quiet) {
  const box = $('word');
  for (const old of box.children) if (quiet) old.remove(); else leave(old);
  box.append(fresh);
  box.hidden = false;
  under();
}
function soon() {
  if (!$('word')) return;
  const fresh = made(`<p class="soon" aria-hidden="true"><span class="ai">${SPARKLES}</span><i></i><i></i></p>`);
  comes(fresh);
  appear(fresh, 300);
}
// the old one fades, and the new one comes in word by word, behind the sparkles where it has them
function write(line, mark, quiet) {
  const box = $('word');
  if (!box) return;
  const waited = !!box.querySelector('.soon');
  const fresh = made(`<p>${mark ? `<button class="ai" id="ai" type="button" aria-label="Written by Apple Intelligence">${SPARKLES}</button>` : ''}<span class="unseen">${esc(line)}</span><span aria-hidden="true">${line.split(' ').map((w) => `<i>${esc(w)}</i>`).join(' ')}</span></p>`);
  comes(fresh, quiet);
  // room for as many lines as it has had until now, so that the figure under it stays where it is
  const rows = Math.round(fresh.offsetHeight / parseFloat(getComputedStyle(fresh).lineHeight));
  if (rows > (Number(box.style.getPropertyValue('--rows')) || 2)) box.style.setProperty('--rows', rows);
  if (still.matches) { appear(fresh, 340); return; }
  if (!waited) fresh.querySelectorAll('.ai path').forEach((x, i) => move(x, { opacity: 0, transform: 'scale(.3)' }, HERE, 520, { delay: 120 + i * 130 }));
  fresh.querySelectorAll('i').forEach((x, i) => move(x, { opacity: 0, transform: 'translateY(.2em)', filter: 'blur(.16em)' }, HERE, 520, { delay: 160 + i * 45 }));
}

/* ---------- one figure at a time ---------- */
/* "3 of 7" and "70%": the figure itself large, what goes with it small, and each digit by itself, so that one can give way to the next.
   wide: how much room the two values take together, in the size of their own figures, with a gap between them: they are made no larger than
   fits (live.css). */
const digits = (n) => [...n].map((d) => `<em><span>${d}</span></em>`).join('');
const wide = (values) => values.reduce((n, v) => { const [, d, rest] = /^(\d+)(.*)$/.exec(v); return n + 0.62 * d.length + (rest.endsWith('%') ? 0.23 + rest.length * 0.19 : rest.length * 0.19); }, 0.4).toFixed(2);
const valueOf = (v, values) => { const [, d, rest] = /^(\d*)(.*)$/.exec(v); return `<span data-value="${v}"${values ? ` style="--wide:${wide(values)}"` : ''}><span class="unseen">${v}</span><span aria-hidden="true"><span class="n">${digits(d)}</span>${rest ? `<small>${rest.replace(/\d+/g, digits)}</small>` : ''}</span></span>`; };
const part = (share) => `flex-grow:${Math.max(0.001, share)}`;
const pips = (card) => card.points.map((side) => `<i class="${side !== card.side ? '' : side ? 'theirs' : 'you'}"></i>`).join('');
const COVERS = t('The match so far'); // under a figure with nothing more to say of it: what it covers
const sentence = (words) => `<span data-words="${esc(words)}">${words.split(' ').map((w) => `<em><span>${esc(w)}</span></em>`).join(' ')}</span>`;

function drawnOf(card, names) {
  const [a, b] = names.map(esc);
  if (card.id === 'run') return `<div class="shot run"><p class="says">${sentence(card.line)}</p><div class="pips" aria-hidden="true">${pips(card)}</div></div>`;
  if (card.id === 'set') return `<div class="shot whole-set"><div class="facing num"><p class="you"><span>${a}</span><b>${card.values[0]}</b></p><p><span>${b}</span><b>${card.values[1]}</b></p></div>
    <div class="rows">${card.rows.map((r) => `<div class="cmp"><div class="num"><b>${r.values[0]}</b><span>${esc(r.title)}</span><b>${r.values[1]}</b></div><p><i style="flex:${Math.max(0.001, r.share[0])}"></i><i style="flex:${Math.max(0.001, r.share[1])}"></i></p></div>`).join('')}</div></div>`;
  return `<div class="shot one"><div><div class="facing num"><p class="you"><span>${a}</span><b>${valueOf(card.values[0], card.values)}</b></p><p><span>${b}</span><b>${valueOf(card.values[1], card.values)}</b></p></div>
    <div class="bar" aria-hidden="true"><i style="${part(card.share[0])}"></i><i style="${part(card.share[1])}"></i></div></div>
    <p class="line">${sentence(card.line)}</p></div>`;
}

/* One thing gives way to another where it stands. way: 1 up, -1 down, 0 only fading. */
const HERE = { opacity: 1, transform: 'none', filter: 'blur(0)' };
function pass(from, to, way = 0) {
  const away = (n) => (still.matches || !way ? { opacity: 0 } : { opacity: 0, transform: `translateY(${n * way * 0.26}em)`, filter: 'blur(.05em)' });
  const { opacity } = getComputedStyle(from); // it may itself be on its way in
  if (from.parentElement !== to.parentElement) to.after(from);
  from.setAttribute('aria-hidden', 'true');
  move(from, { ...HERE, opacity }, away(-1), way ? 380 : 200, { fill: 'forwards' }).finished.then(() => from.remove(), () => from.remove());
  move(to, away(1), HERE, way ? 560 : 340, { delay: way ? 60 : 140 });
}
const stays = (box) => [...box.children].filter((x) => !x.hasAttribute('aria-hidden')).pop(); // but for what is on its way out
// a figure's own number, digit by digit where it has as many of them as before
const counts = (v) => (v.match(/\d+/g) || []).map(Number);
function rolls(b, v, values, another) {
  const old = stays(b);
  const was = old.dataset.value;
  if (was === v && !another) return;
  const fresh = made(valueOf(v, values));
  b.append(fresh);
  if (another) { pass(old, fresh); return; }
  const [from, to] = [was, v].map(counts);
  const at = to.findIndex((n, i) => n !== from[i]);
  const way = to[at] > from[at] ? 1 : -1;
  if (was.replace(/\d/g, '0') !== v.replace(/\d/g, '0')) { pass(old, fresh, way); return; }
  const [a, z] = [old, fresh].map((x) => [...x.querySelectorAll('em>span')]);
  z.forEach((d, i) => { if (a[i].textContent !== d.textContent) pass(a[i], d, way); });
  old.remove();
}
// a sentence: only the word that has changed, where all but one are as they were ("8 of the last 10" and then "9 of the last 10"). Under
// another figure it is another sentence, however alike they are
function says(p, words, another) {
  const old = stays(p);
  const [was, is] = [old.dataset.words, words].map((x) => x.split(' '));
  if (was.join(' ') === words && !another) return;
  const fresh = made(sentence(words));
  p.append(fresh);
  const others = is.map((w, i) => i).filter((i) => is[i] !== was[i]);
  if (another || was.length !== is.length || others.length > 1) { pass(old, fresh); return; }
  const [a, z] = [old, fresh].map((x) => x.querySelectorAll('em>span')[others[0]]);
  pass(a, z, Math.sign(parseInt(is[others[0]], 10) - parseInt(was[others[0]], 10)) || 0);
  old.remove();
}
/* What is up takes another card without giving up its place: the same figure with its numbers as they now are, or another figure under the
   same two names. */
function kept(shot, card, another) {
  if (card.id === 'set') return;
  if (card.id === 'run') {
    // the row goes along by one, the latest coming in at its right
    const row = shot.querySelector('.pips');
    const [first, second] = row.children;
    const step = second ? second.offsetLeft - first.offsetLeft : 0;
    const full = row.children.length >= card.points.length;
    const left = first.offsetLeft;
    row.innerHTML = pips(card);
    if (!still.matches) for (const x of row.children) move(x, { transform: `translateX(${full ? step : step / 2}px)` }, { transform: 'none' }, 700);
    appear(row.lastElementChild, 700);
    if (full) {
      first.style.cssText = `position:absolute;left:${left}px`;
      row.append(first);
      move(first, { opacity: 1, transform: 'none' }, { opacity: 0, transform: still.matches ? 'none' : `translateX(${-step}px)` }, 500, { fill: 'forwards' }).finished.then(() => first.remove(), () => first.remove());
    }
    says(shot.querySelector('.says'), card.line);
    return;
  }
  shot.querySelectorAll('.facing b').forEach((b, side) => rolls(b, card.values[side], card.values, another));
  shot.querySelectorAll('.bar i').forEach((i, side) => { i.style.cssText = part(card.share[side]); });
  says(shot.querySelector('.line'), card.line, another);
}

let up = null; // { card, shot }: what is on show
let turn = null; // { cards, at }: those shown in turn at a change of ends, and how far through them it is
let [coming, moving, turning] = [0, 0, 0];
function bring(cards, quiet) {
  for (const x of [coming, moving, turning]) clearTimeout(x);
  turn = null;
  if (open && cards.length) { if (quiet) tabled(match, true); else coming = setTimeout(() => tabled(match), AFTER); return; }
  if (open) opens(false, true); // back to a match's first points
  if (quiet) put(cards, 0, true);
  else coming = setTimeout(() => put(cards, 0, false), AFTER);
}
const one = (card) => card.id !== 'run' && card.id !== 'set'; // a figure, as most of them are
function put(cards, at, quiet, gently) {
  const box = $('shots');
  if (!box) return;
  const given = cards[at];
  const card = given && one(given) && !given.line ? { ...given, line: COVERS } : given;
  if (!card) { box.replaceChildren(); up = null; titled(); under(); return; } // the first points of a match
  $('figure').hidden = false; // what comes up is made to fit it
  const same = up && up.card.id === card.id;
  // it comes up as it was before the point, and then what has changed in it moves
  const first = !quiet && !at && !same && card.was && card.was.values.join() !== card.values.join() ? { ...card, ...card.was, line: given.line ? '' : COVERS } : card;
  if (!quiet && up && up.shot.isConnected && (same || (one(up.card) && one(card)))) {
    if (up.card !== card) kept(up.shot, first, up.card.id !== card.id);
    up = { card, shot: up.shot };
  } else {
    const shot = made(drawnOf(first, sideLabels(match.setup, t)));
    for (const old of box.querySelectorAll('.shot')) { if (quiet) old.remove(); else leave(old); }
    box.append(shot);
    // of a set's rows, as many as there is room for in the panel as it is: two at the least
    box.style.contain = 'size';
    shot.style.cssText = 'align-self:start;min-height:0';
    for (let rows; shot.offsetHeight > box.clientHeight && (rows = shot.querySelectorAll('.cmp')).length > 2;) rows[rows.length - 1].remove();
    box.style.contain = shot.style.cssText = '';
    if (!quiet) move(shot, { opacity: 0 }, { opacity: 1 }, 320, { delay: 160 });
    up = { card, shot };
  }
  if (first !== card) { const { shot } = up; moving = setTimeout(() => { if (shot.isConnected && up.card === card) kept(shot, card); }, MOVES); }
  titled(quiet && !gently);
  under();
  dots(box, cards.length, at, quiet);
  turn = at + 1 < cards.length ? { cards, at: at + 1 } : null;
  goOn();
}
function goOn() { clearTimeout(turning); if (turn) turning = setTimeout(() => put(turn.cards, turn.at, false), TURN); }
function dots(box, n, at, quiet) {
  let row = box.querySelector('.dots');
  if (n < 2) { if (row) { if (quiet) row.remove(); else leave(row); } return; }
  if (!row || row.children.length !== n) {
    row?.remove();
    row = made(`<div class="dots" aria-hidden="true">${'<i></i>'.repeat(n)}</div>`);
    box.append(row);
    if (!quiet) appear(row, 400);
  }
  [...row.children].forEach((x, i) => x.classList.toggle('on', i === at));
}

/* ---------- every figure at once ---------- */
/* What is up opens into all of them, where it is: its names, its numbers and its bar go to their own row of the site's table of a match, and
   the other rows come out from beside it. On a phone they have the screen, the score being in the bar above; where a screen is wide they stand
   beside the board, which stays. A new point moves only what it has changed: a number rolls, a bar glides, and a row there was nothing to put
   in until now makes room for itself. It closes the same way, to what is up by then. */
const GROWS = 620;
const SPRING = 'cubic-bezier(.32,.72,0,1)';
const LEFT_OPEN = 'umpire:all'; // it is open again when the page is refreshed
let open = (() => { try { return sessionStorage.getItem(LEFT_OPEN) === '1'; } catch { return false; } })();
let from0 = 0; // how far down the page was when it opened, which is where it closes to

// where a thing lies on the page, however it may be moving
const topOf = (el) => { let y = 0; for (let x = el; x; x = x.offsetParent) y += x.offsetTop; return y; };
const unseen = () => { const board = $('board').querySelector('.board'); return topOf(board) + board.offsetHeight - scrollY < 64; };
// the heading of what is up; and while the board is out of sight, what the next point may win, as the board's own tag has it
function titled(quiet) {
  const h2 = $('title');
  if (!h2 || !up) return;
  const tag = open && unseen() && $('tag').dataset.words;
  const words = tag || (open ? t('All Statistics') : up.card.id === 'run' ? t('Last {n} Points', { n: up.card.points.length }) : up.card.title);
  const as = tag ? `matters${$('tag').classList.contains('theirs') ? ' theirs' : ''}` : '';
  const old = h2.firstElementChild && stays(h2);
  if (old && old.textContent === words && old.className === as) return;
  const fresh = made(`<span class="${as}">${esc(words)}</span>`);
  h2.append(fresh);
  if (!old) return;
  if (quiet) h2.replaceChildren(fresh); else pass(old, fresh);
}

const keyOf = (x) => (x.matches('.pair') ? '' : (x.querySelector('h2,.num>span') || x.firstElementChild).firstChild.textContent);
const valued = (x) => { for (const b of x.querySelectorAll('.cmp>.num>b')) b.innerHTML = valueOf(b.textContent); for (const p of x.querySelectorAll('.foot')) p.innerHTML = sentence(p.textContent); };
// room is made for what is new, and closes up after what has gone
function unfolds(el, way = 1) {
  const gap = el.matches('.stack') ? { marginBottom: '-16px' } : {};
  if (still.matches) return way > 0 ? appear(el, 420) : leave(el);
  const steps = [{ height: '0px', paddingBlock: '0px', opacity: 0, ...gap }, { height: `${el.offsetHeight}px`, opacity: 1 }];
  el.style.overflow = 'clip';
  if (way < 0) el.setAttribute('aria-hidden', 'true');
  return el.animate(way > 0 ? steps : steps.reverse(), { duration: 520, easing: SPRING, fill: 'both' }).finished.then((a) => { if (way < 0) el.remove(); else { el.style.overflow = ''; a.cancel(); } }, () => {});
}
/* What a box holds, told of again: what is there stays, and is given what it now says; what is new comes in where it belongs. */
function into(box, list, quiet, renew) {
  const here = new Map([...box.children].filter((x) => !x.hasAttribute('aria-hidden')).map((x) => [x.dataset.key, x]));
  let before = null;
  for (const x of [...list]) {
    const key = keyOf(x);
    const own = here.get(key) || x;
    if (own === x) { x.dataset.key = key; valued(x); for (const row of x.querySelectorAll('.panel>*')) row.dataset.key = keyOf(row); } else { here.delete(key); renew(own, x); }
    if (before ? before.nextElementSibling !== own : box.firstElementChild !== own) { if (before) before.after(own); else box.prepend(own); }
    if (own === x && !quiet) unfolds(own);
    before = own;
  }
  for (const x of here.values()) { if (quiet) x.remove(); else unfolds(x, -1); }
}
function row(own, x) {
  if (own.matches('.cmp')) {
    const news = x.querySelectorAll('.num>b');
    own.querySelectorAll('.num>b').forEach((b, i) => rolls(b, news[i].textContent));
    const shares = x.querySelectorAll('p>i');
    own.querySelectorAll('p>i').forEach((i, n) => { i.style.flex = shares[n].style.flex; });
  }
  if (own.matches('.four') && own.textContent !== x.textContent) { own.innerHTML = x.innerHTML; fitFour(); appear(own, 420); }
  if (own.matches('.kv')) for (const part of ['small', 'b']) {
    const [a, z] = [own, x].map((el) => el.querySelector(part));
    if (a && z && a.textContent !== z.textContent) { a.textContent = z.textContent; appear(a, 420); }
  }
}
function group(own, x) {
  into(own.querySelector('.panel'), x.querySelector('.panel').children, false, row);
  const [a, z] = [own, x].map((el) => el.querySelector('.foot:not([aria-hidden])'));
  if (a && z) says(a, z.textContent);
  else if (z) { z.innerHTML = sentence(z.textContent); own.append(z); unfolds(z); } else if (a) unfolds(a, -1);
}
function tabled(m, quiet) {
  const box = document.createElement('template');
  box.innerHTML = groupsOf(m).map((g) => g.html).join('');
  const [first, ...rest] = box.content.children;
  if (!first) return;
  if (quiet) { $('table').replaceChildren(); $('groups').replaceChildren(); }
  into($('table'), first.querySelector('.panel').children, quiet, row);
  into($('groups'), rest, quiet, group);
  fitFour();
}

const lies = () => getComputedStyle($('tv')).display === 'grid'; // the board and the figures side by side
const rowOf = (title) => (title ? [...$('table').children].find((x) => x.dataset.key === title) : null);
// what a figure has in both: the two names, each number in its two parts, and the bar
function pieces(title) {
  const root = title && (open ? rowOf(title) : up.shot);
  if (!root) return [];
  return [
    ...(open ? $('table') : root).querySelectorAll(open ? '.pair>span' : '.facing p>span'),
    ...[...root.querySelectorAll(open ? '.num>b' : '.facing b')].flatMap((b) => ['.n', 'small'].map((x) => stays(b).querySelector(x))),
    root.querySelector(open ? 'p' : '.bar'),
  ];
}
const stands = (title) => ({
  ...Object.fromEntries(['column', 'figure', 'about', 'shots', 'table', 'groups'].map((id) => [id, $(id).getBoundingClientRect()])),
  pieces: pieces(title).map((el) => el && { r: el.getBoundingClientRect(), size: parseFloat(getComputedStyle(el).fontSize) }),
  stuck: $('about').classList.contains('stuck'),
});
/* How far down the page is with every figure open: the card under the bar, and further where the row it opened from would be off the foot. */
function home() {
  if (!open || lies()) return 0;
  const bar = document.fullscreenElement ? 0 : $('top').offsetHeight;
  const top = $('figure').getBoundingClientRect().top + scrollY;
  const own = up && rowOf(up.card.title);
  const foot = parseFloat(getComputedStyle(body).getPropertyValue('--foot')) || 12;
  return Math.max(top - bar - 8, own ? own.getBoundingClientRect().bottom + scrollY + foot - innerHeight : 0);
}
// a screen turned round, or a window made another size, with every figure open
function fitted() {
  if (!open || !$('tv')) return;
  const y = scrollY;
  stood();
  scrollTo(0, y);
  sticks();
}
// the board keeps the height it has with one figure beside it
function stood() {
  const [tv, board] = [$('tv'), $('board')];
  tv.classList.remove('spread');
  tv.style.setProperty('--stood', `${board.offsetHeight}px`);
  tv.style.setProperty('--sits', `${board.getBoundingClientRect().top + scrollY}px`);
  tv.classList.toggle('spread', open);
}

let going = []; // what is moving as it opens or closes
let resting = 0;
function opens(to, quiet) {
  const tv = $('tv');
  if (!tv || (to && !up)) return;
  if (still.matches && !quiet) {
    const y = scrollY;
    dissolve(() => { change(to); if (to) from0 = y; scrollTo(0, to ? home() || y : Math.min(y, from0)); titled(true); });
    return;
  }
  const card = to ? up.card : said.cards[0]; // what it opens from, or closes to
  const title = card && one(card) ? card.title : '';
  const was = quiet ? null : stands(title);
  const ghosts = quiet ? [] : (to ? ['shots'] : ['table', 'groups']).map((id) => ghostOf($(id), was, title));
  rests();
  const y = scrollY;
  change(to);
  if (quiet) return;
  const beside = lies();
  const moves = beside ? $('column') : tv;
  if (to) from0 = y;
  scrollTo(0, to ? (beside ? y : home()) : Math.min(y, from0));
  titled();
  const is = stands(title);
  // from further down the page, the card closes from the top of itself, not from all that way up
  const far = !to && was.stuck;
  const by = (far ? (beside ? is.figure.top : $('top').offsetHeight + 8) : was.figure.top) - is.figure.top;
  for (const x of ghosts) x.style.top = `${parseFloat(x.dataset.top) - is[x.dataset.in].top - by}px`;
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const shows = new Set([...$('table').children, ...$('groups').children].filter(seen));
  // while the card takes its new height, what is in it keeps the one it will have
  const inside = $(to ? 'table' : 'shots');
  inside.style.cssText = `flex:none;height:${is[inside.id].height}px`;
  tv.classList.add('moving');
  $('top').classList.add('on');
  const go = (el, first, last, more) => { const a = el.animate([first, last], { duration: GROWS, easing: SPRING, fill: 'backwards', ...more }); going.push(a); return a; };
  const NONE = { transform: 'none' };
  if (by) go(moves, { transform: `translateY(${by}px)` }, NONE);
  go($('figure'), { height: `${was.figure.height}px` }, { height: `${is.figure.height}px` });
  const slid = was.about.top - is.about.top - by; // where the heading had stuck under the bar
  if (Math.abs(slid) > 1) go($('about'), { transform: `translateY(${slid}px)` }, NONE);
  if (far) go($('word'), { opacity: 0 }, { opacity: 1 }, { delay: 180, duration: 320 });
  // the figure itself, where it could be seen
  const bar0 = was.pieces.at(-1)?.r;
  const own = bar0 && bar0.top > $('top').offsetHeight + 24 && bar0.top < innerHeight ? pieces(title) : [];
  own.forEach((el, i) => {
    const [a, z] = [was.pieces[i], is.pieces[i]];
    if (!el || !a || !z) { if (el) go(el, { opacity: 0 }, { opacity: 1 }, { delay: 200, duration: 300 }); return; }
    const bar = i === own.length - 1;
    const [w, h] = bar ? [a.r.width / z.r.width, a.r.height / z.r.height] : [a.size / z.size, a.size / z.size];
    el.style.transformOrigin = '0 50%';
    go(el, { transform: `translate(${a.r.left - z.r.left}px,${(a.r.top + a.r.bottom - z.r.top - z.r.bottom) / 2 - by}px) scale(${w},${h})` }, NONE);
  });
  // and what is around it
  if (to) {
    const rows = [...$('table').children];
    const mine = rowOf(title);
    const at = mine ? rows.indexOf(mine) : 0;
    rows.forEach((x, i) => {
      if (x === mine && own.length) { x.classList.add('lifted'); go(x.querySelector('.num>span'), { opacity: 0 }, { opacity: 1 }, { delay: 220, duration: 320 }); return; }
      if ((!i && own.length) || !shows.has(x)) return;
      const late = { delay: i < at && own.length ? 110 + 130 * i / at : 60 + 28 * Math.abs(i - at) }; // those above it once it has gone by
      go(x, { opacity: 0, transform: `translateY(${Math.sign(at - i) * 18}px)` }, { opacity: 1, transform: 'none' }, { duration: 480, ...late });
      x.querySelectorAll('p>i').forEach((b) => go(b, { flexGrow: 0.5 }, { flexGrow: getComputedStyle(b).flexGrow }, { duration: 800, ...late }));
    });
    [...$('groups').children].forEach((x, i) => { if (shows.has(x)) go(x, { opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }, { delay: 180 + 50 * i, duration: 520 }); });
  } else if (own.length) go(up.shot.querySelector('.line'), { opacity: 0 }, { opacity: 1 }, { delay: 260, duration: 300 });
  else go(up.shot, { opacity: 0 }, { opacity: 1 }, { delay: 160, duration: 360 });
  for (const x of ghosts) { if (own.length) x.classList.add('without'); $(x.dataset.in).append(x); move(x, { opacity: 1 }, { opacity: 0 }, 140, { easing: 'ease-out', fill: 'forwards' }).finished.then(() => x.remove(), () => x.remove()); }
  resting = setTimeout(rests, Math.max(...going.map((a) => a.effect.getComputedTiming().endTime)) + 40);
}
// it is open or closed, or is cut short there by something else
function rests() {
  clearTimeout(resting);
  const were = going;
  going = [];
  for (const a of were) a.cancel();
  for (const x of document.querySelectorAll('.tv .ghost')) x.remove();
  $('tv')?.classList.remove('moving');
  for (const id of ['table', 'shots']) if ($(id)) $(id).style.cssText = '';
  document.querySelector('.lifted')?.classList.remove('lifted');
  scrolled();
}
function change(to) {
  if (to) { stood(); tabled(match, true); }
  open = to;
  try { sessionStorage.setItem(LEFT_OPEN, to ? '1' : ''); } catch { /* then it opens closed */ }
  $('tv').classList.toggle('spread', to);
  $('all').setAttribute('aria-expanded', to);
  $('all').setAttribute('aria-label', t(to ? 'Show Less' : 'Show All Statistics'));
  for (const x of [coming, moving, turning]) clearTimeout(x);
  if (!to) put(said.cards, 0, true, true);
  sticks();
}
// what was there, where it was, to fade as the rest moves
function ghostOf(el, was, title) {
  const on = el.id === 'groups' ? 'column' : 'figure';
  const ghost = el.cloneNode(true);
  for (const x of [ghost, ...ghost.querySelectorAll('[id]')]) x.removeAttribute('id');
  const [a, z] = [was[el.id], was[on]];
  ghost.dataset.top = a.top;
  ghost.className += ' ghost';
  ghost.dataset.in = on;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.cssText = `left:${a.left - z.left}px;width:${a.width}px;height:${a.height}px`;
  for (const x of ghost.children) if (title && x.dataset.key === title) x.classList.add('mine');
  return ghost;
}
// the heading and its button stay under the bar as the rows go by
function sticks() { const a = $('about'); if (a) a.classList.toggle('stuck', open && a.offsetTop > ($('word').hidden ? 0 : $('word').offsetHeight) + 1); }

/* ---------- hear the calls ---------- */
/* Each new point is called as it was on court, from the umpire's own recordings: the last of them alone, where several came at once. One
   <audio> says everything: iPhone lets it go on by itself once it has played in a tap. */
const sound = new Audio();
let on = false;
let list = [];
let gap = 0;
let awake = null;
let saying = false; // a recording is being said
function call(ids) { list = [...ids]; if (!saying || !sound.currentTime) { clearTimeout(gap); next(); } } // one that has begun is said to its end
function next() {
  const id = list.shift();
  $('hear')?.classList.toggle('saying', !!id);
  saying = !!id;
  if (!id) return;
  sound.src = `/voice/${id}.mp3`;
  sound.play()?.catch((e) => {
    if (e.name === 'AbortError') return; // the next call has begun
    if (e.name === 'NotAllowedError') { turned(false); toast(t('This browser won’t play the calls. Try again.')); } else next(); // one that can't be had is passed over
  });
}
sound.addEventListener('ended', () => { saying = false; gap = setTimeout(next, PAUSE); });
function hush() { clearTimeout(gap); list = []; saying = false; sound.pause(); $('hear')?.classList.remove('saying'); }
function hearing() {
  const b = $('hear');
  if (!b) return;
  b.classList.toggle('on', on);
  b.querySelector('span').innerHTML = on ? `${t('Calls On')}<span class="unseen">. ${t('Turn Them Off')}</span>` : t('Hear the Calls');
  for (const x of [$('board').querySelector('[role=status]'), $('word')]) x.setAttribute('aria-live', on ? 'off' : 'polite'); // said once, by one of the two
  roomFor();
}
function turned(to) {
  on = to;
  if (!on) hush();
  hearing();
  stayAwake();
}
// Whoever is listening isn't touching the screen: it stays lit meanwhile, where the browser lets it.
async function stayAwake() {
  if (document.featurePolicy && !document.featurePolicy.allowsFeature('screen-wake-lock')) return; // a frame that may not ask
  try {
    if (on && !document.hidden) awake = await navigator.wakeLock.request('screen');
    else if (awake) { await awake.release(); awake = null; }
  } catch { /* then it dims as it always does */ }
}
document.addEventListener('visibilitychange', () => { if (on) stayAwake(); });

/* ---------- full screen, for a television or an iPad by the net ---------- */
async function larger() {
  try { await (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()); } catch { toast(t('Full screen isn’t available here.')); }
}
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement;
  body.classList.toggle('full', full);
  $('larger')?.setAttribute('aria-label', t(full ? 'Exit Full Screen' : 'Full Screen'));
  fitted();
  scrollTo(0, 0);
});

/* ---------- the page ---------- */
export function show(m, { words = null, news = '', toast: said0 = toast } = {}) {
  toast = said0;
  const now = JSON.stringify([m.id, m.won, m.faults, m.shots, m.second, m.waits, m.order, m.ended, m.setup, words, news]);
  const first = !$('tv') || !$('flow') === !!m.won || match?.id !== m.id;
  if (!first && now === heard) return;
  heard = now;
  given = words;
  clearTimeout(lasting);
  lasting = 0;
  const same = !first && match.won === m.won && match.faults === m.faults && match.shots === m.shots && match.ended === m.ended;
  const further = !first && m.won.length > match.won.length;
  if (first && going.length) rests();
  match = m;
  if (first) { frame(m, news); [up, told] = [null, null]; if (on) stayAwake(); }
  score(m, news, first);
  if (same) { worded(m); return; } // only the serve, the connection, or what is written of it
  said = showOf(m, t);
  $('board').querySelector('[role=status]').textContent = [liveOf(m, t).words, said.matters?.words].filter(Boolean).join('. ');
  tagged(said.matters, news, first);
  pinned(m, first);
  drawn(further);
  if (first && open) { open = false; put(said.cards, 0, true); if (up) opens(true, true); } // the page is drawn again as it was left
  else bring(said.cards, first);
  titled(first);
  worded(m, first);
  if (on && further) call(called(m));
}

/* The page as it was fades from over the page as it now is, where it was on the screen. */
function dissolve(changes) {
  let was = null;
  if ($('tv') && !document.hidden) {
    const r = page.getBoundingClientRect();
    const old = page.cloneNode(true);
    old.removeAttribute('tabindex');
    for (const x of [old, ...old.querySelectorAll('[id]:not(svg *)')]) x.removeAttribute('id'); // the new page's are the only ones
    old.style.cssText = `position:absolute;left:${r.left}px;top:${r.top}px;width:${r.width}px;margin:0`;
    was = made('<div class="follow was-here" aria-hidden="true" inert></div>');
    was.append(old);
  }
  changes();
  if (!was) return;
  body.append(was);
  move(was, { opacity: 1 }, { opacity: 0 }, 360, { easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => was.remove(), () => was.remove());
}

/* It is over. */
export function lasts(m, then) {
  if (lasting) return true;
  if (!$('tv') || !match || match.id !== m.id || isOver(match) || document.hidden) return false;
  if (!stateOf(m).over || m.won.length <= match.won.length) { if (on) call(called(m)); return false; }
  show(m);
  lasting = setTimeout(() => { lasting = 0; then(); }, OVER);
  return true;
}
/* The live page fades from over the one a finished match has: the card stays where it is, and only what is on it changes. Whoever is reading
   further down stays there, as far from the page's foot as before. */
export function finished(draws) {
  if (!$('tv')) { draws(); return; }
  const reading = $('board').getBoundingClientRect().bottom <= 0;
  const tall = document.documentElement.scrollHeight;
  dissolve(() => {
    gone();
    draws();
    if (reading) scrollBy(0, document.documentElement.scrollHeight - tall); else scrollTo(0, 0);
  });
  // what is being said is said to its end; and the finished page has no button for the full screen
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
function gone() {
  for (const x of [coming, moving, turning, telling, lasting]) clearTimeout(x);
  lasting = 0;
  if (going.length) rests();
  [match, up, turn, heard] = [null, null, null, ''];
  if (awake) { awake.release().catch(() => {}); awake = null; }
  if ($('pinned')) $('pinned').hidden = true;
  $('top').classList.remove('tight');
  body.classList.remove('follow');
}
export function away() { if (match) { hush(); gone(); } }

let width = innerWidth;
addEventListener('resize', () => {
  if (!$('tv') || (innerWidth === width && !lies())) return; // only the browser's own bars, coming or going
  width = innerWidth;
  if (going.length) rests();
  $('word').style.removeProperty('--rows');
  roomFor();
  fitted();
});
page?.addEventListener('click', (e) => {
  if (!$('tv')) return;
  const b = e.target.closest('button');
  if (b ? b.id === 'all' : e.target.closest('#shots')) opens(!open);
  if (!b) return;
  if (b.id === 'hear') {
    turned(!on);
    if (on) call(called(match)); // the last of them at once, which is also what lets the rest be heard
    $('toast').textContent = t(on ? 'Each new point is called aloud.' : 'The calls are off.'); // for VoiceOver: the button shows it, and is heard
  }
  if (b.id === 'larger') larger();
  if (b.id === 'ai') toast('Written by Apple Intelligence on iPhone, from this match’s score. It can make mistakes.'); // (there are none but in English)
});
function scrolled() { if (!$('tv')) return; $('top').classList.toggle('on', scrollY > 12 || going.length > 0); sticks(); }
addEventListener('scroll', scrolled, { passive: true });
