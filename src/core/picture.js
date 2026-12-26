/* A finished match as one picture to share, in the reel's look (Francisco, 26 December 2026: "Do 1 to 6"): who played, the sets, how
   it was won, who led from the first point to the last, and three figures. Never what Apple Watch measured, nor where it was.
   What goes on it is said here; studio/picture.js draws it.

     pictureOf(match, stats, { day, look })
       { picture: true, names, winner, day, title, tale, sets, chart: { line, zero, step, marks }, figures: [{ value, line }], look }
     saidOf(picture)  the same in words, for VoiceOver */
import { sideLabels, stateOf } from './match.js';
import { chartOf, resultPage } from './reel.js';
import { taleOf } from './stats.js';

export function pictureOf(match, stats, { day = '', look } = {}) {
  const { title, sets, figures } = resultPage(match);
  const { winner } = stateOf(match);
  const { points, breaks } = stats;
  return {
    picture: true, names: sideLabels(match.setup), winner, day, title, tale: taleOf(match, stats), sets, chart: chartOf(stats),
    figures: [figures[0], { value: points.join('–'), line: 'Points won' }, ...(breaks.won[0] + breaks.won[1] ? [{ value: breaks.won.join('–'), line: 'Breaks of serve' }] : figures.slice(2))],
    ...(look ? { look } : null),
  };
}

export const saidOf = ({ title, names, tale, sets, figures }) => `${title}. ${sets.map((x) => `${names[0]} ${x[0]}, ${names[1]} ${x[1]}`).join('; ')}. ${tale} ${figures.map((f) => `${f.line} ${f.value}`).join(', ')}`;
