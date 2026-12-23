/* A name in the umpire's voice: recorded once for whoever has it, in two ways, because a name that ends a sentence
   ("Game, Ana.") falls and one in the middle of it ("Ana leads three games to two.") doesn't.

   A recording goes by the name's own words, the same on iPhone and Apple Watch (targets/watch/Voice.swift Voice.id). */
export function nameId(spoken, on = false) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(String(spoken).toLowerCase())) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return `name_${h.toString(16).padStart(8, '0')}${on ? '_on' : ''}`;
}

export const nameIds = (spoken) => (spoken ? [nameId(spoken), nameId(spoken, true)] : []);

// What is asked of the voice for each: { id, words }.
export const nameTexts = (spoken) => [{ id: nameId(spoken), words: `${spoken}.` }, { id: nameId(spoken, true), words: `${spoken},` }];

/* The recordings of a call's sentences (calls.js sayable has already left out those that can't be said): '@0' and '@1+'
   become the two sides' names. */
export const recordingsOf = (call, spoken) => call.map((l) => l.say.map((id) => (id.startsWith('@') ? nameId(spoken[Number(id[1])], id.endsWith('+')) : id)));
