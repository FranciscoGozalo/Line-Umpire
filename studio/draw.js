/* What a reel is drawn with: a canvas of 1080 by 1920, the app's own dark ground (src/ui/theme.js) with a light at its
   corners, the type, and the curves everything moves on. One page whose contents change in place: nothing cuts, nothing
   bounces, nothing drawn that isn't the app's own. Lime is the wearer's side here too, and white the other's. */
export const W = 1080;
export const H = 1920;
export const PAD = 96;
export const INNER = W - PAD * 2;
export const C = { ink: '#FFFFFF', dim: '#A3AEA7', lime: '#D7F24A', soft: 'rgba(255,255,255,0.64)', flat: '#0F1512', rule: 'rgba(255,255,255,0.16)', bar: 'rgba(255,255,255,0.46)', room: 'rgba(255,255,255,0.12)' };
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

// The umpire's chair, the app's own mark (assets/icon.svg), in a box of `size`.
export function mark(ctx, x, y, size, colour = C.lime) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 760, size / 760);
  ctx.translate(-149, -132);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 56;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D('M290 150V868M290 424H600M290 286H560V424M600 424L768 868M290 606H669M290 756H726'));
  ctx.restore();
}

/* The ground: near black, with a lime light from beyond the top right corner, a green one from beyond the bottom left and a
   fainter lime one beside it. They drift, never quite still, along the edges they sit on. Each part is drawn once and laid
   down for every frame. */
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
  const light = (r, rgb, a) => layer((g) => {
    const glow = g.createRadialGradient(r, r, 0, r, r, r);
    // many small steps, eased: a light this wide on near black shows its edges else
    for (let i = 0; i <= 12; i++) { const x = i / 12; glow.addColorStop(x, `rgba(${rgb},${(a * (1 - x) ** 2.2).toFixed(4)})`); }
    g.fillStyle = glow;
    g.fillRect(0, 0, r * 2, r * 2);
  }, r * 2, r * 2);
  kept = { top: light(900, '215,242,74', 0.3), foot: light(980, '58,132,97', 0.62), side: light(640, '215,242,74', 0.16) };
  return kept;
}
export function ground(ctx, ms) {
  const p = parts();
  const d = 380 * (1 - Math.exp(-ms / 20000));
  ctx.fillStyle = C.flat;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(p.top, Math.round(1060 - 900 - d), -120 - 900);
  ctx.drawImage(p.foot, Math.round(20 - 980 + d), H + 140 - 980);
  ctx.drawImage(p.side, Math.round(960 - 640 - d * 0.4), H + 220 - 640);
}
