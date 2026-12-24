/* What a reel is drawn with: a canvas of 1080 by 1920, The Tennis Broker's ground in its deep green, the type, and the
   curves everything moves on. Its reels were settled with Francisco (one page whose contents change in place; nothing cuts,
   nothing bounces, nothing drawn that isn't the app's own), and Umpire's are of the same family. */
export const W = 1080;
export const H = 1920;
export const PAD = 96;
export const INNER = W - PAD * 2;
export const C = { ink: '#EAF3DE', dim: '#C0DD97', lime: '#D7F24A', soft: 'rgba(234,243,222,0.68)', flat: '#1F4D37', mid: '#97C459', rule: 'rgba(234,243,222,0.2)', bar: 'rgba(234,243,222,0.42)' };
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, "Helvetica Neue", Arial, sans-serif';

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const prog = (ms, start, dur) => clamp01((ms - start) / dur);
export const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3;
export const settle = (x) => 1 - (1 - clamp01(x)) ** 5; // an arrival: quick away, a long soft landing
// away gently, a long soft landing: something going from one place to another
export const travel = (x) => { const v = clamp01(x); return v < 0.35 ? 0.5 * (v / 0.35) ** 2.2 : 1 - 0.5 * ((1 - v) / 0.65) ** 3.4; };

export const font = (ctx, size, weight = 400) => { ctx.font = `${weight} ${size}px ${FONT}`; };
export function fit(ctx, text, most) {
  if (ctx.measureText(text).width <= most) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > most) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
// The size, from `most` down, at which a text fits the width.
export function sizeFor(ctx, text, width, most, least, weight = 800) {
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

/* The ground: the deep green, a little deeper at the top and the foot, a lime light from beyond the top right corner and
   a green one from beyond the bottom left, and the app's fine court lines, gone well before the middle. Its two lights
   drift, never quite still, along the edges they sit on. Each part is drawn once and laid down for every frame. */
let kept = null;
function court(ctx) {
  const line = (colour, draw) => { ctx.strokeStyle = colour; ctx.beginPath(); draw(); ctx.stroke(); };
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 22; i++) {
    const amp = 16 + 10 * Math.sin(i * 0.55);
    const ph = i * 0.42;
    line('rgba(234,243,222,0.07)', () => {
      for (let x = -20; x <= 413; x += 4) ctx.lineTo(x, 18 + i * 13 + amp * Math.sin(x / 62 + ph) + 8 * Math.sin(x / 23 - ph * 1.7));
    });
  }
  for (let k = 0; k < 9; k++) line('rgba(234,243,222,0.085)', () => ctx.arc(433, -10, 90 + k * 34, Math.PI / 2, Math.PI));
}
function layer(draw, w = W, h = H) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  return c;
}
function parts() {
  if (kept) return kept;
  const base = layer((g) => {
    g.fillStyle = C.flat;
    g.fillRect(0, 0, W, H);
    const shade = g.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(0,0,0,0.14)');
    shade.addColorStop(0.48, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.22)');
    g.fillStyle = shade;
    g.fillRect(0, 0, W, H);
  });
  const light = (r, rgb, a) => layer((g) => {
    const glow = g.createRadialGradient(r, r, 0, r, r, r);
    glow.addColorStop(0, `rgba(${rgb},${a})`);
    glow.addColorStop(0.45, `rgba(${rgb},${a * 0.34})`);
    glow.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = glow;
    g.fillRect(0, 0, r * 2, r * 2);
  }, r * 2, r * 2);
  const etched = layer((g) => {
    const half = layer((q) => {
      q.scale(W / 393, W / 393);
      court(q);
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.globalCompositeOperation = 'destination-in';
      const fade = q.createLinearGradient(0, 0, 0, 880);
      fade.addColorStop(0, '#000');
      fade.addColorStop(0.27, '#000');
      fade.addColorStop(0.64, 'rgba(0,0,0,0.42)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      q.fillStyle = fade;
      q.fillRect(0, 0, W, 880);
    }, W, 880);
    g.drawImage(half, 0, 0);
    g.globalAlpha = 0.6;
    g.translate(W, H);
    g.rotate(Math.PI);
    g.drawImage(half, 0, 0);
  });
  kept = { base, etched, top: light(760, '215,242,74', 0.3), foot: light(820, '151,196,89', 0.3) };
  return kept;
}
export function ground(ctx, ms) {
  const p = parts();
  const d = 380 * (1 - Math.exp(-ms / 20000));
  ctx.drawImage(p.base, 0, 0);
  ctx.drawImage(p.top, Math.round(1010 - 760 - d), -140 - 760);
  ctx.drawImage(p.foot, Math.round(60 - 820 + d), H + 160 - 820);
  ctx.drawImage(p.etched, 0, 0);
}
