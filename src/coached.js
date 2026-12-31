/* A report's own words (core/coached.js) by Apple's larger model where this build may ask it (src/summary.js larger): Coach's Notes, and how several
   matches went. Umpire's own are there from the start and are what is shared wherever the model isn't there, is too long about it, or wrote what
   can't be used. What it wrote is kept, by what it was written of, so that the same report is never asked for twice.

     useNotes(notes, rows)   { notes, writing }: the notes, with its words where it wrote them; notes: coach.js coachOf's, or null
     useTold(o, day)         { paragraphs: what it wrote, or null where Umpire's own stand, writing } */
import { useEffect, useMemo, useState } from 'react';
import { summariseThere } from '../modules/umpire';
import { askNotes, askTold, askedOf, notedWith, readNotes, readTold, toldIn } from './core/coached';
import { wordsHash } from './core/phrases';
import { sampleNow } from './sample';
import { fileStore } from './store';
import { larger } from './summary';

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

export function useNotes(notes, rows) {
  const first = useMemo(() => (notes && larger() ? askNotes(notes, rows) : null), [notes, rows]);
  const { said, writing } = useSaid(first, (problems, before) => askNotes(notes, rows, problems, before), (text) => readNotes(text, notes, rows));
  return { notes: useMemo(() => (notes ? notedWith(notes, said && said.parts) : null), [notes, said]), writing };
}
export function useTold(o, day) {
  const first = useMemo(() => (larger() ? askTold(o, day) : null), [o, day]);
  const { said, writing } = useSaid(first, (problems, before) => askTold(o, day, problems, before), (text) => readTold(text, o, day));
  return { paragraphs: useMemo(() => (said ? toldIn(said.paragraphs, o) : null), [said, o]), writing };
}
