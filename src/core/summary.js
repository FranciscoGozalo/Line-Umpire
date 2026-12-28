/* A match in a paragraph or two, for its page, above the numbers (Francisco, 27 December 2026: "Every match should have a summary
   paragraph or two written in the same framework from the apple language model, just before the stats").

     summaryOf   the match in Umpire's own words: { first, second }, each a list of sentences, all of them worked out from its points.
                 The first is what happened, in order; the second what explains it
     askSummary  the same facts as they are put to Apple's model on this iPhone: { rules, content }
     readSummary what came back, read against the match: { paragraphs, problems }, usable where there are none
     shownIn     its paragraphs with the names in them

   It is the reel's framework (story.js): the facts first, a writer second, and nothing used that the facts don't bear out. The model
   is on the iPhone itself, so nothing leaves it, and is small: it is given the sentences and asked to make good paragraphs of them,
   not to work anything out. It never sees a name either, so that no name can turn its head: Alder and Birch stand for whoever
   played, and are put right as it is shown, which also keeps it right when a player's name is edited. */
import { resultOf, sideNames, stateOf, winnerOf } from './match.js';
import { inWords } from './saying.js';
import { NEVER, STOCK, numbersIn, plotOf } from './story.js';
import { untrue } from './conditions.js';
import { percent, statsOf } from './stats.js';

const other = (x) => 1 - x;
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const small = (n) => (n < 11 ? inWords(n) : String(n));
const several = (n, word, many = `${word}s`) => `${small(n)} ${n === 1 ? word : many}`;
// "an hour and 33 minutes", "48 minutes"
const lasted = (m) => (m < 60 ? several(m, 'minute') : [m < 120 ? 'an hour' : several(Math.floor(m / 60), 'hour'), m % 60 ? several(m % 60, 'minute') : ''].filter(Boolean).join(' and '));

/* Who the two are, in a sentence: { is (the name), own ("Ana’s"), many: takes a plural verb }. */
const you = { is: 'you', own: 'your', owns: 'yours', many: true };
export function sidesOf(match) {
  const doubles = match.setup.kind === 'doubles';
  return sideNames(match.setup).map((name, side) => {
    if (name) return { is: name.replace(' & ', ' and '), own: `${name.replace(' & ', ' and ')}’s`, many: name.includes(' & ') };
    if (!side) return you;
    return doubles ? { is: 'your opponents', own: 'your opponents’', many: true } : { is: 'your opponent', own: 'your opponent’s', many: false };
  });
}
// The stand-ins a model is given: the same two on every match.
const standIns = (match) => {
  const doubles = match.setup.kind === 'doubles';
  const a = winnerOf(match) === 1 ? 1 : 0;
  return sideNames(match.setup).map((name, side) => {
    if (!name && !side) return you;
    const tree = side === a ? 'Alder' : 'Birch';
    const many = name ? name.includes(' & ') : doubles;
    return many ? { is: `the ${side === a ? 'Alders' : 'Birches'}`, own: `the ${side === a ? 'Alders’' : 'Birches’'}`, many: true } : { is: tree, own: `${tree}’s`, many: false };
  });
};

export function summaryOf(match, who = sidesOf(match)) {
  const stats = statsOf(match);
  const plot = plotOf(match);
  if (!stats || !plot) return { first: [], second: [], spare: [] };
  const { a, over, retired } = plot;
  const b = other(a);
  const [A, B] = [who[a], who[b]];
  const { sets } = resultOf(match);
  const done = plot.sets.length;
  const score = (side) => sets.map((g) => `${g[side]}–${g[other(side)]}`).join(' ');
  const isTie = (i) => stats.list.some((g) => g.tiebreak === 'match' && g.set === i);
  const time = lasted(stats.minutes);

  /* ---- what happened ---- */
  // how a set was won, by whoever won it: "with four games in a row", or '' where there is nothing to say of it
  const howWon = (i) => {
    const { side, own: [won, lost], tiebreak } = plot.sets[i];
    const games = stats.list.filter((g) => g.set === i && !g.tiebreak);
    const broke = (x) => games.filter((g) => g.side === x && g.server !== x).length;
    const [mine, theirs] = [broke(side), broke(other(side))];
    let run = 0;
    let most = 0;
    games.forEach((g) => { run = g.side === side ? run + 1 : 0; most = Math.max(most, run); });
    if (isTie(i)) return '';
    if (stats.back && stats.back.set === i && stats.back.side === side) return `from ${stats.back.from.join('–')} down`;
    if (tiebreak) return 'on a tie-break';
    if (!lost) return 'without dropping a game';
    if (most >= 4 && most < won) return `with ${small(most)} games in a row`;
    if (mine === 1 && !theirs) return 'with its only break of serve';
    if (mine > theirs + 1 || (mine > 1 && !theirs)) return `with ${small(mine)} breaks of serve to ${theirs ? small(theirs) : 'none'}`;
    return '';
  };
  const how = plot.sets.map((_, i) => (howWon(i) ? ` ${howWon(i)}` : ''));
  const by = plot.sets.map((x) => who[x.side].is);
  const first = [];
  if (over) first.push(`${A.is} beat ${B.is} ${score(a)} in ${time}${done === 1 && how[0] ? `,${how[0].replace('its only', 'the only')}` : ''}`);
  else if (retired) first.push(`${A.is} won it when ${B.is} couldn’t go on, with the score at ${score(a)} after ${time}`);
  else {
    const last = sets[sets.length - 1] || [0, 0];
    const lead = plot.sets.reduce((n, x) => n + (x.side ? -1 : 1), 0) || last[0] - last[1];
    first.push(lead ? `play stopped after ${time}, with ${who[lead > 0 ? 0 : 1].is} leading ${who[lead > 0 ? 1 : 0].is} ${score(lead > 0 ? 0 : 1)}` : `play stopped after ${time}, with ${who[0].is} and ${who[1].is} level at ${score(0)}`);
  }
  const third = () => (isTie(2) ? `the match tie-break, ${plot.sets[2].own.join('–')}` : `the final set${how[2]}`);
  if (over && done === 2 && by[0] === by[1]) {
    if (how[0] && how[1]) first.push(`the first set came${how[0]}, the second${how[1]}`);
    else if (how[0] || how[1]) first.push(`the ${how[0] ? 'first' : 'second'} set came${how[0] || how[1]}`);
  } else if (over && done === 3 && by[0] !== by[1]) {
    if (by[1] === by[2]) first.push(`${by[0]} took the first set${how[0]}`, `${by[1]} won the second${how[1]}, and then ${third()}`);
    else first.push(`${by[0]} took the first set${how[0]}, and ${by[1]} the second${how[1]}`, `${by[2]} ${isTie(2) ? 'won' : 'took'} ${third()}`);
  } else if (!over && done) first.push(done === 1 ? `${by[0]} had taken the first set${how[0]}` : by[0] === by[1] ? `${by[0]} had taken the first two sets` : `${by[0]} had taken the first set${how[0]}, and ${by[1]} the second${how[1]}`);
  if (over && stats.saved && !stats.unseen) first.push(`${B.is} had ${several(stats.saved, 'match point')}, and ${A.is} saved ${stats.saved === 1 ? 'it' : stats.saved === 2 ? 'both' : 'them all'}`);
  else if (over && stats.matchPoints.of[a] > 2) first.push(`it took ${A.is} ${several(stats.matchPoints.of[a], 'match point')} to finish it`);

  /* ---- what explains it: the most telling, up to four, in this order. Each is said of a side (by), or (else) another way
     round, for where the sentence before it began with the same one ---- */
  const found = [];
  const add = (worth, side, say, round) => found.push({ worth, by: side, say, else: round });
  const { points, serve, breaks, held, deuce, shots, doubles, tapped, runs, game, played, level } = stats;
  const apart = Math.abs(points[0] - points[1]);
  const up = points[a] >= points[b] ? a : b;
  const none = (n) => (n ? small(n) : 'none');
  // "three of seven break points", "the only one"
  const rate = (x, what) => (breaks.of[x] === 1 ? (breaks.won[x] ? `the only ${what ? what.slice(0, -1) : 'one'} ${who[x] === you ? 'you' : 'they'} had` : `none of ${what ? `one ${what.slice(0, -1)}` : 'one'}`) : breaks.of[x] === 2 && breaks.won[x] === 2 ? `both ${what || 'of two'}`.replace('both of two', 'both') : `${none(breaks.won[x])} of ${small(breaks.of[x])}${what ? ` ${what}` : ''}`);
  if (!stats.unseen && played >= 12) {
    if (!apart) add(9, null, () => (over ? `both sides won ${points[a]} points, so all there was between them was when they came` : `both sides had won ${points[a]} points`));
    else if (over && points[a] < points[b]) add(10, b, (x) => `${x} won more points, ${points[b]} to ${points[a]}, and still lost`);
    else if (apart * 14 <= played) add(8, null, () => `only ${several(apart, 'point')} separated them, ${points[up]} to ${points[other(up)]}`);
    else add(5, up, (x) => `${x} won ${points[up]} of the ${played} points`, `of the ${played} points, ${who[up].is} won ${points[up]}`);
    const whole = held.of[a] > 2 && held.won[a] === held.of[a];
    if (whole && breaks.of[b]) add(9, a, (x) => `${x} never lost serve, saving ${breaks.of[b] === 1 ? 'the one break point against them' : breaks.of[b] === 2 ? 'both break points against them' : `all ${small(breaks.of[b])} break points against them`}`.replace('against them', A === you ? 'against you' : 'against them'));
    if (breaks.of[a] && !breaks.of[b]) add(8, b, (x) => `${x} never had a break point, and ${A.is} took ${rate(a, 'chances')}`);
    else if (breaks.of[a] && whole) add(6, a, (x) => `${x} took ${rate(a, 'break points')} at the other end`, `at the other end ${A.is} took ${rate(a, 'break points')}`);
    else if (breaks.of[a] && breaks.of[b]) add(7, a, (x) => `${x} took ${rate(a, 'break points')}, and ${B.is} ${rate(b)}`, `of the break points ${A.is} took ${rate(a)}, and ${B.is} ${rate(b)}`);
  }
  if (serve.of[0] >= 15 && serve.of[1] >= 15) {
    const on = [0, 1].map((x) => percent(serve.won[x], serve.of[x]));
    const best = on[a] >= on[b] ? a : b;
    if (Math.abs(on[a] - on[b]) >= 6) add(6, null, () => `on serve ${who[best].is} won ${on[best]}% of the points to ${who[other(best)].own} ${on[other(best)]}%`);
    else add(3, null, () => `there was little in it on serve, ${on[a]}% of the points there to ${A.is} and ${on[b]}% to ${B.is}`);
  }
  if (shots) {
    const all = shots.winners; // as the numbers under it count them: an ace is one of its own there
    const best = all[a] >= all[b] ? a : b;
    if (all[0] + all[1] >= 6 && all[0] !== all[1]) add(5, best, (x) => `${x} hit ${several(all[best], 'winner')} to ${who[other(best)].own} ${none(all[other(best)])}`, `the winners were ${who[best].owns || who[best].own}, ${small(all[best])} to ${none(all[other(best)])}`);
  }
  const poor = doubles[a] >= doubles[b] ? a : b;
  if (tapped[poor] && doubles[poor] >= 4 && doubles[poor] >= doubles[other(poor)] * 2) add(4, poor, (x) => `${x} served ${several(doubles[poor], 'double fault')}`, `there were ${several(doubles[poor], 'double fault')} from ${who[poor].is}`);
  const deuces = deuce[0] + deuce[1];
  if (deuces >= 5 && Math.abs(deuce[0] - deuce[1]) >= 3) { const best = deuce[0] > deuce[1] ? 0 : 1; add(6, null, () => `of the ${small(deuces)} games that went to deuce, ${who[best].is} won ${small(deuce[best])}`); }
  if (level[0] + level[1] >= 10 && Math.abs(level[0] - level[1]) >= 5) { const best = level[0] > level[1] ? 0 : 1; add(5, null, () => `at thirty–all and deuce, ${who[best].is} won ${small(level[best])} of the ${small(level[0] + level[1])} points`); }
  const streak = runs.points[a] >= runs.points[b] ? a : b;
  if (runs.points[streak] >= 8) add(4, null, () => `at one stage ${who[streak].is} won ${small(runs.points[streak])} points in a row`);
  if (game && game.points >= 14) add(4, null, () => `the longest game took ${game.points} points and ${several(game.deuces, 'deuce')}, and went to ${who[game.winner].is}`);
  const chosen = found.map((x, i) => ({ ...x, i })).sort((x, y) => y.worth - x.worth || x.i - y.i).slice(0, 4).sort((x, y) => x.i - y.i);
  let last = null; // whose sentence the last one was
  const second = chosen.map((x) => {
    const w = x.by == null ? null : who[x.by];
    const same = x.by != null && last === x.by;
    const text = same && w.many && w !== you ? x.say('they') : same && x.else ? x.else : x.say(w && w.is);
    last = x.by;
    return text;
  });
  const said = (list) => list.map((t) => `${cap(t)}.`);
  return { first: said(first), second: said(second), spare: said(found.filter((x) => !chosen.some((c) => c.say === x.say)).map((x) => x.say(x.by == null ? null : who[x.by].is))) };
}
export const inParagraphs = ({ first, second }) => [first, second].filter((x) => x.length).map((x) => x.join(' '));

/* ---------- asked of Apple's model on this iPhone ---------- */

const MOST = 130; // words in all
const LEAST = 35;
export const TRIES = 3;

const RULES = `You write the short report of a tennis match between friends, for the page where they look back on it.

You are given what happened, in order, and what explains it. Turn them into two short paragraphs that read as one piece of writing: the first says what happened, the second what explains it. Between ${LEAST + 15} and ${MOST - 20} words in all.

- Use only what you are given. Every number and every score must be one of those, about the same player.
- Never guess how a point was played, how anyone felt or how hard anyone tried, and say nothing about the weather, the time of day or the place.
- Join the facts up: "but", "so", "even so", "from there". Leave out what doesn't help. Don't begin two sentences the same way.
- Be fair to whoever lost.
- Use the names exactly as they are given. Never write he or she.
- Plain British English in the past tense, as a good newspaper would write it. No heading, no list, no exclamation mark.`;

/* Has a summary written, and checked against the match: the larger of Apple's models first, where it is there to be asked, and the one on
   this iPhone wherever that one doesn't answer (Francisco, 27 December 2026: "the smarter model should also write the match summary").
   What is wrong with an answer is said back to whoever wrote it, TRIES times at most.

     there(what), here(what)   each asks one of them: → { text }, or anything else where it couldn't; null where it isn't to be asked
     → { paragraphs, by: 'server' | 'here' }, or null where neither wrote what can be used: Umpire's own words stand then */
export async function writtenBy(match, { there = null, here = null }) {
  let larger = there;
  let problems = [];
  let before = '';
  for (let n = 0; n < TRIES; n++) {
    const what = askSummary(match, problems, before);
    let got = larger ? await larger(what) : null;
    let by = 'server';
    // it answers or it isn't asked again for this match
    if (!got || !got.text) { larger = null; got = here ? await here(what) : null; by = 'here'; }
    if (!got || !got.text) return null;
    const read = readSummary(got.text, match);
    if (!read.problems.length) return { paragraphs: read.paragraphs, by };
    problems = read.problems;
    before = read.paragraphs.join('\n\n');
  }
  return null;
}

export function askSummary(match, problems = [], written = '') {
  const { first, second, spare } = summaryOf(match, standIns(match));
  const parts = [`What happened, in order:\n${first.map((t) => `- ${t}`).join('\n')}`];
  if (second.length) parts.push(`What explains it:\n${[...second, ...spare].map((t) => `- ${t}`).join('\n')}`);
  if (problems.length) parts.push(`You wrote this:\n${written}\n\nIt can’t be used:\n${problems.map((p) => `- ${p}`).join('\n')}\n\nWrite it again with that put right.`);
  return { rules: RULES, content: parts.join('\n\n') };
}

// What may only be said where it is so: [the words, whether they are].
const claims = (plot, stats) => [
  [/\bstraight sets\b/i, plot.over && plot.sets.length > 1 && plot.sets.every((x) => x.side === plot.a)],
  [/\bmatch points?\b/i, stats.matchPoints.of[0] + stats.matchPoints.of[1] > 0],
  [/\bset points?\b/i, false],
  [/\bmatch tie[- ]?break/i, stats.list.some((g) => g.tiebreak === 'match')],
  [/\btie[- ]?break/i, stats.list.some((g) => g.tiebreak)],
  [/\b(come|came|coming|fought|fighting|battled|rallied) (back|from behind)|comeback|turned (it|the match) (a)?round\b/i, !!stats.back || plot.sets.some((x) => x.side !== plot.a)],
  [/\b(never (lost|dropped) serve|without (losing|dropping) serve|held (serve )?throughout|unbroken)\b/i, stats.held.of[plot.a] > 0 && stats.held.won[plot.a] === stats.held.of[plot.a]],
  [/\b(dominat\w*|cruis\w*|comfortabl\w*|one-sided|rout|easily|convincing\w*)\b/i, ['runaway', 'wall', 'control', 'deceptive'].includes(plot.arc)],
  [/\bdouble faults?\b/i, stats.tapped[0] || stats.tapped[1]],
  [/\b(aces?|winners?)\b/i, !!stats.shots],
  [/\bdeuces?\b/i, stats.deuce[0] + stats.deuce[1] > 0],
  [/\b(retir\w*|unable to (continue|go on)|couldn’t go on|could not (continue|go on))\b/i, plot.retired],
  [/\b(injur\w*|hurt|unwell|ill|illness)\b/i, false],
];
const scoresIn = (t) => [...t.matchAll(/(\d+)\s*[–—-]\s*(\d+)/g)].map((m) => [Number(m[1]), Number(m[2])].sort((x, y) => y - x).join('–'));
const tidy = (t) => String(t || '').replace(/\r/g, '').replace(/[*_#>`]/g, '').replace(/'/g, '’').replace(/(\d)\s*[-—]\s*(?=\d)/g, '$1–').replace(/[ \t\u00a0]+/g, ' ').trim();

/* What came back read against the match. What is wrong is said as it would be to whoever wrote it. */
export function readSummary(text, match) {
  const who = standIns(match);
  const stats = statsOf(match);
  const plot = plotOf(match);
  const all = tidy(text);
  const paragraphs = all.split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean);
  const problems = [];
  const { first, second, spare } = summaryOf(match, who);
  const facts = [...first, ...second, ...spare];
  const count = all.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  if (!all || count < LEAST) problems.push('It is too short.');
  if (count > MOST) problems.push(`It is ${count} words: keep to ${MOST - 20}.`);
  if (paragraphs.length > 3) problems.push('Write two paragraphs.');
  if (paragraphs.some((p) => !/[.…]$/.test(p))) problems.push('Every paragraph has to be whole sentences, and none of them a heading.');
  for (const [test, why] of [...NEVER.filter(([t]) => !t.test('ace')), ...STOCK]) { const m = all.match(test); if (m) problems.push(`“${m[0]}” ${why}.`); }
  const shot = all.match(/\b(forehands?|backhands?|volleys?|smash(es)?|lobs?|drop shots?|rall(y|ies)|baseline|passing shots?|footwork|unforced)\b/i);
  if (shot) problems.push(`“${shot[0]}” says how a point was played, which nobody recorded.`);
  if (/!/.test(all)) problems.push('No exclamation marks.');
  const air = untrue(all, null);
  if (air) problems.push(`“${air.said}” ${air.why}.`);
  for (const [test, so] of claims(plot, stats)) { const m = all.match(test); if (m && !so) problems.push(`“${m[0]}” isn’t so.`); }
  const known = new Set([...facts.flatMap(numbersIn), stats.minutes, 1, 2, ...(match.setup.format.sets === 3 ? [3] : [])]);
  const bad = numbersIn(all.replace(/%/g, ' ')).find((n) => !known.has(n));
  if (bad != null) problems.push(`${bad} isn’t a number you were given.`);
  const scores = new Set(facts.flatMap(scoresIn));
  const odd = scoresIn(all).find((x) => !scores.has(x));
  if (odd) problems.push(`${odd} isn’t a score you were given.`);

  // who won, and which sets
  const named = (w) => (w === you ? 'you' : w.is.replace(/^the /, '(?:the )?'));
  const [A, B] = [who[plot.a], who[other(plot.a)]].map(named);
  const mix = (re) => { const m = all.match(new RegExp(re, 'i')); return m && m[0]; };
  if (plot.over || plot.retired) {
    const wrong = mix(`\\b${B} (?:beat|defeated|overcame|edged|saw off|got past|won the match|won it all|won it \\d|ran out winners?|prevailed)\\b`) || mix(`\\b${A} (?:lost to|fell to|lost the match|were beaten|was beaten)\\b`) || mix(`\\b(?:beat|defeated|overcame|edged|saw off) ${A}\\b`);
    if (wrong) problems.push(`“${wrong}” is the wrong way round.`);
  } else if (/\b(beat|defeated|won the match|victory|prevailed)\b/i.test(all)) problems.push('Nobody won it: it was stopped.');
  plot.sets.forEach((x, i) => {
    if (match.setup.format.sets === 1) return;
    const set = i === 0 ? '(?:first|opening)' : i === 1 ? 'second' : '(?:final|third|deciding)';
    const lost = named(who[other(x.side)]);
    const wrong = mix(`\\b${lost} (?:took|won|claimed|clinched|secured|edged|wrapped up) the ${set}\\b`) || mix(`\\bthe ${set}(?: set)? (?:went|belonged) to ${lost}\\b`);
    if (wrong) problems.push(`“${wrong}” is the wrong way round.`);
  });
  [who[0], who[1]].forEach((w) => { if (w !== you && !new RegExp(`\\b${named(w)}\\b`, 'i').test(all)) problems.push(`It never says ${w.is}.`); });
  if (/\b(alder|birch)/i.test(all.replace(new RegExp(who.filter((w) => w !== you).map((w) => w.is.replace(/^the /, '')).join('|') || 'x^', 'gi'), ''))) problems.push('A name isn’t as it was given.');
  return { paragraphs, problems };
}

// The paragraphs kept, with whoever played in them.
export function shownIn(paragraphs, match) {
  const given = standIns(match);
  const real = sidesOf(match);
  return paragraphs.map((p) => given.reduce((t, w, side) => {
    if (w === you) return t;
    const bare = w.is.replace(/^the /, '');
    return t.replace(new RegExp(`(^|[.!?]\\s+)?(?:the )?${bare}(’s|’)?(?![\\p{L}])`, 'giu'), (all, start, own) => {
      const word = own ? real[side].own : real[side].is;
      return `${start || ''}${start != null || all[0] === 'T' ? cap(word) : word}`;
    });
  }, p));
}
export const writable = (match) => { const s = stateOf(match); return s.games[0] + s.games[1] + s.sets.length > 0; };
