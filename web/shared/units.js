/* The words of a page, one after another, so that it is written once and read in every language (build.mjs): each heading, paragraph, term,
   question and caption with whatever is inside it, the label of a button, and what a picture or a group is said to be. */
const BLOCK = /(<(h[1-3]|p|dt|dd|summary|figcaption)\b[^>]*>)([\s\S]*?)(<\/\2>)|(class="hear-label">)([^<]+)|(\s(?:alt|aria-label)=")([^"]+)/g;
const wordy = (t) => /\p{L}{2}/u.test(t.replace(/<[^>]+>|\{[A-Z]+\}/g, ''));
export function eachUnit(html, say) {
  return html.replace(BLOCK, (whole, open, tag, inside, close, label, words, attribute, said) => {
    if (open) return inside.includes('hear-label') ? open + eachUnit(inside, say) + close : wordy(inside) ? open + say(inside) + close : whole;
    return label ? label + say(words) : wordy(said) ? attribute + say(said) : whole;
  });
}
export const unitsOf = (html) => { const all = []; eachUnit(html, (t) => { if (!all.includes(t)) all.push(t); return t; }); return all; };
