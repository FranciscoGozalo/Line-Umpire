/* The tennis bag as a film for a story (core/bag.js filmOf), with a ball: over the whole bag it bounces in and comes to rest beside it; over one patch
   it bounces past, and the picture then comes close on the patch while the others go grey (Francisco, 1 January 2027: "could it be a video with a
   tennis ball bouncing and rolling of screen or staying besides the bag?"). Each ends as its picture is.

     firstOf(canvas, content)    what it starts on, there at once
     filming(canvas, content)    gets the rest of it ready (part of a second), and answers (ms) → it as it is then
   The ball is a real-looking one, filmed on blue and lifted off it, with its shadow, 30 pictures a second (assets/ball, tools/ball.mjs). */
import WHERE from '../assets/ball/ball.json';
import { canvasOf, closeOn, drawBag, here, laidOn } from './bag.js';
import { PHOTO } from '../src/core/bag.js';

const FPS = 30;
const FROM = { stay: 6, past: 4 }; // the frame each ball comes in at
const [TURN, CLOSER, SAY] = [36, 44, 16]; // the frame it starts to come close at, how many that takes, and how many the words do
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const soft = (x) => x * x * (3 - 2 * x);
const gentle = (t) => t * t * t * (t * (6 * t - 15) + 10);

/* The ball and its shadow in a frame. The shadow is soft, and it is the grass it lies on that breaks it up: one picture of that grass does for all. */
let under = null;
function ball(g, film, n) {
  const rows = WHERE[film];
  const i = Math.floor(n) - FROM[film];
  if (i < 0 || (film === 'past' && i >= rows.length)) return;
  const [it, shade] = rows[Math.min(i, rows.length - 1)];
  const sheet = here.get('ball');
  if (shade) {
    const [x, y, w, h, dx, dy] = shade;
    if (!under) under = canvasOf(640, 200);
    const q = under.getContext('2d');
    q.globalCompositeOperation = 'source-over';
    q.clearRect(0, 0, under.width, under.height);
    q.drawImage(sheet, x, y, w, h, 0, 0, w * 2, h * 2);
    q.globalCompositeOperation = 'destination-in';
    q.drawImage(here.get('grass'), -dx, WHERE.grass[0] - dy);
    g.drawImage(under, 0, 0, w * 2, h * 2, dx, dy, w * 2, h * 2);
  }
  if (it) g.drawImage(sheet, it[0], it[1], it[2], it[3], it[4], it[5], it[2], it[3]);
}

const coloured = ({ on, shown }) => (shown ? [...on, shown] : on);
export function firstOf(canvas, content) {
  drawBag(canvas, content.film === 'stay' ? content : { ...content, name: null, shown: null, on: coloured(content) });
}

export function filming(canvas, content) {
  const { film, view, close, look, tall } = content;
  const [w, h] = [1080, tall];
  const g = canvas.getContext('2d');
  const ready = () => { if (canvas.width !== w) canvas.width = w; if (canvas.height !== h) canvas.height = h; g.globalAlpha = 1; g.imageSmoothingQuality = 'high'; };
  const last = canvasOf(w, h);
  if (film === 'stay') {
    drawBag(last, content);
    return (ms) => { ready(); g.drawImage(last, 0, 0); ball(g, film, (ms * FPS) / 1000); };
  }
  // the bag as fine as its photograph is, in its colours and with the others grey, and where it ends up
  const part = { x: view.x, y: 556, w: view.w, h: 480 };
  const bright = laidOn(part, 1512, look, coloured(content), false);
  const grey = laidOn(part, 1512, look, coloured(content), true, content.shown.id);
  const near = canvasOf(w, h);
  closeOn(near, { ...content, view: close });
  drawBag(last, { ...content, view: close });
  return (ms) => {
    const n = (ms * FPS) / 1000;
    const far = clamp((n - TURN) / CLOSER);
    const wide = view.w * (close.w / view.w) ** gentle(far); // as a lens does: by the same part each moment
    const u = (view.w - wide) / (view.w - close.w);
    const [x, y, k] = [view.x + (close.x - view.x) * u, view.y + (close.y - view.y) * u, w / wide];
    ready();
    const lay = (image, at, a = 1) => { if (a <= 0) return; g.globalAlpha = a; g.drawImage(image, (at.x - x) * k, (at.y - y) * k, at.w * k, at.h * k); g.globalAlpha = 1; };
    const said = soft(clamp((n - TURN - CLOSER + 6) / SAY));
    if (said < 1) {
      lay(here.get('photo'), { x: 0, y: 0, ...PHOTO });
      lay(bright, part);
      lay(grey, part, soft(clamp((far - 0.3) / 0.55)));
      lay(near, { x: close.x, y: close.y, w: close.w, h: (close.w * h) / w }, soft(clamp((far - 0.6) / 0.3)));
      ball(g, film, n);
    }
    if (said > 0) { g.globalAlpha = said; g.drawImage(last, 0, 0); g.globalAlpha = 1; }
  };
}
