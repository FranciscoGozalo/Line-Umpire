/* A photograph behind a reel (src/core/photographs.js), in three things and no more: the photograph, in the reel's colour (Francisco,
   27 December 2026: "The background, i would like its colour to follow the selected one"), one even layer over the whole of it (out of
   focus, and shaded in the reel's own dark), then the words. The layer is the same at every point and at every moment: nothing under the
   words that isn't beside them. */
import { contrast, inkOf } from '../src/core/looks.js';

const SIZE = { w: 540, h: 960 }; // half the reel's: all a photograph out of focus needs
const BLUR = 3; // half a box, three times over
const WHITE = 172; // the most that is left of white in a photograph before the shade
const LEAST = 0.24; // and the least shade there is
// the small grey words are lighter over a photograph than on the plain ground
export const OVER = { dim: '#D3DAD5', soft: 'rgba(255,255,255,0.8)' };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Out of focus, and its highlights brought down, as a photographer would, to just over what the photograph is mostly made of: a lamp or
// a white line then doesn't decide how dark the rest of it has to be. pixels: rgba, changed in place. Answers its lightest point, 0 to 255.
export function soften(pixels, w = SIZE.w, h = SIZE.h) {
  let a = Float32Array.from(pixels);
  let b = new Float32Array(a.length);
  const n = 2 * BLUR + 1;
  for (let time = 0; time < 3; time++) for (const [step, len, line, lines] of [[4, w, w * 4, h], [w * 4, h, 4, w]]) {
    for (let l = 0; l < lines; l++) for (let c = 0; c < 3; c++) {
      const at = (i) => l * line + (i < 0 ? 0 : i >= len ? len - 1 : i) * step + c;
      let sum = 0;
      for (let j = -BLUR; j <= BLUR; j++) sum += a[at(j)];
      for (let i = 0; i < len; i++) { b[at(i)] = sum / n; sum += a[at(i + BLUR + 1)] - a[at(i - BLUR)]; }
    }
    [a, b] = [b, a];
  }
  const count = new Uint32Array(256);
  for (let i = 0; i < a.length; i += 4) count[Math.round(Math.max(a[i], a[i + 1], a[i + 2]))]++;
  let [few, mostly] = [0, 255];
  while (mostly > 0 && few < w * h * 0.03) few += count[mostly--];
  const top = Math.max(100, Math.min(WHITE, mostly * 1.12));
  const knee = top * 0.64;
  let light = 0;
  for (let i = 0; i < a.length; i += 4) for (let c = 0; c < 3; c++) {
    const v = a[i + c];
    pixels[i + c] = v > knee ? knee + (top - knee) * Math.tanh((v - knee) / (top - knee)) : v;
    light = Math.max(light, pixels[i + c]);
  }
  return light;
}
// pixels: rgba, as soften left them. Answers them printed in a look's colour (looks.js inkOf), and the lightest there is among them, [r, g, b].
export function inColour(pixels, light, look) {
  const ink = inkOf(look);
  const top = Math.ceil(light);
  if (!ink) return { pixels, light: [top, top, top] };
  const out = new Uint8ClampedArray(pixels.length);
  for (let i = 0; i < pixels.length; i += 4) {
    const c = ink[Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2])];
    out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255;
  }
  return { pixels: out, light: ink[top] };
}
// How much of the reel's dark the layer has: one figure for the whole photograph, enough for its lightest point to hold the smallest
// words of a look at 4.5 to 1.
export function shadeOf(light, look) {
  const inks = [OVER.dim, ...(look.stripes || [look.accent])].map(rgb);
  const dark = rgb(look.flat);
  let shade = LEAST;
  while (shade < 1 && inks.some((ink) => contrast(ink, light.map((v, i) => v + (dark[i] - v) * shade)) < 4.6)) shade += 0.01;
  return shade;
}

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const here = new Map(); // id → { soft (its pixels), light } once it can be drawn, null while it is on its way or if it can't be
const coming = new Map();
export function take(id, data) {
  if (!coming.has(id)) {
    here.set(id, null);
    coming.set(id, (async () => {
      const image = new Image();
      image.src = `data:image/jpeg;base64,${data}`;
      await image.decode();
      const g = canvas(SIZE.w, SIZE.h).getContext('2d', { willReadFrequently: true });
      g.drawImage(image, 0, 0, SIZE.w, SIZE.h);
      const all = g.getImageData(0, 0, SIZE.w, SIZE.h);
      const light = soften(all.data);
      here.set(id, { soft: all.data, light });
    })().catch(() => { here.delete(id); })); // the reel then stands on its own ground
  }
  return coming.get(id);
}
export const waits = (id) => !!id && here.has(id) && !here.get(id);
export const arrived = (id) => (id && coming.get(id)) || Promise.resolve();

// The photograph under its layer, at the reel's size, in a look: made once for each. null where there is none.
let laid = { of: null, canvas: null };
export function under(id, look, w, h) {
  const one = id && here.get(id);
  if (!one) return null;
  const of = `${id} ${look.id} ${look.accent}`;
  if (laid.of !== of) {
    const c = laid.canvas || canvas(w, h);
    const g = c.getContext('2d');
    const print = inColour(one.soft, one.light, look);
    const small = canvas(SIZE.w, SIZE.h);
    small.getContext('2d').putImageData(new ImageData(print.pixels, SIZE.w, SIZE.h), 0, 0);
    g.globalAlpha = 1;
    g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, w, h);
    g.globalAlpha = shadeOf(print.light, look);
    g.fillStyle = look.flat;
    g.fillRect(0, 0, w, h);
    laid = { of, canvas: c };
  }
  return laid.canvas;
}
