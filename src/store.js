/* What the app remembers between openings: the choices on the first screen, and the court it last found (so
   closing the app at the court doesn't mean marking it again). One small file in the app's Documents folder. */
import { File, Paths } from 'expo-file-system';

const NAME = 'line-umpire.json';
const COURT_KEEPS = 12 * 3600 * 1000; // a court found more than half a day ago is another day's court
let cache = null;

function read() {
  if (cache) return cache;
  cache = {};
  try {
    const f = new File(Paths.document, NAME);
    if (f.exists) {
      const data = JSON.parse(f.textSync());
      if (data && typeof data === 'object') cache = data;
    }
  } catch (e) {
    // nothing remembered: the app starts as new
  }
  return cache;
}

function write(patch) {
  cache = { ...read(), ...patch };
  try {
    const f = new File(Paths.document, NAME);
    if (!f.exists) f.create();
    f.writeSync(JSON.stringify(cache));
  } catch (e) {
    // it stays for this opening only
  }
}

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

// A value kept under a name of its own, or null (src/secure.js keeps a secret here on a build without the Keychain).
export function savedValue(name) {
  const kept = read().kept;
  return kept && typeof kept === 'object' && Object.prototype.hasOwnProperty.call(kept, name) ? kept[name] : null;
}

// Keeps a value under its name; null forgets it.
export function saveValue(name, value) {
  const kept = { ...(read().kept || {}) };
  if (value == null) delete kept[name];
  else kept[name] = value;
  write({ kept });
}
