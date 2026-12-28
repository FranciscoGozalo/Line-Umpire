/* The fine lines on the site's ground (public/site/ground-lines.svg): the app's own, a tennis ball's seam (src/core/ground.js).

     node tools/ground.mjs

   The lines hang from a page's top right corner and are the same whatever the page's width, so they are one drawing: the ball as it
   is at the app's widest (a measure of 560), from its left edge to the page's corner. The site lays it at the top right of every page
   and, turned over and fainter, at the bottom left (site/style.css .ground i), sized by the page's own measure, and gives it its colour:
   the drawing is only where the lines are and how strong each is. A line keeps its width however large the drawing is shown. */
import { writeFileSync } from 'node:fs';
import { GROUND, ballOn, groundLines, linePath, measure } from '../../src/core/ground.js';

const here = (path) => new URL(path, import.meta.url).pathname;
// a page wide and tall enough for the whole of what is drawn of the ball
export const PAGE = [1400, 1000];
export const WIDE = 0.8; // a line's width, as the app's

export function drawing() {
  const [w, h] = PAGE;
  const u = measure(w, h);
  const { cx, cy, r } = ballOn(w, h);
  // from the ball's left edge to the page's corner, and down to its lowest point
  const left = Math.floor(cx - r) - 1;
  const high = Math.ceil(cy + r) + 1;
  const lines = groundLines(w, h);
  const paths = lines.map((l) => `<path vector-effect="non-scaling-stroke" d="${linePath(l.points)}" stroke-opacity="${l.strength}"/>`).join('\n');
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} 0 ${w - left} ${high}" fill="none" stroke="#fff" stroke-width="${WIDE}">\n${paths}\n</svg>\n`,
    // of the page's measure: how wide the drawing is, and its shape
    wide: Math.round(((w - left) / u) * 1000) / 1000,
    shape: [w - left, high],
    echo: GROUND.echo,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const made = drawing();
  writeFileSync(here('../public/site/ground-lines.svg'), made.svg);
  console.log(`ground-lines.svg  ${Math.round(made.svg.length / 1024)} KB; ${made.wide} of the page's measure wide, ${made.shape.join(' by ')}; the echo at ${made.echo}`);
}
