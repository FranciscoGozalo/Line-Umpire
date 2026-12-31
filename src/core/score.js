/* Keeping the score of a tennis match. Told who won each point, it works out the rest: games, sets, tie-breaks, who
   serves and when the players change ends. Nothing here speaks: the words are calls.js's.

   The Apple Watch keeps the score by itself with the same rules in Swift (targets/watch/Score.swift). The two are held
   together by test/golden.json: whole matches, point by point, that both must play exactly alike.

   Sides 0 and 1 are the two players, or the two pairs in doubles. Side 0 is the side of whoever keeps the score. */

export const GAMES = 6; // games to win a set, two clear; a tie-break at as many all
export const TIEBREAK_TO = 7;
export const MATCH_TIEBREAK_TO = 10;

/* The format:
     sets      3 (best of three) or 1
     games     6, or 4 for short sets; with one set 8 too, a pro set, and 0: no games at all, a match tie-break on its own
     final     'set' (the final set is a set like the others) or 'tiebreak' (a match tie-break to ten in its place)
     deciding  true: at deuce the next point wins the game (Sudden-Death Deuce)
     timed     true: the change of ends is timed (restAfter), which changes nothing in the score
     warm      true: a warm-up before it begins, which changes nothing in it either
     warmFor   how many minutes of it, kept only where that isn't the usual five (warmFor) */
export const FORMAT = { sets: 3, games: GAMES, final: 'set', deciding: false, timed: false, warm: false };

const other = (side) => 1 - side;

/* A game's end is called short where whoever served has won it, as is expected, and with the players' names where serve was broken; and with
   the names again after so many short ones in a row, so that they are never away for long. Eight games to seven, a pro set's last
   score but one, is never short: it has no recording. */
export const QUIET = 3;

const matchTiebreak = (first, end) => ({ to: MATCH_TIEBREAK_TO, first, end, match: true });

/* earlier: how it was played before its rules were changed (match.js change), the first of them first, each { to, format } as far as so many
   points: what was played under one stays as it was, and the next is played from there. */
export function newScore({ server = 0, format = {}, earlier = null } = {}) {
  const spans = earlier && earlier.length ? earlier : null;
  const all = { ...FORMAT, ...format, ...(spans ? spans[0].format : null) };
  return {
    format: all,
    server, // who serves this game
    end: 0, // which way round the players stand: it turns at each change of ends
    points: [0, 0],
    games: [0, 0],
    sets: [], // each finished set: { games: [a, b], tiebreak: null | [a, b], match: bool }
    won: [0, 0], // sets won
    tiebreak: all.games ? null : matchTiebreak(server, 0), // { to, first, end, match } while one is being played
    over: false,
    winner: null,
    quiet: 0, // how many games in a row have ended with the short call, the last among them (calls.js brief)
    // the rules still to come, each after so many points, and how many there have been
    ...(spans ? { later: spans.map((x, i) => ({ at: x.to, format: i + 1 < spans.length ? spans[i + 1].format : format })), played: 0 } : null),
  };
}
// A match's score before its first point, from which its points are played again.
export const fromLove = (match) => newScore({ server: match.setup.server, format: match.setup.format, earlier: match.earlier });

/* Played by other rules from here. What the next game is follows from them, where it hasn't begun: a tie-break at as many games all as a set
   is now to, none at four all in one now to six, and the match tie-break or the set at one set all. */
export function nowUnder(state, format) {
  const s = { ...state, format: { ...state.format, ...format } };
  if (s.over || !s.format.games || s.points[0] + s.points[1]) {
    // deuce is deuce, however often they have been there, where the next point now wins the game
    if (!s.over && !s.tiebreak && s.format.deciding && s.points[0] === s.points[1] && s.points[0] > 3) s.points = [3, 3];
    return s;
  }
  const [a, b] = s.games;
  const final = isFinal(s) && s.format.final === 'tiebreak' && a + b === 0;
  if (s.tiebreak) s.tiebreak = null;
  if (final) s.tiebreak = matchTiebreak(s.server, s.end);
  else if (a === b && a >= s.format.games && a > 0) s.tiebreak = { to: TIEBREAK_TO, first: s.server, end: s.end, match: false };
  return s;
}

export const setsToWin = (s) => (s.format.sets === 1 ? 1 : 2);
const isFinal = (s) => s.format.sets !== 1 && s.won[0] === 1 && s.won[1] === 1;

// Who serves the point about to be played. In a tie-break: one point, then two each.
export function serverNow(s) {
  if (!s.tiebreak) return s.server;
  const n = s.points[0] + s.points[1];
  return Math.floor((n + 1) / 2) % 2 === 0 ? s.tiebreak.first : other(s.tiebreak.first);
}

function endSet(s, winner, events, tiebreak) {
  const match = !!(s.tiebreak && s.tiebreak.match);
  s.sets = s.sets.concat([{ games: s.games.slice(), tiebreak, match }]);
  s.won = s.won.slice();
  s.won[winner]++;
  events.push({ type: 'set', winner });
  s.points = [0, 0];
  if (s.won[winner] >= setsToWin(s)) {
    s.over = true;
    s.winner = winner;
    s.tiebreak = null;
    events.push({ type: 'match', winner });
    return;
  }
  s.games = [0, 0];
}

function startFinal(s, events) {
  if (s.over || !isFinal(s) || s.format.final !== 'tiebreak') return;
  s.tiebreak = matchTiebreak(s.server, s.end);
  events.push({ type: 'tiebreak', match: true });
}

function endGame(s, winner, events) {
  s.games = s.games.slice();
  s.games[winner]++;
  events.push({ type: 'game', winner });
  if (s.tiebreak) {
    const tb = s.tiebreak;
    const points = s.points.slice();
    // a tie-break counts as one game: the next set starts from the ends opposite to those it started at
    const end = other(tb.end);
    const moved = end !== s.end;
    s.server = other(tb.first);
    // played at four all, in a set that has since become one to six: it was a game like the others
    if (!tb.match && s.games[winner] <= s.format.games) {
      s.points = [0, 0];
      s.tiebreak = null;
      s.end = end;
      if (moved) events.push({ type: 'ends' });
      return;
    }
    endSet(s, winner, events, points);
    s.tiebreak = null;
    s.end = end;
    startFinal(s, events);
    if (moved && !s.over) events.push({ type: 'ends' });
    return;
  }
  s.points = [0, 0];
  s.quiet = winner === s.server && s.games[0] + s.games[1] > 1 && s.games[winner] < 8 && s.quiet < QUIET ? s.quiet + 1 : 0;
  s.server = other(s.server);
  const odd = (s.games[0] + s.games[1]) % 2 === 1;
  if (odd) s.end = other(s.end);
  const { games } = s.format;
  if (s.games[winner] >= games && s.games[winner] - s.games[other(winner)] >= 2) {
    s.quiet = 0;
    endSet(s, winner, events, null);
    startFinal(s, events);
  } else if (s.games[0] === s.games[1] && s.games[0] >= games) {
    s.quiet = 0;
    s.tiebreak = { to: TIEBREAK_TO, first: s.server, end: s.end, match: false };
    events.push({ type: 'tiebreak', match: false });
  }
  if (odd && !s.over) events.push({ type: 'ends' });
}

/* A point to side 0 or 1. Returns { state, events }: a new state, and what happened, in order ('point', 'game', 'set',
   'match', 'tiebreak' for one starting, 'ends' for a change of ends). A match that is over takes no more. */
export function point(state, winner) {
  if (state.over) return { state, events: [] };
  const next = played(state, winner);
  if (!state.later) return next;
  const s = { ...next.state, played: state.played + 1 };
  return { state: followed(s), events: next.events };
}
// the rules that come in after as many points as there have been
function followed(state) {
  let s = state;
  while (s.later.length && s.later[0].at <= s.played) s = { ...nowUnder(s, s.later[0].format), later: s.later.slice(1) };
  return s;
}
function played(state, winner) {
  const s = { ...state, points: state.points.slice() };
  const events = [{ type: 'point', winner }];
  s.points[winner]++;
  const mine = s.points[winner];
  const theirs = s.points[other(winner)];
  if (s.tiebreak) {
    if (mine >= s.tiebreak.to && mine - theirs >= 2) endGame(s, winner, events);
    else if ((mine + theirs) % 6 === 0) {
      s.end = other(s.end);
      events.push({ type: 'ends' });
    }
  } else if (mine >= 4 && (mine - theirs >= 2 || s.format.deciding)) {
    endGame(s, winner, events);
  }
  return { state: s, events };
}

/* Whose turn it is to serve: the side, and how many games of this set it has served before this one (n), a tie-break's
   turns counted on from them. In doubles a pair takes its games in turn, so n says which of the two it is (match.js). */
export function turnNow(s) {
  if (!s.tiebreak) return { side: s.server, n: Math.floor((s.games[0] + s.games[1]) / 2) };
  const turns = Math.floor((s.points[0] + s.points[1] + 1) / 2);
  return { side: serverNow(s), n: (s.tiebreak.match ? 0 : s.games[0]) + Math.floor(turns / 2) };
}

/* The rest a point is followed by, in seconds: 90 at a change of ends, two minutes between sets. None after a set's first
   game or in a tie-break, where the players change ends and play on. The umpire says "Time" when TIME of it is left.
   (Rules of Tennis 29; ITF Duties and Procedures: "Announce "Time" after sixty (60)/ninety (90) seconds".) */
export const REST = { ends: 90, set: 120 };
export const TIME = 30;
/* The warm-up before a match, in minutes: as long as they set it to be (Francisco, 30 December 2026: "could the warm-up be variable, defined
   by the user"), and until then five, the most a chair umpire gives (ITF Duties and Procedures). */
export const WARM = { least: 1, usual: 5, most: 20, clock: 99 };
export function warmFor(format) {
  const minutes = Math.round(Number(format && format.warmFor));
  return minutes >= WARM.least && minutes <= WARM.most ? minutes : WARM.usual;
}
/* As it runs it can be made a minute longer or shorter at a time, as The Tennis Broker's clocks can (Francisco, the same day: "increased and
   reduced after the warm up is already running like the tennis broker does"): one to go at least, and 99 (WARM.clock) at most. Whether it can
   be, with so much of it left, in seconds as it is shown; Warm.can on the Watch. */
export const warmBy = (left, by) => { const whole = Math.floor(left / 60); return by < 0 ? whole > WARM.least : left > 0 && whole < WARM.clock; };
export function restAfter(s, events) {
  const has = (type) => events.some((e) => e.type === type);
  if (s.over || !has('game')) return 0;
  if (has('set')) return REST.set;
  return has('ends') && s.games[0] + s.games[1] > 1 ? REST.ends : 0;
}

// Whether the point about to be played decides its game: deuce, where the next point wins it.
export const isDecider = (s) => !s.over && !s.tiebreak && s.format.deciding && s.points[0] === 3 && s.points[1] === 3;

const SHOWN = ['0', '15', '30', '40'];

/* The score as a scoreboard shows it, side 0's first throughout:
     points    '0' '15' '30' '40' 'Ad' ('' for the side without the advantage), or a tie-break's points
     games     this set's games
     sets      each finished set's games (a match tie-break: its points)
     server    the side serving the next point
     tiebreak  null, 'set' or 'match'
     over, winner */
export function board(s) {
  const [a, b] = s.points;
  let points;
  if (s.over) points = ['', ''];
  else if (s.tiebreak) points = [String(a), String(b)];
  else if (a >= 3 && b >= 3) points = a === b ? ['40', '40'] : a > b ? ['Ad', ''] : ['', 'Ad'];
  else points = [SHOWN[a], SHOWN[b]];
  return {
    points,
    games: s.over ? null : s.tiebreak && s.tiebreak.match ? null : s.games.slice(),
    sets: s.sets.map((x) => (x.match ? x.tiebreak.slice() : x.games.slice())),
    server: serverNow(s),
    tiebreak: s.tiebreak ? (s.tiebreak.match ? 'match' : 'set') : null,
    over: s.over,
    winner: s.winner,
  };
}
