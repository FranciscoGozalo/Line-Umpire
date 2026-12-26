/* A name in the umpire's voice: recorded once for whoever has it, in two ways, because a name that ends a sentence
   ("Game, Ana.") falls and one in the middle of it ("Ana leads three games to two.") doesn't, and three times each, as a
   name is heard more than anything else.

   A recording goes by the name's own words, the same on iPhone and Apple Watch (targets/watch/Voice.swift Voice.id), and
   by how it was asked for: since 25 December 2026 each has a delivery, as all of the umpire's recordings do (Francisco:
   "Ensure all recordings use "emotion" tags like the tennis broker text does"), so one made before is made again. */
const ASKED = '2:';
export function fnv(text) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(String(text))) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h;
}
export const nameId = (spoken, on = false) => `name_${fnv(ASKED + String(spoken).toLowerCase()).toString(16).padStart(8, '0')}${on ? '_on' : ''}`;

export const nameIds = (spoken) => (spoken ? [nameId(spoken), nameId(spoken, true)] : []);

/* What is asked of the voice for a name: { id, words } for each take of each way (calls.js NAME_TAKES), its delivery in
   brackets before it, which is heard and never said. Each take has its own, so that no two are alike. said: how it is said,
   where that isn't as it is written (core/groups.js saidAs). */
const HOW = { end: ['calm', 'measured', 'firm'], on: ['measured', 'brisk', 'calm'] };
export const nameTexts = (spoken, said = spoken) => [[nameId(spoken), '.', HOW.end], [nameId(spoken, true), ',', HOW.on]]
  .flatMap(([id, mark, how]) => how.map((h, n) => ({ id: n ? `${id}_t${n + 1}` : id, words: `[${h}] ${said}${mark}` })));

/* What to record next for whoever is playing (list: { spoken, said }): { spoken, texts }, or null once there is nothing left.
   Each is first recorded once, both ways, in their order, so that everyone can soon be said; then the other takes. have(ids):
   those there are; given(id): whether one has been given up. */
export function nextOf(list, have, given = () => false) {
  const left = list.map(({ spoken, said }) => {
    const texts = nameTexts(spoken, said);
    const there = have(texts.map((t) => t.id));
    return { spoken, texts: texts.filter((t) => !there.has(t.id) && !given(t.id)) };
  });
  const once = left.map(({ spoken, texts }) => ({ spoken, texts: texts.filter((t) => nameIds(spoken).includes(t.id)) }));
  return [...once, ...left].find((x) => x.texts.length) || null;
}

/* The recordings of a call's sentences (calls.js sayable has already left out those that can't be said): '@0' to '@5+'
   become the match's names (match.js voices). */
export const recordingsOf = (call, spoken) => call.map((l) => l.say.map((id) => (id.startsWith('@') ? nameId(spoken[Number(id[1])], id.endsWith('+')) : id)));
