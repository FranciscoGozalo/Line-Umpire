/* The weather, as the reel's page of the conditions draws it: a few plain shapes in the reel's own two colours, moving no more than
   weather does. of: sun, suncloud, cloud, rain, snow, wind, fog, cold, moon or mooncloud (src/core/conditions.js). size: how
   wide, about the middle x, y. */
import { C, prog, settle } from './draw.js';

const line = (ctx, x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
const disc = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };

function sun(ctx, r, at) {
  ctx.fillStyle = C.lime;
  ctx.strokeStyle = C.lime;
  disc(ctx, 0, 0, r);
  const out = settle(prog(at, 420, 1000));
  ctx.save();
  ctx.rotate(at / 9000);
  ctx.lineWidth = r * 0.2;
  for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); line(ctx, 0, -r * 1.42, 0, -r * (1.42 + 0.36 * out)); }
  ctx.restore();
}
function moon(ctx, r) {
  ctx.fillStyle = C.lime;
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 0.32, Math.PI * 1.68);
  // its inner edge is a wider circle's
  ctx.arc(r * 0.62, 0, r * 0.94, Math.PI * 1.43, Math.PI * 0.57, true);
  ctx.closePath();
  ctx.fill();
}
// w across, its foot at y 0
function cloud(ctx, w, colour) {
  ctx.fillStyle = colour;
  const h = w * 0.3;
  ctx.beginPath();
  ctx.arc(-w * 0.5 + h * 0.62, -h * 0.62, h * 0.62, Math.PI * 0.5, Math.PI * 1.35);
  ctx.arc(-w * 0.08, -h * 1.12, w * 0.24, Math.PI * 1.05, Math.PI * 1.78);
  ctx.arc(w * 0.5 - h * 0.78, -h * 0.78, h * 0.78, Math.PI * 1.35, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
}
export function sky(ctx, of, x, y, size, at) {
  const u = size / 260;
  const drift = Math.sin(at / 1500) * 5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.lineCap = 'round';
  if (of === 'sun') sun(ctx, 60, at);
  else if (of === 'moon') moon(ctx, 92);
  else if (of === 'suncloud' || of === 'mooncloud') {
    ctx.save();
    ctx.translate(48, -46);
    if (of === 'suncloud') sun(ctx, 42, at); else moon(ctx, 58);
    ctx.restore();
    ctx.save();
    ctx.translate(-14 + drift, 74);
    cloud(ctx, 210, C.ink);
    ctx.restore();
  } else if (of === 'wind' || of === 'fog') {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 18;
    const curl = of === 'wind';
    [[-52, 96, 34], [4, 150, 42], [60, 70, 30]].forEach(([dy, long, r], i) => {
      const p = settle(prog(at, 420 + i * 140, 1100));
      const from = -118 + Math.sin(at / 1100 + i) * 7;
      ctx.beginPath();
      ctx.moveTo(from, dy);
      ctx.lineTo(from + (curl ? long : 200 - i * 24) * p, dy);
      if (curl && p > 0.98) ctx.arc(from + long, dy + (i === 2 ? r : -r), r, i === 2 ? -Math.PI / 2 : Math.PI / 2, i === 2 ? Math.PI * 0.75 : -Math.PI * 0.75, i !== 2);
      ctx.stroke();
    });
  } else if (of === 'cold') {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 15;
    ctx.rotate(at / 14000);
    for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); line(ctx, 0, 0, 0, -104); line(ctx, 0, -66, 26, -92); line(ctx, 0, -66, -26, -92); }
  } else {
    // cloud, and what falls from it
    const falls = of === 'rain' || of === 'snow';
    ctx.save();
    ctx.translate(drift, falls ? 22 : 56);
    cloud(ctx, 240, C.ink);
    ctx.restore();
    if (falls) for (let i = 0; i < 4; i++) {
      const t = ((at / (of === 'rain' ? 900 : 2200)) + i * 0.37) % 1;
      const px = -72 + i * 48;
      ctx.save();
      ctx.globalAlpha *= Math.sin(Math.PI * t);
      ctx.strokeStyle = C.lime;
      ctx.fillStyle = C.lime;
      ctx.lineWidth = 13;
      if (of === 'rain') line(ctx, px + 4 - t * 14, 52 + t * 58, px - 6 - t * 14, 84 + t * 58); else disc(ctx, px + Math.sin(at / 700 + i) * 5, 56 + t * 84, 9);
      ctx.restore();
    }
  }
  ctx.restore();
}
