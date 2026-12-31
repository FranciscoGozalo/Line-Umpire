/* What a figure in Trends means, as Apple's model wrote it (core/reading.js): asked for as the figure is tapped, checked against the
   figures, and kept until they change, which is with the next match. Umpire's own words (core/insights.js) are there for every figure,
   and stand wherever there is no model, it wrote nothing that could be used, or it is too long about it.

   Which model is summary.js's to say, as for a match's summary: the one on this iPhone, and in a build with Apple's leave its larger one,
   asked first, unless it is turned off in Settings.

     useInsight(t, kind, key)      key: a figure, or OVERVIEW for the whole of Trends in a few sentences: { text, writing, apple }: text: what was written, or null where Umpire's own words stand; writing: while it
                                   is ('server' or 'here': who is asked); apple: whose it is ('server' or 'here'), or false
     prepareInsights(t, kind, on)  the figures on Trends itself, one after another, ahead of being tapped, for as long as on()
     insightsWritten()             { wrote, of }: how many of those it was asked for it wrote, or null: under the version in Settings. No
                                   Mac or simulator here has Apple's model, so whoever holds the iPhone is the one who can see it work */
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { summarise, summariseThere, writesHere } from '../modules/umpire';
import { noting } from './answers';
import { insightOf } from './core/insights';
import { wordsHash } from './core/phrases';
import { askInsight, besideOf, insightBy, OVERVIEW, overviewOf } from './core/reading';
import { previewInsight, previewScreen } from './preview';
import { sampleNow } from './sample';
import { fileStore } from './store';
import { gaveUp, giveUp, larger, within } from './summary';

const kept = fileStore('insights.json'); // { by: { "firstIn:all": { of: what it was written of, text, by: 'server' where Apple's larger model wrote it } } }
const WAIT = 15000; // for one asking of the one on this iPhone
const WAIT_THERE = 45000; // for the larger one, which thinks before it writes
const AGAIN = 12000; // after this it isn't asked to put anything right
const SHOWN = 20000; // for whoever is looking: then Umpire's own words, and what is still being written is there the next time
const all = () => { if (previewScreen) return {}; const { by } = kept.read(); return by && typeof by === 'object' ? by : {}; };

const ofWhat = (t, key) => { const what = askInsight(t, key); return what ? wordsHash(`${what.rules}|${what.content}`) : null; };
/* What is written of the sample's figures (sample.js) is there for as long as the app is open, and never among what is kept of one's own. */
const SAMPLE = 'sample ';
const aside = {};
const idOf = (key, kind) => `${sampleNow() ? SAMPLE : ''}${key}:${kind}`;
const keptOf = (id, of) => { const one = id.startsWith(SAMPLE) ? aside[id] : all()[id]; return one && one.of === of && typeof one.text === 'string' && one.text ? { text: one.text, by: one.by === 'server' ? 'server' : 'here' } : null; };

const RULES = 2; // one more when what it is asked for changes: it is counted afresh
export const insightsWritten = () => { if (previewScreen) return previewInsight === 'apple' ? { wrote: 17, of: 19 } : null; const { tally } = kept.read(); return tally && tally.rules === RULES && tally.of ? { wrote: tally.wrote, of: tally.of } : null; };
const count = (wrote) => { const was = insightsWritten() || { wrote: 0, of: 0 }; return { tally: { rules: RULES, wrote: was.wrote + (wrote ? 1 : 0), of: was.of + 1 } }; };

const asking = new Map();
const given = new Map(); // what it couldn't write since the app was opened (summary.js)
const canWrite = (id, of) => !previewScreen && !!of && (writesHere() === 'ready' || larger()) && !gaveUp(given, `${id} ${of}`);

function write(t, id, key, of) {
  const own = `${id} ${of}`;
  const had = keptOf(id, of);
  if (had) return Promise.resolve(had);
  if (!canWrite(id, of)) return Promise.resolve(null);
  if (!asking.has(own)) {
    const began = Date.now();
    const tell = noting(key === OVERVIEW ? 'Trends' : `Trends, ${key}`, id.startsWith(SAMPLE));
    asking.set(own, insightBy(t, key, {
      tell,
      there: larger() ? (what) => within(summariseThere(what), WAIT_THERE) : null,
      here: writesHere() === 'ready' ? (what) => within(summarise(what), WAIT) : null,
      until: () => Date.now() - began < AGAIN,
    }).catch(() => null).then((got) => {
      asking.delete(own);
      if (!got) { giveUp(given, own, tell.silent); kept.write(count(false)); return null; }
      const one = { of, text: got.text, ...(got.by === 'server' ? { by: 'server' } : null) };
      if (id.startsWith(SAMPLE)) aside[id] = one;
      kept.write({ ...count(true), ...(id.startsWith(SAMPLE) ? null : { by: { ...all(), [id]: one } }) });
      return got;
    }));
  }
  return asking.get(own);
}

export async function prepareInsights(t, kind, on) {
  // the larger one has a daily use of the person's own: it is asked for what is tapped, and nothing else
  if (previewScreen || !t || larger() || writesHere() !== 'ready') return;
  for (const key of ['points', ...t.listed]) {
    while (on() && asking.size) await Promise.allSettled([...asking.values()]); // one that was tapped comes first
    if (!on() || AppState.currentState !== 'active') return;
    const id = idOf(key, kind);
    await write(t, id, key, ofWhat(t, key));
  }
}

export function useInsight(t, kind, key) {
  const id = idOf(key, kind);
  const of = useMemo(() => (t ? ofWhat(t, key) : null), [t, key]);
  const [had, setHad] = useState({}); // by id and what it is of: { text, by }, or false once it is known there is none
  const own = `${id} ${of}`;
  const here = own in had ? had[own] : keptOf(id, of);
  const writing = here == null && canWrite(id, of);
  useEffect(() => {
    if (!writing) return undefined;
    let open = true;
    const settle = (got) => { if (open) { open = false; setHad((x) => ({ ...x, [own]: got || false })); } };
    const late = setTimeout(() => settle(null), SHOWN);
    write(t, id, key, of).then(settle);
    return () => { open = false; clearTimeout(late); };
  }, [own, writing]);
  // a page drawn to be looked at: Umpire's own words where a model's would be
  if (previewInsight && of) return previewInsight === 'writing' ? { text: null, writing: 'here', apple: false } : { text: key === OVERVIEW ? overviewOf(t) : [insightOf(t, key, { measured: false }).means, besideOf(t, key)].filter(Boolean).join(' '), writing: false, apple: 'here' };
  return { text: here ? here.text : null, writing: writing ? (larger() ? 'server' : 'here') : false, apple: here ? here.by : false };
}
