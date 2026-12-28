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
