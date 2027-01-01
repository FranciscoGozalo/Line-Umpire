/* Share is a match's reel, its picture and its report, side by side (Francisco, 27 December 2026: "Share should mean real, sticker, report
   (see how tennis broker handles it)"), and a picture has three shapes, a sticker the first of them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statsOf } from '../src/core/stats.js';
import { pastMatches, playedOut } from '../src/core/sample.js';
import { namedFor } from '../src/core/naming.js';
import { SHAPES, pictureOf, saidOf, shapeOf } from '../src/core/picture.js';
import { drawPicture } from '../studio/picture.js';
import { crossing, wordsOn } from './support/page.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const LONG = [['Maximiliano Augusto Ferreira Carvalho', 'Bartholomew Fitzgerald Abercrombie'], ['Alexandrina Margarida Oliveira Castelo', 'Wilhelmina Constance Ravensworth']];
const matches = () => [
  ...pastMatches(),
  ...[{ sets: 1, games: 0 }, { sets: 1, games: 8 }, { sets: 3, games: 4 }, { sets: 5, games: 6 }].map((format, i) => playedOut({ at: '2026-12-20T10:30:00.000Z', players: LONG, seed: 60 + i, format, final: 'tiebreak', order: '00' })),
  playedOut({ at: '2026-12-21T10:30:00.000Z', players: [[LONG[0][0]], [LONG[1][0]]], seed: 71, final: 'set', order: '0' }),
];

test('a picture is a sticker, a post or a story, and a sticker comes first', () => {
  assert.deepEqual(SHAPES.map((s) => [s.id, s.tall]), [['sticker', 680], ['post', 1350], ['story', 1920]]);
  assert.equal(shapeOf(undefined).id, 'sticker');
  assert.equal(shapeOf('nonsense').id, 'sticker');
  assert.equal(shapeOf('story').tall, 1920);
  for (const s of SHAPES) assert.ok(s.title && /\.$/.test(s.about) && !/\bnight\b/i.test(s.about), s.id);
  const [m] = pastMatches();
  // a picture nobody chose a shape for is the post it always was
  assert.equal(pictureOf(m, statsOf(m), { day: 'Sun, Dec 20' }).shape, 'post');
  assert.equal(pictureOf(m, statsOf(m), { day: 'Sun, Dec 20' }).tall, 1350);
});

test('each shape is drawn as tall as it says, with no words crossing, however long the names', () => {
  const before = [globalThis.document, globalThis.Path2D];
  globalThis.document = { createElement: () => wordsOn().canvas };
  globalThis.Path2D = class {};
  const page = wordsOn();
  try {
    for (const match of matches()) {
      for (const style of ['initial', 'full', 'initials']) {
        const shown = namedFor(match, style);
        for (const { id, tall } of SHAPES) {
          const picture = pictureOf(shown, statsOf(match), { day: 'Sun, Dec 20', shape: id });
          page.take();
          drawPicture(page.canvas, picture);
          const words = page.take();
          assert.equal(page.canvas.height, tall, id);
          assert.equal(page.canvas.width, 1080);
          assert.deepEqual(crossing(words).map(([a, b]) => `${id} ${style}: ${a.text} × ${b.text}`), []);
          // nothing off its edges
          for (const w of words) assert.ok(w.x >= 60 && w.x + w.w <= 1080 - 60 && w.y >= 0 && w.y + w.h <= tall, `${id} ${style}: “${w.text}” at ${Math.round(w.x)}, ${Math.round(w.y)}, ${Math.round(w.w)} wide`);
          // a sticker is the scoreboard alone: who, the sets and how it ended, never the tale or the figures
          const all = words.map((w) => w.text).join(' | ');
          assert.equal(all.includes(picture.figures[1].line), id !== 'sticker', `${id}: ${all}`);
          assert.ok(all.includes(picture.title), `${id}: ${all}`);
          assert.equal(/Points won/.test(saidOf(picture)), id !== 'sticker');
        }
      }
    }
  } finally { [globalThis.document, globalThis.Path2D] = before; }
});

test('the three things a match is shared as stand on each one’s page, and the match’s page has one way to them', () => {
  const shared = read('src/ui/shared.js');
  assert.match(shared, /KINDS = \[\['reel', 'Reel'\], \['picture', 'Picture'\], \['report', 'Report'\]\]/);
  for (const [screen, kind] of [['Reel', 'reel'], ['Picture', 'picture'], ['Report', 'report']]) {
    const page = read(`src/screens/${screen}.js`);
    assert.ok(page.includes(`useKinds('${kind}', go, match.id`), screen);
    assert.ok(page.includes('{kinds.above}') && page.includes('{kinds.first}'), `${screen} shows them in both layouts`);
  }
  const match = read('src/screens/Match.js');
  assert.ok(match.includes('<Go title="Share" icon={ShareIcon} onPress={() => go(kindChosen(), id)} />'));
  // no second way to any of the three from there
  assert.ok(!/go\('(reel|picture|report)'/.test(match));
  // the page that takes another's place does so with nothing moving
  assert.match(read('src/App.js'), /const go = \(to, id = null, instead = false, still = false\)/);
});

test('a reel or a picture can be saved to Photos from the share sheet', () => {
  // iOS leaves Save Video and Save Image out of the share sheet of an app that doesn't say why it adds to Photos
  const { NSPhotoLibraryAddUsageDescription: why } = JSON.parse(read('app.json')).expo.ios.infoPlist;
  assert.ok(why && /^Umpire .*\.$/.test(why) && why.length < 120, why);
});

/* Francisco, 28 December 2026: "Bug report is not shareable. Its rendering a pdf straight away before options are even chosen… At
   most it should show the cover only and when clicked on share it should then become the full document". */
test('a report’s page shows the cover and makes the report only when it is shared, one match’s and several matches’ alike', () => {
  const making = read('src/ui/covering.js');
  for (const [file, cover, make, paged] of [['src/screens/Report.js', 'coverPage(shown, cover)', 'makeReport(shown, paragraphs, { ...cover, notes: coach.notes, apple: !!apple })', /\[side, names, covering\.of, [^\]]*JSON\.stringify\(paragraphs\), coach\.of\]\.join\('\|'\)/], ['src/screens/Overall.js', 'overallCover(o, cover)', 'makeOverall(o, { ...cover, notes: coach.notes, paragraphs: told.paragraphs })', /\[who\.name, names, covering\.of, [^\]]*\]\.join\('\|'\)/]]) {
    const report = read(file);
    // the cover alone, as a still picture of the report's own first page
    assert.ok(report.includes(cover), file);
    assert.match(report, /<Leaf html=\{page\}/);
    assert.ok(!report.includes('pagesOf') && !report.includes("ui/pages'"), 'no view of every page');
    // made in one place, behind Share Report, and by what it is made of in so many words: never by which copy of anything this is
    assert.ok(report.includes(`useMaking(() => ${make}, `), file);
    assert.equal(report.split(`${make.split('(')[0]}(`).length - 1, 1);
    assert.match(report, paged);
  }
  assert.match(making, /<Cover html=\{html\}/);
  const effect = making.slice(making.indexOf('if (!sharing || waits) return undefined;'), making.indexOf('return { sharing, failed'));
  assert.ok(effect.includes('make()') && effect.includes('Share.share({ url: uri })'));
  assert.match(effect, /\}, \[sharing, waits, of\]\);/);
  assert.match(making, /const \[sharing, setSharing\] = useState\(previewMake\)/);
  assert.match(making, /<Go title=\{!sharing \? 'Share Report' : notes \? [^}]*\}[^}]*\}[^}]*'Making the Report…'\} icon=\{ShareIcon\} disabled=\{sharing\} onPress=\{share\} \/>/);
  // a report that couldn't be made says so, with a way on
  assert.ok(making.includes('The report couldn’t be made.') && making.includes('<Go title="Try Again" onPress={share} />'));
  // the cover is a picture: it takes no touch, so the page under it scrolls, and it runs no script
  for (const file of ['src/ui/cover.js']) {
    const cover = read(file);
    assert.ok(cover.includes("pointerEvents: 'none'") || cover.includes('pointerEvents="none"'));
    assert.ok(cover.includes('javaScriptEnabled={false}') && cover.includes('scrollEnabled={false}'));
  }
  assert.ok(read('src/ui/cover.web.js').includes('title="Report"'));
});

test('a summary that was kept is the same words from one reading to the next', () => {
  const summary = read('src/summary.js');
  // the one kept is read afresh each time it is asked for: what is shown of it goes by what it says
  assert.match(summary, /const said = here \? JSON\.stringify\(here\.paragraphs\) : null;/);
  assert.match(summary, /const shown = useMemo\(\(\) => \(here \? shownIn\(here\.paragraphs, match\) : own\), \[said, own, match\]\);/);
});

/* Francisco, 28 December 2026: "On sharing reel, renove the generating ball bouncing animation, leave the mute rendering of the
   pages on mute as it was originally." */
test('a reel being made shows its own pages, and nothing is drawn over them', () => {
  for (const file of ['src/screens/Reel.js', 'src/screens/Year.js']) {
    const screen = read(file);
    assert.ok(!screen.includes('<Making') && !screen.includes("ui/making'"), `${file}: nothing drawn over the reel`);
    assert.ok(!screen.includes('reelGround') && !screen.includes('core/rally'));
    assert.match(screen, /<Studio (key=\{as\} )?ref=\{studio\}/);
  }
});

