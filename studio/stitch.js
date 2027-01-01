/* Embroidery, thread by thread (Francisco, 1 January 2027: "they must look like jacket patches, stitching etc."): every shape is filled with real
   stitches, each a length of thread with its own light and shade, in the order a machine would sew them, the border last. A patch is drawn on a
   square of 400 (patches.js).

     sewn(patch)                    what there is to sew, worked out once: { patch, shape, steps, threads }
     sew(ctx, size, work, from, to) as much of it as from one moment to another, 0 to 1, on a canvas `size` across; it only ever adds */
import { LETTERS } from './letters.js';

export const SIZE = 400;
const RES = 2; // how finely a shape is looked up
const rad = (d) => (d * Math.PI) / 180;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',')})`;
const towards = (c, to, by) => c.map((v, i) => v + (to[i] - v) * by);
// its own colour in the shade: deeper and fuller, never grey
const deep = (c, k) => c.map((v) => 255 * (v / 255) ** 2.3 * k + v * 0.06);
const random = (seed) => { let s = seed; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const canvas = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));

const sheet = canvas(SIZE * RES, SIZE * RES);
const sx = sheet.getContext('2d', { willReadFrequently: true });
function maskOf(draw) { sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, SIZE * RES, SIZE * RES); sx.setTransform(RES, 0, 0, RES, 0, 0); sx.fillStyle = '#000'; draw(sx); const { data } = sx.getImageData(0, 0, SIZE * RES, SIZE * RES); const W = SIZE * RES; const m = new Uint8Array(W * W); for (let i = 0; i < m.length; i++) m[i] = data[i * 4 + 3] > 110 ? 1 : 0; return m; }
const at = (m, x, y) => { const a = Math.round(x * RES); const b = Math.round(y * RES); return a >= 0 && b >= 0 && a < SIZE * RES && b < SIZE * RES ? m[b * SIZE * RES + a] : 0; };
const boxOf = (m) => { const W = SIZE * RES; let x0 = W, y0 = W, x1 = -1, y1 = -1; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : [x0 / RES, y0 / RES, x1 / RES, y1 / RES]; };

/* Filled at one angle, row by row: a narrow part in one stitch (satin), a wide one in a brickwork of them. */
function fill(mask, { a = 0, c, gap = 1.9, len = 19, w = 2.1 }, rnd) {
  const box = boxOf(mask); if (!box) return [];
  const [ux, uy] = [Math.cos(rad(a)), Math.sin(rad(a))]; const [nx, ny] = [-uy, ux];
  const [cx, cy] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]; const R = Math.hypot(box[2] - box[0], box[3] - box[1]) / 2 + 2;
  const out = []; let row = 0;
  for (let o = -R; o <= R; o += gap, row++) {
    let from = null;
    for (let t = -R; t <= R + 1; t += 0.5) {
      const inside = t <= R && at(mask, cx + ux * t + nx * o, cy + uy * t + ny * o);
      if (inside && from == null) from = t;
      if (!inside && from != null) {
        const to = t - 0.5;
        if (to - from > 0.8) {
          const cuts = [from];
          if (to - from > len * 1.5) for (let k = Math.ceil((from - R) / len) * len + ((row * 7) % 4) * (len / 4); k < to; k += len) if (k > from + len * 0.3 && k < to - len * 0.3) cuts.push(k + (rnd() - 0.5) * 1.6);
          cuts.push(to);
          for (let i = 1; i < cuts.length; i++) { const p = cuts[i - 1] - (i === 1 ? 0.5 : 0.2); const q = cuts[i] + (i === cuts.length - 1 ? 0.5 : 0.2); const j = (rnd() - 0.5) * 0.35; out.push([cx + ux * p + nx * (o + j), cy + uy * p + ny * (o + j), cx + ux * q + nx * (o + j), cy + uy * q + ny * (o + j), w, c]); }
        }
        from = null;
      }
    }
  }
  return out;
}
/* Along a line, across it: a satin stitch, as letters, seams and a racquet's frame are sewn. */
const pathEl = (d, m) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); return { length: p.getTotalLength(), point: (l) => { const q = p.getPointAtLength(l); return m ? new DOMPoint(q.x, q.y).matrixTransform(m) : q; } }; };
function satin(d, { w: wide, c, gap = 1.75, slant = 0, t = 2.05, m, ends = 0 }, rnd) {
  const p = pathEl(d, m); const out = []; const n = Math.max(2, Math.round(p.length / gap));
  let was = null; let first = 0; const sharp = d.includes('L') || d.includes('C') || d.includes('Q');
  for (let i = 0; i <= n; i++) {
    const l = (p.length * i) / n; const here = p.point(l); const a = p.point(Math.max(0, l - 0.8)); const b = p.point(Math.min(p.length, l + 0.8));
    const th = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2 + rad(slant); let half = (wide / 2) * (1 + (rnd() - 0.5) * 0.05);
    if (ends) { const e = Math.min(l, p.length - l) / ends; if (e < 1) half *= Math.sqrt(Math.max(0.05, 1 - (1 - e) ** 2)); }
    const turn = was == null ? 0 : Math.atan2(Math.sin(th - was), Math.cos(th - was)); const fan = sharp && Math.abs(turn) > 0.22 && !ends ? Math.ceil(Math.abs(turn) / 0.1) : 1;
    for (let f = 1; f <= fan; f++) { const q = was == null ? th : was + (turn * f) / fan; out.push([here.x - Math.cos(q) * half, here.y - Math.sin(q) * half, here.x + Math.cos(q) * half, here.y + Math.sin(q) * half, t, c]); }
    was = th; if (i === 0) first = th;
  }
  // a closed edge comes round to where it began, and turns the corner there too
  if (/z\s*$/i.test(d) && sharp && !ends) { const turn = Math.atan2(Math.sin(first - was), Math.cos(first - was)); const o = p.point(0); const fan = Math.ceil(Math.abs(turn) / 0.1); if (Math.abs(turn) > 0.22) for (let f = 1; f <= fan; f++) { const q = was + (turn * f) / fan; out.push([o.x - (Math.cos(q) * wide) / 2, o.y - (Math.sin(q) * wide) / 2, o.x + (Math.cos(q) * wide) / 2, o.y + (Math.sin(q) * wide) / 2, t, c]); } }
  return out;
}
// one thread, running in and out along a line
function running(d, { c, w = 3, len = 9, space = 6, m }, rnd) { const p = pathEl(d, m); const out = []; for (let l = 0; l + len <= p.length + 0.1; l += len + space) { const a = p.point(l); const b = p.point(l + len); out.push([a.x, a.y, b.x, b.y, w, c, 1]); } return out; }

const LIGHT = rad(-52);
function thread(g, [x1, y1, x2, y2, w, c, loose], rnd) {
  const th = Math.atan2(y2 - y1, x2 - x1); const sheen = Math.abs(Math.sin(th - LIGHT)) ** 1.6; const base = rgb(c); const v = (rnd() - 0.5) * 0.07;
  const dark = deep(base, 0.66); const mid = towards(base, dark, 0.3 - sheen * 0.3 + v * 1.6 + 0.02); const light = towards(base, [255, 255, 255], 0.2 + sheen * 0.34);
  const dx = x2 - x1, dy = y2 - y1; const L = Math.hypot(dx, dy) || 1; const nx = (-dy / L) * w * 0.16 * (dx > 0 ? -1 : 1), ny = (dx / L) * w * 0.16 * (dx > 0 ? -1 : 1);
  const line = (a, b, width, colour, ox = 0, oy = 0) => { g.lineWidth = width; g.strokeStyle = colour; g.beginPath(); g.moveTo(x1 + dx * a + ox, y1 + dy * a + oy); g.lineTo(x1 + dx * b + ox, y1 + dy * b + oy); g.stroke(); };
  const k = Math.min(0.3, 1.3 / L);
  if (loose) { g.lineWidth = w * 1.5; g.strokeStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.moveTo(x1 + 0.8, y1 + 1.5); g.lineTo(x2 + 0.8, y2 + 1.5); g.stroke(); }
  line(0, 1, w * 1.14, hex(dark));
  line(k, 1 - k, w * 0.86, hex(mid));
  line(0.2, 0.8, w * 0.3, hex(light), nx, ny);
}

/* A patch: { shape, twill, edge, art: [...] } → what there is to sew, in order. */
export function sewn(patch) {
  const rnd = random(patch.seed || 11); const shape = new Path2D(patch.shape); const whole = maskOf((g) => g.fill(shape));
  const steps = [];
  const inside = (m) => { const o = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) o[i] = m[i] & whole[i]; return o; };
  for (const x of patch.art) {
    const m = x.m ? new DOMMatrix(x.m) : null;
    if (x.text) {
      const gaps = x.space == null ? x.size * 0.06 : x.space; const ws = [...x.text].map((ch) => LETTERS[ch][0] * x.size + gaps); const all = ws.reduce((p, q) => p + q, 0) - gaps; let run = -all / 2;
      [...x.text].forEach((ch, i) => { const mid = run + (ws[i] - gaps) / 2; run += ws[i]; if (ch === ' ') return;
        let px, py, turn;
        if (x.arc) { const [cx, cy, r, side] = x.arc; const k = mid / r; if (side === 'top') { px = cx + Math.sin(k) * r; py = cy - Math.cos(k) * r; turn = k; } else { px = cx + Math.sin(k) * r; py = cy + Math.cos(k) * r; turn = -k; } } else { const th = rad(x.turn || 0); px = x.x + Math.cos(th) * mid; py = x.y + Math.sin(th) * mid; turn = th; }
        const draw = (g) => { g.save(); g.translate(px, py); g.rotate(turn); g.scale(x.size, x.size); g.translate(-LETTERS[ch][0] / 2, 0); g.fill(new Path2D(LETTERS[ch][1])); g.restore(); };
        steps.push({ shade: draw, threads: fill(maskOf(draw), { a: (turn * 180) / Math.PI + 4, c: x.c, gap: 1.5, len: 40, w: 1.75 }, rnd) });
      });
    } else if (x.line) steps.push({ shade: (g) => { const p = new Path2D(); p.addPath(new Path2D(x.line), m || undefined); g.lineWidth = x.w; g.lineCap = 'butt'; g.strokeStyle = g.fillStyle; g.stroke(p); }, threads: satin(x.line, { ...x, m }, rnd).filter(([a, b, e, f]) => at(whole, (a + e) / 2, (b + f) / 2)) });
    else if (x.run) steps.push({ threads: running(x.run, { ...x, c: x.c, m }, rnd).filter(([a, b, e, f]) => at(whole, a, b) && at(whole, e, f)) });
    else { const p = new Path2D(); p.addPath(new Path2D(x.d), m || undefined); steps.push({ over: p, shade: (g) => g.fill(p), threads: fill(inside(maskOf((g) => g.fill(p))), { ...x, a: x.a || 0 }, rnd) }); }
  }
  // the edge last, over everything: an overlocked border, thick and round
  if (patch.edge) steps.push({ edge: true, threads: satin(patch.shape, { w: patch.wide || 21, c: patch.edge, gap: 2.55, slant: 13, t: 3.15 }, rnd) });
  return { patch, shape, steps, threads: steps.reduce((n, s) => n + s.threads.length, 0) };
}

/* Drawn on a canvas of any size, all of it or as far as it has been sewn (0 to 1). Kept between calls, so that sewing only ever adds. */
export function sew(g, size, work, from = 0, to = 1) {
  const { patch, shape, steps, threads } = work; const k = size / SIZE; const rnd = random(5 + Math.round(from * 1e4));
  g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = 'round';
  if (!from && patch.twill) cloth(g, shape, patch.twill, random(3));
  const [a, b] = [from * threads, to * threads]; let n = 0;
  for (const s of steps) {
    const end = n + s.threads.length;
    if (end > a && n < b) {
      // (a large shape's shadow falls round it, not under it: the cloth is as it was until the thread gets there)
      if (n >= a && s.shade) { g.save(); g.clip(shape); if (s.over) { const round = new Path2D(s.over); round.rect(-50, -50, SIZE + 100, SIZE + 100); g.clip(round, 'evenodd'); } g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 3.2 * k; g.shadowOffsetX = 0.9 * k; g.shadowOffsetY = 1.8 * k; g.fillStyle = 'rgba(0,0,0,.5)'; s.shade(g); g.restore(); }
      if (n >= a && s.edge) { g.save(); g.clip(shape); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 5 * k; g.shadowOffsetY = 2.4 * k; g.lineWidth = (patch.wide || 21) * 0.96; g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke(shape); g.restore(); }
      for (let i = Math.max(0, Math.ceil(a - n)); i < s.threads.length && n + i < b; i++) { thread(g, s.threads[i], rnd); if (s.edge) round(g, s.threads[i]); }
    }
    n = end;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
// the border's thread goes over an edge: darker towards both sides of it
function round(g, [x1, y1, x2, y2, w, c]) { const d = deep(rgb(c), 0.42).map(Math.round).join(','); for (const [a, b, o] of [[0, 0.2, 0.5], [0.8, 1, 0.5], [0, 0.34, 0.24], [0.66, 1, 0.24]]) { g.lineWidth = w; g.strokeStyle = `rgba(${d},${o})`; g.beginPath(); g.moveTo(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a); g.lineTo(x1 + (x2 - x1) * b, y1 + (y2 - y1) * b); g.stroke(); } }
// twill: fine ribs across the cloth, each thread of it a little different
function cloth(g, shape, c, rnd) {
  g.save(); g.clip(shape); const base = rgb(c); g.fillStyle = hex(towards(base, [0, 0, 0], 0.16)); g.fillRect(0, 0, SIZE, SIZE);
  for (let o = -SIZE; o < SIZE * 2; o += 2.5) for (let t = (o * 1.7) % 5 - 6; t < SIZE + 6; t += 5.2) { const x = o + t * 0.58; g.lineWidth = 1.85; g.strokeStyle = hex(towards(base, rnd() > 0.5 ? [255, 255, 255] : [0, 0, 0], rnd() * 0.09)); g.beginPath(); g.moveTo(x, t); g.lineTo(x + 2.5, t + 4.3); g.stroke(); }
  g.restore();
}
