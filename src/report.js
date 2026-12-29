/* A match's report as a file (core/report.js), made on this iPhone by iOS itself and sent nowhere until it is shared. */
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { Platform } from 'react-native';
import { NAME } from './core/brand';
import { PAPER, coverOf, reportOf } from './core/report';
import { beganAt, stampOf, wholeDayOf } from './when';

// What it is made of, with its cover's choices: { look, ground, code } (core/report.js)
const told = (match, paragraphs, cover) => ({ day: wholeDayOf(match.id), time: beganAt(match.id).time, paragraphs, ...cover });
export const pagesOf = (match, paragraphs, cover) => reportOf(match, told(match, paragraphs, cover));
// Its cover by itself, to be looked at while its choices are made: nothing is made of it, and nothing kept.
export const coverPage = (match, cover) => coverOf(match, told(match, [], cover));

let last = null; // { html, uri }: the one made last, which is shared again as it is while nothing in it has changed

/* → { uri }, its name the day's. It is made when it is shared (Francisco, 28 December 2026: "when clicked on share it should then
   become the full document"), never before. Those made before it go, but for the last, which may still be being read. */
export async function makeReport(match, paragraphs, cover) {
  // a browser makes no file: its pages as they would be made, where whoever is checking the app there can read them (tools/walk.mjs)
  if (Platform.OS === 'web') { const html = pagesOf(match, paragraphs, cover); globalThis.umpireReport = html; return { uri: null, html }; }
  // the paper is A4, and its pages are laid out as iOS prints them (core/report.js PRINTED)
  const html = reportOf(match, { ...told(match, paragraphs, cover), printed: true });
  if (last && last.html === html && new File(last.uri).exists) return { uri: last.uri };
  const { uri } = await Print.printToFileAsync({ html, width: PAPER.w, height: PAPER.h, margins: { top: 0, right: 0, bottom: 0, left: 0 } });
  const all = new Directory(Paths.cache, 'reports');
  if (!all.exists) all.create({ intermediates: true });
  const before = all.list().sort((a, b) => (a.name < b.name ? 1 : -1));
  for (const f of before.slice(1)) { try { f.delete(); } catch (e) { /* being read */ } }
  const dir = new Directory(all, String(Date.now()));
  dir.create();
  const file = new File(dir, `${NAME} ${stampOf(match.id).slice(0, 10)} Report.pdf`);
  new File(uri).move(file);
  last = { html, uri: file.uri };
  return { uri: file.uri };
}
