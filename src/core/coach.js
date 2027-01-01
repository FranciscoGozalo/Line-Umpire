/* Coach's Notes, at the end of a report of one match (report.js) or of several (overallreport.js), for whoever it is of (Francisco, 31 December
   2026: "provide something meaningful to the player, as in what can be done, what can be changed… almost like a virtual coach"; "the figures first
   like the original and the advice after… meaningful like a professional coach would give"; "Build for both, turn it on").

     coachOf(view)      the notes, or null where too few points were seen to say anything:
       { opening, work: { key, title, sure, chart, says: [], yet: said where it isn't sure, steps: [[what, how]] }, strength: { title, says, then: what to do with it } or null,
         soon, or null, plan: [[when, what]], none: said where there is nothing to work on }
       view: { stats: from their side, doubles, matches: how many, won: true, false or null, tally: { won, played } for several, own: how they served
               themselves where that is known (players.js together), again: whether the same two sides met more than once and it got closer }

   What it holds to:
   - One thing to work on. A coach who names eight has named none.
   - Advice only where the figures bear it. Each figure is held against what it would usually be, or against the rest of the same match, by how
     often chance alone would leave it that far away: less than one time in twenty (SURE) and it is said outright; less than one in four (LIKELY) and it is
     something to look at, and says so; else no advice is made of it, and at most it is too soon to say.
   - Of those, the one that cost the most points.
   - Umpire sees who won each point and which serves missed, never a stroke. So why a figure is as it is, is something to find out, with how.
   - What to do about it is written here and is what coaches generally advise (the LTA on practising with second serves alone and from 0–30; the T and
     the body in doubles). These are the notes
     where there is no model to write them: where there is one, all of them are its own, from what foundIn finds here (coaching.js). */
import { inWords, cap } from './saying.js';

const SURE = 0.05;
const LIKELY = 0.25;
const APART = 0.1; // two halves of the same match, beside each other
const ENOUGH = 30; // points seen, before there is anything to say

/* ---------- how likely by chance ---------- */

const logs = [0, 0];
const lf = (n) => { for (let i = logs.length; i <= n; i++) logs.push(logs[i - 1] + Math.log(i)); return logs[n]; };
const exactly = (k, n, p) => Math.exp(lf(n) - lf(k) - lf(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
// as many as k of n, or more; and as few, or fewer: where each comes off p of the time
export const orMore = (k, n, p) => { let s = 0; for (let i = k; i <= n; i++) s += exactly(i, n, p); return Math.min(1, s); };
export const orFewer = (k, n, p) => { let s = 0; for (let i = 0; i <= k; i++) s += exactly(i, n, p); return Math.min(1, s); };
// a of n beside c of m, as far apart as that or further, where nothing sets the two apart (Fisher's exact test)
export function byChance(a, n, c, m) {
  if (!n || !m) return 1;
  const one = (x) => Math.exp(lf(n) + lf(m) + lf(a + c) + lf(n + m - a - c) - lf(x) - lf(n - x) - lf(a + c - x) - lf(m - a - c + x) - lf(n + m));
  const at = one(a);
  let s = 0;
  for (let x = Math.max(0, a + c - m); x <= Math.min(n, a + c); x++) if (one(x) <= at * 1.0000001) s += one(x);
  return Math.min(1, s);
}

/* ---------- in words ---------- */

const said = (n) => (n < 11 ? inWords(n) : String(n));
const some = (n) => (n ? said(n) : 'none');
// "all nine", "both", "none of four", "six of 13"; them: whose they are ("their", "its")
const outOf = (n, of, them = '') => (n === of && of > 1 ? (of === 2 ? `both${them ? ` of ${them}` : ''}` : `all ${said(of)}${them ? ` of ${them}` : ''}`) : `${some(n)} of ${them ? `${them} ` : ''}${said(of)}`);
const pc = (won, of) => Math.round((100 * won) / of);
const count = (n, one, many = `${one}s`) => `${said(n)} ${n === 1 ? one : many}`;
const kept = (n) => Math.min(95, Math.ceil((n + 3) / 5) * 5); // the next round figure up, and never the one it is at

/* ---------- the figures it reads ---------- */

function read({ stats, doubles, matches, own }) {
  const { serve, first, second, doubles: twice, tapped, held, breaks, level, big, backed } = stats;
  // their own serving where it is known, else their side's
  const mine = own && own.faults ? own : null;
  const s = mine
    ? { known: true, of: mine.first.of + mine.second.of, in: mine.first.of, w1: mine.first.won, sec: mine.second.of, w2: mine.second.won, dbl: mine.doubles }
    : { known: tapped[0], of: first.of[0] + second.of[0], in: first.of[0], w1: first.won[0], sec: second.of[0], w2: second.won[0], dbl: twice[0] };
  s.landed = s.sec - s.dbl;
  const you = { sub: 'you', own: 'your' };
  const side = doubles ? { sub: 'your side', own: 'your side’s' } : you;
  const them = doubles ? 'the opponents' : matches > 1 ? 'your opponents' : 'your opponent';
  return {
    s, who: mine || !doubles ? you : side, side, them, doubles, matches, alone: !!mine && doubles,
    serve: { won: serve.won[0], of: serve.of[0] }, ret: { won: serve.of[1] - serve.won[1], of: serve.of[1] },
    their: tapped[1] ? { of: second.of[1], won: second.of[1] - second.won[1] } : { of: 0, won: 0 },
    held: { won: held.won[0], of: held.of[0] }, broke: { won: held.of[1] - held.won[1], of: held.of[1] },
    chances: { won: breaks.won[0], of: breaks.of[0] }, faced: { won: breaks.of[1] - breaks.won[1], of: breaks.of[1] },
    level: { won: level[0], of: level[0] + level[1] }, after: { won: backed.won[0], of: backed.of[0] },
    all: { won: stats.points[0], of: stats.played },
    // the side's, whoever served: who served the points that mattered most isn't kept
    big: tapped[0] ? { of: big.first[0] + big.second[0], dbl: big.doubles[0], rest: first.of[0] + second.of[0] - big.first[0] - big.second[0], all: twice[0] } : null,
  };
}
const rate = ({ won, of }) => (of ? won / of : 0);

/* ---------- what to work on ---------- */

/* Each: null where it doesn't come into it, else { p: how often chance alone would do it, at: about how many points it cost, title, chart, says, steps,
   row: what it comes to in the next match }. A chart's parts: [how many, what, which ink: 'own', 'grey' or 'dark']. */
const WORK = {
  missed(f) {
    const { s, who, doubles, big } = f;
    if (!s.known || s.sec < 8 || s.dbl < 3 || s.dbl / s.sec < 0.15) return null;
    const missed = s.dbl / s.sec;
    const landed = s.landed ? s.w2 / s.landed : 0;
    const needs = Math.ceil((100 * s.w2) / s.sec / 0.9);
    const room = s.landed >= 5 && landed * 100 > needs + 3;
    const pressed = big && big.dbl >= 3 && big.dbl / big.of > (big.all - big.dbl) / big.rest && byChance(big.dbl, big.of, big.all - big.dbl, big.rest) < APART;
    const next = missed >= 0.45 ? [30, 20] : missed >= 0.25 ? [20, 10] : missed >= 0.19 ? [15, 10] : null;
    return {
      p: orMore(s.dbl, s.sec, 0.1), at: (s.dbl - 0.1 * s.sec) * Math.max(0.3, landed), title: 'your second serve',
      chart: { title: `${cap(who.own)} ${s.sec} second serves`, parts: [[s.w2, 'Won', 'own'], [s.landed - s.w2, 'In, but lost', 'grey'], [s.dbl, s.dbl === 1 ? 'Double fault' : 'Double faults', 'dark']] },
      says: [
        `${cap(who.sub)} missed ${said(s.dbl)} of ${s.sec} second serves.${s.landed ? ` When the second serve went in, ${who.sub} won ${count(s.w2, 'point')} of ${said(s.landed)}.` : ''} ${landed >= 0.45 ? 'The rally isn’t the problem. The miss is.' : 'So it has to go in more often first, and be harder to attack second.'}`,
        [
          room ? `So take less risk with it. A second serve that goes in nine times out of ten needs to win only ${needs}% of the points it starts to do better than it did here.` : null,
          pressed ? `${room ? 'It’s also' : 'It’s'} the first thing to go under pressure: ${said(big.dbl)} of ${f.alone ? 'your side’s' : 'the'} ${big.all} double faults came at deuce or on a break point, out of ${big.of} such points.` : null,
        ].filter(Boolean).join(' '),
      ].filter(Boolean),
      steps: [
        ['Find out why', 'Umpire can’t see the miss, so have someone count for one match: net, or long. Into the net, keep your head up and aim higher. Long, put more spin on it. Either way, don’t slow your swing.'],
        ['In practice', 'Play games with second serves only, each one starting at 0–30. A miss there costs what it costs in a match.'],
        ['In the match', doubles ? 'At deuce or on a break point, serve to the T or the body with plenty of spin. Both take away the returner’s angles and bring your partner into the point.' : 'At deuce or on a break point, serve into the body with plenty of spin. It has the most room for error, and gives the returner none to swing.'],
        ['How you’ll know', `${cap(who.sub)} missed ${pc(s.dbl, s.sec)}% of ${who.sub === 'you' ? 'your' : 'its'} second serves. ${next ? `Aim for under ${next[0]}% next time, then ${next[1]}%.` : 'Aim for one in ten.'}`],
      ],
      row: ['Deuce and break points', `Second serve to ${doubles ? 'the T or the body' : 'the body'}. Decide before you walk to the line.`],
    };
  },

  attacked(f) {
    const { s, who, doubles } = f;
    if (!s.known || s.landed < 10 || s.w2 / s.landed >= 0.42) return null;
    const v = pc(s.w2, s.landed);
    return {
      p: orFewer(s.w2, s.landed, 0.5), at: 0.5 * s.landed - s.w2, title: 'your second serve',
      chart: { title: `${cap(who.own)} ${s.landed} second serves that went in`, parts: [[s.w2, 'Won', 'own'], [s.landed - s.w2, 'Lost', 'grey']] },
      says: [
        `The second serve goes in, but it’s being attacked. ${cap(who.sub)} won ${said(s.w2)} of the ${s.landed} points it started, or ${v}%.${s.in >= 10 ? ` Behind a first serve it was ${pc(s.w1, s.in)}%.` : ''}`,
        'A second serve doesn’t have to win the point. It has to stop the returner from starting it on their terms.',
      ],
      steps: [
        ['Find out why', 'Watch where the returner stands. If they step in, the ball is landing short or sitting up. If they stay back and still attack, they know where it’s coming.'],
        ['In practice', 'Aim for the back third of the box. Count only the serves that land there, and stop at twenty.'],
        ['In the match', doubles ? 'Move it between the T and the body, and tell your partner which before you serve.' : 'Move it around: into the body, then wide. The same place twice running lets the returner start early.'],
        ['How you’ll know', `${cap(who.sub)} won ${v}% of the points when it went in. Aim for ${kept(v)}% next time.`],
      ],
      row: ['Your second serve', 'Deep, and not to the same place twice running.'],
    };
  },

  first(f) {
    const { s, who } = f;
    if (!s.known || s.of < 24 || s.in / s.of >= 0.55 || s.sec < 5 || s.in < 5) return null;
    const v = pc(s.in, s.of);
    const [a, b] = [pc(s.w1, s.in), pc(s.w2, s.sec)];
    if (a - b < 8) return null; // getting more of them in wouldn't change much
    const more = Math.round(((0.6 * s.of - s.in) * (a - b)) / 100);
    return {
      p: orFewer(s.in, s.of, 0.6), at: ((0.6 * s.of - s.in) * (a - b)) / 100, title: 'getting your first serve in',
      chart: { title: `${cap(who.own)} ${s.of} first serves`, parts: [[s.in, 'In', 'own'], [s.sec, 'Missed', 'grey']] },
      says: [
        `${cap(who.sub)} got ${said(s.in)} of ${s.of} first serves in, or ${v}%. Behind them ${who.sub} won ${a}% of the points. Behind a second serve it was ${b}%.`,
        `So a first serve that goes in is worth more than one that’s hit harder.${more >= 2 ? ` With six in ten going in, that’s about ${said(more)} more points at the same rates.` : ''}`,
      ],
      steps: [
        ['Find out why', 'Have someone count for one match: net, long or wide. Into the net, aim higher. Long or wide, take a little pace off and aim nearer the middle of the box.'],
        ['In practice', 'Serve at about three-quarter pace until six in ten go in, and only then add pace, a little at a time. Count them. Don’t guess.'],
        ['In the match', 'After two missed first serves running, hit the next one at three-quarter pace. Go back to your own pace when it lands.'],
        ['How you’ll know', `${v}% went in. Aim for ${Math.min(60, kept(v))}% next time${Math.min(60, kept(v)) < 60 ? ', then 60%' : ''}.`],
      ],
      row: ['After two missed first serves', 'Three-quarter pace, middle of the box.'],
    };
  },

  blunt(f) {
    const { s, who, doubles } = f;
    if (!s.known || s.in < 18 || s.w1 / s.in >= 0.5) return null;
    const v = pc(s.w1, s.in);
    return {
      p: orFewer(s.w1, s.in, 0.58), at: 0.58 * s.in - s.w1, title: 'what comes after your first serve',
      chart: { title: `${cap(who.own)} ${s.in} first serves that went in`, parts: [[s.w1, 'Won', 'own'], [s.in - s.w1, 'Lost', 'grey']] },
      says: [`The first serve goes in, but it isn’t putting ${who.sub === 'you' ? 'you' : 'your side'} ahead. ${cap(who.sub)} won ${said(s.w1)} of the ${s.in} points behind it, or ${v}%. The server usually wins more than half.`],
      steps: [
        ['Find out why', 'Notice what comes back. If the return is deep, the serve isn’t moving the returner. If it’s short and you still lose the point, it’s the next ball.'],
        ['In practice', 'Serve, then hit one more ball into the open court, and stop. Ten from each side before you play a point.'],
        ['In the match', doubles ? 'Tell your partner where the serve is going, so that they can move to the middle as it lands.' : 'Before you walk to the line, choose where the serve goes and where the ball after it goes.'],
        ['How you’ll know', `${cap(who.sub)} won ${v}% of the points behind a first serve. Aim for ${kept(v)}% next time.`],
      ],
      row: ['Your first serve', doubles ? 'Say where it’s going. Your partner moves to the middle.' : 'Plan two shots: the serve, and the ball after it.'],
    };
  },

  returns(f) {
    const { ret, their, broke, side, doubles, them } = f;
    if (ret.of < 24 || rate(ret) >= 0.37) return null;
    const v = pc(ret.won, ret.of);
    const second = their.of >= 8 ? pc(their.won, their.of) : null;
    return {
      p: orFewer(ret.won, ret.of, 0.42), at: 0.42 * ret.of - ret.won, title: 'your return',
      chart: { title: `${cap(them)}’${them.endsWith('s') ? '' : 's'} ${ret.of} points on serve`, parts: [[ret.won, side.sub === 'you' ? 'Won by you' : 'Won by your side', 'own'], [ret.of - ret.won, 'Lost', 'grey']] },
      says: [
        `${cap(side.sub)} won ${said(ret.won)} of the ${ret.of} points on their serve, or ${v}%, and ${broke.won ? `broke in ${said(broke.won)} of their ${count(broke.of, 'service game')}` : 'never broke serve'}.${second != null ? ` Off a second serve it was ${second}%.` : ''}`,
        broke.won / Math.max(1, broke.of) < 0.25 ? 'Most of their service games went by without much trouble, which leaves everything resting on yours.' : null,
      ].filter(Boolean),
      steps: [
        ['Find out why', 'Have someone count, for one match, the returns that miss. If they’re most of the points you lose, the first job is only to get the ball back.'],
        ['In practice', `Have someone serve to you for ten minutes. Every return goes ${doubles ? 'crosscourt and deep' : 'deep and down the middle'}. Ten in a row, and start again when you miss.`],
        ['In the match', 'Block a big first serve back: the pace is already on the ball. On a second serve, take a step in.'],
        ['How you’ll know', `${cap(side.sub)} won ${v}% of the points on their serve. Aim for ${kept(v)}% next time.`],
      ],
      row: ['Returning', doubles ? 'Crosscourt and deep, away from the net player.' : 'Deep, down the middle. Make them play.'],
    };
  },

  chances(f) {
    const { chances, ret, side } = f;
    if (chances.of < 6 || ret.of < 20 || rate(chances) >= rate(ret) - 0.1) return null;
    const v = pc(chances.won, chances.of);
    return {
      p: orFewer(chances.won, chances.of, rate(ret)), at: 3 * (rate(ret) * chances.of - chances.won), title: 'break points',
      chart: { title: `${cap(side.own)} ${chances.of} break points`, parts: [[chances.won, 'Won', 'own'], [chances.of - chances.won, 'Got away', 'grey']] },
      says: [`${cap(side.sub)} won ${some(chances.won)} of ${said(chances.of)} break points, or ${v}%, against ${pc(ret.won, ret.of)}% of all the points on their serve. The chances came, and got away.`],
      steps: [
        ['Find out why', 'Think of the last three that got away. Did the return miss, or did you lose the point later? The first is about playing it safer, the second about patience.'],
        ['In practice', 'Play return games that start at 30–40. One point decides each. First to seven.'],
        ['In the match', 'Choose your return as you walk into position: deep, and with room to spare. Then play the point, not the score.'],
        ['How you’ll know', `${cap(side.sub)} won ${some(chances.won)} of ${said(chances.of)}. ${rate(ret) >= 0.45 ? 'Aim for half of them' : 'Aim for four in ten'}, as on every other point.`],
      ],
      row: ['Break points', 'Choose the return as you walk into position. Make them play.'],
    };
  },

  saves(f) {
    const { faced, serve, side } = f;
    if (faced.of < 6 || serve.of < 20 || rate(faced) >= rate(serve) - 0.12) return null;
    const v = pc(faced.won, faced.of);
    return {
      p: orFewer(faced.won, faced.of, rate(serve)), at: 3 * (rate(serve) * faced.of - faced.won), title: 'serving at break point',
      chart: { title: `${cap(count(faced.of, 'break point'))} against ${side.sub}`, parts: [[faced.won, 'Saved', 'own'], [faced.of - faced.won, 'Lost', 'grey']] },
      says: [`${cap(side.sub)} saved ${some(faced.won)} of ${said(faced.of)} break points, or ${v}%, against ${pc(serve.won, serve.of)}% of all the points on ${side.own} serve.`],
      steps: [
        ['Find out why', 'Ask whether you served them the way you serve at 15–love. Most people hurry, or go for more.'],
        ['In practice', 'Play service games that start at 30–40. Save it and the game goes on. First to five.'],
        ['In the match', 'Get the first serve in at three-quarter pace, to the place you trust most. Decide on it before you walk to the line.'],
        ['How you’ll know', `${cap(side.sub)} saved ${some(faced.won)} of ${said(faced.of)}. Aim for half of them next time.`],
      ],
      row: ['Break points against you', 'First serve at three-quarter pace, to the place you trust.'],
    };
  },

  close(f) {
    const { level, all, side } = f;
    if (level.of < 12 || rate(level) >= rate(all) - 0.08) return null;
    const v = pc(level.won, level.of);
    return {
      p: orFewer(level.won, level.of, rate(all)), at: 1.5 * (rate(all) * level.of - level.won), title: 'the close games',
      chart: { title: `${level.of} points at deuce or 30–all`, parts: [[level.won, 'Won', 'own'], [level.of - level.won, 'Lost', 'grey']] },
      says: [`${cap(side.sub)} won ${said(level.won)} of the ${level.of} points at deuce or 30–all, or ${v}%, against ${pc(all.won, all.of)}% of all points. That’s where close games are decided.`],
      steps: [
        ['Find out why', 'Ask whether you play those points differently: a harder serve, a safer return, a winner tried too soon.'],
        ['In practice', 'Play games that all start at deuce. First to seven.'],
        ['In the match', 'Use the pattern that won you the points before it, and choose it before the point starts.'],
        ['How you’ll know', `${cap(side.sub)} won ${v}% of them. Aim for ${kept(v)}% next time.`],
      ],
      row: ['Deuce and 30–all', 'Your usual pattern. Choose it before the point starts.'],
    };
  },
};
const ON_SERVE = ['missed', 'attacked', 'first', 'blunt', 'saves'];

/* ---------- what to use more ---------- */

const STRONG = {
  returns(f) {
    const { ret, their, side, doubles, matches } = f;
    if (ret.of < 20 || rate(ret) < 0.47) return null;
    const off = their.of >= 8 && rate(their) > rate(ret);
    return {
      p: orMore(ret.won, ret.of, 0.42), title: 'the return',
      says: `${cap(side.sub)} won ${pc(ret.won, ret.of)}% of the points on their serve${off ? `, and ${their.won} of the ${their.of} that began with a second serve` : ''}. The server usually starts ahead, so that’s strong.`, then: 'Choose to receive when you win the toss, and step in whenever they miss a first serve.',
      rows: [['The toss', 'Receive.'], ['Their second serve', doubles ? 'Step in. Crosscourt and deep, then move forward together.' : 'Step in. Deep, down the middle.']], matches,
    };
  },
  holding(f) {
    const { held, serve, side } = f;
    if (held.of < 4 || rate(held) < 0.8) return null;
    return { p: orMore(held.won, held.of, 0.6), title: 'your serve', says: `${cap(side.sub)} won ${pc(serve.won, serve.of)}% of the points on ${side.own} serve. Hold as often as that and a match rarely gets away.`, then: 'Choose to serve when you win the toss, and you play from in front.', rows: [['The toss', 'Serve.']] };
  },
  first(f) {
    const { s, who } = f;
    if (!s.known || s.in < 14 || s.w1 / s.in < 0.66) return null;
    return { p: orMore(s.w1, s.in, 0.58), title: 'your first serve', says: `${cap(who.sub)} won ${pc(s.w1, s.in)}% of the points behind a first serve.`, then: 'That’s the serve to have when it’s close. At deuce, take a little pace off and make sure of it.', rows: [['Deuce and 30–all', 'Make sure of the first serve.']] };
  },
  chances(f) {
    const { chances, ret, side } = f;
    if (chances.of < 4 || rate(chances) < 0.6) return null;
    return { p: orMore(chances.won, chances.of, Math.min(0.55, Math.max(0.35, rate(ret)))), title: 'break points', says: `${cap(side.sub)} won ${outOf(chances.won, chances.of)} break points.`, then: 'When one comes, change nothing. The way you play them already works.', rows: [['Break points', 'Change nothing. It works.']] };
  },
  close(f) {
    const { level, all, side } = f;
    if (level.of < 12 || rate(level) < rate(all) + 0.08 || rate(level) < 0.55) return null;
    return { p: orMore(level.won, level.of, rate(all)), title: 'the close games', says: `${cap(side.sub)} won ${said(level.won)} of the ${level.of} points at deuce or 30–all, or ${pc(level.won, level.of)}%, against ${pc(all.won, all.of)}% of all points.`, then: 'So there’s no hurry in a close game. Make them play one more ball.', rows: [['Deuce and 30–all', 'No hurry. Make them play one more ball.']] };
  },
};

/* ---------- too soon to say ---------- */

// What looks like something and may be nothing, and why: two at most.
function soonOf(f, stats, about) {
  const out = [];
  const { after, held, side, s, matches, alone, chances, ret, faced, serve } = f;
  const rest = { won: held.won - after.won, of: held.of - after.of };
  if (after.of >= 3 && rest.of >= 2 && rate(after) <= rate(rest) - 0.1) {
    if (byChance(after.won, after.of, rest.won, rest.of) >= APART) out.push(`${cap(side.sub)} held ${some(after.won)} of ${count(after.of, 'service game')} straight after a break. It looks like a habit, but it’s only ${said(after.of)} games.`);
  }
  if (alone && stats.serve.of[0] > s.of + 12) {
    const theirs = { won: stats.serve.won[0] - s.w1 - s.w2, of: stats.serve.of[0] - s.of };
    const own = (s.w1 + s.w2) / s.of;
    if (Math.abs(own - rate(theirs)) >= 0.08 && byChance(s.w1 + s.w2, s.of, theirs.won, theirs.of) >= APART) out.push(`You won ${pc(s.w1 + s.w2, s.of)}% of the points you served, and your ${matches > 1 ? 'partners' : 'partner'} ${own < rate(theirs) ? 'more' : 'fewer'} of theirs. That can change from one day to the next.`);
  }
  if (about !== 'chances' && chances.of >= 3 && ret.of >= 12 && rate(chances) <= rate(ret) - 0.15) out.push(`${cap(side.sub)} won ${some(chances.won)} of ${count(chances.of, 'break point')}. It feels like a lot of chances missed, but ${said(chances.of)} points can go any way.`);
  if (about !== 'saves' && faced.of >= 3 && serve.of >= 12 && rate(faced) <= rate(serve) - 0.2) out.push(`${cap(side.sub)} saved ${some(faced.won)} of ${count(faced.of, 'break point')}, which is too few to say how you serve on them.`);
  return out.length ? `${out.slice(0, 2).join(' ')} A report on more matches can tell you.` : null;
}

/* ---------- how it went ---------- */

const PLACE = { missed: 'the second serve', attacked: 'the second serve', first: 'getting the first one in', blunt: 'the ball after the first one', saves: 'the break points against you' };
export function openingOf(f, { won, tally }, work) {
  const { held, broke, ret, serve, them, side, doubles, all, matches } = f;
  const several = matches > 1;
  const on = work && ON_SERVE.includes(work.key);
  const lost = broke.of - broke.won;
  const every = several && tally.played > 1 && tally.won === tally.played;
  const none = several && tally.played > 1 && !tally.won;
  const theirs = `${cap(them)} held ${lost && lost / broke.of <= 0.5 ? 'only ' : ''}${some(lost)} of their ${said(broke.of)} service games`;
  const ours = `${cap(side.sub)} held ${outOf(held.won, held.of)} service games`;
  const next = on ? `your own serve has to win more, and the place to ${work.sure ? 'find it' : 'look'} is ${PLACE[work.key]}` : null;
  const share = pc(all.won, all.of);
  if ((several ? every : won) && broke.of >= 2 && held.of >= 2) {
    if (rate(ret) >= rate(serve) || broke.won / broke.of >= rate(held)) return `You won on the return. ${theirs}${next ? `, and a stronger ${doubles ? 'pair' : 'player'} won’t give you that. Against them ${next}` : ''}.`;
    return `You won on your serve. ${ours}${work && !on ? `, and the next step is on theirs: ${work.title}` : next ? `, but there’s more in it: ${PLACE[work.key]}` : ''}.`;
  }
  if ((several ? none : won === false) && broke.of >= 2 && held.of >= 2) {
    if (share >= 48) return `There was very little in it: you won ${share}% of the points. ${work ? `One thing would have closed the gap, and that’s ${work.title}.` : 'Nothing here says you need to change much.'}`;
    if (work && work.key === 'close') return `You won ${share}% of the points, and fewer still at deuce and 30–all. That’s where it got away.`;
    // on whose serve it got away: where there is something to work on, else the one further from what is usual, a server holding about two games in three
    if (work ? on : 0.65 - rate(held) >= 0.35 - rate(broke)) return `It got away on your own serve. ${ours}${next ? `, so that’s where to start, with ${PLACE[work.key]}` : ''}.`;
    return `${ours}${rate(held) >= 0.65 ? ', which is enough to win with' : ''}. It got away on theirs: ${side.sub} ${broke.won ? `broke in ${said(broke.won)} of ${said(broke.of)}` : 'never broke serve'}.`;
  }
  return `${several && tally.played ? `You won ${outOf(tally.won, tally.played)} matches, with ${share}% of the points.` : `You won ${share}% of the points.`} ${ours}, and ${broke.won ? `broke in ${said(broke.won)} of ${said(broke.of)}` : 'never broke serve'}.${work ? ` The place to ${work.sure ? 'find more' : 'look'} is ${work.title}.` : ''}`;
}

/* ---------- all of it ---------- */

/* What the figures bear out, before anything is made of it: { f: the figures as they are read, works: what could be worked on, the surest and the
   dearest first, strong: what could be used more, the least likely by chance first }, or null where too few points were seen. The first of each is
   what Umpire's own notes are of; a model reads them all and chooses for itself (coaching.js). */
export function foundIn(view) {
  if (!view.stats || view.stats.played < ENOUGH) return null;
  const f = read({ matches: 1, ...view });
  const of = (them, far) => Object.entries(them).map(([key, one]) => { const x = one(f); return x && { key, ...x }; }).filter((x) => x && far(x));
  const works = of(WORK, (x) => x.p < LIKELY && x.at > 0.5).map((x) => ({ ...x, sure: x.p < SURE })).sort((a, b) => b.sure - a.sure || b.at - a.at);
  return { f, works, strong: of(STRONG, (x) => x.p < 0.15).sort((a, b) => a.p - b.p) };
}
const SAME = { returns: ['chances'], chances: ['returns'], first: ['blunt'], holding: ['saves', 'missed', 'attacked', 'blunt'], close: ['close'] }; // what can't be a strength beside it
export const beside = (strong, work) => strong.filter((x) => !(work && (x.key === work.key || (SAME[x.key] || []).includes(work.key))));
export const soonIn = (f, stats, work) => soonOf(f, stats, work && work.key);

export function coachOf(view) {
  const { stats, won = null, tally = { won: 0, played: 0 }, again = false } = view;
  const found = foundIn(view);
  if (!found) return null;
  const { f, works: [work = null] } = found;
  const [strong = null] = beside(found.strong, work);
  const plan = [];
  const put = (row) => { if (row && !plan.some(([when]) => when === row[0])) plan.push(row); };
  if (strong) put(strong.rows[0]);
  if (work) put(work.row);
  if (strong) strong.rows.slice(1).forEach(put);
  if (again) put([f.doubles ? 'The same pair again' : 'The same opponent again', f.doubles ? 'Change something early. Have your partner cross at the net in the first few games.' : 'Change something early: where your serve goes, or where you stand to return.']);
  return {
    opening: openingOf(f, { won, tally }, work),
    work: work ? { key: work.key, sure: work.sure, title: work.title, chart: work.chart, says: work.says, steps: work.steps,
      yet: work.sure ? null : `${f.matches > 1 ? 'These matches aren’t' : 'One match isn’t'} enough to be sure of it, so see if it’s the same next time before you change anything.` } : null,
    // nothing far enough from what is usual to be worked on, which is an answer too
    none: work ? null : stats.played < 90 ? `Nothing here is far enough from usual to say. ${f.matches > 1 ? 'A few more matches' : 'A report on several matches'} will tell you more than ${f.matches > 1 ? 'these' : 'one'}.` : `Nothing stands out. No part of ${f.doubles ? 'your side’s' : 'your'} game cost ${f.doubles ? 'it' : 'you'} more than it usually does, so keep playing the way you did.`,
    strength: strong ? { key: strong.key, title: strong.title, says: strong.says, then: strong.then } : null,
    soon: soonOf(f, stats, work && work.key),
    plan: plan.length > 1 ? plan : [], // one line alone is said among the steps already
  };
}

/* The view of one match, from side 0; and of several put together (overall.js overallOf's). */
export const ofMatch = (match, stats, winner) => ({ stats, doubles: match.setup.kind === 'doubles', matches: 1, won: winner == null ? null : winner === 0 });
export function ofSeveral(o) {
  const doubles = o.each.some((x) => x.match.setup.kind === 'doubles');
  const own = o.name && doubles ? (o.people.find((p) => p.name === o.name) || {}).serve : null;
  // the same two sides more than once, and closer the last time than the first
  const met = new Map();
  for (const x of o.each) { const key = [x.with || '', x.against].join('|').toLowerCase(); met.set(key, [...(met.get(key) || []), x]); }
  const closer = [...met.values()].some((all) => { const [a, z] = [all[0], all[all.length - 1]].map((x) => x.stats.points[0] / x.stats.played); return all.length > 1 && z < a - 0.05; });
  return { stats: o.stats, doubles, matches: o.each.length, won: o.each.length === 1 ? o.each[0].won : null, tally: o.tally, own, again: closer };
}
