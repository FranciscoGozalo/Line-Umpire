/* A match's reel, drawn: upright (1080 by 1920), a page for each of its sections, about the match and both who played it.
   What is said and when comes from src/core/reel.js; here is only how it looks and moves.

   Every page is made the same way: its title, the narrator's line as its headline (a sentence at a time, as they are said),
   its figures, and at the foot what the umpire calls. Who is playing is on screen throughout, large as the reel opens and
   again at the result, small at the top between; each side has its own colour there and in every figure after. */
import { NAME, PROMISE } from '../src/core/brand.js';
import { bend, curve } from '../src/core/chart.js';
import { BADGE, CREDIT } from './badge.js';
import { APPLE, SKIES } from '../src/core/skies.js';
import { BAR, C, H, INNER, PAD, SIDE, W, bar, easeOut, fit, font, ground, lerp, lines, look, mark, nameAt, needsTwo, prog, settle, sizeFor, travel, wear } from './draw.js';

const MOVE = 520; // a piece arriving
const GOING = 230; // a piece leaving
const APART = 40; // between one leaving and the next
const PASSED = 340; // from a page the names travel on until they are clear of its title

export const lengthOf = (reel) => reel.ms;
export function sceneAt(reel, ms) {
  let i = 0;
  while (i < reel.scenes.length - 1 && ms >= reel.scenes[i + 1].at) i++;
  return reel.scenes[i];
}
// Shown still (Reduce Motion, and the preview's first picture): a page once it has all arrived, the second where there is one.
export const stillMs = (reel) => { const s = reel.scenes[reel.scenes.length > 2 && reel.of !== 'year' ? 1 : 0]; return s.at + s.ms - 900; };

/* ---------- who is playing ---------- */

const TOP = { y: 290, row: 78, name: 46, figure: 54, cell: 66 };
const MEET = { y: 1010, row: 170, name: 104, figure: 104, cell: 0 };
const RESULT = { y: 760, row: 180, name: 84, figure: 150, cell: 150 };

function board(ctx, reel, ms) {
  const first = reel.scenes[0];
  const last = reel.scenes[reel.scenes.length - 1];
  const down = travel(prog(ms, last.at - 180, 1000));
  const up = first.id === 'meet' ? travel(prog(ms, first.at + first.ms - 300, 1000)) : 1;
  const at = {};
  for (const k of Object.keys(TOP)) at[k] = lerp(first === last ? RESULT[k] : lerp(MEET[k], TOP[k], up), RESULT[k], down);
  // the sets, once their page has shown them; all of them at the result
  const seen = reel.scenes.find((x) => x.id === 'sets');
  const known = seen ? seen.data.rows.filter((r) => !r.open).map((r) => r.score) : [];
  const all = last.data.sets;
  const base = last.at + 260;
  // a side too long for one line at the result stands on two from the first page, so it never changes as the scoreboard moves; and where
  // one side does, the other does too
  const split = reel.names.some((name) => needsTwo(ctx, name, INNER - all.length * RESULT.cell - 24, RESULT.name, 40));
  reel.names.forEach((name, row) => {
    const start = 200 + row * 130;
    const p = settle(prog(ms, start, 900));
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= easeOut(prog(ms, start, MOVE));
    ctx.translate(0, (1 - p) * 50);
    const y = at.y + row * at.row;
    const lost = down > 0 && reel.winner != null && reel.winner !== row ? easeOut(prog(ms, base + 300, 600)) : 0;
    const wide = Math.max(down > 0 ? all.length * RESULT.cell * down : 0, up >= 1 && known.length ? known.length * TOP.cell * (1 - down) : 0);
    ctx.fillStyle = SIDE[row];
    ctx.save();
    ctx.globalAlpha *= 1 - 0.34 * lost;
    const drawn = nameAt(ctx, name, PAD, y, INNER - wide - 24, at.name, 30, { tall: at.row, two: split });
    // the figures stand level with one line of the name, whichever way it is written
    const size = split ? at.name : drawn;
    ctx.restore();
    ctx.textAlign = 'center';
    const put = (set, i, n, cell, fig, o, rise = 0) => {
      if (o <= 0) return;
      ctx.save();
      ctx.globalAlpha *= o;
      font(ctx, fig * (Math.max(...set.map((v) => String(v).length)) > 1 ? 0.76 : 1), 600);
      const ahead = set[row] > set[1 - row];
      ctx.fillStyle = ahead ? SIDE[row] : C.soft;
      ctx.fillText(String(set[row]), PAD + INNER - cell * (n - i - 0.5) + (down ? 6 : 0), y + (fig - size) * 0.3 + rise);
      ctx.restore();
    };
    if (down < 1) known.forEach((set, i) => put(set, i, known.length, TOP.cell, TOP.figure, easeOut(prog(ms, seen.at + seen.ms - 100 + i * 90, 420)) * (1 - prog(down, 0, 0.4))));
    if (down > 0) all.forEach((set, i) => { const from = base + i * 190 + row * 60; put(set, i, all.length, RESULT.cell, RESULT.figure, easeOut(prog(ms, from, 380)), (1 - settle(prog(ms, from, 700))) * 40); });
    ctx.textAlign = 'left';
    ctx.restore();
  });
  // drawn once the names are above it, never through one on its way
  const rule = easeOut(prog(ms, 420, 700)) * (first.id === 'meet' ? easeOut(prog(up, 0.95, 0.05)) : 1);
  if (rule > 0) {
    ctx.save();
    ctx.globalAlpha *= rule;
    ctx.fillStyle = C.rule;
    ctx.fillRect(PAD, lerp(TOP.y + TOP.row + 42, RESULT.y + RESULT.row + 66, down), INNER, 2);
    ctx.restore();
  }
}

/* ---------- the parts of a page ---------- */

export function eyebrow(ctx, text, y) {
  font(ctx, 42, 500);
  ctx.fillStyle = C.dim;
  ctx.fillText(text, PAD, y);
}
// The narrator's sentences, each as it is said, from `y` down, as large as three lines of them can be.
const sentences = (text) => text.match(/[^.!?…]+[.!?…]+[”’]?|[^.!?…]+$/g).map((x) => x.trim());
export function headline(ctx, part, ms, y, out, { most = 88, rows = 3 } = {}) {
  const all = sentences(part.words);
  let size = most + 4;
  let set;
  do {
    size -= 4;
    font(ctx, size, 700);
    set = all.map((x) => lines(ctx, x, INNER, 9));
    // two short sentences share a line where they can
    if (all.length > 1 && ctx.measureText(part.words).width <= INNER) set = [[part.words]];
  } while (size > 52 && (set.flat().length > rows || set.flat().some((l) => ctx.measureText(l).width > INNER)));
  const letters = set.map((ls) => ls.join(' ').length + 9);
  const whole = letters.reduce((n, x) => n + x, 0);
  let from = part.at;
  let at = y;
  set.forEach((ls, n) => {
    ls.forEach((l, k) => {
      const start = from + k * 90 - 60;
      const o = easeOut(prog(ms, start, 460)) * (1 - out);
      if (o > 0) {
        ctx.save();
        ctx.globalAlpha *= o;
        font(ctx, size, 700);
        ctx.fillStyle = C.ink;
        ctx.fillText(l, PAD - size * 0.04, at + (1 - settle(prog(ms, start, 900))) * 40 - 14 * out);
        ctx.restore();
      }
      at += size * 1.12;
    });
    from += (part.ms * letters[n]) / whole;
  });
}
// The whole numbers in a figure, counted up ("64%", "4 of 7": its first; "3.4").
export function counted(text, p) {
  if (p >= 1) return text;
  return String(text).replace(/\d+(\.\d)?/, (n) => (n.includes('.') ? (Number(n) * p).toFixed(1) : String(Math.round(Number(n) * p))));
}
// Three figures or so side by side, what each is under it; a side's in its own colour.
export function figures(ctx, k, list, y, start, out = 0) {
  if (!list.length) return;
  const wide = INNER / list.length;
  const most = Math.min(...list.map((f) => sizeFor(ctx, f.value, wide - 52, 92, 54, 600))); // one size for all
  list.forEach((f, i) => k.piece(start + i * 110, out, () => {
    const p = settle(prog(k.at, start + i * 110, 1000));
    const x = PAD + i * wide;
    font(ctx, most, 600);
    ctx.fillStyle = f.side == null ? C.ink : SIDE[f.side];
    ctx.fillText(counted(f.value, p), x - 3, y);
    ctx.fillStyle = C.soft;
    // one size for all, on two lines each where a pair's names are long
    const size = Math.min(...list.map((g) => sizeFor(ctx, g.line, wide - 24, 36, 26, 600)));
    const long = list.some((g) => { font(ctx, size, 600); return ctx.measureText(g.line).width > wide - 20; });
    font(ctx, long ? 32 : size, 600);
    const under = lines(ctx, f.line, wide - 20, 2);
    under.forEach((l, n) => ctx.fillText(l, x, y + 54 + n * 38));
    font(ctx, 34, 400);
    if (f.what) ctx.fillText(f.what, x, y + 98 + (long ? 38 : 0));
  }));
}
// Figures for both sides, a row each: its title, the two of them, and a bar shared between them.
function compared(ctx, k, rows) {
  const few = rows.length < 3;
  const gap = rows.length > 3 ? 224 : few ? 370 : 280;
  const from = rows.length > 3 ? 1010 : few ? 1100 : 1040;
  // as large as leaves the two apart
  font(ctx, 140, 600);
  const size = few ? Math.min(140, ...rows.map((r) => (140 * (INNER - 90)) / (ctx.measureText(r.values[0]).width + ctx.measureText(r.values[1]).width))) : 92;
  rows.forEach((r, i) => {
    const y = from + i * gap;
    const start = 160 + i * 260;
    k.piece(start, rows.length - i, () => {
      const p = settle(prog(k.at, start + 100, 1100));
      font(ctx, 40, 600);
      ctx.fillStyle = C.dim;
      ctx.fillText(r.title, PAD, y - (few ? 124 : 88));
      font(ctx, size, 600);
      ctx.fillStyle = SIDE[0];
      ctx.fillText(counted(r.values[0], p), PAD - 4, y + 14);
      ctx.fillStyle = SIDE[1];
      ctx.textAlign = 'right';
      ctx.fillText(counted(r.values[1], p), PAD + INNER + 4, y + 14);
      ctx.textAlign = 'left';
      shared(ctx, r.share, y + 52, p);
    });
  });
}
export function shared(ctx, share, y, p) {
  const room = INNER - (share[0] && share[1] ? 10 : 0);
  bar(ctx, PAD, y, room * share[0] * p, 12, BAR[0]);
  const right = room * share[1] * p;
  bar(ctx, PAD + INNER - right, y, right, 12, BAR[1]);
}
// Two figures with a dash, each in its side's colour, from the left; how wide it is. sides: whose each is; lit: how much of the first,
// the dash and the second is there.
export function score(ctx, pair, x, y, size, alpha = 1, sides = [0, 1], lit = [1, 1, 1]) {
  font(ctx, size, 600);
  let at = x;
  [[String(pair[0]), SIDE[sides[0]]], ['–', C.soft], [String(pair[1]), SIDE[sides[1]]]].forEach(([t, colour], i) => {
    ctx.save();
    ctx.globalAlpha *= alpha * lit[i];
    ctx.fillStyle = colour;
    ctx.fillText(t, at, y);
    ctx.restore();
    at += ctx.measureText(t).width + (i < 2 ? size * 0.05 : 0);
  });
  return at - x;
}
// As large as the widest of these scores can be on one line, and no larger than a big figure.
export function scoreSize(ctx, pairs) {
  font(ctx, 300, 600);
  return Math.min(300, (300 * INNER) / Math.max(...pairs.map(([a, b]) => ctx.measureText(`${a}–${b}`).width + 30)));
}

/* ---------- the line of who led ---------- */

// The line as far as it has been played, a soft light between it and level, and a ball at its end.
function along(ctx, path, end, mid, top, tall) {
  const i = Math.floor(end);
  const part = end - i;
  const seen = path.slice(0, i + 1);
  if (part > 0 && path[i + 1]) seen.push([lerp(path[i][0], path[i + 1][0], part), lerp(path[i][1], path[i + 1][1], part)]);
  const trace = () => {
    ctx.beginPath();
    bend(seen, ctx);
  };
  const [ex, ey] = seen[seen.length - 1];
  const level = Math.max(0.001, Math.min(0.999, (mid - top) / tall));
  const under = () => { trace(); ctx.lineTo(ex, mid); ctx.lineTo(seen[0][0], mid); ctx.closePath(); ctx.fill(); };
  const line = () => { ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; trace(); ctx.stroke(); };
  // your side's colour above level, the other side's below it
  const light = ctx.createLinearGradient(0, top, 0, top + tall);
  light.addColorStop(0, `rgba(${look().rgb},0.3)`);
  light.addColorStop(level, `rgba(${look().rgb},0.02)`);
  light.addColorStop(level, 'rgba(255,255,255,0.02)');
  light.addColorStop(1, 'rgba(255,255,255,0.26)');
  if (look().stripes) {
    // stripes run the other way: each half by itself
    [[top - 40, mid, SIDE[0], 0.16], [mid, top + tall + 40, SIDE[1], 0.13]].forEach(([from, to, colour, a]) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, from, W, to - from);
      ctx.clip();
      ctx.fillStyle = colour;
      ctx.strokeStyle = colour;
      ctx.save();
      ctx.globalAlpha *= a;
      under();
      ctx.restore();
      line();
      ctx.restore();
    });
  } else {
    const ink = ctx.createLinearGradient(0, top, 0, top + tall);
    ink.addColorStop(0, SIDE[0]);
    ink.addColorStop(Math.max(0, level - 0.012), SIDE[0]);
    ink.addColorStop(Math.min(1, level + 0.012), SIDE[1]);
    ink.addColorStop(1, SIDE[1]);
    ctx.fillStyle = light;
    under();
    ctx.strokeStyle = ink;
    line();
  }
  ctx.fillStyle = ey > mid + 2 ? SIDE[1] : SIDE[0];
  ctx.beginPath();
  ctx.arc(ex, ey, 17, 0, Math.PI * 2);
  ctx.fill();
}
const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
export function chart(ctx, k, { line, zero, step, marks = [] }, top, tall, start, long) {
  const mid = top + tall * zero;
  const last = line.length - 1;
  const x = (i) => PAD + (i / last) * INNER;
  const end = easeInOut(prog(k.at, start, long)) * last;
  ctx.fillStyle = C.rule;
  ctx.fillRect(PAD, mid - 1, INNER * settle(prog(k.at, start - 240, 1000)), 2);
  for (const m of marks) {
    if (end < m) continue;
    ctx.fillStyle = C.rule;
    ctx.fillRect(x(m) - 1, top, 2, tall);
  }
  if (end > 0) along(ctx, curve(line).map((v, i) => [x(i), mid - v * step * tall]), end, mid, top, tall);
}

// The weather in a line, as The Tennis Broker has it: a small symbol, the words, and Apple's mark after them, as Apple asks wherever it shows.
function air(ctx, { icon, text }, y) {
  const at = (x, top, scale, draw) => { ctx.save(); ctx.translate(x, top); ctx.scale(scale, scale); draw(); ctx.restore(); };
  at(PAD - 3, y - 39, 2, () => { ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = C.soft; ctx.stroke(new Path2D(SKIES[icon])); });
  const x = PAD + 60;
  ctx.fillText(text, x, y);
  const [left, top, wide, high] = APPLE.box;
  const tall = 36; // the logo's, a little over the capitals beside it
  const mark = x + ctx.measureText(text).width + 36;
  at(mark, y - 32, tall / high, () => { ctx.translate(-left, -top); ctx.fill(new Path2D(APPLE.path)); });
  font(ctx, 42, 500);
  ctx.fillText('Weather', mark + (tall * wide) / high + 7, y);
}

/* ---------- the pages ---------- */

/* Each draws with k.piece(start, out, draw): something that comes at `start` (ms into the page), rising into place, and goes in
   its turn as the page makes way (out 0 first, from the foot up). out: how many turns that takes. */
const PAGES = {
  meet: {
    out: 3,
    draw(ctx, k) {
      const { format, weather, figures: list } = k.data;
      k.piece(760, 1, () => {
        font(ctx, 42, 400);
        ctx.fillStyle = C.soft;
        ctx.fillText(format, PAD, 1290);
        if (weather) air(ctx, weather, 1360);
      });
      figures(ctx, k, list, weather ? 1580 : 1540, 1000);
    },
  },
  sets: {
    out: 5,
    draw(ctx, k) {
      const { rows } = k.data;
      rows.forEach((r, i) => k.piece(k.lands[i], rows.length - i, () => {
        const y = 1020 + i * (rows.length > 2 ? 275 : 320);
        const p = settle(prog(k.at, k.lands[i] + 60, 1000));
        font(ctx, 48, 700);
        ctx.fillStyle = C.ink;
        ctx.fillText(r.title, PAD, y - 40);
        font(ctx, 38, 400);
        ctx.fillStyle = C.soft;
        ctx.fillText(r.line, PAD, y + 20);
        // a set whose score is kept back has none, and nothing to share out
        if (!r.score) return;
        font(ctx, 132, 600);
        const wide = ctx.measureText(`${r.score[0]}–${r.score[1]}`).width + 13;
        score(ctx, r.score, PAD + INNER - wide, y + 18, 132, r.open ? 0.66 : 1);
        shared(ctx, r.share, y + 64, p);
      }));
    },
  },
  flow: {
    out: 3,
    draw(ctx, k) {
      k.piece(300, 1, () => chart(ctx, k, k.data, 910, 520, 460, 2700), 0);
      figures(ctx, k, k.data.figures, 1590, 900);
    },
  },
  numbers: { out: 6, draw: (ctx, k) => compared(ctx, k, k.data.rows) },
  serve: { out: 6, draw: (ctx, k) => compared(ctx, k, k.data.rows) },
  pressure: { out: 5, draw: (ctx, k) => compared(ctx, k, k.data.rows) },
  runs: { out: 4, draw: (ctx, k) => compared(ctx, k, k.data.rows) },
  players: {
    out: 6,
    draw(ctx, k) {
      k.piece(120, 5, () => { font(ctx, 38, 500); ctx.fillStyle = C.soft; ctx.fillText('Points won on serve', PAD, 912); });
      k.data.players.forEach((who, i) => k.piece(200 + i * 200, 4 - i, () => {
        const p = settle(prog(k.at, 300 + i * 200, 1100));
        const y = 1030 + i * 218;
        font(ctx, 60, 700);
        ctx.fillStyle = C.ink;
        ctx.fillText(fit(ctx, who.name, INNER - 250), PAD, y);
        font(ctx, 92, 600);
        ctx.fillStyle = SIDE[who.side];
        ctx.textAlign = 'right';
        ctx.fillText(counted(`${who.percent}%`, p), PAD + INNER + 4, y + 6);
        ctx.textAlign = 'left';
        bar(ctx, PAD, y + 40, INNER, 12, C.room);
        bar(ctx, PAD, y + 40, (INNER * who.percent * p) / 100, 12, BAR[who.side]);
        font(ctx, 36, 400);
        ctx.fillStyle = C.soft;
        ctx.fillText(who.line, PAD, y + 104);
      }));
    },
  },
  body: {
    out: 5,
    draw(ctx, k) {
      k.data.rows.forEach((r, i) => {
        const y = 1050 + i * 270;
        const start = 200 + i * 240;
        k.piece(start, 3 - i, () => {
          font(ctx, 160, 600);
          ctx.fillStyle = C.lime;
          const v = counted(r.value, settle(prog(k.at, start, 1200)));
          ctx.fillText(v, PAD - 6, y);
          const w = ctx.measureText(v).width;
          font(ctx, 54, 600);
          ctx.fillStyle = C.ink;
          ctx.fillText(r.unit, PAD + w + 18, y);
          font(ctx, 40, 400);
          ctx.fillStyle = C.soft;
          ctx.fillText(r.line, PAD, y + 62);
        }, 50);
      });
    },
  },
  longest: {
    out: 4,
    draw(ctx, k) {
      const { big, unit, where, line, figures: list } = k.data;
      k.piece(200, 3, () => {
        font(ctx, 210, 600);
        ctx.fillStyle = C.ink;
        const v = counted(big, settle(prog(k.at, 260, 1100)));
        ctx.fillText(v, PAD - 8, 1050);
        const w = ctx.measureText(v).width;
        font(ctx, 60, 700);
        ctx.fillText(unit, PAD + w + 16, 1050);
        font(ctx, 42, 400);
        ctx.fillStyle = C.soft;
        ctx.fillText(where, PAD, 1124);
      }, 50);
      k.piece(500, 1, () => {
        const hi = Math.max(1, ...line);
        const lo = Math.min(-1, ...line);
        chart(ctx, k, { line, zero: hi / (hi - lo), step: 1 / (hi - lo) }, 1200, 230, 640, 1900);
      }, 0);
      figures(ctx, k, list, 1600, 600);
    },
  },
  // the score it turned on; then the point is won: whoever lost it goes from the score, the other follows, and what it made of it comes
  turn: {
    out: 3,
    draw(ctx, k) {
      const { label, pair, mine, line, to, then, side } = k.data;
      const [come, won] = k.lands;
      // a point is won: the other side's figure goes first. Games in a row, a set or a tie-break took longer than one point
      const lost = k.data.point ? easeOut(prog(k.at, won, 240)) : 0;
      const gone = prog(k.at, won + 210, GOING);
      if (gone < 1) {
        k.piece(come, 1, () => {
          ctx.save();
          ctx.globalAlpha *= 1 - gone;
          ctx.translate(0, -14 * gone);
          font(ctx, 46, 500);
          ctx.fillStyle = C.dim;
          ctx.fillText(fit(ctx, label, INNER), PAD, 1010);
          score(ctx, pair, PAD - 12, 1310, scoreSize(ctx, [pair]), 1, mine ? [1 - side, side] : [side, 1 - side], mine ? [1 - lost, 1 - lost, 1] : [1, 1 - lost, 1 - lost]);
          font(ctx, 44, 400);
          ctx.fillStyle = C.soft;
          lines(ctx, line, INNER, 2).forEach((l, i) => ctx.fillText(l, PAD, 1420 + i * 58));
          ctx.restore();
        }, 60);
      }
      k.piece(won + 210 + GOING, 0, () => {
        const size = sizeFor(ctx, to, INNER, 250, 118);
        font(ctx, size, 600);
        ctx.fillStyle = SIDE[side];
        lines(ctx, to, INNER, 2).forEach((l, i, all) => ctx.fillText(l, PAD - size * 0.04, 1310 - (all.length - 1 - i) * size * 1.02));
        font(ctx, 44, 400);
        ctx.fillStyle = C.soft;
        lines(ctx, then, INNER, 2).forEach((l, i) => ctx.fillText(fit(ctx, l, INNER), PAD, 1420 + i * 58));
      }, 60);
    },
  },
  last: {
    out: 3,
    draw(ctx, k) {
      const { steps, line } = k.data;
      let n = -1;
      while (n + 1 < steps.length && k.at >= k.lands[n + 1]) n++;
      k.piece(140, 2, () => { font(ctx, 46, 500); ctx.fillStyle = C.dim; ctx.fillText(fit(ctx, line, INNER), PAD, 960); });
      if (n < 0) return;
      k.piece(k.lands[0], 1, () => {
        const p = n ? easeOut(prog(k.at, k.lands[n], 170)) : 1;
        const { points } = steps[n];
        score(ctx, points, PAD - 12, 1290 + (1 - p) * 26, scoreSize(ctx, steps.map((x) => x.points)), 0.25 + 0.75 * p);
      });
      // a mark for each point, in the colour of whoever won it, on their side of the line
      k.piece(k.lands[0], 0, () => {
        const wide = INNER / Math.max(8, steps.length);
        ctx.fillStyle = C.rule;
        ctx.fillRect(PAD, 1471, wide * steps.length * settle(prog(k.at, k.lands[0], 1000)), 2);
        steps.slice(0, n + 1).forEach((x, i) => {
          ctx.save();
          ctx.globalAlpha *= easeOut(prog(k.at, k.lands[i], 260));
          ctx.fillStyle = SIDE[x.side];
          ctx.beginPath();
          ctx.arc(PAD + wide * (i + 0.5), 1472 + (x.side ? 40 : -40), 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }, 0);
    },
  },
  result: { out: 2, draw(ctx, k) { figures(ctx, k, k.data.figures, 1610, 900); } },
};

/* ---------- a frame ---------- */

// The canvas, ready for a frame, with the ground on it.
export function blank(canvas, reel, ms, tall = H) {
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== tall) canvas.height = tall;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  wear(ctx, reel.look, reel.photo);
  ground(ctx, ms, tall);
  return ctx;
}

// How a page's pieces come and go: at is how far into it, goes when it starts to make way.
export const pieces = (ctx, at, goes) => (start, out, draw, rise = 40) => {
  if (at < start) return;
  const o = 1 - prog(at, goes + out * APART, GOING);
  if (o <= 0) return;
  ctx.save();
  ctx.globalAlpha *= easeOut(prog(at, start, MOVE)) * o;
  ctx.translate(0, (1 - settle(prog(at, start, MOVE + 260))) * rise - 14 * (1 - o));
  draw();
  ctx.restore();
};
// When a page of so many pieces starts to make way for the next.
export const leaves = (scene, out) => scene.ms - ((out + 1) * APART + GOING);

export function drawFrame(canvas, reel, ms) {
  const ctx = blank(canvas, reel, ms);
  const s = sceneAt(reel, ms);
  const page = PAGES[s.id];
  const ending = ms - reel.end; // since the last page's start
  const stays = 1 - prog(ending, -520, 380);
  const at = ms - s.at;
  // the first page's words are gone before the names come up through them
  const goes = leaves(s, page.out) - (s.id === 'meet' ? 120 : 0);
  const k = { data: s.data, lands: s.lands, names: reel.names, at, piece: pieces(ctx, at, goes) };
  if (stays > 0) {
    ctx.save();
    ctx.globalAlpha = stays;
    ctx.translate(0, -14 * (1 - stays));
    board(ctx, reel, ms);
    const top = s.id === 'result' ? 540 : 500;
    const passing = s.id === 'result' || (reel.scenes[0].id === 'meet' && s === reel.scenes[1]);
    k.piece(passing ? PASSED : 0, page.out, () => eyebrow(ctx, s.id === 'result' ? s.data.title : s.title, top));
    // the narrator: the page's headline, or two of them, one after the other
    const told = s.parts.filter((p) => p.who === 'narrator');
    told.forEach((p, i) => {
      if (ms < p.at - 60) return;
      const next = told[i + 1];
      const out = Math.max(prog(at, goes + page.out * APART, GOING), next ? prog(ms, next.at - 300, 260) : 0);
      if (s.id === 'result') {
        ctx.save();
        ctx.globalAlpha *= easeOut(prog(ms, p.at - 60, 600));
        font(ctx, 46, 700);
        ctx.fillStyle = C.lime;
        ctx.fillText(reel.title, PAD, 1160);
        ctx.restore();
      }
      headline(ctx, p, ms, s.id === 'result' ? 1262 : 610, out, s.id === 'result' ? { rows: 2 } : {});
    });
    page.draw(ctx, k);
    // what the umpire calls, at the foot
    for (const p of s.parts) {
      if (p.who !== 'umpire') continue;
      const o = easeOut(prog(ms, p.at, 300)) * (1 - prog(ms, Math.min(p.at + p.ms + 700, s.at + s.ms - 260), 260));
      if (o <= 0) continue;
      ctx.save();
      ctx.globalAlpha *= o;
      font(ctx, 46, 600);
      ctx.fillStyle = C.dim;
      ctx.fillText(fit(ctx, `“${p.words}”`, INNER), PAD, 1800 + (1 - settle(prog(ms, p.at, 700))) * 24);
      ctx.restore();
    }
    ctx.restore();
  }
  bookends(ctx, reel.day, ms, ending);
  return canvas;
}

/* Where to get it, as The Tennis Broker's reels end (Francisco, 26 December 2026): Apple's badge, which only ever fades in where it
   stays, and Apple's credit line at the foot. */
const BADGE_H = 116;
let inks = null;
function appStore(ctx, p) {
  if (p <= 0) return;
  if (!inks) inks = BADGE.paths.map(([d, colour]) => [new Path2D(d), colour]);
  const size = BADGE_H / BADGE.height;
  ctx.save();
  ctx.globalAlpha = p;
  ctx.save();
  ctx.translate((W - BADGE.width * size) / 2, 1236);
  ctx.scale(size, size);
  for (const [path, colour] of inks) { ctx.fillStyle = colour; ctx.fill(path); }
  ctx.restore();
  font(ctx, 24, 400);
  ctx.fillStyle = C.dim;
  ctx.textAlign = 'center';
  const credit = lines(ctx, CREDIT, INNER, 3);
  credit.forEach((line, i) => ctx.fillText(line, W / 2, H - 86 - (credit.length - 1 - i) * 32));
  ctx.restore();
}

// Whose it is, and the day. Where a region writes a day at length ("Sun, Dec 27, 2026, 1:18 PM") it ran into the name: the time of day goes first,
// and then it is written smaller.
export function heading(ctx, day) {
  font(ctx, 40, 600);
  ctx.fillStyle = C.ink;
  ctx.fillText(NAME, PAD + 82, 162);
  const room = INNER - 82 - ctx.measureText(NAME).width - 36;
  font(ctx, 34, 400);
  const said = ctx.measureText(day).width > room && day.includes(', ') ? day.slice(0, day.lastIndexOf(', ')) : day;
  font(ctx, sizeFor(ctx, said, room, 34, 24, 400), 400);
  ctx.fillStyle = C.dim;
  ctx.textAlign = 'right';
  ctx.fillText(said, PAD + INNER, 160);
  ctx.textAlign = 'left';
}
/* The header, there from the start; at the end its mark goes to the middle and becomes the last page's. ending: ms since
   the last page's start. */
export function bookends(ctx, day, ms, ending) {
  const said = easeOut(prog(ms, 60, 520)) * (1 - prog(ending, -620, 240));
  if (said > 0) {
    ctx.save();
    ctx.globalAlpha = said;
    heading(ctx, day);
    ctx.restore();
  }
  const go = travel(prog(ending, -420, 1000));
  const size = lerp(64, 250, go);
  ctx.save();
  ctx.globalAlpha = easeOut(prog(ms, 60, 520));
  mark(ctx, lerp(PAD, (W - 250) / 2, go), lerp(116, 640, go), size);
  ctx.restore();
  if (ending > 260) {
    const words = (text, size_, weight, y, start, colour) => {
      const p = settle(prog(ending, start, 600));
      ctx.save();
      ctx.globalAlpha = easeOut(prog(ending, start, MOVE));
      ctx.textAlign = 'center';
      font(ctx, size_, weight);
      ctx.fillStyle = colour;
      ctx.fillText(text, W / 2, y + (1 - p) * 40);
      ctx.restore();
    };
    words(NAME, sizeFor(ctx, NAME, INNER, 108, 60, 800), 800, 1050, 280, C.ink);
    words(PROMISE, 46, 400, 1144, 440, C.dim);
    appStore(ctx, easeOut(prog(ending, 760, 480)));
  }
}
