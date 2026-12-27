/* A match as the pages draw it, from Umpire's own rules: the same figures, sentence and line as in the app. */
import { formatWords, resultOf, sideLabels, stateOf } from '../../src/core/match.js';
import { flowIn, marksOf, placed, setEnds, setWords, standing, through } from '../../src/core/chart.js';
import { bySetRows, long, pressureRows, rowsOf, serveRows, taleOf } from '../../src/core/stats.js';
import { statsFor } from '../../src/core/players.js';
import { esc } from '../shared/shell.js';

export const day = (id, whole) => new Date(id).toLocaleDateString('en-GB', whole ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' });
export const addressOf = (id) => id.replace(/\D/g, '');

/* What the two sides are called: in your own matches a side with no name is you or them, and to anybody else the first or the second. */
export function namesIn(match, yours = true) {
  if (yours) return sideLabels(match.setup);
  const two = match.setup.kind === 'doubles';
  return sideLabels({ ...match.setup, players: match.setup.players.map((pair, side) => (pair.some(Boolean) ? pair : [`${two ? 'Pair' : 'Player'} ${side + 1}`, ''])) });
}
const wonBy = (names, side) => (side == null ? names.join(' v ') : `${{ You: 'You', Us: 'You', Them: 'They' }[names[side]] || names[side]} won`);
// for a link's preview
export function said(match) {
  const r = resultOf(match);
  const names = namesIn(match, false);
  const w = r.winner == null ? 0 : r.winner;
  return { title: `${wonBy(names, r.winner)} ${r.sets.map((g) => `${g[w]}–${g[1 - w]}`).join(' ')}`, about: `${names.join(' v ')}, ${day(match.id, true)}. ${taleOf(match, statsFor(match))}` };
}

let n = 0;
function halves(base, w, h) { const id = `h${++n}`; return { id, defs: `<clipPath id="${id}a"><rect x="-4" y="-4" width="${w + 8}" height="${base + 4}"/></clipPath><clipPath id="${id}b"><rect x="-4" y="${base}" width="${w + 8}" height="${h - base + 4}"/></clipPath>` }; }
function spark(m) {
  const { base, path } = flowIn(statsFor(m).flow, 84, 26, 1.5, 2);
  const { id, defs } = halves(base, 84, 26);
  return `<svg viewBox="0 0 84 26" aria-hidden="true"><defs>${defs}</defs><path d="M2 ${base}H82" stroke="var(--line)"/><path clip-path="url(#${id}a)" d="${path}" fill="none" stroke="var(--you)" stroke-width="1.6"/><path clip-path="url(#${id}b)" d="${path}" fill="none" stroke="var(--faint)" stroke-width="1.6"/></svg>`;
}
export function rowOf(m, at) {
  const r = resultOf(m);
  const names = namesIn(m);
  const sets = r.sets.map((g) => `<i><span class="mine ${g[0] < g[1] ? 'lost' : ''}">${g[0]}</span><span class="${g[1] < g[0] ? 'lost' : ''}">${g[1]}</span></i>`).join('');
  return `<li><a class="row" href="/matches/${addressOf(m.id)}"${at ? ' aria-current="true"' : ''}><span class="who"><span class="mine">${esc(names[0])}</span><span>${esc(names[1])}</span></span><span class="sets num">${sets}</span><span class="when">${day(m.id)} · ${long(r.minutes)}</span>${spark(m)}</a></li>`;
}
const compared = (r) => `<div class="cmp"><div class="num"><b>${esc(r.values[0])}</b><span>${esc(r.title)}</span><b>${esc(r.values[1])}</b></div><p><i style="flex:${Math.max(0.001, r.share[0])}"></i><i style="flex:${Math.max(0.001, r.share[1])}"></i></p></div>`;
const table = (title, rows, names) => (rows.length ? `<div class="stack" style="gap:8px"><h2 class="sub">${title}</h2><div class="panel"><div class="pair"><span>${esc(names[0])}</span><span>${esc(names[1])}</span></div>${rows.map(compared).join('')}</div></div>` : '');

export function cardOf(m, yours) {
  const r = resultOf(m);
  const names = namesIn(m, yours);
  return `<section class="card"><p class="sides"><b>${esc(names[0])}</b> v ${esc(names[1])}</p><h1>${esc(r.winner == null ? 'Not Finished' : wonBy(names, r.winner))}</h1>
    <div class="big num">${r.sets.map((g) => `<span><b>${g[0]}</b>–${g[1]}</span>`).join('')}</div>
    <p class="tale">${esc(taleOf(m, statsFor(m)))}</p>
    <div class="over num"><b id="flow-say">Point by point</b><span>${long(r.minutes)}</span></div>
    <div class="flow" id="flow" role="img" aria-label="The match point by point"></div><div class="under" id="flow-sets" aria-hidden="true"></div></section>`;
}
export function figuresOf(m, yours) {
  const st = statsFor(m);
  const names = namesIn(m, yours);
  const tables = [table('The points', rowsOf(st), names), table('On serve', serveRows(st), names), table('Under pressure', pressureRows(st), names), table('First serves in, set by set', bySetRows(st, m), names)].filter(Boolean);
  // two columns where there is room, as even as they come
  const [left, right] = [[], []];
  tables.forEach((t, i) => (i === 0 || i === 2 ? left : right).push(t));
  return `<div class="figs"><div class="stack">${left.join('')}</div><div class="stack">${right.join('')}</div></div><p class="foot">${esc(formatWords(m.setup.format))}</p>`;
}

export function drawFlow(m) {
  const box = document.getElementById('flow');
  if (!box || !box.clientWidth) return;
  const st = statsFor(m);
  const w = box.clientWidth;
  const h = w > 560 ? 250 : 190;
  const { x, y, base, path } = flowIn(st.flow, w, h);
  const last = st.flow.length - 1;
  const ends = setEnds(st).slice(0, -1);
  const pins = placed(marksOf(st, stateOf(m).winner), st.flow, w, h, ends);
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
    ${pins.map((p) => `<span class="said" style="left:${p.left}px;top:${p.top}px;width:${p.width}px;text-align:${p.right ? 'right' : 'left'}">${p.words.map(esc).join('<br>')}</span>`).join('')}`;
  document.getElementById('flow-sets').innerHTML = setWords(m, st, w).map((s) => `<span style="${s.right ? 'right:0' : `left:${s.left}px`}">${esc(s.words)}</span>`).join('');
  // the pointer along it says how things stood
  const say = document.getElementById('flow-say');
  const dot = document.getElementById('dot');
  const move = (e) => {
    const i = Math.max(0, Math.min(last, Math.round(((e.clientX - box.getBoundingClientRect().left - 2) / (x(last) - 2)) * last)));
    dot.style.display = '';
    dot.setAttribute('transform', `translate(${x(i)} 0)`);
    dot.lastElementChild.setAttribute('cy', y(i));
    say.textContent = (i && standing(m, st, i)) || 'Point by point';
  };
  const leave = () => { dot.style.display = 'none'; say.textContent = 'Point by point'; };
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
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h + 28}" height="${h + 28}" role="img" aria-label="Points won on serve, match by match: ${v.join('%, ')}%">${ticks.map((k) => `<path d="M${left} ${y(k)}H${w}" stroke="rgba(255,255,255,.2)"/><text x="0" y="${y(k) + 4.5}" ${small}>${k}%</text>`).join('')}
    <path d="${through(v.map((k, i) => [x(i), y(k)]))}" fill="none" stroke="#D7F24A" stroke-width="2.4" stroke-linecap="round"/>${v.map((k, i) => `<circle cx="${x(i)}" cy="${y(k)}" r="${i === end ? 6 : 4.5}" fill="#D7F24A" stroke="#1F4B39" stroke-width="2"/>`).join('')}
    <text x="${x(end) + 6}" y="${y(v[end]) + (under ? 25 : -13)}" text-anchor="end" fill="#fff" font-weight="600" font-size="16">${v[end]}%</text><text x="${left}" y="${h + 20}" ${small}>${day(line[0].id)}</text><text x="${w}" y="${h + 20}" text-anchor="end" ${small}>${day(line[end].id)}</text></svg>`;
}
