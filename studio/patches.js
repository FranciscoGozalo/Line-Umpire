/* What is sewn on each patch (src/core/achievements.js): shapes, lines and letters on a square of 400, in the order they go on. stitch.js sews
   them. d: a shape, filled; line: a line, sewn across; run: a running stitch along one; text: letters. c: the thread's colour, a: the angle it lies
   at, w: how wide a line is, m: where it is moved to. After any change: node tools/patches.mjs, which draws them as the app's pictures too. */
const C = { lime: '#D3EE3C', cream: '#FBF3DE', navy: '#16264F', red: '#D8263C', gold: '#F5B21B', yellow: '#FFD64A', orange: '#F2762A', clay: '#CF5D2B', sky: '#45AEE3', pink: '#F59BBD', violet: '#7656B5', green: '#23845A', ink: '#1B1A24', white: '#FFFFFF' };
const circle = (x, y, r) => `M${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}Z`;
const oval = (x, y, a, b) => `M${x - a} ${y}A${a} ${b} 0 1 1 ${x + a} ${y}A${a} ${b} 0 1 1 ${x - a} ${y}Z`;
const poly = (ps) => `M${ps.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
const round = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * 2 * Math.PI, i));
const star = (x, y, r, n = 5, k = 0.45, turn = -Math.PI / 2) => poly(round(n * 2, (t, i) => [x + Math.cos(t + turn) * (i % 2 ? r * k : r), y + Math.sin(t + turn) * (i % 2 ? r * k : r)]));
const lobed = (r, n, by) => `M${round(360, (t) => { const q = r + Math.cos(t * n) * by; return `${(200 + Math.cos(t) * q).toFixed(2)} ${(200 + Math.sin(t) * q).toFixed(2)}`; }).join('L')}Z`;
const wedge = (x, y, r, a, b) => poly([[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos((a + b) / 2) * r * 1.01, y + Math.sin((a + b) / 2) * r * 1.01], [x + Math.cos(b) * r, y + Math.sin(b) * r]]);
const ball = (x, y, r, { c = C.lime, seam = C.white, turn = 28, a = 20 } = {}) => { const m = `translate(${x}px,${y}px) rotate(${turn}deg)`; const s = (k) => `M${-k * r * 0.66} ${-r * 0.73}C${-k * r * 0.12} ${-r * 0.36} ${-k * r * 0.12} ${r * 0.36} ${-k * r * 0.66} ${r * 0.73}`; return [{ d: circle(x, y, r), c, a }, { line: s(1), w: Math.max(4.2, r * 0.17), c: seam, m }, { line: s(-1), w: Math.max(4.2, r * 0.17), c: seam, m }]; };
const racquet = (x, y, turn, k, { frame = C.red, grip = C.navy, strings = C.cream } = {}) => { const m = `translate(${x}px,${y}px) rotate(${turn}deg) scale(${k})`; const out = []; for (const v of [-30, -15, 0, 15, 30]) { const h = 58 * Math.sqrt(1 - (v / 46) ** 2); out.push({ line: `M${v} ${-70 - h}L${v} ${-70 + h}`, w: 3.4 * k, c: strings, m, gap: 1.6 }); } for (const u of [-42, -28, -14, 0, 14, 28, 42]) { const h = 44 * Math.sqrt(1 - (u / 58) ** 2); out.push({ line: `M${-h} ${-70 + u}L${h} ${-70 + u}`, w: 3.4 * k, c: strings, m, gap: 1.6 }); }
  return [...out, { line: 'M-24 -18L-3 26M24 -18L3 26', w: 9 * k, c: frame, m }, { line: 'M0 20L0 58', w: 14 * k, c: frame, m }, { line: oval(0, -70, 46, 58), w: 13 * k, c: frame, m }, { line: 'M0 52L0 128', w: 19 * k, c: grip, m, slant: 24 }]; };
const shield = 'M215 30C254 51 306 58 348 51Q366 48 366 67C371 190 338 302 213 370Q200 377 187 370C62 302 29 190 34 67Q34 48 52 51C94 58 146 51 185 30Q200 22 215 30Z';
const heart = 'M213 360Q200 372 187 360C134 312 24 258 24 148C24 80 72 38 122 38C154 38 178 52 192 77Q200 91 208 77C222 52 246 38 278 38C328 38 376 80 376 148C376 258 266 312 213 360Z';

// what tennis calls a set lost to love, and one lost to one: from the bakery, and cut to shape
const loaf = (A, B, turn) => `M${round(240, (t) => { const q = (v, n) => Math.sign(v) * Math.abs(v) ** n; const [x, y] = [A * q(Math.cos(t), 0.72), B * q(Math.sin(t), 0.94) * (1 + 0.035 * Math.cos(t * 9))]; const [c, s] = [Math.cos(turn), Math.sin(turn)]; return `${(200 + x * c - y * s).toFixed(2)} ${(200 + x * s + y * c).toFixed(2)}`; }).join('L')}Z`;
const drip = (r, n, by, turn) => `M${round(240, (t) => { const q = r + Math.sin(t * n + turn) * by + Math.sin(t * (n - 4) + 1) * by * 0.5; return `${(200 + Math.cos(t) * q).toFixed(2)} ${(200 + Math.sin(t) * q).toFixed(2)}`; }).join('L')}Z`;
const TILT = -38; const along = (x, y, turn = 0) => `translate(200px,200px) rotate(${TILT}deg) translate(${x}px,${y}px) rotate(${turn}deg)`;
const slash = (x) => [{ d: 'M-15 -36C10 -30 24 -6 17 36C-8 26 -24 2 -15 -36Z', c: '#A85F20', a: 20, m: along(x, 0, 24) }, { d: 'M-9 -29C10 -22 18 -4 12 28C-6 18 -17 0 -9 -29Z', c: '#F7DDA2', a: 20, m: along(x + 1, 0, 24) }];
const seeds = (x, from, to, n, off) => round(n, (t, i) => { const r = from + ((i * 0.618034) % 1) * (to - from); return [x + Math.cos(t + off) * r, 200 + Math.sin(t + off) * r, t, i]; }).filter(([a, b]) => x < 200 || Math.hypot(a - 124, b - 200) > 112).map(([a, b, t, i]) => ({ d: oval(0, 0, 7.5, 4.6), c: i % 3 ? '#FFF1CF' : '#F3D9A0', a: 60, m: `translate(${a.toFixed(1)}px,${b.toFixed(1)}px) rotate(${((t * 180) / Math.PI + 70 + i * 47).toFixed(1)}deg)` }));

// an artichoke's leaves, from the top one down, each over the two above it
const LEAF = 'M0 -40C20 -24 27 6 0 36C-27 6 -20 -24 0 -40Z';
const leaves = [[[0, 92, 0]], [[-25, 112, -14], [25, 112, 14]], [[-50, 138, -24], [50, 138, 24], [0, 130, 0]], [[-70, 170, -34], [70, 170, 34], [-26, 160, -9], [26, 160, 9]], [[-52, 194, -24], [52, 194, 24], [0, 188, 0]], [[-27, 216, -14], [27, 216, 14]], [[0, 232, 0]]];
const choke = leaves.flatMap((row, n) => row.flatMap(([x, y, turn], i) => { const m = `translate(${200 + x}px,${y}px) rotate(${turn}deg) scale(${n < 2 ? 0.92 : 1.06})`; return [{ d: LEAF, c: '#1E5A35', a: 90 + turn, m: `${m} scale(1.14)` }, { d: LEAF, c: (n + i) % 2 ? '#5FAE57' : '#7CC462', a: 90 + turn, m }, { d: 'M0 -40C9 -32 14 -23 15 -13C7 -18 -7 -18 -15 -13C-14 -23 -9 -32 0 -40Z', c: '#A569B8', a: 90 + turn, m }]; }));
const coil = (from, to, turns, turn = 0) => `M${Array.from({ length: turns * 40 + 1 }, (_, i) => { const t = (i / 40) * 2 * Math.PI + turn; const r = from + ((to - from) * i) / (turns * 40); return `${(200 + Math.cos(t) * r).toFixed(2)} ${(200 + Math.sin(t) * r).toFixed(2)}`; }).join('L')}`;

/* The Progress Pride flag with the intersex ring, flying: six stripes, five chevrons, the gold at the pole and its ring, all on one wave. left, right, top
   and tall: where the cloth is. The ring is as far from each of the three sides of the gold that is seen, worked out beforehand. */
const RAINBOW = ['#F0202E', '#FF8A1E', '#FFEE3C', '#12A04A', '#2C6BFF', '#9A35C8'];
const CHEVRONS = ['#15141A', '#7B4A1E', '#62D0F2', '#FFA6C6', '#FFFFFF'];
function flying() {
  const [left, right, top, tall, corner] = [30, 370, 76, 248, 15];
  const wave = (x) => { const t = (x - left) / (right - left); return -Math.sin(t * Math.PI * 2 * 0.94 + 0.25) * 26 * (0.55 + 0.45 * t); };
  const xs = (a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const cut = (x) => { const d = Math.min(x - left, right - x); return d < corner ? corner - Math.sqrt(Math.max(0, corner ** 2 - (corner - d) ** 2)) : 0; };
  const across = [...xs(left, left + corner, 8), ...xs(left + corner, right - corner, 70).slice(1), ...xs(right - corner, right, 8).slice(1)];
  const shape = poly([...across.map((x) => [x, top + wave(x) + cut(x)]), ...[...across].reverse().map((x) => [x, top + tall + wave(x) - cut(x)])]);
  const [mid, h] = [top + tall / 2, tall / 6];
  const stripe = (y0, y1) => poly([...xs(left - 20, right + 20).map((x) => [x, y0 + wave(x)]), ...xs(left - 20, right + 20).reverse().map((x) => [x, y1 + wave(x)])]);
  const art = RAINBOW.map((c, i) => ({ d: stripe(top + i * h - 0.6 - (i ? 0 : 20), top + (i + 1) * h + 0.6 + (i === 5 ? 20 : 0)), c, a: 86, len: 90 }));
  const [point, step, along] = [left + tall * 0.735, tall * 0.078, xs(0, 240, 40)];
  const side = (p, k) => along.map((d) => [p - d, mid + k * d + wave(Math.max(left - 30, p - d))]);
  CHEVRONS.forEach((c, i) => { const p = point - i * step; for (const k of [-1, 1]) art.push({ d: poly([[p + 1.5, mid - k * 1.6 + wave(p)], ...side(p, k), ...side(p - step - 1.2, k).reverse()]), c, a: k * 45, len: 60, gap: 1.6 }); });
  const gold = point - CHEVRONS.length * step;
  art.push({ d: poly([...side(gold, -1), ...side(gold, 1).reverse()]), c: '#FFD21A', a: 90, len: 26 }, { line: circle(71.6, 184, 18.7), w: 8.4, c: '#7A1FA8' });
  return { shape, twill: C.white, edge: C.white, wide: 19, art };
}

export const PATCHES = {
  pride: flying(),
  bakery: { shape: 'M62 40L338 40Q368 40 368 70L368 330Q368 360 338 360L62 360Q32 360 32 330L32 70Q32 40 62 40Z', twill: '#F7E6C2', edge: '#7A3E16', wide: 20, art: [
    { d: 'M0 262L400 262L400 400L0 400Z', c: '#8A4A1E', a: 0 }, { line: 'M0 262L400 262', w: 9, c: '#C98646' },
    { d: circle(122, 208, 46), c: '#E9B26A', a: 35 }, { d: 'M122 168C148 166 163 186 161 208C160 234 144 246 122 247C98 247 82 232 83 207C84 184 98 168 122 168Z', c: '#FF9EC0', a: 62 }, { d: circle(122, 208, 15), c: '#F7E6C2', a: 0 }, ...round(9, (t, i) => ({ line: 'M-6 0L6 0', w: 6, c: [C.sky, C.white, C.lime, C.violet, C.yellow][i % 5], m: `translate(${(122 + Math.cos(t) * 27).toFixed(1)}px,${(208 + Math.sin(t) * 27).toFixed(1)}px) rotate(${i * 77}deg)`, ends: 3 })),
    { d: oval(0, 0, 78, 27), c: '#A85F20', a: 60, m: 'translate(256px,220px) rotate(-16deg)' }, { d: oval(0, 0, 74, 23), c: '#E0993F', a: 60, m: 'translate(256px,220px) rotate(-16deg)' }, ...[-44, -15, 15, 44].map((x) => ({ d: 'M-5 -15C6 -12 10 0 6 14C-4 10 -9 -2 -5 -15Z', c: '#F7DDA2', a: 20, m: `translate(256px,220px) rotate(-16deg) translate(${x}px,0px) rotate(20deg)` })),
    ...Array.from({ length: 7 }, (_, i) => { const x = 25 + i * 50; return { d: `M${x} 30L${x + 50} 30L${x + 50} 122A25 25 0 0 1 ${x} 122Z`, c: i % 2 ? C.cream : C.red, a: 90 }; }), { line: 'M30 62L370 62', w: 8, c: '#A31B30' },
    { text: 'FULL BAKERY', size: 36, x: 200, y: 323, c: C.cream, space: 2 }] },
  choke: { shape: circle(200, 200, 174), twill: '#FBE7B0', edge: '#1E5A35', art: [
    { d: circle(200, 200, 168), c: '#FFD978', a: 0 }, { d: 'M184 240L216 240L219 300L181 300Z', c: '#3E8447', a: 0 }, ...choke, { d: 'M0 268C110 254 290 254 400 268L400 400L0 400Z', c: '#1E5A35', a: 0 }, { text: 'THE CHOKE', size: 36, arc: [200, 200, 149, 'bottom'], c: C.cream, space: 5 }] },
  nauseam: { shape: circle(200, 200, 174), twill: '#0F6E72', edge: '#FF8A5C', art: [
    { d: circle(200, 200, 168), c: '#12797C', a: 20 }, { line: coil(20, 110, 4, 0.5), w: 11, c: '#FBF3DE' }, ...ball(200, 200, 21, { turn: 20 }), { text: 'AD', size: 32, arc: [200, 200, 124, 'top'], c: C.yellow, space: 4 }, { text: 'NAUSEAM', size: 32, arc: [200, 200, 148, 'bottom'], c: C.yellow, space: 5 }] },
  smash: { shape: circle(200, 200, 174), twill: '#C6E036', edge: C.ink, art: [
    { d: circle(200, 200, 168), c: '#D3EE3C', a: 20 }, { line: 'M64 84C106 140 106 260 64 316', w: 17, c: C.white }, { line: 'M336 84C294 140 294 260 336 316', w: 17, c: C.white },
    { d: 'M0 158C70 138 140 140 200 158C260 140 330 138 400 158L400 250C340 268 262 262 226 234C212 224 188 224 174 234C138 262 60 268 0 250Z', c: C.ink, a: 0 },
    ...[-1, 1].flatMap((k) => [{ d: 'M-46 4C-28 -28 24 -30 44 -6C32 24 -26 30 -46 4Z', c: C.white, a: 15, m: `translate(${200 + k * 68}px,200px) scale(${-k},1)` }, { d: circle(200 + k * 58, 198, 15), c: C.ink, a: 0 }]),
    { text: 'SMASH', size: 44, arc: [200, 200, 106, 'top'], c: C.ink, space: 4 }, { text: '& GRAB', size: 44, arc: [200, 200, 140, 'bottom'], c: C.ink, space: 4 }] },
  doughnut: { shape: circle(200, 200, 172), twill: '#E3A65C', edge: '#B96F2C', wide: 24, art: [
    { d: circle(200, 200, 168), c: '#E9B26A', a: 35 }, { d: drip(139, 9, 7, 0), c: '#E0648F', a: 62 }, { d: drip(131, 9, 7, 0.2), c: '#FF9EC0', a: 62 },
    ...round(26, (t, i) => { const r = [88, 112, 99, 120][i % 4]; return { line: 'M-9 0L9 0', w: 8.5, c: [C.lime, C.sky, C.yellow, C.white, C.red, C.violet][i % 6], m: `translate(${(200 + Math.cos(t) * r).toFixed(1)}px,${(200 + Math.sin(t) * r).toFixed(1)}px) rotate(${i * 67}deg)`, ends: 4 }; }),
    { d: circle(200, 200, 70), c: '#C98238', a: 20 }, { d: circle(200, 200, 60), c: C.navy, a: 0 }, { text: '6–0', size: 46, x: 200, y: 217, c: C.cream, space: 2 }] },
  baguette: { shape: loaf(190, 74, (TILT * Math.PI) / 180), twill: '#DE9A45', edge: '#96531D', wide: 19, art: [
    { d: loaf(188, 72, (TILT * Math.PI) / 180), c: '#E0993F', a: TILT + 78 }, ...slash(-128), ...slash(-86), ...slash(86), ...slash(128),
    { d: 'M-55 -90L-18 -90L-18 90L-55 90Z', c: '#2B4FA8', a: 90, m: along(0, 0) }, { d: 'M-55 -90L55 -90L55 90L-55 90Z', c: C.cream, a: TILT, m: along(0, 0) }, { line: 'M-50 -90L-50 90', w: 13, c: '#2B4FA8', m: along(0, 0) }, { line: 'M50 -90L50 90', w: 13, c: C.red, m: along(0, 0) },
    { text: '6–1', size: 43, x: 209, y: 211, turn: TILT, c: C.navy, space: 2 }] },
  bagel: { shape: 'M200 129L200 129A104 104 0 1 1 200 271A104 104 0 1 1 200 129Z', twill: '#D98F42', edge: '#8F4E1B', wide: 19, art: [
    { d: circle(276, 200, 102), c: '#DF9A4B', a: -35 }, ...seeds(276, 54, 84, 14, 0.2), { d: circle(276, 200, 43), c: '#B46E2B', a: 20 }, { d: circle(276, 200, 37.5), c: C.navy, a: 0 },
    { d: circle(124, 200, 104), c: '#96531D', a: 35 }, { d: circle(124, 200, 98), c: '#EBAE62', a: 35 }, ...seeds(124, 53, 82, 17, 0), { d: circle(124, 200, 43), c: '#B46E2B', a: 20 }, { d: circle(124, 200, 37.5), c: C.navy, a: 0 },
    { text: '6–0', size: 31, x: 124, y: 211, c: C.cream, space: 1 }, { text: '6–0', size: 31, x: 277, y: 211, c: C.cream, space: 1 }] },
  clean: { shape: circle(200, 200, 174), twill: '#2F9AD6', edge: C.navy, art: [
    ...round(14, (t, i) => i).map((i) => ({ d: wedge(262, 122, 330, (i * 2 * Math.PI) / 14, ((i + 0.5) * 2 * Math.PI) / 14), c: '#74CBF0', a: (i * 360) / 14 + 96 })),
    ...racquet(166, 226, 26, 1.02, { frame: C.orange, grip: C.cream }), ...ball(272, 100, 35),
    { d: 'M0 250C130 262 270 262 400 250L400 400L0 400Z', c: C.navy, a: 0 }, ...[70, 98, 126, 154, 182, 210, 238, 266, 294, 322].map((x) => ({ line: `M${x} 262L${x} 294`, w: 3, c: '#5B76B8' })), { line: 'M50 276L350 276', w: 3, c: '#5B76B8' }, { line: 'M50 292L350 292', w: 3, c: '#5B76B8' },
    { line: 'M10 250C130 263 270 263 390 250', w: 15, c: C.white },
{ text: 'CLEAN SERVE', size: 30, arc: [200, 200, 153, 'bottom'], c: C.cream, space: 4 }] },
  untouched: { shape: shield, twill: '#1A2C5B', edge: C.gold, art: [
    ...racquet(240, 204, 36, 0.9, { frame: C.red, grip: C.cream }), ...racquet(160, 204, -36, 0.9, { frame: C.cream, grip: C.red }), ...ball(200, 92, 30),
    { d: 'M40 196L74 188L74 250L40 258L52 226Z', c: '#C98A0E', a: 90 }, { d: 'M360 196L326 188L326 250L360 258L348 226Z', c: '#C98A0E', a: 90 },
    { d: 'M62 196C150 176 250 176 338 196L338 252C250 232 150 232 62 252Z', c: C.gold, a: 90 }, { text: 'UNTOUCHABLE', size: 27, arc: [200, 860, 642, 'top'], c: C.navy, space: 2 },
    { d: star(200, 308, 21), c: C.gold, a: 12 }, { d: star(150, 290, 14), c: C.cream, a: 12 }, { d: star(250, 290, 14), c: C.cream, a: 12 }] },
  aces: { shape: 'M104 24L296 24Q332 24 332 60L332 340Q332 376 296 376L104 376Q68 376 68 340L68 60Q68 24 104 24Z', twill: '#F7ECD2', edge: C.red, art: [
    { d: 'M200 96C222 140 290 168 290 224C290 262 262 280 236 276C224 274 215 268 209 260C211 284 220 300 236 310L164 310C180 300 189 284 191 260C185 268 176 274 164 276C138 280 110 262 110 224C110 168 178 140 200 96Z', c: C.navy, a: 62 },
    ...ball(200, 206, 37), { text: '10', size: 47, x: 120, y: 92, c: C.red, space: 0 }, { text: '10', size: 47, x: 280, y: 308, turn: 180, c: C.red, space: 0 }, { d: star(286, 76, 15), c: C.gold, a: 20 }, { d: star(114, 324, 15), c: C.gold, a: 20 }] },
  love: { shape: heart, twill: '#D31F40', edge: '#FFB0C4', art: [
    { d: heart, c: '#E2304F', a: 28, m: 'translate(200px,200px) scale(.99) translate(-200px,-200px)' }, { line: 'M62 66C106 122 110 214 82 272', w: 15, c: C.white }, { line: 'M338 66C294 122 290 214 318 272', w: 15, c: C.white },
    { text: 'LOVE', size: 58, x: 200, y: 184, c: C.white, space: 3 }, { text: '6–0 6–0', size: 33, x: 200, y: 232, c: C.yellow, space: 2 }, ...ball(200, 292, 27)] },
  sweep: { shape: 'M200 20Q212 20 222 26L352 101Q372 113 372 136L372 264Q372 287 352 299L222 374Q200 386 178 374L48 299Q28 287 28 264L28 136Q28 113 48 101L178 26Q188 20 200 20Z', twill: C.clay, edge: C.navy, art: [
    ...[0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = [178 + i * 19, 176 + i * 11]; return { line: `M${x} ${y}C${x - 26} ${y + 44} ${x - 84 - i * 6} ${222 + i * 8} 10 ${196 + i * 13}`, w: 8.5, c: i % 2 ? '#F2A66E' : '#E98E55' }; }),
    { line: 'M238 172L322 28', w: 13, c: '#EBC68C', slant: 20 }, { d: 'M188 124L306 192L296 211L178 143Z', c: C.navy, a: 120 }, { d: 'M178 143L296 211L283 236L163 167Z', c: C.yellow, a: 117 },
    ...[[72, 152], [102, 120], [138, 96], [178, 80], [220, 74]].map(([x, y]) => ({ d: star(x, y, 17), c: C.cream, a: 15 })), { d: 'M0 262L400 262L400 318L0 318Z', c: C.navy, a: 0 }, { line: 'M0 262L400 262', w: 7, c: C.cream }, { line: 'M0 319L400 319', w: 7, c: C.cream }, { text: 'CLEAN SWEEP', size: 29, x: 200, y: 301, c: C.cream, space: 2 }, { d: star(200, 344, 12), c: C.cream, a: 15 }] },
  golden: { shape: lobed(174, 24, 5), twill: C.gold, edge: '#A8620C', wide: 15, art: [
    ...Array.from({ length: 24 }, (_, i) => ({ d: wedge(200, 200, 176, ((i - 0.5) * Math.PI) / 12, ((i + 0.5) * Math.PI) / 12), c: i % 2 ? '#FFDB57' : '#F39A1F', a: i * 15 + 90 })),
    { d: circle(200, 200, 126), c: C.navy, a: 0 }, { line: circle(200, 200, 127), w: 9, c: C.cream }, ...ball(200, 200, 60, { c: '#FFC933', seam: C.white, turn: 24 }), { text: 'GOLDEN SET', size: 34, arc: [200, 200, 80, 'top'], c: '#FFDB57', space: 3 }, { text: '24–0', size: 32, arc: [200, 200, 106, 'bottom'], c: C.cream, space: 3 }] },
  escape: { shape: oval(200, 200, 180, 146), twill: '#2C2A78', edge: C.yellow, art: [
    { d: 'M76 320L36 40L176 40Z', c: '#5450B4', a: 80 }, { d: 'M330 320L250 40L392 60Z', c: '#5450B4', a: 100 }, { d: circle(276, 104, 24), c: '#FFF0B0', a: 30 },
    { d: 'M0 262C120 252 280 252 400 262L400 400L0 400Z', c: '#14133F', a: 0 }, ...Array.from({ length: 15 }, (_, i) => ({ line: `M${20 + i * 26} 252L${44 + i * 26} 198M${44 + i * 26} 252L${20 + i * 26} 198`, w: 2.8, c: '#A9A8D8' })).filter((_, i) => i < 5 || i > 7), { line: 'M14 197L150 197M232 197L390 197', w: 7, c: '#D7D6F2' }, { line: 'M150 192L150 256M232 192L232 256', w: 9, c: '#D7D6F2' },
    { run: 'M78 250C104 190 140 146 176 130', c: C.yellow, w: 4, len: 11, space: 8 }, ...ball(206, 126, 32, { turn: 52 }), ...[[100, 126], [126, 105], [156, 90]].map(([x, y]) => ({ d: star(x, y, 13), c: C.yellow, a: 15 })), { text: 'GREAT ESCAPE', size: 30, arc: [200, 104, 219, 'bottom'], c: C.yellow, space: 4 }] },
  climb: { shape: 'M200 22Q222 22 234 44L380 318Q400 362 352 366L48 366Q0 362 20 318L166 44Q178 22 200 22Z', twill: '#FF9F5A', edge: '#3A2A66', art: [
    { d: 'M0 190L400 190L400 260L0 260Z', c: '#FFC76B', a: 0 }, { d: 'M0 300L96 196L150 246L222 176L300 250L330 220L420 310L420 340L0 340Z', c: '#9A7BD0', a: 60 }, { d: 'M70 330L200 110L330 330Z', c: '#4B3A8C', a: 118 }, { d: 'M200 110L330 330L214 330L226 262L196 214L212 168Z', c: '#33266B', a: 62 },
    { d: 'M200 110L232 164L216 158L204 176L190 158L168 166Z', c: C.white, a: 30 }, { d: 'M0 300C110 280 290 284 400 304L400 400L0 400Z', c: C.green, a: 4 }, { line: 'M176 300C250 280 232 262 192 250C160 240 180 222 206 212C226 202 210 184 202 172', w: 7.5, c: C.lime }, { line: 'M200 112L200 72', w: 5, c: C.cream }, { d: 'M202 72L240 82L202 96Z', c: C.red, a: 90 },
    { text: 'THE CLIMB', size: 38, x: 200, y: 343, c: C.cream, space: 4 }] },
  giant: { shape: 'M200 14Q212 14 222 24L376 178Q396 200 376 222L222 376Q200 396 178 376L24 222Q4 200 24 178L178 24Q188 14 200 14Z', twill: '#9E1230', edge: C.ink, art: [
    { d: circle(200, 200, 138), c: '#C4203F', a: 45 }, ...ball(200, 184, 48, { turn: 30 }),
    ...[{ d: 'M-56 18L-66 -46L-31 -18L0 -62L31 -18L66 -46L56 18Q0 30 -56 18Z', c: C.gold, a: 84 }, { line: 'M-57 20Q0 33 57 20', w: 15, c: '#DC8C0E' }, { d: circle(-66, -49, 8), c: C.sky, a: 20 }, { d: circle(0, -65, 9), c: C.red, a: 20 }, { d: circle(66, -49, 8), c: C.sky, a: 20 }, { d: circle(-30, 25, 4.6), c: C.sky, a: 0 }, { d: circle(0, 27, 4.6), c: C.red, a: 0 }, { d: circle(30, 25, 4.6), c: C.sky, a: 0 }].map((x) => ({ ...x, m: 'translate(194px,136px) rotate(-9deg) scale(.74)' })),
    { text: 'GIANT', size: 46, x: 200, y: 274, c: C.cream, space: 4 }, { text: 'KILLER', size: 32, x: 200, y: 308, c: C.yellow, space: 3 }] },
  marathon: { shape: 'M34 346L34 190A166 166 0 0 1 366 190L366 346Q366 376 336 376L64 376Q34 376 34 346Z', twill: '#F0575A', edge: '#1D4E6B', art: [
    { d: 'M0 0L400 0L400 92L0 92Z', c: '#D9416A', a: 0 }, { d: 'M0 92L400 92L400 140L0 140Z', c: '#F0605A', a: 0 }, { d: 'M0 140L400 140L400 188L0 188Z', c: '#F78B4E', a: 0 }, { d: 'M0 188L400 188L400 250L0 250Z', c: '#FDB846', a: 0 }, ...ball(200, 196, 78, { turn: 24, c: '#E6F55A' }),
    { d: 'M0 246L400 246L400 312L0 312Z', c: '#1F7FA3', a: 0 }, ...[[130, 270, 258], [150, 250, 270], [168, 232, 282], [60, 104, 266], [300, 344, 274], [296, 330, 290], [70, 116, 288]].map(([a, b, y]) => ({ line: `M${a} ${y}L${b} ${y}`, w: 5.5, c: '#E6F55A' })), { d: 'M0 300L400 300L400 400L0 400Z', c: '#123A55', a: 0 }, { text: 'MARATHON', size: 37, x: 200, y: 351, c: C.cream, space: 3 }, { text: '3 HOURS', size: 27, arc: [200, 190, 124, 'top'], c: C.cream, space: 4 }] },
  ten: { shape: circle(200, 200, 174), twill: '#23222E', edge: C.orange, art: [
    { d: 'M286 98C250 60 176 62 130 104C150 102 158 108 160 114C112 124 74 166 60 232C82 206 102 200 114 204C100 228 98 256 108 286C120 254 140 244 158 246C162 262 172 276 190 284C188 260 200 246 222 240C282 226 322 172 312 130Z', c: '#D5202F', a: 138 }, { d: 'M290 108C250 84 196 90 160 124C174 124 180 128 180 134C140 150 110 184 100 222C122 206 136 206 146 212C138 228 138 242 144 254C156 232 176 226 192 228C244 220 300 184 306 138Z', c: '#F7771F', a: 138 }, { d: 'M292 118C256 106 214 118 188 146C196 146 200 150 200 154C172 168 152 186 144 206C160 198 172 200 180 204C226 202 282 180 300 142Z', c: '#FFCB3D', a: 138 },
    ...ball(274, 134, 42, { turn: 40 }), { text: 'TEN STRAIGHT', size: 34, arc: [200, 200, 152, 'bottom'], c: C.yellow, space: 4 }] },
  year: { shape: lobed(169, 12, 8), twill: C.navy, edge: C.lime, wide: 18, art: [
    { d: circle(200, 200, 160), c: C.navy, a: 0 }, ...[['#F8B6CF', -180, 20], ['#FFD04A', -90, 110], ['#F08A3C', 0, 20], ['#62BFEA', 90, 110]].map(([c, a, s]) => ({ d: wedgeOf(200, 200, 116, a, a + 90), c, a: s })),
    ...round(5, (t) => ({ d: circle(150 + Math.cos(t - 1.57) * 15, 150 + Math.sin(t - 1.57) * 15, 12.5), c: C.white, a: (t * 180) / Math.PI })), { d: circle(150, 150, 8), c: C.red, a: 0 }, ...round(8, (t) => ({ line: `M${250 + Math.cos(t) * 22} ${150 + Math.sin(t) * 22}L${250 + Math.cos(t) * 34} ${150 + Math.sin(t) * 34}`, w: 6, c: C.orange })), { d: circle(250, 150, 17), c: C.orange, a: 30 },
    { d: 'M230 272C226 240 246 226 280 226C282 260 264 280 230 272Z', c: '#B42A1E', a: 45 }, { line: 'M224 278L264 242', w: 4, c: '#FFD04A' }, ...[0, 60, 120].map((d) => ({ line: 'M0 -32L0 32M-9 -25L0 -16L9 -25M-9 25L0 16L9 25', w: 5, c: C.white, m: `translate(148px,250px) rotate(${d}deg)` })),
    { line: 'M200 84L200 316M84 200L316 200', w: 6, c: C.navy }, { d: circle(200, 200, 48), c: C.navy, a: 0 }, ...ball(200, 200, 40), { text: 'ALL YEAR ROUND', size: 27, arc: [200, 200, 126, 'top'], c: C.cream, space: 4 }, ...Array.from({ length: 7 }, (_, i) => { const t = ((30 + i * 20) * Math.PI) / 180; return { d: star(200 + Math.cos(t) * 138, 200 + Math.sin(t) * 138, i === 3 ? 13 : 9), c: C.lime, a: 20 }; })] },
};
function wedgeOf(x, y, r, a, b) { const p = (d) => [x + Math.cos((d * Math.PI) / 180) * r, y + Math.sin((d * Math.PI) / 180) * r].map((v) => v.toFixed(1)).join(' '); return `M${x} ${y}L${p(a)}A${r} ${r} 0 0 1 ${p(b)}Z`; }
