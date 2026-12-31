/* What a figure in Trends means, written by Apple's model (Francisco, 29 December 2026: "Didn't we say that the trends would give insights
   based on the AI? Can it be done?", then "Yes" and "As long as it works and later can be replaced by the smarter model").

     askInsight     a figure as it is put to a model: { rules, content }; null for one no model is ever asked about
     readInsight    what came back, read against the figures: { text, problems, stale }: usable where there are no problems; stale: what
                    only reads less well than it might
     insightBy      has it written, checked, and written again where it was wrong: { text, by }, or null: Umpire's own words stand then

   It is the match summary's way of working (summary.js): what is so is worked out here, a writer comes second, and nothing it writes is
   used that the figures don't bear out. The app's own words (insights.js) say what one figure means by itself. Here it is read beside the
   figures that go with it (LINKS): what moved with it, what moved the other way, and what that means on a court. The writer is given
   those sentences and makes one piece of them. Two open models of this size were tried on 29 December 2026: left to read the figures by
   themselves they called a fall a good sign and spoke of a toss nobody saw, and given the sentences they don't.

   Never given to a model, this iPhone's or any other: a name (Trends has none), or anything Apple Watch measured. The figures about the
   heart and the effort are Umpire's own words alone, and set by set goes without its heart rate. */
import { insightOf, measuredOnly } from './insights.js';
import { sentences, without } from './mend.js';
import { NEVER, STOCK, numbersIn } from './story.js';

const LEAST = 22;
const MOST = 95;
const SHORT = 45; // words given: with fewer than this there is less to write
export const TRIES = 3;

/* ---------- one figure beside another ---------- */

/* How each is said beside another one: { more, less: it went up or down, same: too small a change to be one, plain: with nothing to
   compare it with }. b: what it is, a: what it was. */
const SAID = {
  points: { more: (b, a) => `you win more of the points you play, ${b} against ${a} before`, less: (b, a) => `you win fewer of the points you play, ${b} against ${a} before`, same: (b) => `you win about as many of the points you play as before, ${b}`, plain: (b) => `you win ${b} of the points you play` },
  firstIn: { more: (b, a) => `more of your first serves go in, ${b} against ${a} before`, less: (b, a) => `fewer of your first serves go in, ${b} against ${a} before`, same: (b) => `about as many of your first serves go in as before, ${b}`, plain: (b) => `you get ${b} of your first serves in` },
  onFirst: { more: (b, a) => `you win more of the points behind your first serve, ${b} against ${a} before`, less: (b, a) => `you win fewer of the points behind your first serve, ${b} against ${a} before`, same: (b) => `you win about as many of the points behind your first serve as before, ${b}`, plain: (b) => `you win ${b} of the points behind your first serve` },
  onSecond: { more: (b, a) => `you win more of the points behind your second serve, ${b} against ${a} before`, less: (b, a) => `you win fewer of the points behind your second serve, ${b} against ${a} before`, same: (b) => `you win about as many of the points behind your second serve as before, ${b}`, plain: (b) => `you win ${b} of the points behind your second serve` },
  faults: { more: (b, a) => `you serve more double faults, ${b} a game against ${a} before`, less: (b, a) => `you serve fewer double faults, ${b} a game against ${a} before`, same: (b) => `you serve about as many double faults as before, ${b} a game`, plain: (b) => `you serve ${b} double faults a game` },
  held: { more: (b, a) => `you hold more of your service games, ${b} against ${a} before`, less: (b, a) => `you hold fewer of your service games, ${b} against ${a} before`, same: (b) => `you hold about as many of your service games as before, ${b}`, plain: (b) => `you hold ${b} of your service games` },
  ret: { more: (b, a) => `you win more of the points your opponents serve, ${b} against ${a} before`, less: (b, a) => `you win fewer of the points your opponents serve, ${b} against ${a} before`, same: (b) => `you win about as many of the points your opponents serve as before, ${b}`, plain: (b) => `you win ${b} of the points your opponents serve` },
  breaks: { more: (b, a) => `you win more of your break points, ${b} against ${a} before`, less: (b, a) => `you win fewer of your break points, ${b} against ${a} before`, same: (b) => `you win about as many of your break points as before, ${b}`, plain: (b) => `you win ${b} of your break points` },
  saved: { more: (b, a) => `you save more of the break points against you, ${b} against ${a} before`, less: (b, a) => `you save fewer of the break points against you, ${b} against ${a} before`, same: (b) => `you save about as many of the break points against you as before, ${b}`, plain: (b) => `you save ${b} of the break points against you` },
  deuce: { more: (b, a) => `you win more of the games that reach deuce, ${b} against ${a} before`, less: (b, a) => `you win fewer of the games that reach deuce, ${b} against ${a} before`, same: (b) => `you win about as many of the games that reach deuce as before, ${b}`, plain: (b) => `you win ${b} of the games that reach deuce` },
};

/* What one figure means for another: [the other, (m, o) => how the sentence about it ends, or null where there is nothing worth saying].
   m, o: which way the figure tapped and the other have gone, 'better', 'worse', 'steady', or null with nothing to compare. */
const together = (m, o) => (m === o ? 'and the two usually go together' : m === 'better' && o === 'worse' ? 'so this hasn’t been enough by itself' : m === 'better' ? 'so it hasn’t shown in your games yet'
  : m === 'worse' && o === 'better' ? 'so something else in your serving is making up for it' : m === 'worse' ? 'so it hasn’t cost you games yet' : 'so that comes from somewhere else in your serving');
const holds = ['held', (m, o) => (!m || !o || (m === 'steady' && o === 'steady') ? null : together(m, o))];
const behind = (key) => [key, (m, o) => (o === 'better' ? (m === 'better' ? 'which usually helps you hold' : 'but it hasn’t turned into more games yet') : o === 'worse' ? (m === 'worse' ? 'which usually makes it harder to hold' : 'so you’re holding in spite of it') : null)];
const LINKS = {
  points: [['ret', (m, o) => (o === 'better' || o === 'worse' ? 'and about half of a match is played on their serve' : null)], ['held', (m, o) => (m === 'better' ? (o === 'better' ? 'so the points you win are turning into games' : o === 'worse' ? 'so those points haven’t turned into games yet' : null) : m === 'worse' ? (o === 'better' ? 'so you’re keeping your serve in spite of it' : o === 'worse' ? 'so the points you lose are costing you games' : null) : null)]],
  firstIn: [holds, ['onSecond', (m, o) => (o === 'worse' ? 'so getting the first one in matters more than it did' : o === 'better' ? 'so missing the first one costs you less than it did' : null)]],
  onFirst: [['firstIn', (m, o) => (o === 'better' ? 'so more of your points start this way' : o === 'worse' ? 'so fewer of your points start this way' : null)], holds],
  onSecond: [['faults', (m, o) => (o === 'better' ? 'and every double fault is a point lost behind this serve' : o === 'worse' ? 'and every one of them is a point lost behind this serve' : null)], ['firstIn', (m, o) => (o === 'better' ? 'so you need your second serve less often' : o === 'worse' ? 'so you need your second serve more often' : null)], holds],
  faults: [['onSecond', (m, o) => (o === 'worse' ? (m === 'worse' ? 'and the double faults are part of that' : m === 'better' ? 'so your second serve is safer, but easier to attack' : null) : o === 'better' ? (m === 'better' ? 'so your second serve is safer and still does its job' : m === 'worse' ? 'so for now the extra risk is paying for itself' : null) : null)], ['firstIn', (m, o) => (o === 'better' ? 'so there are fewer second serves to miss' : o === 'worse' ? 'so there are more second serves to miss' : null)], holds],
  held: [behind('firstIn'), behind('onSecond'), behind('onFirst'), behind('faults')],
  ret: [['breaks', (m, o) => (m === 'better' ? (o === 'better' ? 'so the chances come more often, and you take more of them' : o === 'worse' ? 'so the chances come more often, but fewer of them turn into breaks' : null) : m === 'worse' ? (o === 'better' ? 'so you make more of the chances you do get' : o === 'worse' ? 'so there are fewer chances, and fewer of them turn into breaks' : null)
    : o === 'better' ? 'so the same returning brings you more breaks' : o === 'worse' ? 'so the same returning brings you fewer breaks' : null)], ['deuce', (m, o) => (o === 'better' || o === 'worse' ? 'and many breaks of serve come from games like those' : null)]],
  breaks: [['ret', (m, o) => (o === 'better' ? 'so you can expect more chances to break' : o === 'worse' ? 'so you can expect fewer chances to break' : null)], ['deuce', (m, o) => (o === 'better' || o === 'worse' ? 'and that’s where many break points come from' : null)]],
  saved: [['onSecond', (m, o) => (o === 'worse' ? 'and that’s the serve opponents attack on a break point' : o === 'better' ? 'so a missed first serve costs you less on a break point' : null)], ['firstIn', (m, o) => (o === 'better' ? 'and a first serve is the safest way to start a break point' : o === 'worse' ? 'so more of the break points against you start with a second serve' : null)]],
  deuce: [['breaks', (m, o) => (o === 'better' || o === 'worse' ? 'and a game from deuce often comes down to a break point' : null)], ['saved', (m, o) => (o === 'better' || o === 'worse' ? 'and deuce on your own serve often leads to a break point' : null)]],
  tiebreaks: [['firstIn', () => 'and a tie-break is mostly about your own serve'], ['deuce', () => 'and that’s the other place where a few points decide it']],
  deciders: [['held', () => 'and a deciding set is often settled by a single break']],
  fault: [['onSecond', () => 'which is the serve you’ll often need next']],
  ace: [['onFirst', () => 'and an ace is only the quickest of them']],
  broken: [['ret', () => 'and breaking back is built from those']],
  broke: [['held', () => 'and a break only counts once you hold after it']],
  long: [['deuce', () => 'and most games that long go through it']],
  // 0–40, 30–40 and advantage are played in the ad court, 15–40 alone in the deuce court
  courtServe: [['saved', () => 'and most of those are served to the ad court']],
  courtRet: [['breaks', () => 'and most of those are played in the ad court']],
  pair: [['ret', () => 'and that counts both of you']],
  sets: [], clock: [], lengths: [['deuce', () => 'and those are the longer ones']], gap: [],
};
/* What goes with a figure wherever nothing above does: before there are enough matches to compare, or where neither has moved. It is said
   to a model alone, since Umpire's own words have most of it already. Until 31 December 2026 a figure with this little to say was never
   asked of one, so with two to five matches played only one or two of the ten on Trends were, and the page looked as if it had none
   (Francisco: "On the App, I'm not seeing the icon that denotes Apple Intelligence being used"; "I'm at the trends section, shouldn't it
   use AI?"). */
const STANDS = {
  points: ['ret', 'and about half of a match is played on their serve'],
  onFirst: ['firstIn', 'so that’s how many of your points on serve start this way'],
  onSecond: ['faults', 'and every one of them is a point lost behind this serve'],
  faults: ['onSecond', 'and the double faults are part of that'],
  held: ['faults', 'and every one of them gives a point away on your serve'],
  ret: ['breaks', 'and every one of those is a point on their serve'],
  breaks: ['deuce', 'and many break points come from games like those'],
  saved: ['onSecond', 'and that’s the serve opponents attack on a break point'],
  deuce: ['breaks', 'and a game from deuce often comes down to a break point'],
};
/* The whole of Trends in a few sentences, at the top of it: no figure of its own, but asked for, checked and kept as each of them is. */
export const OVERVIEW = 'overview';
export const ASKED = [OVERVIEW, ...Object.keys(LINKS)];

// how each is spoken of, so that a number can be told to be said of the right one
const CALLED = {
  onFirst: /\b(?:behind|on|after|with|off|from) (?:your|a|the|that) first(?: serves?)?\b|\bfirst[- ]serve points?\b|\bwon on first serve\b|\b(?:win|winning|won)\b[^.,;%]{0,24}\bfirst serves?\b/i,
  onSecond: /\b(?:behind|on|after|with|off|from) (?:your|a|the|that) second(?: serves?| one)?\b|\bsecond[- ]serve points?\b|\bwon on second serve\b|\b(?:win|winning|won)\b[^.,;%]{0,24}\bsecond serves?\b/i,
  firstIn: /\bfirst serves?\b[^.,;]{0,24}\bin\b|\bfirst serves? (?:are |is )?(?:go|goes|going|landing|lands?)\b|\bfirst[- ]serve (?:percentage|rate)\b/i,
  faults: /\bdouble faults?\b/i,
  held: /\bhold(?:ing|s)?\b|\bheld\b|\bservice games?\b/i,
  saved: /\bsav(?:e|es|ed|ing)\b|\bbreak points? (?:you )?(?:face|faced|against)\b/i,
  breaks: /\bbreak points?\b|\bbreak chances?\b/i,
  ret: /\breturn(?:ing|s)? points?\b|\bpoints? (?:you |your pair )?returns?\b|\bpoints? (?:that )?(?:your opponents?|they) serve\b|\bon (?:their|your opponents?’s?|an opponent’s) serve\b|\bon return\b|\bof the points served to\b/i,
  deuce: /\bdeuce\b/i,
  gap: /\bseconds\b|\bbetween points\b/i,
  points: /\bpoints? (?:you )?(?:win|won)\b|\bof (?:all |the |all the |your )?points\b/i,
};

// and what else a number can belong to: a court, a set, a kind of game, whose serve, what came just before, and what would be
// rather than what is
const PLACES = {
  deuceCourt: /\bdeuce court\b/i, adCourt: /\bad(?:vantage)? court\b/i, set1: /\bfirst set\b/i, set2: /\bsecond set\b/i, setLast: /\b(?:final|third|deciding|last) set\b/i,
  short: /\bup to (?:five|5)\b|\bshort(?:er)?\b/i, middle: /\b(?:six to nine|6 to 9|6–9)\b/i, long: /\b(?:ten|10) (?:points )?or more\b|\blong(?:er)? (?:games|ones)\b/i, usual: /\busual(?:ly)?\b/i, partner: /\bpartner\b/i, toYou: /\bserved to you\b/i, after: /\bafter (?:a|an|being|losing|the)\b/i, expected: /\bexpect\w*\b|\bwould\b|’d\b/i,
};

// its example is of what no match in the app has, so that a piece of it can't be taken for the player's own
const RULES = `You write a short note to a tennis player about ONEOF. You are given sentences that are true. Turn them into one paragraph that reads as one piece of writing.

- Write to the player, as “you”. HOWLONG
- Say only what the sentences say. Leave out what doesn’t help.
- Keep every number as it is, with the thing it belongs to.
- Use “so” only where a sentence has it, and keep what follows it as it is. Otherwise join with “and”, “but” or “while”.
- Keep which way things went: what is up is up, what is down is down, what is steady is steady.
- Add no opinion, no praise, no advice and no reason of your own, and don’t sum up at the end.
- Make it flow. Don’t begin two sentences the same way.
- Plain, calm British English. No heading, no list, no exclamation mark.

For example, from “More of your lobs land in, 58% against 47% before.”, “Most of them are hit from behind the baseline.” and “You win about as many of the points at the net as before, 41%, and those are over quickly.” you might write:
More of your lobs are landing in, 58% against 47% before, and most of them are hit from behind the baseline. At the net you’re steady at 41%, and those points are over quickly.`;

const wordsIn = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const howLong = (says) => (wordsIn(says.join(' ')) < SHORT ? 'Two or three sentences, no longer than what you are given.' : `Two to four sentences, ${LEAST + 7} to ${MOST - 30} words.`);

const lower = (s) => s.replace(/^./, (c) => c.toLowerCase());
const upper = (s) => s.replace(/^./, (c) => c.toUpperCase());
// sentences that lean on the one before them are given as one with it, so that neither is lost without the other
const JOINED = [[/lose\. Whoever does that /, 'lose, and whoever does that '], [/serve\. With five more, you’d /, 'serve, and with five more in every hundred you’d '], [/One is easy to recover from\. One at /, 'One is soon made up for, but one at '], [/the end of one point to/, 'the end of one of your points to']];
const wayOf = (f) => (f && f.way === 'changed' ? 'steady' : f ? f.way : null);
const say = (f) => { const s = SAID[f.key]; return !s ? null : f.diff == null ? s.plain(f.words) : f.way === 'steady' ? s.same(f.words) : (f.diff > 0 ? s.more : s.less)(f.words, f.was); };

const AGAIN = /^(The change since|Around 60 to 65|More than half of (?:your first serves|the points you serve)|That’s common|That’s about one|You get|You hold about|You win about|You win \d+% of your break points|You save \d+%|Double faults are part)/;
// the figures that go with it, said one after another: "But" where one went the other way from the one before it, "also" where the first went the same
const turned = (is, was) => (is === 'better' && was === 'worse') || (is === 'worse' && was === 'better');
const told = (linked, main) => linked.map((l, i) => {
  const [is, was] = [wayOf(l.f), wayOf(i ? linked[i - 1].f : main)];
  return `${upper(turned(is, was) ? `but ${say(l.f)}` : !i && is === was && ['better', 'worse'].includes(is) ? say(l.f).replace(/^you /, 'you also ') : say(l.f))}, ${l.how}.`;
});
/* What each has done to a match once it has moved: [for the better, for the worse]. Each follows from what the figure is. */
const DOES = {
  firstIn: ['so fewer of your points start with a second serve', 'so more of your points start with a second serve'],
  onFirst: ['so getting it in is worth more than it was', 'so getting it in is worth less than it was'],
  onSecond: ['so a missed first serve costs you less than it did', 'so a missed first serve costs you more than it did'],
  faults: ['so you give away fewer points on your serve', 'so you give away more points on your serve'],
  held: ['so your opponents break you less often', 'so your opponents break you more often'],
  ret: ['so you can expect more chances to break', 'so you can expect fewer chances to break'],
  breaks: ['so more of your chances turn into breaks', 'so fewer of your chances turn into breaks'],
  saved: ['so fewer of them cost you a game', 'and each one lost is a service game gone'],
};
// how many were won, as it would be said: "none", "both" and "all" for those that are
const wins = ({ won, of }, which) => (won === 0 ? `You haven’t won any of your ${which}${of} matches` : won < of ? `You’ve won ${won} of your ${which}${of} matches` : of === 2 ? `You’ve won both of your ${which}matches` : `You’ve won all of your ${which}${of} matches`);
/* The whole of it: how many were won, what has moved most each way, and what the one means for the other. With nothing to compare yet,
   what the figures are and what they add up to. */
function whole(t) {
  const f = t.figures;
  const { form } = t;
  const has = (k) => f[k] && say(f[k]);
  const plain = (k, end) => (has(k) ? `${upper(say(f[k]))}${end ? `, ${end}` : ''}.` : null);
  if (!t.span) {
    // what a first serve is worth, where the serve has enough behind it to say so
    const first = insightOf(t, 'firstIn', { measured: false });
    const worth = first && sentences(first.means).map((x) => x.trim()).find((x) => /, so every ten more/.test(x));
    const ret = insightOf(t, 'ret', { measured: false });
    const breaks = ret && sentences(ret.means).map((x) => x.trim()).find((x) => /^At that rate/.test(x));
    const says = [`${wins(form, '')} so far${form.won && has('points') ? `, and ${f.points.words} of the points you play` : ''}.`, form.won ? null : plain('points'), plain('held'), plain('ret', breaks ? `and ${lower(breaks).replace(/\.$/, '')}` : null), worth || plain('firstIn')].filter(Boolean);
    return { main: f.points || null, linked: [], beside: ['points', 'held', 'ret', 'firstIn', 'onFirst', 'onSecond'].map((k) => f[k]).filter(Boolean), says };
  }
  const most = (keys) => keys.map((k) => f[k]).filter((x) => x && x.diff != null && SAID[x.key]).sort((a, b) => Math.abs(b.diff) / b.step - Math.abs(a.diff) / a.step);
  const [up, down] = [most(t.groups.better), most(t.groups.worse)];
  const was = form.before;
  const says = [`${wins(form, 'last ')}${was == null || (was === form.won && !was) ? '' : was === form.won ? `, as many as in the ${form.of} before` : `, against ${was || 'none'} of the ${form.of} before`}.`];
  const [lead, next] = up.length ? up : down;
  const other = up.length ? down[0] : null;
  if (!lead) return { main: f.points || null, linked: [], beside: ['points', 'held', 'ret'].map((k) => f[k]).filter(Boolean), says: [...says, plain('points'), plain('held'), plain('ret')].filter(Boolean) };
  const does = (x) => (DOES[x.key] ? DOES[x.key][wayOf(x) === 'better' ? 0 : 1] : null);
  const linked = [];
  const what = (x, how) => { if (how) linked.push({ f: x, how }); return how; };
  says.push(plain(lead.key, what(lead, does(lead))));
  if (next) says.push(`${upper(say(next).replace(/^you /, 'you also '))}.`);
  // what went the other way, with what the two mean together where either of those above has something to say of it
  if (other) {
    const means = [lead, next].filter(Boolean).map((x) => { const l = LINKS[x.key].find(([k]) => k === other.key); return l && l[1](wayOf(x), wayOf(other)); }).find(Boolean);
    const how = what(other, means || does(other));
    says.push(`But ${say(other)}${how ? `, ${how}` : ''}.`);
  } else says.push(up.length + down.length + t.groups.changed.length > (next ? 2 : 1) ? 'Nothing has gone the other way by much.' : 'Everything else is about as it was.');
  return { main: lead, linked, beside: [next, other].filter(Boolean), says };
}
/* What there is to say of it: { x: the app's own insight, main: the figure itself where it is one, beside: those it is read with, says }. */
function given(t, key) {
  if (key === OVERVIEW) { const g = t && t.form && t.form.of ? whole(t) : null; return g && { x: { means: '' }, form: t.form, ...g }; }
  const x = LINKS[key] ? insightOf(t, key, { measured: false }) : null;
  if (!x) return null;
  const main = t.figures[key] || null;
  const linked = LINKS[key].map(([other, end]) => { const f = t.figures[other]; const how = f ? end(wayOf(main), wayOf(f)) : null; return how ? { f, how } : null; }).filter(Boolean).slice(0, 2);
  const stands = !linked.length && STANDS[key] && main && t.figures[STANDS[key][0]] ? [{ f: t.figures[STANDS[key][0]], how: STANDS[key][1] }] : [];

  const rows = key === 'sets' ? t.match.rows.filter((r) => ['points', 'first'].includes(r.key)).map((r) => {
    const each = r.values.map((v, i) => `${v} ${i || r.key === 'first' ? '' : 'of the points '}${i ? '' : r.key === 'first' ? 'of the time ' : ''}in the ${lower(t.match.columns[i])}${/set$/.test(t.match.columns[i]) ? '' : ' set'}`);
    return `${r.key === 'first' ? 'Your first serves go in' : 'You win'} ${each.length > 1 ? `${each.slice(0, -1).join(', ')} and ${each[each.length - 1]}` : each[0]}.`;
  }) : [];
  const first = main && say(main) ? [`${upper(say(main))}.`] : [];
  // the app's own sentences, but for those that only say again what the first of these does, and what most players manage: a few sharp
  // ones are made into one piece, and many into a list
  const means = sentences(JOINED.reduce((s, [from, to]) => s.replace(from, to), x.means)).map((s) => s.trim()).filter((s) => !first.length || !AGAIN.test(s));
  const beside = [...linked, ...stands];
  return { x, main, beside: beside.map((l) => l.f), linked: beside, own: linked, says: [...first, ...rows, ...means.slice(0, key === 'gap' ? 3 : 2), ...told(beside, main)] };
}
const list = (of) => of.map((s) => `- ${s}`).join('\n');

/* The figure that goes with it and says most, one that went the other way before one that went the same, in Umpire's own words: a sentence,
   or null. It stands under what the figure means by itself (insights.js)
   wherever no model writes the two as one. */
export const besideOf = (t, key) => {
  const g = given(t, key);
  if (!g || !g.own || !g.own.length) return null;
  return told([g.own.find((l) => turned(wayOf(l.f), wayOf(g.main))) || g.own[0]], g.main)[0];
};
/* The whole of Trends in Umpire's own words, or null with too little to say. */
export const overviewOf = (t) => { const g = given(t, OVERVIEW); return g && g.says.length > 1 ? g.says.join(' ') : null; };

export function askInsight(t, key, problems = [], before = '') {
  const g = given(t, key);
  if (!g || g.says.length < 2) return null; // one sentence is a piece of writing already
  const parts = [`The sentences:\n${list(g.says)}`];
  if (problems.length) parts.push(`You wrote this:\n${before}\n\nIt can’t be used:\n${list(problems)}\n\nWrite it again with that put right.`);
  return { rules: RULES.replace('ONEOF', key === OVERVIEW ? 'how their tennis is going' : 'one of their own figures').replace('HOWLONG', howLong(g.says)), content: parts.join('\n\n') };
}

const tidy = (s) => String(s || '').replace(/\r/g, '').replace(/\*+|__|[`“”"]/g, '').replace(/'/g, '’').replace(/(\d) %/g, '$1%').replace(/(\d)\s*(?:percent|per cent)\b/gi, '$1%').replace(/(\d)\s*[-—]\s*(?=\d)/g, '$1–').replace(/\s+/g, ' ').trim();

// What can't be said whoever plays, but where it was given.
export const UNSAID = [
  ...NEVER, ...STOCK,
  [/\b(forehands?|backhands?|technique|grip|stance|follow[- ]through|topspin|slice|kick serve)\b/i, 'says how they hit the ball, which nobody saw'],
  [/\b(heart|pulse|calori\w*|health\w*|injur\w*|doctor|fatigue\w*|exhaust\w*|weight|dehydrat\w*)\b/i, 'is about their body, which isn’t yours to say'],
  [/\b(excellent|amazing|fantastic|impressive|incredibl\w*|remarkabl\w*|dramatic\w*|massive\w*|huge\w*|brilliant|superb|great (?:job|work|sign|news)|well done|congratulations|keep (?:it|this) up|keep up)\b/i, 'is praise or a big word: say it plainly'],
  [/\b(guarantee\w*|definitely|certainly|without (?:a )?doubt|undoubtedly)\b/i, 'promises something'],
  [/\b(I|I’m|I’d|we|our|us|my|as an AI|as your coach)\b/, 'is about you: write only to the player'],
  [/\b(the player|their|they are|they’re)\b/i, 'speaks of the player as somebody else: write “you”'],
  [/\b(positive|negative|strong\w*|weak\w*|solid|(?:good|bad) sign|concern\w*|encourag\w*|welcome|healthy|poor\w*|struggl\w*|confiden\w*|crucial\w*|essential\w*|vital\w*|important\w*|key to|valuable|benefit\w*|advantage\w*)\b/i, 'is an opinion of your own'],
  [/\bevery (?:extra )?ten (?!more)\S+/i, 'has lost its “more”: write “every ten more that go in”'],
  [/\b(accura\w*|powerful\w*|your (?:toss|pace|spin|swing|power|legs|nerves|focus|movement))\b/i, 'says how they play, which nobody saw'],
];
const MORE = /\b(more|fewer|less)(?: of (?:your|the|those|these|them)| double faults)\b/gi;
export const ADVICE = /\b(you (?:should|need to|must|could try|can try|might want|may want|ought to)|try to|try (?:a|and|hitting|serving|taking)|make sure|consider|work on|working on|focus(?:ing)? on|concentrat\w+ on|practi[sc]\w+|aim(?:ing)? (?:to|for)|remember to|don’t forget|it’s worth (?:trying|working)|to improve)\b/i;
const CAUSE = /\b(because|due to|thanks to|caused by|as a result of|the reason|(?:closely |directly )?(?:linked|tied|related) to)\b/i;
const HEDGE = /\b(usually|often|can|may|might|tends?|sometimes|could)\b/i;
const ROSE = /\b(up from|(?:has|have|is|are|’s|’ve|you’re) (?:also |now |been )?(?:gone up|going up|risen|rising|climbed|climbing|increased|increasing|jumped))\b|\bincreased? from\b|\brose\b/i;
const FELL = /\b(down from|(?:has|have|is|are|’s|’ve|you’re) (?:also |now |been )?(?:gone down|going down|dropped|dropping|fallen|falling|decreased|decreasing|dipped|declined|declining))\b|\b(?:dropped|decreased|fell|fallen) from\b/i;
const GREW = /\b(improv(?:ed|ing|ement|es)|(?:getting|got|gotten) better|better than (?:before|it was|the (?:\w+ )?matches before))\b/i;
const SANK = /\b(slipp(?:ed|ing)|worsen\w*|(?:getting|got|gotten) worse|worse than (?:before|it was|the (?:\w+ )?matches before))\b/i;
const HELD = /\b(steady|stable|unchanged|the same as (?:before|over)|hasn’t (?:changed|moved)|not changed|consistent)\b/i;

/* A word it may use that it wasn't given: those that join and turn a sentence, and the plain ones for more, less and the same. Every other
   word it writes has to be one of its sentences' own, in whatever form: what it would add of its own, it has nothing to say it from. */
const PLAIN = new Set(`a able about across add added adding additionally after again all almost along already also although always am among an and another any anything are around as at away back be been before
behind being below beside between both but by can case come comes coming could did do does doing done down during each either else even ever every far few fewer for from further furthermore get gets getting
give given gives go goes going gone got had half hand hit hits hitting happen happening happens has have having here how however if in instead into is it its itself just keep keeping keeps kept land landing lands last least less like likely little long
lot lots made make makes making many matches may mean means meaning meanwhile might more most mostly much near nearly never no nor not nothing now of off often on once one ones only onto or other others out over
own part past play played playing plays put quite rather really roughly recent recently same see seen several share since slightly small smaller so some something sometimes somewhere soon stay stays staying steady still such take takes taking than that the
them then there these they thing things this those though three through time times to together too tend tends towards turn turned turning turns two under unless until up upon usual usually very was way ways well were what when where
whether which while who whole will with within without won’t would yet you your yours yourself
approximately bit clearly climbed compared deciding drop dropped easier edge extra fallen fell fifth four gain gained gaining harder held improve improved improving increase increased lost lose losing lower higher number previous previously quarter raise raised reach reaches reached reaching remain remains rise risen rising rose
served serves serving slip slipped slipping third win winning wins won broke broken breaking point points game games set sets serve match opponent opponents player yourselves hundred percent ten five six`.split(/\s+/));
const letters = (words) => (words.toLowerCase().match(/[\p{L}]+(?:’[\p{L}]+)?/gu) || []).map((w) => (/^(?:won’t|can’t)$/.test(w) ? w.slice(0, 3) : w.replace(/(?:n’t|’\p{L}+)$/u, '')));
const alike = (a, b) => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return n >= 3 && n >= Math.min(a.length, b.length) - 1; };
export const newWords = (text, from) => { const its = [...new Set(letters(from))]; return [...new Set(letters(text))].filter((w) => !PLAIN.has(w) && !its.some((x) => x === w || alike(w, x))); };

/* What came back, read against the figures. What is wrong is said as it would be to whoever wrote it. */
export function readInsight(answer, t, key) {
  const g = given(t, key);
  const text = tidy(answer);
  const problems = [];
  const what = askInsight(t, key);
  if (!what) return { text, problems: ['There is nothing to say of it.'], stale: [] };
  const content = what.content.replace(/'/g, '’');
  const has = (words) => new RegExp(`(?<![\\p{L}\\d])${words.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'iu').test(content);
  const count = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  const said = sentences(text).map((s) => s.trim());
  if (count < Math.min(LEAST, Math.round(wordsIn(g.says.join(' ')) * 0.7))) problems.push('It is too short.');
  if (count > MOST) problems.push(`It is ${count} words: keep to ${MOST - 30}.`);
  if (!/[.]$/.test(text)) problems.push('It has to end with a whole sentence.');
  if (/!/.test(text)) problems.push('No exclamation marks.');
  if (/^\s*(?:[-•#\d]+[.)]? |[A-Z][^.!?]{0,50}:)/.test(text) || /\n/.test(String(answer || '').trim().replace(/\n+$/, ''))) problems.push('Write one paragraph, with no heading and no list.');
  if (/\bmatch(?:es)?,? (?:or |about |around |some )?\(?\d+(?:\.\d+)?%/i.test(text)) problems.push('You put a number with the wrong thing: no share you were given is of a match.');
  if (!/\byou(?:r|’re|’ve)?\b/i.test(text)) problems.push('Write it to the player, as “you”.');
  for (const [test, why] of UNSAID) { const m = text.match(test); if (m && !has(m[0])) problems.push(`“${m[0]}” ${why}.`); }
  const stale = [];
  said.forEach((s, i) => { const start = (x) => x.toLowerCase().split(/\s+/).slice(0, 2).join(' '); if (i && start(s) === start(said[i - 1])) stale.push('Don’t begin two sentences the same way.'); });

  // the same thing said twice over: the same two numbers set against each other again, or what goes with a figure
  const times = (s, x) => s.toLowerCase().split(x.toLowerCase()).length - 1;
  const oft = [...new Set([...(text.match(/\d+(?:\.\d+)?%? against \d+(?:\.\d+)?/g) || []), ...g.linked.map((l) => l.how.split(' ').slice(-4).join(' '))])];
  for (const x of oft) if (times(text, x) > Math.max(1, times(content, x))) problems.push(`You say “${x}” twice: say it once.`);

  const added = newWords(text, g.says.join(' '));
  if (added.length) {
    // and the sentence it was made from, to be put as it was: one that was only told to keep to the words changed one of its own for another
    const where = said.find((s) => newWords(s, g.says.join(' ')).length) || '';
    const numbers = numbersIn(where);
    const from = numbers.length ? g.says.find((x) => numbersIn(x).some((n) => numbers.includes(n))) : null;
    problems.push(`${added.slice(0, 4).map((w) => `“${w}”`).join(', ')}: nothing you were given says so. ${from ? `Say it as it was given: “${from}”` : 'Keep to the words of the sentences.'}`);
  }
  for (const [than] of text.matchAll(/\bthan\b[^.,;]*/gi)) if (!has(than) && !/^than (?:(?:it|they|you) (?:was|were|did|have|had) )?(?:before|in the \w+ (?:matches )?before)\b/i.test(than)) problems.push(`“${than}” isn’t what you were given.`);

  // every figure it was given a number of, the one tapped first
  const figures = [...new Set([g.main, ...g.beside, ...Object.values(t.figures)])].filter((f) => f && !measuredOnly(f.key) && (f === g.main || g.beside.includes(f) || (f.percent && has(f.words))));
  const named = (s) => figures.filter((f) => CALLED[f.key] && CALLED[f.key].test(s) && !(f.key === 'breaks' && CALLED.saved.test(s) && !/\bwin|won|convert/i.test(s)));
  // a serve spoken of with nothing more said of it
  const spoken = (s) => figures.filter((f) => (/\bsecond serves?\b/i.test(s) && f.key === 'onSecond') || (/\bfirst serves?\b/i.test(s) && ['firstIn', 'onFirst'].includes(f.key)));
  // each share in a sentence with what it is said of: the figure its own stretch names, or the last one named before it (all the points
  // only where nothing nearer is named), and the place, which is always its own
  const shares = (s) => {
    let last = [];
    const out = [];
    // "After being broken, you…": the comma there parts nothing
    for (const part of s.replace(/^(\s*after [^,;]*?),/i, '$1').split(/,|;|\bbut\b|\bwhile\b|\bagainst\b|\bcompared\b|\band (?=[^,;]*\d)/i)) {
      const words = part.replace(/\bdeuce court\b/gi, 'court');
      const names = Object.keys(CALLED).filter((k) => CALLED[k].test(words) && !(k === 'breaks' && CALLED.saved.test(words) && !/\bwin|won/i.test(words)));
      if (names.length) last = names.length > 1 ? names.filter((k) => k !== 'points') : names;
      const places = Object.keys(PLACES).filter((k) => PLACES[k].test(part));
      for (const [, n] of part.matchAll(/(\d+(?:\.\d+)?)%/g)) out.push([n, last, places]);
    }
    return out;
  };
  // whose each share was, in what it was given: [its figures, its places] for each time it came
  const own = new Map();
  for (const x of g.says) for (const [n, names, places] of shares(x)) own.set(n, [...(own.get(n) || []), [names, places]]);
  for (const f of figures) if (f.percent) for (const w of [f.words, f.was]) if (w && own.has(w.replace('%', '')) && !own.get(w.replace('%', '')).some(([, p]) => p.length)) own.get(w.replace('%', '')).push([[f.key], []]);
  const meet = (a, b) => a.some((k) => b.includes(k));
  const isIts = (n, names, places) => !own.has(n) || own.get(n).some(([f, p]) => (!f.length || !names.length || meet(f, names)) && (p.length ? meet(p, places) : !places.some((k) => k !== 'usual')));
  // what it is now beside what it was, and one count out of another, each as they were given
  const pairs = [...content.matchAll(/(\d+(?:\.\d+)?)%?(?: a game)? against (\d+(?:\.\d+)?)/g)].map((m) => `${m[1]} ${m[2]}`);
  const counts = [...content.matchAll(/\b(\d+) of (\d+)\b/g)].map((m) => m[0]);
  const loose = new Set([...numbersIn(content.replace(/%/g, ' ').replace(/(\d)\.(\d)/g, '$1 $2')), 1, 2]);
  const quoted = [...content.matchAll(/(\d+(?:\.\d+)?)%?/g)].map((m) => m[1]);
  const consequences = [...content.matchAll(/\bso ([^.;]+)/g)].map((m) => m[1]);
  for (const s of said) {
    const advice = s.match(ADVICE);
    if (advice && !has(advice[0])) problems.push(`“${advice[0]}” is advice, and that is written under yours.`);
    const cause = s.match(CAUSE);
    if (cause && !HEDGE.test(s)) problems.push(`“${cause[0]}” says why it is so, which nobody knows: say what usually moves it.`);
    const bad = numbersIn(s.replace(/%/g, ' ').replace(/(\d)\.(\d)/g, '$1 $2')).find((n) => !loose.has(n));
    if (bad != null) problems.push(`${bad} isn’t a number you were given.`);
    const whole = [...s.matchAll(/\d+(?:\.\d+)?/g)].map((m) => m[0]).find((n) => !quoted.includes(n));
    if (bad == null && whole != null) problems.push(`${whole} isn’t a number you were given.`);
    // what goes with one figure, put beside another
    for (const { how } of g.linked) {
      const end = how.split(' ').slice(-4).join(' ');
      const its = g.linked.filter((l) => l.how.includes(end)).map((l) => l.f);
      const elsewhere = g.says.some((x) => x.includes(end) && !its.some((f) => CALLED[f.key].test(x)));
      if (!elsewhere && s.toLowerCase().includes(end.toLowerCase()) && !its.some((f) => CALLED[f.key].test(s))) problems.push(`“${end}” was said of ${lower(its[0].title)}: keep them together.`);
    }
    // how many matches were won: now, of how many, and before that, in the order they were given
    if (g.form && /\bmatch(?:es)?\b/i.test(s) && /\bw[io]n(?:ning|s)?\b/i.test(s)) {
      const { won, of, before } = g.form;
      const its = numbersIn(s.replace(/\d+(?:\.\d+)?%/g, ' ').replace(/\d+\.\d+|\bboth\b/gi, ' '));
      const all = /\b(?:all|both|every)\b/i.test(s);
      const none = /\b(?:haven’t|not|yet to|without)\b/i.test(s);
      // "all of your last 5" and "none of the 5 before" have a number the fewer
      const now = [...(all ? [] : none && won === 0 ? [] : [won]), ...(all && of === 2 ? [] : [of])];
      const then = before == null ? [[]] : [[], [before], [before, of], ...(before === won || (before === 0 && /\bnone\b/i.test(s)) ? [[of]] : [])];
      const fair = (!all || won === of) && (!none || won === 0) && then.some((x) => { const a = [...now, ...x]; return a.length === its.length && a.every((n, i) => n === its[i]); });
      if (its.length ? !fair : (all && won !== of) || (none && won !== 0)) problems.push(`The matches won aren’t as you were given them. Write it as it was: “${g.says[0]}”`);
      const m = s.match(/\b(more|fewer|less) (?:of your )?(?:\S+ )?matches\b/i);
      if (m && (before == null || (/more/i.test(m[1]) ? won <= before : won >= before))) problems.push(`“${m[0]}” isn’t so.`);
    }
    // which way the time between points has gone
    if (key === 'gap') {
      const way = !t.span || !g.main || !g.main.diff ? 0 : Math.sign(g.main.diff);
      for (const [test, is] of [[/\b(slow\w*|longer|more time|(?:gone|going|went) up|risen|increas\w+|up from|rose)\b/i, way > 0], [/\b(quick\w*|fast\w*|shorter|less time|(?:gone|going|went) down|dropped|fell|fallen|down from)\b/i, way < 0]]) { const m = s.match(test); if (m && !is) problems.push(`“${m[0]}” isn’t so.`); }
    }
    // a number said of something else
    const strayed = [...new Set(shares(s).filter((x) => !isIts(...x)).map(([n]) => g.says.find((x) => x.includes(`${n}%`)) || n))];
    for (const x of strayed) problems.push(`You put a number with the wrong thing. Write it as it was given: “${x}”`);
    for (const [, now, was] of s.matchAll(/(\d+(?:\.\d+)?)%?(?: a game)?,? (?:against|compared (?:to|with)|versus|up from|down from|from) (?:the |your (?:usual )?)?(\d+(?:\.\d+)?)/gi)) if (!pairs.includes(`${now} ${was}`)) problems.push(`${now} against ${was} isn’t what you were given.`);
    // the same two counts, in the order they came
    const its = [...s.matchAll(/\b(\d+) (?:out )?of (\d+)\b/g)].map((m) => `${m[1]} of ${m[2]}`);
    if (its.some((c, i) => !counts.includes(c) || (its.length === counts.length && counts[i] !== c))) problems.push(`“${its.join('” and “')}” isn’t what you were given.`);
    // a "so" of its own: what follows one has to have followed one in what it was given
    for (const [, after] of s.matchAll(/(?:^|,|\band|;)\s*so (?!far\b|that\b|on\b|many\b|much\b)([^,.;]+)/gi)) {
      const roots = (x) => new Set((x.toLowerCase().match(/[\p{L}\d’]+/gu) || []).filter((w) => w.length > 2 && !/^(you|your|you’re|the|and|are|for|than|did|does|this|that|them|they|more|less|with|have|has)$/.test(w)).map((w) => w.slice(0, 5)));
      const its = [...roots(after)];
      if (its.length && !consequences.some((c) => { const theirs = roots(c); return its.filter((w) => theirs.has(w)).length * 2 >= its.length; })) problems.push(`“so ${after.trim()}” joins two things that weren’t said to follow: use “and”.`);
    }
    // which way it went
    const about = named(s).length ? named(s) : spoken(s).length ? spoken(s) : g.main ? [g.main] : figures;
    const moved = (test, is, words) => { const m = s.match(test); if (m && !has(m[0]) && !about.some(is)) problems.push(`“${m[0]}” isn’t so: ${words}.`); else if (m && has(m[0]) && about.length && !about.some(is) && !g.x.means.includes(m[0])) problems.push(`“${m[0]}” isn’t so of ${lower(about[0].title)}.`); };
    if (t.span) {
      moved(ROSE, (f) => f.diff > 0 && f.way !== 'steady', 'it hasn’t gone up');
      moved(FELL, (f) => f.diff < 0 && f.way !== 'steady', 'it hasn’t gone down');
      moved(GREW, (f) => f.way === 'better', 'it hasn’t got better');
      moved(SANK, (f) => f.way === 'worse', 'it hasn’t got worse');
      moved(HELD, (f) => f.way === 'steady', 'it has changed');
    } else {
      const m = [ROSE, FELL, GREW, SANK, HELD].map((test) => s.match(test)).find(Boolean);
      if (m && !has(m[0])) problems.push(`“${m[0]}” isn’t so: there is nothing to compare it with yet.`);
    }
    // more where it was given fewer, of the same thing; and what is to come
    for (const [whole, more, what] of s.matchAll(/\b(more|fewer|less) of ([\p{L}’]+(?: [\p{L}’]+)?)/giu)) if (!has(whole) && has(`${/^more$/i.test(more) ? 'fewer' : 'more'} of ${what}`)) problems.push(`“${whole}” isn’t so.`);
    { const m = s.match(/\b(?:will|won’t|going to) \p{L}+/iu); if (m && !has(m[0])) problems.push(`“${m[0]}” says what is to come, which nobody knows.`); }
    // more or fewer of what
    for (const m of s.matchAll(MORE)) {
      const after = s.slice(m.index, m.index + 70).split(/[,.;]/)[0];
      const f = named(after)[0];
      if (f && f.diff != null && !has(after) && (f.way === 'steady' || (f.diff > 0) !== /^more$/i.test(m[1]))) problems.push(`“${after.trim()}” isn’t so.`);
    }
    const turn = s.match(/\bfrom (\d+(?:\.\d+)?)%? to (\d+(?:\.\d+)?)%?/i);
    if (turn && !has(turn[0]) && !figures.some((f) => f.was && Number.parseFloat(f.was) === Number(turn[1]) && Number.parseFloat(f.words) === Number(turn[2]))) problems.push(`“${turn[0]}” isn’t so.`);
  }
  return { text, problems: [...new Set(problems)], stale: [...new Set(stale)] };
}

/* Has it written: the larger of Apple's models first, where it is there to be asked, and the one on this iPhone wherever that one doesn't
   answer, as a match's summary is (summary.js writtenBy).
     there(what), here(what)   each asks one of them: → { text }, or anything else where it couldn't; null where it isn't to be asked
     until()                   whether there is still time to ask again
     tell({ by, took, text, why, problems })   told of each answer, to be looked at (src/answers.js) */
export async function insightBy(t, key, { there = null, here = null, until = () => true, tell = () => {} }) {
  let larger = there;
  let problems = [];
  let before = '';
  let fair = null; // true, if not as well put as it might be
  for (let n = 0; n < TRIES && until(); n++) {
    const what = askInsight(t, key, problems, before);
    if (!what) return null;
    let got = larger ? await larger(what) : null;
    let by = 'server';
    if (!got || !got.text) { larger = null; got = here ? await here(what) : null; by = 'here'; }
    if (!got || !got.text) { if (here) tell({ by, took: got && got.took, why: got && (got.why || got.state) }); return fair; }
    const read = readInsight(got.text, t, key);
    tell({ by, took: got.took, text: got.text, problems: read.problems });
    // only how it is put is asked for once more, and no oftener: somebody is waiting for it
    if (!read.problems.length && (!read.stale.length || (fair && !fair.less))) return { text: read.text, by };
    if (!read.problems.length) fair = { text: read.text, by };
    // one more go at the whole of it, and what was right in this one if that is no better
    else if (!fair) { const rest = without(read.text, (x) => { const again = readInsight(x, t, key); return !again.problems.length && !again.stale.length; }); if (rest) fair = { text: rest, by, less: true }; }
    problems = [...read.problems, ...read.stale].slice(0, 4);
    before = read.text;
  }
  return fair;
}
