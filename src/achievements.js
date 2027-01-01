/* The patches won (core/achievements.js), over every match there is, whatever its season and archived or not, and the three things kept of them on this iPhone: which
   have been seen, as a new one is sewn on in front of you once; when the one that is given was sewn on; and the bag's colour.

     useAchievements()   achievementsOf's answer, or null for a moment on the first page, which doesn't wait for it (soon)
     useGive()           (id) → sewn on now, and kept so; over the sample, for as long as the app is open
     useSeen()           { seen: a Set of keys, see(keys) }; the sample's are seen for as long as the app is open
     useBagColour()      { colour, hue, look, paint({ colour, hue }) } */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { achievementsOf } from './core/achievements';
import { colourOf, lookOf, USUAL_HUE } from './core/looks';
import { previewed, previewScreen } from './preview';
import { useShown } from './shown';
import { fileStore } from './store';

const store = fileStore('achievements.json');
const listeners = new Set();
const listen = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const tell = () => { for (const fn of listeners) fn(); };

let gifts = null;
let lent = {}; // the sample's
const had = () => { if (!gifts) { const { given } = previewScreen ? previewed || {} : store.read(); gifts = given && typeof given === 'object' ? given : {}; } return gifts; };
export function useGive() {
  const { sample } = useShown();
  return (id) => {
    if ((sample ? lent : had())[id]) return;
    const when = { [id]: new Date().toISOString() };
    if (sample) lent = { ...lent, ...when };
    else { gifts = { ...had(), ...when }; store.write({ given: gifts }); }
    tell();
  };
}

export function useAchievements({ soon } = {}) {
  const { all: matches, sample } = useShown(); // those archived too: what was won is won
  const given = useSyncExternalStore(listen, () => (sample ? lent : had()), () => had());
  // a hundred matches take a moment to go through the first time: the app's first page is there before they have been
  const [now, setNow] = useState(!soon || !!previewScreen);
  useEffect(() => { if (now) return undefined; const wait = setTimeout(() => setNow(true), 60); return () => clearTimeout(wait); }, []);
  return useMemo(() => (now ? achievementsOf(matches, given) : null), [matches, given, now]);
}

let own = null;
let samples = new Set();
const mine = () => { if (!own) { const { seen } = previewScreen ? previewed || {} : store.read(); own = new Set(Array.isArray(seen) ? seen : []); } return own; }; // a photograph's are its own
export function useSeen() {
  const { sample } = useShown();
  const seen = useSyncExternalStore(listen, () => (sample ? samples : mine()), () => mine());
  const see = (keys) => {
    const more = keys.filter((k) => !(sample ? samples : mine()).has(k));
    if (!more.length) return;
    if (sample) samples = new Set([...samples, ...more]);
    else { own = new Set([...mine(), ...more]); store.write({ seen: [...own] }); }
    tell();
  };
  return { seen, see };
}

let paint = null;
const painted = () => { if (!paint) { const { colour = previewed && previewed.bag, hue } = store.read(); paint = { colour: colourOf(colour), hue: Number.isFinite(hue) ? hue : USUAL_HUE }; } return paint; };
export function useBagColour() {
  const now = useSyncExternalStore(listen, painted, painted);
  const look = useMemo(() => lookOf(now.colour, now.hue), [now]);
  return { ...now, look, paint: (to) => { paint = { ...painted(), ...to }; store.write(paint); tell(); } };
}
