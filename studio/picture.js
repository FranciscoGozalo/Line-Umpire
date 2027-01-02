/* A match's result as a picture, 1,080 across: a post, as tall as a chat or a feed shows one whole (1,350), which is the reel's last page
   before it goes with the line of who led under it; a story, the same in the middle of a story's whole height; and a sticker, the scoreboard
   alone on a card with nothing behind it. What is on it, and how tall it is, comes from src/core/picture.js. */
import { C, INNER, PAD, SIDE, W, font, ground, lines, icon, nameAt, needsTwo, sizeFor, wear } from './draw.js';
import { blank, chart, eyebrow, figures, heading } from './reel.js';

export const TALL = 1350;
const NAMES = { y: 460, row: 148, name: 88, figure: 132, cell: 134 };
const CORNER = 84; // of a sticker's card

// The two sides, each with the games of its sets, the first of them at `y`.
function sides(ctx, { names, winner, sets }, y0) {
  const room = INNER - sets.length * NAMES.cell - 24;
  // where one side has to stand on two lines the other does too, so the two are written one way
  const two = names.some((name) => needsTwo(ctx, name, room, NAMES.name, 44));
  names.forEach((name, row) => {
    const y = y0 + row * NAMES.row;
    ctx.save();
    if (winner != null && winner !== row) ctx.globalAlpha = 0.66;
    ctx.fillStyle = SIDE[row];
    nameAt(ctx, name, PAD, y, room, NAMES.name, 44, { tall: NAMES.row, two, nudge: 0.04 });
    ctx.restore();
    ctx.textAlign = 'center';
    sets.forEach((set, i) => {
      font(ctx, NAMES.figure * (Math.max(...set) > 9 ? 0.76 : 1), 600);
      ctx.fillStyle = set[row] > set[1 - row] ? SIDE[row] : C.soft;
      ctx.fillText(String(set[row]), PAD + INNER - NAMES.cell * (sets.length - i - 0.5) + 20, y + 14);
    });
    ctx.textAlign = 'left';
  });
}

/* The scoreboard alone, on a card with round corners and nothing outside them: what is pasted on to a photograph. */
function drawSticker(canvas, content) {
  const { day, title, look, tall } = content;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== tall) canvas.height = tall;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.clearRect(0, 0, W, tall);
  wear(ctx, look, null);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, W, tall, CORNER);
  ctx.clip();
  ground(ctx, 0, tall);
  icon(ctx, PAD, 116, 64);
  heading(ctx, day);
  eyebrow(ctx, title, 312);
  sides(ctx, content, 440);
  ctx.restore();
  // an edge of its own, for a dark photograph under it
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(1.5, 1.5, W - 3, tall - 3, CORNER - 1.5);
  ctx.stroke();
  return canvas;
}

export function drawPicture(canvas, content) {
  const { day, title, tale, chart: led, figures: list, look, shape = 'post', tall = TALL } = content;
  if (shape === 'sticker') return drawSticker(canvas, content);
  const ctx = blank(canvas, { look }, 0, tall);
  // a story has it in the middle of its height
  ctx.save();
  ctx.translate(0, Math.round((tall - TALL) / 2));
  icon(ctx, PAD, 116, 64);
  heading(ctx, day);
  eyebrow(ctx, title, 326);
  sides(ctx, content, NAMES.y);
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
  ctx.restore();
  return canvas;
}
