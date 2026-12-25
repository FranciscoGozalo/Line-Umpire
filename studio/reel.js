/* A match's reel: about 25 seconds, upright (1080 by 1920), about the match and both who played it. The scoreboard is on
   screen throughout: it opens the reel large, as the umpire calls game, set and match, then travels up and stays while
   what's under it changes: how the match went, its numbers, its best moments, and, only if asked for, what the Watch
   measured. What is said comes from src/core/reel.js; here is only how it looks and moves. */
import { C, H, INNER, PAD, W, bar, easeOut, fit, font, ground, lerp, lines, mark, prog, settle, sizeFor, travel } from './draw.js';

const MOVE = 520; // a piece arriving
const GOING = 230; // a piece leaving
const APART = 45; // between one leaving and the next

// The moment each scene starts, and the scene being drawn.
export const lengthOf = (content) => content.scenes.reduce((n, s) => n + s.ms, 0);
function sceneAt(content, ms) {
  let at = ms;
  let i = 0;
  while (i < content.scenes.length - 1 && at >= content.scenes[i].ms) { at -= content.scenes[i].ms; i++; }
  return { i, id: content.scenes[i].id, ms: content.scenes[i].ms, at };
}
// Shown still (Reduce Motion, and the preview's first picture): the opening once it has all arrived.
export const stillMs = (content) => content.scenes[0].ms - 900;

/* ---------- the scoreboard ---------- */

// Large in the middle as the reel opens; small under the header while the rest goes by; large again to end on.
const BIG = { y: 860, row: 190, name: 104, figure: 150, cell: 150 };
const SMALL = { y: 286, row: 76, name: 46, figure: 54, cell: 66 };

function board(ctx, content, how, ms) {
  const at = {};
  for (const k of Object.keys(BIG)) at[k] = lerp(BIG[k], SMALL[k], how);
  const n = content.sets.length;
  const figures = n * at.cell;
  const room = INNER - figures - 30;
  content.names.forEach((name, row) => {
    const won = row === 0 && content.won;
    const p = settle(prog(ms, 260 + row * 130, 900));
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= easeOut(prog(ms, 260 + row * 130, MOVE));
    ctx.translate(0, (1 - p) * 60);
    const y = at.y + row * at.row;
    // the name's size is worked out at its largest, so that it is the same name all the way up
    const size = (sizeFor(ctx, name, INNER - n * BIG.cell - 30, BIG.name, 46) / BIG.name) * at.name;
    font(ctx, Math.max(size, how > 0.5 ? 34 : 0), 700);
    ctx.fillStyle = won || !content.won ? C.ink : C.soft;
    ctx.fillText(fit(ctx, name, room), PAD, y);
    ctx.textAlign = 'center';
    content.sets.forEach((set, i) => {
      const x = PAD + INNER - figures + at.cell * (i + 0.5) + at.cell * 0.14;
      const q = settle(prog(ms, 620 + i * 160 + row * 60, 700));
      ctx.save();
      ctx.globalAlpha *= easeOut(prog(ms, 620 + i * 160 + row * 60, 380));
      const long = String(set[row]).length > 1;
      font(ctx, at.figure * (long ? 0.78 : 1), 800);
      ctx.fillStyle = set[row] > set[1 - row] ? C.lime : C.soft;
      ctx.fillText(String(set[row]), x, y + (1 - q) * 40);
      ctx.restore();
    });
    ctx.textAlign = 'left';
    ctx.restore();
  });
  // the line between the two, as on a court's own board
  ctx.save();
  ctx.globalAlpha *= easeOut(prog(ms, 500, 700));
  ctx.fillStyle = C.rule;
  ctx.fillRect(PAD, at.y + at.row * 0.24 + lerp(8, 4, how), INNER * settle(prog(ms, 400, 1000)), 2);
  ctx.restore();
}

/* ---------- the scenes ---------- */

// Each draws with piece(start, out, draw): something that comes at `start` (ms into the scene), rising into place, and
// goes in its turn as the scene makes way (out 0 first, from the foot up).
const SCENES = {
  result: {
    out: 2,
    draw(ctx, k) {
      k.piece(180, 0, () => eyebrow(ctx, k.content.title, 620));
      k.piece(1500, 1, () => {
        font(ctx, 46, 400);
        ctx.fillStyle = C.soft;
        ctx.fillText(k.content.foot, PAD, 1240);
      });
    },
  },
  flow: {
    out: 3,
    draw(ctx, k) {
      const { flow, names } = k.content;
      k.piece(240, 2, () => eyebrow(ctx, 'How it went', 540));
      k.piece(380, 1, () => headline(ctx, k.content.story, 632));
      const top = 900;
      const tall = 620;
      const mid = top + tall * flow.zero;
      const last = flow.line.length - 1;
      const x = (i) => PAD + (i / last) * INNER;
      const path = curve(flow.line).map((v, i) => [x(i), mid - v * flow.step * tall]);
      k.piece(560, 0, () => {
        const end = easeInOut(prog(k.at, 800, 3000)) * last;
        ctx.fillStyle = C.rule;
        ctx.fillRect(PAD, mid - 1, INNER * settle(prog(k.at, 560, 1000)), 2);
        font(ctx, 34, 600);
        ctx.fillStyle = C.soft;
        ctx.fillText(`${names[0]} ahead`, PAD, top - 30);
        if (flow.zero < 0.86) ctx.fillText(`${names[1]} ahead`, PAD, top + tall + 60);
        // each set: a line where it ended, and its score under it
        const words = setLabels(ctx, flow.marks, x);
        flow.marks.forEach((m, i) => {
          if (end < m.at - 0.01) return;
          ctx.save();
          ctx.globalAlpha *= easeOut(prog(k.at, momentOf(m.at / last), 420));
          if (m.at < last) { ctx.fillStyle = C.rule; ctx.fillRect(x(m.at) - 1, top, 2, tall); }
          ctx.textAlign = 'center';
          font(ctx, 46, 700);
          ctx.fillStyle = C.ink;
          ctx.fillText(m.words, words[i], top + tall + 140);
          ctx.restore();
        });
        if (end > 0) along(ctx, path, end, mid, top, tall);
      }, 0);
    },
  },
  numbers: {
    out: 5,
    draw(ctx, k) {
      const { rows } = k.content;
      k.piece(0, 4, () => eyebrow(ctx, 'The numbers', 560));
      compared(ctx, k, rows, { from: 800 + (3 - rows.length) * 100, gap: 350, apart: 420 });
    },
  },
  serve: {
    out: 6,
    draw(ctx, k) {
      // in doubles, the four and the points each won on serve, the best first
      const { servers } = k.content;
      if (servers.length) {
        k.piece(0, 5, () => eyebrow(ctx, 'Points won on serve', 560));
        servers.forEach((who, i) => k.piece(180 + i * 260, 4 - i, () => {
          const p = settle(prog(k.at, 300 + i * 260, 1100));
          const y = 740 + i * 230;
          const best = who.percent === servers[0].percent;
          font(ctx, 60, 700);
          ctx.fillStyle = C.ink;
          ctx.fillText(fit(ctx, who.name, INNER - 260), PAD, y);
          font(ctx, 92, 800);
          ctx.fillStyle = best ? C.lime : C.ink;
          ctx.textAlign = 'right';
          ctx.fillText(counted(`${who.percent}%`, p), PAD + INNER + 4, y + 6);
          ctx.textAlign = 'left';
          bar(ctx, PAD, y + 48, INNER, 16, 'rgba(234,243,222,0.16)');
          bar(ctx, PAD, y + 48, (INNER * who.percent * p) / 100, 16, best ? C.lime : C.bar);
        }));
        return;
      }
      k.piece(0, 5, () => eyebrow(ctx, 'Serve', 500));
      compared(ctx, k, k.content.serve, { from: 710, gap: 275, under: 60, apart: 300 });
    },
  },
  moments: {
    out: 6,
    draw(ctx, k) {
      const list = k.content.moments;
      list.forEach((m, i) => {
        const top = list.length === 1 ? 820 : 640 + i * 560;
        const start = i * 1300;
        const out = (list.length - 1 - i) * 3;
        k.piece(start, out + 2, () => eyebrow(ctx, m.label, top));
        k.piece(start + 160, out + 1, () => {
          font(ctx, sizeFor(ctx, m.big, INNER, 190, 90), 800);
          ctx.fillStyle = C.lime;
          ctx.fillText(m.big, PAD - 6, top + 200);
        }, 60);
        k.piece(start + 320, out, () => {
          font(ctx, 46, 400);
          ctx.fillStyle = C.ink;
          lines(ctx, m.line, INNER, 2).forEach((l, n) => ctx.fillText(l, PAD, top + 286 + n * 58));
        });
      });
    },
  },
  body: {
    out: 5,
    draw(ctx, k) {
      k.piece(0, 4, () => eyebrow(ctx, 'From Apple Watch', 560));
      const list = k.content.body;
      list.forEach((r, i) => {
        const y = 810 + i * 300;
        const start = 160 + i * 260;
        k.piece(start, 3 - i, () => {
          const p = settle(prog(k.at, start, 1200));
          font(ctx, 170, 800);
          ctx.fillStyle = C.lime;
          const v = counted(r.value, p);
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
  end: { out: 0, draw() {} },
};

/* ---------- how it went ---------- */

// Who leads, point by point, is all teeth: each is drawn as the middle of the few around it, the ends as they are.
export function curve(line) {
  const reach = line.length > 60 ? 3 : line.length > 30 ? 2 : 1;
  return line.map((v, i) => {
    const r = Math.min(reach, i, line.length - 1 - i);
    let sum = 0;
    for (let n = i - r; n <= i + r; n++) sum += line[n];
    return sum / (2 * r + 1);
  });
}
// The line as far as it has been played, a soft light between it and level, and a ball at its end.
export function along(ctx, path, end, mid, top, tall) {
  const i = Math.floor(end);
  const part = end - i;
  const seen = path.slice(0, i + 1);
  if (part > 0 && path[i + 1]) seen.push([lerp(path[i][0], path[i + 1][0], part), lerp(path[i][1], path[i + 1][1], part)]);
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(...seen[0]);
    for (let n = 1; n < seen.length - 1; n++) ctx.quadraticCurveTo(seen[n][0], seen[n][1], (seen[n][0] + seen[n + 1][0]) / 2, (seen[n][1] + seen[n + 1][1]) / 2);
    ctx.lineTo(...seen[seen.length - 1]);
  };
  const [ex, ey] = seen[seen.length - 1];
  const light = ctx.createLinearGradient(0, top, 0, top + tall);
  const level = Math.max(0.001, Math.min(0.999, (mid - top) / tall));
  light.addColorStop(0, 'rgba(215,242,74,0.26)');
  light.addColorStop(level, 'rgba(215,242,74,0.02)');
  light.addColorStop(1, 'rgba(215,242,74,0.26)');
  trace();
  ctx.lineTo(ex, mid);
  ctx.lineTo(seen[0][0], mid);
  ctx.closePath();
  ctx.fillStyle = light;
  ctx.fill();
  ctx.strokeStyle = C.lime;
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trace();
  ctx.stroke();
  ctx.fillStyle = C.lime;
  ctx.beginPath();
  ctx.arc(ex, ey, 17, 0, Math.PI * 2);
  ctx.fill();
}
// Where each set's score goes: under the middle of the set, moved along where a short set leaves it no room.
function setLabels(ctx, marks, x) {
  font(ctx, 46, 700);
  const half = marks.map((m) => ctx.measureText(m.words).width / 2);
  const at = marks.map((m, i) => Math.min(PAD + INNER - half[i], Math.max(PAD + half[i], (x(i ? marks[i - 1].at : 0) + x(m.at)) / 2)));
  for (let i = at.length - 2; i >= 0; i--) at[i] = Math.min(at[i], at[i + 1] - half[i + 1] - half[i] - 36);
  return at;
}
// the moment in the scene at which the line has come so far along (0 to 1)
const momentOf = (share) => 800 + 3000 * (share < 0.5 ? Math.sqrt(share / 2) : 1 - Math.sqrt((1 - share) / 2));

const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
// The whole numbers in a figure, counted up ("64%", "4 of 7": its first; "3.4").
function counted(text, p) {
  if (p >= 1) return text;
  return String(text).replace(/^\d+(\.\d)?/, (n) => (n.includes('.') ? (Number(n) * p).toFixed(1) : String(Math.round(Number(n) * p))));
}
/* Figures for both sides, a row each: its title, the two of them, and a bar shared between them; the first has the names
   under it (under: the room they need before the next). apart: between one row coming and the next. */
function compared(ctx, k, rows, { from, gap, under = 0, apart }) {
  const { names } = k.content;
  rows.forEach((r, i) => {
    const y = from + i * gap + (i ? under : 0);
    const start = 180 + i * apart;
    k.piece(start, rows.length - i, () => {
      const p = settle(prog(k.at, start + 120, 1100));
      font(ctx, 40, 600);
      ctx.fillStyle = C.dim;
      ctx.fillText(r.title, PAD, y - 84);
      font(ctx, 92, 800);
      ctx.fillStyle = C.lime;
      ctx.fillText(counted(r.values[0], p), PAD - 4, y + 26);
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'right';
      ctx.fillText(counted(r.values[1], p), PAD + INNER + 4, y + 26);
      ctx.textAlign = 'left';
      const room = INNER - 10;
      bar(ctx, PAD, y + 70, room * r.share[0] * p, 16, C.lime);
      const right = room * r.share[1] * p;
      bar(ctx, PAD + INNER - right, y + 70, right, 16, C.bar);
      if (i) return;
      font(ctx, 36, 400);
      ctx.fillStyle = C.soft;
      ctx.fillText(fit(ctx, names[0], INNER / 2 - 20), PAD, y + 134);
      ctx.textAlign = 'right';
      ctx.fillText(fit(ctx, names[1], INNER / 2 - 20), PAD + INNER, y + 134);
      ctx.textAlign = 'left';
    });
  });
}
function eyebrow(ctx, text, y) {
  font(ctx, 38, 700);
  ctx.fillStyle = C.dim;
  ctx.letterSpacing = '2px';
  ctx.fillText(text.toUpperCase(), PAD, y);
  ctx.letterSpacing = '0px';
}
function headline(ctx, text, y) {
  font(ctx, 70, 800);
  ctx.fillStyle = C.ink;
  lines(ctx, text, INNER, 2).forEach((l, i) => ctx.fillText(l, PAD, y + i * 82));
}

/* ---------- a frame ---------- */

// The canvas, ready for a frame, with the ground on it.
export function blank(canvas, ms) {
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ground(ctx, ms);
  return ctx;
}

export function drawFrame(canvas, content, ms) {
  const ctx = blank(canvas, ms);
  const total = lengthOf(content);
  const s = sceneAt(content, Math.min(ms, total - 1));
  const scene = SCENES[s.id];
  const last = content.scenes[content.scenes.length - 1].ms;
  const ending = ms - (total - last); // since the last page's start
  const goes = s.ms - (Math.max(0, scene.out - 1) * APART + GOING);
  const k = {
    content,
    at: s.at,
    piece(start, out, draw, rise = 40) {
      const p = settle(prog(s.at, start, MOVE + 260));
      const o = 1 - prog(s.at, goes + out * APART, GOING);
      if (s.at < start || o <= 0) return;
      ctx.save();
      ctx.globalAlpha = easeOut(prog(s.at, start, MOVE)) * o;
      ctx.translate(0, (1 - p) * rise - 14 * (1 - o));
      draw();
      ctx.restore();
    },
  };

  // the scoreboard: up as the first scene makes way, down again and out as the last page comes
  const first = content.scenes[0].ms;
  const up = travel(prog(ms, first - 300, 1100));
  const away = 1 - prog(ending, -520, 380);
  if (away > 0) {
    ctx.save();
    ctx.globalAlpha = away;
    ctx.translate(0, -14 * (1 - away));
    board(ctx, content, up, ms);
    ctx.restore();
  }
  scene.draw(ctx, k);

  bookends(ctx, content.day, ms, ending);
  return canvas;
}

/* The header, there from the start; at the end its mark goes to the middle and becomes the last page's. ending: ms since
   the last page's start. */
export function bookends(ctx, day, ms, ending) {
  const said = easeOut(prog(ms, 60, 520)) * (1 - prog(ending, -620, 240));
  if (said > 0) {
    ctx.save();
    ctx.globalAlpha = said;
    font(ctx, 40, 600);
    ctx.fillStyle = C.ink;
    ctx.fillText('Umpire', PAD + 82, 162);
    font(ctx, 34, 400);
    ctx.fillStyle = C.dim;
    ctx.textAlign = 'right';
    ctx.fillText(day, PAD + INNER, 160);
    ctx.textAlign = 'left';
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
      const p = settle(prog(ending, start, 800));
      ctx.save();
      ctx.globalAlpha = easeOut(prog(ending, start, MOVE));
      ctx.textAlign = 'center';
      font(ctx, size_, weight);
      ctx.fillStyle = colour;
      ctx.fillText(text, W / 2, y + (1 - p) * 40);
      ctx.restore();
    };
    words('Umpire', 128, 800, 1060, 280, C.ink);
    words('Keeps the score. Calls it out loud.', 46, 400, 1144, 440, C.dim);
  }
}
