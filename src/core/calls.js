/* What the umpire says, in The Tennis Broker voice, and which recordings say it.

   The words follow the ITF's procedure for chair umpires: the server's score first ("Fifteen–love"), "Advantage Ana",
   "Game, Ana. Ana leads three games to two.", zero rather than love in a tie-break, with the leader named after the
   score ("Four–three, Ana").

   A call is a list of sentences, each { words, say }: the words for the screen, and the recordings that say them, one
   after another. The score's own words are the same for everyone, so each is recorded once and built into the app; a
   name is recorded once for whoever has it and joined in. '@0' and '@1' stand for a side's name where a sentence ends
   on it ("Game, Ana."), '@0+' and '@1+' where the sentence goes on ("Ana leads…").

   A side whose name isn't typed, or isn't recorded yet, is called without it: "Advantage, server." Whatever has no
   recording is left unsaid, never said by another voice (Francisco, 23 December 2026: "The voice must be the tennis
   broker"). The Apple Watch has the same rules in Swift (targets/watch/Calls.swift), held to these by
   test/golden.json. */
import { GAMES, serverNow } from './score.js';

const other = (side) => 1 - side;
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const number = (n) => ONES[n] || String(n);
const loveOr = (n) => (n === 0 ? 'love' : number(n));
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const SCORE = ['love', 'fifteen', 'thirty', 'forty'];
const FIRST = ['First game', 'First game, second set', 'First game, final set'];
const SET = ['first', 'second', 'third'];

/* ---------- the sentences ---------- */

const line = (words, ...say) => ({ words, say });

/* A sentence about a side: on the screen with its name where one is typed, and said with it where it is recorded.
   named and plain are each [words, ...recordings]. */
function about(who, side, named, plain) {
  const [words] = who.names[side] ? named : plain;
  const [, ...say] = who.said[side] ? named : plain;
  return { words, say };
}

// "Fifteen–love", "Deuce", "Advantage Ana", or a tie-break's "Four–three, Ana". love: "Love–all" is said too.
function standing(s, who, love) {
  const [a, b] = s.points;
  if (s.tiebreak) {
    if (a === b) return a || love ? line(`${cap(number(a))}–all.`, `tb_all_${a}`) : null;
    const lead = a > b ? 0 : 1;
    const hi = s.points[lead];
    const lo = s.points[other(lead)];
    const words = `${cap(number(hi))}–${number(lo)}`;
    return about(who, lead, [`${words}, ${who.names[lead]}.`, `tb_${hi}_${lo}`, `@${lead}`], [`${words}.`, `tb_${hi}_${lo}`]);
  }
  const server = serverNow(s);
  if (a >= 3 && b >= 3) {
    if (a === b) return s.format.deciding ? line('Deuce. Deciding point.', 'score_deuce_deciding') : line('Deuce.', 'score_deuce');
    const lead = a > b ? 0 : 1;
    const at = lead === server ? 'server' : 'receiver';
    return about(who, lead, [`Advantage ${who.names[lead]}.`, 'advantage', `@${lead}`], [`Advantage, ${at}.`, `advantage_${at}`]);
  }
  const mine = s.points[server];
  const theirs = s.points[other(server)];
  if (mine === theirs) return mine || love ? line(`${cap(SCORE[mine])}–all.`, `score_${SCORE[mine]}_all`) : null;
  return line(`${cap(SCORE[mine])}–${SCORE[theirs]}.`, `score_${SCORE[mine]}_${SCORE[theirs]}`);
}

function gamesLine(s, who) {
  const [a, b] = s.games;
  if (a + b === 1) return line(`${FIRST[s.sets.length]}.`, `first_${s.sets.length + 1}`);
  if (a === b) return line(`${cap(number(a))} ${a === 1 ? 'game' : 'games'} all.`, `games_all_${a}`);
  const lead = a > b ? 0 : 1;
  const hi = s.games[lead];
  const lo = s.games[other(lead)];
  const words = `${number(hi)} games to ${loveOr(lo)}.`;
  return about(who, lead, [`${who.names[lead]} leads ${words}`, `@${lead}+`, `leads_${hi}_${lo}`], [cap(words), `games_${hi}_${lo}`]);
}

function setsLine(s, who) {
  const [a, b] = s.won;
  if (a === b) return line('One set all.', 'sets_all');
  const lead = a > b ? 0 : 1;
  return about(who, lead, [`${who.names[lead]} leads one set to love.`, `@${lead}+`, 'leads_set'], ['One set to love.', 'sets_1_0']);
}

// A finished set as the winner's result has it: "six–four", or a match tie-break's "ten–seven".
function result(set, winner) {
  const g = set.match ? set.tiebreak : set.games;
  const [x, y] = [g[winner], g[other(winner)]];
  const say = set.match ? number : loveOr;
  return { words: `${say(x)}–${say(y)}`, id: `result_${x}_${y}` };
}

/* Who is being called: names, a side's name as it is written ('' for none), and said, whether the umpire can say it
   (it is recorded). */
export const whoFor = (names, said = [true, true]) => ({ names, said: [0, 1].map((i) => !!names[i] && !!said[i]) });

/* What the umpire says after a point. `state` and `events` are point()'s. ends: whether "Change ends." is said. */
export function announce(state, events, who, { ends = true } = {}) {
  const has = (type) => events.find((e) => e.type === type);
  const out = [];
  const match = has('match');
  const set = has('set');
  const game = has('game');
  if (match) {
    const w = match.winner;
    out.push(about(who, w, [`Game, set and match, ${who.names[w]}.`, 'match', `@${w}`], ['Game, set and match.', 'match']));
    const results = state.sets.map((x) => result(x, w));
    out.push(line(`${cap(results.map((r) => r.words).join(', '))}.`, ...results.map((r) => r.id)));
    return out;
  }
  if (set) {
    const w = set.winner;
    const last = state.sets[state.sets.length - 1];
    const n = state.sets.length;
    const words = `Game and ${SET[n - 1]} set`;
    out.push(about(who, w, [`${words}, ${who.names[w]}.`, `set_${n}`, `@${w}`], [`${words}.`, `set_${n}`]));
    out.push(line(`${cap(number(last.games[w]))} games to ${loveOr(last.games[other(w)])}.`, `games_${last.games[w]}_${last.games[other(w)]}`));
    out.push(setsLine(state, who));
    if (has('tiebreak')) out.push(line('Match tie-break. First to ten.', 'tiebreak_match'));
  } else if (game) {
    const w = game.winner;
    out.push(about(who, w, [`Game, ${who.names[w]}.`, 'game_to', `@${w}`], ['Game.', 'game']));
    out.push(gamesLine(state, who));
    if (has('tiebreak')) out.push(line('Tie-break.', 'tiebreak'));
  } else if (has('point')) {
    out.push(standing(state, who, false));
  }
  if (ends && has('ends')) out.push(line('Change ends.', 'ends'));
  return out.filter(Boolean);
}

// Before the first point: "Best of three sets. Ana to serve. Play."
export function opening(state, who) {
  const side = serverNow(state);
  const out = [state.format.sets === 1 ? line('One set.', 'one_set') : line('Best of three sets.', 'best_of_three')];
  if (who.names[side]) out.push({ words: `${who.names[side]} to serve.`, say: who.said[side] ? [`@${side}+`, 'to_serve'] : [] });
  out.push(line('Play.', 'play'));
  return out;
}

// Say It Again: the score as it stands, the games too between games. After a match, its result.
export function say(state, who) {
  if (state.over) return announce(state, [{ type: 'match', winner: state.winner }], who);
  const now = standing(state, who, false);
  if (now) return [now];
  const [a, b] = state.games;
  if (state.tiebreak) return [state.tiebreak.match ? line('Match tie-break. First to ten.', 'tiebreak_match') : line('Tie-break.', 'tiebreak')];
  if (a + b) return [gamesLine(state, who)];
  if (state.sets.length) return [setsLine(state, who)];
  return opening(state, who);
}

// A point taken back: "Correction. Fifteen–all."
export const correction = (state, who) => [line('Correction.', 'correction'), standing(state, who, true)].filter(Boolean);

/* The sentences that can be said with these recordings, in order (have(id): whether a recording is there; a name's
   is '@0' and so on, as said decides). A sentence is said whole or not at all. */
export const sayable = (call, have) => call.filter((l) => l.say.length && l.say.every((id) => id.startsWith('@') || have(id)));
export const words = (call) => call.map((l) => l.words).join(' ');

/* ---------- every recording ---------- */

/* Each recording's words, as The Tennis Broker is asked to say them: what is built into the app, the same for
   everyone. Those a name follows end on a comma, so the voice stays up for it. */
export function recordings() {
  const out = new Map();
  const add = (id, text) => out.set(id, text);
  for (let a = 0; a < 4; a++) {
    for (let b = 0; b < 4; b++) {
      if (a === 3 && b === 3) continue;
      add(a === b ? `score_${SCORE[a]}_all` : `score_${SCORE[a]}_${SCORE[b]}`, a === b ? `${cap(SCORE[a])}–all.` : `${cap(SCORE[a])}–${SCORE[b]}.`);
    }
  }
  add('score_deuce', 'Deuce.');
  add('score_deuce_deciding', 'Deuce. Deciding point.');
  add('advantage', 'Advantage,');
  add('advantage_server', 'Advantage, server.');
  add('advantage_receiver', 'Advantage, receiver.');
  add('game_to', 'Game,');
  add('game', 'Game.');
  FIRST.forEach((t, i) => add(`first_${i + 1}`, `${t}.`));
  for (let hi = 2; hi <= GAMES; hi++) {
    for (let lo = 0; lo < hi; lo++) {
      if (hi === GAMES && lo < GAMES - 1) continue; // the set is won: never "leads six games to four"
      add(`leads_${hi}_${lo}`, `leads ${number(hi)} games to ${loveOr(lo)}.`);
      add(`games_${hi}_${lo}`, `${cap(number(hi))} games to ${loveOr(lo)}.`);
    }
  }
  for (let n = 1; n <= GAMES; n++) add(`games_all_${n}`, `${cap(number(n))} ${n === 1 ? 'game' : 'games'} all.`);
  const sets = [[6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [7, 5], [7, 6]];
  for (const [w, l] of sets) add(`games_${w}_${l}`, `${cap(number(w))} games to ${loveOr(l)}.`);
  add('set_1', 'Game and first set,');
  add('set_2', 'Game and second set,');
  add('leads_set', 'leads one set to love.');
  add('sets_1_0', 'One set to love.');
  add('sets_all', 'One set all.');
  add('tiebreak', 'Tie-break.');
  add('tiebreak_match', 'Match tie-break. First to ten.');
  // a tie-break's points: every score up to nine, then two clear, as far as fifteen
  for (let hi = 1; hi <= 9; hi++) for (let lo = 0; lo < hi; lo++) add(`tb_${hi}_${lo}`, `${cap(number(hi))}–${number(lo)}.`);
  for (let hi = 10; hi <= 15; hi++) add(`tb_${hi}_${hi - 1}`, `${cap(number(hi))}–${number(hi - 1)}.`);
  for (let n = 0; n <= 14; n++) add(`tb_all_${n}`, `${cap(number(n))}–all.`);
  add('match', 'Game, set and match,');
  for (const [w, l] of sets) {
    add(`result_${w}_${l}`, `${cap(number(w))}–${loveOr(l)}.`);
    add(`result_${l}_${w}`, `${cap(loveOr(l))}–${number(w)}.`);
  }
  for (let l = 0; l <= 8; l++) add(`result_10_${l}`, `Ten–${number(l)}.`);
  for (let w = 11; w <= 16; w++) add(`result_${w}_${w - 2}`, `${cap(number(w))}–${number(w - 2)}.`);
  add('ends', 'Change ends.');
  add('correction', 'Correction.');
  add('to_serve', 'to serve.');
  add('best_of_three', 'Best of three sets.');
  add('one_set', 'One set.');
  add('play', 'Play.');
  return out;
}
