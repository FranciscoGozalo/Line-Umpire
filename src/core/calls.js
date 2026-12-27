/* What the umpire says, in The Tennis Broker voice, and which recordings say it.

   The words follow the ITF's procedure for chair umpires: the server's score first ("Fifteen–love"), "Advantage Ana",
   "Game, Ana. Ana leads three games to two.", zero rather than love in a tie-break, with the leader named after the
   score ("Four–three, Ana").

   A call is a list of sentences, each { words, say }: the words for the screen, and the recordings that say them, one
   after another. The score's own words are the same for everyone, so each is recorded once and built into the app; a
   name is recorded once for whoever has it and joined in. '@0' and '@1' stand for a side's name where a sentence ends
   on it ("Game, Ana."), '@0+' and '@1+' where the sentence goes on ("Ana leads…"); '@2' to '@5' are the players' own, two
   to a side ("Priya to serve."; match.js voices has all six).

   A side whose name isn't typed, or isn't recorded yet, is called without it: "Advantage, server." Whatever has no
   recording is left unsaid, never said by another voice (Francisco, 23 December 2026: "The voice must be the tennis
   broker"). The Apple Watch has the same rules in Swift (targets/watch/Calls.swift), held to these by
   test/golden.json.

   No call wears thin (Francisco, 24 December 2026: "So that it doesn't become repetitive, I need variations in how the
   lines are said, as a real umpire would"). An umpire's score never changes its words, only how it is said; round it,
   a few sentences have a second wording umpires use ("Ana leads three games to two, first set."). So:
     way    which wording: it turns with every game (match.js wayOf), so no two games running are called alike.
     takes  how many times the same words are recorded, each said differently (takesOf): the Watch goes through them all
            in a new order each time round, never one twice running (Takes, below).

   Said for those who want them, each with a switch of its own: who serves, as each game begins ("Priya to serve.";
   Francisco, 25 December 2026: "Add the says who's serving"), a serve that misses and a let, the change of ends, and
   "Time", with 30 seconds of a change of ends to go. */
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

/* A sentence about a side: on the screen with its name where one is typed, and said with it where it is recorded.
   named and plain are each [words, ...recordings]. */
function about(who, side, named, plain) {
  const [words] = who.names[side] ? named : plain;
  const [, ...say] = who.said[side] ? named : plain;
  return { words, say };
}

// "Ana leads", "Ana & Ben lead": on the screen, that is; the recordings have only the one.
const leads = (name) => `${name} ${name.includes(' & ') ? 'lead' : 'leads'}`;

// Whether the call is on its second wording. A match of one set has no set to name, so its games keep to the first.
const second = (way) => way % 2 === 1;

// "Fifteen–love", "Deuce", "Advantage Ana", or a tie-break's "Four–three, Ana". love: "Love–all" is said too.
function standing(s, who, love, way = 0) {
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
    if (a === b) {
      if (!s.format.deciding) return line('Deuce.', 'score_deuce');
      return second(way) ? line('Deuce. Deciding point, receiver’s choice.', 'score_deuce_choice') : line('Deuce. Deciding point.', 'score_deuce_deciding');
    }
    const lead = a > b ? 0 : 1;
    const at = lead === server ? 'server' : 'receiver';
    return about(who, lead, [`Advantage ${who.names[lead]}.`, 'advantage', `@${lead}`], [`Advantage, ${at}.`, `advantage_${at}`]);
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
  if (a + b === 1) {
    const first = [`${FIRST[n]}.`, `first_${n + 1}`];
    if (!second(way)) return line(...first);
    const later = n ? [`, ${IN_SET[n]}.`, 'leads_1_0_on', `in_set_${n + 1}`] : ['.', 'leads_1_0'];
    return about(who, lead, [`${leads(who.names[lead])} one game to love${later[0]}`, `@${lead}+`, ...later.slice(1)], first);
  }
  const tail = more ? `, ${IN_SET[n]}.` : '.';
  const on = more ? '_on' : '';
  const rest = more ? [`in_set_${n + 1}`] : [];
  if (a === b) return line(`${cap(number(a))} ${a === 1 ? 'game' : 'games'} all${tail}`, `games_all_${a}${on}`, ...rest);
  const hi = s.games[lead];
  const lo = s.games[other(lead)];
  const words = `${number(hi)} games to ${loveOr(lo)}${tail}`;
  return about(who, lead, [`${leads(who.names[lead])} ${words}`, `@${lead}+`, `leads_${hi}_${lo}${on}`, ...rest], [cap(words), `games_${hi}_${lo}${on}`, ...rest]);
}

function setsLine(s, who) {
  const [a, b] = s.won;
  if (a === b) return line('One set all.', 'sets_all');
  const lead = a > b ? 0 : 1;
  return about(who, lead, [`${leads(who.names[lead])} one set to love.`, `@${lead}+`, 'leads_set'], ['One set to love.', 'sets_1_0']);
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

/* Who is being called: names, a side's name as it is written ('' for none), and said, whether the umpire can say it
   (it is recorded). */
export const whoFor = (names, said = [true, true]) => ({ names, said: [0, 1].map((i) => !!names[i] && !!said[i]) });

// "Priya to serve." at: which of the match's names it is (match.js voices); nobody for a side with no name.
export const toServe = (name, said, at) => (name ? { words: `${name} to serve.`, say: said ? [`@${at}+`, 'to_serve'] : [] } : null);

/* What the umpire says after a point. `state` and `events` are point()'s. ends: whether "Change ends." is said. way:
   which wording. server: who serves the game now beginning (toServe), said last. */
export function announce(state, events, who, { ends = true, way = 0, server = null } = {}) {
  const has = (type) => events.find((e) => e.type === type);
  const out = [];
  const match = has('match');
  const set = has('set');
  const game = has('game');
  if (match) {
    const w = match.winner;
    const [words, id] = second(way) ? ['Game, set, match', 'match_b'] : ['Game, set and match', 'match'];
    out.push(about(who, w, [`${words}, ${who.names[w]}.`, id, `@${w}`], [`${words}.`, id]));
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
    // at six all the tie-break says which set this is by itself
    out.push(gamesLine(state, who, has('tiebreak') ? 0 : way));
    if (has('tiebreak')) out.push(line('Tie-break.', 'tiebreak'));
  } else if (has('point')) {
    out.push(standing(state, who, false, way));
  }
  if (ends && has('ends')) out.push(second(way) ? line('Change ends, please.', 'ends_b') : line('Change ends.', 'ends'));
  if (server && game) out.push(server);
  return out.filter(Boolean);
}

/* The coin toss, called twice: who has won it, as the coin settles (Francisco, 26 December 2026: "audio that announces the
   winner. Variations so it doesn't become repetitive"), and what they chose. way: which of the wordings, a new one each toss.
   A side with no name, or none recorded, is named as the scoreboard has it, so a winner is always called. */
const pick = (list, way) => list[((way % list.length) + list.length) % list.length];
const WON = [
  (n, two) => [`${n} ${two ? 'win' : 'wins'} the toss.`, '@+', two ? 'toss_win' : 'toss_wins'],
  (n) => [`The toss goes to ${n}.`, 'toss_goes', '@'],
  (n, two) => [`${n} ${two ? 'have' : 'has'} won the toss.`, '@+', two ? 'toss_have' : 'toss_has'],
  (n) => [`And it’s ${n}.`, 'toss_its', '@'],
  (n) => [`The toss is won by ${n}.`, 'toss_by', '@'],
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
  if (!name) return [line(...plain)];
  const [words, ...say] = pick(WON, way)(name, name.includes(' & '));
  return [{ words, say: who.said[won] ? say.map((id) => (id === '@' ? `@${won}` : id === '@+' ? `@${won}+` : id)) : plain.slice(1) }];
}
/* What they chose (serve: to serve). called: the winner has just been named, so the toss isn't told again: "Ana elected to
   serve."; else "Ana won the toss and elected to serve." */
const CHOSE = [['elected to serve.', 'elected to receive.', ''], ['chose to serve.', 'chose to receive.', '_b'], ['will serve first.', 'will receive.', '_c']];
export function tossed(won, serve, who, way = 0, called = false) {
  const name = who.names[won];
  if (!name) return [];
  const what = serve ? 'serve' : 'receive';
  const [first, then, take] = called ? pick(CHOSE, way) : CHOSE[second(way) ? 1 : 0];
  const does = serve ? first : then;
  return [{ words: `${name} ${called ? '' : 'won the toss and '}${does}`, say: who.said[won] ? [`@${won}+`, `${called ? 'pick' : 'toss'}_${what}${take}`] : [] }];
}

// What is to be played: "Best of three sets.", "One short set.", "Pro set. First to eight."
function length({ sets, games }) {
  if (games === 0) return line('Match tie-break. First to ten.', 'tiebreak_match');
  if (games > GAMES) return line('Pro set. First to eight.', 'pro_set');
  if (games < GAMES) return sets === 1 ? line('One short set.', 'one_short_set') : line('Best of three short sets.', 'best_of_three_short');
  return sets === 1 ? line('One set.', 'one_set') : line('Best of three sets.', 'best_of_three');
}
// Before the first point: "Best of three sets. Ana to serve. Play." server: toServe's.
export function opening(state, server, way = 0) {
  return [
    length(state.format),
    server,
    second(way) ? line('Ready? Play.', 'play_b') : line('Play.', 'play'),
  ].filter(Boolean);
}

// With 30 seconds of a change of ends or a set's rest to go: "Time. Priya to serve."
export const time = (server) => [line('Time.', 'time'), server].filter(Boolean);

// The court's time nearly up (match.js courtLefts), with ten and with five minutes to go: "Ten minutes remaining."
const REMAIN = { 10: 'Ten minutes remaining.', 5: 'Five minutes remaining.' };
export const courtLeft = (minutes) => [line(REMAIN[minutes], `left_${minutes}`)];

// A serve that misses. Said only for those who ask for it (Francisco, 24 December 2026: "There's no need for the umpire to
// say fault (should be optional)"); a second is followed by the score it makes.
export const faulted = () => [line('Fault.', 'fault')];

// A let, said where faults are: the serve is played again, the first or the second.
export const replayed = (again) => [again ? line('Let, second service.', 'let_second') : line('Let, first service.', 'let_first')];

// Say It Again: the score as it stands, the games too between games. After a match, its result.
export function say(state, who, way = 0, server = null) {
  if (state.over) return announce(state, [{ type: 'match', winner: state.winner }], who, { way });
  const now = standing(state, who, false, way);
  if (now) return [now];
  const [a, b] = state.games;
  if (state.tiebreak) return [state.tiebreak.match ? line('Match tie-break. First to ten.', 'tiebreak_match') : line('Tie-break.', 'tiebreak')];
  if (a + b) return [gamesLine(state, who, way)];
  if (state.sets.length) return [setsLine(state, who)];
  return opening(state, server, way);
}

// A point taken back: "Correction. Fifteen–all.", or "Correction. The score is, fifteen–all."
export const correction = (state, who, way = 0) => {
  const now = standing(state, who, true, 0);
  return [second(way) ? line('Correction. The score is,', 'correction_is') : line('Correction.', 'correction'), now].filter(Boolean);
};

/* The sentences that can be said with these recordings, in order (have(id): whether a recording is there; a name's
   is '@0' and so on, as said decides). A sentence is said whole or not at all. */
export const sayable = (call, have) => call.filter((l) => l.say.length && l.say.every((id) => id.startsWith('@') || have(id)));
// read as one: after a comma the next goes on ("The score is, fifteen–all.")
export const words = (call) => call.map((l, i) => (i && call[i - 1].words.endsWith(',') ? l.words.charAt(0).toLowerCase() + l.words.slice(1) : l.words)).join(' ');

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
  add('score_deuce_choice', 'Deuce. Deciding point, receiver’s choice.');
  add('advantage', 'Advantage,');
  add('advantage_server', 'Advantage, server.');
  add('advantage_receiver', 'Advantage, receiver.');
  add('game_to', 'Game,');
  add('game', 'Game.');
  FIRST.forEach((t, i) => add(`first_${i + 1}`, `${t}.`));
  IN_SET.forEach((t, i) => add(`in_set_${i + 1}`, `${t}.`));
  add('leads_1_0', 'leads one game to love.');
  add('leads_1_0_on', 'leads one game to love,');
  for (let hi = 2; hi <= GAMES; hi++) {
    for (let lo = 0; lo < hi; lo++) {
      if (hi === GAMES && lo < GAMES - 1) continue; // the set is won: never "leads six games to four"
      for (const [on, end] of [['', '.'], ['_on', ',']]) {
        add(`leads_${hi}_${lo}${on}`, `leads ${number(hi)} games to ${loveOr(lo)}${end}`);
        add(`games_${hi}_${lo}${on}`, `${cap(number(hi))} games to ${loveOr(lo)}${end}`);
      }
    }
  }
  // the games of a pro set past where a set to six ends, which has no other set to name
  for (let hi = GAMES; hi <= PRO; hi++) {
    for (let lo = hi === PRO ? PRO - 1 : 0; lo < hi; lo++) {
      if (!out.has(`leads_${hi}_${lo}`)) add(`leads_${hi}_${lo}`, `leads ${number(hi)} games to ${loveOr(lo)}.`);
      add(`games_${hi}_${lo}`, `${cap(number(hi))} games to ${loveOr(lo)}.`);
    }
  }
  for (let n = GAMES + 1; n <= PRO; n++) add(`games_all_${n}`, `${cap(number(n))} games all.`);
  for (let n = 1; n <= GAMES; n++) {
    add(`games_all_${n}`, `${cap(number(n))} ${n === 1 ? 'game' : 'games'} all.`);
    if (n < GAMES) add(`games_all_${n}_on`, `${cap(number(n))} ${n === 1 ? 'game' : 'games'} all,`);
  }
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
  add('match_b', 'Game, set, match,');
  for (const [w, l] of sets) {
    add(`result_${w}_${l}`, `${cap(number(w))}–${loveOr(l)}.`);
    add(`result_${l}_${w}`, `${cap(loveOr(l))}–${number(w)}.`);
  }
  for (const [w, l] of [[4, 0], [8, 0], [0, 4], [1, 4], [2, 4], [3, 5], [4, 5]]) add(`result_${w}_${l}`, `${cap(loveOr(w))}–${loveOr(l)}.`);
  for (let l = 0; l <= 8; l++) add(`result_10_${l}`, `Ten–${number(l)}.`);
  for (let w = 11; w <= 16; w++) add(`result_${w}_${w - 2}`, `${cap(number(w))}–${number(w - 2)}.`);
  add('ends', 'Change ends.');
  add('ends_b', 'Change ends, please.');
  add('correction', 'Correction.');
  add('correction_is', 'Correction. The score is,');
  add('fault', 'Fault.');
  add('let_first', 'Let, first service.');
  add('let_second', 'Let, second service.');
  add('time', 'Time.');
  for (const n of [10, 5]) add(`left_${n}`, REMAIN[n]);
  add('to_serve', 'to serve.');
  add('best_of_three', 'Best of three sets.');
  add('one_set', 'One set.');
  add('best_of_three_short', 'Best of three short sets.');
  add('one_short_set', 'One short set.');
  add('pro_set', 'Pro set. First to eight.');
  add('play', 'Play.');
  add('play_b', 'Ready? Play.');
  add('toss_serve', 'won the toss and elected to serve.');
  add('toss_receive', 'won the toss and elected to receive.');
  add('toss_serve_b', 'won the toss and chose to serve.');
  add('toss_receive_b', 'won the toss and chose to receive.');
  for (const two of [false, true]) {
    for (const make of WON) {
      const [text, ...say] = make('*', two);
      const named = say[0] === '@+';
      add(say[named ? 1 : 0], named ? text.slice(2) : text.replace(' *.', ','));
    }
  }
  for (const list of Object.values(NAMELESS)) for (const [text, id] of list) add(id, text);
  for (const [first, then, take] of CHOSE) { add(`pick_serve${take}`, first); add(`pick_receive${take}`, then); }
  return out;
}

/* How many times each is recorded, by how often it is heard in a match: the points of a game over and over, a game's
   end and its next server some twenty times, the games once or twice, a tie-break's score or a result hardly ever. */
export function takesOf(id) {
  if (id === 'score_love_all') return 1;
  if (id === 'score_deuce_deciding' || id === 'score_deuce_choice') return 2;
  if (id.startsWith('score_') || id === 'advantage' || id === 'game_to' || id === 'fault' || id === 'to_serve') return 5;
  if (id === 'game' || id === 'time' || id.startsWith('advantage_')) return 4;
  if (id === 'coin') return 5;
  if (id.startsWith('tb_') || id.startsWith('result_') || /^games_(7_[0-4]|8_7)$/.test(id) || /^toss_(serve|receive|you|yours|to_|opponent)/.test(id)) return 1;
  if (id === 'ends' || id === 'correction' || id === 'play' || id.startsWith('in_set_') || id.startsWith('let_')) return 3;
  return 2;
}
// A name is heard more than anything: its recordings are made three times each.
export const NAME_TAKES = 3;
// The file of a recording's take: 'score_deuce', then 'score_deuce_t2', '_t3'…
export const takeId = (id, n) => (n > 1 ? `${id}_t${n}` : id);
export const takesFor = (id) => (id.startsWith('name_') ? NAME_TAKES : takesOf(id));

/* Which take is said next. Of those there (have(id)), each is said once before any comes round again, in an order
   shuffled each time round, and the one just said never opens the next. The Watch's twin is Takes in Calls.swift. */
export function takes(have, random = Math.random) {
  const left = {};
  const last = {};
  return (id) => {
    const all = [];
    for (let n = 1; n <= takesFor(id); n++) if (have(takeId(id, n))) all.push(takeId(id, n));
    if (all.length < 2) return all[0] || id;
    if (!left[id] || !left[id].length) {
      const order = all.slice();
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      if (order[0] === last[id]) order.push(order.shift());
      left[id] = order;
    }
    last[id] = left[id].shift();
    return last[id];
  };
}

/* Everything to record: { id, words, take } for each take of each. */
export function allTakes() {
  const out = [];
  for (const [id, text] of recordings()) for (let n = 1; n <= takesOf(id); n++) out.push({ id: takeId(id, n), words: text, take: n });
  return out;
}

/* Not a word of the umpire's: the coin itself, off the thumb, round in the air and down (tools/coin.py makes it). Kept and
   played as a recording is, before whoever won it is called. */
export const soundTakes = () => Array.from({ length: takesOf('coin') }, (_, n) => takeId('coin', n + 1));
