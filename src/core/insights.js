/* What a figure in Trends says about somebody's tennis (Francisco, 29 December 2026: "Can the AI provide insight on those upon clicking?
   Using best knowledge of tennis"; "Yes, build the written insights into Trends"). Written here, by the app: no model is asked, nothing
   leaves the iPhone, and the same figures always read the same way. (Where iPhone has Apple's model, that writes "What it means" from
   these words and the figures beside them: core/reading.js. These stand everywhere else.) For each figure and chart (trends.js):

     means   what it says, from their own figures: the figure beside the others it belongs with
     why     two or three things that usually move it: [what, a sentence or two]
     tip     one thing to try next time, chosen by what the figures say: [a few words, how]
     note    whose it is and where it comes from, where that needs saying

   What it holds to. Only what the figures can show is said of them: nobody's strokes were seen, so a cause is what usually moves a figure,
   never what did. What is worked out (hold, below) is the sum of a game, set or tie-break, not somebody's opinion. The advice is what
   coaches broadly agree on: a first serve that goes in 60 to 65 times in a hundred, a second serve swung as fast as the first with more
   spin on it, returns blocked back deep and down the middle, a drink of about 200 ml at each change of ends and something to eat past two
   hours. Nothing measured by the Watch is read as health. */

const share = (v) => Math.round(v);
const of100 = (f) => Number.parseFloat(f.words); // as it is written, so that what is said always agrees with what is shown
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const small = (n) => NUMBERS[n] || String(n);

/* What the first point of a service game is worth to somebody who wins this share of the points they serve. Tested against the app's own
   scoring: from 15–0 and from 0–15, at each end of each. */
export const firstPoint = (p) => (p == null || (p >= 0.55 && p < 0.605) ? 'Win it and the game is mostly yours. Lose it and you’re back to about even.'
  : p >= 0.645 ? 'Win it and you hardly ever lose the game from there.'
  : p >= 0.605 ? 'Win it and the game is mostly yours. Lose it and you still win more than half of them.'
  : p >= 0.5 ? 'Win it and you win most of those games. Lose it and you lose more than half of them.'
  : 'Lose it and there’s a long way back. Win it and the game is close to even.');
/* How often a game is held by somebody who wins this share of the points they serve (0 to 1), were every point alike. */
export function hold(p) {
  const q = 1 - p;
  return p ** 4 * (1 + 4 * q + 10 * q * q) + 20 * (p * q) ** 3 * (p * p) / (p * p + q * q);
}

// "about three in four": the nearest of the ways people say a share
const PARTS = [[10, 'one in ten'], [20, 'one in five'], [25, 'one in four'], [33, 'one in three'], [40, 'two in five'], [50, 'half'], [60, 'three in five'], [67, 'two in three'], [75, 'three in four'], [80, 'four in five'], [90, 'nine in ten']];
export function part(v) {
  if (v >= 95) return 'nearly all';
  if (v <= 5) return 'hardly any';
  return `about ${PARTS.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a))[1]}`;
}

// How a figure has moved stands beside it already: all that is said of it is where the change is too small to be one.
const moved = (t, f) => (t.span && f.way === 'steady' && f.diff ? `The change since the ${t.span} matches before is too small to mean much.` : null);
// One figure beside the one it belongs with: which of three things to say.
const beside = (d, by, more, same, less) => (d >= by ? more : d <= -by ? less : same);
const few = (n, least, one) => (n < least ? `That’s from ${one ? count(n, one) : `${small(n)} of them`}, so a single match can move it a lot.` : null);

const FIRST_POINT = ['Start with your safest.', 'Play the first point of every service game as if it were game point: the first serve you trust most, and a plan for the ball after it.'];
const DRINK = ['Drink before you’re thirsty.', 'Take about 200 ml at every change of ends, starting with the first, and more when it’s hot. Past two hours, eat something too.'];
const WARM = ['Warm up for longer.', 'A few short sprints, then ten serves to each court, so that your first game isn’t your warm-up.'];
const TRUST = ['Play what you trust.', 'At deuce, use the serve and the first ball that have worked all match. Keep new ideas for 40–0.'];
// where break points are served: worked out for a game with advantages; with Sudden-Death Deuce it is nearer two in three
const most = (t) => (t.sudden ? 'Most break points are served to the ad court' : 'About three in four break points are served to the ad court');
const BACKHAND = 'A serve down the middle to the deuce court, or out wide to the ad court, goes to a right-hander’s backhand.';

/* ---------- each figure ---------- */

const SAYS = {
  points(t, f) {
    const v = of100(f);
    const { better, worse } = t.groups;
    // what has slipped most for its size, among the figures on Trends
    const slipped = worse.map((k) => t.figures[k]).sort((a, b) => Math.abs(b.diff) / b.step - Math.abs(a.diff) / a.step)[0];
    return {
      means: [
        v >= 53 ? 'You win clearly more points than you lose. Whoever does that nearly always wins the match.' : v >= 48 ? 'You and your opponents share the points almost evenly, so your matches turn on a few of them.' : 'Your opponents win more of the points, so you need the big ones to win a match.',
        moved(t, f),
      ],
      why: [
        ['It moves slowly', 'Two or three points in a hundred is a real change. Win 53 in every hundred and you’d expect to win about four matches in five.'],
        ['It’s everything at once', 'Your serve, your return and how you last are all in it, so look at those to see what moved.'],
      ],
      tip: slipped ? ['Pick one thing.', `What has slipped most is ${slipped.title.replace(/^./, (c) => c.toLowerCase())}, from ${slipped.was} to ${slipped.words}. Take that one into your next match, and only that one.`]
        : better.length ? ['Leave it alone.', 'Nothing here has slipped. Keep doing what you’re doing, and look again in a few matches.']
          : ['Pick one thing.', 'Choose a single figure from Trends to work on in your next match. Two or three at once is too many to think about.'],
    };
  },

  firstIn(t, f) {
    const v = of100(f);
    const { onFirst, onSecond } = t.figures;
    const gap = onFirst && onSecond ? of100(onFirst) - of100(onSecond) : null;
    const set = t.match.rows.find((r) => r.key === 'first');
    const [from, to] = set ? [share(set.numbers[0]), share(set.numbers[set.numbers.length - 1])] : [0, 0];
    const worth = gap == null ? 0 : Math.round(gap / 10);
    return {
      means: [
        v < 50 ? 'More than half of the points you serve start with a second serve. Around 60 to 65 in a hundred going in is a good mark for most players.'
          : v < 60 ? 'More than half of your first serves go in. Around 60 to 65 in a hundred is a good mark for most players.'
            : v <= 72 ? 'Your first serve goes in often enough to rely on. Around 60 to 65 in a hundred is a good mark for most players.'
              : 'Your first serve hardly misses. Around 60 to 65 in a hundred is a good mark for most players, so you have some to spare.',
        gap == null ? null : worth >= 1 ? `You win ${onFirst.words} of points behind a first serve and ${onSecond.words} behind a second, so every ten more that go in are worth about ${small(worth)} ${worth === 1 ? 'point' : 'points'}.`
          : `You win ${onFirst.words} of points behind a first serve and ${onSecond.words} behind a second, so getting more of them in won’t change much by itself.`,
        moved(t, f),
      ],
      why: [
        ['Pace', 'A serve hit as hard as you can leaves no room for error. A little less pace goes in more often.'],
        ['The toss', 'Too far in front and the ball finds the net. Too far behind you and it goes long.'],
        ['Tired legs', from - to >= 5 ? `Yours drops from ${from}% in the first set to ${to}% in the ${t.match.columns[t.match.columns.length - 1] === 'Final set' ? 'final' : 'second'}. The legs drive the serve, so they show there first.` : 'The legs drive the serve, so it’s often the first thing to go late in a long match.'],
      ],
      tip: v < 60 ? ['Take a little pace off.', 'Serve at about three-quarter pace, aimed at the middle of the box, until six in ten go in. Then add the pace back a little at a time.']
        : v <= 72 ? ['Move it around.', 'Enough of them go in, so change where they go: out wide, down the middle, into the body. Choose before you bounce the ball.']
          : ['Be a little braver.', 'Add some pace, or aim closer to a line. If about 65 in a hundred still go in, keep it.'],
    };
  },

  onFirst(t, f) {
    const v = of100(f);
    const { firstIn } = t.figures;
    const rare = firstIn && of100(firstIn) < 60;
    return {
      means: [
        v >= 70 ? 'Once your first serve is in, the point is usually yours.' : v >= 60 ? 'Your first serve puts you ahead in the point.' : v >= 53 ? 'Your first serve gives you a small edge.' : v >= 48 ? 'Your first serve isn’t putting you ahead yet. You win about as many of these points as you lose.' : 'Your first serve isn’t putting you ahead yet. You lose more of these points than you win.',
        firstIn ? `You get ${firstIn.words} of them in.` : null,
        moved(t, f),
      ],
      why: [
        ['Where it lands', 'A returner who has to stretch gives you a shorter ball. That often matters more than pace.'],
        ['The ball after it', 'A good first serve opens the court. The next shot is the one that takes the point.'],
        ['Habit', 'Serve to the same place every time and the returner is already there.'],
      ],
      tip: rare && v >= 60 ? ['Play more of them.', `This is the best start you have to a point, and only ${firstIn.words} go in. Take a little pace off until six in ten do.`]
        : ['Plan two shots.', 'Before you serve, decide where it goes and where the ball after it goes. Out wide, then into the open court, is the simplest.'],
    };
  },

  onSecond(t, f) {
    const v = of100(f);
    const { faults } = t.figures;
    return {
      means: [
        v >= 50 ? 'You win at least half of these points, so missing a first serve costs you very little.' : v >= 40 ? 'You lose a few more of these points than you win. That’s common: a second serve is the returner’s chance to attack.' : `This is where opponents get at you. You win ${part(v)} of the points behind your second serve.`,
        faults && faults.value >= 0.05 ? `Double faults are part of it, at ${faults.words} a game.` : null,
        moved(t, f),
      ],
      why: [
        ['Slowing down', 'Ease off and the ball floats. It sits up for the returner, and it misses more often too.'],
        ['Depth', 'A second serve that lands deep keeps the returner back, even when it’s slow.'],
        ['Habit', 'A returner who knows where it’s going can step in and hit it.'],
      ],
      tip: v >= 50 ? ['Keep it deep.', 'Aim for the back of the box. Depth does more than pace to stop a returner stepping in.']
        : ['Swing just as fast.', 'Swing as fast as on your first serve, but brush up the back of the ball. The spin lifts it over the net and brings it down in the box.'],
    };
  },

  faults(t, f) {
    const v = f.value;
    const { onSecond } = t.figures;
    const often = v < 0.05 ? 'You hardly ever serve one.' : v < 0.67 ? `That’s about one every ${small(Math.round(1 / v))} service games.` : v < 1.5 ? 'That’s about one in every service game.' : `That’s about ${small(Math.round(v))} in every service game.`;
    const careful = v < 0.15 && onSecond && of100(onSecond) < 40;
    return {
      means: [
        often,
        careful ? `It may mean your second serve is too careful: you win ${onSecond.words} of the points behind it.` : v < 0.15 ? 'You give very little away.' : v < 0.4 ? 'One is easy to recover from. One at 30–40 is the game.' : 'In a close game, that’s often the difference.',
        moved(t, f),
      ],
      why: [
        ['A slower swing', 'Slowing down takes away the spin that brings the ball into the box.'],
        ['Aiming too fine', 'A second serve near a line is a big risk for a small gain.'],
        ['Nerves', 'A tight arm is a slow arm, and it tightens when the point matters.'],
      ],
      tip: careful ? ['Swing just as fast.', 'You have double faults to spare. Swing as fast as on your first serve, brush up the back of the ball, and aim deeper.']
        : v < 0.15 ? ['Aim a little deeper.', 'With this few, you can afford to push your second serve further back in the box and keep the returner from stepping in.']
          : ['Ten in a row.', 'Practise second serves on their own: ten in a row into the box, and start again when you miss. It’s the closest you’ll get to serving at 30–40.'],
    };
  },

  held(t, f) {
    const v = of100(f);
    const { firstIn, onFirst, onSecond } = t.figures;
    const p = t.serving == null ? null : t.serving / 100;
    const more = p != null && p >= 0.4 && p <= 0.75 ? Math.min(97, Math.round(v + (hold(p + 0.05) - hold(p)) * 100)) : null;
    const helps = firstIn && onFirst && onSecond && of100(onFirst) - of100(onSecond) >= 5;
    return {
      means: [
        `You hold ${part(v)} of your service games.`,
        v >= 75 ? 'Serve like that and you’re in every set to the end.' : v >= 55 ? null : 'Sets are hard to win from there unless you break as often.',
        more == null ? null : `You win ${share(t.serving)} of every hundred points you serve. With five more, you’d expect to hold about ${more}%.`,
        moved(t, f),
      ],
      why: [
        ['The first point', firstPoint(p)],
        ['First serves in', helps ? `Yours go in ${firstIn.words} of the time, and you win more points behind them than behind a second.` : 'They start the point the way you want it to start.'],
        ['Double faults', 'Two in a game, and your opponents need only two more points.'],
      ],
      tip: FIRST_POINT,
    };
  },

  ret(t, f) {
    const v = of100(f);
    const broken = share((1 - hold(1 - v / 100)) * 100);
    return {
      means: [
        `You win ${part(v)} of the points your opponents serve. At that rate you’d expect to break ${part(broken)} of their games.`,
        v >= 45 ? 'The server starts ahead, so anything near half is strong.' : v < 35 ? 'Most of their service games are going by without much trouble.' : null,
        moved(t, f),
      ],
      why: [
        ['Returns in play', 'Every return that goes back, however plain, makes the server hit another ball.'],
        ['Depth', 'Deep and down the middle gives the server no angle and no short ball.'],
        ['Where you stand', 'Further back gives you time against a big first serve. A step in puts pressure on a second.'],
      ],
      tip: ['Deep, down the middle.', 'Block a big first serve back: the pace is already on the ball. On a second serve, step in and aim for the same place.'],
    };
  },

  breaks(t, f) {
    const v = of100(f);
    const { ret } = t.figures;
    const d = ret ? v - of100(ret) : null;
    return {
      means: [
        ret ? `You win ${f.words} of your break points, against ${ret.words} of all the points you return.` : `You win ${part(v)} of your break points.`,
        d == null ? null : beside(d, 5, 'You return best when there’s a game to be won.', 'You play them like any other point, so more breaks will come from more chances.', 'The chances come, and some of them get away.'),
        few(f.of, 15, 'break point'),
        moved(t, f),
      ],
      why: [
        ['Trying too much', 'A break point doesn’t need a winner. One more ball over the net is often enough.'],
        ['The return', 'Miss it and the chance has gone before the point has started.'],
        ['The ad court', `${most(t)}, so a steady return from that side pays.`],
      ],
      tip: ['Decide before the serve.', 'Choose your return as you walk into position: deep, down the middle. Then play the point, not the score.'],
    };
  },

  saved(t, f) {
    const v = of100(f);
    const all = t.serves == null ? null : share(t.serves);
    return {
      means: [
        all == null ? `You save ${part(v)} of the break points against you.` : `You save ${f.words} of the break points against you, and win ${all}% of all the points you serve.`,
        all == null ? null : beside(v - all, 5, 'You serve your way out of trouble well.', 'Pressure isn’t changing how you serve.', 'Break points are costing you more than the rest of your serving.'),
        few(f.of, 15, 'break point'),
        moved(t, f),
      ],
      why: [
        ['Hurrying', 'It’s easy to serve too soon under pressure. The time is yours to take.'],
        ['The first serve', 'A second serve on break point hands your opponents the attack.'],
        ['How many you face', 'The best way to save break points is to face fewer, and that starts with the first point of the game.'],
      ],
      tip: ['Use your most reliable serve.', 'On break point, take your time and serve to the spot you hit most often. Keep the brave one for 40–0.'],
    };
  },

  deuce(t, f) {
    const v = of100(f);
    return {
      means: [
        v >= 55 ? 'The long games are going your way.' : v > 45 ? 'Once a game reaches deuce, it’s close to a coin toss.' : 'Games that reach deuce are getting away from you.',
        few(f.of, 12, 'game'),
        moved(t, f),
      ],
      why: [
        t.sudden ? ['One point or two', 'With Sudden-Death Deuce a single point settles the game. With advantages it takes two in a row, and a small edge grows.']
          : ['Two in a row', 'A small edge grows here. Win 55 points in a hundred and you’d win about 60 of every hundred games from deuce.'],
        ['Cheap mistakes', 'From deuce, one is at least half of what it takes to lose the game.'],
        ['Tired legs', 'Long games are the hard ones, so this says something about how you last too.'],
      ],
      tip: TRUST,
    };
  },

  gap(t, f) {
    const by = Math.abs(f.diff || 0);
    return {
      means: [
        `About ${f.words} seconds pass from the end of one point to the end of the next, with the rally in it. There’s no right number.`,
        !t.span || f.diff == null ? null : f.way === 'steady' ? `Your pace is much the same as over the ${t.span} matches before.` : `That’s ${count(by, 'second')} ${f.diff > 0 ? 'slower' : 'quicker'} than over the ${t.span} matches before.`,
      ],
      why: [
        ['The rallies', 'Longer ones add to it without anybody slowing down.'],
        ['Heat', 'Players take longer between points on a hot day, and they should.'],
        ['Hurrying', 'It’s easy to speed up after a mistake, and make another.'],
      ],
      tip: ['Make it the same every time.', 'Turn away, breathe out, choose where the next ball goes. The same few seconds before every point, ahead or behind.'],
    };
  },

  heart(t, f) {
    return {
      means: [
        `${t.span ? `Over your last ${t.span} matches` : 'So far'} your heart rate has averaged ${f.words} beats a minute while you play.`,
        t.effort.say,
        t.effort.say ? null : moved(t, f),
      ],
      why: [
        ['Heat', 'On a hot day it can run ten beats higher for the same tennis.'],
        ['Fitness', 'As you get fitter, the same tennis usually takes fewer beats.'],
        ['The match', 'Singles, long rallies and a close score all push it up.'],
      ],
      tip: ['Compare like with like.', 'Set it beside matches of the same kind, singles or doubles, and look over a month rather than a day.'],
    };
  },
};

/* ---------- everything else on the closer looks ---------- */

// matches won out of so many, in the stretch looked at and the one before
const tally = (t, x, what) => [
  x.now.of ? `You’ve won ${x.now.won} of ${count(x.now.of, what)} ${t.span ? `in your last ${t.span} matches` : 'so far'}${x.was && x.was.of ? `, and ${x.was.won} of ${x.was.of} in the ${t.span} before` : ''}.` : `There were none in your last ${t.span} matches. You won ${x.was.won} of ${count(x.was.of, what)} in the ${t.span} before.`,
  x.now.of + (x.was ? x.was.of : 0) < 8 ? 'That’s too few to call a trend, so read it over months rather than weeks.' : null,
];
// what came next, beside what usually does
const after = (n, first, [more, same, less]) => [`${first} ${n.value} of the time, against ${n.usual} usually.`, beside(n.percent - n.usually, 8, more, same, less), few(n.of, 15)];

const OTHERS = {
  tiebreaks: { title: 'Tie-breaks', at: (t) => t.back.tiebreaks, says: (t, x) => ({
    means: tally(t, x, 'tie-break'),
    why: [
      ['Your own serve', 'Win every point you serve and a tie-break can’t be lost.'],
      ['The start', 'It’s short. Two loose points leave little time to put them right.'],
      ['Trying something new', 'You got this far with the tennis you have.'],
    ],
    tip: ['Get your first serves in.', 'Take a little pace off so that your first serve starts the point. Then make your opponents hit one more ball on every return.'],
  }) },
  deciders: { title: 'Deciding sets', at: (t) => t.back.deciders, says: (t, x) => ({
    means: tally(t, x, 'deciding set'),
    why: [
      ['Food and drink', 'By now you may be two hours in, when something to eat matters as well as something to drink.'],
      ['Legs', 'Shorter points save them, and so does taking your time between points.'],
      ['A clear plan', 'You’ve seen what works against these opponents. One or two things are enough.'],
    ],
    tip: ['Choose before you start.', 'Sit down, drink, and pick the one pattern that has won you the most points. Begin the set with it.'],
  }) },
  fault: { next: true, says: (t, n) => ({
    means: after(n, 'After a double fault you win the next point', ['You come back well from one.', 'You leave it behind you.', 'Some of it stays with you, so one mistake can cost two points.']),
    why: [
      ['Hurrying', 'It’s natural to want the next point quickly, and that’s when another mistake comes.'],
      ['A careful serve', 'It’s tempting to push the next one in, and the returner is waiting for it.'],
    ],
    tip: ['Start again.', 'Walk away from the line, breathe out slowly, and serve the next one to the spot you hit most often.'],
  }) },
  ace: { next: true, says: (t, n) => ({
    means: after(n, 'After an ace you win the next point', ['One good serve leads to another.', 'You play the next point like any other.', 'The point after one is harder than it should be.']),
    why: [
      ['Wanting another', 'Go for another straight away and the next serve has less room for error.'],
      ['The returner', 'They saw where it went, and they’ll lean that way.'],
    ],
    tip: ['Same rhythm, new place.', 'Take the time you always take, then serve to the other side of the box.'],
  }) },
  broken: { next: true, says: (t, n) => ({
    means: after(n, 'After being broken you break straight back', ['You answer quickly.', 'Being broken doesn’t change how you return.', 'The game after a break tends to go by.']),
    why: [
      ['Nothing to lose', 'The next game is theirs to hold, so you can go after it freely.'],
      ['Their nerves', 'A break counts for little until it’s followed by a hold, and they know it.'],
    ],
    tip: ['Get the first two returns in.', 'Straight after being broken, put two returns back deep before you try anything more.'],
  }) },
  broke: { next: true, says: (t, n) => ({
    means: after(n, 'After a break you hold your next service game', ['You make a break count.', 'You serve as well after a break as at any other time.', 'You sometimes give it straight back.']),
    why: [
      ['Relief', 'It’s easy to relax once you’ve broken. The set isn’t yours until you’ve held.'],
      ['Their answer', 'Expect them to swing freely for a game. A steady serve asks them to do it four times.'],
    ],
    tip: FIRST_POINT,
  }) },
  long: { next: true, says: (t, n) => ({
    means: after(n, 'After losing a long game you win the next one', ['You come back well from one.', 'You put it behind you.', 'A long game lost tends to cost you the next one too.']),
    why: [
      ['Energy', 'A game of ten points or more can take as much out of you as two short ones.'],
      ['Frustration', 'It feels like more than a game. On the scoreboard it’s one.'],
    ],
    tip: ['Take your time.', 'Before the next game, drink, breathe, and think of one thing in the long one that worked. Do that again.'],
  }) },
  courtServe: { title: 'Serving, by court', at: (t) => (t.serve.court.length ? t.serve.court : null), says: (t, [a, b]) => {
    const d = a.percent - b.percent;
    return {
      means: [`You win ${a.percent}% of the points you serve to the deuce court and ${b.percent}% to the ad court.`, beside(d, 6, 'The ad court is the one to work on.', 'It makes little difference which one it is.', 'The deuce court is the one to work on.')],
      why: [
        ['The angle', BACKHAND],
        ['The big points', `${most(t)}, so your best serve belongs there.`],
      ],
      tip: d >= 6 ? ['Go out wide.', 'To the ad court, serve wide more often. It finds a right-hander’s backhand and opens the court for your next ball.']
        : d <= -6 ? ['Go down the middle.', 'To the deuce court, serve down the middle more often. It finds a right-hander’s backhand and gives them less of an angle.']
          : ['Keep them guessing.', 'Change where you serve within a game, in both courts, so nobody can lean one way.'],
    };
  } },
  courtRet: { title: 'Returning, by court', at: (t) => (t.back.court.length ? t.back.court : null), says: (t, [a, b]) => {
    const d = a.percent - b.percent;
    const weaker = d >= 6 ? 'ad' : d <= -6 ? 'deuce' : null;
    return {
      means: [`You win ${a.percent}% of the points served to you in the deuce court and ${b.percent}% in the ad court.`, weaker ? `The ${weaker} court is the one to work on.` : 'You return about as well from both.'],
      why: [
        ['Your backhand', 'If you’re right-handed, it’s the serve down the middle that finds it in the deuce court, and the wide one in the ad court.'],
        ['The big points', `${most(t)}.`],
      ],
      tip: weaker ? ['Cover the serve they like.', `In the ${weaker} court, stand half a step towards the side they keep finding. Make them beat you with the other one.`]
        : ['Watch the first few.', 'Servers have favourites. See where the first few go in each court, and lean that way on a big point.'],
    };
  } },
  pair: { title: 'Returning, in doubles', at: (t) => (t.back.pair.length ? t.back.pair : null), says: (t, [a, b]) => ({
    means: [`Your pair wins ${a.percent}% of the points served to you and ${b.percent}% of those served to your partner.`, beside(a.percent - b.percent, 6, 'You’re getting more out of your side.', 'There’s little between you.', 'Your partner is getting more out of theirs.')],
    why: [
      ['Your side', 'Many players return better from one side than the other. A pair can change only when a new set begins.'],
      ['The player at the net', 'A return that stays away from them starts the point level.'],
    ],
    tip: a.percent - b.percent <= -6 ? ['Try the other side.', 'Agree to swap at the start of a set, and see how your returns feel by the end of it.']
      : ['Crosscourt and low.', 'Keep your return away from the player at the net, and at the server’s feet if they come in.'],
  }) },
  sets: { title: 'Set by set', at: (t) => (t.match.rows.length ? t.match : null), measured: (t) => t.match.rows.some((r) => r.key === 'beat'), says: (t, m) => {
    const by = (key) => { const r = m.rows.find((x) => x.key === key); return r ? share(r.numbers[r.numbers.length - 1]) - share(r.numbers[0]) : 0; };
    const beat = m.rows.find((r) => r.key === 'beat');
    const last = m.columns[m.columns.length - 1] === 'Final set' ? 'final' : 'second';
    return {
      means: [m.say, beat && by('beat') >= 4 ? `Your heart rate climbs from ${beat.values[0]} in the first set to ${beat.values[beat.values.length - 1]} in the ${last}.` : null],
      why: [
        ['Legs', 'The serve starts with them, so first serves are often the first thing to go.'],
        ['Food and drink', 'A drink at every change of ends, and something to eat once a match passes two hours.'],
        ['The first few games', 'Start slowly and you spend the rest of the set catching up.'],
      ],
      tip: by('points') <= -4 || by('first') <= -5 ? DRINK : by('points') >= 4 ? WARM : ['Let matches run.', 'You last well, so there’s no need to force it early. Keep the ball in play and make your opponents work.'],
    };
  } },
  clock: { title: 'By the clock', at: (t) => (t.match.clock.length ? t.match.clock : null), says: (t, list) => {
    const WHEN = { '0–15': 'in the first 15 minutes', '15–30': 'from 15 to 30 minutes', '30–45': 'from 30 to 45 minutes', '45–60': 'from 45 minutes to the hour', '60 on': 'after the first hour' };
    const best = list.reduce((a, b) => (b.percent > a.percent ? b : a));
    const worst = list.reduce((a, b) => (b.percent < a.percent ? b : a));
    const even = best.percent - worst.percent < 6;
    const at = list.indexOf(worst);
    return {
      means: even ? ['You play much the same from start to finish.', `The share of points you win stays between ${worst.percent}% and ${best.percent}%.`] : [`You do best ${WHEN[best.label]}, with ${best.percent}% of the points, and least well ${WHEN[worst.label]}, with ${worst.percent}%.`],
      why: [
        ['The start', 'If the first games go by, it’s often the warm-up that was too short.'],
        ['The middle', 'Attention drifts once a match has settled.'],
        ['The end', 'That’s where food, drink and fitness show.'],
      ],
      tip: even ? ['Let matches run.', 'You last well, so there’s no need to force it early. Keep the ball in play and make your opponents work.'] : at === 0 ? WARM : at === list.length - 1 ? DRINK
        : ['Use the change of ends.', 'When that stretch comes round, sit down, drink, and choose one thing to do in the next two games.'],
    };
  } },
  lengths: { title: 'By the length of a game', at: (t) => (t.match.lengths.length ? t.match.lengths : null), says: (t, list) => {
    const OF = { 'Up to five points': 'up to five points', 'Six to nine points': 'six to nine points', 'Ten points or more': 'ten points or more' };
    const [a, b] = [list[0], list[list.length - 1]];
    const d = b.percent - a.percent;
    return {
      means: [`You win ${a.percent}% of games of ${OF[a.title]}, and ${b.percent}% of those of ${OF[b.title]}.`, beside(d, 8, 'The longer a game goes, the more often it’s yours.', 'Short or long, it makes little difference to you.', 'The longer a game goes, the less often it’s yours.')],
      why: [
        ['Short games', 'They’re won by serves that don’t come back, and by returns that do.'],
        ['Long games', t.sudden ? 'They’re won on the last point or two, whoever led before.' : 'They’re won at deuce, by two good points in a row.'],
      ],
      tip: d >= 8 ? ['Make them long.', 'Get every return back and take their service games to deuce. That’s where you win.'] : d <= -8 ? TRUST : FIRST_POINT,
    };
  } },
  thirds: { title: 'Heart rate and your tennis', at: (t) => (t.effort.thirds.length ? t.effort.thirds : null), measured: () => true, says: (t, list) => {
    const read = (title) => { const x = list.find((y) => y.title === title); return x ? x.values.map(Number.parseFloat) : null; };
    const points = read('Points won');
    const first = read('First serves in');
    const d = points ? points[1] - points[0] : first[1] - first[0];
    return {
      means: [
        `In the calmest third of a match you ${[points ? `win ${points[0]}% of the points` : null, first ? `get ${first[0]}% of your first serves in` : null].filter(Boolean).join(' and ')}. In the hardest, it’s ${[points, first].filter(Boolean).map((x) => `${x[1]}%`).join(' and ')}.`,
        beside(d, 5, 'You play better once your heart rate is up.', 'Your tennis holds up when you’re working hard.', 'You play your best tennis when your heart rate is lower.'),
      ],
      why: [
        ['Breath', 'It’s harder to be precise while you’re getting it back.'],
        ['The score', 'Long, close games push your heart rate up, so some of this is the points themselves.'],
      ],
      tip: d >= 5 ? WARM : ['Let it come down.', 'After a long point, walk to the back of the court and breathe out slowly, twice, before you play again.'],
    };
  } },
  big: { title: 'On big points', at: (t) => t.effort.big, measured: () => true, says: (t, x) => ({
    means: [`Your heart rate averages ${x.big} on break points and at deuce, and ${x.rest} on the rest.`, beside(x.big - x.rest, 4, 'You feel the big ones.', 'The big ones don’t show in it.', 'You’re at your calmest when it counts.')],
    why: [
      ['Nerves, and work', 'Some of it is the occasion. Some of it is that games with a deuce are long ones.'],
      ['Breathing', 'A long breath out helps to bring it down.'],
    ],
    tip: ['One long breath out.', 'Before a big point, breathe out for longer than you breathe in. Then do what you do before every other point.'],
  }) },
  work: { title: 'Work rate', at: (t) => (t.effort.work.now ? t.effort.work : null), measured: () => true, says: (t, { now, was }) => ({
    means: [
      `You use about ${now.kcal} calories an hour${now.km ? ` and cover ${now.km.toFixed(1)} km` : ''}.`,
      !was ? null : beside((now.kcal / was.kcal - 1) * 100, 8, `That’s more than the ${was.kcal} of the ${t.span} matches before.`, `That’s close to the ${was.kcal} of the ${t.span} matches before.`, `That’s less than the ${was.kcal} of the ${t.span} matches before.`),
    ],
    why: [
      ['Singles or doubles', 'Singles has you covering more of the court, so compare each with its own kind.'],
      ['Rallies', 'Longer points mean more of both.'],
    ],
    tip: ['Drink to match.', 'About 200 ml at every change of ends, more when it’s hot, and something to eat if you play past two hours.'],
  }) },
  recovery: { title: 'Recovery', at: (t) => t.effort.recovery, measured: () => true, says: (t, r) => {
    const [a, b] = r.ends || r.points;
    return {
      means: [
        `${r.ends ? 'At a change of ends' : 'Between points'} your heart rate falls by ${count(a, 'beat')} in the first set and ${b} after it.`,
        beside(b - a, 4, 'It comes down further as the match goes on.', 'It comes down as well late on as it does early.', 'It comes down less as the match goes on, which is how tiredness shows.'),
      ],
      why: [
        ['Sitting down', 'Standing and talking keeps it up.'],
        ['Heat', 'Shade and a cold drink both help it to fall.'],
        ['Fitness', 'How fast it falls tends to improve with regular exercise.'],
      ],
      tip: ['Sit down every time.', 'At every change of ends, sit, drink and breathe slowly, even when you feel fine.'],
    };
  } },
};

/* ---------- all of it ---------- */

// in doubles these are the pair's; the rest are their own (trends.js)
const PAIRS = ['points', 'ret', 'breaks', 'saved', 'deuce', 'tiebreaks', 'deciders', 'fault', 'ace', 'broken', 'broke', 'long', 'sets', 'clock', 'lengths'];
const TAPPED = ['firstIn', 'onFirst', 'onSecond', 'faults', 'fault'];
export const WRITTEN = 'Umpire writes this from your figures and what coaches generally advise. It can’t see your strokes.';
export const WRITTEN_REST = 'Umpire writes the rest from your figures and what coaches generally advise. Nothing here has seen your strokes.'; // where Apple's model wrote what it means (reading.js)

// the figures that are Apple Watch's alone, which nothing but the app's own words is ever written of (reading.js)
export const measuredOnly = (key) => key === 'heart' || ['thirds', 'big', 'work', 'recovery'].includes(key);

export const INSIGHTS = [...Object.keys(SAYS), ...Object.keys(OTHERS)];

/* What there is to say of one figure or chart: { key, title, page: the closer look it belongs to, means: a paragraph, why, tip, note };
   null where Trends has nothing to show of it. t: trendsOf's own. measured: false leaves out whatever Apple Watch measured. */
export function insightOf(t, key, { measured: all = true } = {}) {
  if (!all && measuredOnly(key)) return null;
  if (!t) return null;
  const figure = SAYS[key] ? t.figures[key] : null;
  const other = OTHERS[key];
  const next = other && other.next ? t.back.next.find((n) => n.key === key) : null;
  const what = figure || next || (other && other.at ? other.at(t) : null);
  if (!what) return null;
  const said = (figure ? SAYS[key] : other.says)(t, !all && key === 'sets' ? { ...what, rows: what.rows.filter((r) => r.key !== 'beat') } : what);
  const measured = key === 'heart' || !!(other && other.measured && other.measured(t));
  const note = [
    t.doubles && PAIRS.includes(key) ? 'In doubles, this is your pair’s.' : null,
    TAPPED.includes(key) ? 'Faults count only where they were tapped on Apple Watch.' : key === 'ace' ? 'Aces count only where they were marked on Apple Watch.' : null,
    measured ? `${key === 'sets' ? 'Heart rate is measured' : 'Measured'} by Apple Watch and kept on this iPhone. This is about your tennis, not your health: ask a doctor about anything that worries you.` : null,
    WRITTEN,
  ].filter(Boolean).join(' ');
  return { key, title: figure ? figure.title : next ? next.title : other.title, page: figure ? figure.page : null, means: said.means.filter(Boolean).join(' '), why: said.why, tip: said.tip, note };
}
