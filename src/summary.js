/* The paragraph or two on a match's page (core/summary.js): written by Apple's model on this iPhone where it has one, checked
   against the match and kept with it; and otherwise Umpire's own words, which every match has. It is written once, as the match is
   over or its page is first opened, and again only if the match itself is corrected.

   In a build that has Apple's leave for its larger model, on its servers (modules/umpire/ios/Teller.swift), that one is asked first
   (Francisco, 27 December 2026: "the smarter model should also write the match summary"), unless it is turned off in Settings
   (largerOffered, setLarger): it is sent what the one on this iPhone is given, which has no name in it. No build has that leave yet.

     useSummary(match)   { paragraphs, writing, apple }: writing while it is ('server' or 'here': who is asked first), and whose words
                         they are ('server', 'here', or false for Umpire's own) */
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { appleStands, summarise, summariseThere, writesHere } from '../modules/umpire';
import { counted, noting } from './answers';
import { wordsHash } from './core/phrases';
import { inParagraphs, shownIn, summaryOf, writtenBy } from './core/summary';
import { winnerOf } from './core/match';
import { previewScreen, previewSummary } from './preview';
import { isSample } from './sample';
import { fileStore } from './store';

const kept = fileStore('summaries.json'); // { by: { [the match's id]: { of, paragraphs, by: 'server' where Apple's larger model wrote it } }, larger: false once it is turned off }
const MOST = 400; // the oldest let go
const aside = new Map(); // what is written of a sample match (sample.js), for as long as the app is open
const WAIT = 25000; // for one asking: past it the page has Umpire's own words
const WAIT_THERE = 60000; // for the larger model, which thinks before it writes
const all = () => { if (previewScreen) return {}; const { by } = kept.read(); return by && typeof by === 'object' ? by : {}; };

/* Apple's larger model, for summaries: offered where this build has Apple's leave and this iPhone has it at all; on until it is turned
   off; asked where it stands ready, which it doesn't once the day's use is up. */
const stands = () => { if (previewScreen) return { state: 'none' }; const s = appleStands(); return s && s.allowed === true ? s : { state: 'none' }; };
export const largerOffered = () => stands().state !== 'none';
export const largerOn = () => previewScreen || kept.read().larger !== false;
export const setLarger = (on) => { if (!previewScreen) kept.write({ larger: !!on }); };
export const larger = () => largerOn() && stands().state === 'ready';
/* How Apple Intelligence stands on this iPhone, said in Settings (Francisco, 27 December 2026: "How can I tell if the apple ai model is
   working?"): 'ready', 'wait' while iPhone is still making it ready, or 'none'. A page drawn to be looked at has it ready. */
export const writesState = () => (previewScreen ? 'ready' : writesHere());

/* What a summary was written of: the score, how it ended and who has a name, but not the names, which are put in as it is shown. */
export const ofWhat = (match) => wordsHash([match.won, match.filled || '', winnerOf(match), match.setup.kind, match.setup.server, JSON.stringify(match.setup.format), match.setup.players.map((p) => p.map((n) => (n ? 1 : 0)).join('')).join()].join('|'));
// What is kept of it: { paragraphs, by: 'server' | 'here' }, or null.
// A page drawn to be looked at has one where it is asked for (summary=apple): read afresh each time, as the one kept is.
const keptOf = (match) => { if (previewScreen && previewSummary === 'apple') return { paragraphs: inParagraphs(summaryOf(match)), by: 'here' }; const one = isSample(match.id) ? aside.get(match.id) : all()[match.id]; return one && one.of === ofWhat(match) && Array.isArray(one.paragraphs) && one.paragraphs.length ? { paragraphs: one.paragraphs, by: one.by === 'server' ? 'server' : 'here' } : null; };

const asking = new Map(); // by match, whichever page is open
/* What it couldn't write since the app was opened: not asked again until it is next, but for one it had no words for at all (it was busy, or
   too long about it), which is asked again after a while. */
const given = new Map();
const LATER = 2 * 60 * 1000;
export const giveUp = (set, own, silent) => set.set(own, silent ? Date.now() + LATER : Infinity);
export const gaveUp = (set, own) => (set.get(own) || 0) > Date.now();
export const canWrite = (match) => !previewScreen && (writesHere() === 'ready' || larger()) && !gaveUp(given, `${match.id} ${ofWhat(match)}`);

/* An answer, and how long it took; past `wait` there is none. */
export const within = (promise, wait = WAIT) => {
  const began = Date.now();
  return Promise.race([promise, new Promise((ok) => { setTimeout(() => ok({ state: 'failed', why: `nothing in ${wait / 1000} seconds` }), wait); })]).then((got) => ({ ...got, took: Date.now() - began }));
};
const written = (match, tell) => writtenBy(match, {
  tell,
  there: larger() ? (what) => within(summariseThere(what), WAIT_THERE) : null,
  here: writesHere() === 'ready' ? (what) => within(summarise(what)) : null,
});
/* Has it written, once however many ask: → { paragraphs, by }, or null where Umpire's own stand. */
export function writeSummary(match) {
  const own = `${match.id} ${ofWhat(match)}`;
  const had = keptOf(match);
  if (had) return Promise.resolve(had);
  if (!canWrite(match)) return Promise.resolve(null);
  if (!asking.has(own)) {
    const tell = noting('A match’s summary', isSample(match.id));
    asking.set(own, written(match, tell).catch(() => null).then((got) => {
      asking.delete(own);
      if (!isSample(match.id)) counted(!!got);
      if (!got) { giveUp(given, own, tell.silent); return null; }
      const one = { of: ofWhat(match), paragraphs: got.paragraphs, ...(got.by === 'server' ? { by: 'server' } : null) };
      if (isSample(match.id)) { aside.set(match.id, one); return got; }
      const by = { ...all(), [match.id]: one };
      kept.write({ by: Object.fromEntries(Object.entries(by).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, MOST)) });
      return got;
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
  const [had, setHad] = useState({}); // by `of`: { paragraphs, by }, or false once it is known there are none
  const here = of in had ? had[of] : keptOf(match);
  const writing = here == null && canWrite(match);
  useEffect(() => {
    if (!writing) return undefined;
    let open = true;
    writeSummary(match).then((got) => { if (open) setHad((x) => ({ ...x, [of]: got || false })); });
    return () => { open = false; };
  }, [of, writing]);
  // by what it says, not by which copy of it this is: the one kept is read afresh each time it is asked for, and a page that took
  // every reading for new words made its report again without end (Francisco, 28 December 2026: "Bug report is not shareable")
  const said = here ? JSON.stringify(here.paragraphs) : null;
  const shown = useMemo(() => (here ? shownIn(here.paragraphs, match) : own), [said, own, match]);
  return { paragraphs: shown, writing: writing ? (larger() ? 'server' : 'here') : false, apple: here ? here.by : false };
}
