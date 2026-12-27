/* The paragraph or two on a match's page (core/summary.js): written by Apple's model on this iPhone where it has one, checked
   against the match and kept with it; and otherwise Umpire's own words, which every match has. It is written once, as the match is
   over or its page is first opened, and again only if the match itself is corrected.

     useSummary(match)   { paragraphs, writing, apple }: writing while it is, and whose words they are */
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { summarise, writesHere } from '../modules/umpire';
import { wordsHash } from './core/phrases';
import { TRIES, askSummary, inParagraphs, readSummary, shownIn, summaryOf } from './core/summary';
import { winnerOf } from './core/match';
import { previewScreen } from './preview';
import { fileStore } from './store';

const kept = fileStore('summaries.json'); // { by: { [the match's id]: { of, paragraphs } } }
const MOST = 400; // the oldest let go
const WAIT = 25000; // for one asking: past it the page has Umpire's own words
const all = () => { if (previewScreen) return {}; const { by } = kept.read(); return by && typeof by === 'object' ? by : {}; };

/* What a summary was written of: the score, how it ended and who has a name, but not the names, which are put in as it is shown. */
export const ofWhat = (match) => wordsHash([match.won, match.filled || '', winnerOf(match), match.setup.kind, match.setup.server, JSON.stringify(match.setup.format), match.setup.players.map((p) => p.map((n) => (n ? 1 : 0)).join('')).join()].join('|'));
const keptOf = (match) => { const one = all()[match.id]; return one && one.of === ofWhat(match) && Array.isArray(one.paragraphs) && one.paragraphs.length ? one.paragraphs : null; };

const asking = new Map(); // by match, whichever page is open
const given = new Set(); // what it couldn't write since the app was opened: not asked again until it is next
export const canWrite = (match) => !previewScreen && writesHere() === 'ready' && !given.has(`${match.id} ${ofWhat(match)}`);

const within = (promise) => Promise.race([promise, new Promise((ok) => { setTimeout(() => ok({ state: 'failed' }), WAIT); })]);
async function written(match) {
  let problems = [];
  let before = '';
  for (let n = 0; n < TRIES; n++) {
    const { text } = await within(summarise(askSummary(match, problems, before)));
    if (!text) return null;
    const read = readSummary(text, match);
    if (!read.problems.length) return read.paragraphs;
    problems = read.problems;
    before = read.paragraphs.join('\n\n');
  }
  return null;
}
/* Has it written, once however many ask: → its paragraphs, or null where Umpire's own stand. */
export function writeSummary(match) {
  const own = `${match.id} ${ofWhat(match)}`;
  const had = keptOf(match);
  if (had) return Promise.resolve(had);
  if (!canWrite(match)) return Promise.resolve(null);
  if (!asking.has(own)) {
    asking.set(own, written(match).catch(() => null).then((paragraphs) => {
      asking.delete(own);
      if (!paragraphs) { given.add(own); return null; }
      const by = { ...all(), [match.id]: { of: ofWhat(match), paragraphs } };
      kept.write({ by: Object.fromEntries(Object.entries(by).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, MOST)) });
      return paragraphs;
    }));
  }
  return asking.get(own);
}
// Ahead of anyone looking, while the app is in front: Apple's model isn't to be asked from behind the lock.
export const prepareSummary = (match) => { if (match && AppState.currentState === 'active') writeSummary(match); };
export const forgetSummary = (id) => { const { [id]: gone, ...rest } = all(); if (gone) kept.write({ by: rest }); };

export function useSummary(match) {
  const of = `${match.id} ${ofWhat(match)}`;
  const own = useMemo(() => inParagraphs(summaryOf(match)), [match]);
  const [had, setHad] = useState({}); // by `of`: its paragraphs, or false once it is known there are none
  const here = of in had ? had[of] : keptOf(match);
  const writing = here == null && canWrite(match);
  useEffect(() => {
    if (!writing) return undefined;
    let open = true;
    writeSummary(match).then((paragraphs) => { if (open) setHad((x) => ({ ...x, [of]: paragraphs || false })); });
    return () => { open = false; };
  }, [of, writing]);
  const shown = useMemo(() => (here ? shownIn(here, match) : own), [here, own, match]);
  return { paragraphs: shown, writing, apple: !!here };
}
