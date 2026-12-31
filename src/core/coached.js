/* A report's own words by the larger of Apple's models, on its servers, in a build that has Apple's leave for it (Francisco, 31 December 2026: "Ensure
   that the reports can use the larger intelligence model once available"): how the matches went, at the head of a report of several (overall.js toldOf),
   and what Coach's Notes say of the figures (coach.js). A match's own summary is asked of it already (summary.js). Umpire's words are there for all of
   it, and stand wherever the model isn't there, wrote nothing in time, or wrote what the figures don't bear out.

     askNotes(notes, rows, n)      { rules, content }, the notes and every figure behind them; readNotes(text, notes, rows) → { parts, problems }
     notedWith(notes, parts)       the notes with its words in them
     askTold(o, day)               the same of how the matches went; readTold(text, o, day) → { paragraphs, problems };
                                   toldIn(paragraphs, o): with everyone's names in them
     askedOf(there, ask, read)     has one written, and what is wrong with it said back, TRIES times at most: → what was read, or null

   What to do about a figure is never the model's: the steps, what to do with a strength and the plan stay as they are written in coach.js, where each
   can be checked by a coach. It is told so, and an answer with advice in it isn't used. It never gets a name, only whoever stands for it. */
import { toldOf } from './overall.js';
import { ADVICE, UNSAID } from './reading.js';
import { NEVER, STOCK, numbersIn } from './story.js';
import { untrue } from './conditions.js';
import { oneStop } from './wording.js';

export const TRIES = 3;
const tidy = (t) => String(t || '').replace(/\r/g, '').replace(/[*_#>`]/g, '').replace(/'/g, '’').replace(/(\d) %/g, '$1%').replace(/(\d)\s*(?:percent|per cent)\b/gi, '$1%').replace(/(\d)\s*[-—]\s*(?=\d)/g, '$1–').replace(/[ \t\u00a0]+/g, ' ').trim();
const wordsIn = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const again = (problems, before) => (problems.length ? `\n\nYou wrote this:\n${before}\n\nIt can’t be used:\n${problems.map((p) => `- ${p}`).join('\n')}\n\nWrite it again with that put right.` : '');

export async function askedOf(there, ask, read) {
  let problems = [];
  let before = '';
  for (let n = 0; there && n < TRIES; n++) {
    const got = await there(ask(problems, before));
    if (!got || !got.text) return null;
    const one = read(got.text);
    if (!one.problems.length) return one;
    problems = one.problems;
    before = tidy(got.text);
  }
  return null;
}
// what is wrong with a text whatever it is of: words nobody can bear out, and numbers it wasn't given
function wrongIn(text, facts, never) {
  const problems = [];
  for (const [test, why] of [...never, ...STOCK]) { const m = text.match(test); if (m) problems.push(`“${m[0]}” ${why}.`); }
  if (/!/.test(text)) problems.push('No exclamation marks.');
  const air = untrue(text, null);
  if (air) problems.push(`“${air.said}” ${air.why}.`);
  const known = new Set([1, 2, ...facts.flatMap((f) => numbersIn(f.replace(/%/g, ' ')))]);
  const bad = numbersIn(text.replace(/%/g, ' ')).find((n) => !known.has(n));
  if (bad != null) problems.push(`${bad} isn’t a number you were given.`);
  return problems;
}

/* ---------- Coach's Notes ---------- */

const NOTES = `You are an experienced tennis coach, writing to a player about figures from their own tennis. Everything you are given is so.

Write it as labelled parts, each one paragraph after its label and a colon:
READ: what decided it, and what that means the next time they meet someone better. 30 to 60 words.
WORK: only if you are given one thing to work on. What their figures say about it, why it matters more than anything else, and what else in the figures bears it out. 40 to 90 words.
STRENGTH: only if you are given a strength. What the figures say about it. 15 to 40 words.

- Speak to the player as “you”. Say “your side” where the figures are a pair’s.
- Use only the numbers you are given, and say of each only what it was given as.
- Give no advice and no practice: what to do about it is printed straight after, and is written already.
- Nobody saw a stroke. Never say how a point was played, why a serve missed, or how anyone felt.
- Plain British English, as a good coach talks. Short sentences. No praise, no list, no exclamation mark.`;
// what a figure's note in Trends never says, but for what is so of a report: it is about the other side too, and an ace is one of its figures
const BARRED = [...UNSAID.filter(([test]) => !['their', 'stronger', 'ace', 'every ten points'].some((w) => test.test(w))), [/\b(volleys?|smash(es)?|lobs?|drop shots?|passing shots?|net cord|baseline|footwork|unforced)\b/i, 'says how a point was played, which nobody recorded']];
const ABOUT = { missed: /second[- ]serve/i, attacked: /second[- ]serve/i, first: /first[- ]serve/i, blunt: /first[- ]serve/i, returns: /\breturn|their serve/i, chances: /break point/i, saves: /break point/i, close: /deuce|30–all|close game/i, holding: /\bserv/i };
const factsOf = (notes, rows) => [notes.opening, ...(notes.work ? [notes.work.title, notes.work.chart.title, ...notes.work.chart.parts.map(([n, what]) => `${what}: ${n}`), ...notes.work.says, ...(notes.work.yet ? [notes.work.yet] : [])] : []), ...(notes.strength ? [notes.strength.says] : []), ...(notes.soon ? [notes.soon] : []), ...rows];
/* Every figure behind them, "First Serves In: 61% and 68%", theirs and then the other side's (figures.js partsOf). */
export const rowsIn = (parts) => parts.flatMap((p) => p.rows.map((r) => `${p.title ? `${p.title}, ` : ''}${r.title}: ${r.values[0]} and ${r.values[1]}`));

export function askNotes(notes, rows, problems = [], before = '') {
  const parts = [`What Umpire makes of it:\n- ${notes.opening}`];
  if (notes.work) parts.push(`The one thing to work on is ${notes.work.title}${notes.work.sure ? '' : ', and there isn’t enough yet to be sure of it, so say it may be'}:\n- ${notes.work.chart.title}: ${notes.work.chart.parts.map(([n, what]) => `${n} ${what.toLowerCase()}`).join(', ')}\n${notes.work.says.map((t) => `- ${t}`).join('\n')}`);
  if (notes.strength) parts.push(`A strength is ${notes.strength.title}:\n- ${notes.strength.says}`);
  if (notes.soon) parts.push(`Too soon to say, so make nothing of it:\n- ${notes.soon}`);
  parts.push(`Every figure, the player’s side first and then the other side’s:\n${rows.map((r) => `- ${r}`).join('\n')}`);
  return { rules: NOTES, content: parts.join('\n\n') + again(problems, before) };
}
export function readNotes(text, notes, rows) {
  const all = tidy(text);
  const parts = {};
  for (const m of all.matchAll(/^\s*(READ|WORK|STRENGTH)\s*:\s*([\s\S]*?)(?=^\s*(?:READ|WORK|STRENGTH)\s*:|(?![\s\S]))/gm)) parts[m[1].toLowerCase()] = m[2].replace(/\s+/g, ' ').trim();
  const problems = [];
  const facts = factsOf(notes, rows);
  for (const [key, asked, least, most] of [['read', true, 18, 75], ['work', !!notes.work, 25, 110], ['strength', !!notes.strength, 9, 55]]) {
    const t = parts[key];
    const name = key.toUpperCase();
    if (!asked) { delete parts[key]; continue; }
    if (!t) { problems.push(`${name} is missing.`); continue; }
    const n = wordsIn(t);
    if (n < least) problems.push(`${name} is too short.`);
    if (n > most) problems.push(`${name} is ${n} words: keep to ${most - 15}.`);
    if (!/[.…]$/.test(t)) problems.push(`${name} has to be whole sentences.`);
    problems.push(...wrongIn(t, facts, BARRED).map((p) => `In ${name}, ${p}`));
    const told = t.match(ADVICE);
    if (told) problems.push(`In ${name}, “${told[0]}” is advice, which is printed after it.`);
  }
  if (notes.work && parts.work && !ABOUT[notes.work.key].test(parts.work)) problems.push(`WORK has to be about ${notes.work.title}.`);
  if (notes.strength && parts.strength && !ABOUT[notes.strength.key].test(parts.strength)) problems.push(`STRENGTH has to be about ${notes.strength.title}.`);
  const gave = /^You won on/.test(notes.opening) ? /\byou (?:lost|were beaten)\b(?! (?:only|just|on|the points|\w+ of))/i : null;
  const wrong = gave && (parts.read || '').match(gave);
  if (wrong) problems.push(`“${wrong[0]}” is the wrong way round.`);
  return { parts, problems };
}
export const notedWith = (notes, parts) => (!parts ? notes : {
  ...notes, apple: true, opening: parts.read,
  work: notes.work && parts.work ? { ...notes.work, says: [parts.work] } : notes.work,
  strength: notes.strength && parts.strength ? { ...notes.strength, says: parts.strength } : notes.strength,
});

/* ---------- how the matches went ---------- */

const TOLD = `You write the few lines at the head of a report on several tennis matches between friends, for whoever it is about.

You are given sentences that are so. Turn them into one or two short paragraphs that read as one piece of writing: how it went first, then what explains it. Between 35 and 100 words in all.

- Use only what you are given. Every number and every score must be one of those, about the same player or pair.
- Never guess how a point was played, how anyone felt or how hard anyone tried, and say nothing about the weather, the time of day or the place.
- Join the facts up, and leave out what doesn't help. Don't begin two sentences the same way. Be fair to whoever lost.
- Use the names exactly as they are given. Never write he or she.
- Plain British English in the past tense. No heading, no list, no exclamation mark.`;
// who stands for whom: nobody's name is ever sent
const TREES = ['Alder', 'Birch', 'Cedar', 'Elder', 'Hazel', 'Juniper', 'Linden', 'Maple', 'Rowan', 'Willow'];
function standIns(o) {
  const names = [...new Set([o.name, ...o.who.split(' & '), ...(o.foes || '').split(' & '), ...o.people.map((p) => p.name)].filter((n) => n && !['Us', 'You', 'Them'].includes(n)))];
  if (names.length > TREES.length) return null; // more than there are trees for: Umpire's own words
  const as = new Map(names.map((n, i) => [n, TREES[i]]));
  const put = (n) => as.get(n) || n;
  const pair = (t) => (t ? t.split(' & ').map(put).join(' & ') : t);
  return { back: new Map([...as].map(([n, tree]) => [tree, n])), o: { ...o, name: put(o.name), who: pair(o.who), foes: pair(o.foes), people: o.people.map((p) => ({ ...p, name: put(p.name) })) } };
}
export function askTold(o, day, problems = [], before = '') {
  const stood = standIns(o);
  if (!stood) return null;
  return { rules: TOLD, content: `What is so, in order:\n${toldOf(stood.o, { day }).flatMap((p) => p.match(/[^.]+(?:\.(?=\d)[^.]+)*\./g) || [p]).map((t) => `- ${t.trim()}`).join('\n')}${again(problems, before)}` };
}
export function readTold(text, o, day) {
  const stood = standIns(o);
  const facts = toldOf(stood.o, { day });
  const all = tidy(text);
  const paragraphs = all.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const problems = [];
  const n = wordsIn(all);
  if (n < 20) problems.push('It is too short.');
  if (n > 120) problems.push(`It is ${n} words: keep to 100.`);
  if (paragraphs.length > 2) problems.push('Write one paragraph, or two.');
  if (paragraphs.some((p) => !/[.…]$/.test(p))) problems.push('Every paragraph has to be whole sentences, and none of them a heading.');
  problems.push(...wrongIn(all, facts, NEVER));
  const scores = (t) => [...t.matchAll(/(\d+)\s*[–—-]\s*(\d+)/g)].map((m) => `${m[1]}–${m[2]}`);
  const given = new Set(facts.flatMap(scores));
  const odd = scores(all).find((x) => !given.has(x));
  if (odd) problems.push(`${odd} isn’t a score you were given.`);
  const { won, played } = o.tally;
  const wrong = played && won === played ? all.match(/\blost (?:the|a|one|both|all|every)\b[^.]{0,12}\bmatch(?:es)?\b/i) : played && !won ? all.match(/\bwon (?:the|a|one|both|all|every)\b[^.]{0,12}\bmatch(?:es)?\b/i) : null;
  if (wrong) problems.push(`“${wrong[0]}” isn’t so.`);
  const said = TREES.filter((t) => new RegExp(`\\b${t}\\b`, 'i').test(all));
  if (said.some((t) => !stood.back.has(t) || !facts.some((f) => f.includes(t)))) problems.push('It names somebody you weren’t given.');
  if (stood.o.name && !['Us', 'You'].includes(stood.o.who) && !stood.o.who.split(' & ').some((x) => said.includes(x))) problems.push(`It never says ${stood.o.who}.`);
  return { problems, paragraphs };
}
// as it is kept, nobody's name is in it: they are put in as it is shown, however they are to be named then
export function toldIn(paragraphs, o) {
  const { back } = standIns(o);
  return paragraphs.map((p) => oneStop([...back].reduce((t, [tree, name]) => t.replace(new RegExp(`\\b${tree}\\b`, 'gi'), name), p)));
}
