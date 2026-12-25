/* The app's own trailers, for when there is no signal, no key, or nothing from Claude that passes: a few tellings of each
   kind of story (trailer.js ARCS), each held to the same check as Claude's. Which one a match has goes by the match, and
   Write Another moves on to the next. They are plainer than what is written for one match alone, and as true. */
import { checked, seedOf } from './trailer.js';

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function inWords(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ''}`;
  return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${inWords(n % 100)}` : ''}`;
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const W = (n) => cap(inWords(n));
// "Fifty-six minutes", "One hour, eleven minutes"
function span(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const mins = `${inWords(m)} ${m === 1 ? 'minute' : 'minutes'}`;
  return cap(h ? `${inWords(h)} ${h === 1 ? 'hour' : 'hours'}${m ? `, ${mins}` : ''}` : mins);
}

const say = (tone, line, ...facts) => ({ who: 'narrator', tone, line, facts, call: '' });
const quiet = { who: 'silence', line: '', facts: [], tone: 'low', call: '' };

// What the tellings are made with: the plot's facts and calls, asked for by name; null for what there isn't.
function kit(plot) {
  const facts = new Map(plot.facts.map((f) => [f.id, f]));
  const has = (id) => facts.has(id);
  const n = (id) => (facts.get(id) || { numbers: [] }).numbers;
  // the first of these kinds of call after the one before it, so a telling keeps to the order things were called in
  let from = -1;
  const cue = (c) => ({ who: 'umpire', call: c.id, line: '', facts: [], tone: 'low' });
  const call = (...kinds) => {
    for (const kind of kinds) {
      const i = plot.calls.findIndex((x, n) => n > from && x.kind === kind);
      if (i >= 0) { from = i; return cue(plot.calls[i]); }
    }
    return null;
  };
  const last = plot.calls.find((c) => c.last);
  const who = (x) => (plot.sides[x].name ? `{${x}}` : plot.sides[x].call);
  const A = who('A');
  const B = who('B');
  // the verb that goes with a side: ('hold', 'holds')
  const does = (x, many, one) => (plot.sides[x].many ? many : one);
  const sides = plot.doubles ? 'Two pairs' : 'Two players';
  const long = span(plot.minutes);
  const open = plot.gap > 0 && plot.gap <= 6 ? say('low', `${long}. ${sides}. ${W(plot.gap)} ${plot.gap === 1 ? 'point' : 'points'} between them.`, 'length', 'margin')
    : plot.gap === 0 ? say('low', `${long}. ${sides}. Not one point between them.`, 'length', 'margin')
    : say('low', `${long}. ${W(plot.points)} points.`, 'length', 'points');
  return { plot, has, n, call, A: cap(A), a: A, B: cap(B), b: B, does, sides, long, open, end: last ? cue(last) : null, start: () => { from = -1; } };
}

/* The last line, after the umpire's: those that are true of this match, and those that are true of any of its kind. */
function stings({ plot, has, n, A, b }) {
  const out = [];
  if (has('fewer')) out.push(say('wry', `${A} lost more points. Just not the last one.`), say('wry', `Count the points and ${b} won it.`));
  else if (plot.gap && plot.gap <= 6) out.push(say('warm', `${W(plot.gap)} ${plot.gap === 1 ? 'point' : 'points'}. That was the difference.`, 'margin'));
  if (has('needed') && n('needed')[0] >= 3 && n('needed')[0] <= 5 && plot.secret) out.push(say('wry', `It only took ${inWords(n('needed')[0])} tries.`, 'needed'));
  if (has('firstwin')) out.push(say('warm', 'There’s a first time for everything.'));
  if (plot.arc === 'escape') out.push(say('wry', 'It’s never over until it’s called.'), say('warm', 'That’s how close it was.'));
  if (plot.arc === 'comeback' || plot.arc === 'turnaround') out.push(say('wry', 'Never leave early.'), say('warm', 'It’s never too late. Ask them.'));
  if (plot.arc === 'decider' || plot.arc === 'margins') out.push(say('low', 'Play it again and who knows.'), say('wry', 'Rematch?'));
  if (plot.arc === 'wall') out.push(say('low', 'Some doors stay shut.'), say('wry', 'Knock again next time.'));
  if (plot.arc === 'runaway' || plot.arc === 'control') out.push(say('warm', 'Some days it’s simply there.'), say('wry', 'Rematch?'));
  if (plot.arc === 'rematch') out.push(say('wry', 'Same time next week?'), say('warm', 'Now it’s a rivalry.'));
  return out;
}

/* The tellings of each kind of story: each answers with its beats, or null where the match hasn't what it is built on. */
const TELLINGS = {
  escape: [
    (k) => [k.open, k.call('setB', 'level', 'setA'), k.has('setdown') ? say('building', k.has('back') ? `A set down. ${W(k.n('back')[1])}–${inWords(k.n('back')[0])} down. Nearly done.` : 'A set down. Nearly done.', 'setdown', ...(k.has('back') ? ['back'] : [])) : say('building', 'And still nothing settled.'),
      k.has('setdown') && k.has('streak') ? k.call('level') : null, say('hushed', 'One point from losing it all.', 'saved'), k.call('matchpoint'), quiet, say('struck', 'Not today.'), k.end],
    (k) => [say('hushed', 'There was a moment when this was over.'), say('low', `${k.long}.`, 'length'), k.call('setB', 'setA'), say('building', `${k.B} had one hand on it.`), k.call('matchpoint'), quiet, say('struck', 'And then it wasn’t.'), k.end],
    (k) => (k.has('setdown') ? [say('low', 'Some matches are over before they finish.'), k.call('setB'), say('building', 'This one looked like it.'), k.call('level'), say('hushed', 'Then this.'), k.call('matchpoint'), quiet, say('struck', 'Look again.'), k.end] : null),
    (k) => (k.n('saved')[0] > 1 ? [say('low', 'How many chances does a match give you?'), k.call('setB', 'setA', 'level'), say('hushed', `${W(k.n('saved')[0])} match points. All of them against.`, 'saved'), k.call('matchpoint'), quiet, say('struck', 'All of them saved.'), k.end] : null),
  ],
  comeback: [
    (k) => [say('low', 'Most matches end the way they start.'), k.call('setB'), say('building', `${k.long}. All the time in the world.`, 'length'), k.call('level'), quiet, say('struck', 'Most.'), k.end],
    (k) => [k.open, k.call('setB'), say('hushed', 'A set down.', 'setdown'), k.has('streak') ? say('building', `Then ${inWords(k.n('streak')[0])} games. In a row.`, 'streak') : say('building', 'So start again.'), k.call('level'), quiet, say('struck', 'Now finish it.'), k.end],
    (k) => [say('low', 'What do you do when you’re a set down?', 'setdown'), k.call('setB'), quiet, say('struck', 'You win the next one.'), k.call('level'), say('building', 'Now it’s a match.'), k.end],
  ],
  rematch: [
    (k) => [say('low', 'They have done this before.'), say('low', k.has('firstwin') ? `${W(k.n('past')[0])} times. ${k.B} won them all.` : `${k.B} won the last ${inWords(k.plot.lost)}.`, 'past'), k.call('setB', 'setA'), say('building', 'The same sides. The same court.'), k.call('level', 'tiebreak', 'lastpoint'), quiet, say('struck', 'Not the same ending.'), k.end],
    (k) => (k.has('firstwin') ? [say('low', `Until today, ${k.b} had never lost this one.`), k.call('setB', 'setA'), say('building', k.open.line, ...k.open.facts), k.call('level', 'lastpoint'), quiet, say('struck', 'Until today.'), k.end] : null),
  ],
  decider: [
    (k) => (k.has('set2') ? [k.open, k.call('setA'), say('building', 'It could have ended there.'), k.call('level'), say('hushed', 'All that, to be back where they began.'), k.call('lastpoint'), quiet, k.end] : null),
    (k) => (k.has('set3') ? [say('low', `${k.sides}. Three sets. One question.`, 'set3'), k.call('setA'), say('building', 'Not yet.'), k.call('level'), say('hushed', 'Now it counts.'), k.call('lastpoint'), quiet, k.end] : null),
    (k) => (k.has('set2') ? null : [say('low', 'One set. That was the deal.', 'set1'), k.call('tiebreak'), say('building', 'Twelve games couldn’t split them.', 'set1'), quiet, say('hushed', 'Something had to.'), k.end]),
  ],
  turnaround: [
    (k) => [say('low', `This was ${k.plot.sides.B.name ? '{B}’s' : k.plot.sides.B.call === 'you' ? 'yours' : 'theirs'}. Look at it.`), k.call('ahead'), quiet, say('struck', `${k.A} had other ideas.`), k.has('streak') ? say('building', `${W(k.n('streak')[0])} games. In a row.`, 'streak') : say('building', 'One game. Then another.', 'back'), k.call('setA', 'streak'), say('low', `${k.long}.`, 'length'), k.end],
    (k) => [say('low', `${W(k.n('back')[1])}–${inWords(k.n('back')[0])} down. What would you do?`, 'back'), k.call('ahead'), quiet, say('struck', 'Keep playing.'), k.call('setA', 'streak'), say('building', `${W(k.n('back')[2])}–${inWords(k.n('back')[3])}. Work that out.`, 'back'), k.end],
  ],
  margins: [
    (k) => (k.has('set2') ? [say('low', 'Straight sets. Sounds simple.'), k.call('setA'), k.plot.gap ? say('building', `${W(k.plot.points)} points. ${W(k.plot.gap)} in it.`, 'points', 'margin') : say('building', `${W(k.plot.points)} points. Nothing in it.`, 'points'), k.call('tiebreak', 'lastpoint', 'longest'), quiet, say('hushed', 'It was never simple.'), k.end] : null),
    (k) => [k.open, k.call('setA', 'tiebreak', 'longest'), say('building', 'Read the score and you’d think you knew.'), k.call('lastpoint'), quiet, say('hushed', 'You don’t.'), k.end],
  ],
  wall: [
    (k) => [say('low', `${W(k.n('held')[0])} service games.`, 'held'), say('building', k.n('held')[1] ? `${W(k.n('held')[1])} ${k.n('held')[1] === 1 ? 'chance' : 'chances'} to break. None taken.` : 'Not one break point.', 'held'), k.call('setA', 'longest', 'lastpoint'), say('low', 'There was no way in.'), k.end],
    (k) => [say('low', 'How do you get past a wall?'), k.call('setA', 'longest', 'lastpoint'), quiet, say('struck', 'You don’t.'), k.end],
  ],
  runaway: [
    (k) => [say('struck', `${k.long}.`, 'length'), say('low', 'That’s all it took.'), k.call('setA', 'streak', 'lastpoint'), say('building', 'No pause. No way back.'), k.end],
    (k) => [say('low', 'Blink.'), k.call('setA', 'streak', 'lastpoint'), say('wry', 'You missed it.'), say('building', `${k.long}, start to finish.`, 'length'), k.end],
    (k) => (k.has('streak') && k.n('streak')[0] >= 4 ? [say('low', 'One game. Then another.', 'streak'), say('building', `${W(k.n('streak')[0])} in a row before anyone could stop it.`, 'streak'), k.call('streak', 'setA'), say('low', `${k.long}.`, 'length'), k.end] : null),
  ],
  control: [
    (k) => [k.open, k.call('setA', 'streak', 'longest'), k.has('streak') ? say('building', `${W(k.n('streak')[0])} games in a row. That was the moment.`, 'streak') : say('building', 'And no looking back.'), k.call('lastpoint'), quiet, k.end],
    (k) => (k.has('longest') ? [say('low', `One game. ${W(k.n('longest')[0])} points.`, 'longest'), k.call('longest'), say('building', 'That’s where it was decided.'), k.call('setA', 'lastpoint'), say('low', 'The rest is on the board.'), k.end] : null),
  ],
  unfinished: [
    (k) => [k.open, k.call('setA', 'setB', 'game'), say('building', 'It was just getting good.'), quiet, k.call('stood'), say('struck', 'To be continued.')],
    (k) => [say('low', 'Every match has an ending.'), k.call('setA', 'setB', 'game'), say('building', 'This one doesn’t.'), quiet, k.call('stood'), say('hushed', 'Not yet.')],
  ],
};
// For a match that none of its own kind's tellings fits.
const ANY = [
  (k) => [k.open, k.call('setA', 'setB', 'level', 'tiebreak', 'longest', 'streak', 'game', 'lastpoint'), say('building', 'And it wasn’t done yet.'), k.end || k.call('stood')],
  (k) => [k.open, say('building', 'Everything is on the board.'), k.end || k.call('stood')],
];

const spokenIn = (beats) => beats.filter((x) => x.who === 'narrator').map((x) => x.line);
// Its first and last lines, kept so that the next one isn't like it.
export const linesOf = (beats) => spokenIn(beats);

/* The app's own trailer for a plot: its beats, checked. turn and before: as Claude is given them (trailerBrief.js). null
   only for a match with nothing to tell. */
export function ownTrailer(plot, { turn = 0, before = [] } = {}) {
  const k = kit(plot);
  const seed = seedOf(plot);
  const last = stings(k);
  const made = [];
  for (const group of [TELLINGS[plot.arc], ANY]) {
    group.forEach((tell, i) => {
      k.start();
      const told = tell(k);
      if (!told) return;
      const beats = [];
      // the same call is never played twice, nor two together
      for (const x of told.filter(Boolean)) {
        const prior = beats[beats.length - 1];
        if (x.who === 'umpire' && beats.some((y) => y.who === 'umpire' && y.call === x.call)) continue;
        if (x.who === 'umpire' && prior && prior.who === 'umpire') beats.pop();
        beats.push(x);
      }
      const tails = plot.over && last.length ? last : [null];
      tails.forEach((tail, j) => {
        // nothing is said twice
        if (tail && tail.facts.some((f) => beats.some((x) => x.facts && x.facts.includes(f)))) return;
        const whole = tail ? [...beats, tail] : beats;
        const read = checked({ beats: whole }, plot);
        if (read.ok) made.push({ beats: read.beats, own: group !== ANY, i, j });
      });
    });
    if (made.length) break;
  }
  if (!made.length) return null;
  // a different telling each turn first, then a different last line
  const tellings = [...new Set(made.map((m) => m.i))];
  const used = new Set(before.flatMap((lines) => [lines[0], lines[lines.length - 1]]));
  const order = made.slice().sort((x, y) => {
    const place = (m) => { const at = tellings.indexOf(m.i); const all = made.filter((q) => q.i === m.i); return ((at - (seed % tellings.length) + tellings.length) % tellings.length) + tellings.length * ((all.indexOf(m) - ((seed >>> 4) % all.length) + all.length) % all.length); };
    return place(x) - place(y);
  });
  const fresh = order.filter((m) => { const l = spokenIn(m.beats); return !used.has(l[0]) && !used.has(l[l.length - 1]); });
  const from = fresh.length ? fresh : order;
  return from[turn % from.length].beats;
}
