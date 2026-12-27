/* A year of matches, as a reel (1080 by 1920) and as a picture (1080 by 1350), in the look a match's have: the same ground, type,
   header and last page, and pieces that come and go the same way. What is on them comes from src/core/year.js. */
import { BAR, C, INNER, PAD, SIDE, bar, easeOut, fit, font, mark, prog, settle, sizeFor } from './draw.js';
import { blank, bookends, counted, eyebrow, figures, headline, heading, leaves, pieces, sceneAt, score, scoreSize, shared } from './reel.js';

const LETTERS = 'JFMAMJJASOND';
/* The matches of each month, a bar for each that had any, its count over it. */
function months(ctx, k, all, top, tall, start) {
  const wide = INNER / 12;
  const most = Math.max(...all);
  const w = 46;
  all.forEach((n, i) => {
    const x = PAD + wide * i + (wide - w) / 2;
    const p = settle(prog(k.at, start + i * 60, 900));
    bar(ctx, x, top + tall - 10, w, 10, C.room);
    if (n) {
      const h = Math.max(w, (tall * n) / most) * p;
      bar(ctx, x, top + tall - h, w, h, BAR[0]);
      ctx.save();
      ctx.globalAlpha *= easeOut(prog(k.at, start + i * 60 + 300, 400));
      ctx.textAlign = 'center';
      font(ctx, 40, 600);
      ctx.fillStyle = C.ink;
      ctx.fillText(String(n), x + w / 2, top + tall - h - 20);
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = 'center';
    font(ctx, 34, 500);
    ctx.fillStyle = n ? C.dim : C.soft;
    ctx.fillText(LETTERS[i], x + w / 2, top + tall + 52);
    ctx.restore();
  });
}
const nameplate = (ctx, who, y) => { const size = sizeFor(ctx, who, INNER, 104, 48, 600); font(ctx, size, 600); ctx.fillStyle = C.ink; ctx.fillText(fit(ctx, who, INNER), PAD - size * 0.04, y); };
function digits(ctx, year, y, most, p = 1) {
  const size = sizeFor(ctx, year, INNER + 12, most, 120, 700);
  font(ctx, size, 700);
  ctx.save();
  ctx.fillStyle = C.lime;
  ctx.globalAlpha *= p;
  ctx.fillText(year, PAD - size * 0.05, y);
  ctx.restore();
  return size;
}

const PAGES = {
  open: {
    out: 3,
    draw(ctx, k, reel) {
      k.piece(120, 3, () => nameplate(ctx, reel.who, 780), 60);
      k.piece(260, 2, () => digits(ctx, k.data.year, 1160, 420), 90);
      figures(ctx, k, k.data.tops, 1440, 760, 0);
    },
  },
  months: { out: 3, draw: (ctx, k) => k.piece(260, 1, () => months(ctx, k, k.data.months, 1010, 520, 320), 0) },
  numbers: {
    out: 5,
    draw(ctx, k) {
      const { figures: all } = k.data;
      const wide = INNER / 2;
      const size = Math.min(...all.map((f) => sizeFor(ctx, f.value, wide - 40, 140, 70, 600)));
      all.forEach((f, i) => k.piece(200 + i * 130, 4 - Math.floor(i / 2), () => {
        const x = PAD + (i % 2) * wide;
        const y = 1040 + Math.floor(i / 2) * 270;
        font(ctx, size, 600);
        ctx.fillStyle = i ? C.ink : C.lime;
        ctx.fillText(counted(f.value, settle(prog(k.at, 200 + i * 130, 1100))), x - 4, y);
        font(ctx, 40, 500);
        ctx.fillStyle = C.soft;
        ctx.fillText(f.line, x, y + 62);
      }, 50));
    },
  },
  records: {
    out: 5,
    draw(ctx, k) {
      const { rows } = k.data;
      const size = Math.min(...rows.map((r) => sizeFor(ctx, r.value, 380, 96, 54, 600)));
      rows.forEach((r, i) => k.piece(200 + i * 170, 4 - i, () => {
        const y = 1000 + i * 205;
        if (i) { ctx.fillStyle = C.rule; ctx.fillRect(PAD, y - 112, INNER, 2); }
        font(ctx, size, 600);
        ctx.fillStyle = C.lime;
        ctx.textAlign = 'right';
        const w = ctx.measureText(r.value).width;
        ctx.fillText(counted(r.value, settle(prog(k.at, 200 + i * 170, 1000))), PAD + INNER + 4, y + 26);
        ctx.textAlign = 'left';
        font(ctx, sizeFor(ctx, r.title, INNER - w - 40, 48, 34, 700), 700);
        ctx.fillStyle = C.ink;
        ctx.fillText(r.title, PAD, y - 10);
        font(ctx, 38, 400);
        ctx.fillStyle = C.soft;
        ctx.fillText(fit(ctx, r.by, INNER - w - 40), PAD, y + 48);
      }));
    },
  },
  rival: {
    out: 3,
    draw(ctx, k) {
      const { pair, names } = k.data;
      const p = settle(prog(k.at, 300, 1100));
      k.piece(200, 2, () => score(ctx, pair.map((n) => Math.round(n * p)), PAD - 12, 1260, Math.min(280, scoreSize(ctx, [pair]))), 60);
      k.piece(420, 1, () => {
        const all = pair[0] + pair[1];
        shared(ctx, pair.map((n) => n / all), 1350, p);
        names.forEach((name, i) => {
          font(ctx, sizeFor(ctx, name, INNER / 2 - 24, 52, 32, 600), 600);
          ctx.fillStyle = SIDE[i];
          ctx.textAlign = i ? 'right' : 'left';
          ctx.fillText(fit(ctx, name, INNER / 2 - 24), i ? PAD + INNER : PAD, 1440);
        });
        ctx.textAlign = 'left';
      });
    },
  },
};

export function drawYear(canvas, reel, ms) {
  const ctx = blank(canvas, reel, ms);
  const s = sceneAt(reel, ms);
  const page = PAGES[s.id];
  const ending = ms - reel.end;
  const stays = 1 - prog(ending, -520, 380);
  const at = ms - s.at;
  const goes = leaves(s, page.out);
  const k = { data: s.data, at, piece: pieces(ctx, at, goes) };
  if (stays > 0) {
    ctx.save();
    ctx.globalAlpha = stays;
    ctx.translate(0, -14 * (1 - stays));
    if (s.title) k.piece(0, page.out, () => eyebrow(ctx, s.title, 500));
    if (s.say) headline(ctx, { words: s.say, at: s.at + 180, ms: s.ms }, ms, 610, prog(at, goes + page.out * 40, 230));
    page.draw(ctx, k, reel);
    ctx.restore();
  }
  bookends(ctx, s.id === 'open' && ending < -520 ? '' : reel.day, ms, ending);
  return canvas;
}

export function drawYearPicture(canvas, { who, year, tops, months: all, figures: list, look }) {
  const ctx = blank(canvas, { look }, 0, 1350);
  mark(ctx, PAD, 116, 64);
  heading(ctx, '');
  const k = { at: 1e6, piece: (start, out, draw) => { ctx.save(); draw(); ctx.restore(); } };
  nameplate(ctx, who, 344);
  digits(ctx, year, 610, 300);
  figures(ctx, k, tops, 760, 0);
  months(ctx, k, all, 900, 130, 0);
  figures(ctx, k, list, 1216, 0);
  return canvas;
}
