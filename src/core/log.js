/* A match game by game in words, for whoever tells its story (brief.js): the score each game began at, who served, who won it
   and how: from how far behind, through how many break points and deuces. The sides are as names has them. */
import { newScore, point } from './score.js';
import { statsOf } from './stats.js';

const other = (side) => 1 - side;
const SHOWN = ['0', '15', '30', '40'];
const several = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function gamesIn(match, names) {
  const { list } = statsOf(match);
  const states = [newScore({ server: match.setup.server, format: match.setup.format })];
  for (const ch of match.won) states.push(point(states[states.length - 1], Number(ch)).state);
  return list.map((g, n) => {
    const { side, server } = g;
    const at = Array.from({ length: g.to - g.from }, (_, i) => states[g.from + i]);
    const [x, y] = g.before;
    const stood = g.tiebreak === 'match' ? (g.set ? 'one set all' : 'the start') : x === y ? `${x}–${y}` : `${Math.max(x, y)}–${Math.min(x, y)} to ${names[x > y ? 0 : 1]}`;
    const behind = at.reduce((worst, s) => Math.max(worst, s.points[other(side)] - s.points[side]), 0);
    const down = at.find((s) => s.points[other(side)] - s.points[side] === behind);
    // of a game nobody saw, when it was won in its set is only how the app puts it in; a tie-break is always the last of its own
    if (g.unseen && !g.tiebreak) return `${n + 1}. A game of set ${g.set + 1} that nobody saw, put in afterwards: when it was won in the set isn’t known`;
    if (g.unseen) return `${n + 1}. At ${stood}: ${names[side]} won it, with no points counted`;
    if (g.tiebreak) return `${n + 1}. At ${stood}, the ${g.tiebreak === 'match' ? 'match ' : ''}tie-break: ${names[side]} won it ${g.points[side]}–${g.points[other(side)]}${behind > 1 ? `, from ${down.points[side]}–${down.points[other(side)]} down` : ''}`;
    const chances = at.filter((s) => point(s, other(server)).events.some((e) => e.type === 'game')).length;
    const last = at[at.length - 1];
    const sudden = last.format.deciding && last.points[0] === 3 && last.points[1] === 3;
    const how = [
      behind > 1 && Math.max(...down.points) <= 3 ? `from ${SHOWN[down.points[server]]}–${SHOWN[down.points[other(server)]]}, ${names[side]} behind` : '',
      sudden ? 'on the single point at deuce' : g.deuces ? `after ${several(g.deuces, 'deuce')}` : g.points[other(side)] ? '' : 'without losing a point',
      chances && side === server ? `having faced ${several(chances, 'break point')}` : '',
    ].filter(Boolean).join(', ');
    return `${n + 1}. ${g.set && !x && !y ? `Set ${g.set + 1} begins. ` : ''}At ${stood}, ${names[server]} served: ${names[side]} ${side === server ? 'held' : 'broke'}${how ? `, ${how}` : ''}`;
  });
}
