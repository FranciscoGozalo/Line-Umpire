/* The line of a match: after each point, how far ahead side 0 was. Where it goes in the room it is given, and where the
   few words on it can stand without lying over it. Plain arithmetic, tested (test/look.test.mjs); drawn by src/ui/flow.js. */
import { boardOf } from './match.js';
import { plain } from './wording.js';

// Who leads, point by point, is all teeth: each is drawn as the middle of the few around it, the ends as they are.
// far: how many times as far round each it looks, for a line drawn small.
export function curve(line, far = 1) {
  const reach = far * (line.length > 60 ? 3 : line.length > 30 ? 2 : 1);
  return line.map((v, i) => {
    const r = Math.min(reach, i, line.length - 1 - i);
    let sum = 0;
    for (let n = i - r; n <= i + r; n++) sum += line[n];
    return sum / (2 * r + 1);
  });
}
/* One curve wherever a line is drawn, the reel's (studio/reel.js) and the pages' (Francisco, 26 December 2026: "The card lines are all
   straight whilst the reels have curves (the curves are much better). Shouldn't it be aligned? One visual language?"): from the
   middle of one step to the middle of the next, bending towards the point between them. */
export function bend(points, to) {
  to.moveTo(...points[0]);
  for (let n = 1; n < points.length - 1; n++) to.quadraticCurveTo(points[n][0], points[n][1], (points[n][0] + points[n + 1][0]) / 2, (points[n][1] + points[n + 1][1]) / 2);
  to.lineTo(...points[points.length - 1]);
}
// The same, for an SVG.
function drawn(points) {
  const out = [];
  const at = (...n) => n.map((v) => v.toFixed(1)).join(' ');
  bend(points, { moveTo: (x, y) => out.push(`M${at(x, y)}`), quadraticCurveTo: (a, b, x, y) => out.push(`Q${at(a, b, x, y)}`), lineTo: (x, y) => out.push(`L${at(x, y)}`) });
  return out.join('');
}
/* A curve through every one of its points, for a line with a dot at each: level where the points turn, so that it never goes
   higher or lower than they do. */
// How steep it is at each of them.
function leans(points) {
  const rise = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0]));
  return points.map((_, i) => {
    if (!i || i === points.length - 1) return rise[i ? i - 1 : 0];
    const [a, b] = [rise[i - 1], rise[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
}
export function through(points) {
  const at = (...n) => n.map((v) => v.toFixed(1)).join(' ');
  const lean = leans(points);
  return points.map((p, i) => {
    if (!i) return `M${at(...p)}`;
    const q = points[i - 1];
    const third = (p[0] - q[0]) / 3;
    return `C${at(q[0] + third, q[1] + lean[i - 1] * third, p[0] - third, p[1] - lean[i] * third, ...p)}`;
  }).join('');
}

// How high that curve is at x, between its first point and its last.
export function heightAt(points, x) {
  const i = Math.max(1, points.findIndex((p) => p[0] >= x));
  const [q, p] = [points[i - 1], points[i]];
  const lean = leans(points);
  const third = (p[0] - q[0]) / 3;
  const t = Math.max(0, Math.min(1, (x - q[0]) / (p[0] - q[0])));
  const u = 1 - t;
  return u ** 3 * q[1] + 3 * u * u * t * (q[1] + lean[i - 1] * third) + 3 * u * t * t * (p[1] - lean[i] * third) + t ** 3 * p[1];
}
/* Where a few words stand by one of its points: { left, top }, over it, or under it where the curve would run through them there and
   wouldn't here (Francisco, 29 December 2026: "minor tweaks and polishing"; a line falling to its last match ran behind that match's
   own figure). wide, tall: the words' own size; from, to: the room across; off: how far from the point they stand. */
export function wordsBy(points, n, { wide, tall, from, to, off = 11 }) {
  const [px, py] = points[n];
  const left = Math.max(from, Math.min(to - wide, px - wide / 2));
  const run = (top) => {
    let over = 0;
    for (let x = Math.max(left, points[0][0]); x <= Math.min(left + wide, points[points.length - 1][0]); x += 2) { const y = heightAt(points, x); if (y > top - 1 && y < top + tall + 1) over++; }
    return over;
  };
  const [up, down] = [py - off - tall, py + off];
  return { left, top: run(up) > run(down) ? down : up };
}

/* The wearer's heart rate from the first point to the last (stats.js pulse), as the same curve: { x(at), path, ticks: [{ beat, y }],
   top: { x, y }, its highest }. The scale is in twenties, two of them at least. played: the points of the match. */
export function heartIn({ line }, played, w, h, left = 34) {
  const near = curve(line.map((p) => p.beat));
  const beats = line.map((p) => p.beat);
  const lo = Math.floor(Math.min(...beats) / 20) * 20;
  const hi = Math.max(lo + 40, Math.ceil(Math.max(...beats) / 20) * 20);
  const x = (at) => left + 6 + (at / Math.max(1, played - 1)) * (w - left - 12);
  const y = (beat) => 8 + (h - 16) * (1 - (beat - lo) / (hi - lo));
  const points = line.map((p, i) => [x(p.at), y(near[i])]);
  const top = near.indexOf(Math.max(...near));
  const step = hi - lo > 80 ? 40 : 20;
  return { x, path: drawn(points), ticks: Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => ({ beat: lo + i * step, y: y(lo + i * step) })), top: { x: points[top][0], y: points[top][1] }, end: { x: points[points.length - 1][0], y: points[points.length - 1][1] } };
}

const EDGE = 8;
const LEAST = 4; // points ahead or behind worth saying

/* { x(i), y(i), base, path }: i the point's number (0 before the first), y the line's height there; base the level line; path the
   line itself, for an SVG. It takes all the height there is, each side as much of it as it was ahead. */
export function flowIn(flow, w, h, edge = EDGE, far = 1) {
  const line = curve(flow, far);
  const hi = Math.max(2, ...line);
  const lo = Math.max(2, ...line.map((v) => -v));
  const each = (h - 2 * edge) / (hi + lo);
  const base = edge + hi * each;
  const x = (i) => 2 + (i / Math.max(1, flow.length - 1)) * (w - 4);
  const to = (v) => base - v * each;
  // the curve passes a little inside each point it bends towards
  const y = (i) => to(i > 0 && i < line.length - 1 ? (line[i - 1] + 6 * line[i] + line[i + 1]) / 8 : line[i]);
  return { x, y, base, path: drawn(line.map((v, i) => [x(i), to(v)])) };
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
  if (far && !stats.unseen) out.push({ at: far.at, words: far.words }); // with games nobody saw, how far ahead anybody was isn't known
  if (stats.saved && stats.brink != null) out.push({ at: stats.brink, words: [`${stats.saved} match ${stats.saved === 1 ? 'point' : 'points'}`, 'saved'] });
  const set = (at) => { const i = stats.marks.findIndex((k) => at <= k.at); return stats.marks.length > 1 && i >= 0 ? `${['first', 'second', 'last'][i]} set` : 'set'; };
  return out.map((m) => ({ ...m, set: set(m.at) }));
}

// How many points long a match was, those nobody saw among them (a score put right, a set put in afterwards): where its line ends.
export const lengthOf = (stats) => stats.flow.length - 1;

// Where each set ended, the one a match was stopped in too.
export const setEnds = (stats) => { const ends = stats.marks.map((k) => k.at); return ends[ends.length - 1] === lengthOf(stats) ? ends : [...ends, lengthOf(stats)]; };

/* Each set's name under its part of the line, as much of it as there is room for: { at, words, left } or { right: true },
   the last one ending where the line does. */
// say: how they are put (wording.js), before they are measured
export function setWords(match, stats, w, say = plain) {
  const at = setEnds(stats);
  const last = at.length - 1;
  const ends = at.map((n) => 2 + (n / Math.max(1, stats.flow.length - 1)) * (w - 4));
  const decider = match.setup.format.final === 'tiebreak' && last === 2;
  let said = 0; // where the words before end
  return at.map((n, i) => {
    // the last ends where the line does, and may start before its own part of it as far as the one before leaves room
    const from = i ? ends[i - 1] : 0;
    const room = i && i === last ? ends[i] - said - 14 : ends[i] - from - 10;
    const names = decider && i === 2 ? ['Tie-break', 'TB'] : last || match.setup.format.sets === 3 ? [`${['First', 'Second', 'Third'][i]} set`, ['1st', '2nd', '3rd'][i]] : { 0: ['Match tie-break', 'Tie-break', 'TB'], 8: ['Pro set'] }[match.setup.format.games] || ['One set'];
    const words = names.map((n) => say(n)).find((n) => n.length * 6.6 <= room);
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
    const py = y(m.at);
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
          flow.forEach((v, i) => { const xi = x(i); const yi = y(i); if (xi > left - 2 && xi < left + width + 2 && yi > top - 1 && yi < top + height + 1) over++; });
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
