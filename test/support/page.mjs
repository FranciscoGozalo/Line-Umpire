/* A canvas that only remembers the words drawn on it, for asking whether any of them ever cross (reel.test.mjs). Letters are taken to
   be as wide as the system font's are on average, and as tall as a capital with what hangs below the line. */
const WIDE = { ' ': 0.24, i: 0.24, l: 0.24, I: 0.28, j: 0.25, t: 0.35, f: 0.34, r: 0.37, m: 0.87, w: 0.78, M: 0.88, W: 1, '.': 0.28, ',': 0.28, '’': 0.26, '–': 0.62, 1: 0.48 };
const widthOf = (text, size) => [...String(text)].reduce((n, c) => n + (WIDE[c] ?? (/[A-Z0-9]/.test(c) ? 0.64 : 0.55)), 0) * size;

export function wordsOn() {
  let now = { x: 0, y: 0, a: 1, align: 'left', font: '10px x' };
  const kept = [];
  const drawn = [];
  const size = () => Number(/([\d.]+)px/.exec(now.font)[1]);
  const gradient = { addColorStop() {} };
  const own = {
    save: () => { kept.push({ ...now }); }, restore: () => { now = kept.pop(); },
    translate: (x, y) => { now.x += x; now.y += y; }, setTransform: () => { now.x = 0; now.y = 0; },
    measureText: (t) => ({ width: widthOf(t, size()) }),
    fillText: (t, x, y) => {
      const w = widthOf(t, size());
      const left = now.x + x - (now.align === 'center' ? w / 2 : now.align === 'right' ? w : 0);
      drawn.push({ text: String(t), a: now.a, size: size(), x: left, y: now.y + y - size() * 0.72, w, h: size() * (/[gjpqy,]/.test(t) ? 0.92 : 0.73) });
    },
    createLinearGradient: () => gradient, createRadialGradient: () => gradient, createConicGradient: () => gradient,
  };
  const ctx = new Proxy(own, {
    get: (o, k) => (k in o ? o[k] : k === 'globalAlpha' ? now.a : k === 'textAlign' ? now.align : k === 'font' ? now.font : () => {}),
    set: (o, k, v) => { if (k === 'globalAlpha') now.a = v; else if (k === 'textAlign') now.align = v; else if (k === 'font') now.font = v; return true; },
  });
  return { canvas: { width: 0, height: 0, getContext: () => ctx }, take: () => drawn.splice(0) };
}

// The words that can be seen and cross others that can: [[one, the other], …].
export function crossing(words, seen = 0.12, by = 4) {
  const there = words.filter((x) => x.a >= seen);
  return there.flatMap((p, i) => there.slice(i + 1).filter((q) => Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > by && Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) > by).map((q) => [p, q]));
}
