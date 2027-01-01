/* A report's own words by Apple's models. Coach's Notes (core/coaching.js) are all of them the model's, which reads every figure before it writes a
   word (Francisco, 1 January 2027: "The coach notes, on the .pdf report should all be AI, as it will need to interpret the data available first"):
   the one on this iPhone, or the larger one where this build may ask it (src/summary.js larger). How several matches went (core/coached.js) is asked
   of the larger alone. Umpire's own words are what is shared wherever there is no model, or it wrote what can't be used. What a model wrote is
   kept, by what it was written of, so that the same report is never asked for twice.

     useNotes(view)          { notes, writing, failed: it was asked and couldn't }: coach.js ofMatch's or ofSeveral's → the notes, or null with too little to go on; writing: how far it
                             is while it does, { n, of }, or false
     useTold(o, day)         { paragraphs: what it wrote, or null where Umpire's own stand, writing } */
import { useEffect, useMemo, useState } from 'react';
import { summarise, summariseThere, writesHere } from '../modules/umpire';
import { noting } from './answers';
import { coachOf } from './core/coach';
import { RULES, coachedBy, evidenceOf } from './core/coaching';
import { askTold, askedOf, readTold, toldIn } from './core/coached';
import { wordsHash } from './core/phrases';
import { sampleNow } from './sample';
import { fileStore } from './store';
import { previewNotes, previewScreen } from './preview';
import { gaveUp, giveUp, larger, within } from './summary';

const kept = fileStore('reports.json'); // { by: { [what it was written of]: { at, said } } }
const MOST = 200; // the oldest let go
const WAIT = 60000; // for one asking: it thinks before it writes
const SHOWN = 75000; // for whoever is sharing: then Umpire's own words, and what is still being written is there the next time
const aside = new Map(); // of a sample match, for as long as the app is open
const all = () => { const { by } = kept.read(); return by && typeof by === 'object' ? by : {}; };
const asking = new Map();
const given = new Set(); // what it couldn't write since the app was opened: not asked again until it is next

const there = (what) => Promise.race([summariseThere(what), new Promise((ok) => { setTimeout(() => ok({ state: 'failed' }), WAIT); })]);
function write(of, ask, read) {
  if (!asking.has(of)) {
    const sample = sampleNow();
    asking.set(of, askedOf(there, ask, read).catch(() => null).then((said) => {
      asking.delete(of);
      if (!said) { given.add(of); return null; }
      if (sample) aside.set(of, said);
      else kept.write({ by: Object.fromEntries([...Object.entries(all()), [of, { at: Date.now(), said }]].sort(([, a], [, b]) => b.at - a.at).slice(0, MOST)) });
      return said;
    }));
  }
  return asking.get(of);
}
// what the model says of what is asked, once it does: { said, writing }
function useSaid(first, ask, read) {
  const of = first ? wordsHash(`${first.rules}|${first.content}`) : null;
  const [had, setHad] = useState({}); // by what it is of: what was read, or false once it is known there is none
  const may = !!of && larger();
  const said = !of ? null : of in had ? had[of] : may ? aside.get(of) || (all()[of] || {}).said || null : null;
  const writing = may && said == null && !given.has(of);
  useEffect(() => {
    if (!writing) return undefined;
    let open = true;
    const settle = (got) => { if (open) { open = false; setHad((x) => ({ ...x, [of]: got || false })); } };
    const late = setTimeout(() => settle(null), SHOWN);
    write(of, ask, read).then(settle);
    return () => { open = false; clearTimeout(late); };
  }, [of, writing]);
  return { said: said || null, writing };
}

/* ---------- Coach's Notes ---------- */

const keep = (of, said) => kept.write({ by: Object.fromEntries([...Object.entries(all()), [of, { at: Date.now(), said }]].sort(([, a], [, b]) => b.at - a.at).slice(0, MOST)) });
const LONGEST = 5 * 60 * 1000; // for all of it: eight pieces or so, each of a few seconds and some of them twice
const notesGiven = new Map(); // what it couldn't write since the app was opened (summary.js giveUp)
const notesAsking = new Map(); // { [what they are of]: { done, at: { n, of }, told: whoever is shown how far it is } }
const canNote = (of) => !previewScreen && (writesHere() === 'ready' || larger()) && !gaveUp(notesGiven, of);
const notesKept = (of) => aside.get(of) || (all()[of] || {}).said || null;

// the larger first, where it may be asked, and the one on this iPhone where that had no words
const askOne = async (what) => {
  const got = larger() ? await within(summariseThere(what), WAIT) : null;
  if (got && got.text) return { ...got, by: 'server' };
  return writesHere() === 'ready' ? { ...await within(summarise(what)), by: 'here' } : got;
};
function writeNotes(of, view) {
  if (!notesAsking.has(of)) {
    const sample = sampleNow();
    const one = { at: { n: 0, of: 1 }, told: new Set() };
    notesAsking.set(of, one);
    const note = noting('Coach’s Notes', sample);
    const began = Date.now();
    one.done = coachedBy(view, {
      ask: askOne,
      step: (n, many) => { one.at = { n, of: many }; for (const f of one.told) f(one.at); },
      until: () => Date.now() - began < LONGEST,
      tell: note,
    }).catch(() => null).then((got) => {
      notesAsking.delete(of);
      if (!got) { giveUp(notesGiven, of, note.silent); return null; }
      if (sample) aside.set(of, got.notes); else keep(of, got.notes);
      return got.notes;
    });
  }
  return notesAsking.get(of);
}

export function useNotes(view) {
  const own = useMemo(() => (view ? coachOf(view) : null), [view]);
  const of = useMemo(() => (own ? wordsHash(`notes ${RULES}|${JSON.stringify([evidenceOf(view).rows, own])}`) : null), [view, own]);
  const [had, setHad] = useState({}); // by what they are of: the notes, or false once it is known there are none
  const [at, setAt] = useState(null);
  const said = !of ? null : of in had ? had[of] : previewNotes === 'apple' ? { ...own, apple: 'here' } : notesKept(of);
  const waits = !!of && said == null && (canNote(of) || previewNotes === 'writing');
  useEffect(() => {
    if (!waits || previewScreen) return undefined;
    let open = true;
    const one = writeNotes(of, view);
    const tell = (x) => { if (open) setAt(x); };
    tell(one.at);
    one.told.add(tell);
    one.done.then((got) => { if (open) setHad((x) => ({ ...x, [of]: got || false })); });
    return () => { open = false; one.told.delete(tell); };
  }, [of, waits]);
  const words = said ? JSON.stringify(said) : null; // by what it says: the one kept is read afresh each time
  return { notes: useMemo(() => said || own, [words, own]), writing: waits ? at || { n: 2, of: 7 } : false, failed: !!of && !said && !waits && gaveUp(notesGiven, of) };
}
export function useTold(o, day) {
  const first = useMemo(() => (larger() ? askTold(o, day) : null), [o, day]);
  const { said, writing } = useSaid(first, (problems, before) => askTold(o, day, problems, before), (text) => readTold(text, o, day));
  return { paragraphs: useMemo(() => (said ? toldIn(said.paragraphs, o) : null), [said, o]), writing };
}
