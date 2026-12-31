/* What the umpire says, in The Tennis Broker voice, and which recordings say it.

   The words follow the ITF's procedure for chair umpires: the server's score first ("Fifteen–love"), "Advantage Ana",
   "Game, Ana. Ana leads three games to two.", zero rather than love in a tie-break, with the leader named after the
   score ("Four–three, Ana").

   A call is a list of sentences, and a sentence is always one recording, said in one go: never pieces put together (Francisco,
   27 December 2026: "it should be the full line recorded and not stitched together, no? From the times we tried this before they
   never sounded correct"). Each is { words, say, own }: the words for the screen, and what says them.
     say  the recordings built into the app, the same for everyone. More than one is so many phrases, a pause between them.
     own  [before, name, after], for a sentence that isn't among those, as one with somebody's name in it: it is recorded whole for
          these players (lines.js, src/names.js), and until it is, say has the nearest that is built in: "Advantage, server." for
          "Advantage Ana.", or nothing.

   Nothing is ever said by another voice (Francisco, 23 December 2026: "The voice must be the tennis broker"). The Apple Watch
   has the same rules in Swift (targets/watch/Calls.swift), held to these by test/golden.json.

   Each is always said the same way, in The Tennis Broker's own delivery (lines.js HOW), and recorded once; what varies is the words
   (Francisco, 27 December 2026: "The intonation should always be the same that the tennis broker uses, what should vary, where required
   is the text"; until then a line was recorded up to five times, each said differently). The score itself is only ever worded one way;
   what surrounds it has two or three ("scores are always the same, it's the context surrounding it that should vary"), each in an umpire's
   own words. way: which of them, turning with every game (match.js wayOf). Ends are changed after odd games alone, and a player serves
   every other one, so what is said then goes round in threes, or by twos of games (half): by ones it would be the same all set.

   Said for those who want them, each with a switch of its own: who serves, as each game begins ("Priya to serve.";
   Francisco, 25 December 2026: "Add the says who's serving"), a serve that misses and a let, the change of ends, and
   "Time", with 30 seconds of a change of ends to go. A warm-up is called as it starts and once it is over, and a match that is
   ended before it is won is closed aloud too (closing). */
import { GAMES, serverNow } from './score.js';

const other = (side) => 1 - side;
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const number = (n) => ONES[n] || String(n);
const loveOr = (n) => (n === 0 ? 'love' : number(n));
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const PRO = 8; // games to win a pro set
const SCORE = ['love', 'fifteen', 'thirty', 'forty'];
const FIRST = ['First game', 'First game, second set', 'First game, final set'];
const IN_SET = ['first set', 'second set', 'final set'];
const SET = ['first', 'second', 'third'];

/* ---------- the sentences ---------- */

const line = (words, ...say) => ({ words, say });
const whole = (own, say) => ({ words: own.join(''), say, own });

/* A sentence about a side: make(its name) → its own [before, name, after]; for a side with no name typed, plain, which is
   [words, ...recordings] and what is said until the other is recorded. */
function about(who, side, make, plain) {
  const name = who.names[side];
  const [words, ...say] = plain;
  return name ? whole(make(name), say) : line(words, ...say);
}

// "Ana leads", "Ana & Ben lead"
const leads = (who, side) => (who.many[side] ? 'lead' : 'leads');

// Whether the call is on its second wording. A match of one set has no set to name, so its games keep to the first.
const second = (way) => way % 2 === 1;
const half = (way) => Math.floor(way / 2) % 2;
const pick = (list, way) => list[((way % list.length) + list.length) % list.length];
const ENDS = [['Change ends.', 'ends'], ['Change ends, please.', 'ends_b'], ['Players, change ends.', 'ends_c']];
const TIME = [['Time.', 'time'], ['Time, please.', 'time_b'], ['Time, players.', 'time_c']];
const STOPS = [['Play ends there, players.', 'stops'], ['Players, that concludes play.', 'stops_b']];
const PLAY = [['Play.', 'play'], ['Ready? Play.', 'play_b'], ['Players ready? Play.', 'play_c']];
const TIEBREAK = [['Tie-break.', 'tiebreak'], ['Tie-break. First to seven.', 'tiebreak_b']];
const LENGTHS = {
  best_of_three: ['Best of three sets.', 'This will be the best of three sets.'], one_set: ['One set.', 'This will be one set.'],
  best_of_three_short: ['Best of three short sets.', 'This will be the best of three short sets.'], one_short_set: ['One short set.', 'This will be one short set.'],
  pro_set: ['Pro set. First to eight.', 'This will be a pro set. First to eight.'], tiebreak_match: ['Match tie-break. First to ten.', 'This will be a match tie-break. First to ten.'],
};

// "Fifteen–love", "Deuce", "Advantage Ana", or a tie-break's "Four–three, Ana". love: "Love–all" is said too.
function standing(s, who, love, way = 0) {
  const [a, b] = s.points;
  if (s.tiebreak) {
    if (a === b) return a || love ? line(`${cap(number(a))}–all.`, `tb_all_${a}`) : null;
    const lead = a > b ? 0 : 1;
    const hi = s.points[lead];
    const lo = s.points[other(lead)];
    const words = `${cap(number(hi))}–${number(lo)}`;
    return about(who, lead, (name) => [`${words}, `, name, '.'], [`${words}.`, `tb_${hi}_${lo}`]);
  }
  const server = serverNow(s);
  if (a >= 3 && b >= 3) {
    if (a === b) {
      if (!s.format.deciding) return line('Deuce.', 'score_deuce');
      return second(way) ? line('Deuce. Deciding point, receiver’s choice.', 'score_deuce_choice') : line('Deuce. Deciding point.', 'score_deuce_deciding');
    }
    const lead = a > b ? 0 : 1;
    const at = lead === server ? 'server' : 'receiver';
    return about(who, lead, (name) => ['Advantage ', name, '.'], [`Advantage, ${at}.`, `advantage_${at}`]);
  }
  const mine = s.points[server];
  const theirs = s.points[other(server)];
  if (mine === theirs) return mine || love ? line(`${cap(SCORE[mine])}–all.`, `score_${SCORE[mine]}_all`) : null;
  return line(`${cap(SCORE[mine])}–${SCORE[theirs]}.`, `score_${SCORE[mine]}_${SCORE[theirs]}`);
}

/* The games after a game: "First game.", "Three games all.", "Ana leads three games to two."; on the second wording the
   set is named too ("Three games all, first set."), and the first game goes to whoever won it ("Ana leads one game to
   love."). */
function gamesLine(s, who, way = 0) {
  const [a, b] = s.games;
  const n = s.sets.length;
  const more = second(way) && s.format.sets !== 1;
  const lead = a > b ? 0 : 1;
  const tail = more ? `, ${IN_SET[n]}.` : '.';
  if (a + b === 1) {
    const first = [`${FIRST[n]}.`, `first_${n + 1}`];
    return second(way) ? about(who, lead, (name) => ['', name, ` ${leads(who, lead)} one game to love${n ? tail : '.'}`], first) : line(...first);
  }
  if (a === b) return line(`${cap(number(a))} ${a === 1 ? 'game' : 'games'} all${tail}`, `games_all_${a}${more ? `_in_${n + 1}` : ''}`);
  const hi = s.games[lead];
  const lo = s.games[other(lead)];
  const words = `${number(hi)} games to ${loveOr(lo)}${tail}`;
  // a side with no name is ahead with the set named only where it is recorded for them, as a name is
  const id = `games_${hi}_${lo}`;
  if (who.names[lead]) return whole(['', who.names[lead], ` ${leads(who, lead)} ${words}`], [id]);
  return more ? whole([cap(words), '', ''], [id]) : line(cap(words), id);
}

/* The games from the side of whoever serves next, as players say them to each other: "Three–four.", said after who that is, since the figures
   mean nothing until it is known whose they are (Francisco, 31 December 2026: "just call the score based on who's going to serve next… every
   so often you do this, and from time to time you do call the full player names"). When: a game whoever served has won, never a set's first,
   and no more than three in a row (score.js QUIET). */
function gamesShort(s) {
  const own = s.games[s.server];
  const their = s.games[other(s.server)];
  if (own === their) return line(`${cap(number(own))}–all.`, `tb_all_${own}`);
  return line(`${cap(loveOr(own))}–${loveOr(their)}.`, own > their ? `tb_${own}_${their}` : `result_${own}_${their}`);
}

function setsLine(s, who) {
  const [a, b] = s.won;
  if (a === b) return line('One set all.', 'sets_all');
  const lead = a > b ? 0 : 1;
  return about(who, lead, (name) => ['', name, ` ${leads(who, lead)} one set to love.`], ['One set to love.', 'sets_1_0']);
}

/* A finished set as the winner's result has it: "six–four", or a match tie-break's "ten–seven". A set to four or to eight has scores
   that one to six never does: won, all but one to love are said with the same words from a tie-break; lost, or to love, they have
   recordings of their own. */
function result(set, winner) {
  const g = set.match ? set.tiebreak : set.games;
  const [x, y] = [g[winner], g[other(winner)]];
  const say = set.match ? number : loveOr;
  const most = Math.max(x, y);
  const short = !set.match && most !== GAMES && most !== GAMES + 1;
  return { words: `${say(x)}–${say(y)}`, id: short && x > y && y ? `tb_${x}_${y}` : `result_${x}_${y}` };
}

/* Who is being called. names: each side's as it is written ('' for none). many: whether it is two people, who "lead". */
export const whoFor = (names, many = names.map((n) => n.includes(' & '))) => ({ names, many });

// "Priya to serve.", or nobody for a side with no name. As a game begins, "Priya serving." too.
export const toServe = (name, way = 0) => (name ? whole(['', name, half(way + 1) ? ' serving.' : ' to serve.'], []) : null);

// The set that decides it, as an umpire opens it: "Final set. Priya to serve."
const finalSet = () => line('Final set.', 'final_set');

const WON_BY = [['Game, set and match, ', 'Game, set and match.', 'match'], ['Game, set, match, ', 'Game, set, match.', 'match_b'], ['Game, set and match to ', 'Game, set and match.', 'match']];

/* What the umpire says after a point. `state` and `events` are point()'s. ends: whether "Change ends." is said. way:
   which wording. server: who serves the game now beginning (toServe), said last. brief: the same, whether or not that is asked for, to open the
   short call of a game's end with; left out, a game always ends with the names. */
export function announce(state, events, who, { ends = true, way = 0, server = null, brief = null } = {}) {
  const has = (type) => events.find((e) => e.type === type);
  const out = [];
  const match = has('match');
  const set = has('set');
  const game = has('game');
  const short = !!brief && !!game && state.quiet > 0;
  if (match) {
    const w = match.winner;
    const [words, plain, id] = pick(WON_BY, way);
    out.push(about(who, w, (name) => [words, name, '.'], [plain, id]));
    const results = state.sets.map((x) => result(x, w));
    const sets = `${cap(results.map((r) => r.words).join(', '))}.`;
    // of more than one set, recorded for the match it ends
    out.push(results.length > 1 ? whole([sets, '', ''], results.map((r) => r.id)) : line(sets, results[0].id));
    return out;
  }
  if (set) {
    const w = set.winner;
    const last = state.sets[state.sets.length - 1];
    const n = state.sets.length;
    const nth = SET[n - 1];
    out.push(half(way) ? about(who, w, (name) => [`${cap(nth)} set to `, name, '.'], [`${cap(nth)} set.`, `set_${n}_b`])
      : about(who, w, (name) => [`Game and ${nth} set, `, name, '.'], [`Game and ${nth} set.`, `set_${n}`]));
    out.push(line(`${cap(number(last.games[w]))} games to ${loveOr(last.games[other(w)])}.`, `games_${last.games[w]}_${last.games[other(w)]}`));
    out.push(setsLine(state, who));
    if (has('tiebreak')) out.push(line(LENGTHS.tiebreak_match[0], 'tiebreak_match'));
  } else if (short) out.push({ ...brief, say: ['game'] }, gamesShort(state)); // "Game." until their name is recorded
  else if (game) {
    const w = game.winner;
    out.push(about(who, w, (name) => [half(way) ? 'Game to ' : 'Game, ', name, '.'], ['Game.', 'game']));
    // at six all the tie-break says which set this is by itself
    out.push(gamesLine(state, who, has('tiebreak') ? 0 : way));
    if (has('tiebreak')) out.push(line(...TIEBREAK[half(way)]));
  } else if (has('point')) {
    out.push(standing(state, who, false, way));
  }
  if (ends && has('ends')) out.push(line(...pick(ENDS, way)));
  if (set && !has('tiebreak') && state.won[0] === state.won[1]) out.push(finalSet());
  if (server && game && !short) out.push(server);
  return out.filter(Boolean);
}

/* At one set all they may agree, before the next begins, to settle it with a match tie-break rather than a set, or with the set after
   all (match.js settle): which it now is, and who serves. */
export const settled = (state, server) => [state.tiebreak ? line(LENGTHS.tiebreak_match[0], 'tiebreak_match') : finalSet(), server].filter(Boolean);

/* Its rules changed as it is played, or taken up again once it was over (match.js playUnder): how long it now is, where that has changed, and
   how it stands. */
export const playedOn = (state, who, long, server, way = 0) => [long ? length(state.format, 0) : null, ...say(state, who, way), server].filter(Boolean);

/* A match ended before it was won (Francisco, 30 December 2026, offered an ending for every match: "Yes"): play ends there, and how it
   stands; or a side couldn't go on, and the other has won it. One sentence and the score, no more, as somebody may be hurt or well beaten.
   A retirement is worded much as American officials have it ("Ms. Smith is retiring due to an injury. Jones wins"); for a match only left
   unfinished nobody has any words, so those are Umpire's own. What names the players is what the last games were called with, recorded
   already; who retires is recorded ahead (ahead.js), always followed by the one wording. */
export function closing(s, who, retired = null, way = 0) {
  if (retired == null) return [line(...pick(STOPS, way)), ...stands(s, who, way)];
  const [words, plain, id] = WON_BY[0];
  return [
    about(who, retired, (name) => ['', name, ` ${who.many[retired] ? 'retire' : 'retires'}.`], ['The match ends with a retirement.', 'retires']),
    about(who, other(retired), (name) => [words, name, '.'], [plain, id]),
  ];
}
/* How it stands as it is left: the sets, the games of the one being played, and a tie-break's points. The points of a game nobody won
   count for nothing, so they aren't said. */
function stands(s, who, way) {
  const [a, b] = s.games;
  const out = [s.sets.length ? setsLine(s, who) : null];
  // whose sets they are has just been said: a score the other side is ahead in is said only with their name, or it is heard as the same side's
  const theirs = ([x, y], l) => (!l || x === y || s.won[0] === s.won[1] || x > y === s.won[0] > s.won[1] ? l : who.names[x > y ? 0 : 1] ? { ...l, say: [] } : null);
  // "First game." is no way to say how a match stands: one game is said only of somebody with a name
  if (a + b === 1) out.push(who.names[a ? 0 : 1] ? { ...gamesLine(s, who, 1), say: [] } : null);
  else if (a + b) out.push(theirs(s.games, gamesLine(s, who, s.tiebreak ? 0 : way)));
  if (s.tiebreak) out.push(theirs(s.points, standing(s, who, false, way)));
  return out.filter(Boolean);
}

/* The coin toss, called twice: who has won it, as the coin settles (Francisco, 26 December 2026: "audio that announces the
   winner. Variations so it doesn't become repetitive"), and what they chose. way: which of the wordings, a new one each toss.
   A side with no name, or none recorded, is named as the scoreboard has it, so a winner is always called. */
const WON = [
  (n, two) => ['', n, ` ${two ? 'win' : 'wins'} the toss.`],
  (n) => ['The toss goes to ', n, '.'],
  (n, two) => ['', n, ` ${two ? 'have' : 'has'} won the toss.`],
  (n) => ['And it’s ', n, '.'],
  (n) => ['The toss is won by ', n, '.'],
];
const NAMELESS = {
  you: [['You win the toss.', 'toss_you'], ['The toss is yours.', 'toss_yours'], ['You have won the toss.', 'toss_you_have'], ['The toss goes to you.', 'toss_to_you']],
  opponent: [['Your opponent wins the toss.', 'toss_opponent'], ['The toss goes to your opponent.', 'toss_to_opponent'], ['Your opponent has won the toss.', 'toss_opponent_has']],
  opponents: [['Your opponents win the toss.', 'toss_opponents'], ['The toss goes to your opponents.', 'toss_to_opponents'], ['Your opponents have won the toss.', 'toss_opponents_have']],
};
export const TOSS_WAYS = 60; // as many as bring every list above round
export function tossWon(won, who, way = 0, doubles = false) {
  const name = who.names[won];
  const plain = pick(NAMELESS[won === 0 ? 'you' : doubles ? 'opponents' : 'opponent'], way);
  return [name ? whole(pick(WON, way)(name, who.many[won]), plain.slice(1)) : line(...plain)];
}
// What they chose (serve: to serve), told once whoever won has been named: "Ana elected to serve."
const CHOSE = [['elected to serve.', 'elected to receive.'], ['chose to serve.', 'chose to receive.'], ['will serve first.', 'will receive.']];
export function tossed(won, serve, who, way = 0) {
  const name = who.names[won];
  if (!name) return [];
  const [first, then] = pick(CHOSE, way);
  return [whole(['', name, ` ${serve ? first : then}`], [])];
}

// What is to be played: "Best of three sets.", "One short set.", "Pro set. First to eight."
function length({ sets, games }, way) {
  const id = games === 0 ? 'tiebreak_match' : games > GAMES ? 'pro_set' : games < GAMES ? (sets === 1 ? 'one_short_set' : 'best_of_three_short') : sets === 1 ? 'one_set' : 'best_of_three';
  return second(way) ? line(LENGTHS[id][1], `${id}_b`) : line(LENGTHS[id][0], id);
}
// Before the first point: "Best of three sets. Ana to serve. Play." server: toServe's.
export function opening(state, server, way = 0) {
  return [
    length(state.format, way),
    server,
    line(...pick(PLAY, way)),
  ].filter(Boolean);
}

/* The warm-up before a match, called as it starts and once it is over, by its clock or by hand (Francisco, 30 December 2026: "on start have a
   line saying it has started as well as one for when it finishes. The tennis broker has many lines for this"). It starts in The Tennis
   Broker's own words and recordings, those of them for one court (its packages/core/src/courtCalls.js warmUpStart). Its end has words of its
   own, as what comes next is the toss (screens/Opening.js), not a round: "this one should say prepare for the match and suggest the toss". */
const WARM_UP = [
  ['Players, the warm-up is about to begin. The clock starts now.', 'warm_up'],
  ['Players, the warm-up will now begin. The clock starts now.', 'warm_up_b'],
  ['Players, the warm-up is now under way. The clock is running.', 'warm_up_c'],
  ['Players, you may now begin your warm-up. The clock starts now.', 'warm_up_d'],
  ['Players, the warm-up period is about to begin. The clock starts now.', 'warm_up_e'],
];
const WARMED_UP = [
  ['Players, the warm-up is complete. Please prepare for the match, and come to the net for the toss.', 'warmed_up'],
  ['Players, that is the end of the warm-up. Please come to the net for the toss, and prepare to play.', 'warmed_up_b'],
  ['Time, players. The warm-up is over. Please make your way to the net for the toss, and get ready for the match.', 'warmed_up_c'],
  ['Players, that concludes the warm-up. The match is about to begin. Please come to the net for the toss.', 'warmed_up_d'],
  ['Players, the warm-up has ended. It is time for the toss. Please come to the net, and get ready for the match.', 'warmed_up_e'],
  ['Players, the warm-up has finished. Please prepare to play, and make your way to the net for the toss.', 'warmed_up_f'],
];
export const warmUp = (way = 0) => [line(...pick(WARM_UP, way))];
export const warmedUp = (way = 0) => [line(...pick(WARMED_UP, way))];

// With 30 seconds of a change of ends or a set's rest to go: "Time. Priya to serve."
export const time = (server, way = 0) => [line(...pick(TIME, way)), server].filter(Boolean);

// The court's time nearly up (match.js courtLefts), with ten and with five minutes to go: "Ten minutes remaining."
const REMAIN = { 10: ['Ten minutes remaining.', 'Ten minutes left on court.'], 5: ['Five minutes remaining.', 'Five minutes left on court.'] };
export const courtLeft = (minutes, way = 0) => [second(way) ? line(REMAIN[minutes][1], `left_${minutes}_b`) : line(REMAIN[minutes][0], `left_${minutes}`)];

// A serve that misses. Said only for those who ask for it (Francisco, 24 December 2026: "There's no need for the umpire to
// say fault (should be optional)").
// It is only said of the first: a second is called as the score it makes, and no more (Francisco, 31 December 2026: "instead of saying fold
// and then giving the players the new score… just jump into the new score altogether").
export const faulted = () => [line('Fault.', 'fault')];

// A let, said where faults are: the serve is played again, the first or the second.
export const replayed = (again) => [again ? line('Let, second service.', 'let_second') : line('Let, first service.', 'let_first')];

// Say It Again: the score as it stands, the games too between games. After a match, its result.
export function say(state, who, way = 0, server = null) {
  if (state.over) return announce(state, [{ type: 'match', winner: state.winner }], who, { way });
  const now = standing(state, who, false, way);
  if (now) return [now];
  const [a, b] = state.games;
  if (state.tiebreak) return [state.tiebreak.match ? line(LENGTHS.tiebreak_match[0], 'tiebreak_match') : line(...TIEBREAK[0])];
  if (a + b) return [gamesLine(state, who, way)];
  if (state.sets.length) return [setsLine(state, who)];
  return opening(state, server, way);
}

// A point taken back: "Correction. Fifteen–all."
export const correction = (state, who) => [line('Correction.', 'correction'), standing(state, who, true, 0)].filter(Boolean);

export const words = (call) => call.map((l) => l.words).join(' ');

/* Every sentence with a name in it, whichever wording and whatever the score: what there may be to record again for somebody whose
   name came out wrong. */
export function linesOf(name) {
  const who = whoFor([name.split(' and ').join(' & '), '']);
  const out = [];
  const at = (games, n, sets = 3) => ({ games, sets: Array(n).fill(null), format: { sets } });
  const add = (...lines) => out.push(...lines.filter((l) => l && l.own));
  add(standing({ points: [4, 3], games: [0, 0], sets: [], server: 0, format: {} }, who, false));
  for (let hi = 1; hi <= 20; hi++) for (let lo = 0; lo < hi; lo++) if (hi <= 10 || hi - lo === 1) add(standing({ tiebreak: {}, points: [hi, lo] }, who, false));
  for (let hi = 1; hi <= PRO; hi++) for (let lo = 0; lo < hi; lo++) for (let n = 0; n < 3; n++) for (const way of [0, 1]) add(gamesLine(at([hi, lo], n), who, way), gamesLine(at([hi, lo], n, 1), who, way));
  add(setsLine({ won: [1, 0] }, who), toServe(who.names[0]), toServe(who.names[0], 1), closing(null, who, 0)[0]);
  for (const t of ['Game, ', 'Game to ', ...WON_BY.map(([x]) => x), ...SET.flatMap((x) => [`Game and ${x} set, `, `${cap(x)} set to `])]) add(whole([t, who.names[0], '.'], []));
  WON.forEach((_, way) => add(...tossWon(0, who, way)));
  CHOSE.forEach((_, way) => { for (const serve of [true, false]) add(...tossed(0, serve, who, way)); });
  return [...new Map(out.map((l) => [l.words, l])).values()];
}

/* ---------- every recording ---------- */

/* Each recording's words, as The Tennis Broker is asked to say them: what is built into the app, the same for
   everyone, each a whole phrase. */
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
  add('score_deuce_choice', 'Deuce. Deciding point, receiver’s choice.');
  add('advantage_server', 'Advantage, server.');
  add('advantage_receiver', 'Advantage, receiver.');
  add('game', 'Game.');
  FIRST.forEach((t, i) => add(`first_${i + 1}`, `${t}.`));
  for (let hi = 2; hi <= GAMES; hi++) {
    for (let lo = 0; lo < hi; lo++) {
      add(`games_${hi}_${lo}`, `${cap(number(hi))} games to ${loveOr(lo)}.`);
    }
  }
  // the games of a pro set past where a set to six ends, which has no other set to name
  for (let hi = GAMES; hi <= PRO; hi++) {
    for (let lo = hi === PRO ? PRO - 1 : 0; lo < hi; lo++) {
      add(`games_${hi}_${lo}`, `${cap(number(hi))} games to ${loveOr(lo)}.`);
    }
  }
  for (let n = GAMES + 1; n <= PRO; n++) add(`games_all_${n}`, `${cap(number(n))} games all.`);
  for (let n = 1; n <= GAMES; n++) add(`games_all_${n}`, `${cap(number(n))} ${n === 1 ? 'game' : 'games'} all.`);
  // at six all the tie-break says which set it is
  for (let n = 1; n < GAMES; n++) IN_SET.forEach((set, i) => add(`games_all_${n}_in_${i + 1}`, `${cap(number(n))} ${n === 1 ? 'game' : 'games'} all, ${set}.`));
  const sets = [[6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [7, 5], [7, 6]];
  for (const [w, l] of sets) add(`games_${w}_${l}`, `${cap(number(w))} games to ${loveOr(l)}.`);
  for (const n of [1, 2]) {
    add(`set_${n}`, `Game and ${SET[n - 1]} set.`);
    add(`set_${n}_b`, `${cap(SET[n - 1])} set.`);
  }
  add('sets_1_0', 'One set to love.');
  add('sets_all', 'One set all.');
  for (const [text, id] of [...TIEBREAK, ...ENDS, ...TIME, ...PLAY, ...WARM_UP, ...WARMED_UP, ...STOPS]) add(id, text);
  add('final_set', 'Final set.');
  add('retires', 'The match ends with a retirement.');
  // a tie-break's points: every score up to nine, then two clear, as far as fifteen
  for (let hi = 1; hi <= 9; hi++) for (let lo = 0; lo < hi; lo++) add(`tb_${hi}_${lo}`, `${cap(number(hi))}–${number(lo)}.`);
  for (let hi = 10; hi <= 15; hi++) add(`tb_${hi}_${hi - 1}`, `${cap(number(hi))}–${number(hi - 1)}.`);
  for (let n = 0; n <= 14; n++) add(`tb_all_${n}`, `${cap(number(n))}–all.`);
  for (const [, text, id] of WON_BY) add(id, text);
  for (const [w, l] of sets) {
    add(`result_${w}_${l}`, `${cap(number(w))}–${loveOr(l)}.`);
    add(`result_${l}_${w}`, `${cap(loveOr(l))}–${number(w)}.`);
  }
  // and those a game's end is called with from the side of whoever serves next: behind, as ahead has a tie-break's
  for (let l = 2; l < PRO; l++) for (let w = 0; w < l; w++) if (l - w === 1 || l <= GAMES - 1 || l === PRO - 1) add(`result_${w}_${l}`, `${cap(loveOr(w))}–${loveOr(l)}.`);
  for (const [w, l] of [[4, 0], [8, 0], [0, 4], [1, 4], [2, 4], [3, 5], [4, 5]]) add(`result_${w}_${l}`, `${cap(loveOr(w))}–${loveOr(l)}.`);
  for (let l = 0; l <= 8; l++) add(`result_10_${l}`, `Ten–${number(l)}.`);
  for (let w = 11; w <= 16; w++) add(`result_${w}_${w - 2}`, `${cap(number(w))}–${number(w - 2)}.`);
  add('correction', 'Correction.');
  add('fault', 'Fault.');
  add('let_first', 'Let, first service.');
  add('let_second', 'Let, second service.');
  for (const [n, [text, other]] of [...Object.entries(REMAIN).map(([m, x]) => [`left_${m}`, x]), ...Object.entries(LENGTHS)]) {
    add(n, text);
    add(`${n}_b`, other);
  }
  for (const list of Object.values(NAMELESS)) for (const [text, id] of list) add(id, text);
  return out;
}

/* Not a word of the umpire's: the coin itself, off the thumb, round in the air and down (tools/coin.py makes it), played before whoever
   won it is called. There are five of it: each is heard once before any comes round again, in an order shuffled each time round, and the
   one just heard never opens the next. have(id): whether it is there. */
export const COINS = ['coin', 'coin_t2', 'coin_t3', 'coin_t4', 'coin_t5'];
export function coins(have, random = Math.random) {
  let left = [];
  let last = null;
  return () => {
    const all = COINS.filter(have);
    if (all.length < 2) return all[0] || null;
    if (!left.length) {
      left = all.slice();
      for (let i = left.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [left[i], left[j]] = [left[j], left[i]];
      }
      if (left[0] === last) left.push(left.shift());
    }
    last = left.shift();
    return last;
  };
}
