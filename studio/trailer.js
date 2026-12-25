/* A match's trailer, drawn (src/core/trailer.js says what is in it and when). Two voices, two looks: the narrator's words
   fill the page, a sentence at a time as they are said; when the umpire calls, the scoreboard as it stood comes to the
   middle with the call under it, and goes back up small as the narrator goes on. Under both, the line of who led is drawn
   as far as the story has got. In the silence everything goes but the ball at the end of it. The header, the ground and
   the last page are the reel's own. */
import { C, INNER, PAD, W, H, easeOut, fit, font, lerp, lines, prog, settle, sizeFor, travel } from './draw.js';
import { along, blank, bookends, curve } from './reel.js';

const COME = 620;
const GO = 240;

export const lengthOf = (content) => content.ms;
// Shown still: the first line once it has all been said.
export const stillMs = (content) => content.parts[0].at + content.parts[0].ms;

/* ---------- where it has got to ---------- */

// The part being heard, by its place; -1 before the first.
function partAt(parts, ms) {
  let i = -1;
  while (i + 1 < parts.length && ms >= parts[i + 1].at) i++;
  return i;
}
// How far the silence has taken hold, 0 to 1.
function hushAt(parts, ms) {
  let h = 0;
  for (const p of parts) if (p.who === 'silence') h = Math.max(h, easeOut(prog(ms, p.at - 60, 420)) * (1 - easeOut(prog(ms, p.at + p.room - 160, 260))));
  return h;
}
/* The point the line has reached: it is drawn through the narrator's lines and is there as each call is made. */
function reached(content, ms) {
  const last = content.flow.line.length - 1;
  const keys = [[700, 0], ...content.parts.filter((p) => p.who === 'umpire').map((p) => [p.at + 260, p.point])];
  if (ms <= keys[0][0]) return 0;
  for (let i = 1; i < keys.length; i++) {
    if (ms > keys[i][0]) continue;
    const x = prog(ms, keys[i - 1][0], keys[i][0] - keys[i - 1][0]);
    return Math.min(last, lerp(keys[i - 1][1], keys[i][1], x * x * (3 - 2 * x)));
  }
  return Math.min(last, keys[keys.length - 1][1]);
}

/* ---------- the scoreboard ---------- */

const BIG = { y: 800, row: 220, name: 62, set: 92, setSize: 88, point: 256, pointSize: 172, final: 140, finalSize: 140 };
const SMALL = { y: 286, row: 76, name: 42, set: 62, setSize: 50, point: 104, pointSize: 54, final: 66, finalSize: 54 };

/* What stands in each column for both sides: { text: [side 0's, side 1's], kind, on: [lit] }. Only what the call is about
   is there, the last of it large and lit: no points between games, no games as a set has just been won. */
function columns(b) {
  const sets = b.sets.map((g) => ({ kind: b.points ? 'set' : 'final', text: g.map(String), on: [g[0] > g[1], g[1] > g[0]] }));
  if (!b.points) return sets;
  const live = b.points.some((x) => x && x !== '0');
  const games = b.games && (live || b.games[0] + b.games[1] > 0) ? [{ kind: live ? 'set' : 'final', text: b.games.map(String), on: [true, true] }] : [];
  const points = live ? [{ kind: 'point', text: b.points, on: [true, true] }] : [];
  const out = [...sets, ...games, ...points];
  if (out.length) out[out.length - 1].kind = live ? 'point' : 'final';
  return out;
}
function figures(ctx, cols, at, y, row, alpha, rise) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.textAlign = 'center';
  let right = PAD + INNER;
  for (const c of cols.slice().reverse()) {
    const wide = at[c.kind];
    // two figures in a column are smaller, on both rows alike
    const size = at[`${c.kind}Size`] * (Math.max(...c.text.map((x) => x.length)) > 1 ? (c.kind === 'final' ? 0.78 : 0.88) : 1);
    font(ctx, size, 800);
    ctx.fillStyle = !c.on[row] ? C.soft : c.kind === 'set' ? C.ink : C.lime;
    // the middle of the figures on the middle of the name
    ctx.fillText(c.text[row], right - wide / 2 + (c.kind === 'point' ? 0 : 6), y + (size - at.name) * 0.34 + rise);
    right -= wide;
  }
  ctx.restore();
}
const across = (cols, at) => cols.reduce((n, c) => n + at[c.kind], 0);

function board(ctx, content, i, ms, seen) {
  const { parts, names } = content;
  // the last call made, and the one before it, whose figures it takes the place of
  const calls = parts.map((p, k) => ({ p, k })).filter((x) => x.p.who === 'umpire' && x.k <= i);
  if (!calls.length || seen <= 0) return;
  const now = calls[calls.length - 1].p;
  const was = calls.length > 1 ? calls[calls.length - 2].p : null;
  // in the middle while the umpire is heard, small at the top while the narrator is
  const big = parts[i] === now ? (was ? travel(prog(ms, now.at - 40, 760)) : 1) : 1 - travel(prog(ms, now.at + now.room - 60, 760));
  const at = {};
  for (const k of Object.keys(BIG)) at[k] = lerp(SMALL[k], BIG[k], big);
  const cols = columns(now.board);
  const before = was ? columns(was.board) : null;
  const turn = was ? prog(ms, now.at + 60, 420) : 1;
  const comes = was ? 1 : settle(prog(ms, now.at - 80, 900));
  ctx.save();
  ctx.globalAlpha = seen * (was ? 1 : easeOut(prog(ms, now.at - 80, COME)));
  ctx.translate(0, (1 - comes) * 60);
  const over = !now.board.points;
  [0, 1].forEach((row) => {
    const y = at.y + row * at.row;
    const room = INNER - Math.max(across(cols, at), before && turn < 1 ? across(before, at) : 0) - 26;
    const roomBig = INNER - Math.max(across(cols, BIG), before && turn < 1 ? across(before, BIG) : 0) - 26;
    const size = lerp(sizeFor(ctx, names[row], INNER - across(cols, SMALL) - 26, SMALL.name, 30, 700), sizeFor(ctx, names[row], roomBig, BIG.name, 40, 700), big);
    font(ctx, size, 700);
    const lost = over && content.winner != null && content.winner !== row;
    ctx.fillStyle = lost && turn > 0.5 ? C.soft : C.ink;
    ctx.fillText(fit(ctx, names[row], room), PAD, y);
    // whoever is serving
    if (!over && now.board.server === row && cols.some((c) => c.kind === 'point')) {
      ctx.fillStyle = C.lime;
      ctx.beginPath();
      ctx.arc(PAD - 34 * lerp(0.8, 1, big), y - size * 0.34, lerp(7, 11, big), 0, Math.PI * 2);
      ctx.fill();
    }
    if (before && turn < 1) figures(ctx, before, at, y, row, 1 - easeOut(turn * 1.6), -26 * turn);
    figures(ctx, cols, at, y, row, easeOut(turn), 30 * (1 - settle(turn)));
  });
  ctx.fillStyle = C.rule;
  ctx.fillRect(PAD, at.y + at.row * 0.5 - at.name * 0.34 - 1, INNER, 2);
  ctx.restore();
}

/* ---------- the words ---------- */

// The narrator's sentences, each with the moment it is said, over the lines the whole takes at one size.
const sentences = (text) => text.match(/[^.!?…]+[.!?…]+[”’]?|[^.!?…]+$/g).map((x) => x.trim());
function told(ctx, p, ms, title) {
  const all = sentences(p.words);
  let size = 128;
  let set;
  do {
    size -= 6;
    font(ctx, size, 800);
    set = all.map((x) => lines(ctx, x, INNER, 9));
    // small enough for five lines, with no word cut and none left alone at the end of three
  } while (size > 74 && (set.flat().length > 5 || set.flat().some((l) => ctx.measureText(l).width > INNER) || (size > 98 && set.some((ls) => ls.length > 2 && !ls[ls.length - 1].includes(' ') && ls[ls.length - 1].length < 6))));
  const step = size * 1.14;
  const apart = size * 0.34;
  const tall = set.flat().length * step + (all.length - 1) * apart;
  let y = 900 - tall / 2 + size * 0.8;
  const letters = all.map((x) => x.length + 9);
  const whole = letters.reduce((n, x) => n + x, 0);
  let from = p.at;
  const leaving = prog(ms, p.at + p.room - GO - 20, GO);
  if (title) {
    ctx.save();
    ctx.globalAlpha = easeOut(prog(ms, p.at - 60, 600)) * (1 - leaving);
    font(ctx, 50, 700);
    ctx.fillStyle = C.lime;
    ctx.fillText(title, PAD, y - size * 1.12);
    ctx.restore();
  }
  set.forEach((ls, n) => {
    ls.forEach((l, k) => {
      const start = from + k * 110 - 60;
      const q = settle(prog(ms, start, 900));
      const o = easeOut(prog(ms, start, 460)) * (1 - leaving);
      if (o > 0) {
        ctx.save();
        ctx.globalAlpha = o;
        font(ctx, size, 800);
        ctx.fillStyle = C.ink;
        ctx.fillText(l, PAD - size * 0.05, y + (1 - q) * 46 - 16 * leaving);
        ctx.restore();
      }
      y += step;
    });
    y += apart;
    from += (p.ms * letters[n]) / whole;
  });
}
// A call's words, under the scoreboard.
function called(ctx, p, ms) {
  const o = easeOut(prog(ms, p.at + 120, 420)) * (1 - prog(ms, p.at + p.room - GO, GO));
  if (o <= 0) return;
  ctx.save();
  ctx.globalAlpha = o;
  font(ctx, 56, 500);
  ctx.fillStyle = C.dim;
  const rise = (1 - settle(prog(ms, p.at + 120, 800))) * 34;
  lines(ctx, `“${p.words}”`, INNER, 3).forEach((l, i) => ctx.fillText(l, PAD, 1196 + i * 68 + rise));
  ctx.restore();
}

/* ---------- a frame ---------- */

const TOP = 1420;
const TALL = 250;

export function drawTrailer(canvas, content, ms) {
  const ctx = blank(canvas, ms);
  const { parts, flow, names } = content;
  const i = partAt(parts, ms + 80);
  const ending = ms - content.end;
  const hush = hushAt(parts, ms);
  const stays = 1 - prog(ending, -640, 380);
  if (hush > 0) {
    ctx.fillStyle = `rgba(3,14,9,${0.62 * hush})`;
    ctx.fillRect(0, 0, W, H);
  }

  // who led, as far as it has got
  const last = flow.line.length - 1;
  const mid = TOP + TALL * flow.zero;
  const path = curve(flow.line).map((v, n) => [PAD + (n / last) * INNER, mid - v * flow.step * TALL]);
  const end = Math.max(0.001, reached(content, ms));
  const shows = easeOut(prog(ms, 700, 900)) * stays;
  if (shows > 0) {
    ctx.save();
    ctx.globalAlpha = shows * (1 - 0.94 * hush);
    ctx.fillStyle = C.rule;
    ctx.fillRect(PAD, mid - 1, INNER, 2);
    font(ctx, 32, 600);
    ctx.fillStyle = C.soft;
    if (flow.zero > 0.12) ctx.fillText(fit(ctx, `${names[0]} ahead`, INNER), PAD, TOP - 26);
    if (flow.zero < 0.88) ctx.fillText(fit(ctx, `${names[1]} ahead`, INNER), PAD, TOP + TALL + 54);
    along(ctx, path, end, mid, TOP, TALL);
    ctx.restore();
    if (hush > 0) {
      // the ball alone, waiting
      const n = Math.floor(end);
      const [x, y] = path[n + 1] ? [lerp(path[n][0], path[n + 1][0], end - n), lerp(path[n][1], path[n + 1][1], end - n)] : path[n];
      const beat = 0.5 + 0.5 * Math.sin((ms / 1000) * Math.PI * 2.1);
      ctx.save();
      ctx.globalAlpha = hush * 0.26 * beat;
      ctx.fillStyle = C.lime;
      ctx.beginPath();
      ctx.arc(x, y, 24 + 26 * beat, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = hush;
      ctx.beginPath();
      ctx.arc(x, y, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (i >= 0 && stays > 0) {
    board(ctx, content, i, ms, stays * (1 - hush));
    // a part comes a moment before it is heard, as the one before it finishes going
    const p = parts[i];
    // and over the last of the narrator's, the film's title
    if (p.who === 'narrator') told(ctx, p, ms, i === parts.length - 1 ? content.title : '');
    if (p.who === 'umpire') called(ctx, p, ms);
  }
  ctx.save();
  ctx.globalAlpha = 1;
  bookends(ctx, content.day, ms, ending);
  ctx.restore();
  return canvas;
}
