/* The pictures of the light on the ground (src/core/wash.js), for the app and for the website:

     node tools/wash.mjs           writes assets/ground/ and web/public/site/ground/: top, patches and foot, light and dark
                                   (the website's at half the size each way: a page is sent them, and they are all soft)
     node tools/wash.mjs --check   says whether the pictures kept are the ones the numbers make, and writes nothing

   A picture is its wash's colour, the same at every strength, and how strong the wash is there as how far it can be seen through
   (PNG, eight bits of each). The strength is roughened a little, a grain finer than a point of the screen, so that a slow fall of
   light over a dark ground doesn't show as steps. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { LOOKS, PARTS, SIZES, pointOf } from '../src/core/wash.js';

const here = (path) => new URL(path, import.meta.url).pathname;
// where they are kept, and how many times smaller each way
export const KEPT = [['../assets/ground', 1], ['../web/public/site/ground', 2]];
// how rough, in the picture's own steps of strength: more where the wash's colour is nearer its ground's, and each step shows less
const ROUGH = { light: 1, dark: 3 };

const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (bytes) => { let c = 0xFFFFFFFF; for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const chunk = (name, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(name, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};
// a number from -1 to 1 for a place, the same every time, and likeliest near nothing
const rough = (x, y, n) => {
  const one = (k) => { let h = (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.imul(n + k, 83492791)) | 0; h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967295; };
  return one(1) - one(2);
};

export function picture(look, part, small = 1) {
  const [w, h] = SIZES[part].map((n) => n / small);
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    const row = y * (1 + w * 4);
    raw[row] = 1; // each point as what it adds to the one before it: a slow fall of light is then nearly nothing
    let was = [0, 0, 0, 0];
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = pointOf(look, part, (x + 0.5) / w, (y + 0.5) / h);
      const strength = a <= 0 ? 0 : Math.max(0, Math.min(255, Math.round(a * 255 + rough(x, y, part.length) * ROUGH[look])));
      const now = [Math.round(r), Math.round(g), Math.round(b), strength];
      for (let n = 0; n < 4; n++) raw[row + 1 + x * 4 + n] = (now[n] - was[n]) & 255;
      was = now;
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
export const names = () => Object.keys(LOOKS).flatMap((look) => Object.keys(PARTS).map((part) => ({ look, part, file: `${part}-${look}.png` })));

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  let wrong = 0;
  for (const { look, part, file } of names()) {
    for (const [dir, small] of KEPT) {
      const made = picture(look, part, small);
      const at = here(`${dir}/${file}`);
      if (check) { if (!existsSync(at) || !readFileSync(at).equals(made)) { wrong++; console.log(`${at} is not what the numbers make`); } } else { mkdirSync(here(dir), { recursive: true }); writeFileSync(at, made); }
      console.log(`${dir.replace('../', '')}/${file}  ${SIZES[part].map((n) => n / small).join(' by ')}  ${Math.round(made.length / 1024)} KB  ${createHash('sha256').update(made).digest('hex').slice(0, 12)}`);
    }
  }
  if (wrong) process.exit(1);
}
