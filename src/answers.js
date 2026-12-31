/* What Apple's model has answered lately, and what became of each answer: how many of the summaries it was asked for it wrote, and the last
   few answers themselves with what was wrong with them, if anything. Under the version in Settings, for whoever holds the iPhone: no Mac or
   simulator here has the model, so what it does can only be seen there (Francisco, 31 December 2026: "On the App, I'm not seeing the icon
   that denotes Apple Intelligence being used"). Kept on this iPhone and sent nowhere; there is no name in any of it, since none is ever
   given to a model.

     noting(what, sample)  for one thing asked for (a match's summary, or a figure of Trends): a function told of each answer (core/summary.js
                           writtenBy, core/reading.js insightBy), whose .silent says whether the last had no words in it at all. Of the
                           sample matches nothing is kept, here as anywhere
     counted(what, wrote)  that a summary was written, or wasn't; summariesWritten(): { wrote, of }, or null
     answersText(where)    all of it, to copy, under what it was asked on; or null with none */
import { previewInsight, previewScreen } from './preview';
import { fileStore } from './store';

const kept = fileStore('answers.json'); // { list: [{ at, what, by, took, text, why, problems }], tally: { wrote, of } }
const MOST = 16; // answers kept, the latest first
const LONG = 700; // characters of each

export function noting(what, sample = false) {
  const tell = ({ by, took, text, why, problems = [] }) => {
    tell.silent = !text;
    if (sample) return;
    const one = { at: new Date().toISOString(), what, by, took: took || 0, text: String(text || '').slice(0, LONG), why: why ? String(why).slice(0, LONG) : null, problems };
    try { const { list } = kept.read(); kept.write({ list: [one, ...(Array.isArray(list) ? list : [])].slice(0, MOST) }); } catch (e) { /* it is only a note */ }
  };
  tell.silent = false;
  return tell;
}

export const summariesWritten = () => { if (previewScreen) return previewInsight === 'apple' ? { wrote: 5, of: 5 } : null; const { tally } = kept.read(); return tally && tally.of ? { wrote: tally.wrote, of: tally.of } : null; };
export const counted = (wrote) => { const was = summariesWritten() || { wrote: 0, of: 0 }; kept.write({ tally: { wrote: was.wrote + (wrote ? 1 : 0), of: was.of + 1 } }); };

export function answersText(where) {
  const { list } = kept.read();
  if (previewScreen || !Array.isArray(list) || !list.length) return null;
  return [`The Tennis Umpire ${where}`, ...list.map((x) => [
    `${x.at} ${x.what}, ${x.by === 'server' ? 'the larger model' : 'on this iPhone'}, ${(x.took / 1000).toFixed(1)} s: ${!x.text ? 'no answer' : x.problems.length ? 'not used' : 'used'}`,
    x.text || null, x.why && !x.text ? x.why : null, ...x.problems.map((p) => `- ${p}`),
  ].filter(Boolean).join('\n'))].join('\n\n');
}
