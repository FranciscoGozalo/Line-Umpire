/* What an answer still has in it once the sentence or two that are wrong are taken out (reading.js, summary.js): the rest, where it is right by
   itself and still enough, or null. Nothing is let through this way that wouldn't be by itself: `usable` is the same check the whole
   answer didn't pass. Until 31 December 2026 one slip lost all of it, and three answers with one slip each left Umpire's own words
   standing. The first sentence always stays, and one that leans on the sentence before it goes with it. */
export const sentences = (s) => s.match(/[^.!?…]+(?:\.(?=\d)[^.!?…]+)*[.!?…]+|[^.!?…]+$/g) || [];
const LEANS = /^(?:but|and|so|that|that’s|this|these|those|it|it’s|they|even so|however|still|which|also)\b/i;

// least: how many sentences there have to be left
export function without(text, usable, least = 2) {
  const all = text.split(/\n+/).flatMap((p, at) => sentences(p).map((s) => ({ at, s: s.trim() }))).filter((x) => x.s);
  const rest = (gone) => {
    if (all.length - gone.length < least || all.some((x, i) => !gone.includes(i) && gone.includes(i - 1) && LEANS.test(x.s))) return null;
    const paragraphs = [];
    all.forEach((x, i) => { if (!gone.includes(i)) (paragraphs[x.at] = paragraphs[x.at] || []).push(x.s); });
    return paragraphs.filter(Boolean).map((p) => p.join(' ')).join('\n\n');
  };
  const tries = [];
  for (let i = all.length - 1; i > 0; i--) tries.push([i]);
  for (let i = all.length - 1; i > 1; i--) for (let j = i - 1; j > 0; j--) tries.push([j, i]);
  for (const gone of tries) { const left = rest(gone); if (left && usable(left)) return left; }
  return null;
}
