/* What the app remembers between openings: the choices on the first screen, the court it last found (so closing
   the app at the court doesn't mean marking it again), the match being played and the results of the last ones.
   One small file in the app's Documents folder. */
import { File, Paths } from 'expo-file-system';

const NAME = 'line-umpire.json';
const COURT_KEEPS = 12 * 3600 * 1000; // a court found more than half a day ago is another day's court
const RESULTS_KEPT = 30;

/* A small JSON file in the app's Documents folder, read once and kept in memory, written whole on each change.
   Nothing here fails: a file that can't be read is an empty one, and a write that fails lasts for this opening. */
export function fileStore(name) {
  let cache = null;
  const read = () => {
    if (cache) return cache;
    cache = {};
    try {
      const f = new File(Paths.document, name);
      if (f.exists) {
        const data = JSON.parse(f.textSync());
        if (data && typeof data === 'object') cache = data;
      }
    } catch (e) {
      // nothing remembered: the app starts as new
    }
    return cache;
  };
  const write = (patch) => {
    cache = { ...read(), ...patch };
    try {
      const f = new File(Paths.document, name);
      if (!f.exists) f.create();
      f.writeSync(JSON.stringify(cache));
    } catch (e) {
      // it stays for this opening only
    }
  };
  return { read, write };
}

const { read, write } = fileStore(NAME);

export function savedSettings() {
  const s = read().settings;
  return s && typeof s === 'object' ? s : null;
}

export function saveSettings(settings) {
  write({ settings });
}

// The court found earlier today with this camera, marked as remembered so calling asks before trusting it.
export function savedCourt(camera, now = Date.now()) {
  const c = read().court;
  if (!c || !c.cal || !c.cal.ok || c.camera !== camera || !(now - c.at < COURT_KEEPS)) return null;
  return { ...c.cal, remembered: true };
}

export function saveCourt(cal, camera) {
  if (!cal || !cal.ok) { write({ court: null }); return; }
  const { foundPoints, remembered, ...keep } = cal;
  write({ court: { cal: keep, camera, at: Date.now() } });
}

// The match being played (src/core/match.js), so closing the app, or calling stopping, doesn't lose it.
export function savedMatch() {
  const m = read().match;
  return m && typeof m === 'object' && Array.isArray(m.points) && m.setup ? m : null;
}

export function saveMatch(match) {
  write({ match: match || null });
}

// The results of the last matches (match.js resultOf), newest first. One is kept per match, by when it started.
export function savedResults() {
  const r = read().results;
  return Array.isArray(r) ? r.filter((x) => x && typeof x.words === 'string') : [];
}

export function saveResult(result) {
  if (!result || !result.started) return;
  write({ results: [result, ...savedResults().filter((r) => r.started !== result.started)].slice(0, RESULTS_KEPT) });
}

export function forgetResult(started) {
  write({ results: savedResults().filter((r) => r.started !== started) });
}
