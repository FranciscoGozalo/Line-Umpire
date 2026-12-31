/* What a report's pages are made with (report.js, overallreport.js, coachpage.js): the paper, its inks, and how much room words take on it. */
import { colour, contrast, hueOf } from './looks.js';

export const PAPER = { w: 595, h: 842 }; // A4, in points
// iOS lays a page out to be printed a quarter wider than its paper and prints it at four fifths (WebKit's smallest print scale),
// so a document laid out to the paper's own width fills only four fifths of it: for iOS to print, it is laid out that much larger.
export const PRINTED = 1.25;
export const SIDE = 48;
export const WIDE = PAPER.w - 2 * SIDE;
export const INK = '#0F1512';
export const SOFT = '#5F6963';
export const PAGE = '#FDFDFB';

export const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const lines = (text, each) => Math.max(1, Math.ceil(String(text).length / each)); // how many a text takes, on the safe side
// and how many a name does in a narrow column, where it breaks between its words and at its hyphens
export const broken = (text, each) => String(text).split(/ |(?<=-)/).reduce(([n, at], w) => (at && at + w.length > each ? [n + 1, w.length] : [n + Math.floor(Math.max(0, w.length - 1) / each), at + w.length + 1]), [1, 0])[0];

// how wide a letter is, of its size: Apple's system font as it is set small, and a little more, so that nothing is ever cut
const wideOf = (c) => (/[ilj.,:;’'|!·]/.test(c) ? 0.29 : /[ tfr()\-–/]/.test(c) ? 0.38 : /[mwMW%@]/.test(c) ? 0.92 : /[A-Z0-9&]/.test(c) ? 0.69 : 0.59);
export const across = (words, size) => [...String(words)].reduce((sum, c) => sum + wideOf(c), 0) * size;
/* How many lines a paragraph takes at a size in a width: its words laid as they would be. */
export function laid(text, size, width) {
  let n = 1;
  let at = 0;
  for (const word of String(text).split(' ')) {
    const w = across(word, size);
    if (at && at + w > width) { n++; at = 0; }
    at += w + 0.3 * size;
  }
  return n;
}

/* The pages' own colour is the cover's (Francisco, 31 December 2026: "Can the report colours use the palette selected for the cover?"): whose
   report it is wears it in every figure, bar, line and pill, and the other side stays grey. Lime's is the app's green, as it always was; another
   look's is the colour its cover stands on (report.js coverColours), deep enough for small words: 4.5 to one, on the page and on its own tints. */
export function pageInk(look) {
  if (!look || look.id === 'lime' || !look.lights) return { own: '#24744F', deep: '#1F5A3D', pill: '#E3F0DC', tile: '#F1F3EC', wash: '#EDF4E6' };
  const h = hueOf(look.lights[1][0].split(',').map(Number));
  const [pill, tile, wash] = [colour(0.93, 0.035, h), colour(0.962, 0.01, h), colour(0.955, 0.02, h)];
  let l = 0.52;
  while (l > 0.3 && Math.min(contrast(colour(l, 0.13, h), PAGE), contrast(colour(l, 0.13, h), tile)) < 4.8) l -= 0.01;
  let d = 0.42;
  while (d > 0.25 && contrast(colour(d, 0.1, h), pill) < 6) d -= 0.01;
  return { own: colour(l, 0.13, h), deep: colour(d, 0.1, h), pill, tile, wash };
}
export const inkIn = (look) => `:root{${Object.entries(pageInk(look)).map(([k, v]) => `--${k}:${v}`).join(';')}}`;
