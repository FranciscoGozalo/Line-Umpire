/* Keeping the score of a match, and what a chair umpire says after each point.

   Nothing here watches the ball: it is told who won each point (from the Apple Watch, or later from what the
   camera saw) and works out the rest: games, sets, tie-breaks, who serves, from which side, and which end each
   player is at. Each step returns a new state; the one before is kept, so a point can always be taken back.

   The words follow the ITF's procedure for chair umpires: the server's score first ("Fifteen–love"), "Deuce",
   "Advantage Smith", "Game, Smith. Smith leads three games to two.", zero rather than love in a tie-break with
   the leader named after the score ("Four–three, Jones"). The comma after "Game" is the pause an umpire makes
   before the name, which a voice reading the words needs written. Players 0 and 1 are the two players, or the two
   pairs in doubles. */

export const DEFAULT_FORMAT = {
  bestOf: 3, // sets
  games: 6, // games to win a set, two clear
  tiebreakAt: 6, // a tie-break at this many games all (null: play on until two games clear)
  tiebreakTo: 7,
  finalSet: 'tiebreak', // 'tiebreak' (a set like the others) | 'matchTiebreak' (a tie-break in place of the set)
  matchTiebreakTo: 10,
  noAd: false, // at deuce, one deciding point
};

const other = (p) => 1 - p;

export function newMatch({ names = ['Player 1', 'Player 2'], server = 0, nearEnd = 0, format = {} } = {}) {
  return {
    format: { ...DEFAULT_FORMAT, ...format },
    names,
    server, // who serves this game (a tie-break's first point)
    nearEnd, // who is at the phone's end
    points: [0, 0],
    games: [0, 0],
    sets: [], // each finished set's games, [player 0's, player 1's]
    tiebreaks: [], // beside each set: its tie-break's points, or null
    setsWon: [0, 0],
    tiebreak: null, // { to, first, nearAtStart, match } while one is being played
    over: false,
    winner: null,
    prev: null,
  };
}

const setsToWin = (s) => Math.floor(s.format.bestOf / 2) + 1;
const deciding = (s) => s.setsWon[0] === setsToWin(s) - 1 && s.setsWon[1] === setsToWin(s) - 1;

// Who serves the point about to be played. In a tie-break: one point, then two each.
export function serverNow(s) {
  if (!s.tiebreak) return s.server;
  const n = s.points[0] + s.points[1];
  return Math.floor((n + 1) / 2) % 2 === 0 ? s.tiebreak.first : other(s.tiebreak.first);
}

// The side the next serve comes from: the deuce court (the server's right) on even points.
export function sideNow(s) {
  return (s.points[0] + s.points[1]) % 2 === 0 ? 'deuce' : 'ad';
}

export function endOf(s, player) {
  return s.nearEnd === player ? 'near' : 'far';
}

function startSet(s, events) {
  s.points = [0, 0];
  s.games = [0, 0];
  if (deciding(s) && s.format.finalSet === 'matchTiebreak') {
    s.tiebreak = { to: s.format.matchTiebreakTo, first: s.server, nearAtStart: s.nearEnd, match: true };
    events.push({ type: 'tiebreak', match: true });
  }
}

function endSet(s, winner, events, tb = null) {
  s.sets = s.sets.concat([s.games.slice()]);
  s.tiebreaks = s.tiebreaks.concat([tb]);
  s.setsWon = s.setsWon.slice();
  s.setsWon[winner]++;
  events.push({ type: 'set', winner, games: s.games.slice(), number: s.sets.length });
  if (s.setsWon[winner] >= setsToWin(s)) {
    s.over = true;
    s.winner = winner;
    events.push({ type: 'match', winner });
    return;
  }
  startSet(s, events);
}

function endGame(s, winner, events) {
  const total = () => s.games[0] + s.games[1];
  const f = s.format;
  if (s.tiebreak) {
    const tb = s.tiebreak;
    s.games = s.games.slice();
    s.games[winner]++;
    s.tiebreak = null;
    s.server = other(tb.first);
    // a tie-break counts as one game: the next set starts from the ends opposite to those it started at
    const near = other(tb.nearAtStart);
    const moved = near !== s.nearEnd;
    s.nearEnd = near;
    events.push({ type: 'game', winner, tiebreak: true });
    endSet(s, winner, events, { points: s.points.slice(), match: tb.match });
    if (moved && !s.over) events.push({ type: 'ends' });
    return;
  }
  s.games = s.games.slice();
  s.games[winner]++;
  s.points = [0, 0];
  s.server = other(s.server);
  const odd = total() % 2 === 1;
  if (odd) s.nearEnd = other(s.nearEnd);
  events.push({ type: 'game', winner });
  const lead = s.games[winner] - s.games[other(winner)];
  if (s.games[winner] >= f.games && lead >= 2) {
    endSet(s, winner, events);
    if (odd && !s.over) events.push({ type: 'ends' });
    return;
  }
  if (f.tiebreakAt != null && s.games[0] === f.tiebreakAt && s.games[1] === f.tiebreakAt) {
    s.tiebreak = { to: f.tiebreakTo, first: s.server, nearAtStart: s.nearEnd, match: false };
    events.push({ type: 'tiebreak', match: false });
  }
  if (odd) events.push({ type: 'ends' });
}

/* A point to player 0 or 1. Returns { state, events }: what happened, in order ('point', 'game', 'set',
   'match', 'tiebreak' for one starting, 'ends' for a change of ends). */
export function point(state, winner) {
  if (state.over) return { state, events: [] };
  const s = { ...state, points: state.points.slice(), prev: state };
  const events = [{ type: 'point', winner }];
  s.points[winner]++;
  const mine = s.points[winner];
  const theirs = s.points[other(winner)];
  if (s.tiebreak) {
    if (mine >= s.tiebreak.to && mine - theirs >= 2) endGame(s, winner, events);
    else if ((mine + theirs) % 6 === 0) { s.nearEnd = other(s.nearEnd); events.push({ type: 'ends' }); }
  } else if (mine >= 4 && (mine - theirs >= 2 || s.format.noAd)) {
    endGame(s, winner, events);
  }
  return { state: s, events };
}

// Take the last point back.
export function undo(state) {
  return state.prev || state;
}

// ---------- the words ----------

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function numberWord(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  return String(n);
}
const GAME_POINTS = ['love', 'fifteen', 'thirty', 'forty'];
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth'];
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const loveOr = (n) => (n === 0 ? 'love' : numberWord(n));

// The score in a game as it is called, the server's first: "Thirty–fifteen", "Deuce", "Advantage Smith".
export function gameScoreWords(s) {
  const sv = serverNow(s);
  const a = s.points[sv];
  const b = s.points[other(sv)];
  if (s.tiebreak) {
    if (a === b) return a === 0 ? '' : `${cap(numberWord(a))}–all`;
    const lead = s.points[0] > s.points[1] ? 0 : 1;
    return `${cap(numberWord(s.points[lead]))}–${numberWord(s.points[other(lead)])}, ${s.names[lead]}`;
  }
  if (a >= 3 && b >= 3) {
    if (a === b) return s.format.noAd ? 'Deuce. Deciding point' : 'Deuce';
    return `Advantage ${s.names[a > b ? sv : other(sv)]}`;
  }
  if (a === b) return a === 0 ? '' : `${cap(GAME_POINTS[a])}–all`;
  return `${cap(GAME_POINTS[a])}–${GAME_POINTS[b]}`;
}

function gamesWords(s) {
  const [a, b] = s.games;
  const label = s.sets.length ? `, ${ORDINALS[s.sets.length] || 'next'} set` : '';
  if (a + b === 1) return `First game${label}.`;
  if (a === b) return `${cap(numberWord(a))} ${a === 1 ? 'game' : 'games'} all${label}.`;
  const lead = a > b ? 0 : 1;
  const hi = s.games[lead];
  const lo = s.games[other(lead)];
  return `${s.names[lead]} leads ${numberWord(hi)} ${hi === 1 ? 'game' : 'games'} to ${loveOr(lo)}${label}.`;
}

function setsWords(s) {
  const [a, b] = s.setsWon;
  if (a === b) return `${cap(numberWord(a))} ${a === 1 ? 'set' : 'sets'} all.`;
  const lead = a > b ? 0 : 1;
  const hi = s.setsWon[lead];
  return `${s.names[lead]} leads ${numberWord(hi)} ${hi === 1 ? 'set' : 'sets'} to ${loveOr(s.setsWon[other(lead)])}.`;
}

/* What the chair umpire says after a point: an array of short sentences, said in order. `state` and `events`
   are point()'s. sayEnds adds "Change ends." (an umpire calls "Time" instead; players without one need telling). */
export function announce(state, events, { sayEnds = true } = {}) {
  const s = state;
  const has = (type) => events.find((e) => e.type === type);
  const out = [];
  const match = has('match');
  const set = has('set');
  const game = has('game');
  if (match) {
    const w = match.winner;
    // a match tie-break is given by its points ("ten–seven"), a set by its games
    const scores = s.sets.map((g, i) => {
      const tb = s.tiebreaks[i];
      const pair = tb && tb.match ? tb.points : g;
      return `${numberWord(pair[w])}–${numberWord(pair[other(w)])}`;
    }).join(', ');
    out.push(`Game, set and match, ${s.names[w]}.`, `${cap(scores)}.`);
    return out;
  }
  if (set) {
    const w = set.winner;
    out.push(`Game and ${ORDINALS[set.number - 1] || 'next'} set, ${s.names[w]}.`);
    out.push(`${cap(numberWord(set.games[w]))} games to ${loveOr(set.games[other(w)])}.`);
    out.push(setsWords(s));
    const tb = has('tiebreak');
    if (tb) out.push(`Final set: a match tie-break, first to ${numberWord(s.tiebreak.to)}.`);
    out.push(`${s.names[serverNow(s)]} to serve.`);
  } else if (game) {
    out.push(`Game, ${s.names[game.winner]}.`, gamesWords(s));
    if (has('tiebreak')) out.push('Tie-break.');
  } else if (has('point')) {
    const words = gameScoreWords(s);
    if (words) out.push(`${words}.`);
  }
  if (sayEnds && has('ends')) out.push('Change ends.');
  return out;
}

// Before the first point: "Smith to serve. Play."
export function callPlay(state) {
  return [`${state.names[serverNow(state)]} to serve.`, 'Play.'];
}

// The score for the screen: "40–30 · 3–2", sets first once any are finished ("6–4 · 2–1 · 15–0").
export function scoreLine(s) {
  const sv = serverNow(s);
  const a = s.points[sv];
  const b = s.points[other(sv)];
  let pts;
  if (s.tiebreak) pts = `${s.points[0]}–${s.points[1]}`;
  else if (a >= 3 && b >= 3) pts = a === b ? 'Deuce' : `Ad ${s.names[a > b ? sv : other(sv)]}`;
  else pts = `${[0, 15, 30, 40][a]}–${[0, 15, 30, 40][b]}`;
  const parts = s.sets.map((g, i) => (s.tiebreaks[i] && s.tiebreaks[i].match ? `${s.tiebreaks[i].points[0]}–${s.tiebreaks[i].points[1]}` : `${g[0]}–${g[1]}`));
  if (!s.over) parts.push(`${s.games[0]}–${s.games[1]}`, pts);
  return parts.join(' · ');
}

/* The score as plain values, for whatever shows it beside the phone's own screen (the Apple Watch): nothing in it
   but strings, numbers, booleans and null, so it is sent as it is. Side 0 and side 1 are the two players, or the
   two pairs in doubles, always in that order (never the server's first, as the spoken score is).
     names     [side 0's, side 1's]: a first name, or "Ana & Ben"
     server    the side serving the next point (0 or 1)
     court     'deuce' or 'ad': where that serve comes from
     near      the side at the phone's end
     points    this game as a scoreboard shows it, [side 0's, side 1's]: '0', '15', '30', '40', 'Ad' (the other
               side then '40'; at deuce both '40'), or in a tie-break its points as numbers in strings ('5', '3')
     games     this set's games, [side 0's, side 1's]
     sets      each finished set, [side 0's, side 1's] games (a match tie-break played as the final set: its points)
     tiebreak  null, 'set' (a set's tie-break) or 'match' (a match tie-break)
     over      true once the match is won; winner is then 0 or 1, else null
     line      the score in one line as the phone shows it (scoreLine) */
export function scoreboard(s) {
  const sv = serverNow(s);
  let pts;
  if (s.tiebreak) pts = [String(s.points[0]), String(s.points[1])];
  else if (s.points[0] >= 3 && s.points[1] >= 3) {
    const d = s.points[0] - s.points[1];
    pts = d === 0 ? ['40', '40'] : d > 0 ? ['Ad', '40'] : ['40', 'Ad'];
  } else pts = s.points.map((p) => ['0', '15', '30', '40'][p]);
  return {
    names: s.names.slice(),
    server: sv,
    court: sideNow(s),
    near: s.nearEnd,
    points: s.over ? ['', ''] : pts,
    games: s.games.slice(),
    sets: s.sets.map((g, i) => (s.tiebreaks[i] && s.tiebreaks[i].match ? s.tiebreaks[i].points.slice() : g.slice())),
    tiebreak: s.tiebreak ? (s.tiebreak.match ? 'match' : 'set') : null,
    over: !!s.over,
    winner: s.over ? s.winner : null,
    line: scoreLine(s),
  };
}
