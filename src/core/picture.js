/* A finished match as one picture to share, in the reel's look (Francisco, 26 December 2026: "Do 1 to 6"): who played, the sets, how
   it was won, who led from the first point to the last, and three figures. Never what Apple Watch measured, nor where it was.
   What goes on it is said here; studio/picture.js draws it.

     pictureOf(match, stats, { day, look, shape })
       { picture: true, names, winner, day, title, tale, sets, chart: { line, zero, step, marks }, figures: [{ value, line }], look, shape, tall }
     saidOf(picture)  the same in words, for VoiceOver

   Its shapes, as The Tennis Broker's pictures have them (Francisco, 27 December 2026: "Share should mean real, sticker, report (see how tennis
   broker handles it)"): a story's whole height, a post's four by five, and a sticker, which is the scoreboard alone on a card with nothing
   behind it, to put on a photograph or a story. Each is 1,080 across and `tall` high. */
import { sideLabels, winnerOf } from './match.js';
import { chartOf, resultPage } from './reel.js';
import { taleOf } from './stats.js';

export const SHAPES = [
  { id: 'sticker', title: 'Sticker', tall: 680, about: 'No background. Copy it from the share sheet, then paste it on to a photo or a story.' },
  { id: 'post', title: 'Post', tall: 1350, about: 'A picture for a post.' },
  { id: 'story', title: 'Story', tall: 1920, about: 'A picture that fills a story.' },
];
export const shapeOf = (id) => SHAPES.find((s) => s.id === id) || SHAPES[0];

export function pictureOf(match, stats, { day = '', look, shape = 'post' } = {}) {
  const { title, sets, figures } = resultPage(match);
  const { points, breaks } = stats;
  return {
    picture: true, names: sideLabels(match.setup), winner: winnerOf(match), day, title, tale: taleOf(match, stats), sets, chart: chartOf(stats),
    figures: [figures[0], { value: points.join('–'), line: 'Points won' }, ...(breaks.won[0] + breaks.won[1] ? [{ value: breaks.won.join('–'), line: 'Breaks of serve' }] : figures.slice(2))],
    ...(look ? { look } : null),
    shape: shapeOf(shape).id, tall: shapeOf(shape).tall,
  };
}

// a sticker has the result alone
export const saidOf = ({ title, names, tale, sets, figures, shape }) => `${title}. ${sets.map((x) => `${names[0]} ${x[0]}, ${names[1]} ${x[1]}`).join('; ')}.${shape === 'sticker' ? '' : ` ${tale} ${figures.map((f) => `${f.line} ${f.value}`).join(', ')}`}`;
