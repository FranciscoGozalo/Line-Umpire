/* A match's result as a picture, 1080 by 1350, as tall as a chat or a feed shows one whole: the reel's last page before it goes,
   with the line of who led under it. What is on it comes from src/core/picture.js. */
import { C, INNER, PAD, SIDE, font, fit, lines, mark, sizeFor } from './draw.js';
import { blank, chart, eyebrow, figures, heading } from './reel.js';

export const TALL = 1350;
const NAMES = { y: 460, row: 148, name: 88, figure: 132, cell: 134 };

export function drawPicture(canvas, { names, winner, day, title, tale, sets, chart: led, figures: list, look }) {
  const ctx = blank(canvas, { look }, 0, TALL);
  mark(ctx, PAD, 116, 64);
  heading(ctx, day);
  eyebrow(ctx, title, 326);
  const room = INNER - sets.length * NAMES.cell - 24;
  names.forEach((name, row) => {
    const y = NAMES.y + row * NAMES.row;
    ctx.save();
    if (winner != null && winner !== row) ctx.globalAlpha = 0.66;
    const size = sizeFor(ctx, name, room, NAMES.name, 34);
    font(ctx, size, 600);
    ctx.fillStyle = SIDE[row];
    ctx.fillText(fit(ctx, name, room + 2), PAD - size * 0.04, y);
    ctx.restore();
    ctx.textAlign = 'center';
    sets.forEach((set, i) => {
      font(ctx, NAMES.figure * (Math.max(...set) > 9 ? 0.76 : 1), 600);
      ctx.fillStyle = set[row] > set[1 - row] ? SIDE[row] : C.soft;
      ctx.fillText(String(set[row]), PAD + INNER - NAMES.cell * (sets.length - i - 0.5) + 20, y + 14);
    });
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = C.rule;
  ctx.fillRect(PAD, 670, INNER, 2);
  // on one line where it can be read there, else on two
  let size = sizeFor(ctx, tale, INNER, 54, 20, 700);
  if (size < 46) size = 50;
  font(ctx, size, 700);
  const said = lines(ctx, tale, INNER, 2);
  ctx.fillStyle = C.ink;
  said.forEach((l, i) => ctx.fillText(l, PAD - 2, 768 + i * size * 1.14));
  // all of it there at once: the reel's own, once they have arrived
  const k = { at: 1e6, piece: (start, out, draw) => { ctx.save(); draw(); ctx.restore(); } };
  chart(ctx, k, led, said.length > 1 ? 890 : 846, said.length > 1 ? 180 : 210, 0, 1);
  figures(ctx, k, list, 1200, 0);
  return canvas;
}
