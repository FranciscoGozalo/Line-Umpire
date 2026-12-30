/* How things are put, apart from what there is to say, so that the website can say them in the reader's language (Francisco, 29 December
   2026: "Have the site languages available") while every figure still comes from one place. The app is in English and never passes
   anything else: what it says is ENGLISH here, and the words given to plain.

     plain(words, given)   the words as they are, {names} filled in: what taleOf, momentsOf, recordsOf, sideLabels, liveOf and setWords
                           put their words through. The website gives them its own (web/site/tongue.js), which looks the words up first
     ENGLISH               a match's summary (summary.js) sentence by sentence, without its capital or its full stop. W and the like are the
                           sides, as summary.js sidesOf has them: { is, own, many, you }. The website's are web/words/ */
import { inWords } from './saying.js';

export const plain = (words, given) => (given ? words.replace(/\{(\w+)\}/g, (_, k) => given[k]) : words);
// A name that ends in an initial, at the end of a sentence somebody else wrote (Apple's model), has its full stop already: "Priya S."
export const oneStop = (words) => words.replace(/(\p{Lu}\.)\.(?!\.)/gu, '$1');

const small = (n) => (n < 11 ? inWords(n) : String(n));
const several = (n, word, many = `${word}s`) => `${small(n)} ${n === 1 ? word : many}`;
const none = (n) => (n ? small(n) : 'none');
// how a set was won, by whoever won it: "with four games in a row"
const how = (h) => (h ? ` ${{
  down: () => `from ${h.from.join('–')} down`,
  tiebreak: () => 'on a tie-break',
  love: () => 'without dropping a game',
  run: () => `with ${small(h.n)} games in a row`,
  only: () => 'with its only break of serve',
  breaks: () => `with ${small(h.mine)} breaks of serve to ${none(h.theirs)}`,
}[h.k]()}` : '');
const last = (third) => (third.tie ? `the match tie-break, ${third.tie.join('–')}` : `the final set${how(third.how)}`);
// "three of seven break points", "the only one": of W's own chances
const rate = (W, { won, of }, what) => (of === 1 ? (won ? `the only ${what ? what.slice(0, -1) : 'one'} ${W.you ? 'you' : 'they'} had` : `none of ${what ? `one ${what.slice(0, -1)}` : 'one'}`)
  : of === 2 && won === 2 ? `both${what ? ` ${what}` : ''}` : `${none(won)} of ${small(of)}${what ? ` ${what}` : ''}`);

export const ENGLISH = {
  // whoever the sentence before began with, in the next one; null where it takes the name again. name: said all the same where that
  // sentence may have ended on the other pair, whose figure it would be taken for
  again: (W) => (W.many && !W.you ? { ...W, is: 'they', name: W.is } : null),
  // "an hour and 33 minutes", "48 minutes"
  lasted: (m) => (m < 60 ? several(m, 'minute') : [m < 120 ? 'an hour' : several(Math.floor(m / 60), 'hour'), m % 60 ? several(m % 60, 'minute') : ''].filter(Boolean).join(' and ')),

  beat: (A, B, score, time, h) => `${A.is} beat ${B.is} ${score} in ${time}${h ? `,${how(h).replace('its only', 'the only')}` : ''}`,
  retired: (A, B, score, time) => `${A.is} won it when ${B.is} couldn’t go on, with the score at ${score} after ${time}`,
  leading: (X, Y, score, time) => `play stopped after ${time}, with ${X.is} leading ${Y.is} ${score}`,
  level: (X, Y, score, time) => `play stopped after ${time}, with ${X.is} and ${Y.is} level at ${score}`,
  // two sets, both won by one side; [] where there is nothing to say of either
  both: (h0, h1) => (h0 && h1 ? [`the first set came${how(h0)}, the second${how(h1)}`] : h0 || h1 ? [`the ${h0 ? 'first' : 'second'} set came${how(h0 || h1)}`] : []),
  // three: X took the first and Y the other two, or the first went to X, the second to Y, and Z took the last
  turned: (X, h0, Y, h1, third) => [`${X.is} took the first set${how(h0)}`, `${Y.is} won the second${how(h1)}, and then ${last(third)}`],
  shared: (X, h0, Y, h1, Z, third) => [`${X.is} took the first set${how(h0)}, and ${Y.is} the second${how(h1)}`, `${Z.is} ${third.tie ? 'won' : 'took'} ${last(third)}`],
  // the sets of a match nobody finished
  had: (X, h0, Y, h1) => (!Y ? `${X.is} had taken the first set${how(h0)}` : X === Y ? `${X.is} had taken the first two sets` : `${X.is} had taken the first set${how(h0)}, and ${Y.is} the second${how(h1)}`),
  saved: (B, A, n) => `${B.is} had ${several(n, 'match point')}, and ${A.is} saved ${n === 1 ? 'it' : n === 2 ? 'both' : 'them all'}`,
  finished: (A, n) => `it took ${A.is} ${several(n, 'match point')} to finish it`,

  even: (n, over) => (over ? `both sides won ${n} points, so all there was between them was when they came` : `both sides had won ${n} points`),
  stillLost: (W, own, theirs) => `${W.is} won more points, ${own} to ${theirs}, and still lost`,
  close: (n, most, least) => `only ${several(n, 'point')} separated them, ${most} to ${least}`,
  points: [(W, n, of) => `${W.is} won ${n} of the ${of} points`, (W, n, of) => `of the ${of} points, ${W.is} won ${n}`],
  neverLost: (W, n) => `${W.is} never lost serve, saving ${n === 1 ? 'the one break point' : n === 2 ? 'both break points' : `all ${small(n)} break points`} against ${W.you ? 'you' : 'them'}`,
  noChance: (W, A, r) => `${W.is} never had a break point, and ${A.is} took ${rate(A, r, 'chances')}`,
  otherEnd: [(W, r) => `${W.is} took ${rate(W, r, 'break points')} at the other end`, (W, r) => `at the other end ${W.is} took ${rate(W, r, 'break points')}`],
  chances: [(W, r, B, s) => `${W.is} took ${rate(W, r, 'break points')}, and ${B.is} ${rate(B, s)}`, (W, r, B, s) => `of the break points ${W.is} took ${rate(W, r)}, and ${B.is} ${rate(B, s)}`],
  onServe: (W, n, B, m) => `on serve ${W.is} won ${n}% of the points to ${B.own} ${m}%`,
  bothServed: (A, n, B, m) => `there was little in it on serve, ${n}% of the points there to ${A.is} and ${m}% to ${B.is}`,
  winners: [(W, n, B, m) => `${W.is} hit ${several(n, 'winner')} to ${B.own} ${none(m)}`, (W, n, B, m) => `the winners were ${W.owns || W.own}, ${small(n)} to ${none(m)}`],
  doubles: [(W, n) => `${W.name || W.is} served ${several(n, 'double fault')}`, (W, n) => `there were ${several(n, 'double fault')} from ${W.is}`],
  deuces: (W, n, of) => `of the ${small(of)} games that went to deuce, ${W.is} won ${small(n)}`,
  big: (W, n, of) => `at thirty–all and deuce, ${W.is} won ${small(n)} of the ${small(of)} points`,
  streak: (W, n) => `at one stage ${W.is} won ${small(n)} points in a row`,
  longest: (W, points, deuces) => `the longest game took ${points} points and ${several(deuces, 'deuce')}, and went to ${W.is}`,
};
