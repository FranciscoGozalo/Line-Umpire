/* A match's report: a few pages to keep, send or print (Francisco, 27 December 2026: "Also add build report like the tennis broker").
   The first is the result; then the match in a paragraph or two with its line, point by point; every number, in the parts they are
   looked at in; and every game, a line each, with its points and its time. Never what Apple Watch measured, nor where it was played.

     reportOf(match, { day, time, paragraphs, look, ground, code })   the pages, as one HTML document for iPhone to make a PDF of
                                                                      (src/report.js)
     coverOf(match, { day, time, look, ground, code })                its first page by itself, as Share shows it while its choices
                                                                      are made: the same cover, letter for letter

   Its cover has the choices a reel has (Francisco, 27 December 2026: "The report should have options for the cover it should also use
   pills like the tennis broker does and offer a QR code to see it online on the web"): look, the colour your side wears (looks.js),
   with a ground of the same family; ground, a photograph already under its layer, as the reel prints it (studio/photograph.js), for
   the cover to stand on; code, the match's link as a code to scan (src/qr.js), where it has one and it was asked for. Pills say what
   is so of a thing in a word: the match's rules and its winner on the cover, a break of serve among the games.

   Every page is laid out here to its own height (A4, in points), and a part that doesn't fit goes whole to the next: a printed page
   never breaks a table in two. */
import { flowIn, marksOf, placed, setEnds, setWords as underLine } from './chart.js';
import { clock, partsOf, unseenWords } from './figures.js';
import { colour, hueOf } from './looks.js';
import { formatWords, resultOf, sideLabels, winnerOf } from './match.js';
import { NAME, PROMISE } from './brand.js';
import { long, momentsOf, playersTable, setWords, statsOf, taleOf } from './stats.js';

export const PAPER = { w: 595, h: 842 };
// iOS lays a page out to be printed a quarter wider than its paper and prints it at four fifths (WebKit's smallest print scale),
// so a document laid out to the paper's own width fills only four fifths of it: for iOS to print, it is laid out that much larger.
export const PRINTED = 1.25;
const SIDE = 48;
export const WIDE = PAPER.w - 2 * SIDE;
const TOP = 82; // where a page's own part starts
const ROOM = PAPER.h - TOP - 56;
const GAP = 14; // between one part and the next
export const INK = '#0F1512';
export const SOFT = '#5F6963';
export const GREEN = '#24744F';
const LIME = '#D7F24A';

export const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const lines = (text, each) => Math.max(1, Math.ceil(String(text).length / each)); // how many a text takes, on the safe side
// and how many a name does in a narrow column, where it breaks between its words and at its hyphens
export const broken = (text, each) => String(text).split(/ |(?<=-)/).reduce(([n, at], w) => (at && at + w.length > each ? [n + 1, w.length] : [n + Math.floor(Math.max(0, w.length - 1) / each), at + w.length + 1]), [1, 0])[0];

export function reportOf(match, { day = '', time = '', paragraphs = [], printed = false, look = null, ground = null, code = null } = {}) {
  const stats = statsOf(match);
  const names = sideLabels(match.setup);
  const { sets } = resultOf(match);
  const winner = winnerOf(match);
  const blocks = []; // { h, html }: what the pages after the first are filled with, in order
  const put = (h, html) => blocks.push({ h, html });

  // the match in words, and its line
  if (paragraphs.length) blocks.push(wordsOf('The match', paragraphs));
  put(262, `<h2>Point by point</h2>${lineOf(match, stats, winner)}`);
  const moments = momentsOf(match, stats);
  if (moments.length) blocks.push(tilesOf('Moments', moments));

  // every number
  blocks.push(...numbersOf(partsOf(match, stats), names, unseenWords(stats)));
  const table = playersTable(stats);
  const top = table ? Math.max(...table.names.map((n) => broken(n, 11))) : 1;
  if (table) put(34 + 24 + (top - 1) * 15 + table.rows.length * 24 + 14, `<h2>Player by player</h2><table class="four"><tr><th></th>${table.names.map((n, i) => `<th class="${table.sides[i] ? '' : 'you'}">${esc(n)}</th>`).join('')}</tr>${table.rows.map((r) => `<tr><td>${esc(r.title)}</td>${r.values.map((v, i) => `<td class="${r.best[i] ? 'best' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</table>`);

  /* Every game, a line each, and a set under a set (Francisco, 30 December 2026, of two sets side by side, where a pair's names left no room
     for what they did: "Move to 1 per line. Add total time of the game, etc"): all on one page where they fit on one */
  const sums = [`${stats.list.length} ${stats.list.length === 1 ? 'game' : 'games'}`, stats.unseen ? null : pointsOf(stats.played), long(stats.minutes)].filter(Boolean).join(' · ');
  const played = gamesOf(match, stats, names).map((x, i) => ({
    h: (i ? 0 : 34) + 28 + x.rows.reduce((n, r) => n + r.h, 0) + 12,
    html: `${i ? '' : `<h2 class="sums">Every game<span>${esc(sums)}</span></h2>`}<h3 class="set"><b>${esc(x.title)}</b><span>${esc(x.score)}</span>${ends(x)}</h3>${x.rows.map((r) => `<div class="game${r.broke ? ' broke' : ''}" style="height:${r.h}px"><b>${esc(r.after)}</b><span>${esc(r.words)}${r.broke ? ' <em class="pill">Break</em>' : ''}</span>${ends(r)}</div>`).join('')}`,
  }));
  const together = played.reduce((n, x) => n + x.h, 0);
  if (together <= ROOM) put(together, played.map((x) => `<div style="height:${x.h}px">${x.html}</div>`).join(''));
  else played.forEach((x) => put(x.h, x.html));

  return printedOf(cover({ match, stats, names, sets, winner, day, time, look, ground, code }), blocks, runningOf(names, day), { printed });
}

/* A report whole: its cover, then its parts on as many pages as they take, a part that doesn't fit going whole to the next, but for one that
   says how it is broken (cut(room) → [what fits, the rest], or null). A last page of nothing but figures that stand by themselves (free) is
   spared where the pages before it have room for them. running: what stands at the head of every page. */
export function printedOf(first, blocks, running, { printed = false, more = '' } = {}) {
  const pages = [];
  const rooms = []; // what is left of each
  let left = 0;
  const todo = blocks.slice();
  while (todo.length) {
    let b = todo.shift();
    if (b.cut && (!pages.length || b.h > left)) {
      const some = (pages.length && b.cut(left)) || (b.h > ROOM && pages.push([]) && b.cut(left = ROOM));
      if (some) { b = some[0]; todo.unshift(some[1]); }
    }
    if (!pages.length || b.h > left) { pages.push([]); left = ROOM; }
    pages[pages.length - 1].push(b);
    left -= b.h + GAP;
    rooms[pages.length - 1] = left;
  }
  const last = pages[pages.length - 1];
  if (pages.length > 1 && last.every((b) => b.free)) {
    const room = rooms.slice(0, -1);
    const to = last.map((b) => { const i = room.findLastIndex((r) => b.h <= r); if (i >= 0) room[i] -= b.h + GAP; return i; });
    if (to.every((i) => i >= 0)) { last.forEach((b, k) => pages[to[k]].push(b)); pages.pop(); }
  }
  const all = [
    first,
    ...pages.map((of, i) => `<section class="page"><header>${mark(15)}<span>${esc(running)}</span></header><main>${of.map((b) => `<div class="part" style="height:${b.h}px">${b.html}</div>`).join('')}</main><footer><span>${esc(NAME)}</span><span>${i + 2} of ${pages.length + 1}</span></footer></section>`),
  ];
  return sheetOf(all, running, { printed, more });
}

/* Parts a report of one match and one of several (overallreport.js) both have: { h, html }. */
export const wordsOf = (title, paragraphs) => ({ h: 34 + paragraphs.reduce((n, p) => n + lines(p, 66) * 20 + 10, 0) + 8, html: `<h2>${esc(title)}</h2>${paragraphs.map((p) => `<p class="say">${esc(p)}</p>`).join('')}` });
// moments, two beside each other; as tall as its longest line needs, in full names too
export function tilesOf(title, moments) {
  const told = Math.max(...moments.map((m) => broken(m.line, moments.length > 1 ? 40 : 88)));
  const rows = Math.ceil(moments.length / 2);
  const tall = 64 + (told - 1) * 13;
  const each = Array.from({ length: rows }, (_, k) => moments.slice(k * 2, k * 2 + 2));
  return { h: 34 + rows * (tall + 10) , html: `<h2>${esc(title)}</h2>${each.map((of, k) => `<div class="tiles" style="height:${tall}px${k ? ';margin-top:10px' : ''}">${of.map((m) => `<div class="tile"><b>${esc(m.big)}</b><i>${esc(m.label)}</i><span>${esc(m.line)}</span></div>`).join('')}${of.length < 2 && rows > 1 ? '<div class="tile none"></div>' : ''}</div>`).join('')}` };
}
// the numbers of two sides, part by part (figures.js partsOf). more: said under the first of them
export function numbersOf(parts, names, more = null) {
  const abreast = Math.max(...names.map((n) => broken(n, 34)));
  const head = `<div class="names" style="height:${24 + (abreast - 1) * 16}px"><b class="you">${esc(names[0])}</b><b>${esc(names[1])}</b></div>`;
  return parts.map((part, i) => {
    const foot = [part.footer, i ? null : more].filter(Boolean).join(' ');
    return { free: i > 0, h: 34 + 24 + (abreast - 1) * 16 + part.rows.length * 33 + (foot ? lines(foot, 96) * 14 + 8 : 0) + 14, html: `<h2>${esc(part.title || 'Every number')}</h2>${head}${part.rows.map(row).join('')}${foot ? `<p class="foot">${esc(foot)}</p>` : ''}` };
  });
}

const runningOf = (names, day) => `${names.join(' v ')}${day ? `, ${day}` : ''}`;
// The document its pages stand in. more: styles of its own, after the report's.
export const sheetOf = (parts, title, { printed = false, still = false, more = '' } = {}) => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=${PAPER.w}${still ? ',user-scalable=no' : ''}"><title>${esc(title)}</title><style>@page{size:${PAPER.w * (printed ? PRINTED : 1)}px ${PAPER.h * (printed ? PRINTED : 1)}px;margin:0}${printed ? `html{zoom:${PRINTED}}` : ''}${STYLE}${more}</style></head><body>${parts.join('')}</body></html>`;

/* The cover by itself (Francisco, 28 December 2026: "At most it should show the cover only and when clicked on share it should then
   become the full document"): what Share shows while its colour, its photograph and its code are chosen. It is the report's own
   first page, made by the same hand, so what is seen is what is sent; it stands still, and whatever shows past its foot is its own
   colour. Nothing of the match in words is in it, so it waits for no one to write. */
export function coverOf(match, { day = '', time = '', look = null, ground = null, code = null } = {}) {
  const names = sideLabels(match.setup);
  const first = cover({ match, stats: statsOf(match), names, sets: resultOf(match).sets, winner: winnerOf(match), day, time, look, ground, code });
  return aloneOf(first, runningOf(names, day), look);
}
export const aloneOf = (first, title, look, more = '') => sheetOf([first], title, { still: true, more: `html,body{height:100%;overflow:hidden;background:${coverColours(look).foot}}${more}` });

// the umpire's chair, the app's mark (assets/icon.svg), in green on paper and in lime on the cover
const mark = (size, colour = GREEN) => `<svg class="mark" width="${size}" height="${size}" viewBox="230 90 600 840" fill="none" stroke="${colour}" stroke-width="58" stroke-linecap="round" stroke-linejoin="round"><path d="M290 150V868M290 424H600M290 286H560V424M600 424L768 868M290 606H669M290 756H726"/></svg>`;

// The cover's light, in its top right corner: rings of one faint lime each, laid on one another. A gradient that fades to
// nothing is printed by iOS as a solid disc on a black square (seen in a PDF made on a simulator), where a plain faint colour is kept.
const LIGHT = [[0, 0.26], [0.5, 0.09], [1, 0]]; // how strong, from its middle to its edge
function glow(fill = LIME, w = 560, h = 480, rings = 56) {
  const at = (f) => { const i = f <= LIGHT[1][0] ? 0 : 1; const [f0, a0] = LIGHT[i]; const [f1, a1] = LIGHT[i + 1]; return a0 + ((a1 - a0) * (f - f0)) / (f1 - f0); };
  let under = 0;
  const all = Array.from({ length: rings }, (_, k) => {
    const want = at(1 - (k + 0.5) / rings); // across this ring's own band
    const a = 1 - (1 - want) / (1 - under);
    under = want;
    const f = 1 - k / rings;
    return `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${((w / 2) * f).toFixed(1)}" ry="${((h / 2) * f).toFixed(1)}" fill-opacity="${a.toFixed(4)}"/>`;
  });
  return `<svg class="glow" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="${fill}">${all.join('')}</svg>`;
}

/* The cover's own colours. Lime's is the app's deep green, as its cards are; another colour's is as deep, in the colour its look has
   at its foot (looks.js: the next colour along), so every one of them holds the cover's small white words as the green does. */
const ON_PHOTO = 'rgba(255,255,255,.86)'; // the small words, over a photograph
export function coverColours(look) {
  if (!look || look.id === 'lime' || !look.lights) return { accent: LIME, top: '#255A45', foot: '#1A4331', on: '#17382A' };
  const h = hueOf(look.lights[1][0].split(',').map(Number));
  return { accent: look.accent, top: colour(0.43, 0.075, h), foot: colour(0.35, 0.062, h), on: colour(0.27, 0.05, h) };
}

// Names as large as the cover holds them beside what stands there: a pair's one under the other where a line would make them small.
export function fitted(names, beside) {
  const fits = (of) => Math.floor((WIDE - beside) / (Math.max(...of.flat().map((n) => n.length)) * 0.56));
  const apart = names.map((n) => (n.includes(' & ') ? [`${n.split(' & ')[0]} &`, n.split(' & ')[1]] : [n]));
  const under = fits(names) < 24 && apart.some((a) => a.length > 1);
  return { under, apart, size: Math.max(14, Math.min(under ? 30 : 46, fits(under ? apart : names))) };
}

function cover({ match, stats, names, sets, winner, day, time, look, ground, code }) {
  const c = coverColours(look);
  // the names beside the sets, and the winner's pill
  const beside = sets.reduce((w, g) => w + (Math.max(...g) > 9 ? 48 : 26) + 18, 0) + (winner != null ? 84 : 0);
  const { under, size, apart } = fitted(names, beside);
  const side = (x) => `<div class="side${under ? ' under' : ''}"${x ? '' : ` style="color:${c.accent}"`}><b style="font-size:${size}px"><span>${(under ? apart[x] : [names[x]]).map(esc).join('<br>')}</span>${winner === x ? `<em class="pill" style="background:${c.accent};color:${c.on}">Winner</em>` : ''}</b>${sets.map((g) => `<i class="${winner != null && g[x] < g[1 - x] ? 'lost' : ''}">${g[x]}</i>`).join('')}</div>`;
  const rules = [match.setup.kind === 'doubles' ? 'Doubles' : 'Singles', ...formatWords(match.setup.format).split(' · ').map(cap)];
  const about = [[day, 'Played'], [time, 'Began'], [long(stats.minutes), 'On court']].filter(([v]) => v);
  // the code, and where its address is given a link too: read on the iPhone it was sent to, a report's code can't be scanned
  const [open, shut] = code && code.address ? [`<a class="scan" href="${esc(code.address)}">`, '</a>'] : ['<div class="scan">', '</div>'];
  const scan = code ? `${open}<div><span>Online</span><b>Scan to see the match</b></div><svg role="img" aria-label="A code to scan, which opens the match online" width="76" height="76" viewBox="-3 -3 ${code.n + 6} ${code.n + 6}" shape-rendering="crispEdges"><rect x="-3" y="-3" width="${code.n + 6}" height="${code.n + 6}" rx="2.4" fill="#fff"/><path d="${code.d}" fill="${INK}"/></svg>${shut}` : '';
  return frontOf({ c, ground, title: 'Match Report', pills: rules, inside: `${side(0)}${side(1)}<p>${esc(taleOf(match, stats))}</p>`, about, more: scan });
}
/* A cover's own page: what it is, what it is of in pills, whatever it has inside, and at its foot when and how long. */
export const frontOf = ({ c, ground, title, pills, inside, about, more = '' }) => `<section class="page cover${ground ? ' photo' : ''}" style="background:${ground ? c.foot : `linear-gradient(${c.top},${c.foot})`}">${ground ? `<img class="ground" src="${ground}" alt="">` : glow(c.accent)}<div class="brand">${mark(30, c.accent)}<div>${esc(NAME)}<span>${esc(PROMISE)}</span></div></div><div class="middle"><h1>${esc(title)}</h1><div class="pills">${pills.map((r) => `<em class="pill">${esc(r)}</em>`).join('')}</div>${inside}</div><div class="about">${about.map(([v, k]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${more}</div></section>`;

const row = (r) => `<div class="row"><b class="you">${esc(r.values[0])}</b><span>${esc(r.title)}</span><b>${esc(r.values[1])}</b><div class="bars"><i style="flex:${Math.max(0.001, r.share[0]).toFixed(3)}"></i><i style="flex:${Math.max(0.001, r.share[1]).toFixed(3)}"></i></div></div>`;

// Who led, from the first point to the last, as on the match's page.
function lineOf(match, stats, winner) {
  const [w, h] = [WIDE, 196];
  const at = flowIn(stats.flow, w, h);
  const end = at.x(stats.flow.length - 1);
  const ends = setEnds(stats);
  const marks = placed(marksOf(stats, winner), stats.flow, w, h, ends);
  const shut = `${at.path}L${end.toFixed(1)} ${at.base.toFixed(1)}L2 ${at.base.toFixed(1)}Z`;
  const text = (x, y, t, more = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="11" fill="${SOFT}" ${more}>${esc(t)}</text>`;
  return `<svg width="${w}" height="${h + 26}" viewBox="0 0 ${w} ${h + 26}" style="overflow:visible"><defs><clipPath id="up"><rect x="0" y="0" width="${w}" height="${at.base}"/></clipPath><clipPath id="down"><rect x="0" y="${at.base}" width="${w}" height="${h - at.base}"/></clipPath></defs>
${ends.slice(0, -1).map((n) => `<path d="M${at.x(n).toFixed(1)} 0V${h}" stroke="${INK}" stroke-opacity="0.14"/>`).join('')}
<path d="${shut}" fill="${GREEN}" fill-opacity="0.16" clip-path="url(#up)"/><path d="${shut}" fill="${INK}" fill-opacity="0.08" clip-path="url(#down)"/>
<path d="M0 ${at.base.toFixed(1)}H${w}" stroke="${INK}" stroke-opacity="0.22"/>
<path d="${at.path}" fill="none" stroke="${GREEN}" stroke-width="2.4" stroke-linejoin="round" clip-path="url(#up)"/><path d="${at.path}" fill="none" stroke="#6F7A73" stroke-width="2.4" stroke-linejoin="round" clip-path="url(#down)"/>
${marks.map((m) => `<circle cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="4" fill="#fff" stroke="${INK}" stroke-width="2"/>${m.words.map((t, i) => text(m.right ? m.left + m.width : m.left, m.top + 13 + i * 17, t, m.right ? 'text-anchor="end"' : '')).join('')}`).join('')}
${underLine(match, stats, w).map((x) => text(x.right ? w - 2 : x.left, h + 18, x.words, x.right ? 'text-anchor="end"' : '')).join('')}</svg>`;
}

const pointsOf = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;
// how high a game's line is: what is said of it and its pill take one, or as many as they need (on the safe side, in points)
const tall = (words, broke) => { const need = words.length * (broke ? 6.1 : 5.9) + (broke ? 44 : 0); return 22 + (need <= 306 ? 0 : Math.ceil(need / 280) - 1) * 14; };
// a set's or a game's points and how long it took, at the end of its line; neither of games nobody saw
const ends = ({ points, took }) => `<i>${esc(points || '')}</i><i>${esc(took || '')}</i>`;
// a set's time as its games' are written, to the second, so that they add up to it, and the sets to the match
const timed = (seconds) => (seconds < 3600 ? clock(seconds) : `${Math.floor(seconds / 3600)}:${clock(seconds % 3600).padStart(5, '0')}`);
// Each set's games: how it stood after each, how it went that way, its points and its time, with the set's own over them.
function gamesOf(match, stats, names) {
  const out = [];
  const own = { You: 'You', Us: 'We', Them: 'They' };
  for (const g of stats.list) {
    if (!out[g.set]) out[g.set] = { title: g.tiebreak === 'match' ? 'Match tie-break' : cap(setWords(match, g.set)), rows: [], of: [] };
    const after = g.tiebreak === 'match' ? stats.sets[g.set].games : g.before.map((n, x) => n + (x === g.side ? 1 : 0));
    const least = g.points[1 - g.side];
    const by = own[names[g.side]] || names[g.side];
    const broke = !g.tiebreak && !g.unseen && g.server !== g.side;
    const how = g.unseen ? 'put in afterwards' : g.tiebreak ? `won it ${g.points[g.side]}–${least}` : `${broke ? 'broke' : 'held'} ${g.deuces ? `after ${g.deuces === 1 ? 'a deuce' : `${g.deuces} deuces`}` : least ? `to ${[0, 15, 30, 40][Math.min(3, least)]}` : 'to love'}`;
    const words = g.unseen ? `${by}, ${how}` : `${by} ${how}`;
    out[g.set].of.push(g);
    // names too long for one line take another: nothing of what happened is ever cut
    out[g.set].rows.push({ after: after.join('–'), words, broke, h: tall(words, broke), points: g.unseen ? null : pointsOf(g.points[0] + g.points[1]), took: g.unseen || !(g.seconds > 0) ? null : clock(g.seconds) });
  }
  return out.filter(Boolean).map((x) => {
    const seen = !x.of.some((g) => g.unseen);
    const seconds = x.of.reduce((n, g) => n + g.seconds, 0);
    return { ...x, score: x.rows[x.rows.length - 1].after, points: seen ? pointsOf(x.of.reduce((n, g) => n + g.points[0] + g.points[1], 0)) : null, took: seen && seconds > 0 ? timed(seconds) : null };
  });
}
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const STYLE = `
*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:-apple-system,system-ui,"Helvetica Neue",Arial,sans-serif;color:${INK};background:#fff;width:${PAPER.w}px;-webkit-text-size-adjust:none}
.page{position:relative;width:${PAPER.w}px;height:${PAPER.h - 1}px;overflow:hidden;background:#FDFDFB;break-after:page;page-break-after:always}
.page:last-child{break-after:auto;page-break-after:auto}
header{position:absolute;left:${SIDE}px;right:${SIDE}px;top:34px;display:flex;align-items:center;gap:7px;font-size:11px;color:${SOFT}}
main{position:absolute;left:${SIDE}px;right:${SIDE}px;top:${TOP}px}
footer{position:absolute;left:${SIDE}px;right:${SIDE}px;bottom:28px;display:flex;justify-content:space-between;font-size:10px;color:${SOFT}}
h2{font-size:19px;line-height:24px;letter-spacing:-.4px;margin-bottom:10px;height:24px}
h3{font-size:12px;line-height:16px;height:26px;color:${SOFT};font-weight:600}
/* cut to its own height, with room at its sides: a mark on the line's last point stands half past its end */
.part{margin:0 -8px ${GAP}px;padding:0 8px;overflow:hidden}
.say{font-size:13.5px;line-height:20px;margin-bottom:10px}
.foot{font-size:10px;line-height:14px;color:${SOFT};margin-top:8px}
.names{display:flex;justify-content:space-between;gap:16px;font-size:12px;line-height:16px}
.names b{flex:0 1 auto;max-width:calc(50% - 8px)}.names b+b{text-align:right}
.you{color:${GREEN}}
.row{position:relative;height:33px;border-top:1px solid rgba(15,21,18,.1);display:flex;align-items:baseline;padding-top:6px;font-size:12px;color:${SOFT}}
.row b{flex:1;font-size:15px;line-height:18px;color:${INK};font-variant-numeric:tabular-nums;font-weight:600}
.row b.you{color:${GREEN}}
.row b:nth-of-type(2){text-align:right}
.bars{position:absolute;left:0;right:0;bottom:4px;display:flex;gap:2px}
.bars i{height:3px;border-radius:2px;background:${GREEN}}
.bars i+i{background:#B9BFBA}
.tiles{display:flex;gap:12px}
.tile{flex:1;min-width:0;border-radius:12px;background:#F1F3EC;padding:9px 13px;display:flex;flex-direction:column}
.tile b{font-size:16px;line-height:19px}.tile i{font-style:normal;font-size:11px;line-height:14px;font-weight:600;color:${GREEN}}.tile span{font-size:10px;line-height:13px;color:${SOFT}}
.four{width:100%;border-collapse:collapse;font-size:12px;table-layout:fixed}
.four th{height:24px;font-size:12px;line-height:15px;vertical-align:bottom;text-align:right;overflow-wrap:anywhere;padding:0 0 4px 6px}
.four th:first-child,.four td:first-child{text-align:left;width:32%;color:${SOFT}}
.four td{height:24px;border-top:1px solid rgba(15,21,18,.1);text-align:right;font-variant-numeric:tabular-nums;color:${SOFT}}
.four td.best{color:${INK};font-weight:700}
.sums{display:flex;justify-content:space-between;align-items:baseline}
.sums span{font-size:11px;font-weight:400;letter-spacing:0;color:${SOFT}}
.set{display:flex;align-items:baseline;gap:10px;height:28px;line-height:16px;padding-top:6px;color:${SOFT}}
.set b{font-size:13px;color:${INK};font-weight:600}
.set span{flex:1;font-variant-numeric:tabular-nums}
.game{border-top:1px solid rgba(15,21,18,.1);display:flex;align-items:center;gap:10px;font-size:11.5px;line-height:14px;color:${SOFT}}
.game b{flex:none;width:36px;color:${INK};font-variant-numeric:tabular-nums}
.game span{flex:1;min-width:0}
.game.broke span{color:${INK};font-weight:600}
.game .pill{margin-left:4px;vertical-align:1px}
.set i,.game i{flex:none;width:62px;font-style:normal;font-weight:400;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.set i{font-weight:600;color:${INK}}
.set i+i,.game i+i{width:58px}
/* a pill: what is so of a thing, in a word */
.pill{flex:none;display:inline-block;font-style:normal;font-weight:700;white-space:nowrap;height:13px;line-height:13px;padding:0 6px;border-radius:7px;font-size:7.5px;letter-spacing:.1px;background:#E3F0DC;color:#1F5A3D}
.cover{color:#fff}
.ground{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover}
.cover .pill{height:20px;line-height:20px;padding:0 10px;border-radius:10px;font-size:9.5px;background:rgba(255,255,255,.16);color:#fff}
.pills{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:22px}
.glow{position:absolute;right:-190px;top:-190px}
.brand{position:absolute;left:${SIDE}px;top:52px;display:flex;align-items:center;gap:11px;font-size:15px;line-height:19px;font-weight:600}
.brand span{display:block;font-size:11.5px;line-height:15px;font-weight:400;color:rgba(255,255,255,.82)}
.middle{position:absolute;left:${SIDE}px;right:${SIDE}px;top:266px}
h1{font-size:15px;font-weight:500;color:rgba(255,255,255,.82);margin-bottom:12px}
.side{display:flex;align-items:baseline;gap:18px;line-height:1.24}.side+.side.under{margin-top:10px}
.side b{flex:1;min-width:0;display:flex;align-items:center;gap:12px;letter-spacing:-.026em;font-weight:700}
.side b span{white-space:nowrap}
.side b .pill{letter-spacing:.1px;position:relative;top:2px}
.side i{font-style:normal;font-size:40px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-1px;min-width:26px;text-align:right}
.side .lost{opacity:.5}
.middle p{font-size:18px;line-height:25px;margin-top:20px;color:rgba(255,255,255,.88);max-width:420px}
.about{position:absolute;left:${SIDE}px;right:${SIDE}px;bottom:54px;display:flex;align-items:flex-end;gap:24px;border-top:1px solid rgba(255,255,255,.22);padding-top:16px}
.about span{display:block;font-size:11px;color:rgba(255,255,255,.7);margin-bottom:3px}
.about b{font-size:13px;font-weight:600}
.about div{flex:none;white-space:nowrap}
.scan{margin-left:auto;display:flex;align-items:flex-end;gap:14px;text-align:right;color:inherit;text-decoration:none}.scan svg{display:block}.scan div{white-space:normal;max-width:84px}
.photo h1,.photo .middle p{color:#fff}.photo .about span,.photo .brand span{color:${ON_PHOTO}}.photo .about{border-top-color:rgba(255,255,255,.4)}.photo .pills .pill{background:rgba(255,255,255,.22)}
`;
