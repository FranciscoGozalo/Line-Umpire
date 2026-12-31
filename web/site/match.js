/* A match as the pages draw it, from Umpire's own rules: the same figures, sentence and line as in the app. */
import { partsOf, unseenWords } from '../../src/core/figures.js';
import { liveOf } from '../../src/core/live.js';
import { formatWords, resultOf, sideLabels, sideNames, winnerOf } from '../../src/core/match.js';
import { flowIn, marksOf, placed, setEnds, setWords, standing, through } from '../../src/core/chart.js';
import { long, momentsOf, playersTable, taleOf } from '../../src/core/stats.js';
import { statsFor } from '../../src/core/players.js';
import { inParagraphs, summaryOf, writable } from '../../src/core/summary.js';
import { esc } from '../shared/shell.js';
import { LOCALE, lang, sides, t, voice } from './tongue.js';

const cap = (words) => words.charAt(0).toUpperCase() + words.slice(1);
export const day = (id, whole) => cap(new Date(id).toLocaleDateString(LOCALE, whole ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' }));
const dayAlone = (id) => cap(new Date(id).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }));
export const month = (id) => cap(new Date(id).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }));
// where nothing beside it says which year
export const dated = (id) => new Date(id).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
export const addressOf = (id) => id.replace(/\D/g, '');

/* A match as anybody but whoever scored it reads it: a side with no name is the first or the second, never you or them. Your own are drawn as
   they are. */
export function toAnyone(match) {
  if (match.setup.players.every((pair) => pair.some(Boolean))) return match;
  const two = match.setup.kind === 'doubles';
  return { ...match, setup: { ...match.setup, players: match.setup.players.map((pair, side) => (pair.some(Boolean) ? pair : [t(two ? 'Pair {n}' : 'Player {n}', { n: side + 1 }), ''])) } };
}
const labels = (m) => sideLabels(m.setup, t);
const versus = (m) => labels(m).join(` ${t('v')} `);
function wonBy(m, side) {
  if (side == null) return versus(m);
  const name = sideNames(m.setup)[side];
  return t('{name} won', { name: name || (side ? 'They' : 'You'), named: !!name, side, many: !!name && name.includes(' & '), doubles: m.setup.kind === 'doubles' });
}
/* For a link's preview, which a chat keeps as it was when it was sent: of a match being played it says that it can be followed and never the
   score, and of one that is over who won. */
export function said(kept, live) {
  const match = toAnyone(kept);
  const r = resultOf(match);
  if (live || !r) return { title: t('{match}, live', { match: versus(match) }), about: t('Follow every point in your browser. No app needed.') };
  const w = r.winner == null ? 0 : r.winner;
  return { title: `${wonBy(match, r.winner)} ${r.sets.map((g) => `${g[w]}–${g[1 - w]}`).join(' ')}`, about: `${versus(match)}, ${dayAlone(match.id)}. ${t(r.winner == null ? 'See how it went, game by game.' : 'See how it was won, game by game.')}` };
}

// the first page's match followed live begins this many points before its last (app.js crowd)
export const FROM = 7;

let n = 0;
function halves(base, w, h) { const id = `h${++n}`; return { id, defs: `<clipPath id="${id}a"><rect x="-4" y="-4" width="${w + 8}" height="${base + 4}"/></clipPath><clipPath id="${id}b"><rect x="-4" y="${base}" width="${w + 8}" height="${h - base + 4}"/></clipPath>` }; }
function spark(m) {
  const { base, path } = flowIn(statsFor(m).flow, 84, 26, 1.5, 2);
  const { id, defs } = halves(base, 84, 26);
  return `<svg viewBox="0 0 84 26" aria-hidden="true"><defs>${defs}</defs><path d="M2 ${base}H82" stroke="var(--line)"/><path clip-path="url(#${id}a)" d="${path}" fill="none" stroke="var(--you)" stroke-width="1.6"/><path clip-path="url(#${id}b)" d="${path}" fill="none" stroke="var(--faint)" stroke-width="1.6"/></svg>`;
}
export function rowOf(m, at) {
  const r = resultOf(m);
  const names = labels(m);
  const sets = r.sets.map((g) => `<i><span class="mine ${g[0] < g[1] ? 'lost' : ''}">${g[0]}</span><span class="${g[1] < g[0] ? 'lost' : ''}">${g[1]}</span></i>`).join('');
  return `<li><a class="row" href="/matches/${addressOf(m.id)}"${at ? ' aria-current="true"' : ''}><span class="who"><span class="mine">${esc(names[0])}</span><span>${esc(names[1])}</span></span><span class="sets num">${sets}</span><span class="when">${day(m.id)} · ${long(r.minutes)}</span>${spark(m)}</a></li>`;
}
const compared = (r) => `<div class="cmp"><div class="num"><b>${esc(t(r.values[0]))}</b><span>${esc(t(r.title))}</span><b>${esc(t(r.values[1]))}</b></div><p><i style="flex:${Math.max(0.001, r.share[0])}"></i><i style="flex:${Math.max(0.001, r.share[1])}"></i></p></div>`;
const part = (title, inside, foot) => `<div class="stack" style="gap:8px">${title ? `<h2 class="sub">${title}</h2>` : ''}<div class="panel">${inside}</div>${foot ? `<p class="foot">${foot}</p>` : ''}</div>`;
const table = (rows, names) => `<div class="pair"><span>${esc(names[0])}</span><span>${esc(names[1])}</span></div>${rows.map(compared).join('')}`;
// in doubles, how each of the four served, the best of them in full
const four = ({ names, sides, rows }) => `<div class="four num" role="table" aria-label="${t('How each player served')}"><div role="row">${names.map((n, i) => `<span role="columnheader"${sides[i] ? '' : ' class="mine"'}>${esc(n)}</span>`).join('')}</div>${rows.map((r) => `<div role="row"><span role="rowheader">${esc(t(r.title))}</span>${r.values.map((v, i) => `<span role="cell" class="${r.best[i] ? 'best' : ''}${sides[i] ? '' : ' mine'}">${esc(t(v))}</span>`).join('')}</div>`).join('')}</div>`;

/* A match being played, as the scoreboard has it, the first of the two first. alone: the board by itself, as the first page shows it,
   with nothing said as it changes and no heading of its own. */
export function boardOf(m, said, alone = false) {
  const { title, words, rows } = liveOf(m, t);
  const [top, foot] = [...rows].reverse();
  const row = (r) => `<div class="side${r.side ? '' : ' mine'}"><span class="who">${esc(r.name)}${r.serves ? '<i class="ball"></i>' : ''}</span>${r.sets.map((n) => `<span class="was">${n}</span>`).join('')}${r.games >= 0 ? `<span class="games">${r.games}</span>` : ''}<b class="${r.behind ? 'behind' : ''}">${esc(r.points)}</b></div>`;
  const now = `<p class="sides"><i class="now"></i><b>${t('Live')}</b> · ${esc(title)}</p>`;
  const board = `<div class="board num" aria-hidden="true">${row(top)}${row(foot)}</div>`;
  if (alone) return `<div class="card">${now}${board}</div>`;
  return `<section class="card">${now}<h1 class="unseen">${esc(rows[1].name)} ${t('v')} ${esc(rows[0].name)}</h1><p class="unseen" role="status">${esc(words)}</p>
    ${board}
    ${m.won ? `<div class="over num"><b id="flow-say">${t('Point by point')}</b><span id="heard">${said}</span></div><div class="flow" id="flow" data-label="${t('The match so far, point by point')}"></div><div class="under" id="flow-sets" aria-hidden="true"></div>` : `<div class="over"><span id="heard">${said}</span></div>`}</section>`;
}

// h: its heading's level where it stands under another, as on the first page
export function cardOf(m, h = 'h1') {
  const r = resultOf(m);
  const names = labels(m);
  return `<section class="card"><p class="sides"><b>${esc(names[0])}</b> ${t('v')} ${esc(names[1])}</p><${h} class="h1">${esc(r.winner == null ? t('Not Finished') : wonBy(m, r.winner))}</${h}>
    <div class="big num">${r.sets.map((g) => `<span><b>${g[0]}</b>–${g[1]}</span>`).join('')}</div>
    <p class="tale">${esc(taleOf(m, statsFor(m), t))}</p>
    <div class="over num"><b id="flow-say">${t('Point by point')}</b><span>${long(r.minutes)}</span></div>
    <div class="flow" id="flow" data-label="${t('The match point by point')}"></div><div class="under" id="flow-sets" aria-hidden="true"></div></section>`;
}
// The match in a paragraph or two, of Umpire's own writing: what is written on iPhone stays there.
export const wordsOf = (m) => (writable(m) ? `<section class="panel told">${inParagraphs(voice ? summaryOf(m, sides(m), voice) : summaryOf(m)).map((p) => `<p>${esc(p)}</p>`).join('')}</section>` : '');
/* Its numbers, in the same parts as in the app (src/core/figures.js): each { tall, html }, the first of them what tells the match. */
export function groupsOf(m) {
  const st = statsFor(m);
  if (!st) return [];
  const names = labels(m);
  const players = playersTable(st);
  const moments = momentsOf(m, st, t);
  const parts = [
    ...partsOf(m, st).map((p) => ({ tall: p.rows.length + 1, html: part(p.title && esc(t(p.title)), table(p.rows, names), [p.footer && esc(t(p.footer)), p.id === 'all' && st.unseen ? t(unseenWords(st)) : null].filter(Boolean).join(' ')) })),
    moments.length && { tall: moments.length + 1, html: part(t('Moments'), moments.map((x) => `<div class="kv num"><span>${esc(x.label)}<small>${esc(x.line)}</small></span><b>${esc(x.big)}</b></div>`).join('')) },
  ].filter(Boolean);
  if (players) parts.splice(1, 0, { tall: players.rows.length, html: part(t('Each on serve'), four(players)) });
  return parts;
}
export function figuresOf(m) {
  const parts = groupsOf(m);
  if (!parts.length) return '';
  // two columns where there is room, each next part to the shorter of them
  const [left, right] = [{ n: 0, html: '' }, { n: 0, html: '' }];
  for (const p of parts) { const to = left.n <= right.n ? left : right; to.n += p.tall; to.html += p.html; }
  return `<div class="figures"><div class="figs"><div class="stack">${left.html}</div><div class="stack">${right.html}</div></div></div><p class="foot">${esc(formatWords(m.setup.format).split(' · ').map((x) => t(x)).join(' · '))}</p>`;
}

// in doubles, the four names side by side while each of them is whole, else two and two
export function fitFour() {
  for (const f of document.querySelectorAll('.four')) {
    f.classList.remove('pairs');
    f.classList.toggle('pairs', [...f.querySelectorAll('[role=columnheader]')].some((n) => n.scrollWidth > n.clientWidth));
  }
}
export function drawFlow(m) {
  fitFour();
  const box = document.getElementById('flow');
  if (!box || !box.clientWidth) return;
  const st = statsFor(m);
  if (!st) return;
  const w = box.clientWidth;
  // on the board as television has it, as tall as the room it is given (live.css .graph)
  const h = (box.closest('.graph') && box.clientHeight) || (w > 560 ? 250 : 190);
  const { x, y, base, path } = flowIn(st.flow, w, h);
  const last = st.flow.length - 1;
  const ends = setEnds(st).slice(0, -1);
  const marks = marksOf(st, winnerOf(m)).map((k) => ({ ...k, words: k.words.map((x) => (x === 'saved' && lang !== 'en' && /^1 /.test(k.words[0]) ? t('saved, one') : t(x))) }));
  const pins = placed(marks, st.flow, w, h, ends);
  const area = `${path}V${base}H${x(0)}z`;
  const { id, defs } = halves(base, w, h);
  const fall = (k, from, to, colour, a, b) => `<linearGradient id="${id}${k}" x1="0" y1="${from}" x2="0" y2="${to}" gradientUnits="userSpaceOnUse"><stop stop-color="${colour}" stop-opacity="${a}"/><stop offset="1" stop-color="${colour}" stop-opacity="${b}"/></linearGradient>`;
  const stroke = 'fill="none" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" aria-hidden="true"><defs>${defs}${fall('c', 0, base, '#D7F24A', 0.42, 0.03)}${fall('d', base, h, '#fff', 0.03, 0.32)}</defs>
    ${ends.map((k) => `<path d="M${x(k)} 0V${h}" stroke="rgba(255,255,255,.2)"/>`).join('')}
    <path clip-path="url(#${id}a)" d="${area}" fill="url(#${id}c)"/><path clip-path="url(#${id}b)" d="${area}" fill="url(#${id}d)"/><path d="M${x(0)} ${base}H${w - 2}" stroke="rgba(255,255,255,.35)"/>
    <path clip-path="url(#${id}a)" d="${path}" stroke="#D7F24A" ${stroke}/><path clip-path="url(#${id}b)" d="${path}" stroke="rgba(255,255,255,.86)" ${stroke}/>
    ${pins.some((p) => p.at === last) ? '' : `<circle cx="${x(last)}" cy="${y(last)}" r="5" fill="${y(last) > base + 1 ? '#fff' : '#D7F24A'}"/>`}
    ${pins.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#225340" stroke="#fff" stroke-width="2.2"/>`).join('')}
    <g id="dot" style="display:none"><path stroke="rgba(255,255,255,.6)" d="M0 0V${h}"/><circle r="7" fill="#D7F24A" stroke="#1A4331" stroke-width="3"/></g></svg>
    ${pins.map((p) => `<span class="said" aria-hidden="true" style="left:${p.left}px;top:${p.top}px;width:${p.width}px;text-align:${p.right ? 'right' : 'left'}">${p.words.map(esc).join('<br>')}</span>`).join('')}
    <input type="range" min="0" max="${last}" step="1" value="${last}" aria-label="${box.dataset.label}">`;
  document.getElementById('flow-sets').innerHTML = setWords(m, st, w, t).map((s) => `<span style="${s.right ? 'right:0' : `left:${s.left}px`}">${esc(s.words)}</span>`).join('');
  // the pointer along it says how things stood; so do the arrow keys and VoiceOver, which move the control lying over it (never seen itself)
  const say = document.getElementById('flow-say');
  const dot = document.getElementById('dot');
  const slide = box.querySelector('input');
  const stood = (i) => (i && standing(m, st, i).replace(/Ad (in|out)$/, (x) => t(x))) || t('Point by point');
  const at = (i) => {
    dot.style.display = '';
    dot.setAttribute('transform', `translate(${x(i)} 0)`);
    dot.lastElementChild.setAttribute('cy', y(i));
    say.textContent = stood(i);
  };
  // (seen larger than it is drawn, on a screen across a room)
  const move = (e) => { const r = box.getBoundingClientRect(); at(Math.max(0, Math.min(last, Math.round((((e.clientX - r.left) * (w / r.width) - 2) / (x(last) - 2)) * last)))); };
  const leave = () => { dot.style.display = 'none'; say.textContent = t('Point by point'); };
  const told = () => slide.setAttribute('aria-valuetext', stood(+slide.value));
  told();
  slide.addEventListener('input', () => { at(+slide.value); told(); });
  slide.addEventListener('blur', leave);
  Object.assign(box, { onpointermove: move, onpointerdown: move, onpointerleave: leave, onpointercancel: leave });
}

// A player's points won on serve, from match to match.
export function drawLine(line) {
  const box = document.getElementById('line');
  if (!box) return;
  const w = box.clientWidth;
  const [h, left] = [170, 40];
  const v = line.map((p) => p.percent);
  const lo = Math.min(80, Math.floor(Math.min(...v) / 20) * 20);
  const hi = Math.max(lo + 20, Math.ceil(Math.max(...v) / 20) * 20);
  const x = (i) => left + 12 + ((w - left - 30) * i) / (line.length - 1);
  const y = (k) => 24 + (h - 34) * (1 - (k - lo) / (hi - lo));
  const ticks = [];
  for (let k = lo; k <= hi; k += 20) ticks.push(k);
  const end = line.length - 1;
  // over the last one, or under it where the line comes down to it
  const under = v[end] < v[end - 1] && y(v[end]) + 25 < h;
  const small = 'fill="rgba(255,255,255,.86)" font-size="13.5"';
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h + 28}" height="${h + 28}" role="img" aria-label="${t('Points won on serve, match by match: {list}', { list: v.map((k) => t(`${k}%`)).join(', ') })}">${ticks.map((k) => `<path d="M${left} ${y(k)}H${w}" stroke="rgba(255,255,255,.2)"/><text x="0" y="${y(k) + 4.5}" ${small}>${t(`${k}%`)}</text>`).join('')}
    <path d="${through(v.map((k, i) => [x(i), y(k)]))}" fill="none" stroke="#D7F24A" stroke-width="2.4" stroke-linecap="round"/>${v.map((k, i) => `<circle cx="${x(i)}" cy="${y(k)}" r="${i === end ? 6 : 4.5}" fill="#D7F24A" stroke="#1F4B39" stroke-width="2"/>`).join('')}
    <text x="${x(end) + 6}" y="${y(v[end]) + (under ? 25 : -13)}" text-anchor="end" fill="#fff" font-weight="600" font-size="16">${t(`${v[end]}%`)}</text><text class="day" x="${left}" y="${h + 20}" ${small}>${dated(line[0].id)}</text><text class="day" x="${w}" y="${h + 20}" text-anchor="end" ${small}>${dated(line[end].id)}</text></svg>`;
  // the first match's day and the last one's, one above the other where they'd touch
  const svg = box.firstElementChild;
  const [first, latest] = svg.querySelectorAll('.day');
  const [a, b] = [first.getBBox(), latest.getBBox()];
  if (a.x + a.width + 10 <= b.x) return;
  const more = Math.ceil(a.height) + 2;
  if (a.x + a.width > w) first.setAttribute('x', 0);
  if (b.width > w) for (const d of [first, latest]) d.setAttribute('font-size', (13.5 * w) / b.width);
  latest.setAttribute('y', h + 20 + more);
  svg.setAttribute('viewBox', `0 0 ${w} ${h + 28 + more}`);
  svg.setAttribute('height', h + 28 + more);
}
