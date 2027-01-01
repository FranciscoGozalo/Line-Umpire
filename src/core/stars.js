/* The sparkles that mark words an AI wrote, as they are drawn where iOS's own symbol isn't to be had: on a page of a report, and in a browser
   (ui/icons.js). Three stars in a square of 24. */
const star = (x, y, r, k = r * 0.17) => `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}z`;
export const STARS = [star(9.6, 13.2, 8.4), star(18.6, 5.8, 4.2), star(18.4, 19.4, 3)];
/* On paper, before the first of the words (Francisco, 29 December 2026: "Go with 1"), in the page's own colour and as tall as they are. */
export const MARK = `<svg class="ai" viewBox="0 0 24 24" role="img" aria-label="Written by Apple Intelligence"><path d="${STARS.join('')}"/></svg>`;
export const MARKED = '.ai{width:1.16em;height:1.16em;vertical-align:-.2em;margin-right:.42em;fill:var(--deep);stroke:var(--deep);stroke-width:.9;stroke-linejoin:round}';
