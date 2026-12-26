/* The narrator's lines the app has of its own, for when there is no signal, no key, or nothing from Claude that passes: for
   each page of a reel (reel.js) several, some for any match and some for a kind of story, each held to the same check as
   Claude's. Which a match has goes by the match, and Write Another moves on. They are plainer than what is written for one
   match alone, and as true. */
import { ANY, cap, inWords, say } from './saying.js';
import { USUAL_STYLE } from './styles.js';
import { checked, seedOf } from './story.js';
import { TOLD } from './tellings.js';

export { inWords };
const W = (n) => cap(inWords(n));

/* What there is to say on each page in the usual style (tellings.js has the others'), false where it isn't true of this match:
   first what is so of its kind, then ANY and what is so of all of them. k: the plot's facts, asked for by name. */
const PAGES = {
  meet: (k) => [
    k.has('firstwin') && k.n('past')[0] > 1 && say('plain', `${k.B} ${k.does('B', 'have', 'has')} won all ${k.w(k.n('past')[0])} before this. Remember that.`, 'past'),
    k.plot.lost > 1 && !k.has('firstwin') && say('plain', `${k.B} won the last ${k.w(k.plot.lost)}. Keep that in mind.`, 'past'),
    k.arc('escape') && say('still', 'There is a moment when this is over. Wait for it.'),
    k.arc('comeback', 'turnaround', 'escape') && say('plain', 'Don’t trust the start of this one.'),
    k.arc('margins') && say('plain', 'Read the score and you’d think you knew. You don’t.'),
    k.arc('unfinished') && say('wry', 'This one has a beginning and a middle.'),
    k.arc('runaway') && say('struck', 'Blink and you’ll miss it.'),
    k.arc('wall') && say('plain', 'How do you get past a wall?'),
    k.has('past') && say('plain', 'They know each other’s game. That never makes it easier.'),
    ANY,
    say('wry', `${k.sides}. One umpire. No arguments.`),
    say('plain', 'Friends, until the first ball.'),
    say('plain', 'Somebody has to win. That’s the only promise.'),
    say('plain', 'It starts the way they all do.'),
  ],
  sets: (k) => [
    k.has('setdown') && say('building', 'The first one got away.'),
    k.arc('comeback') && say('plain', 'Watch the first set. Then forget it.'),
    k.arc('decider', 'escape') && k.has('set2') && say('building', 'Neither side would let go.'),
    k.has('shape') && k.n('shape')[1] > 0 && say('building', 'When games can’t settle it, points have to.'),
    k.over && !k.has('set2') && say('plain', 'One set. Nowhere to hide.', 'set1'),
    k.arc('margins') && say('wry', 'Straight sets. Sounds simple.'),
    k.arc('unfinished') && say('building', 'It was just getting good.'),
    ANY,
    say('plain', 'This is what the scoreboard remembers.'),
    say('plain', 'It adds up slowly. Then all at once.'),
    say('plain', 'Piece by piece, it took shape.'),
  ],
  flow: (k) => [
    k.gap > 0 && k.gap <= 6 && say('plain', `${k.W(k.plot.points)} points. ${k.W(k.gap)} between them.`, 'points', 'margin'),
    k.gap === 0 && say('plain', `${k.W(k.plot.points)} points. Not one between them.`, 'points', 'margin'),
    k.arc('escape', 'comeback', 'turnaround') && say('still', 'Follow the line. Don’t believe it yet.'),
    k.changes >= 5 && say('building', 'Look how often it changed its mind.'),
    k.changes <= 1 && k.arc('runaway', 'control', 'wall') && say('plain', 'Once it started, it didn’t stop.'),
    k.arc('unfinished') && say('wry', 'And then the line just stops.'),
    ANY,
    say('plain', 'Every point of it. See where it bends.'),
    say('plain', 'Up is one side. Down is the other.'),
    say('plain', 'No straight line ever made a match.'),
  ],
  numbers: (k) => [
    k.plot.points >= 60 && say('plain', `There are ${k.w(k.plot.points)} reasons. Here are the big ones.`, 'points'),
    k.gap <= 6 && say('still', 'On paper, it’s close. On court, closer.'),
    k.gap > 12 && say('plain', 'Numbers don’t take sides. These nearly do.'),
    ANY,
    say('wry', 'The numbers have an opinion.'),
    say('plain', 'Somewhere in here is the number that hurts.'),
    say('plain', 'Ask what happened and you’ll hear a story. Or read this.'),
  ],
  serve: () => [
    ANY,
    say('plain', 'The only part of tennis you do alone.'),
    say('plain', 'It starts here. It often ends here too.'),
    say('wry', 'First serve. Second thoughts.'),
    say('plain', 'Everybody waits while you do this.'),
    say('plain', 'Nobody can help you here.'),
  ],
  players: (k) => [
    k.dropped && say('wry', 'Everyone held the ball. Not everyone held on.'),
    ANY,
    say('plain', 'Four players. Nobody hid.'),
    say('wry', 'Somebody owes somebody a drink.'),
    say('plain', 'A pair needs both halves.'),
  ],
  pressure: (k) => [
    k.has('breaks') && say('still', 'Break point. Breathe.'),
    k.arc('decider', 'margins', 'escape') && say('plain', 'This is what kept it close.'),
    ANY,
    say('plain', 'Some points weigh more than others.'),
    say('plain', 'Anyone can play when it doesn’t matter.'),
    say('building', 'This is where matches are really kept.'),
  ],
  runs: () => [
    ANY,
    say('plain', 'Tennis comes in waves.'),
    say('wry', 'Momentum is a rumour. Until it isn’t.'),
    say('building', 'When it comes, it all comes at once.'),
    say('plain', 'Hold on until it passes.'),
  ],
  body: () => [
    ANY,
    say('plain', 'And this is what it took.'),
    say('wry', 'Somebody’s watch was paying attention.'),
    say('warm', 'Not that anyone was counting.'),
  ],
  longest: (k) => [
    k.has('longest') && k.plot.slowest >= 5 && say('wry', 'You could have made tea in the time this took.'),
    k.has('longest') && k.n('longest')[1] >= 3 && say('building', 'Deuce. And again. And again.'),
    ANY,
    say('building', 'This one refused to end.'),
    say('wry', 'Somewhere in the middle, they forgot to finish.'),
    say('plain', 'Nobody wanted to give this one up.'),
  ],
  // before its silence, and after it
  turn: (k) => ({
    saved: [say('still', 'One point from losing it all.', 'saved'), say('building', 'This was the end. It should have been.'), say('still', 'So this is how it finishes.'), k.B && say('building', `${k.B} had one hand on it.`)],
    back: [k.has('back') && say('plain', `${k.W(k.n('back')[0])}–${k.w(k.n('back')[1])} down. What would you do?`, 'back'), say('wry', 'Most people start packing the bag.'), say('building', 'This set was gone. Look at it.')],
    games: [say('building', 'And then something shifted.'), say('plain', 'Remember this score.'), say('still', 'Quietly, it turned.')],
    points: [say('building', 'And then something shifted.'), say('still', 'Quietly, it turned.'), say('plain', 'It never announces itself.')],
  }[k.plot.turn.kind]),
  turned: (k) => ({
    saved: [say('struck', 'Not today.'), say('struck', 'And then it wasn’t.'), say('struck', 'Look again.'), k.n('saved')[0] > 1 && say('struck', 'All of them saved.', 'saved')],
    back: [say('struck', 'Keep playing.'), say('wry', 'Work that out.'), say('struck', 'Bag down. Racket up.')],
    games: [say('struck', 'That was the moment.'), say('wry', 'Just like that.'), say('struck', 'There.')],
    points: [say('struck', 'That was the moment.'), say('struck', 'There.'), say('wry', 'Try stopping that.')],
  }[k.plot.turn.kind]),
  last: (k) => [
    !k.over && say('building', 'And this is where they left it.'),
    !k.over && say('plain', 'Nobody called time. It just ran out.'),
    k.over && k.arc('decider', 'escape', 'comeback', 'margins', 'rematch') && say('still', 'All of that, for this.'),
    k.over && k.arc('runaway', 'control', 'wall') && say('plain', 'Nearly there. Which is the hardest place to be.'),
    ANY,
    k.over && say('still', 'It comes down to this.'),
    k.over && say('plain', 'Everything else was preparation.'),
    k.over && say('building', 'You only need the last one.'),
  ],
  // after the umpire's last call: the one people repeat
  after: (k) => [
    k.has('fewer') && say('wry', `${k.A} lost more points. Just not the last one.`),
    k.has('fewer') && say('wry', `Count the points and ${k.b} won it.`),
    k.has('needed') && k.n('needed')[0] >= 3 && say('wry', `It only took ${k.w(k.n('needed')[0])} tries.`, 'needed'),
    k.has('firstwin') && say('warm', 'There’s a first time for everything.'),
    k.arc('rematch') && say('warm', 'Now it’s a rivalry.'),
    k.arc('escape') && say('wry', 'It’s never over until it’s called.'),
    k.arc('comeback', 'turnaround', 'escape') && say('wry', 'Never leave early.'),
    k.arc('comeback', 'turnaround') && say('warm', 'It’s never too late. Ask them.'),
    k.arc('wall') && say('plain', 'Some doors stay shut.'),
    k.arc('wall') && say('wry', 'Knock again next time.'),
    k.arc('runaway', 'control') && say('warm', 'Some days it’s simply there.'),
    k.over && k.gap > 0 && k.gap <= 6 && say('warm', 'That’s how close it was.'),
    k.arc('decider', 'margins') && say('plain', 'Play it again and who knows.'),
    !k.over && say('struck', 'To be continued.'),
    !k.over && say('wry', 'Same court. Finish it.'),
    !k.over && say('still', 'Not yet.'),
    ANY,
    k.over && say('wry', 'Rematch?'),
    k.over && say('wry', 'Same time next week?'),
  ],
};

/* The app's own lines for a plot's pages: one for each slot (reel.js slotsOf), each checked. turn: how many have been asked
   for before; style: how it is told (styles.js). A line is the same for a match whichever other pages are ticked, so ticking one changes none of the rest; a
   fact is told once wherever that can be helped. */
export function ownLines(plot, slots, turn = 0, style = USUAL_STYLE) {
  const pages = TOLD[style] || PAGES;
  const facts = new Map(plot.facts.map((f) => [f.id, f]));
  const who = (x) => (plot.sides[x].name ? `{${x}}` : plot.sides[x].call);
  const k = {
    plot, over: plot.over, gap: plot.gap, changes: plot.changes, w: inWords, W, sides: plot.doubles ? 'Two pairs' : 'Two players',
    has: (id) => facts.has(id), n: (id) => (facts.get(id) || { numbers: [] }).numbers, arc: (...kinds) => kinds.includes(plot.arc),
    A: cap(who('A')), B: cap(who('B')), b: who('B'), does: (x, many, one) => (plot.sides[x].many ? many : one),
    dropped: plot.dropped,
  };
  const told = new Set();
  const words = new Set();
  // each begun at a place of the match's own, so that two of a kind don't sound alike
  const turned = (all, slot) => { const from = seedOf(plot, slot) % Math.max(1, all.length); return [...all.slice(from), ...all.slice(0, from)]; };
  return slots.map((slot) => {
    const all = pages[slot](k).filter(Boolean);
    const bar = all.includes(ANY) ? all.indexOf(ANY) : all.length;
    const order = [...turned(all.slice(0, bar), slot), ...turned(all.slice(bar + 1), slot)].map((x) => ({ slot, ...x })).filter((x) => checked({ lines: [x] }, plot, [slot], { alone: true }).ok);
    const from = turn % order.length;
    const mine = [...order.slice(from), ...order.slice(0, from)];
    const x = mine.find((y) => !words.has(y.line) && !y.facts.some((f) => told.has(f))) || mine.find((y) => !words.has(y.line)) || mine[0];
    x.facts.forEach((f) => told.add(f));
    words.add(x.line);
    return x;
  });
}
