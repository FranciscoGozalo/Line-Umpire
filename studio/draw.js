/* What a reel is drawn with: a canvas of 1080 by 1920, the app's own dark ground (src/ui/theme.js) with a light at its
   corners, the type, and the curves everything moves on. One page whose contents change in place: nothing cuts, nothing
   bounces, nothing drawn that isn't the app's own. Lime is the wearer's side here too, and white the other's, unless the
   reel is in another colour (src/core/looks.js), which wear() puts on. */
import { LIME } from '../src/core/looks.js';
import { OVER, under } from './photograph.js';

export const W = 1080;
export const H = 1920;
export const PAD = 96;
export const INNER = W - PAD * 2;
// lime: what the wearer's side is drawn in, whatever colour that is; dim and flat go with it
export const C = { ink: '#FFFFFF', dim: LIME.dim, lime: LIME.accent, soft: 'rgba(255,255,255,0.64)', flat: LIME.flat, rule: 'rgba(255,255,255,0.16)', bar: 'rgba(255,255,255,0.46)', room: 'rgba(255,255,255,0.12)' };
export const SIDE = [C.lime, C.ink]; // the two sides: the wearer's, and the other
export const BAR = [C.lime, C.bar];
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, "Helvetica Neue", Arial, sans-serif';

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const prog = (ms, start, dur) => clamp01((ms - start) / dur);
export const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3;
export const settle = (x) => 1 - (1 - clamp01(x)) ** 5; // an arrival: quick away, a long soft landing
// away gently, a long soft landing: something going from one place to another
export const travel = (x) => { const v = clamp01(x); return v < 0.35 ? 0.5 * (v / 0.35) ** 2.2 : 1 - 0.5 * ((1 - v) / 0.65) ** 3.4; };

// large type is set a little tighter, as the app's is
export const font = (ctx, size, weight = 400) => {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.letterSpacing = size >= 48 ? `${(-size * 0.034).toFixed(1)}px` : '0px';
};
export function fit(ctx, text, most) {
  if (ctx.measureText(text).width <= most) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > most) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
// The size, from `most` down, at which a text fits the width.
export function sizeFor(ctx, text, width, most, least, weight = 600) {
  font(ctx, most, weight);
  const w = ctx.measureText(text).width;
  return Math.max(least, Math.min(most, Math.floor((most * width) / Math.max(1, w))));
}
function broken(ctx, text, width) {
  const out = [];
  let cur = '';
  for (const word of String(text).split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (!cur || ctx.measureText(next).width <= width) { cur = next; continue; }
    out.push(cur);
    cur = word;
  }
  return cur ? [...out, cur] : out;
}
// A text on as few lines as it takes, the lines about as long as each other, so no word is left alone on the last.
export function lines(ctx, text, width, most = 3) {
  let out = broken(ctx, text, width);
  for (let w = width - 20; out.length > 1 && w > width / 2; w -= 20) {
    const tighter = broken(ctx, text, w);
    if (tighter.length > out.length) break;
    out = tighter;
  }
  if (out.length > most) { const rest = out.splice(most - 1).join(' '); out.push(fit(ctx, rest, width)); }
  return out;
}
export function bar(ctx, x, y, w, h, colour) {
  if (w <= 0) return;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(h, w) / 2);
  ctx.fill();
}

/* The look a reel is in: from here on everything is drawn in it. Pride's stripes run from one margin to the other, so each
   piece takes those it stands on. */
let worn = LIME;
let photo = null; // the photograph it stands on, under its layer (photograph.js)
const SOFT = C.soft;
export const look = () => worn;
const across = (ctx, stripes, from, to) => { const g = ctx.createLinearGradient(from, 0, to, 0); stripes.forEach((c, i) => g.addColorStop(i / (stripes.length - 1), c)); return g; };
export function wear(ctx, next = LIME, on = null) {
  photo = under(on, next, W, H);
  C.dim = photo ? OVER.dim : next.dim;
  C.soft = photo ? OVER.soft : SOFT;
  if (next.id === worn.id && next.accent === worn.accent) return;
  worn = next;
  C.lime = next.stripes ? across(ctx, next.stripes, PAD, W - PAD) : next.accent;
  C.flat = next.flat;
  SIDE[0] = C.lime;
  BAR[0] = C.lime;
  kept = null;
}

// The umpire's chair, the app's own mark (assets/icon.svg), in a box of `size`: all of Pride's colours in it, small as it is.
export function mark(ctx, x, y, size, colour = worn.stripes ? null : C.lime) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 760, size / 760);
  ctx.translate(-149, -132);
  ctx.strokeStyle = colour || across(ctx, worn.stripes, 290, 768);
  ctx.lineWidth = 56;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D('M290 150V868M290 424H600M290 286H560V424M600 424L768 868M290 606H669M290 756H726'));
  ctx.restore();
}

/* The ground: near black, with a light of the look's colour from beyond the top right corner, a deeper one from beyond the
   bottom left and a fainter one beside it. They drift, never quite still, along the edges they sit on. Each part is drawn once
   and laid down for every frame. */
const LAMPS = [[900, (d) => [1060 - d, -120]], [980, (d) => [20 + d, H + 140]], [640, (d) => [960 - d * 0.4, H + 220]]]; // how wide, and where its middle is
const drift = (ms) => 380 * (1 - Math.exp(-ms / 20000));
const fall = (x) => (1 - x) ** 2.2;
let kept = null;
function layer(draw, w = W, h = H) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  return c;
}
function parts() {
  if (kept) return kept;
  kept = LAMPS.map(([r], n) => layer((g) => {
    const [rgb, a] = worn.lights[n];
    const glow = g.createRadialGradient(r, r, 0, r, r, r);
    // many small steps, eased: a light this wide on near black shows its edges else
    for (let i = 0; i <= 12; i++) { const x = i / 12; glow.addColorStop(x, `rgba(${rgb},${(a * fall(x)).toFixed(4)})`); }
    g.fillStyle = glow;
    g.fillRect(0, 0, r * 2, r * 2);
  }, r * 2, r * 2));
  return kept;
}
// tall: a picture's height, where it isn't a reel's
export function ground(ctx, ms, tall = H) {
  if (photo) { ctx.drawImage(photo, 0, 0); return; }
  const d = drift(ms);
  ctx.fillStyle = C.flat;
  ctx.fillRect(0, 0, W, H);
  parts().forEach((lamp, n) => { const [r, at] = LAMPS[n]; const [x, y] = at(d); ctx.drawImage(lamp, Math.round(x - r), y - r + (n ? tall - H : 0)); });
}
// The ground's own colour at a place, [r, g, b]: what words there are read against (test/looks.test.mjs).
export function groundAt(of, x, y, ms) {
  return LAMPS.reduce((under, [r, at], n) => {
    const [cx, cy] = at(drift(ms));
    const a = of.lights[n][1] * fall(clamp01(Math.hypot(x - cx, y - cy) / r));
    return of.lights[n][0].split(',').map((v, i) => under[i] + (Number(v) - under[i]) * a);
  }, [1, 3, 5].map((i) => parseInt(of.flat.slice(i, i + 2), 16)));
}
