/* The coin that's tossed, on iPhone (src/ui/coin.js) and Apple Watch (targets/watch/Coin.swift, held to this by
   test/coin.json): what is on its faces, and how it flies. Settled with Francisco on 26 December 2026: flat, as everything in the
   app is ("It's "too" 3d. It doesn't align with the app UI/UX"), flicked up and landing on the floor, silver on both sides,
   with the players' initials.

   It is held as three lines at right angles, u and v across its face and n out of it: x is right, y down, z towards you. */
const RAD = Math.PI / 180;

/* ---------- its faces ---------- */

const first = (word, n = 1) => { const x = Array.from(word).slice(0, n).join(''); return x.charAt(0).toUpperCase() + x.slice(1); };
const initials = (name) => { const all = name.split(' ').filter(Boolean); return all.length > 1 ? first(all[0]) + first(all[all.length - 1]) : first(all[0] || ''); };
/* One letter for a player, two with a surname, both players' of a pair; You (Us) and Them with no names. Two sides that would
   be the same letters take one more each: Mo and Ma. */
export function lettersOf(setup) {
  const sides = setup.players.map((two) => two.filter(Boolean));
  const own = (side, i, n) => {
    if (!side.length) return i ? 'Them' : setup.kind === 'doubles' ? 'Us' : 'You';
    if (side.length > 1) return side.map((p) => first(p, n)).join('&');
    return n > 1 ? first(side[0], n) : initials(side[0]);
  };
  for (const n of [1, 2, 3]) { const [a, b] = sides.map((x, i) => own(x, i, n)); if (a !== b || n === 3) return [a, b]; }
  return null;
}

/* ---------- where it lies, and how high it goes ---------- */

const GO = 56; // the two buttons
const NEAR = 34; // from the coin's shadow to the words, and from the words to the buttons at the foot
const GLINT = 1.35; // how far over its middle the light it catches at the top reaches, in coins
const across = ({ kind, side, pad, mid }) => ({ left: side ? mid + (kind === 'open' ? 36 : 15) : pad.l, right: pad.r });
export const tossRoom = (sh) => { const { left, right } = across(sh); return sh.w - left - right; }; // for the words, across
/* The toss on a page of this shape (ui/shape.js): the coin, whoever won and what they choose close together, with the rest of the page left
   for it to fly in, all the way up (Francisco, 29 December 2026: "the coin flies very little and looks to spaced where it lands"; it rose
   by less than its own width, and its words were in the other half of the page). Upright they stand one under the other down the middle of
   the page's column, the buttons at its foot. Where the page has two sides, the coin is on one, and the words and the buttons are one group
   on the other, level with it.

   words: how tall they are. → { x, y, r }: the coin at rest; rise: how far up it goes; said, go: where the words and the buttons are */
export function tossOn(sh, words) {
  const { kind, side, w, h, pad, inset } = sh;
  const at = across(sh);
  if (side) {
    const open = kind === 'open';
    const r = open ? 104 : Math.min(76, h * 0.19);
    const all = words + (open ? 30 : 22) + GO;
    const y = Math.round(Math.min(h * 0.56, h - pad.b - Math.max(r * 1.16, all / 2)));
    // on a low screen it goes half out at the top: there is no other height to be had
    return { x: Math.round(at.left - (open ? 60 : 40) - r), y, r, rise: open ? y - GLINT * r : y, said: { ...at, top: y - all / 2 }, go: { ...at, top: y + all / 2 - GO } };
  }
  const r = kind === 'tall' ? 104 : kind === 'closed' ? 74 : Math.min(88, h * 0.104);
  const bottom = pad.b + GO + NEAR;
  const y = Math.round(h - bottom - words - NEAR - r * 1.12);
  return { x: (pad.l + w - pad.r) / 2, y, r, rise: y - Math.max(GLINT * r, inset.top + r + 8), said: { ...at, bottom }, go: { ...at, bottom: pad.b } };
}

/* ---------- its flight ---------- */

// a dip, up and over with a moment's hang at the top, down on to its edge, two bounces, and round to face you; in seconds
export const DIP = 0.12;
const FLY = 1.2;
export const ONE = 0.36;
export const TWO = 0.2;
const SETTLE = 0.82;
export const LAND = DIP + FLY;
export const END = LAND + SETTLE;
export const NAMED = LAND + 0.46; // it has settled enough to be read: whoever won is named
const LEAN = 74;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };

/* Where the coin is, t seconds into a toss that began on the face `from` and ends on `to`: up (of its rise), dip, hop (of half
   its radius), turned and lean in degrees, speed (up 1, down -1), air (how far through the flight), hit (seconds since it
   landed, -1 before), glint and squash. */
export function flick(t, from, to) {
  const half = 12 + (from === to ? 0 : 1);
  const rate = (half * 180) / (FLY + SETTLE / 3);
  const o = { up: 0, dip: 0, hop: 0, turned: 0, lean: LEAN, speed: 0, air: 0, hit: -1, glint: 0, squash: 0, still: t >= END };
  if (t <= 0) return o;
  if (o.still) return { ...o, turned: half * 180, lean: 0 };
  if (t < DIP) return { ...o, dip: Math.sin((t / DIP) * (Math.PI / 2)) };
  const f = t - DIP;
  if (f < FLY) {
    const u = f / FLY;
    const w = 2 * u - 1;
    return {
      ...o, up: 1 - Math.abs(w) ** 2.2, dip: Math.max(0, 1 - u * 12), speed: -w, air: u, turned: rate * f,
      lean: LEAN * (1 - smooth(u * 1.02)) + 26 * Math.sin(u * Math.PI), glint: u > 0.4 && u < 0.64 ? Math.sin(((u - 0.4) / 0.24) * Math.PI) : 0,
    };
  }
  const h = f - FLY;
  const d = Math.min(1, h / SETTLE);
  const bounce = h < ONE ? h / ONE : h < ONE + TWO ? (h - ONE) / TWO : 0;
  return {
    ...o, hit: h, lean: 0, turned: rate * FLY + (rate * SETTLE * (1 - (1 - d) ** 3)) / 3, hop: (h < ONE ? 4 : 0.96) * bounce * (1 - bounce),
    squash: Math.max(0, 1 - Math.abs(h - 0.02) / 0.055) + 0.4 * Math.max(0, 1 - Math.abs(h - ONE) / 0.05),
  };
}

// turned: how far round, about a line in the plane of the screen that leans by lean from upright. side: the face it began with.
export function pose(turned, lean, side) {
  const c = Math.cos(turned * RAD);
  const s = Math.sin(turned * RAD);
  const ax = Math.sin(lean * RAD);
  const ay = Math.cos(lean * RAD);
  const f = side ? -1 : 1;
  const spin = (x, y, z) => { const d = (ax * x + ay * y) * (1 - c); return [x * c + ay * z * s + ax * d, y * c - ax * z * s + ay * d, z * c + (ax * y - ay * x) * s]; };
  return { u: spin(f, 0, 0), v: spin(0, 1, 0), n: spin(0, 0, f) };
}

/* ---------- its drawing ---------- */

/* Silver, and flat: two pale tones, the line where they meet staying with the light as the coin turns under it, a thin line
   inside the rim, and a milled edge. Each side's letters are in its own colour, as on the scoreboard. */
export const SILVER = { rim: '#7F8B85', face: '#DCE2DF', light: '#F1F4F2', line: '#A9B3AE', milled: '#A5AEA9', ink: ['#24744F', '#0F1512'] };
const KAPPA = 0.5522847498;
const at = (x) => Math.round(x * 100) / 100;
// a circle lying in the plane of u and v, as the eye has it: an ellipse, in four curves
function ring(u, v, r, x, y) {
  const p = (a, b) => `${at(x + (u[0] * a + v[0] * b) * r)} ${at(y + (u[1] * a + v[1] * b) * r)}`;
  const k = KAPPA;
  return `M${p(1, 0)}C${p(1, k)} ${p(k, 1)} ${p(0, 1)}C${p(-k, 1)} ${p(-1, k)} ${p(-1, 0)}C${p(-1, -k)} ${p(-k, -1)} ${p(0, -1)}C${p(k, -1)} ${p(1, -k)} ${p(1, 0)}Z`;
}
/* The coin at rest or in the air, round its own middle, r its radius: { shapes: [{ d, fill | stroke, width }], face }, face being
   which side is up and the matrix its letters are drawn in (on a face of radius 1), or null seen edge on. */
export function drawn({ u, v, n }, r) {
  const thick = r * 0.297;
  const rim = r * 0.078;
  const h = thick / 2;
  const near = n[2] >= 0 ? 1 : -1;
  const flat = Math.hypot(n[0], n[1]);
  const shapes = [];
  let edge = ring(u, v, r, n[0] * h, n[1] * h) + ring(u, v, r, -n[0] * h, -n[1] * h);
  if (flat > 0.001) {
    const e = [(-n[1] / flat) * r, (n[0] / flat) * r];
    const c = (a, b) => `${at(n[0] * h * a + e[0] * b)} ${at(n[1] * h * a + e[1] * b)}`;
    edge += `M${c(1, 1)}L${c(1, -1)}L${c(-1, -1)}L${c(-1, 1)}Z`;
  }
  // each piece by itself: two of them crossing would cut a hole in the other
  for (const d of edge.split(/(?=M)/)) shapes.push({ d, fill: SILVER.rim });
  if (flat > 0.06) {
    let d = '';
    for (let i = 0; i < 56; i++) {
      const c = Math.cos((i / 28) * Math.PI);
      const s = Math.sin((i / 28) * Math.PI);
      if (u[2] * c + v[2] * s < 0.04) continue;
      const x = (u[0] * c + v[0] * s) * r;
      const y = (u[1] * c + v[1] * s) * r;
      d += `M${at(x - n[0] * h * 0.94)} ${at(y - n[1] * h * 0.94)}L${at(x + n[0] * h * 0.94)} ${at(y + n[1] * h * 0.94)}`;
    }
    if (d) shapes.push({ d, stroke: SILVER.milled, width: r * 0.024 });
  }
  if (Math.abs(n[2]) * r < 0.5) return { shapes, face: null };
  const [x, y] = [n[0] * near * h, n[1] * near * h];
  const q = r - rim;
  shapes.push({ d: ring(u, v, q, x, y), fill: SILVER.face });
  // the light's side of a slanted line across the face, which moves as the coin turns
  const [lx, ly, reach] = [Math.cos(0.62), Math.sin(0.62), (n[0] - n[1]) * near * 1.2 * r];
  const a = (u[0] * lx + u[1] * ly) * q;
  const b = (v[0] * lx + v[1] * ly) * q;
  const most = Math.hypot(a, b);
  if (reach >= most) shapes.push({ d: ring(u, v, q, x, y), fill: SILVER.light });
  else if (reach > -most) {
    const mid = Math.atan2(b, a) + Math.PI;
    const half = Math.PI - Math.acos(reach / most);
    let d = '';
    for (let i = 0; i <= 32; i++) {
      const w = mid + half * (i / 16 - 1);
      d += `${i ? 'L' : 'M'}${at(x + (u[0] * Math.cos(w) + v[0] * Math.sin(w)) * q)} ${at(y + (u[1] * Math.cos(w) + v[1] * Math.sin(w)) * q)}`;
    }
    shapes.push({ d: `${d}Z`, fill: SILVER.light });
  }
  shapes.push({ d: ring(u, v, r * 0.8, x, y), stroke: SILVER.line, width: Math.max(0.8, r * 0.022) });
  return { shapes, face: { side: near > 0 ? 0 : 1, matrix: [q * near * u[0], q * near * u[1], q * v[0], q * v[1], x, y] } };
}

const DASHES = [[-0.34, 0.05, 1], [0.42, 0.62, 0.72], [-0.7, 1.12, 0.5], [0.1, 1.5, 0.9]]; // across, along and how long, in coins
/* Everything round the coin, by where it stands: its middle on the floor at 0, 0, the floor r below. Where the coin is
   (y, and how it is squashed), its shadow, the lines it leaves in the air (lines), those of its landing (dust), and the glint. */
export function around(o, from, r, rise) {
  const y = -rise * o.up - r * 0.5 * o.hop + r * 0.07 * o.dip;
  const high = Math.min(1, -y / r);
  const p = pose(o.turned, o.lean, from);
  const wide = Math.hypot(p.u[0], p.v[0]) * r * (1 - 0.45 * high) + r * 0.09;
  const out = { y, pose: p, squash: o.squash, shadow: { rx: Math.max(0, wide * 0.86), ry: r * 0.085, y: r * 1.05, opacity: clamp(1 - 0.95 * high) }, lines: [], dust: [], glint: null };
  if (o.air) {
    const fast = Math.abs(o.speed) ** 0.7;
    const gone = 5.2 * (1 - o.speed * o.speed);
    for (const [a, b, l] of DASHES) {
      const s = (((b + gone) % 1.9) + 1.9) % 1.9;
      const top = y + r * (o.speed > 0 ? 0.6 + s : -0.4 - (1.9 - s) * 0.75);
      const opacity = Math.sin((s / 1.9) * Math.PI) * Math.min(1, fast * 1.5) * Math.min(1, o.air * 9) * 0.85;
      if (opacity > 0.03 && top > -rise - r * 1.35) out.lines.push({ from: [a * r, top], to: [a * r, top + r * 0.62 * l * fast], opacity });
    }
  }
  if (o.hit >= 0 && o.hit < 0.22) {
    const u = o.hit / 0.22;
    const i = r * (0.5 + 0.55 * (1 - (1 - u) ** 3));
    for (const f of [-1, 1]) {
      for (const [q, l] of [[8, 0.3], [38, 0.22]]) {
        const j = i + r * l * (1 - u * 0.8);
        const [c, s] = [Math.cos(q * RAD) * f, -Math.sin(q * RAD)];
        out.dust.push({ from: [c * i, r + s * i], to: [c * j, r + s * j], opacity: 1 - u * u });
      }
    }
  }
  if (o.glint > 0) {
    const z = r * 0.56 * o.glint;
    const k = z * 0.096;
    const [cx, cy, w] = [-r * 0.86, y - r * 0.74, (1 - o.glint) * 0.7];
    const pt = (a, b) => `${at(cx + a * Math.cos(w) - b * Math.sin(w))} ${at(cy + a * Math.sin(w) + b * Math.cos(w))}`;
    out.glint = `M${pt(0, -z)}Q${pt(k, -k)} ${pt(z, 0)}Q${pt(k, k)} ${pt(0, z)}Q${pt(-k, k)} ${pt(-z, 0)}Q${pt(-k, -k)} ${pt(0, -z)}Z`;
  }
  return out;
}
