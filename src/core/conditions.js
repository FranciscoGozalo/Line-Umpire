/* What a match was played in, for its reel (Francisco, 26 December 2026: "add the weather as part of the reel. With the prompt
   writing something about it (if played outdoors); time of day and duration too if you deem appropriate").

     sceneOf     when it was played, how long it took and, outdoors, the weather: { part, time, minutes, indoors, weather }
     factsIn     the same as facts for whoever tells the story (story.js), each with the numbers it lets a line use
     untrue      what a line says of the weather or the time of day that isn't so, or null
     placeFrom   a place found by name, kept to about a kilometre

   A place is { name, line, lat, lon }, { indoors: true }, or null where nobody has said. Its weather is Apple's own for the hours
   of the match ({ at, c, kind, kmh, day }: src/weather.js asks for it), so it is true by the hour and never by the point: it
   can't be said to have done anything to anyone. */
import { startOfPlay } from './match.js';

/* Every kind Apple has: what the page says, what is said of it, the picture, and what is true of it. */
const KINDS = {
  clear: ['Sunny', 'sunshine', 'sun', ['sun']],
  mostlyClear: ['Mostly Sunny', 'sunshine, with a cloud or two', 'sun', ['sun', 'cloud']],
  partlyCloudy: ['Partly Cloudy', 'some sun and some cloud', 'suncloud', ['sun', 'cloud']],
  mostlyCloudy: ['Mostly Cloudy', 'a mostly cloudy sky', 'cloud', ['cloud']],
  cloudy: ['Cloudy', 'a cloudy sky', 'cloud', ['cloud']],
  foggy: ['Foggy', 'fog', 'fog', ['fog']],
  haze: ['Hazy', 'haze', 'fog', ['fog']],
  smoky: ['Hazy', 'haze', 'fog', ['fog']],
  blowingDust: ['Hazy', 'haze', 'fog', ['fog', 'wind']],
  breezy: ['Breezy', 'a breeze', 'wind', ['wind']],
  windy: ['Windy', 'a strong wind', 'wind', ['wind']],
  drizzle: ['Drizzle', 'drizzle', 'rain', ['rain', 'cloud']],
  rain: ['Rain', 'rain', 'rain', ['rain', 'cloud']],
  heavyRain: ['Heavy Rain', 'heavy rain', 'rain', ['rain', 'cloud']],
  sunShowers: ['Sun and Showers', 'sun and showers', 'rain', ['sun', 'rain', 'cloud']],
  isolatedThunderstorms: ['Thundery Showers', 'thundery showers', 'storm', ['thunder', 'rain', 'cloud']],
  scatteredThunderstorms: ['Thundery Showers', 'thundery showers', 'storm', ['thunder', 'rain', 'cloud']],
  thunderstorms: ['Thunderstorms', 'thunderstorms', 'storm', ['thunder', 'rain', 'cloud']],
  strongStorms: ['Thunderstorms', 'thunderstorms', 'storm', ['thunder', 'rain', 'cloud', 'wind']],
  tropicalStorm: ['Heavy Rain and Wind', 'heavy rain and wind', 'rain', ['rain', 'cloud', 'wind']],
  hurricane: ['Heavy Rain and Wind', 'heavy rain and wind', 'rain', ['rain', 'cloud', 'wind']],
  hail: ['Hail', 'hail', 'snow', ['snow', 'cloud']],
  sleet: ['Sleet', 'sleet', 'snow', ['snow', 'rain', 'cloud']],
  wintryMix: ['Wintry Showers', 'wintry showers', 'snow', ['snow', 'rain', 'cloud']],
  freezingRain: ['Freezing Rain', 'freezing rain', 'rain', ['rain', 'cold', 'cloud']],
  freezingDrizzle: ['Freezing Drizzle', 'freezing drizzle', 'rain', ['rain', 'cold', 'cloud']],
  flurries: ['Light Snow', 'light snow', 'snow', ['snow', 'cloud']],
  sunFlurries: ['Light Snow', 'light snow', 'snow', ['snow', 'sun', 'cloud']],
  snow: ['Snow', 'snow', 'snow', ['snow', 'cloud']],
  heavySnow: ['Heavy Snow', 'heavy snow', 'snow', ['snow', 'cloud']],
  blowingSnow: ['Snow and Wind', 'snow and wind', 'snow', ['snow', 'wind', 'cloud']],
  blizzard: ['Snow and Wind', 'snow and wind', 'snow', ['snow', 'wind', 'cloud']],
  hot: ['Hot', 'heat', 'sun', ['sun', 'heat']],
  frigid: ['Bitterly Cold', 'bitter cold', 'cold', ['cold']],
};
// after dark there is no sun to speak of
const DARK = { clear: ['Clear', 'a clear sky', 'moon', []], mostlyClear: ['Mostly Clear', 'a mostly clear sky', 'moon', ['cloud']], partlyCloudy: ['Partly Cloudy', 'a partly cloudy sky', 'mooncloud', ['cloud']], sunShowers: ['Showers', 'showers', 'rain', ['rain', 'cloud']], hot: ['Hot', 'heat', 'moon', ['heat']] };
const kindOf = ({ kind, day }) => (day === false && DARK[kind]) || KINDS[kind] || null;

const COLD = 8; // degrees Celsius, at most, for a match to have been cold
const HOT = 25;
const WIND = 20; // km/h

const HOUR = 3600000;
const two = (n) => Math.round(n * 100) / 100;
// To about a kilometre: Apple needs no more for the weather, and nobody's court is given away by it.
export function placeFrom(found) {
  if (!found) return null;
  if (found.indoors === true) return { indoors: true };
  const [lat, lon] = [Number(found.lat), Number(found.lon)];
  const name = String(found.name || '').trim().slice(0, 60);
  if (!name || found.lat == null || found.lon == null || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return null;
  return { name, line: String(found.line || '').trim().slice(0, 80), lat: two(lat), lon: two(lon) };
}
export const placeKey = (place) => (!place ? '' : place.indoors ? 'indoors' : `${place.lat},${place.lon}`);

// The hours a match was played in, for Apple to be asked about: from the start of its first to the end of its last.
export function hoursOf(match, minutes) {
  const from = begunAt(match);
  if (!Number.isFinite(from)) return null;
  return { from: Math.floor(from / HOUR) * HOUR, to: (Math.floor(endedAt(match, minutes) / HOUR) + 1) * HOUR };
}
/* The time of day it began, which is the one shown of it, and the one its last point was played at. In between it may have waited, for the
   rain or until another day, and the start of play has moved on by as much (match.js takenUp): that is no time of day. */
const begunAt = (match) => Date.parse(match.id);
const endedAt = (match, minutes) => startOfPlay(match) + minutes * 60000;
export function readHours(list) {
  if (!Array.isArray(list)) return null;
  const all = list.filter((h) => h && [h.at, h.c, h.kmh].every(Number.isFinite) && typeof h.kind === 'string' && KINDS[h.kind]).map(({ at, c, kind, kmh, day }) => ({ at, c: Math.round(c * 10) / 10, kind, kmh: Math.round(kmh), day: day !== false }));
  return all.length ? all.sort((a, b) => a.at - b.at) : null;
}

// with a minus, not a hyphen
export const degreesOf = (n) => `${n < 0 ? '−' : ''}${Math.abs(n)}°`;

/* What the reel's opening shows of it, small under the format: the weather in one line, as The Tennis Broker shows a session's
   (Francisco, 26 December 2026: "more minimal like on the tennis broker app"): { icon, text: "9°, drizzle" }, or null. */
export const airOf = (scene) => { const w = scene && scene.weather; return w ? { icon: w.sky, text: `${degreesOf(w.temp)}, ${w.title.toLowerCase()}` } : null; };

// Before five in the morning there is no name for it that the reel would use.
export const partOf = (hour) => (hour < 5 ? null : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening');

/* hours: readHours', where the weather has been found. units: { f: Fahrenheit, mph }, as the iPhone is set. time: when it began,
   as this iPhone writes it (src/when.js). hour: the hour it began, by this iPhone's clock. */
export function sceneOf(match, minutes, { place = null, hours = null, units = {}, time = '', hour } = {}) {
  const began = begunAt(match);
  if (!Number.isFinite(began)) return null;
  const scene = { part: partOf(hour == null ? new Date(began).getHours() : hour), time, minutes, indoors: !!(place && place.indoors), weather: null };
  if (!place || place.indoors || !hours) return scene;
  const at = (t) => hours.find((h) => t >= h.at && t < h.at + HOUR);
  // hours kept by a build that asked from the start of play don't reach back to the coin toss
  const first = at(began) || at(startOfPlay(match));
  if (!first) return scene;
  const last = at(endedAt(match, minutes)) || first;
  const [title, said, sky, truths] = kindOf(first);
  const then = kindOf(last);
  const degrees = (c) => Math.round(units.f ? (c * 9) / 5 + 32 : c);
  const wind = (kmh) => Math.round(units.mph ? kmh / 1.609344 : kmh);
  const is = new Set([...truths, ...then[3], ...(Math.min(first.c, last.c) <= COLD ? ['cold'] : []), ...(Math.max(first.c, last.c) >= HOT ? ['heat'] : []), ...(Math.max(first.kmh, last.kmh) >= WIND ? ['wind'] : [])]);
  scene.weather = { title, said, sky, dark: !first.day, temp: degrees(first.c), later: then[1] === said ? null : { title: then[0], said: then[1], temp: degrees(last.c) }, wind: wind(first.kmh), unit: units.mph ? 'mph' : 'km/h', is: [...is] };
  return scene;
}

/* ---------- for whoever tells the story ---------- */

export function factsIn(scene) {
  if (!scene) return [];
  const { part, time, indoors, weather: w } = scene;
  const out = [];
  // the part of the day and not the clock: given "began at 13:18", two AIs out of three opened every telling on it
  // ("At thirteen eighteen indoors…", 28 December 2026). Nobody can read out an hour they were never given
  if (part) out.push({ id: 'when', text: `it was played in the ${part}`, numbers: [] });
  if (indoors) out.push({ id: 'indoors', text: 'it was played indoors, so there was no weather in it', numbers: [] });
  if (w) out.push({ id: 'weather', text: `it was played outdoors, in ${w.said}, at ${w.temp} degrees, with a wind of ${w.wind} ${w.unit}${w.later ? `; by the end it was ${w.later.said} and ${w.later.temp} degrees` : ''}`, numbers: [w.temp, w.wind, ...(w.later ? [w.later.temp] : [])].map(Math.abs) });
  return out;
}

const SAID = [
  ['rain', /\b(rain\w*|wet|drizzl\w*|showers?|downpour|puddles?|umbrellas?|soak\w*|drench\w*)\b/i],
  ['sun', /\b(sun|suns|sunny|sunshine|sunlit|sunlight|sunburn\w*|blue sk(y|ies))\b/i],
  ['wind', /\b(winds?|windy|breez\w*|gust\w*|gales?|blustery)\b/i],
  ['snow', /\b(snow\w*|sleet|hail(stones?)?|blizzard)\b/i],
  ['fog', /\b(fog\w*|mist|misty|haz[ey])\b/i],
  ['thunder', /\b(thunder\w*|lightning|storms|stormy)\b/i],
  ['cold', /\b(cold|colder|freezing|frozen|frost\w*|icy|chill\w*|shiver\w*|bitter)\b/i],
  ['heat', /\b(heat|heatwave|hot|sweltering|baking|scorching)\b/i],
  ['cloud', /\b(clouds?|cloudy|overcast|gr[ae]y (sky|skies|morning|afternoon|evening|day))\b/i],
];
const ANY = /\b(weather|degrees|temperature|forecast)\b/i;
const PARTS = /\b(morning|afternoon|evening)\b/gi;
/* What a line says that isn't so: { said, why }, or null. Nothing at all may be said of the weather where it isn't known, or of a
   time of day where that isn't. */
export function untrue(line, scene) {
  const w = scene && scene.weather;
  for (const [what, test] of SAID) {
    const m = String(line).match(test);
    if (m && !(w && w.is.includes(what))) return { said: m[0], why: w ? `isn’t what the weather was: it was ${w.said}, at ${w.temp} degrees` : 'says something of the weather, which you weren’t given' };
  }
  const m = String(line).match(ANY);
  if (m && !w) return { said: m[0], why: 'says something of the weather, which you weren’t given' };
  for (const part of String(line).match(PARTS) || []) if (!scene || part.toLowerCase() !== scene.part) return { said: part, why: scene && scene.part ? `isn’t when it was played: that was the ${scene.part}` : 'gives a time of day, which you weren’t given' };
  return null;
}
// What tells one scene from another, for a story to know whether it was written of this one.
export const sceneKey = (scene) => (!scene ? '' : scene.indoors ? 'indoors' : scene.weather ? `${scene.weather.title} ${scene.weather.temp}` : '');
