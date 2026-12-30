/* The app's own telling of a match, wherever no AI has written one: what happened, from the match's facts
   alone, one page following the last. It is plainer than a story written for one match (brief.js), and it is about this match
   and no other. It took the place of lines each true of any match, picked page by page (Francisco, 26 December 2026, of a reel
   told with them: "what is being narrated makes no sense, there's no continuity whatsoever, just a bunch of AI slop text per
   section").

   Each page says what its figures show, and leans one way: that whoever won had the best of it (1), that it was closer than that
   (-1), or neither (0). A page that leans the other way from the one before begins "But", so whichever pages are ticked, they
   follow. How it is told (styles.js) is in how it opens, where it turns, how it ends, and the voice. */
import { sideNames } from './match.js';
import { cap, inWords, score, times } from './saying.js';
import { statsOf } from './stats.js';
import { inPages } from './reel.js';
import { LIMITS, seedOf } from './story.js';
import { USUAL_STYLE } from './styles.js';

/* How each style opens (two ways), says that this is where it turned, and closes: on a match that turned, one with little in it,
   one that went one way, and one never finished. both: "Morag and Sam"; versus: "Morag against Sam"; how: "one set", and "on a wet evening" where
   that is known. */
const STYLED = {
  trailer: {
    open: [(k) => `${cap(k.both)}. ${cap(k.how)} to settle it.`, (k) => `${cap(k.how)}. ${cap(k.versus)}.`],
    turn: 'This is where it turned.', close: { turned: 'Never leave early.', close: 'Play it again, and who knows?', clear: 'Rematch?', open: 'To be continued.' },
  },
  record: {
    open: [(k) => `This is the record of ${k.how}, ${k.versus}.`, (k) => `${cap(k.versus)}, over ${k.how}. Every point was written down.`],
    turn: 'It was decided here.', close: { turned: 'The record is clear on that.', close: 'The score doesn’t mention it.', clear: 'There is no more to report.', open: 'The matter remains open.' },
  },
  wild: {
    open: [(k) => `We followed ${k.both} for ${k.how}.`, (k) => `Out in the open, ${k.versus}. We watched for ${k.how}.`],
    turn: 'Now, watch closely.', close: { turned: 'Remarkable.', close: 'There was almost nothing between them.', clear: 'And off they went, still friends.', open: 'They will be back.' },
  },
  dry: {
    open: [(k) => (k.named && !k.plot.doubles ? `${cap(k.both)} are friends. They kept score anyway.` : `${cap(k.versus)}. Only a friendly. They kept score anyway.`), (k) => `A friendly match, ${k.versus}. Somebody counted.`],
    turn: 'This is the bit that mattered.', close: { turned: 'I’d already put my coat on.', close: 'Not that anyone’s counting.', clear: 'Somebody owes somebody a coffee.', open: 'Somebody had somewhere to be.' },
  },
  live: {
    open: [(k) => `You should have seen this! ${cap(k.versus)}!`, (k) => `Right! ${cap(k.versus)}, ${k.how}!`],
    turn: 'Now, this was the big one!', close: { turned: 'Can you believe it?', close: 'I could watch it all again!', clear: 'Brilliant!', open: 'They have to finish this!' },
  },
  tale: {
    open: [(k) => (k.named && k.plot.doubles ? `Once upon a time, it was ${k.versus}.` : `Once upon a time, ${k.both} went out to play tennis.`), (k) => `There was once a match, ${k.versus}.`],
    turn: 'And then the road turned.', close: { turned: 'And nobody saw it coming.', close: 'And they are still arguing about it.', clear: 'And they all went home friends.', open: 'But that is a story for another day.' },
  },
};
const GROUPS = { escape: 'turned', comeback: 'turned', turnaround: 'turned', rematch: 'turned', decider: 'close', margins: 'close', deceptive: 'close', wall: 'clear', runaway: 'clear', control: 'clear', unfinished: 'open', retired: 'open' };

// where it was outdoors and the weather was anything to speak of: "on a wet evening"
const AIR = [['snow', 'snowy'], ['thunder', 'stormy'], ['rain', 'wet'], ['heat', 'hot'], ['cold', 'cold'], ['fog', 'foggy'], ['wind', 'windy'], ['sun', 'sunny']];
function onA(scene) {
  const is = (scene && scene.weather && scene.weather.is) || [];
  const found = AIR.find(([x]) => is.includes(x) && !(x === 'sun' && is.includes('cloud'))); // some sun and some cloud is neither
  return found ? ` on a ${found[1]} ${scene.part || 'day'}` : '';
}

const f = (lean, line, tone) => ({ lean, line, tone: tone || (lean < 0 ? 'building' : 'plain') });

/* What each page shows, the most telling first: true of this match, and nothing in it of who won where that is kept back. */
const PAGES = {
  sets: (k) => {
    const done = k.sets;
    if (!k.over) return [done.length ? f(0, `They had played ${inWords(done.length)} ${done.length === 1 ? 'set' : 'sets'} when it stopped.`) : f(0, 'They never got to the end of the set.')];
    if (done.length === 3) return [f(0, `${cap(k.who(done[0].side))} took the first set. ${cap(k.who(done[1].side))} took the second.`)];
    if (k.secret) return [done.length === 2 ? f(0, `${cap(k.who(done[0].side))} took the first set, ${score(done[0].own)}. That was only half of it.`) : done[0].match ? f(0, 'First to ten, and nothing else to count.') : done[0].tiebreak ? f(0, 'It went all the way to a tie-break.') : f(0, 'It took the whole set to settle.')];
    const easy = k.arc === 'deceptive' ? ' It sounds easy.' : '';
    return [f(1, done.length === 1 ? `${k.A} took the ${done[0].match ? 'tie-break' : 'set'}, ${score(done[0].own)}.${easy}` : `Two sets, and ${k.a} took both.${easy}`)];
  },
  flow: ({ stats, ...k }) => {
    const { most, changes } = stats.lead;
    const top = Math.max(...most);
    const X = most[0] >= most[1] ? 0 : 1;
    // with games nobody saw, how far anybody ever was ahead isn't known
    if (stats.unseen) return [f(0, 'Every point that was counted, from the first to the last.')];
    return [
      !k.secret && k.over && stats.ahead === 1 && f(1, `${k.A} ${k.was('A')} never behind. Not for a single point.`),
      changes >= 4 && f(-1, `The lead changed hands ${times(changes)}.`),
      (k.secret || !k.over) && most[1 - k.side] >= 5 && f(-1, `At one stage ${k.b} ${k.was('B')} ${inWords(most[1 - k.side])} points clear.`),
      top >= 2 && top <= 8 && f(-1, `Nobody ever got more than ${inWords(top)} points clear.`),
      !k.secret && k.over && most[1 - k.side] >= 2 && f(-1, `${k.B} led for a while, by ${inWords(most[1 - k.side])} points at best.`),
      f(!k.secret && X === k.side ? 1 : 0, `${cap(k.who(X))} got as far as ${inWords(top)} ${top === 1 ? 'point' : 'points'} clear.`),
    ];
  },
  numbers: ({ stats, ...k }) => {
    const { points, breaks } = stats;
    const won = breaks.won[k.side];
    const lost = breaks.won[1 - k.side];
    if (stats.unseen) return [f(0, 'The numbers only saw part of it.')];
    return [
      k.gap === 0 && f(-1, `${cap(inWords(points[0]))} points each. Not one between them.`),
      k.gap > 0 && k.gap <= 6 && f(-1, `Only ${inWords(k.gap)} ${k.gap === 1 ? 'point' : 'points'} came between them.`),
      k.over && !k.secret && won > 0 && f(1, `${k.A} broke serve ${times(won)}. ${k.B} ${lost ? `did it ${times(lost)}` : 'never did'}.`),
      k.secret && points[1 - k.side] > points[k.side] && f(-1, `${k.B} won more of the points.`),
      f(0, `${cap(inWords(k.gap))} points came between them, all told.`),
    ];
  },
  serve: ({ stats, ...k }) => {
    const { doubles, tapped, first, second } = stats;
    const X = doubles[0] >= doubles[1] ? 0 : 1;
    const got = [0, 1].map((x) => (tapped[x] ? Math.round((first.of[x] / (first.of[x] + second.of[x])) * 100) : null));
    const best = got[0] >= got[1] ? 0 : 1;
    const lean = (x) => (k.secret || !k.over ? 0 : x === k.side ? 1 : -1);
    return [
      doubles[X] >= 3 && f(lean(1 - X), `${cap(k.who(X))} lost ${inWords(doubles[X])} points to double faults.`),
      got.every((x) => x != null) && Math.abs(got[0] - got[1]) >= 5 && f(lean(best), `${cap(k.who(best))} got more first serves in.`),
      got.every((x) => x != null) && f(-1, 'There was very little between them on serve.'),
      f(0, `${cap(k.who(tapped[0] ? 0 : 1))} got ${inWords(got[tapped[0] ? 0 : 1])} in every hundred first serves in.`),
    ];
  },
  players: ({ stats, ...k }) => {
    const all = stats.players.map((p) => ({ ...p, share: p.serve.won / p.serve.of }));
    const top = Math.max(...all.map((p) => p.share));
    const best = all.filter((p) => p.share > top - 0.005);
    const lean = k.secret || !k.over ? 0 : best.every((p) => p.side === k.side) ? 1 : best.some((p) => p.side === k.side) ? 0 : -1;
    return [f(lean, best.length > 2 ? 'On serve, all four were as good as each other.' : `Of the four, ${best.map(k.player).join(' and ')} won the most on serve.`)];
  },
  pressure: ({ stats, ...k }) => {
    const { breaks, deuce } = stats;
    const chances = breaks.of[1 - k.side];
    const took = breaks.won[1 - k.side];
    const all = deuce[0] + deuce[1];
    const X = deuce[0] >= deuce[1] ? 0 : 1;
    if (stats.unseen) return [f(0, 'The points that mattered most, of those that were counted.')];
    return [
      chances >= 3 && chances >= 2 * took && f(-1, `${k.B} had ${inWords(chances)} chances to break, and took ${took ? inWords(took) : 'none'}.`),
      all >= 3 && f(-1, `${cap(inWords(all))} games went to deuce. ${deuce[0] === deuce[1] ? `They won ${inWords(deuce[0])} each.` : `${cap(k.who(X))} won ${deuce[X] === all ? 'them all' : inWords(deuce[X])}.`}`),
      breaks.of[k.side] >= 2 && f(k.secret || !k.over ? 0 : 1, `${k.A} had ${inWords(breaks.of[k.side])} chances to break, and took ${breaks.won[k.side] ? inWords(breaks.won[k.side]) : 'none'}.`),
      f(0, 'Not many games got as far as deuce.'),
    ];
  },
  runs: ({ stats, ...k }) => {
    const { points } = stats.runs;
    const X = points[0] >= points[1] ? 0 : 1;
    const lean = k.secret || !k.over ? 0 : X === k.side ? 1 : -1;
    return [
      points[0] === points[1] && f(0, `Both sides won ${inWords(points[0])} points in a row, and no more.`),
      f(lean, `${cap(k.who(X))} won ${inWords(points[X])} points in a row.`),
    ];
  },
  body: () => [f(null, 'This is what it took.')],
  longest: ({ stats, ...k }) => {
    const g = stats.list.filter((x) => !x.tiebreak && !x.unseen).sort((x, y) => y.to - y.from - (x.to - x.from))[0];
    const long = `One game went on for ${inWords(g.to - g.from)} points`;
    return [k.secret || !k.over ? f(0, `${long}.`) : f(g.side === k.side ? 1 : -1, `${long}, and ${k.who(g.side)} won it.`)];
  },
  turn: (k) => {
    const { turn } = k.plot;
    const X = k.who(turn.side);
    const Y = k.who(1 - turn.side);
    const was = k.was(turn.side === k.side ? 'A' : 'B');
    const [x, y] = turn.from;
    const one = turn.else && `One point here would have made it ${score([...turn.else].sort((p, q) => q - p))}.`;
    /* A break point is somewhere in the match, and a listener has to know where: "At five–all in the second set, a break
       point." Whose it was is on the page, and in what is said once it has been played. */
    const set = k.one ? 'the set' : ['the first set', 'the second set', 'the final set'][turn.set];
    const [mine, theirs] = turn.games || [];
    const point = turn.games && set && mine + theirs > 0 ? `At ${score([mine, theirs].sort((p, q) => q - p))} in ${set}, a break point.` : null;
    return {
      saved: [`${cap(Y)} had match point${turn.count > 1 ? `, for the ${NTH[turn.count] || 'umpteenth'} time` : ''}.`],
      held: [point || `${cap(Y)} had a point to break serve.`, !turn.won && one],
      broke: [point || `${cap(X)} had a point to break serve.`],
      back: [`${cap(X)} ${was} ${score([y, x])} down.`],
      tie: [x < y ? `In the tie-break, ${X} ${was} ${score([y, x])} down.` : `It came to a tie-break, and it stood at ${score([x, y])}.`],
      games: [`It stood at ${score([x, y].sort((p, q) => q - p))}${x < y ? ` to ${Y}` : ''}.`],
    }[turn.kind].filter(Boolean).map((line, i) => f(null, `${i ? '' : `${k.style.turn} `}${line}`, 'still'));
  },
  turned: (k) => {
    const { turn } = k.plot;
    // a pair the line before was about is “they”
    const placed = turn.games && turn.games[0] + turn.games[1] > 0; // a break point said by where it was, and nobody named
    const same = (turn.kind === 'broke' && !placed) || turn.kind === 'back' || (turn.kind === 'tie' && turn.from[0] < turn.from[1]);
    const X = same && k.plot.sides[turn.side === k.side ? 'A' : 'B'].name && k.was(turn.side === k.side ? 'A' : 'B') === 'were' ? 'They' : cap(k.who(turn.side));
    return [f(null, {
      saved: turn.count > 1 ? `${X} saved that one too.` : `${X} saved it.`, held: `${X} saved it.`, broke: `${X} took it.`,
      back: `${X} took the set, ${turn.to && score(turn.to)}.`, tie: `${X} took it, ${turn.to && score(turn.to)}.`, games: `Then ${k.who(turn.side)} won ${inWords(turn.count || 0)} games in a row.`,
    }[turn.kind], 'struck')];
  },
  last: ({ stats, ...k }) => {
    const g = stats.list[stats.list.length - 1];
    if (!k.over || g.unseen) return [f(null, 'This is as far as they got.')];
    if (g.tiebreak) return [f(null, 'It came down to the last few points.', 'still')];
    return [g.deuces > 0 && f(null, k.secret ? 'The last game went to deuce.' : 'Even the last game went to deuce.', 'building'), f(null, k.secret ? 'One more game would settle it.' : `${k.A} needed one more game.`, 'still')];
  },
  after: ({ stats, ...k }) => {
    const { plot, sets } = k;
    const facts = new Set(plot.facts.map((x) => x.id));
    const line = {
      deceptive: () => (sets.length === 1 ? `${cap(score(sets[0].own))}. It was never that simple.` : 'Two sets to none. It was never that simple.'),
      escape: () => `${k.A} ${k.was('A')} one point from losing.`,
      rematch: () => (facts.has('firstwin') ? `It was the first time ${k.a} had beaten ${k.b === 'they' ? 'them' : k.b}.` : `${cap(inWords(plot.lost))} defeats in a row, and then this.`),
      comeback: () => `${k.A} lost the first set, and won.`,
      decider: () => (sets[sets.length - 1].tiebreak ? 'It took a tie-break to separate them.' : 'It took every set to separate them.'),
      turnaround: () => `${k.A} won it from ${score([plot.turn.from[1], plot.turn.from[0]])} down.`,
      margins: () => (k.gap ? `There ${k.gap === 1 ? 'was' : 'were'} ${inWords(k.gap)} ${k.gap === 1 ? 'point' : 'points'} in it.` : 'The same number of points, and one winner.'),
      wall: () => `${k.A} never lost a service game.`,
      runaway: () => `${k.A} won it in ${inWords(plot.minutes)} ${plot.minutes === 1 ? 'minute' : 'minutes'}.`,
      control: () => (sets.length === 1 && sets[0].match ? `${k.A} won the tie-break, and that was that.` : sets.length === 1 ? `${k.A} won it in one set.` : `${k.A} won it in straight sets.`),
      unfinished: () => 'Nobody won. Not yet.',
      retired: () => `${k.B} couldn’t go on, and ${k.a} won it as it stood.`,
    }[plot.arc]();
    return [f(null, `${line} ${k.style.close[GROUPS[plot.arc]]}`, plot.arc === 'unfinished' ? 'wry' : 'warm')];
  },
};
const NTH = [, , 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const small = (line) => (line.startsWith('{') ? line : line.charAt(0).toLowerCase() + line.slice(1));

const howLong = ({ sets, games }) => (sets === 3 ? `the best of three ${games === 4 ? 'short ' : ''}sets` : { 0: 'a match tie-break', 4: 'one short set', 8: 'a pro set' }[games] || 'one set');

/* The telling: { lines: one for each of the pages' slots (reel.js slotsFor), title }. turn: how many have been asked for before;
   style: how it is told. */
export function ownTelling(match, plot, chosen, { turn = 0, style = USUAL_STYLE } = {}) {
  const stats = statsOf(match);
  const pages = inPages(match, plot, chosen);
  const typed = sideNames(match.setup);
  const key = (side) => (side === plot.a ? 'A' : 'B');
  const who = (side) => (plot.sides[key(side)].name ? `{${key(side)}}` : plot.sides[key(side)].call);
  const named = typed[0] && typed[1];
  const styled = STYLED[style] || STYLED[USUAL_STYLE];
  const k = {
    plot, stats, style: styled, side: plot.a, arc: plot.arc, over: plot.over, secret: plot.secret, gap: plot.gap, who,
    a: who(plot.a), b: who(1 - plot.a), A: cap(who(plot.a)), B: cap(who(1 - plot.a)),
    was: (x) => (plot.sides[x].many ? 'were' : 'was'),
    player: (p) => `{${key(p.side)}${p.i + 1}}`,
    // in the match's own order: with whoever won first every time, the opening would give the ending away
    named,
    both: named ? `${who(0)} ${plot.doubles ? 'against' : 'and'} ${who(1)}` : plot.doubles ? 'two pairs' : 'two friends',
    versus: named ? `${who(0)} against ${who(1)}` : plot.doubles ? 'one pair against another' : 'one friend against another',
    how: howLong(match.setup.format),
    sets: plot.sets,
    one: match.setup.format.sets === 1, // a match of one set
  };
  const from = seedOf(plot) + turn;
  const slots = pages.flatMap((p) => p.slots);
  let lean = null; // of the page before
  let same = 0;
  const lines = slots.map((slot, i) => {
    if (slot === 'meet') {
      const open = styled.open[from % 2];
      const aired = open({ ...k, how: `${k.how}${onA(plot.scene)}` }); // where there is room for it
      const line = plot.lost >= 2 ? `${k.B} had won the last ${inWords(plot.lost)} between them. This was the next one.` : aired.split(' ').length <= LIMITS.line ? aired : open(k);
      return { slot, line, tone: 'plain' };
    }
    // the most telling thing there is; Write Another moves on to the next, on every other page in turn
    const all = PAGES[slot](k).filter(Boolean);
    const good = all.length > 1 && all[all.length - 1].lean === 0 ? all.slice(0, -1) : all; // the last is for when there is nothing else
    const x = good[turn ? (turn + i) % good.length : 0];
    let { line } = x;
    if (x.lean) {
      if (lean && x.lean !== lean) { line = `${x.lean < 0 ? 'But' : 'Still,'} ${small(line)}`; same = 0; } else if (lean && ++same === 1) line = `And ${small(line)}`;
    }
    // it turns from the page before it, and from no other
    if (!x.lean) same = 0;
    lean = x.lean;
    return { slot, line, tone: x.tone };
  });
  return { lines, title: plot.title };
}
