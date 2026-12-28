/* The light on the ground every page lies on, and how it moves (Francisco, 28 December 2026, of a recording of another app's
   background as it thinks: "I like this background animation for the app. Use as inspiration, mock here first?"; then, of the mock,
   "Your suggestion verbatin: My proposal is Court, calm on Home, livelier while a match is on, and still with Reduce Motion", and
   "Ensure this exists on the website too").

   A wash of light falls from the top of the page and is gone a little over half way down, where its edge hangs in waves. A fainter
   one rises from the foot: the echo, as the fine lines have theirs (ground.js). The top's drifts to the left and the foot's to the
   right, and each changes colour along its length, lime to green and back (Court: the app's own colours and no others), so the
   light at any one place slowly changes colour and its edge rises and falls. Inside the top's, a third, faint and in patches, drifts
   the other way, so the edge never keeps one shape.

   Each is a picture, every point of it worked out here: PERIOD screens long and then the same again, so that it can drift for ever,
   and drawn one screen longer than that, so that one picture always covers the screen (tools/wash.mjs writes them as PNGs, for the
   app and for the website). Nothing here moves: whoever shows a picture slides it (src/ui/ground.js, web/site/style.css).

   Two things are true of the pictures by the way they are made, and are held by test/wash.test.mjs:
   - Above APART of the screen's height the top's wash is the same all the way along but for its colour, and the patches are not
     there at all; the foot's is so everywhere. So where a page's own edge is drawn over what scrolls under it (Fade), the wash there
     is a row of colours under one fall of light, which is drawn at once, with no picture to wait for.
   - A word that explains reads on it at 4.5:1 wherever it is at its strongest, in light and dark, on the ground and on a panel
     (src/ui/theme.js). The mock's dark wash was three times too bright for that, so the dark one is as deep as today's lights were. */

export const PERIOD = 4; // screens along before a picture is the same again
export const LONG = PERIOD + 1; // screens a picture is drawn for
export const APART = 0.22; // of the screen's height: above it the top's wash is one fall of light, whatever is along it
const BLENDS = 0.4; // by here the waves have all their say

// the top's wash: where its edge hangs, of the screen's height, and the waves along it: [how many in a picture, how high, where it starts]
export const HEM = 0.57;
const WAVES = [[3, 0.045, 0.0], [5, 0.03, 0.3], [13, 0.016, 0.7]];
const ROUGH = 0.05; // and how far it wanders besides
const FALL = 1.75; // how the light falls away towards its edge
// the patches inside it: their own edge and waves, and how strong they are at most
const PATCH = { hem: 0.6, waves: [[2, 0.05, 0.15], [7, 0.028, 0.55], [11, 0.014, 0.1]], most: 0.5, fall: 1.1 };
// the foot's: how far up it comes, how it falls away, and how strong it is beside the top's
export const ECHO = { hem: 0.26, fall: 1.9 };
// colours passed along one picture: each of a look's colours, this many times
export const CYCLES = 2;

/* How each picture lies on the screen: from `top` of its height, `tall` of it; which way it drifts, and how long one PERIOD takes
   while the app is calm, in seconds. LIVELY: how many times faster while a match is on. REST: where each stands when nothing
   moves (Reduce Motion, a photograph), of its PERIOD. */
export const PARTS = {
  top: { top: 0, tall: 0.74, left: true, seconds: 80, rest: 0.12 },
  patches: { top: APART, tall: 0.74 - APART, left: false, seconds: 130, rest: 0.4 },
  foot: { top: 0.66, tall: 0.34, left: false, seconds: 100, rest: 0.3 },
};
export const LIVELY = 2.6;

/* The colours, as the ground is where the wash is at its strongest: what a page's own ground and a wash's colour make together
   there. Court: lime to green and back. Each is as strong as a word that explains can lie on (the header's second rule): in light
   the lime is the mock's own and the greens paler than it had them; in dark all six are far deeper. */
export const LOOKS = {
  light: { ground: '#F7F7F3', colours: ['#E0F575', '#D6F3AA', '#D3F1D5', '#D5EFE2', '#D0F1D7', '#D5F58D'], foot: 0.55, veil: 0 },
  dark: { ground: '#0F1512', colours: ['#2B351B', '#22371C', '#173928', '#133831', '#163928', '#26371C'], foot: 0.6, veil: 0.12 },
};

const TAU = 2 * Math.PI;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

// a number from 0 to 1 for a place on a grid, the same every time
function grain(seed, x, y) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
// soft noise over a grid `cells` wide that comes round again, and as deep as it is asked
function soft(seed, x, y, cells) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const at = (i, j) => grain(seed, ((x0 + i) % cells + cells) % cells, y0 + j);
  return (at(0, 0) * (1 - sx) + at(1, 0) * sx) * (1 - sy) + (at(0, 1) * (1 - sx) + at(1, 1) * sx) * sy;
}
// clouds: three sizes of it, the largest three to a screen
const cloud = (seed, u, v) => (soft(seed, u * 12, v * 2.6, 12) * 4 + soft(seed + 7, u * 24, v * 5.2, 24) * 2 + soft(seed + 13, u * 48, v * 10.4, 48)) / 7;
const waves = (list, u) => list.reduce((sum, [n, high, from]) => sum + high * Math.sin(TAU * (n * u + from)), 0);

// where the top's edge hangs at u along a picture (0 to 1 is one PERIOD)
export const hemAt = (u) => HEM + waves(WAVES, u) + ROUGH * (soft(3, u * 16, 0, 16) - 0.5);

/* The top's wash at u along its picture and v down the screen (both of the screen's own measure: v is 1 at its foot): how strong
   (0 to 1), and where along the colours (cycles: a whole number is the first colour). veil: how much of a haze lies evenly inside
   its edge, which shows the edge on a dark ground. */
export function topAt(u, v, veil = 0) {
  const low = smooth(APART, BLENDS, v);
  const hem = HEM + low * (hemAt(u) - HEM);
  const fall = clamp(1 - v / hem) ** FALL;
  const within = smooth(hem + 0.014, hem - 0.014, v);
  return { a: fall * (1 - veil) + veil * within, s: CYCLES * u + low * 0.2 * (cloud(1, u, v) - 0.5) };
}
/* The same above APART, where it is the same all the way along: how strong v down the screen. */
export const topFall = (v, veil = 0) => (clamp(1 - v / HEM) ** FALL) * (1 - veil) + veil * smooth(HEM + 0.014, HEM - 0.014, v);

// the patches inside it
export function patchesAt(u, v) {
  const c = cloud(2, u, v);
  const hem = PATCH.hem + waves(PATCH.waves, u);
  return { a: PATCH.most * smooth(APART, APART + 0.16, v) * (clamp(1 - v / hem) ** PATCH.fall) * smooth(0.34, 0.72, c), s: CYCLES * u + 0.37 + 0.25 * (c - 0.5) };
}

// the foot's: the same all the way along but for its colour, which is half a turn from the top's
export const footFall = (v) => clamp(1 - (1 - v) / ECHO.hem) ** ECHO.fall;
export const footAt = (u, v) => ({ a: footFall(v), s: CYCLES * u + 0.5 });

/* A look's colour at s along its colours: from each to the next in a straight line, and round again. [r, g, b] */
export function colourAt(look, s) {
  const list = LOOKS[look].colours;
  const at = (((s % 1) + 1) % 1) * list.length;
  const i = Math.floor(at) % list.length;
  const [a, b] = [hex(list[i]), hex(list[(i + 1) % list.length])];
  return a.map((x, n) => x + (b[n] - x) * (at - Math.floor(at)));
}

/* The colours along a picture for whoever draws them as a row instead (a Fade, the website without its pictures): [[how far along,
   0 to 1, '#RRGGBB'], …] over the picture's whole LONG, from its start to its end, for the top's (turned 0) or the foot's (0.5). */
export function coloursAlong(look, turned = 0) {
  const n = LOOKS[look].colours.length;
  const along = (x) => (CYCLES * x * LONG) / PERIOD + turned; // cycles of the colours at x of the picture
  const name = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  const out = [[0, name(colourAt(look, along(0)))]];
  for (let k = Math.floor(along(0) * n + 1e-9) + 1; k / n < along(1) - 1e-9; k++) out.push([(((k / n) - turned) * PERIOD) / CYCLES / LONG, name(colourAt(look, k / n))]);
  out.push([1, name(colourAt(look, along(1)))]);
  return out;
}

/* A picture's points: part is 'top', 'patches' or 'foot'; x and y from 0 to 1 across what it is drawn for (LONG screens along, and
   its own `tall` of the screen's height). [r, g, b, a], a from 0 to 1: the colour is the ground's at its strongest, never mixed
   with what is behind. */
export function pointOf(look, part, x, y) {
  const set = LOOKS[look];
  const u = (x * LONG) / PERIOD;
  const v = PARTS[part].top + y * PARTS[part].tall;
  const at = part === 'top' ? topAt(u, v, set.veil) : part === 'patches' ? patchesAt(u, v) : footAt(u, v);
  const a = part === 'foot' ? at.a * set.foot : at.a;
  return [...colourAt(look, at.s), clamp(a)];
}
// how large each picture is drawn, in its own points: soft enough that four of these to a point of the screen is plenty
export const SIZES = { top: [1024, 320], patches: [1024, 224], foot: [1024, 144] };
