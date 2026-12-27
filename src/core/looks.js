/* A reel's colours (Francisco, 26 December 2026: "add colour options like the tennis broker"). One is chosen, and all the rest
   comes of it: your side wears it, the other stays white, and the ground and its lights are of the same family. Lime is
   Umpire's own and exactly as it was. Pride is the flag's six colours, running across the picture wherever your side is. Any
   Colour is a hue, at a lightness where any of them reads. There is no Chalk here, as The Tennis Broker has: beside the white
   of the other side it could not be told apart.

     lookOf(id, hue)  { id, accent, rgb, stripes (Pride's, else null), flat, dim, lights: [[rgb, how strong], …] }: the top
                      right corner's, the foot's on the left, and the foot's on the right (studio/draw.js) */
export const COLOURS = [
  { id: 'lime', name: 'Lime', hex: '#D7F24A' },
  { id: 'mint', name: 'Mint', hex: '#3DDBB4' },
  { id: 'sky', name: 'Sky', hex: '#5AC8FA' },
  { id: 'rose', name: 'Rose', hex: '#FF7DB5' },
  { id: 'coral', name: 'Coral', hex: '#FF8A78' },
  { id: 'amber', name: 'Amber', hex: '#FFB930' },
  { id: 'any', name: 'Any Colour' },
];
/* Pride, not on offer for now (Francisco, the same day: "remove the pride colour style as an option. We'll revisit later as it
   doesn't look great just now"): back among the colours, it is all still drawn. */
export const PRIDE = { id: 'pride', name: 'Pride', stripes: ['#FF6B6F', '#FFA938', '#FFE14D', '#4CE08E', '#6DB2FF', '#C495FF'] };
export const colourOf = (id) => (COLOURS.some((c) => c.id === id) ? id : 'lime');
export const USUAL_HUE = 300;
export const LIME = {
  id: 'lime', accent: '#D7F24A', rgb: '215,242,74', stripes: null, flat: '#0F1512', dim: '#A3AEA7',
  lights: [['215,242,74', 0.3], ['58,132,97', 0.62], ['215,242,74', 0.16]],
};

/* ---------- colour, as it is seen (OKLCH, Björn Ottosson's) ---------- */

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const linear = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const gamma = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
export function hueOf(hex) {
  const [r, g, b] = (Array.isArray(hex) ? hex : rgbOf(hex)).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const h = (Math.atan2(0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s) * 180) / Math.PI;
  return (h + 360) % 360;
}
// How light a colour is, 0 to 1: a grey as light has it the same.
export function lightnessOf(c) {
  const [r, g, b] = (Array.isArray(c) ? c : rgbOf(c)).map(linear);
  return 0.2104542553 * Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) + 0.793617785 * Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) - 0.0040720468 * Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
}
function mixed(l, c, h) {
  const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
}
const shown = (rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);
// A lightness, a strength and a hue as #RRGGBB, as strong as a screen can show it.
export function colour(l, c, h) {
  let rgb;
  for (let k = c; ; k -= 0.005) { rgb = mixed(l, Math.max(0, k), h); if (k <= 0 || shown(rgb)) break; }
  return `#${rgb.map((v) => Math.round(255 * gamma(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}
// How far two colours are apart in light, 1 to 21 (WCAG): small words need 4.5.
export function contrast(a, b) {
  const [x, y] = [a, b].map((c) => { const [r, g, bl] = (Array.isArray(c) ? c : rgbOf(c)).map(linear); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; }).sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/* ---------- the looks ---------- */

// As light as a hue can be and still be a colour: a violet is deeper for it than a yellow.
export function anyColour(hue) {
  let l = 0.83;
  while (l > 0.7 && !shown(mixed(l, 0.125, hue))) l -= 0.01;
  return colour(l, 0.14, hue);
}
const said = (hex) => rgbOf(hex).join(',');
function from(id, accent) {
  const h = hueOf(accent);
  // the light at the foot is the next colour along: warm ones towards red, cool ones towards blue
  const next = (h < 105 || h > 320 ? h - 26 : h + 30 + 360) % 360;
  return {
    id, accent, rgb: said(accent), stripes: null, flat: colour(0.185, 0.013, h), dim: colour(0.74, 0.016, h),
    lights: [[said(accent), 0.27], [said(colour(0.5, 0.11, next)), 0.62], [said(accent), 0.15]],
  };
}
const made = new Map();
export function lookOf(id, hue = USUAL_HUE) {
  const one = id === PRIDE.id ? PRIDE : COLOURS.find((c) => c.id === id);
  if (!one || id === 'lime') return LIME;
  const key = id === 'any' ? `any ${Math.round(hue)}` : id;
  if (!made.has(key)) {
    made.set(key, one.stripes
      ? { id, accent: one.stripes[2], rgb: said(one.stripes[2]), stripes: one.stripes, flat: colour(0.185, 0.016, 285), dim: colour(0.75, 0.016, 285), lights: [[said(one.stripes[0]), 0.26], [said(colour(0.48, 0.13, 275)), 0.62], [said(one.stripes[3]), 0.13]] }
      : from(id, id === 'any' ? anyColour(Math.round(hue)) : one.hex));
  }
  return made.get(key);
}

/* ---------- a photograph in a look ---------- */

/* A look's colour from black to white, a step for each grey, [r, g, b]: as light as that grey is, so a photograph printed in it keeps
   every light and shadow it has. Its shadows are in the deeper colour at the foot of the look's own ground and its lights in the look's:
   a yellow is mud where it is dark, and lime's shadows are a court's green. Pride has no one colour, and leaves a photograph its own. */
const STRONG = 0.09;
const inks = new Map();
export function inkOf(look) {
  if (look.stripes) return null;
  if (!inks.has(look.accent)) {
    const [h, deep] = [hueOf(look.accent), hueOf(look.lights[1][0].split(',').map(Number))];
    const on = ((h - deep + 540) % 360) - 180; // the short way round
    if (inks.size > 8) inks.clear(); // a hue slid along makes one after another
    inks.set(look.accent, Array.from({ length: 256 }, (_, v) => { const l = lightnessOf([v, v, v]); return rgbOf(colour(l, STRONG, (deep + on * l * l + 360) % 360)); }));
  }
  return inks.get(look.accent);
}
