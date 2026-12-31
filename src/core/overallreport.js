/* A report of several matches put together, for one of those who played them (overall.js): a day on court, or any picked in History. Its pages
   are a match's own report's (report.js), so that the two are one family: the cover, with its colour and what it stands on; how it went, in
   words; every match, a line each; who led from the first point of the first to the last of the last; every number; and everyone in them side
   by side. Each player can have theirs: the same matches, from their side.

     overallReportOf(o, { day, when, look, ground, notes, paragraphs, printed })   the pages, as one HTML document (src/report.js makes a PDF of it).
                                                                notes: Coach's Notes (coach.js), last; paragraphs: how it went, where Apple's
                                                                larger model wrote it (coached.js), else in Umpire's own words
     overallCoverOf(o, { … })                                   its cover by itself
       o: overall.js overallOf's; day: when it all was, in words; one: whether that is a single day; when: (id) => { day, time } of a match */
import { flowIn } from './chart.js';
import { partsOf, unseenWords } from './figures.js';
import { notesOf } from './coachpage.js';
import { formatWords } from './match.js';
import { scoreOf, toldOf } from './overall.js';
import { INK, SOFT, WIDE, aloneOf, broken, cap, coverColours, esc, fitted, frontOf, lines, numbersOf, printedOf, tilesOf, wordsOf } from './report.js';
import { long, percent } from './stats.js';

export const TITLE = 'Overall Report';
const FEW = 8; // points, or serves, before a share of them is given
const FIGURE = 54; // how wide a column of figures is
const LEAST = 3; // rows of a table worth starting at the foot of a page
const share = ({ won, of }) => (of >= FEW ? `${percent(won, of)}%` : '–');
const outOf = ({ won, of }) => (of ? `${won} of ${of}` : '–');
const rival = (o) => o.foes || (o.each.some((x) => x.match.setup.kind === 'doubles') ? 'Opponents' : o.vs.length > 1 ? 'Opponents' : 'Opponent');

// In doubles with one partner and then another the figures are the pair's, never one player's own, and it says so over them.
const sideOf = (o) => (o.many || !o.each.some((x) => x.match.setup.kind === 'doubles') ? o.who : `${o.who} & partners`);

export function overallReportOf(o, { day = '', one = false, when = () => ({ day: '', time: '' }), printed = false, look = null, ground = null, notes = null, paragraphs = null } = {}) {
  const blocks = [];
  const said = paragraphs || toldOf(o, { day: one ? day : null });
  blocks.push(wordsOf(one ? 'The day' : 'The matches', said));
  blocks.push(tableOf('Match by match', ...matchRows(o, { one, when })));
  if (o.people.length > 1) blocks.push(tableOf('Player by player', ...peopleRows(o)));
  const met = [...o.withs.map((p) => ['With', p]), ...o.vs.map((p) => ['Against', p])].map(([how, p]) => ({ h: 26, cells: [`${esc(how)} ${esc(p.name)}`, outOf({ won: p.won, of: p.played })] }));
  if (met.length) blocks.push(tableOf('With and against', [{ title: '', wide: true }, { title: 'Won' }], met));
  blocks.push({ h: 262, html: `<h2>Point by point</h2>${lineOf(o)}` });
  if (o.moments.length) blocks.push(tilesOf('Moments', o.moments));
  // who won what, then the numbers of all of them together
  const { tally } = o;
  const won = [['Matches Won', { won: tally.won, of: tally.played }], ['Sets Won', o.each.some((x) => x.sets.length > 1) ? tally.sets : { of: 0 }], ['Games Won', tally.games]]
    .filter(([, x]) => x.of).map(([title, x]) => ({ title, values: [x.won, x.of - x.won].map(String), share: [x.won / x.of, 1 - x.won / x.of] }));
  // where every match was of one set, its set points are its match points
  const sole = o.each.every((x) => x.match.setup.format.sets === 1);
  const [all, ...rest] = partsOf({ setup: { format: { sets: 1 } } }, o.stats).map((p) => (sole ? { ...p, rows: p.rows.filter((r) => r.title !== 'Set Points Won') } : p));
  blocks.push(...numbersOf([{ ...all, title: 'All together', rows: [...won, ...all.rows] }, ...rest], [sideOf(o), rival(o)], unseenWords(o.stats)));
  if (notes) blocks.push(...notesOf(notes));
  return printedOf(cover(o, { day, one, when, look, ground }), blocks, runningOf(o, day), { printed, more: STYLE, look });
}

export function overallCoverOf(o, { day = '', one = false, when = () => ({ day: '', time: '' }), look = null, ground = null } = {}) {
  return aloneOf(cover(o, { day, one, when, look, ground }), runningOf(o, day), look, STYLE);
}
const runningOf = (o, day) => `${o.who}${day ? `, ${day}` : ''}`;

/* The cover: a match's own, with the matches each side won where its sets would be; and under them every match's score, theirs first, those
   they lost fainter. */
const SCORES = 12; // on the cover, before they are only counted
function cover(o, { day, one, when, look, ground }) {
  const c = coverColours(look);
  const { tally, each } = o;
  const two = !!o.foes;
  const names = two ? [o.who, o.foes] : [o.who];
  const { under, size, apart } = fitted(names, 64);
  const side = (x) => `<div class="side${under ? ' under' : ''}"${x ? '' : ` style="color:${c.accent}"`}><b style="font-size:${size}px"><span>${(under ? apart[x] : [names[x]]).map(esc).join('<br>')}</span></b>${two ? `<i>${x ? tally.played - tally.won : tally.won}</i>` : ''}</div>`;
  const n = tally.matches;
  const scores = n <= SCORES ? `<div class="scores">${each.map((x) => `<span${x.won === false ? ' class="lost"' : ''}>${esc(scoreOf(x))}</span>`).join('')}</div>` : '';
  const kinds = [...new Set(each.map((x) => (x.match.setup.kind === 'doubles' ? 'Doubles' : 'Singles')))];
  const formats = [...new Set(each.map((x) => cap(formatWords(x.match.setup.format).split(' · ')[0])))];
  const pills = [...kinds, `${n} ${n === 1 ? 'match' : 'matches'}`, ...(formats.length < 3 ? formats : [])];
  const tale = [two || !tally.played ? null : `Won ${tally.won} of ${tally.played}`, tally.games.of ? `${tally.games.won} of ${tally.games.of} games` : null].filter(Boolean).join(', ');
  const about = [[day, 'Played'], [one ? when(each[0].match.id).time : null, 'Began'], [long(tally.minutes), 'On court']].filter(([v]) => v);
  return frontOf({ c, ground, title: TITLE, pills, inside: `${side(0)}${two ? side(1) : ''}${scores}${tale ? `<p>${esc(cap(tale))}${two ? ' won' : ''}.</p>` : ''}`, about });
}

/* ---------- tables ---------- */

/* A table, broken between two of its rows where a page ends. columns: [{ title, wide }], the first at the left and the rest at the right; rows: [{ h, cells: as
   HTML, own: whose report it is, best: [which cells stand out] }]. */
function tableOf(title, columns, rows, foot = null, goes = false) {
  const head = Math.max(...columns.map((x) => broken(x.title, 9)));
  const top = 34 + 8 + head * 13;
  const cell = (r) => (v, i) => { const as = [columns[i].wide ? 'wide' : '', r.best && r.best[i] ? 'best' : ''].filter(Boolean).join(' '); return `<td${as ? ` class="${as}"` : ''}>${v}</td>`; };
  return {
    h: top + rows.reduce((n, r) => n + r.h, 0) + (foot ? lines(foot, 96) * 14 + 8 : 0) + 8,
    html: `<h2>${esc(goes ? `${title}, continued` : title)}</h2><table class="sum"><tr style="height:${8 + head * 13}px">${columns.map((x) => `<th${x.wide ? ' class="wide"' : ''}${x.w ? ` style="width:${x.w}px"` : ''}>${esc(x.title)}</th>`).join('')}</tr>${rows.map((r) => `<tr style="height:${r.h}px"${r.own ? ' class="own"' : r.total ? ' class="total"' : ''}>${r.cells.map(cell(r)).join('')}</tr>`).join('')}</table>${foot ? `<p class="foot">${esc(foot)}</p>` : ''}`,
    cut: (room) => {
      let n = 0;
      for (let h = top + 8; n < rows.length && h + rows[n].h <= room; n++) h += rows[n].h;
      n = Math.min(n, rows.length - 2); // never the last alone on the next
      return n < LEAST ? null : [tableOf(title, columns, rows.slice(0, n), null, goes), tableOf(title, columns, rows.slice(n), foot, true)];
    },
  };
}
// how many letters of a size a name's column has room for
const holds = (columns, each) => Math.floor((WIDE - columns.reduce((n, x) => n + (x.wide ? 0 : x.w || FIGURE), 0) - 6) / each);
// Which rows have the best of a column: none where they are all alike, or it isn't known of two.
function bestIn(values) {
  const known = values.filter((v) => v != null);
  const top = Math.max(...known);
  return values.map((v) => known.length > 1 && v === top && known.some((x) => x < top));
}
const at = ({ won, of }) => (of >= FEW ? percent(won, of) : null);

function matchRows(o, { one, when }) {
  const serve = (s) => ({ won: s.serve.won[0], of: s.serve.of[0] });
  const first = (s) => (s.tapped[0] ? { won: s.first.of[0], of: s.first.of[0] + s.second.of[0] } : { won: 0, of: 0 });
  const points = (s) => ({ won: s.points[0], of: s.played });
  const tapped = o.each.some((x) => x.stats.tapped[0]);
  const columns = [{ title: one ? 'Began' : 'Day', w: one ? 56 : 70 }, { title: 'Score', wide: true }, { title: 'On court', w: 72 }, { title: 'Points won' }, { title: 'Won on serve' }, ...(tapped ? [{ title: 'First serves in' }] : []), { title: 'Break points', w: 60 }];
  const best = [points, serve, ...(tapped ? [first] : [])].map((of) => bestIn(o.each.map((x) => at(of(x.stats)))));
  const rows = o.each.map((x, i) => {
    const more = [o.withs.length && x.with ? `with ${x.with}` : null, !o.foes ? `against ${x.against}` : null].filter(Boolean).join(' ');
    const w = when(x.match.id);
    const s = x.stats;
    const result = x.won == null ? '<em class="pill grey">Not finished</em>' : `<em class="pill${x.won ? '' : ' grey'}">${x.won ? 'Won' : 'Lost'}</em>`;
    const deep = more ? broken(cap(more), holds(columns, 5.3)) : 0;
    const apart = scoreOf(x).length + 7 > holds(columns, 6.3); // a score with no room for its pill beside it
    return {
      h: 27 + deep * 13 + (apart ? 15 : 0),
      cells: [esc(one ? w.time : w.day), `<b>${esc(scoreOf(x))}</b> ${result}${more ? `<br><small>${esc(cap(more))}</small>` : ''}`, esc(long(x.minutes)), share(points(s)), share(serve(s)), ...(tapped ? [share(first(s))] : []), esc(outOf({ won: s.breaks.won[0], of: s.breaks.of[0] }))],
      best: [false, false, false, ...best.map((b) => b[i]), false],
    };
  });
  const t = o.stats;
  if (rows.length > 1) rows.push({ h: 28, total: true, cells: ['Overall', o.tally.played ? `<b>${o.tally.won} of ${o.tally.played} won</b>` : '', esc(long(o.tally.minutes)), share(points(t)), share(serve(t)), ...(tapped ? [share(first(t))] : []), esc(outOf({ won: t.breaks.won[0], of: t.breaks.of[0] }))] });
  return [columns, rows, o.name && o.each.some((x) => x.match.setup.kind === 'doubles') ? 'In doubles, these are the pair’s.' : null];
}

function peopleRows(o) {
  const { people } = o;
  const known = (of) => people.some((p) => p.serve && of(p.serve));
  const faults = known((s) => s.faults);
  const aces = known((s) => s.aces);
  const serve = people.some((p) => p.serve);
  const firstIn = (p) => (p.serve && p.serve.faults ? { won: p.serve.first.of, of: p.serve.first.of + p.serve.second.of } : { won: 0, of: 0 });
  const onServe = (p) => (p.serve ? p.serve.serve : { won: 0, of: 0 });
  const columns = [{ title: '', wide: true }, { title: 'Matches won' }, { title: 'Games won', w: 62 }, { title: 'Points won' }, ...(serve ? [{ title: 'Won on serve' }] : []), ...(faults ? [{ title: 'First serves in' }, { title: 'Double faults' }] : []), ...(aces ? [{ title: 'Aces' }] : [])];
  const best = [(p) => (p.played ? p.won / p.played : null), (p) => (p.games.of ? p.games.won / p.games.of : null), (p) => at(p.points), ...(serve ? [(p) => at(onServe(p))] : []), ...(faults ? [(p) => at(firstIn(p)), () => null] : []), ...(aces ? [(p) => (p.serve && p.serve.aces) || 0] : [])].map((of) => bestIn(people.map(of)));
  const rows = people.map((p, i) => ({
    h: 12 + broken(p.name, holds(columns, 6.4)) * 15, own: p.name === o.name,
    cells: [esc(p.name), outOf({ won: p.won, of: p.played }), p.games.of ? `${p.games.won}–${p.games.of - p.games.won}` : '–', share(p.points), ...(serve ? [share(onServe(p))] : []), ...(faults ? [share(firstIn(p)), p.serve && p.serve.faults ? String(p.serve.doubles) : '–'] : []), ...(aces ? [p.serve ? String(p.serve.aces || 0) : '–'] : [])],
    best: [false, ...best.map((b) => b[i])],
  }));
  const pairs = o.each.some((x) => x.match.setup.kind === 'doubles');
  return [columns, rows, pairs ? `In doubles, matches, games and points won are the pair’s${serve ? ', and the serving is each player’s own' : ''}.` : null];
}

/* ---------- the line ---------- */

/* Who led, from the first point of the first match to the last of the last, each match its own part of it, with its score under it where there
   is room. */
function lineOf(o) {
  const [w, h] = [WIDE, 196];
  const to = flowIn(o.flow, w, h);
  const end = to.x(o.flow.length - 1);
  const shut = `${to.path}L${end.toFixed(1)} ${to.base.toFixed(1)}L2 ${to.base.toFixed(1)}Z`;
  const under = o.ends.map((n, i) => { const [a, b] = [i ? to.x(o.ends[i - 1]) : 0, to.x(n)]; const words = scoreOf(o.each[i]); return words.length * 6 <= b - a - 6 ? `<text x="${((a + b) / 2).toFixed(1)}" y="${h + 18}" font-size="11" fill="${o.each[i].won === false ? SOFT : INK}" text-anchor="middle">${esc(words)}</text>` : ''; }).join('');
  return `<svg width="${w}" height="${h + 26}" viewBox="0 0 ${w} ${h + 26}" style="overflow:visible"><defs><clipPath id="up"><rect x="0" y="0" width="${w}" height="${to.base}"/></clipPath><clipPath id="down"><rect x="0" y="${to.base}" width="${w}" height="${h - to.base}"/></clipPath></defs>
${o.ends.slice(0, -1).map((n) => `<path d="M${to.x(n).toFixed(1)} 0V${h}" stroke="${INK}" stroke-opacity="0.14"/>`).join('')}
<path class="area" d="${shut}" fill-opacity="0.16" clip-path="url(#up)"/><path d="${shut}" fill="${INK}" fill-opacity="0.08" clip-path="url(#down)"/>
<path d="M0 ${to.base.toFixed(1)}H${w}" stroke="${INK}" stroke-opacity="0.22"/>
<path class="line" d="${to.path}" fill="none" stroke-width="2.4" stroke-linejoin="round" clip-path="url(#up)"/><path d="${to.path}" fill="none" stroke="#6F7A73" stroke-width="2.4" stroke-linejoin="round" clip-path="url(#down)"/>
${under}</svg>`;
}

const STYLE = `
.sum{width:100%;border-collapse:collapse;table-layout:fixed;font-size:11.5px;line-height:15px}
.sum th{font-size:10.5px;line-height:13px;font-weight:600;color:${SOFT};text-align:right;vertical-align:bottom;padding:0 0 5px 6px;width:${FIGURE}px}
.sum th.wide{width:auto}
.sum td{border-top:1px solid rgba(15,21,18,.1);color:${SOFT};font-variant-numeric:tabular-nums;padding:0 0 0 6px;text-align:right;vertical-align:middle}
.sum td:first-child,.sum th:first-child{padding-left:0}
.sum th:first-child,.sum td:first-child,.sum .wide{text-align:left}
.sum td{white-space:nowrap}.sum td.wide{white-space:normal}
.sum td b{color:${INK};font-weight:600;font-size:12.5px}
.sum td small{font-size:10px;line-height:13px}
.sum td.best{color:${INK};font-weight:700}
.sum .own td:first-child{color:var(--own);font-weight:700}
.sum .total td{border-top:1.5px solid rgba(15,21,18,.45);color:${INK};font-weight:600}
.sum .pill{margin-left:4px;vertical-align:1px}
.pill.grey{background:#ECEEEA;color:#56605A}
.tile.none{background:none}
.scores{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:20px;font-size:19px;line-height:24px;font-weight:600;font-variant-numeric:tabular-nums}
.scores .lost{opacity:.55}
.scores+p{margin-top:12px}
`;
