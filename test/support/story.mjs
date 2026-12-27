// One match, its plot, what there is to tell of it, and a good story of it: for the tests of who writes one.
import { playedOut } from '../../src/core/sample.js';
import { plotOf } from '../../src/core/story.js';
import { tellable } from '../../src/core/brief.js';
import { USUAL, slotsOf } from '../../src/core/reel.js';

export const escape = playedOut({ at: '2026-12-20T10:30:00.000Z', players: [['Priya', 'Lewis'], ['Callum', 'Rhona']], seed: 702, edge: 0.01, final: 'tiebreak', order: '00', body: { kcal: 486, heart: 139, peak: 172, metres: 3420 }, faults: true, shots: false });
export const plot = plotOf(escape, { matches: [], said: [true, true], scene: { part: 'morning', time: '10:30', minutes: 71, indoors: false, weather: null } });
export const SLOTS = slotsOf(USUAL);
export const TELL = tellable(escape, plot, USUAL);
export const n = (slot, line) => ({ slot, line, tone: 'still' });
export const good = () => [
  n('meet', 'Seventy-one minutes, and one point nobody has stopped talking about.'), n('sets', '{B} took the first set. {A} took the second.'), n('flow', 'By then there were two points in it.'),
  n('numbers', 'And it only got closer.'), n('turn', 'Then {B} had the match on the end of one point.'), n('turned', '{A} kept it.'), n('after', '{A} won fewer points than {B}. That was the one that counted.'),
];
