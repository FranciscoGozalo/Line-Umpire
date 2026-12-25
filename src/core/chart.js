/* The line of a match: after each point, how far ahead side 0 was. Where it goes in the room it is given, and where the
   few words on it can stand without lying over it. Plain arithmetic, tested (test/look.test.mjs); drawn by src/ui/flow.js. */
import { boardOf } from './match.js';

const EDGE = 8;
const LEAST = 4; // points ahead or behind worth saying

/* { x(i), y(v), base, path }: i the point's number (0 before the first), v how far ahead; base the level line; path the line
   itself, for an SVG. It takes all the height there is, each side as much of it as it was ahead. */
export function flowIn(flow, w, h, edge = EDGE) {
  const hi = Math.max(2, ...flow);
  const lo = Math.max(2, ...flow.map((v) => -v));
  const each = (h - 2 * edge) / (hi + lo);
  const base = edge + hi * each;
  const x = (i) => 2 + (i / Math.max(1, flow.length - 1)) * (w - 4);
  const y = (v) => base - v * each;
  return { x, y, base, path: flow.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('') };
}

/* What is worth marking, the more telling first: { at: the point's number, words }. The furthest side 0 was behind if it won,
   the furthest ahead if it lost, or the other way about where that was nothing much; and the first of the match points saved. */
export function marksOf(stats, winner) {
  const out = [];
  const behind = -Math.min(...stats.flow);
  const ahead = Math.max(...stats.flow);
  const down = { at: stats.flow.indexOf(-behind), words: [`${behind} points behind`], big: behind };
  const up = { at: stats.flow.indexOf(ahead), words: [`${ahead} points ahead`], big: ahead };
  const far = (winner === 1 ? [up, down] : [down, up]).find((m) => m.big >= LEAST);
  if (far) out.push({ at: far.at, words: far.words });
  if (stats.saved && stats.brink != null) out.push({ at: stats.brink, words: [`${stats.saved} match ${stats.saved === 1 ? 'point' : 'points'}`, 'saved'] });
  const set = (at) => { const i = stats.marks.findIndex((k) => at <= k.at); return stats.marks.length > 1 && i >= 0 ? `${['first', 'second', 'last'][i]} set` : 'set'; };
  return out.map((m) => ({ ...m, set: set(m.at) }));
}

// Where each set ended, the one a match was stopped in too.
export const setEnds = (stats) => { const ends = stats.marks.map((k) => k.at); return ends[ends.length - 1] === stats.played ? ends : [...ends, stats.played]; };

/* Each set's name under its part of the line, as much of it as there is room for: { at, words, left } or { right: true },
   the last one ending where the line does. */
export function setWords(match, stats, w) {
  const at = setEnds(stats);
  const last = at.length - 1;
  const ends = at.map((n) => 2 + (n / Math.max(1, stats.flow.length - 1)) * (w - 4));
  const decider = match.setup.format.final === 'tiebreak' && last === 2;
  let said = 0; // where the words before end
  return at.map((n, i) => {
    // the last ends where the line does, and may start before its own part of it as far as the one before leaves room
    const from = i ? ends[i - 1] : 0;
    const room = i && i === last ? ends[i] - said - 14 : ends[i] - from - 10;
    const names = decider && i === 2 ? ['Tie-break', 'TB'] : last ? [`${['First', 'Second', 'Third'][i]} set`, ['1st', '2nd', '3rd'][i]] : ['One set'];
    const words = names.find((n) => n.length * 6.6 <= room);
    if (!words) return null;
    const left = from + (i ? 7 : 0);
    said = left + words.length * 6.6;
    return { at: n, words, ...(i === last && last ? { right: true } : { left }) };
  }).filter(Boolean);
}

/* How things stood after so many points, in figures: the sets, the games and the points, side 0's first: "3–6  4–2  40–30". */
export function standing(match, stats, n) {
  const b = boardOf({ ...match, won: match.won.slice(0, n), when: null, faults: '', ended: null });
  const p = b.points;
  const points = b.over || !p.some((x) => x && x !== '0') ? null : p[0] === 'Ad' ? 'Ad in' : p[1] === 'Ad' ? 'Ad out' : p.join('–');
  return [...b.sets.map((x) => x.join('–')), b.games && !b.over ? b.games.join('–') : null, points].filter(Boolean).join('   ');
}

const LINE = 17;
const wide = (words) => Math.max(...words.map((t) => t.length)) * 7.3 + 4; // at 14 points, a little over

/* sets: where the sets end, whose upright lines a mark's words stand clear of if they can.
   Those of marks there is room for: { at, x, y (of its dot), words, left, top, width, height, right: its words end by the
   dot }. A mark's words stand beside its dot, over or under it, wherever they lie clear of the line, of each other and of
   the edges; one with nowhere to stand is left out. */
export function placed(marks, flow, w, h, sets = []) {
  const { x, y } = flowIn(flow, w, h);
  const out = [];
  for (const m of marks) {
    const px = x(m.at);
    const py = y(flow[m.at]);
    const shapes = m.words.length > 1 ? [m.words, [m.words.join(' ')]] : [m.words];
    let best = null;
    for (const words of shapes) {
      const width = wide(words);
      const height = words.length * LINE;
      for (const right of [false, true]) {
        for (const down of [0, 1, -1, 2, -2]) {
          const left = down === 0 ? (right ? px - 11 - width : px + 11) : right ? px + 5 - width : px - 5;
          const top = down === 0 ? py - height / 2 : down > 0 ? py + 11 + (down - 1) * 16 : py - 11 - height + (down + 1) * 16;
          if (left < 0 || left + width > w || top < -4 || top + height > h + 4) continue;
          if (out.some((o) => left < o.left + o.width + 8 && left + width + 8 > o.left && top < o.top + o.height + 2 && top + height + 2 > o.top)) continue;
          let over = 0;
          flow.forEach((v, i) => { const xi = x(i); const yi = y(v); if (xi > left - 2 && xi < left + width + 2 && yi > top - 1 && yi < top + height + 1) over++; });
          const cut = sets.filter((n) => x(n) > left && x(n) < left + width).length;
          const cost = over * 10 + cut * 0.8 + Math.abs(down) + (right ? 0.5 : 0) + (words.length === 1 && shapes.length > 1 ? 0.25 : 0);
          if (!best || cost < best.cost) best = { cost, over, at: m.at, x: px, y: py, words, left, top, width, height, right };
        }
      }
    }
    if (best && best.over === 0) { const { cost, over, ...it } = best; out.push(it); }
  }
  return out;
}
