/* A sentence recorded whole for the match it is said in, as "Ana leads three games to two." is, in one go and in The Tennis Broker's own
   delivery, so that a name always sounds the same and nothing is ever put together from pieces (Francisco, 27 December 2026: "Shouldn't the
   name always be the same enunciation? The exact same style the tennis broker uses?"; "it should be the full line recorded and not stitched
   together, no?"). Which sentences those are is calls.js's to say (own); src/names.js has them recorded, ahead of when they are wanted
   (ahead.js).

   A recording goes by its own words, the same on iPhone and Apple Watch (targets/watch/Start.swift Clips.id), and by how it was asked
   for (ASKED): once that changes, one made before is made again when it is next wanted. */

export const HOW = '[measured] [calm] [authoritative] [slow]'; // The Tennis Broker's own (its packages/core/src/courtCalls.js CALL_STYLE)
const ASKED = '1';
export function fnv(text) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(String(text))) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h;
}
const and = (words) => words.split(' & ').join(' and ');
const hex = (n) => n.toString(16).padStart(8, '0');
// two of them, begun apart: a call must never be somebody else's
export const lineId = (words) => { const t = `${ASKED}:${and(words).toLowerCase()}`; return `line_${hex(fnv(t))}${hex(fnv(`:${t}`))}`; };
export const isLine = (id) => String(id).startsWith('line_');

/* A sentence of its own as the voice is asked for it (passage.js), its delivery (HOW, heard and never said) before it. saidAs: how a name is
   said, where that isn't as it is written (groups.js). A dash between two numbers is read as a range ("four to six"). */
export const saidOf = ({ own: [before, name, after] }, saidAs = (n) => n) => `${before}${name ? saidAs(and(name)) : ''}${after}`.replace(/–/g, ' ');

/* A call as iPhone is asked to say it (modules/umpire/ios/Voice.swift): each sentence's own recording first, where it may have one, then those
   built in that are said until it does. */
export const idsOf = (call) => call.map((l) => [...(l.own ? [lineId(l.words)] : []), ...l.say]).filter((ids) => ids.length);
// What is then heard of it, with these recordings there: a list of phrases for each sentence.
export const heardOf = (ids, have) => ids.map((all) => (isLine(all[0]) && have(all[0]) ? [all[0]] : all.filter((id) => !isLine(id) && have(id)))).filter((all) => all.length);

/* What to record next (list: { id, … }), the first `most` still to come, in its order. have(ids): those there are; given(id): whether one
   has been given up. */
export function nextOf(list, have, given = () => false, most = 1) {
  const there = have(list.map((l) => l.id));
  return [...new Map(list.filter((l) => !there.has(l.id) && !given(l.id)).map((l) => [l.id, l])).values()].slice(0, most);
}
