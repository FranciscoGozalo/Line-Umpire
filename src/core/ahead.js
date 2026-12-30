/* The sentences a match may need recorded for it, before it does: each is asked of ElevenLabs with the player's own key and takes a second or
   two, and there may be no signal on court for a while. So they are looked for ahead: as a match is set up, those of its first game, and
   as it is played, every one that the next few games can bring, whoever wins them. What is never reached is never paid for, and what has
   been recorded is there for every match after it.

   Each is as calls.js has it, with the id it goes by (lines.js). */
import { toServe, tossWon, tossed, whoFor } from './calls.js';
import { lineId } from './lines.js';
import { WAYS, answered, asks, begin, closing, give, isOver, serves, sideNames, startMatch, startingOn, stateOf, timeUp, waiting } from './match.js';

export const FAR = 1; // game, or a tie-break's point: the next is minutes away, and none was ever late in 400 matches played out

const gamesOf = (s) => s.sets.length * 100 + s.games[0] + s.games[1];
const where = (s) => JSON.stringify([s.sets, s.games, s.tiebreak ? s.points : 0]);

// The game won by a side from where it stands, or in a tie-break the point.
function won(match, side, says, keep) {
  const from = stateOf(match);
  let m = match;
  do {
    const r = give(m, side, says, m.at);
    r.call.forEach(keep);
    m = r.match;
  } while (!isOver(m) && !from.tiebreak && gamesOf(stateOf(m)) === gamesOf(from));
  return m;
}

export function linesAhead(match, says = {}, far = FAR) {
  // nobody has said yet who serves first: it may be either side
  if (match && match.waits === 'server') return [...new Map([0, 1].flatMap((side) => linesAhead({ ...match, waits: null, setup: { ...match.setup, server: side } }, says, far)).map((l) => [l.id, l])).values()];
  const out = new Map();
  const keep = (l) => { if (l.own) out.set(lineId(l.words), { ...l, id: lineId(l.words) }); };
  if (!match || isOver(match)) return [];
  // which of a pair serves first is asked as their first game begins: it may be either
  const either = (m) => { const side = asks(m); if (side != null) for (const i of [0, 1]) answered(serves(m, side, i).match, says).call.forEach(keep); };
  if (!match.won) begin(match).call.forEach(keep);
  // who serves as it stands, said after Set Score or Change Server with no game before it to have brought it
  else if (asks(match) == null) timeUp(match, says).call.forEach(keep);
  either(match);
  const { games, deciding } = match.setup.format;
  let level = [match];
  const seen = new Set();
  for (let n = 0; n < far; n++) {
    const next = [];
    for (const m of level) for (const side of [0, 1]) {
      const then = won(m, side, says, keep);
      either(then);
      const at = where(stateOf(then));
      if (!isOver(then) && !seen.has(at)) next.push(then);
      seen.add(at);
    }
    // any game may come to it
    if (!n && games && !deciding) for (const side of [0, 1]) give({ ...startMatch(match.setup), won: '010101' }, side).call.forEach(keep);
    level = next;
  }
  // somebody may have to stop at any point, or both of them: last, and for each player once, as every match after has it
  if (match.won) for (const side of [null, 0, 1]) closing(match, side, match.at).forEach(keep);
  return [...out.values()];
}
// Before there is a match: what may be said of whoever is chosen, on whichever wording it starts.
const STARTS = Array.from({ length: WAYS }, (_, way) => startingOn(way));
export const linesFor = (setup, says) => [...new Map(STARTS.flatMap((at) => linesAhead(waiting(startMatch(setup, at)), says)).map((l) => [l.id, l])).values()];

// A toss, in the wording it will have: whoever may win it, and once the coin has gone up whoever has, then what they may choose.
export function tossLines(setup, way, won = null) {
  const who = whoFor(sideNames(setup));
  const wins = (side) => tossWon(side, who, way, setup.kind === 'doubles');
  const all = won == null ? [wins(0), wins(1)] : [wins(won), ...[true, false].map((serve) => tossed(won, serve, who, way))];
  return all.flat().filter((l) => l.own).map((l) => ({ ...l, id: lineId(l.words) }));
}
// A name by itself (Settings › Players' Names): the sentences it is heard in most, the first of them the one to hear it in.
export const linesWith = (name) => [{ own: ['Game, ', name, '.'] }, { own: ['Advantage ', name, '.'] }, toServe(name)].map((l) => { const words = l.own.join(''); return { ...l, words, id: lineId(words) }; });
