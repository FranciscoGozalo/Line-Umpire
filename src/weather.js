/* Where a match was played, and what the weather was there (core/conditions.js), for its reel. A place is found by name in Apple
   Maps, kept on this iPhone alone and to about a kilometre, and never anyone's location; the one given last stands for
   the matches after it, until another is. The weather is Apple Weather's for the hours of the match, asked for once and kept.

     useConditions(match, minutes)
       can      this build can ask Apple (from build 11)
       place    { name, line, lat, lon }, { indoors: true } or null
       scene    what the reel makes of it (core/conditions.js sceneOf)
       state    'looking', 'failed' (Apple couldn't be reached, or has nothing for then) or null
       put(p)   says where it was
       again()  asks once more */
import { useEffect, useMemo, useState } from 'react';
import { units, weather, weatherHere } from '../modules/umpire';
import { hoursOf, placeFrom, placeKey, readHours, sceneOf } from './core/conditions';
import { sampleConditions } from './core/sample';
import { previewPlace, previewScreen } from './preview';
import { isSample } from './sample';
import { fileStore } from './store';
import { beganAt } from './when';

export const SOURCES = 'https://weatherkit.apple.com/legal-attribution.html'; // Apple asks for the way to it wherever its weather is

const MOST = 200; // matches whose place and hours are kept, the oldest let go
const kept = fileStore('places.json');
const maps = () => { const { by, hours } = kept.read(); return { by: by && typeof by === 'object' ? by : {}, hours: hours && typeof hours === 'object' ? hours : {} }; };
const latest = (map) => Object.fromEntries(Object.entries(map).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, MOST));

const placeOf = (id) => { const { by } = maps(); return placeFrom(id in by ? by[id] : kept.read().usual); };

export function useConditions(match, minutes) {
  const shown = useMemo(() => (previewScreen ? sampleConditions(match, minutes, previewPlace) : null), [match.id]);
  const [place, setPlace] = useState(() => (!weatherHere ? null : shown ? shown.place : placeOf(match.id)));
  const at = place && !place.indoors ? `${match.id} ${placeKey(place)}` : null;
  const [had, setHad] = useState({}); // by `at`: the hours, 'looking' or 'failed'
  const [tries, setTries] = useState(0);
  const known = at && (had[at] || (shown ? (shown.hours && placeKey(shown.place) === placeKey(place) ? shown.hours : null) : readHours(maps().hours[at])));
  useEffect(() => {
    if (!at || Array.isArray(known)) return undefined;
    let open = true;
    setHad((all) => ({ ...all, [at]: 'looking' }));
    weather(place, hoursOf(match, minutes)).then((list) => {
      const hours = readHours(list);
      if (hours && !previewScreen) kept.write({ hours: latest({ ...maps().hours, [at]: hours }) });
      if (open) setHad((all) => ({ ...all, [at]: hours || 'failed' }));
    });
    return () => { open = false; };
  }, [at, tries]);
  const hours = Array.isArray(known) ? known : null;
  const scene = useMemo(() => sceneOf(match, minutes, { place, hours, units: units(), ...beganAt(match.id) }), [match, minutes, at, place, hours]);
  return {
    can: weatherHere, place, scene, state: typeof known === 'string' ? known : null,
    put: (p) => {
      const next = placeFrom(p);
      setPlace(next);
      // where a sample match was says nothing of where one's own will be
      if (!previewScreen) kept.write({ ...(isSample(match.id) ? null : { usual: next }), by: latest({ ...maps().by, [match.id]: next }) });
    },
    again: () => setTries((n) => n + 1),
  };
}
