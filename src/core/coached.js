/* How several matches went, at the head of a report of them (overall.js toldOf), by the larger of Apple's models, on its servers, in a build that has
   Apple's leave for it (Francisco, 31 December 2026: "Ensure that the reports can use the larger intelligence model once available"). Umpire's words
   are there for it, and stand wherever the model isn't there, wrote nothing in time, or wrote what the figures don't bear out. Coach's Notes are
   coaching.js's, and a match's own summary summary.js's.

     askTold(o, day)               { rules, content }; readTold(text, o, day) → { paragraphs, problems };
                                   toldIn(paragraphs, o): with everyone's names in them
     askedOf(there, ask, read)     has one written, and what is wrong with it said back, TRIES times at most: → what was read, or null

   It never gets a name, only whoever stands for it. */
import { toldOf } from './overall.js';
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
