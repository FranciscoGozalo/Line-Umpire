/* The matches here and the same matches somewhere else: with one's account on Umpire's server (src/account.js) and in one's own iCloud
   (src/backup.js). Of two copies of a match the one changed more stands, as between iPhone and Apple Watch; one deleted on either side is
   deleted on both; and what Apple Watch measured never leaves this iPhone, and stays with the match when the rest of it comes from elsewhere.

     takeFrom({ matches, gone, had }, theirs)   { matches, gone, had, came }: with theirs, { matches, gone }, taken in; came: how many are new here
     toSend({ matches, gone, had })             { matches, gone }: those they don't have as they are here, and those deleted here that they still have
     sentOf(had, { matches, gone })             had, once those have been taken there
   had: by a match's id, the mark of it as the other side has it. gone: the ids of those deleted here. */
import { isOver, newer, readMatch } from './match.js';
import { wordsHash } from './phrases.js';
import { MATCHES_KEPT } from './state.js';

export const AT_ONCE = 100; // to a request, the server's own (web/server/matches.js)

// what the Watch measured of its wearer is left out: the totals, the heart rate at each point, and the whole of it
export const bare = ({ beats, ...m }) => ({ ...m, body: null, pulse: [] });
const inOrder = (v) => (Array.isArray(v) ? v.map(inOrder) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, inOrder(v[k])])) : v);
export const markOf = (m) => wordsHash(JSON.stringify(inOrder(readMatch(bare(m)))));
const byDate = (list) => list.sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, MATCHES_KEPT);
const listed = (x) => (Array.isArray(x) ? x : []);

export function takeFrom({ matches, gone, had }, theirs) {
  const now = new Map(matches.map((m) => [m.id, m]));
  const marks = { ...had };
  const left = new Set(gone);
  let came = 0;
  let changed = false;
  for (const id of listed(theirs.gone)) {
    delete marks[id];
    if (now.delete(id)) { left.add(id); changed = true; }
  }
  for (const raw of listed(theirs.matches)) {
    const m = readMatch(raw);
    if (!m || !m.won || !isOver(m)) continue;
    marks[m.id] = markOf(m);
    if (left.has(m.id)) continue; // still to be deleted there
    const own = now.get(m.id);
    if (own && newer(own, m) === own) continue;
    now.set(m.id, own ? { ...m, body: own.body, pulse: own.pulse && own.pulse.length === m.won.length ? own.pulse : [], ...(own.beats ? { beats: own.beats } : null) } : m);
    changed = true;
    if (!own) came++;
  }
  return { matches: changed ? byDate([...now.values()]) : matches, gone: left.size === gone.length ? gone : [...left], had: marks, came };
}

export const toSend = ({ matches, gone, had }) => ({ matches: matches.filter((m) => had[m.id] !== markOf(m)).map(bare), gone: gone.filter((id) => id in had) });
export function sentOf(had, { matches, gone }) {
  const out = { ...had };
  for (const m of matches) out[m.id] = markOf(m);
  for (const id of gone) delete out[id];
  return out;
}

/* What is in iCloud and what is here, as one: what goes there next, so that two iPhones of one person's never undo each other's. */
export function together(here, there) {
  const { matches } = takeFrom({ ...here, had: {} }, { matches: there });
  return matches.map(bare);
}
// Whether anything here isn't there yet, or is there as it was before.
export function lacking(here, there) {
  const marks = new Map(listed(there).map((m) => [m.id, markOf(m)]));
  return together(here, there).some((m) => marks.get(m.id) !== markOf(m));
}
