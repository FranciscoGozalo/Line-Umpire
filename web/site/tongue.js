/* The language a page is being read in, and its words. /language.js, in every page's head, has said which by the time this runs: a page
   written out in a language is in that one, and a page that puts its own words in (your matches, your players, a match's link) in the
   reader's. On the server there is no page, and a link's preview is in English, so that whoever it is sent to reads the same.

     t(words, given)   the words in it, {names} filled in; in English the words as they are. Given a figure somebody else has put in
                       words ("3 of 7", "66%"), it looks up what stands round the numbers: "{a} of {b}", "{a}%"
     sides(match)      who the two are, in a summary's sentences (null in English, whose own summary.js has); voice: those sentences
     LOCALE            for dates */
import { sideNames } from '../../src/core/match.js';
import { plain } from '../../src/core/wording.js';
import { TAGS } from '../shared/chrome.js';
import es from '../words/es.js';
import pt from '../words/pt-BR.js';

export const WORDS = { 'pt-BR': pt, es };
const root = typeof document === 'undefined' ? null : document.documentElement;
export const lang = root ? root.dataset.language || (window.umpireLanguage && window.umpireLanguage.want) || 'en' : 'en';
export const LOCALE = TAGS[lang];

export function speaks(own) {
  if (!own) return plain;
  const say = (words, given) => (typeof words === 'function' ? words(given || {}) : plain(words, given));
  return (words, given) => {
    if (Object.hasOwn(own.strings, words)) return say(own.strings[words], given);
    const numbers = String(words).match(/\d+/g);
    if (!given && numbers) {
      let i = 0;
      const round = String(words).replace(/\d+/g, () => `{${'abcdef'[i++]}}`);
      if (Object.hasOwn(own.strings, round)) return say(own.strings[round], Object.fromEntries(numbers.map((x, k) => ['abcdef'[k], x])));
    }
    return plain(words, given);
  };
}
export const t = speaks(WORDS[lang]);
export const voice = WORDS[lang] && WORDS[lang].voice;
export const sides = (match) => voice.sides(sideNames(match.setup), match.setup.kind === 'doubles');
