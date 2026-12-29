/* A match as it stands, for the Lock Screen and the Dynamic Island (src/live.js, targets/live/UmpireLive.swift), plain values all:
     { id, over, title, words, rows: [{ side, name, sets, games, points, serves, won }] }
   the other side's row first, as on the scoreboard. title is what there is to say of it now; words the whole of it, for VoiceOver.
   null for a match there is nothing to show of. */
import { isOver, sideLabels, stateOf, winnerOf } from './match.js';
import { board, isDecider } from './score.js';
import { plain } from './wording.js';

const word = (n) => ['First Set', 'Second Set', 'Third Set'][n] || `Set ${n + 1}`;

function titleOf(match, state, now) {
  const w = winnerOf(match);
  if (w != null) return state.over ? 'Final Score' : 'Retired';
  if (isOver(match)) return 'Not Finished';
  if (isDecider(state)) return 'Sudden Death';
  if (now.tiebreak) return now.tiebreak === 'match' ? 'Match Tie-Break' : 'Tie-Break';
  if (!match.won) return 'About to Begin';
  return match.setup.format.sets === 1 ? 'In Play' : word(state.sets.length);
}

// say: how its words are put (wording.js)
export function liveOf(match, say = plain) {
  if (!match) return null;
  const state = stateOf(match);
  const now = board(state);
  const over = isOver(match);
  const won = winnerOf(match);
  const names = sideLabels(match.setup, say);
  const title = say(titleOf(match, state, now));
  const rows = [1, 0].map((side) => ({
    side,
    name: names[side],
    // a match tie-break being played has no games: its points are the score
    sets: now.sets.map((x) => x[side]),
    games: over && state.over ? -1 : now.games ? now.games[side] : -1,
    points: over ? '' : now.points[side] || '40',
    behind: !over && !now.points[side], // the other side has the advantage
    serves: !over && match.waits !== 'server' && now.server === side,
    won: won === side,
  }));
  const said = rows.map((r) => [r.name, r.won ? say('won') : r.serves ? say('serving') : '', ...r.sets.map(String), r.games >= 0 ? say(r.games === 1 ? '1 game' : '{n} games', { n: r.games }) : '', r.points === 'Ad' ? say('advantage') : r.points].filter(Boolean).join(', '));
  return { id: match.id, over, title, words: `${title}. ${said.reverse().join('. ')}`, rows };
}
