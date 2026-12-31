/* A report as a file, of a match (core/report.js) or of several (core/overallreport.js), made on this iPhone by iOS itself and sent nowhere
   until it is shared. */
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { Platform } from 'react-native';
import { overallCoverOf, overallReportOf } from './core/overallreport';
import { PAPER, coverOf, reportOf } from './core/report';
import { matchFile, overallFile } from './core/sending';
import { beganAt, dayKey, dayOf, fileDay, daysOf, wholeDayOf } from './when';

// What it is made of, with its cover's choices: { look, ground, code }, and Coach's Notes: { notes } (core/report.js)
const told = (match, paragraphs, cover) => ({ day: wholeDayOf(match.id), time: beganAt(match.id).time, paragraphs, ...cover });
// Its cover by itself, to be looked at while its choices are made: nothing is made of it, and nothing kept.
export const coverPage = (match, cover) => coverOf(match, told(match, [], cover));

let last = null; // { html, uri }: the one made last, which is shared again as it is while nothing in it has changed

/* → { uri }, its name who played and the day (Francisco, 31 December 2026, as a chat shows a file by its name). It is made when it is shared (Francisco, 28 December 2026: "when clicked on share it should then
   become the full document"), never before. Those made before it go, but for the last, which may still be being read. */
export const makeReport = (match, paragraphs, cover) => made((printed) => reportOf(match, { ...told(match, paragraphs, cover), printed }), matchFile(match, fileDay(match.id)));

/* A report of several matches (core/overallreport.js), o being core/overall.js overallOf's: its cover by itself, and the whole of it as a file, named
   after whose it is, so that each player's can be told from the others'. */
const put = (o, cover) => { const [a, z] = [o.each[0], o.each[o.each.length - 1]].map((x) => x.match.id); return { day: daysOf(a, z), one: dayKey(a) === dayKey(z), when: (id) => ({ day: dayOf(id), time: beganAt(id).time }), ...cover }; };
// the day they were all played on, in words, or null where they were on several
export const dayWhole = (o) => { const { day, one } = put(o); return one ? day : null; };
export const overallCover = (o, cover) => overallCoverOf(o, put(o, cover));
export const makeOverall = (o, cover) => made((printed) => overallReportOf(o, { ...put(o, cover), printed }), overallFile(o, fileDay(o.each[0].match.id, o.each[o.each.length - 1].match.id)));

async function made(pages, title) {
  // a browser makes no file: its pages as they would be made, where whoever is checking the app there can read them (tools/walk.mjs)
  if (Platform.OS === 'web') { const html = pages(false); globalThis.umpireReport = html; return { uri: null, html }; }
  // the paper is A4, and its pages are laid out as iOS prints them (core/report.js PRINTED)
  const html = pages(true);
  if (last && last.html === html && new File(last.uri).exists) return { uri: last.uri };
  const { uri } = await Print.printToFileAsync({ html, width: PAPER.w, height: PAPER.h, margins: { top: 0, right: 0, bottom: 0, left: 0 } });
  const all = new Directory(Paths.cache, 'reports');
  if (!all.exists) all.create({ intermediates: true });
  const before = all.list().sort((a, b) => (a.name < b.name ? 1 : -1));
  for (const f of before.slice(1)) { try { f.delete(); } catch (e) { /* being read */ } }
  const dir = new Directory(all, String(Date.now()));
  dir.create();
  const file = new File(dir, `${title}.pdf`);
  new File(uri).move(file);
  last = { html, uri: file.uri };
  return { uri: file.uri };
}
