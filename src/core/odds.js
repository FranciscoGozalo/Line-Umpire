/* How likely a side is to win from any score, for finding the moment a match turned on (story.js): the two taken as equals,
   whoever serves winning a little more often than not. Nothing here is ever shown: it only weighs one point against another.

     chanceOf(state)   side 0's chance of winning the match, 0 to 1 (score.js's state) */
import { setsToWin } from './score.js';

const SERVES = 0.62; // the points a server wins, among friends
const once = (f) => { const kept = new Map(); return (...a) => { const k = a.join(); if (!kept.has(k)) kept.set(k, f(...a)); return kept.get(k); }; };

// The server's chance of the game, from the points each has.
const game = once((mine, theirs, deciding) => {
  if (mine >= 4 && (deciding || mine - theirs >= 2)) return 1;
  if (theirs >= 4 && (deciding || theirs - mine >= 2)) return 0;
  if (mine >= 3 && theirs >= 3 && !deciding) {
    const even = SERVES ** 2 / (SERVES ** 2 + (1 - SERVES) ** 2);
    return mine === theirs ? even : mine > theirs ? SERVES + (1 - SERVES) * even : SERVES * even;
  }
  return SERVES * game(mine + 1, theirs, deciding) + (1 - SERVES) * game(mine, theirs + 1, deciding);
});
// Side 0's chance of a tie-break to `to`, where the serve goes round too quickly to matter.
const tiebreak = once((a, b, to) => {
  if (a >= to && a - b >= 2) return 1;
  if (b >= to && b - a >= 2) return 0;
  if (a >= to - 1 && b >= to - 1) return 0.5 + (a - b) / 4;
  return (tiebreak(a + 1, b, to) + tiebreak(a, b + 1, to)) / 2;
});
// Side 0's chance of a set to `to` games, from its games and who serves next.
const set = once((a, b, server, deciding, to) => {
  if (a >= to && a - b >= 2) return 1;
  if (b >= to && b - a >= 2) return 0;
  if (a > to) return 1;
  if (b > to) return 0;
  if (a === to && b === to) return 0.5;
  const holds = game(0, 0, deciding);
  const mine = server ? 1 - holds : holds;
  return mine * set(a + 1, b, 1 - server, deciding, to) + (1 - mine) * set(a, b + 1, 1 - server, deciding, to);
});
// Side 0's chance of the match, from the sets each has.
const sets = once((a, b, need) => (a === need ? 1 : b === need ? 0 : (sets(a + 1, b, need) + sets(a, b + 1, need)) / 2));

export function chanceOf(s) {
  if (s.over) return s.winner === 0 ? 1 : 0;
  const need = setsToWin(s);
  const { deciding, games: to } = s.format;
  let mine;
  if (s.tiebreak) mine = tiebreak(...s.points, s.tiebreak.to);
  else {
    const won = game(s.points[s.server], s.points[1 - s.server], deciding);
    const its = s.server ? 1 - won : won;
    const [a, b] = s.games;
    mine = its * set(a + 1, b, 1 - s.server, deciding, to) + (1 - its) * set(a, b + 1, 1 - s.server, deciding, to);
  }
  return mine * sets(s.won[0] + 1, s.won[1], need) + (1 - mine) * sets(s.won[0], s.won[1] + 1, need);
}
