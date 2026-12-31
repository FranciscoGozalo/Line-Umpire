/* A report's cover, one match's (report.js) and several matches' (overallreport.js) alike: the White Border (Francisco, 31 December 2026: "mock a better
   cover layout perhaps with bordes or something (you decide)"; of the three drawn for him, "White Border, build it"). What it is of is a panel in
   the colour chosen, with the fine lines of a ball's seam the app's own pages have (ground.js), or a photograph under its layer
   (studio/photograph.js); round it is the paper, and under it, on the paper, who made it, when it was played and its code. A printer at home can't
   reach the edge of a sheet, so nothing of the picture is lost there; and a code is read best on white.

     frontOf({ c, ground, title, pills, inside, about, code })   the page. c: coverColours'; ground: a photograph as it is drawn, or null;
                                                                 about: [[what, its name], …]; code: { n, d, address }, or null
     sidesOf(names, { c, figures, faint, winner })               the two sides one over the other, each with its figures at the right (its sets, or the
                                                                 matches it won), as large as both hold; a set lost is fainter
     coverColours(look)   { accent, top, foot, on }: your side's, the panel's from its head to its foot, and what is written on the accent */
import { NAME, PROMISE } from './brand.js';
import { GROUND, groundLines, linePath } from './ground.js';
import { colour, hueOf } from './looks.js';
import { INK, PAGE, SOFT, across, esc } from './paper.js';

const LIME = '#D7F24A';
const EDGE = 28; // the paper round the panel
const PANEL = { w: 539, h: 650, in: 30 };
const ROOM = PANEL.w - 2 * PANEL.in;

/* Lime's is the app's deep green, as its cards are; another colour's is as deep, in the colour its look has at its foot (looks.js: the next colour
   along), so every one of them holds the panel's small white words as the green does. */
export function coverColours(look) {
  if (!look || look.id === 'lime' || !look.lights) return { accent: LIME, top: '#255A45', foot: '#1A4331', on: '#17382A' };
  const h = hueOf(look.lights[1][0].split(',').map(Number));
  return { accent: look.accent, top: colour(0.43, 0.075, h), foot: colour(0.35, 0.062, h), on: colour(0.27, 0.05, h) };
}

// the umpire's chair, the app's mark (assets/icon.svg), in the pages' own colour
export const mark = (size) => `<svg class="mark" width="${size}" height="${size}" viewBox="230 90 600 840" fill="none" stroke-width="58" stroke-linecap="round" stroke-linejoin="round"><path d="M290 150V868M290 424H600M290 286H560V424M600 424L768 868M290 606H669M290 756H726"/></svg>`;

// the ball the app's pages have over their top corner, here over the panel's: strokes and nothing else, which iOS prints as they are
const BALL = { ...GROUND, ball: [0.3, -0.17, 0.98] }; // clear of the figures of the tallest it holds, two pairs and their scores
let drawn = null;
const seam = (ink) => {
  if (!drawn) drawn = groundLines(PANEL.w, PANEL.h, BALL).map((l) => `<path d="${linePath(l.points)}" stroke-opacity="${(l.strength * 0.42).toFixed(3)}"/>`).join('');
  return `<svg class="seam" width="${PANEL.w}" height="${PANEL.h}" viewBox="0 0 ${PANEL.w} ${PANEL.h}" fill="none" stroke="${ink}" stroke-width="1">${drawn}</svg>`;
};

/* ---------- the two sides ---------- */

const apart = (name) => (name.includes(' & ') ? [`${name.split(' & ')[0]} &`, name.split(' & ')[1]] : [name]); // a pair's names, one under the other
// and one name too long to be read large beside its figures, a surname under what goes before it
const halved = (name) => { const at = name.includes(' & ') ? -1 : name.trim().lastIndexOf(' '); return at > 0 ? [name.slice(0, at), name.slice(at + 1)] : apart(name); };
const LARGE = 30;
const PILL = 76; // Winner, and the room before it
const FIGURES = [0, 84, 66, 52]; // how large one figure is, two or three
// as large as every line holds, beside what stands at its right
const sized = (lines, room, most, least = 14) => { let s = most; while (s > least && lines.some(({ words, more }) => across(words, s) + more > room)) s--; return s; };
export const alone = (name) => sized(apart(name).map((words) => ({ words, more: 0 })), ROOM, 56);

export function sidesOf(names, { c, figures, faint = () => false, winner = null }) {
  const many = figures[0].length;
  const long = figures[0].reduce((n, _, k) => n + Math.max(...figures.map((f) => String(f[k]).length)), 0);
  const size = Math.max(30, Math.floor((FIGURES[Math.min(3, many)] || 0) * Math.min(1, (many + 0.4) / long)));
  const beside = many ? long * size * 0.63 + (many - 1) * 18 + 20 : 0;
  const fits = (lines) => sized(lines.flatMap((of, x) => of.map((words, i) => ({ words, more: winner === x && i === of.length - 1 ? PILL : 0 }))), ROOM - beside, 42);
  const [whole, two] = [names.map(apart), names.map(halved)];
  const lines = fits(whole) < LARGE && fits(two) > fits(whole) ? two : whole;
  const type = fits(lines);
  return names.map((_, x) => `<div class="side"${x ? '' : ` style="color:${c.accent}"`}><b style="font-size:${type}px;line-height:${Math.round(type * 1.1)}px">${lines[x].map(esc).join('<br>')}${winner === x ? `<em class="pill" style="background:${c.accent};color:${c.on}">Winner</em>` : ''}</b><span class="figures" style="font-size:${size}px">${figures[x].map((v, k) => `<i${faint(x, k) ? ' class="lost"' : ''}>${esc(v)}</i>`).join('')}</span></div>`).join('');
}

/* ---------- the page ---------- */

export function frontOf({ c, ground, title, pills, inside, about, code = null }) {
  // the code, and where its address is given a link too: read on the iPhone it was sent to, a report's code can't be scanned
  const [open, shut] = code && code.address ? [`<a class="scan" href="${esc(code.address)}">`, '</a>'] : ['<div class="scan">', '</div>'];
  const facts = `<div class="about">${about.map(([v, k]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${code ? '<div><span>Scan to see the match</span></div>' : ''}</div>`;
  const scan = code ? `${open}<svg role="img" aria-label="A code to scan, which opens the match online" width="78" height="78" viewBox="-3 -3 ${code.n + 6} ${code.n + 6}" shape-rendering="crispEdges"><rect x="-3" y="-3" width="${code.n + 6}" height="${code.n + 6}" rx="2.4" fill="#fff"/><path d="${code.d}" fill="${INK}"/></svg>${shut}` : '';
  return `<section class="page cover${ground ? ' photo' : ''}"><div class="panel" style="background:${ground ? c.foot : `linear-gradient(${c.top},${c.foot})`}">${ground ? `<img class="ground" src="${ground}" alt="">` : seam(c.accent)}<div class="head"><h1>${esc(title)}</h1><div class="pills">${pills.map((r) => `<em class="pill">${esc(r)}</em>`).join('')}</div></div><div class="inside">${inside}</div></div><div class="under"><div class="brand">${mark(34)}<div>${esc(NAME)}<span>${esc(PROMISE)}</span></div></div>${facts}${scan}</div></section>`;
}

export const COVER = `
.panel{position:absolute;left:${EDGE}px;top:${EDGE}px;width:${PANEL.w}px;height:${PANEL.h}px;border-radius:30px;overflow:hidden;color:#fff}
.ground{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;border-radius:30px}
.seam{position:absolute;left:0;top:0}
.head{position:absolute;left:${PANEL.in}px;right:${PANEL.in}px;top:28px;display:flex;align-items:flex-start;justify-content:space-between;gap:16px}
h1{flex:none;font-size:16px;line-height:22px;font-weight:600;letter-spacing:-.1px}
.pills{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px}
.panel .pill{height:22px;line-height:22px;padding:0 11px;border-radius:11px;font-size:10.5px;background:rgba(255,255,255,.16);color:#fff}
.photo .pills .pill{background:rgba(255,255,255,.22)}
.inside{position:absolute;left:${PANEL.in}px;right:${PANEL.in}px;bottom:${PANEL.in}px}
.side{display:flex;align-items:center;justify-content:space-between;gap:20px}.side+.side{border-top:1px solid rgba(255,255,255,.28);margin-top:18px;padding-top:20px}
.side b,.one{min-width:0;font-weight:700;letter-spacing:-.03em;white-space:nowrap}
.side b .pill{letter-spacing:.1px;margin-left:12px;vertical-align:middle;position:relative;top:-2px}
.figures{flex:none;display:flex;gap:18px;line-height:1.04;font-weight:700;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.figures i{font-style:normal;text-align:right}.figures .lost{color:rgba(255,255,255,.62)}
.won{font-size:104px;line-height:104px;font-weight:700;letter-spacing:-.05em;font-variant-numeric:tabular-nums}.won small{font-size:30px;font-weight:600;letter-spacing:-.02em;margin-left:8px}
.scores{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:14px;font-size:21px;line-height:26px;font-weight:600;font-variant-numeric:tabular-nums}.side+.scores{margin-top:20px}
.scores .lost{color:rgba(255,255,255,.62)}
.inside p{font-size:16px;line-height:22px;margin-top:18px;color:rgba(255,255,255,.9)}.scores+p{margin-top:8px}.photo .inside p{color:#fff}
.under{position:absolute;left:${EDGE + 4}px;right:${EDGE + 4}px;top:${EDGE + PANEL.h}px;bottom:0;display:flex;align-items:center;gap:20px;color:${INK}}
.brand{flex:1;min-width:0;display:flex;align-items:center;gap:12px;font-size:16px;line-height:20px;font-weight:600;letter-spacing:-.1px}
.brand span{display:block;font-size:12px;line-height:16px;font-weight:400;letter-spacing:0;color:${SOFT}}
.about{flex:none;font-size:13px;line-height:19px}.about div{display:flex;justify-content:flex-end;gap:10px;white-space:nowrap}.about span{font-size:11px;color:${SOFT}}.about b{font-weight:600}
.scan{flex:none;color:inherit;text-decoration:none;margin-right:-5px;background:${PAGE}}.scan svg{display:block}
`;
