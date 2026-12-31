/* The rules of a match changed as it is played, and one that is over taken up again to be played on (Francisco, 31 December 2026: "i need to be
   able to change a match settings during the match itself and also if needed reopen a closed one to continue if changes from 1 set to 3 … or short
   set to normal set"): what is offered, and what is said of it before it is done. What it does to the score is match.js playUnder. The Watch's
   twin is targets/watch/Match.swift (longer, rulesLine). */
import { words } from './calls.js';
import { isOver, playUnder, sayAgain, whyNot } from './match.js';

const as = (f) => [f.sets, f.games, f.sets === 3 ? f.final : 'set', f.games > 0 && !!f.deciding, f.games > 0 && !!f.timed].join();
export const sameRules = (a, b) => as(a) === as(b);

/* The rules a match that is over would most likely be played on by: its own where it was only stopped; else best of three where it was one set,
   then full sets where they were short, then both, then a set to eight. null where nothing makes it longer, or it hasn't a point. */
export function longer(match) {
  if (!match || !match.won || !isOver(match)) return null;
  const f = match.setup.format;
  const set = f.games === 4 ? 4 : 6;
  return [f, { ...f, sets: 3, games: set }, { ...f, games: 6 }, { ...f, sets: 3, games: 6 }, { ...f, sets: 1, games: 8 }].find((x) => !whyNot(match, x)) || null;
}

const WHY = {
  over: 'By these rules the match is still over.',
  sets: 'A set has been won, so it can’t be one set.',
  past: 'There are more games than this set would have.',
  tiebreak: 'This can’t change in a tie-break.',
  final: 'The final set has begun, so how it’s played can’t change.',
  game: 'Finish this game first.',
};
/* What stands under them: { words, can }. Where the match goes on from, in the umpire's own words; or why it can't. */
export function rulesLine(match, format) {
  const why = whyNot(match, format);
  if (why) return { words: WHY[why], can: false };
  if (isOver(match)) return { words: `It goes on from here. ${words(sayAgain(playUnder(match, format, {}, match.at).match).call)}`, can: true };
  return { words: match.won ? 'Changes apply from the next point. The score stays as it is.' : '', can: !sameRules(match.setup.format, format) };
}
