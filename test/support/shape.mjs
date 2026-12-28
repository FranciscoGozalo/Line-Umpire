/* A match built point by point, for what a seed can't be asked for: a first set lost 3–6, a second won 7–5 from 4–5, and a
   match tie-break won 10–8. It is the shape of the match behind a reel Francisco sent on 28 December 2026 ("I'm not sure
   the story is being told correctly"), with invented names.
     tiebreak   who won each point of the match tie-break, side 0's '0' and side 1's '1'
     faults     whether Fault was tapped: a first serve missed on one point in three, and a double fault now and then */
import { boardOf, fault, give, isOver, setupOf, startMatch } from '../../src/core/match.js';

// 0–1, then 6–3, 8–3, 8–7, 9–7, 9–8, 10–8
export const AHEAD = '1' + '00100100' + '00' + '1111' + '0' + '1' + '0';
// 2–7, and then eight of the last nine
export const BEHIND = '110110111' + '0000000' + '1' + '0';

export function shaped({ tiebreak = AHEAD, players = [['Morag', 'Ewan'], ['Priya', 'Callum']], faults = false } = {}) {
  let m = startMatch(setupOf({ kind: 'doubles', players, server: 0, format: { sets: 3, final: 'tiebreak' } }), Date.parse('2026-12-27T13:18:00.000Z'));
  m.order = '00';
  let now = m.at;
  const play = (points, gap) => {
    for (const ch of points) {
      now += gap;
      const k = m.won.length;
      // a double fault is the server's point lost, so only where it was
      const missed = !faults ? 0 : Number(ch) !== boardOf(m).server && k % 17 === 5 ? 2 : k % 3 === 1 ? 1 : 0;
      for (let i = 0; i < missed; i++) m = fault(m, {}, now).match;
      if (missed < 2) m = give(m, Number(ch), {}, now).match;
    }
  };
  // a game won by `w`, with so many points each: the loser's come first, one at a time
  const game = ([w, mine, theirs], gap) => {
    const l = 1 - w;
    const points = [];
    if (mine === 4) { let a = 0; for (let b = 0; b < theirs; b++) { points.push(l); if (a < 3) { points.push(w); a++; } } while (a++ < 4) points.push(w); }
    else { points.push(w, l, w, l, w, l); for (let i = 0; i < mine - 5; i++) points.push(l, w); points.push(w, w); }
    play(points.join(''), gap);
  };
  // the first set, 3–6, side 0 serving first: six breaks of serve in it
  [[1, 4, 2], [1, 5, 3], [0, 5, 3], [1, 4, 1], [1, 5, 3], [0, 5, 3], [1, 4, 2], [0, 4, 2], [1, 5, 3]].forEach((g) => game(g, 28500));
  // the second, 7–5: 2–2, 4–2, 4–5, and then the last three
  [[1, 4, 1], [0, 4, 2], [1, 4, 1], [0, 4, 2], [0, 6, 4, 24000], [0, 4, 2], [1, 4, 1], [1, 4, 1], [1, 4, 2], [0, 4, 1], [0, 4, 1], [0, 4, 1]].forEach((g) => game(g, g[3] || 32000));
  play(tiebreak, 30000);
  if (!isOver(m)) throw new Error('the tie-break given doesn’t finish the match');
  return { ...m, body: { kcal: 701, heart: 132, peak: 158, metres: 0 } };
}
