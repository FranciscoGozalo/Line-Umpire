/* A match's report as a file (core/report.js), made on this iPhone by iOS itself and sent nowhere until it is shared. */
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { NAME } from './core/brand';
import { PAPER, PRINTED, reportOf } from './core/report';
import { previewPaper } from './preview';
import { beganAt, stampOf, wholeDayOf } from './when';

export const pagesOf = (match, paragraphs) => reportOf(match, { day: wholeDayOf(match.id), time: beganAt(match.id).time, paragraphs });

// → { uri }, its name the day's. Those made before it go, but for the last, which may still be being read.
export async function makeReport(match, paragraphs) {
  // the paper is A4, and its pages are laid out as iOS prints them (core/report.js PRINTED)
  const small = previewPaper === 'small'; // to compare on a simulator: the pages as they are, on a paper four fifths the size
  const html = reportOf(match, { day: wholeDayOf(match.id), time: beganAt(match.id).time, paragraphs, printed: !small });
  const { uri } = await Print.printToFileAsync({ html, width: small ? PAPER.w / PRINTED : PAPER.w, height: small ? PAPER.h / PRINTED : PAPER.h, margins: { top: 0, right: 0, bottom: 0, left: 0 } });
  const all = new Directory(Paths.cache, 'reports');
  if (!all.exists) all.create({ intermediates: true });
  const before = all.list().sort((a, b) => (a.name < b.name ? 1 : -1));
  for (const f of before.slice(1)) { try { f.delete(); } catch (e) { /* being read */ } }
  const dir = new Directory(all, String(Date.now()));
  dir.create();
  const file = new File(dir, `${NAME} ${stampOf(match.id).slice(0, 10)} Report.pdf`);
  new File(uri).move(file);
  return { uri: file.uri };
}
