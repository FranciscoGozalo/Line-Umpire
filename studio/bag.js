/* The tennis bag with its patches (src/core/bag.js says what is on it): a photograph, dyed in a look's colours with every fold, grain and light it
   has, and the patches sewn on it in the same light (Francisco, 1 January 2027: "Bag is not real, gemini, allow the user to select different colours
   like the reels does"). One that is new is sewn on stitch by stitch, in the order a machine would. One lies under the zips' pulls, which hang over it
   and throw their shadow on it ("You can fit one underneath the zipper and layer the zip on top of it").

     brought(id, data)          one of its pictures (src/studio/bagged.js): photo, where (red: its leather, blue: the zips' pulls, green: the shadow they throw),
                                and patches (all of them, small, as tools/patches.mjs draws them)
                                and the ball's two for a film of it (src/studio/ball.js, studio/ball.js)
     waitsBag(film), broughtBag(film)   whether one is still on its way, and once none is
     drawBag(canvas, content, soon)  as it is once everything is sewn on; answers whether it is as fine as it gets, which with soon it may not be yet: one
                                patch shown close is sewn as large as it is there, a second or so on an old iPhone
     sewing(canvas, content)    the same with its new patch still to be sewn, there to see at once; answers begin(), which works its stitches out (a
                                second or more on an old iPhone), and answers (ms) → whether it is done */
import { PATCHES } from './patches.js';
import { sew, sewn } from './stitch.js';
import { C, icon, lines, sizeFor, wear, font } from './draw.js';
import { colour, hueOf, lightnessOf } from '../src/core/looks.js';
import { PHOTO } from '../src/core/bag.js';
import { ACROSS, CELL, ORDER } from './sheet.js';

export const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ---------- its pictures ---------- */

export const here = new Map(); // id → the picture, once it can be drawn
const coming = new Map();
const THREE = ['photo', 'where', 'patches'];
const all = (film) => (film ? [...THREE, 'ball', 'grass'] : THREE);
export function brought(id, data) {
  if (coming.has(id)) return;
  const image = new Image();
  image.src = `data:image/webp;base64,${data}`;
  // a browser with a lot on can refuse to decode one ahead of time, and still draw it
  const loaded = () => new Promise((ok, no) => { if (image.complete) { if (image.naturalWidth) ok(); else no(new Error('empty')); } else { image.onload = ok; image.onerror = no; } });
  coming.set(id, image.decode().catch(loaded).then(() => { here.set(id, image); }));
  coming.get(id).catch(() => coming.delete(id));
}
export const waitsBag = (film) => all(film).some((id) => !here.has(id));
export const broughtBag = (film) => Promise.all(all(film).map((id) => coming.get(id)));

// One patch, ready sewn: cut from the sheet of them, or as large as is asked, sewn there and then.
const works = new Map();
export const workOf = (id) => { if (!works.has(id)) works.set(id, sewn(PATCHES[id])); return works.get(id); };
const small = new Map();
function ready(id) {
  if (!small.has(id)) {
    const i = ORDER.indexOf(id);
    const c = canvasOf(CELL, CELL);
    c.getContext('2d').drawImage(here.get('patches'), (i % ACROSS) * CELL, Math.floor(i / ACROSS) * CELL, CELL, CELL, 0, 0, CELL, CELL);
    small.set(id, c);
  }
  return small.get(id);
}
/* the same with its colours gone, and no brighter than the leather round it: of a picture that is close on one patch, that one alone has its colours */
const ash = new Map();
function greyed(id) {
  if (!ash.has(id)) {
    const c = canvasOf(CELL, CELL);
    const g = c.getContext('2d');
    g.drawImage(ready(id), 0, 0);
    const p = g.getImageData(0, 0, CELL, CELL);
    const d = p.data;
    for (let o = 0; o < d.length; o += 4) { const v = (0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2]) * 0.41 + 34; d[o] = v * 0.95; d[o + 1] = v * 1.03; d[o + 2] = v; }
    g.putImageData(p, 0, 0);
    ash.set(id, c);
  }
  return ash.get(id);
}
let fine = { id: null }; // the one shown close, as large as it is there, kept while the bag's colour or the picture's shape is changed
const FINE = 480;
export function large(id, size) {
  const c = canvasOf(size, size);
  sew(c.getContext('2d'), size, workOf(id));
  return c;
}

/* ---------- the leather, dyed ---------- */

/* The body in the look's deep shade and the zips' pulls in its bright one. Every step from black to white has its own colour, as light as the
   photograph is there, so the grain, the folds and the sun stay as they were. */
const linear = Float32Array.from({ length: 256 }, (_, v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
const greys = Uint8Array.from({ length: 4096 }, (_, n) => { const y = n / 4095; return Math.round(255 * (y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055)); });
const steps = Array.from({ length: 256 }, (_, v) => lightnessOf([v, v, v]));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const apart = (a, b) => rgb(a).reduce((n, v, i) => n + (v - rgb(b)[i]) ** 2, 0);
// how strong a colour is, found by making it again
function strengthOf(hex) {
  const [l, h] = [lightnessOf(hex), hueOf(hex)];
  let c = 0.24;
  while (c > 0.02 && apart(colour(l, c, h), hex) > apart(colour(l, c - 0.01, h), hex)) c -= 0.01;
  return c;
}
const dyes = new Map();
function dyeOf(look) {
  if (!dyes.has(look.accent)) {
    if (dyes.size > 24) dyes.clear(); // a hue slid along makes one after another
    const deep = hueOf(look.lights[1][0].split(',').map(Number));
    const [hue, bright, strong] = [hueOf(look.accent), lightnessOf(look.accent), strengthOf(look.accent)];
    const ink = (make) => Uint8Array.from(steps.flatMap((l) => rgb(make(l))));
    dyes.set(look.accent, [
      ink((l) => { const to = l * 0.95; return colour(to, 0.092 * clamp((0.9 - to) / 0.36, 0.14, 1) * clamp(to / 0.26, 0.4, 1), deep); }),
      ink((l) => { const to = clamp((l / 0.925) * bright, 0, 0.99); return colour(to, strong * clamp(to / bright, 0.3, 1), hue); }),
    ]);
  }
  return dyes.get(look.accent);
}

const LEATHER = { y: 580, h: 430 }; // what of the photograph `where` is of
const ZIP = { x: 236, y: 672, w: 96, h: 122 }; // what of it the pulls and their shadow are in
const SHADE = 0.58; // how dark that shadow is on a patch
let read = { of: null };
// The photograph at a size, and which of its points are leather: read once for each view, as only the colour changes after.
function partsOf(w, h, view) {
  const of = [w, h, view.x, view.y, view.w].join();
  if (read.of !== of) {
    const k = w / view.w;
    const at = (image, y, tall) => {
      const g = canvasOf(w, h).getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      g.drawImage(image, -view.x * k, (y - view.y) * k, PHOTO.w * k, tall * k);
      return g.getImageData(0, 0, w, h);
    };
    const plain = at(here.get('photo'), 0, PHOTO.h);
    const where = at(here.get('where'), LEATHER.y, LEATHER.h).data;
    const d = plain.data;
    const points = [];
    for (let o = 0; o < d.length; o += 4) if (where[o] + where[o + 2] > 6) points.push(o);
    const grey = Uint8Array.from(points, (o) => greys[Math.round((0.2126 * linear[d[o]] + 0.7152 * linear[d[o + 1]] + 0.0722 * linear[d[o + 2]]) * 4095)]);
    read = { of, plain, where, points: Uint32Array.from(points), grey, zip: zipOf(where, w, h, view) };
  }
  return read;
}
// what is left of a part of `where` once the picture's own noise is out of it
const clean = (v) => Math.max(0, Math.min(255, ((v - 48) * 255) / 160));
// Where the zips' pulls are in a view: { x, y, w, h, shadow, pulls }, the pulls drawn once the bag has its colour; null where they aren't in it.
function zipOf(where, w, h, view) {
  const k = w / view.w;
  const [x, y] = [Math.max(0, Math.round((ZIP.x - view.x) * k)), Math.max(0, Math.round((ZIP.y - view.y) * k))];
  const box = { x, y, w: Math.min(w, Math.round((ZIP.x + ZIP.w - view.x) * k)) - x, h: Math.min(h, Math.round((ZIP.y + ZIP.h - view.y) * k)) - y };
  if (box.w < 2 || box.h < 2) return null;
  const shadow = canvasOf(box.w, box.h);
  const g = shadow.getContext('2d');
  const out = g.createImageData(box.w, box.h);
  for (let v = 0; v < box.h; v++) for (let u = 0; u < box.w; u++) {
    const o = (v * box.w + u) * 4;
    out.data[o] = 8; out.data[o + 1] = 10; out.data[o + 2] = 16;
    out.data[o + 3] = clean(where[((y + v) * w + x + u) * 4 + 1]) * SHADE;
  }
  g.putImageData(out, 0, 0);
  return { ...box, shadow, pulls: canvasOf(box.w, box.h) };
}
function photograph(g, w, h, view, look) {
  const { plain, where, points, grey, zip } = partsOf(w, h, view);
  const [body, pulls] = dyeOf(look);
  const out = new ImageData(new Uint8ClampedArray(plain.data), w, h);
  const d = out.data;
  for (let n = 0; n < points.length; n++) {
    const o = points[n];
    const v = grey[n] * 3;
    const [x, z] = [where[o], where[o + 2]];
    const all = Math.max(255, x + z);
    for (let i = 0; i < 3; i++) d[o + i] = (d[o + i] * (all - x - z) + body[v + i] * x + pulls[v + i] * z) / all;
  }
  g.putImageData(out, 0, 0);
  if (!zip) return;
  const q = zip.pulls.getContext('2d');
  const on = q.createImageData(zip.w, zip.h);
  for (let v = 0; v < zip.h; v++) for (let u = 0; u < zip.w; u++) {
    const [o, i] = [(v * zip.w + u) * 4, ((zip.y + v) * w + zip.x + u) * 4];
    on.data[o] = d[i]; on.data[o + 1] = d[i + 1]; on.data[o + 2] = d[i + 2]; on.data[o + 3] = clean(where[i + 2]);
  }
  q.putImageData(on, 0, 0);
}

/* ---------- a patch on it ---------- */

// The sun is high and to the left: the leather is brightest along the top of the bag, and turns under towards the grass.
function light(g, { x, y }, k, n) {
  const down = g.createLinearGradient(0, (660 - y) * k, 0, (985 - y) * k);
  for (const [s, a] of [[0, 0.02], [0.45, 0.08], [0.68, 0.13], [0.86, 0.22], [1, 0.42]]) down.addColorStop(s, `rgba(10,12,18,${a})`);
  g.fillStyle = down;
  g.fillRect(0, 0, n, n);
  const sun = g.createLinearGradient((40 - x) * k, (640 - y) * k, (330 - x) * k, (850 - y) * k);
  sun.addColorStop(0, 'rgba(255,248,226,.09)');
  sun.addColorStop(1, 'rgba(255,248,226,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, n, n);
}
const sheets = new Map(); // one to work on for each size, used again
/* art: the patch, as it is or as far as it has been sewn; at: [across, down, how wide, degrees]; shadow: under it, left out where it is there
   already. Answers the square of the canvas it is in. */
function patchOn(g, view, k, art, [x, y, wide, turn], shadow = true) {
  const n = Math.ceil(wide * 1.16 * k);
  const box = { x: Math.round((x - view.x) * k - n / 2), y: Math.round((y - view.y) * k - n / 2), n };
  if (!sheets.has(n)) { if (sheets.size > 12) sheets.clear(); sheets.set(n, canvasOf(n, n)); }
  const t = sheets.get(n);
  const q = t.getContext('2d');
  q.globalCompositeOperation = 'source-over';
  q.clearRect(0, 0, n, n);
  q.imageSmoothingQuality = 'high';
  q.save();
  q.translate((x - view.x) * k - box.x, (y - view.y) * k - box.y);
  q.rotate((turn * Math.PI) / 180);
  q.scale(1, 0.975); // the bag leans away a little
  q.drawImage(art, (-wide * k) / 2, (-wide * k) / 2, wide * k, wide * k);
  q.restore();
  q.globalCompositeOperation = 'source-atop';
  light(q, { x: view.x + box.x / k, y: view.y + box.y / k }, k, n);
  const { zip } = read;
  const hung = zip && box.x < zip.x + zip.w && zip.x < box.x + n && box.y < zip.y + zip.h && zip.y < box.y + n;
  if (hung) q.drawImage(zip.shadow, zip.x - box.x, zip.y - box.y);
  if (shadow) {
    g.save();
    for (const [sx, sy, blur, a] of [[1.2, 2.8, 6, 0.55], [1, 2.3, 1.2, 0.78]]) {
      g.shadowColor = `rgba(4,6,12,${a})`;
      g.shadowOffsetX = sx * k;
      g.shadowOffsetY = sy * k;
      g.shadowBlur = blur * k;
      g.drawImage(t, box.x, box.y);
    }
    g.restore();
  }
  g.drawImage(t, box.x, box.y);
  if (hung) { // over the patch, and no further than it: what is round it is there already
    g.save();
    g.globalAlpha = 1;
    g.beginPath(); g.rect(box.x, box.y, n, n); g.clip();
    g.drawImage(zip.pulls, zip.x, zip.y);
    g.restore();
  }
  return box;
}

/* ---------- the whole of it ---------- */

const WIDE = { room: 1180, near: 1060, story: 1080, post: 1080, sticker: 1080 };
function blank(canvas, { scene, view, tall }) {
  const w = WIDE[scene];
  const h = tall || Math.round((w * view.h) / view.w);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  return { g, w, h };
}
function bare(canvas, content) {
  const { g, w, h } = blank(canvas, content);
  photograph(g, w, h, content.view, content.look);
  for (const { id, at } of content.on) patchOn(g, content.view, w / content.view.w, content.shown ? greyed(id) : ready(id), at);
  return { g, w, h };
}

// A shade from one height to another, for words to be read on.
function shade(g, w, from, to, most, fall) {
  const d = g.createLinearGradient(0, from, 0, to);
  for (let i = 0; i <= 8; i++) d.addColorStop(i / 8, `rgba(9,28,20,${most * (1 - i / 8) ** fall})`);
  g.fillStyle = d;
  g.fillRect(0, Math.min(from, to), w, Math.abs(to - from));
}
/* The patch's name, what it is for, since whoever sees it may never have heard of it (Francisco, 1 January 2027: "shouldn't the post or story explain
   what the patch means?"), the match, and whose picture it is. */
function words(g, w, h, { scene, name, means, line, foot, look }) {
  const story = scene === 'story';
  const room = w - 140;
  wear(g, look, null);
  g.textBaseline = 'alphabetic';
  g.textAlign = 'center';
  // each as large as one line of it can be, and broken only where it still wouldn't fit
  const part = (text, most, least, across, rows) => { if (!text) return { rows: [], size: 0, tall: 0 }; const size = sizeFor(g, text, across, most, least); font(g, size, 600); return { rows: lines(g, text, across, rows), size, tall: Math.round(size * 1.28) }; };
  const why = part(means, story ? 52 : 44, story ? 44 : 38, room, 2);
  const match = part(line, story ? 40 : 34, story ? 34 : 29, room, 3);
  // down from the name to the last of them
  const under = story ? [82, 66] : [64, 54];
  const deep = under[0] + (why.rows.length - 1) * why.tall + (match.rows.length ? under[1] + (match.rows.length - 1) * match.tall : 0);
  const top = story ? 300 : h - 124 - deep;
  if (story) { shade(g, w, 0, Math.max(940, top + deep + 500), 0.92, 0.72); shade(g, w, h, h - 430, 0.72, 1.7); } else shade(g, w, h, top - 210, 0.97, 0.5);
  sizeFor(g, name, room, story ? 118 : 84, 44, 700);
  g.fillStyle = C.ink;
  g.fillText(name, w / 2, top);
  let y = top + under[0];
  font(g, why.size, 600);
  g.fillStyle = C.lime;
  why.rows.forEach((l, n) => g.fillText(l, w / 2, y + n * why.tall));
  y += (why.rows.length - 1) * why.tall + under[1];
  font(g, match.size, 600);
  g.fillStyle = C.ink;
  match.rows.forEach((l, n) => g.fillText(l, w / 2, y + n * match.tall));
  const [small2, tile, gap, at] = story ? [34, 54, 72, h - 138] : [27, 43, 58, h - 46];
  font(g, small2, 600);
  g.textAlign = 'left';
  const x = (w - g.measureText(foot).width - gap) / 2;
  icon(g, x, at - small2 * 0.36 - tile / 2, tile);
  g.fillStyle = C.ink;
  g.fillText(foot, x + gap, at);
}

/* for a film of it (ball.js): a part of the photograph as wide as is asked, dyed, with its patches, all but one of them (alone) grey where that is asked;
   and close on the one patch, before its words are on it */
export function laidOn(view, wide, look, patches, grey, alone) {
  const c = canvasOf(wide, (wide * view.h) / view.w);
  const g = c.getContext('2d');
  photograph(g, c.width, c.height, view, look);
  for (const { id, at } of patches) patchOn(g, view, wide / view.w, grey && id !== alone ? greyed(id) : ready(id), at);
  return c;
}
export function closeOn(canvas, content) {
  const { g, w } = bare(canvas, content);
  if (fine.id !== content.shown.id) fine = { id: content.shown.id, art: large(content.shown.id, FINE) };
  patchOn(g, content.view, w / content.view.w, fine.art, content.shown.at);
}

export function drawBag(canvas, content, soon = false) {
  if (content.scene === 'sticker') {
    const { g, w, h } = blank(canvas, content);
    g.clearRect(0, 0, w, h);
    g.drawImage(large(content.on[0].id, w - 40), 20, 20);
    return true;
  }
  const { g, w, h } = bare(canvas, content);
  if (content.sew) patchOn(g, content.view, w / content.view.w, large(content.sew.id, 760), content.sew.at);
  const { shown } = content;
  const rough = !!shown && soon && fine.id !== shown.id;
  if (shown) {
    if (!rough && fine.id !== shown.id) fine = { id: shown.id, art: large(shown.id, FINE) };
    patchOn(g, content.view, w / content.view.w, rough ? ready(shown.id) : fine.art, shown.at);
  }
  // in a story the words are over the bag itself, or over the sky
  if (shown && content.scene === 'story') { shade(g, w, 0, 760, 0.62, 0.5); shade(g, w, h, h - 420, 0.86, 0.9); }
  if (content.whole && content.scene === 'story') shade(g, w, 0, h * 0.5, 0.66, 0.55);
  if (content.name) words(g, w, h, content);
  return !rough;
}

/* ---------- sewn on, in front of you ---------- */

const [WAIT, DOWN, SEWS] = [350, 460, 4200]; // the bag as it was; the cloth laid on it; then every stitch, and the border last of all
const steady = (t) => t * 0.72 + t * t * (3 - 2 * t) * 0.28; // as a machine is, and only a little slower to begin and to end
export function sewing(canvas, content) {
  const { g, w, h } = bare(canvas, content);
  const { view, sew: { id, at } } = content;
  const k = w / view.w;
  const before = canvasOf(w, h);
  before.getContext('2d').drawImage(canvas, 0, 0);
  return () => stitching(canvas, { g, before, view, k, id, at });
}
function stitching(canvas, { g, before, view, k, id, at }) {
  const art = canvasOf(760, 760);
  const a = art.getContext('2d');
  const work = workOf(id);
  let from = 0.0001;
  sew(a, 760, work, 0, from);
  let under = null; // the cloth and its shadow where the patch lies: only the patch is drawn again as the thread goes in
  const whole = (lift) => {
    g.drawImage(before, 0, 0);
    g.globalAlpha = 1 - lift;
    const box = patchOn(g, view, k, art, [at[0], at[1] - lift * 26, at[2] * (1 + lift * 0.07), at[3]]);
    g.globalAlpha = 1;
    return box;
  };
  return (ms) => {
    if (ms < WAIT) return false;
    const laid = clamp((ms - WAIT) / DOWN, 0, 1);
    if (laid < 1) { whole((1 - laid) ** 3); return false; }
    if (!under) {
      const box = whole(0);
      under = { box, c: canvasOf(box.n, box.n) };
      under.c.getContext('2d').drawImage(canvas, box.x, box.y, box.n, box.n, 0, 0, box.n, box.n);
    }
    const to = steady(clamp((ms - WAIT - DOWN) / SEWS, 0, 1));
    if (to > from) { sew(a, 760, work, from, to); from = to; }
    if (to >= 1) { whole(0); return true; }
    g.drawImage(under.c, under.box.x, under.box.y);
    patchOn(g, view, k, art, at, false);
    return false;
  };
}
