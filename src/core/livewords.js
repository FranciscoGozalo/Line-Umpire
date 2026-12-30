/* The three sentences over a match followed live, written by Apple's model on the iPhone at the court (Francisco, 30 December 2026:
   "take advantage of Apple Intelligence. So every time that the page is refreshed, you receive a new message from Apple Intelligence as
   well", then "Yes, use Apple Intelligence", to iPhone sending them with the score).

     askLive(match, problems, before)   what is put to it once a game has ended: { game, rules, content, written: which of the three have
                                        anything to be joined }; null where there is nothing to say
     readLive(text, match)              what came back, read against the match: three of { line, problems }, line with {0} and {1} for the two
     endedAt(match)                     how many points had been played as its last game ended, or null
     liveBy(match, { here, until })     has them written, checked, and written again where they were wrong: { game, lines }, a line being null
                                        where none could be used; or null where none of them could

   Umpire has a sentence of its own for each (sofar.js), and it stands wherever there is none here. It is the match summary's way of working
   (summary.js): what is so is worked out from the score, a writer comes second, and nothing it writes is used that the score doesn't bear
   out. It is given no name, and so sends none: Alder and Birch stand for whoever is playing, and {0} and {1} for them in what is sent, so
   that a link with initials says initials here too (sofar.js linesAs). Nothing Apple Watch measured is ever in it. */
import { isOver, sideLabels } from './match.js';
import { statsFor } from './players.js';
import { serverNow } from './score.js';
import { gamesOf, run, soFarOf, wins } from './sofar.js';
import { percent } from './stats.js';
import { numbersIn } from './story.js';

const LEAST = 5;
const MOST = 26; // words to a line: it is read in passing, over the figures
const TRIES = 3;
const other = (side) => 1 - side;
const NTH = ['first', 'second', 'final'];

/* Whoever is playing, as a model has them. */
const TREES = [['Alder', 'the Alders'], ['Birch', 'the Birches']];
const standIns = (match) => sideLabels(match.setup).map((name, side) => { const many = name.includes(' & '); return { is: TREES[side][many ? 1 : 0], many }; });
const own = (w) => (w.many ? `${w.is}’` : `${w.is}’s`);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export function endedAt(match) {
  const games = isOver(match) ? [] : gamesOf(match);
  return games.length ? games[games.length - 1].ended : null;
}

/* What is so once a game has ended, to write from and to be read against. */
function truthOf(match) {
  if (isOver(match)) return null;
  const games = gamesOf(match);
  const game = games[games.length - 1];
  if (!game) return null;
  const set = games.filter((g) => g.set === game.set);
  const s = game.after;
  const seen = set.every((g) => g.seen);
  const now = game.over ? [0, 0] : game.score;
  const serves = serverNow(s);
  const breaks = (list) => [0, 1].map((x) => list.filter((g) => !g.tie && g.seen && g.won === x && g.server !== x).length);
  return {
    game, games, set, seen, s, serves,
    whole: games.every((g) => g.seen), // every point of the match was counted: only then is anything said of how many
    act: !game.seen ? null : game.tie ? 'tie' : game.won === game.server ? 'hold' : 'break',
    now, lead: now[0] === now[1] ? null : now[0] > now[1] ? 0 : 1,
    sets: game.sets, setLead: game.sets[0] === game.sets[1] ? null : game.sets[0] > game.sets[1] ? 0 : 1,
    broke: breaks(set), brokeAll: breaks(games),
    run: seen ? run(set) : 0,
    one: match.setup.format.sets === 1,
    tie: !!s.tiebreak,
    can: { match: [0, 1].map((x) => wins(s, x, 'match')), set: [0, 1].map((x) => wins(s, x, 'set')) },
  };
}

// the figures as they stood when that game ended
function figuresOf(match, { game }) {
  const upTo = (k) => [k, match[k] ? match[k].slice(0, game.ended) : match[k]];
  return statsFor({ ...match, won: match.won.slice(0, game.ended), ...Object.fromEntries(['when', 'faults', 'shots', 'filled', 'pulse'].map(upTo)) });
}

/* What it is given for each of the three, a fact at a time, each put as it would be said: a small model keeps the words it is given, and how
   they are joined is what it is asked for. */
function factsOf(match, t) {
  const W = standIns(match);
  const { game, now, serves, can, s } = t;
  const v = (w, one, many) => (w.many ? many : one);
  const [X, Y] = [W[game.won], W[other(game.won)]];
  const top = (score) => `${Math.max(...score)}–${Math.min(...score)}`;
  const set = t.one ? 'the set' : `the ${NTH[game.set]} set`;
  const stands = t.lead == null ? `${cap(set)} is level at ${now[0]}–${now[1]}.` : `${cap(W[t.lead].is)} ${v(W[t.lead], 'leads', 'lead')} ${set} ${top(now)}.`;
  const love = !game.points[other(game.won)] ? ' to love' : game.deuces ? ` after ${game.deuces === 1 ? 'a deuce' : `${game.deuces} deuces`}` : '';
  const has = (w) => v(w, 'has', 'have');

  const first = [];
  if (t.act === 'hold') first.push(`${cap(X.is)} ${v(X, 'holds', 'hold')}${love}.`);
  if (t.act === 'break') first.push(`${cap(X.is)} ${v(X, 'breaks', 'break')} ${own(Y)} serve${love}.`);
  if (t.act === 'tie') first.push(`${cap(X.is)} ${v(X, 'wins', 'win')} the tie-break.`);
  if (t.act === 'hold' && game.saved) first.push(`${cap(X.is)} ${v(X, 'saves', 'save')} ${game.saved} break point${game.saved === 1 ? '' : 's'} in that game.`);
  if (t.act === 'break' && t.seen && t.broke[0] + t.broke[1] === 1) first.push('That is the first break of the set.');
  if (t.act === 'break' && t.seen && !game.over && t.broke[other(game.won)] >= t.broke[game.won]) first.push('That is a break back.');
  if (t.run > 1) first.push(`${cap(X.is)} ${has(X)} won ${t.run} games in a row.`);
  first.push(game.over ? `${cap(X.is)} ${v(X, 'takes', 'take')} ${set} ${game.score[game.won]}–${game.score[other(game.won)]}.` : stands);

  const until = t.games.filter((g) => g.over).map((g) => `${cap(W[g.won].is)} won the ${NTH[g.set]} set ${g.score[g.won]}–${g.score[other(g.won)]}${g.tie === 'set' ? ' on a tie-break' : ''}.`);
  if (!game.over) {
    until.push(stands);
    const [a, b] = t.broke;
    const [M, L] = a > b ? [0, 1] : [1, 0];
    if (t.seen && !a && !b) until.push(`Nobody has lost serve in ${set}.`);
    else if (t.seen && a + b === 1) until.push(`${cap(W[M].is)} ${has(W[M])} the only break of ${set}.`);
    else if (t.seen && a === b) until.push(`There ${a === 1 ? 'is 1 break' : `are ${a} breaks`} each in ${set}.`);
    else if (t.seen) until.push(`${cap(W[M].is)} ${has(W[M])} ${t.broke[M]} breaks${t.broke[L] ? ` to ${own(W[L])} ${t.broke[L]}` : ''} in ${set}.`);
    if (t.run > 2) {
      const was = t.set.length > t.run ? t.set[t.set.length - 1 - t.run].score : [0, 0];
      until.push(`${cap(X.is)} ${has(X)} won ${t.run} games in a row${was[other(game.won)] - was[game.won] > 1 ? `, from ${was[game.won]}–${was[other(game.won)]} down` : ''}.`);
    }
  }
  // and one of the figures, another after each game: given all of them, a small model says them all
  const stats = t.whole ? figuresOf(match, t) : null;
  if (stats) {
    const { points, breaks, serve } = stats;
    const beside = ([a, b], what) => `${cap(W[0].is)} ${has(W[0])} won ${a} ${what} to ${own(W[1])} ${b}.`;
    const figures = [];
    if (points[0] + points[1] >= 20) figures.push(points[0] === points[1] ? `Each side has won ${points[0]} points.` : beside(points, 'points'));
    if (breaks.of[0] && breaks.of[1]) figures.push(beside([0, 1].map((x) => `${breaks.won[x]} of ${breaks.of[x]}`), 'break points'));
    if (serve.of[0] >= 12 && serve.of[1] >= 12) figures.push(beside([0, 1].map((x) => `${percent(serve.won[x], serve.of[x])}%`), 'of the points on serve'));
    if (figures.length) until.push(figures[t.games.length % figures.length]);
  }

  const next = [];
  const S = W[serves];
  if (t.tie) next.push(s.tiebreak.match ? 'A match tie-break settles the match, first to 10 points.' : `A tie-break settles ${t.one ? 'the match' : `the ${NTH[s.sets.length]} set`}.`);
  else if (game.over) next.push(`${cap(S.is)} ${v(S, 'serves', 'serve')} first in the ${NTH[s.sets.length]} set.`);
  else {
    const to = can.match[serves] ? ' for the match' : can.set[serves] ? ` for ${set}` : can.match[other(serves)] ? ' to stay in the match' : can.set[other(serves)] ? ` to save ${set}` : ' next';
    next.push(`${cap(S.is)} ${v(S, 'serves', 'serve')}${to}.`, stands);
    for (const x of [serves, other(serves)]) {
      const after = now.map((n, i) => n + (i === x ? 1 : 0));
      next.push(`A ${x === serves ? 'hold' : 'break'} ${can.match[x] ? `wins ${W[x].is} the match` : can.set[x] ? `wins ${W[x].is} ${set} ${top(after)}` : `makes it ${top(after)}`}.`);
    }
  }
  return [first, until, next];
}

// its examples are of nobody who can be playing, so that a piece of one can't be taken for the match's own
const RULES = `You write three short lines about a tennis match while it is being played, for friends following the score on their phones. Line 1 is what the last game meant, line 2 is the match until now, and line 3 is what comes next.

You are given facts for each line. Make one plain sentence of each: choose the two facts that matter most and join them.

- 8 to 20 words to a line, and each makes sense by itself.
- Use only the facts given for that line. Keep every number and score as it is, with the player it belongs to.
- Join them with a word: “and”, “but”, “to”, “for”. Never put a comma between two sentences.
- Say only what the score says: nothing about how anyone plays or feels, no opinion, no guess.
- Use the names exactly as they are given, never he, she or they for one player.
- Plain British English. No exclamation mark, no question.

For example, about Rowan and Hazel:
From “Rowan breaks Hazel’s serve.” and “Rowan leads the second set 4–3.”
1. Rowan breaks Hazel’s serve to lead the second set 4–3.
From “Rowan won the first set 7–5.” and “Rowan has won 2 of 3 break points to Hazel’s 1 of 6.”
2. Rowan won the first set 7–5, and has won 2 of 3 break points to Hazel’s 1 of 6.
From “Hazel serves next.” and “A break makes it 5–3.”
3. Hazel serves next, and another break would make it 5–3.

Answer with your three lines, numbered 1, 2 and 3, and nothing else.`;

const list = (of) => of.map((x) => `- ${x}`).join('\n');
export function askLive(match, problems = [], before = '') {
  const t = truthOf(match);
  if (!t) return null;
  const [first, until, next] = factsOf(match, t);
  const parts = [`For line 1, the last game:\n${list(first)}`, `For line 2, the match until now:\n${list(until)}`, `For line 3, what comes next:\n${list(next)}`];
  if (problems.length) parts.push(`You wrote this:\n${before}\n\nSome of it can’t be used:\n${list(problems)}\n\nWrite all three lines again with that put right.`);
  // a line with one fact alone has nothing to join: Umpire's own says it
  return { game: t.game.ended, rules: RULES, content: parts.join('\n\n'), written: [first, until, next].map((x) => x.length > 1) };
}

/* ---------- what came back ---------- */

const tidy = (s) => String(s || '').replace(/\r/g, '').replace(/\*+|__|[`“”"]/g, '').replace(/'/g, '’').replace(/(\d)\s*[-—]\s*(?=\d)/g, '$1–').replace(/(\d) %|(\d) per ?cent\b/gi, '$1$2%').replace(/[ \t\u00a0]+/g, ' ').trim();
const placed = (s) => s.replace(/\b(?:the )?(Alder|Birch)(e?s)?(?:(’s|’)(?!\p{L}))?(?!\p{L})/giu, (_, tree, many, of) => `{${/^a/i.test(tree) ? 0 : 1}}${of ? '’s' : ''}`);
const scoresIn = (s) => [...s.matchAll(/(\d+)–(\d+)/g)].map((m) => [Number(m[1]), Number(m[2])].sort((a, b) => b - a).join('–'));

/* The words there are for it. A line is told round the score, and these are what a score is told in: whatever else it has is an opinion, a
   guess, or something nobody saw, and there are more of those than can be listed. */
const PLAIN = new Set(`a after again against ahead all also an and another are as at back be been before begin begins behind both break breaking breaks broke broken
  but by claim claims come comes count counts deciding decides deuce deuces down each end ends equal even every extend extends far final finish first follow following
  follows for from game games get gets give gives giving goes gone had half has have having held hold holding holds if in into is it it’s its keep keeps last lead leading leads
  led level levels levelling long lose loses losing lost love made make makes making match matches means move moves neither next no nobody none not now of off on
  once only open opener opening opens or other out over own percent played playing point points put puts reach reaches return returning returns row save saved saves saving score
  scored scores seal seals second secure secures securing serve served serves service serving set sets settle settles share shared side sides since so stand stands start
  started starts stay stays still straight take taken takes taking than that the then there third this tie tie-break tie-breaks ties to took total trail trailing trails turn until up when
  which while who whose win winning wins with without won would yet`.split(/\s+/));
const OBJECT = /\b(breaks?|broke|breaking|against|over|beats?|from|to|of|by|past|on|for|than|under) (\{[01]\}(?:’s)?)/g;

/* What a line says, claim by claim, and whether it is so: [how it is said, is it so (whose it is said of, what was said), why not]. whose is
   the side last named before it, but for one that something is done to: "{0} breaks {1} and leads". */
function claims(t, n, chances) {
  const { game, lead, setLead, broke, brokeAll, serves, can, run: r } = t;
  const x = other;
  const oneSet = t.one;
  const setOf = (k) => t.games.find((y) => y.over && y.set === { first: 0, opening: 0, second: 1, final: 2, third: 2, deciding: 2 }[k]);
  const wonSet = (side, k) => { const g = setOf(k); return !!g && g.won === side; };
  return [
    [/\b(?:a|one) set (?:up|ahead|clear|to the good)|leads? by a set|(?:a|one) set lead/i, (w) => setLead === w],
    [/\b(?:a|one) set (?:down|behind)|trails? by a set/i, (w) => setLead === x(w)],
    [/\b(?:a|one) break (?:up|ahead|clear)/i, (w) => broke[w] > broke[x(w)]],
    [/\b(?:a|one) break (?:down|behind)/i, (w) => broke[w] < broke[x(w)]],
    [/\bfrom (?:\d+–\d+|(?:a|one) \w+) (?:down|behind)/i, (w) => w === game.won && r > 2],
    [/\b(?:leads?|leading|ahead|in front|the lead|lead)\b/i, (w) => (lead != null ? lead === w : game.over && setLead === w)],
    [/\b(?:trails?|trailing|behind|down)\b/i, (w) => (lead != null ? lead === x(w) : game.over && setLead === x(w))],
    [/\b(?:the )?only break\b/i, (w) => broke[0] + broke[1] === 1 && broke[w] === 1],
    [/\bfirst break\b|\bbreaks? (?:\{[01]\}(?:’s serve)? )?for the first time/i, (w) => broke[0] + broke[1] === 1 && broke[w] === 1],
    [/\bbreaks? back\b|\bbroken? back\b/i, (w) => t.act === 'break' && game.won === w && broke[x(w)] > broke[w] - 1 && broke[x(w)] > 0],
    [/(?<!tie-)\b(?:breaks?|broken?|breaking)\b(?! points?)(?! (?:up|down|each|apiece))/i, (w) => (n === 0 ? t.act === 'break' && game.won === w : brokeAll[w] > 0)],
    [/\blevel(?:s|ling)?\b (?:the )?(?:score|set|match|first|second|final|it|things)\b/i, (w) => (n === 0 ? game.won === w && t.now[0] === t.now[1] : t.now[x(w)] - t.now[w] === 1)],
    [/\b(?:holds?|held|holding)\b the/i, () => false],
    [/\b(?:holds?|held|holding)\b/i, (w) => (n === 0 ? t.act === 'hold' && game.won === w : n === 1 ? t.games.some((g) => g.won === w && g.server === w) : w === serves)],
    [/\bsaves? (?:the )?(?:first |second |final )?(?:set|match)\b/i, (w) => w === serves && can.set[x(w)]],
    [/\bstay(?:s|ing)? in (?:the )?(?:match|it)\b/i, (w) => w === serves && can.match[x(w)]],
    [/\bstay(?:s|ing)? in (?:the )?(?:first |second |final )?set\b/i, (w) => w === serves && can.set[x(w)]],
    [/\bserv\w+ for (?:the )?match\b/i, (w) => w === serves && can.match[w]],
    [/\bserv\w+ for (?:the )?(?:first |second |final )?set\b/i, (w) => w === serves && can.set[w]],
    [/\b(?:serves?|serving|to serve|on serve next|the next serve)\b/i, (w) => n === 1 || w === serves],
    // so many break points: saved in the last game, or won until now, of so many
    [/(\S+)(?: of (?:the |their )?(\S+?))? break points?\b/i, (w, a, b) => { const [won, of] = [a, b].map((y) => (/^an?$/i.test(y || '') ? 1 : numbersIn(y || '')[0])); return won == null ? n === 0 && game.saved > 0 : n === 0 ? w === game.won && won === game.saved : !!chances && won === chances.won[w] && (of == null || of === chances.of[w]); }],
    [/\breturn(?:s|ing)?\b/i, (w) => w === x(serves)],
    [/\b(?:takes?|took|taken|wins?|won|claims?|claimed|seals?|sealed|has) the (first|opening|second|final|third|deciding)\b(?! break| game)/i, (w, k) => !oneSet && wonSet(w, k)],
    [/\bthe (first|opening|second|final|third|deciding)(?: set)?,? \d+–\d+/i, (w, k) => (setOf(k) ? wonSet(w, k) : lead == null || lead === w)], // "and Birch the second 6–3"
    [/\b(\w+) (?:games )?(?:in a row|straight|consecutive|successive|on the trot)\b|\blast (\w+) games\b/i, (w, a, b) => w === game.won && numbersIn(a || b)[0] === r],
  ];
}

export function readLive(text, match) {
  const t = truthOf(match);
  if (!t) return [];
  const W = standIns(match);
  const back = (s) => s.replace(/\{([01])\}/g, (_, i) => W[i].is);
  const facts = factsOf(match, t);
  const ours = soFarOf(match, W).lines;
  const chances = t.whole ? figuresOf(match, t).breaks : null;
  const rows = tidy(text).split(/\n+|(?<=[.…])\s+(?=[123][.):]\s)/).map((s) => s.trim()).filter(Boolean);
  const numbered = rows.filter((s) => /^(?:line )?[123]\s*[.):]/i.test(s));
  const three = numbered.length ? [1, 2, 3].map((k) => numbered.find((s) => new RegExp(`^(?:line )?${k}\\s*[.):]`, 'i').test(s))) : rows.length === 3 ? rows : [null, null, null];
  return three.map((row, n) => {
    if (!row) return { line: '', problems: [`Line ${n + 1} is missing.`] };
    const line = cap(placed(row.replace(/^(?:line )?[123]\s*[.):]\s*/i, '')));
    const problems = [];
    const no = (what) => { if (problems.length < 2) problems.push(`Line ${n + 1}: ${back(what)}`); };
    const count = line.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    if (count < LEAST) no('it is too short.');
    if (count > MOST) no(`it is ${count} words. Keep to 20.`);
    if (!/\.$/.test(line) || /[!?:;]/.test(line)) no('it has to be one plain sentence.');
    if (/\{[01]\}/.test(line) === false && !/\b(nobody|each|both|tie-break|set|level)\b/i.test(line)) no('it names nobody.');
    const wide = (line.replace(/\{[01]\}(?:’s)?/g, ' ').match(/\p{L}[\p{L}’-]*/gu) || []).find((w) => !PLAIN.has(w.toLowerCase()) && !numbersIn(w).length && !/^(they|them|their|theirs|friends?|rowan|hazel)$/i.test(w));
    if (wide) no(`“${wide}” isn’t what a score says. Use plainer words.`);
    // a sentence that was there already isn't one somebody else has written
    if ([ours[n], ...facts[n]].some((x) => line === cap(placed(x)))) no('say it another way, with another of the facts.');
    if (/^(?!if\b).*, if\b/i.test(line) || /, \{[01]\} (?:has|have|is|are|leads?|serves?|holds?|breaks?|wins?|takes?|won)\b/i.test(line.replace(/(^|\b(?:and|but) )(?:if|from|after|with|at) [^,]*,/gi, '$1'))) no('join the two with “and” or “but”.');
    if (n === 2 && !/\bserv|tie-break/i.test(line)) no('say who serves.');
    const twice = line.match(/^\{([01])\}[^{]* (?:and|but) \{\1\}(?!’s)/);
    if (twice) no(`say {${twice[1]}} once: “… and” does for both.`);
    if ((line.match(/ and /g) || []).length > 2) no('it is a list. Join two facts, and leave the rest.');
    if (/\b(rowan|hazel|friends?)\b/i.test(line)) no('that is from the example, not from this match.');
    if (/\b(they|them|their|theirs)\b/i.test(line) && !W.some((w) => w.many) && !/\beach\b|\bboth\b/i.test(line)) no('use the name again instead of “they”.');

    // every number and score one of those given for it, and a number that is one side's never the other's
    const given = facts[n].map(placed);
    const all = given.join(' ');
    const scores = new Set(scoresIn(all));
    const totals = all.match(/Points won: \{0\} (\d+), \{1\} (\d+)/);
    if (totals && /\bpoints\b/.test(line)) scores.add(scoresIn(`${totals[1]}–${totals[2]}`)[0]);
    const odd = scoresIn(line).find((x) => !scores.has(x));
    if (odd) no(`${odd} isn’t a score you were given for it.`);
    const bare = (s) => s.replace(/\d+–\d+|\b(?:first|second|third)\b/gi, ' ').replace(/%/g, ' ').replace(/\{([01])\}/g, (_, i) => ` ${'ab'[i]}name `);
    const known = new Set([...numbersIn(bare(all)), 1]);
    const wild = numbersIn(bare(line)).find((x) => !known.has(x));
    if (wild != null) no(`${wild} isn’t a number you were given for it.`);
    const whose = (s) => { const out = [new Set(), new Set()]; let side = null; for (const part of s.split(/(\{[01]\})/)) { const m = part.match(/^\{([01])\}$/); if (m) side = Number(m[1]); else if (side != null) for (const x of numbersIn(bare(part))) out[side].add(x); } return out; };
    const theirs = whose(all);
    whose(line).forEach((set, side) => { for (const x of set) if (x > 1 && known.has(x) && !theirs[side].has(x) && theirs[other(side)].has(x)) no(`${x} belongs to {${other(side)}}.`); });

    // the score there would be, and whose each score is
    const after = [0, 1].map((x) => t.now.map((y, k) => y + (k === x ? 1 : 0)));
    const ends = (x) => [...after[x]].sort((a, b) => b - a).join('–');
    const would = line.match(/\bif \{([01])\} (wins?|holds?|breaks?|loses?|takes?)\b.*?(\d+–\d+)/i);
    const by = would ? [/^lose/i.test(would[2]) ? other(Number(would[1])) : Number(would[1]), would[3]]
      : ((m) => m && [/break/i.test(m[1]) ? other(t.serves) : t.serves, m[2]])(line.match(/\b(hold|break) (?:here |now )?(?:would )?(?:makes?|gives?|puts?|levels?|wins?|takes?)\b.*?(\d+–\d+)/i));
    if (n === 2 && by && scoresIn(by[1])[0] !== ends(by[0])) no(`it isn’t ${by[1]} if {${by[0]}} ${W[by[0]].many ? 'win' : 'wins'} the next game.`);
    const gives = line.match(/\b(hold|break) (?:here |now )?(?:would )?(?:wins?|gives?|takes?|makes?|earns?) (?:\{([01])\}(?!’s) )?[^,]*?\b(set|match)\b/i);
    if (gives) {
      const x = /break/i.test(gives[1]) ? other(t.serves) : t.serves;
      if (n !== 2 || (gives[2] && Number(gives[2]) !== x) || !t.can[gives[3].toLowerCase()][x]) no(`a ${gives[1].toLowerCase()} doesn’t win {${gives[2] || x}} the ${gives[3].toLowerCase()}.`);
    }
    const held = [t.now, ...t.games.filter((g) => g.over).map((g) => g.score), ...(n === 2 ? after : [])];
    const owns = (a, b, x) => held.some((score) => score[x] === a && score[other(x)] === b);
    for (const m of line.matchAll(/(\d+)–(\d+) to \{([01])\}(?!’s)/g)) if (!owns(Number(m[1]), Number(m[2]), Number(m[3]))) no(`the score isn’t ${m[0]}.`);
    if (/\bif\b/i.test(line)) for (const m of line.matchAll(/\{([01])\} (?:would )?(?:leads?|takes?|goes|go)\b[^{]*?(\d+)–(\d+)/g)) if (!owns(Number(m[2]), Number(m[3]), Number(m[1]))) no(`the score isn’t ${m[2]}–${m[3]} to {${m[1]}}.`);

    // and what is said of whom
    if (/\btie-?break/i.test(line) && !/tie-break/i.test(all)) no('there is no tie-break.');
    if (/\bdeuces?\b/i.test(line) && !/deuce/i.test(all)) no('no deuce was given.');
    if (/\blove\b/i.test(line) && !/love/i.test(all)) no('it wasn’t to love.');
    if (/\bbreak points?\b/i.test(line) && !/break point/i.test(all)) no('no break points were given for it.');
    if (/\b(?:match|set|game) points?\b/i.test(line)) no('no such point was given.');
    if (/\b(final|deciding|decider)\b/i.test(line) && t.sets[0] + t.sets[1] !== 2) no('it isn’t the final set.');
    if (/\bsecond set\b/i.test(line) && !/second set/.test(all) && t.game.set !== 1) no('it isn’t the second set.');
    if (/\bfirst set\b/i.test(line) && !/first set/.test(all) && (t.one || t.game.set !== 0)) no('the first set isn’t given for it.');
    if (/\b(level|even|all square|tied)\b/i.test(line) && !(t.now[0] === t.now[1] || t.sets[0] === t.sets[1] || /level|(\d+)–\1/.test(all))) no('it isn’t level.');
    if (/\b(nobody|neither|no breaks?|unbroken|both (?:have )?held)\b/i.test(line) && t.broke[0] + t.broke[1] > 0) no('there has been a break of serve.');
    const ifs = line.search(/\b(?:if|when|(?:an?|another) (?:hold|break)(?: here| now)? (?:would|makes?|wins?|gives?|takes?|puts?|levels?))\b/i); // from here on, what may come next
    const won = line.search(/\b(?:won|wins|takes) (?:\{[01]\} )?the match\b/i);
    if (won >= 0 && !(n === 2 && ifs >= 0 && ifs < won && (t.can.match[0] || t.can.match[1]))) no('the match isn’t over.');
    // a side that something is done to, or whose something is, isn't the one that did it: "{0} breaks {1}’s serve and leads"
    let left = line.replace(OBJECT, (m, before, name) => `${before}${' '.repeat(name.length + 1)}`).replace(/\{[01]\}’s(?! lead)/g, (m) => ' '.repeat(m.length));
    for (const [test, so] of claims(t, n, chances)) {
      for (let guard = 0; guard < 4; guard++) {
        const m = left.match(test);
        if (!m) break;
        const before = [...left.slice(0, m.index).matchAll(/\{([01])\}/g)].pop();
        // of what may come next, the score alone can be held to anything (above): nothing else of it is so yet
        if (before && !(ifs >= 0 && ifs < m.index + m[0].length) && !so(Number(before[1]), m[1], m[2])) no(`“${left.slice(m.index, m.index + m[0].length).trim()}” isn’t so of {${before[1]}}.`);
        left = `${left.slice(0, m.index)}${' '.repeat(m[0].length)}${left.slice(m.index + m[0].length)}`;
      }
    }
    return { line, problems };
  });
}

/* here(what): asks it: → { text }, or anything else where it couldn't. until(): whether there is still a use for them, and time. */
export async function liveBy(match, { here, until = () => true }) {
  const lines = [null, null, null];
  let what = askLive(match);
  if (!what) return null;
  const { game, written } = what;
  for (let n = 0; n < TRIES; n++) {
    const got = await here(what);
    if (!got || !got.text) break;
    const read = readLive(got.text, match);
    read.forEach(({ line, problems }, i) => { if (written[i] && !lines[i] && !problems.length) lines[i] = line; });
    if (lines.every((x, i) => x || !written[i]) || !until()) break;
    what = askLive(match, read.flatMap((x, i) => (lines[i] || !written[i] ? [] : x.problems)), got.text.trim());
  }
  return lines.some(Boolean) ? { game, lines } : null;
}
