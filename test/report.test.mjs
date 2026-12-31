/* A match's report (src/core/report.js): its cover's choices, its pills and its code. What is in it of the players is test/kept.test.mjs's. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { NAME, PROMISE } from '../src/core/brand.js';
import { pastMatches } from '../src/core/sample.js';
import { editMatch, formatWords, resultOf, winnerOf } from '../src/core/match.js';
import { COLOURS, contrast, lookOf } from '../src/core/looks.js';
import { sidesOf } from '../src/core/cover.js';
import { PAGE, across, pageInk } from '../src/core/paper.js';
import { coverColours, coverOf as coverAlone, PAPER, PRINTED, reportOf } from '../src/core/report.js';
import { statsOf } from '../src/core/stats.js';
import { codeOf } from '../src/qr.js';

const all = pastMatches();
const told = { day: 'Sun, Dec 20, 2026', time: '10:32 AM', paragraphs: ['A paragraph.'] };
const coverOf = (html) => html.slice(html.indexOf('<section class="page cover'), html.indexOf('</section>'));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const over = (ink, share, ground) => rgb(ink).map((v, i) => Math.round(v * share + rgb(ground)[i] * (1 - share)));

test('the cover says the match’s rules in pills, and the winner’s side alone is the winner', () => {
  for (const m of all) {
    const cover = coverOf(reportOf(m, told));
    const pills = [...cover.matchAll(/<em class="pill"[^>]*>([^<]+)<\/em>/g)].map((x) => x[1]);
    const rules = formatWords(m.setup.format).split(' · ').map((r) => r.charAt(0).toUpperCase() + r.slice(1));
    assert.deepEqual(pills.filter((p) => p !== 'Winner'), [m.setup.kind === 'doubles' ? 'Doubles' : 'Singles', ...rules]);
    // beside the name of the side that won, and nowhere else
    const sides = cover.split('<div class="side').slice(1, 3);
    assert.deepEqual(sides.map((s) => s.includes('>Winner<')), [0, 1].map((x) => winnerOf(m) === x));
  }
  // nobody has won a match that wasn't finished
  const unfinished = editMatch(all[0], { sets: resultOf(all[0]).sets.slice(0, 1).concat([[2, 3]]) });
  assert.equal(winnerOf(unfinished), null);
  assert.ok(!coverOf(reportOf(unfinished, told)).includes('>Winner<'));
});

test('a set put in is there with its score, a match tie-break too', () => {
  const at = resultOf(all[0]).sets;
  const put = editMatch(all[0], { sets: [at[0], [at[0][1], at[0][0]], [10, 7]], final: 'tiebreak' });
  const html = reportOf(put, told);
  assert.match(html, /Match tie-break/);
  assert.match(html, /10–7/);
  assert.ok(!html.includes('0–0'), 'its score is what was put in');
});

test('a break of serve is marked among the games, once for each there was', () => {
  for (const m of all) {
    const breaks = statsOf(m).list.filter((g) => !g.tiebreak && !g.unseen && g.server !== g.side).length;
    assert.equal(reportOf(m, told).split('<em class="pill">Break</em>').length - 1, breaks);
  }
});

test('every game has a line of its own, with its points and its time, and each set and the match have theirs', () => {
  for (const m of all) {
    const stats = statsOf(m);
    const html = reportOf(m, told);
    const games = [...html.matchAll(/<div class="game[^"]*" style="height:(\d+)px"><b>([^<]+)<\/b><span>(.*?)<\/span><i>([^<]*)<\/i><i>([^<]*)<\/i><\/div>/g)];
    assert.equal(games.length, stats.list.length);
    stats.list.forEach((g, i) => {
      const [, , , , points, took] = games[i];
      const n = g.points[0] + g.points[1];
      assert.deepEqual([points, took], g.unseen ? ['', ''] : [`${n} points`, `${Math.floor(g.seconds / 60)}:${String(g.seconds % 60).padStart(2, '0')}`]);
    });
    const sets = [...html.matchAll(/<h3 class="set"><b>[^<]+<\/b><span>([^<]+)<\/span><i>([^<]*)<\/i><i>([^<]*)<\/i><\/h3>/g)];
    assert.deepEqual(sets.map((s) => s[1]), resultOf(m).sets.map((s) => s.join('–')));
    if (!stats.unseen) {
      assert.equal(sets.reduce((n, s) => n + parseInt(s[2], 10), 0), stats.played);
      // the times add up as they are read: the games to their set, and the sets to the match
      const secondsOf = (t) => t.split(':').reduce((n, x) => n * 60 + Number(x), 0);
      assert.equal(sets.reduce((n, s) => n + secondsOf(s[3]), 0), games.reduce((n, g) => n + secondsOf(g[5]), 0));
      assert.ok(sets.every((s) => /^(\d:)?\d{1,2}:\d\d$/.test(s[3])), sets.map((s) => s[3]).join(' '));
    }
    assert.match(html, new RegExp(`Every game<span>${stats.list.length} games · ${stats.unseen ? '' : `${stats.played} points · `}`));
    // the score after it on one line, a match tie-break's four figures too (real iOS broke 12–10 in two, 31 December 2026)
    const room = Number(html.match(/\.game b\{flex:none;width:(\d+)px;[^}]*white-space:nowrap\}/)[1]);
    assert.ok(games.every((g) => across(g[1], 11.5) * 1.06 <= room), games.map((g) => g[1]).join(' '));
    // and no two of its parts go by one name
    const heads = [...html.matchAll(/<h2[^>]*>([^<]+)/g)].map((x) => x[1]);
    assert.equal(new Set(heads).size, heads.length, heads.join(', '));
  }
});

test('under the app’s name on the cover is what it is, as its website says it', () => {
  assert.ok(coverOf(reportOf(all[0], told)).includes(`${NAME}<span>${PROMISE}</span>`));
  assert.ok(readFileSync(new URL('../web/shared/chrome.js', import.meta.url), 'utf8').includes(`promise: '${PROMISE}'`));
});

test('the code is on the cover only where it is given, on white, with room around it', () => {
  const qrcode = createRequire(import.meta.url)('qrcode-generator');
  const code = qrcode(0, 'M');
  code.addData('https://the-tennis-umpire.netlify.app/m/q0Zt5xSg4yPq3hT8mVb2Lw');
  code.make();
  const n = code.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  const plain = reportOf(all[0], told);
  assert.ok(!plain.includes('class="scan"') && !/Scan to see/.test(plain));
  const coded = coverOf(reportOf(all[0], { ...told, code: { n, d } }));
  assert.ok(coded.includes('Scan to see the match'));
  // three squares of white on every side of it, as a code needs to be read
  assert.ok(coded.includes(`viewBox="-3 -3 ${n + 6} ${n + 6}"`) && coded.includes(`width="${n + 6}" height="${n + 6}" rx="2.4" fill="#fff"`));
  assert.ok(coded.includes(`<path d="${d}"`));
  // and the rest of the report is the same with it or without
  assert.equal(reportOf(all[0], { ...told, code: { n, d } }).split('</section>').slice(1).join(), plain.split('</section>').slice(1).join());
});

test('every colour’s cover holds its words: the small white ones, your side’s name and the winner’s pill', () => {
  const looks = [...COLOURS.filter((c) => c.id !== 'any').map((c) => lookOf(c.id)), ...Array.from({ length: 24 }, (_, i) => lookOf('any', i * 15))];
  for (const look of looks) {
    const c = coverColours(look);
    for (const ground of [c.top, c.foot]) {
      assert.ok(contrast(over('#FFFFFF', 0.7, ground), ground) >= 4.5, `${look.id} ${look.accent}: the small words on ${ground}`);
      assert.ok(contrast(c.accent, ground) >= 3, `${look.id} ${look.accent}: the name on ${ground}`); // large words
      // a rule's pill: white on a sixth of white over the ground
      assert.ok(contrast('#FFFFFF', over('#FFFFFF', 0.16, ground)) >= 4.5, `${look.id}: a pill on ${ground}`);
    }
    // a set or a match lost is fainter: large figures, still read
    for (const ground of [c.top, c.foot]) assert.ok(contrast(over('#FFFFFF', 0.62, ground), ground) >= 3, `${look.id}: a lost set on ${ground}`);
    assert.ok(contrast(c.on, c.accent) >= 4.5, `${look.id} ${look.accent}: the winner’s pill`);
  }
  // lime's is the app's own green, as it was
  assert.deepEqual(coverColours(lookOf('lime')), { accent: '#D7F24A', top: '#255A45', foot: '#1A4331', on: '#17382A' });
  assert.deepEqual(coverColours(null), coverColours(lookOf('lime')));
  const sky = coverOf(reportOf(all[0], { ...told, look: lookOf('sky') }));
  assert.ok(sky.includes(`linear-gradient(${coverColours(lookOf('sky')).top},${coverColours(lookOf('sky')).foot})`) && sky.includes(`color:${lookOf('sky').accent}`) && !sky.includes('#D7F24A'));
});

test('a cover’s names are as large as their line holds, a long one on two, and whole whatever they are', () => {
  const c = coverColours(null);
  const sizeOf = (html) => Number(html.match(/<b style="font-size:(\d+)px/)[1]);
  const three = [['2', '6', '12'], ['6', '4', '10']];
  assert.ok(sizeOf(sidesOf(['Morag', 'Sam'], { c, figures: three, winner: 0 })) > 38);
  const long = sidesOf(['Bartholomew Featherstonehaugh', 'Sam'], { c, figures: three, winner: 0 });
  assert.ok(long.includes('>Bartholomew<br>Featherstonehaugh<em class="pill"') && sizeOf(long) >= 24, `${sizeOf(long)}`);
  // two names that are short enough stay on one line each, and a pair has one under the other
  assert.ok(!sidesOf(['Ana M.', 'Ben T.'], { c, figures: three, winner: 1 }).includes('<br>'));
  assert.equal(sidesOf(['Morag & Ewan', 'Priya & Callum'], { c, figures: [['1'], ['0']] }).split('<br>').length, 3);
  // and nothing in a name is ever markup
  assert.ok(!sidesOf(['<i>Ana', 'Ben'], { c, figures: [[], []] }).includes('<i>Ana'));
  // the most it holds keeps clear of the figures, as its letters measure
  for (const names of [['Wilhelmina Papadimitriou', 'Maximiliana Oyelaran-Whitcombe'], ['Bartholomew Featherstonehaugh & Maximiliana Oyelaran-Whitcombe', 'Konstantinos Montgomery & Wilhelmina Papadimitriou'], ['MMMMMMMMMMMM', 'WWWWWWWWWWWWWWWW']]) {
    const html = sidesOf(names, { c, figures: three, winner: 1 });
    const size = sizeOf(html);
    const figures = Number(html.match(/class="figures" style="font-size:(\d+)px/)[1]);
    for (const line of [...html.matchAll(/<b style[^>]*>([^]*?)(?:<em|<\/b>)/g)].flatMap((x) => x[1].split('<br>'))) assert.ok(across(line.replace(/&amp;/g, '&'), size) <= 479 - 4 * figures * 0.6 - 36, `${line} at ${size}`);
  }
});

test('on a photograph the cover has no lines of its own, and is a picture on paper either way', () => {
  const ground = 'data:image/jpeg;base64,AAAA';
  const html = reportOf(all[0], { ...told, ground, look: lookOf('rose') });
  const cover = coverOf(html);
  assert.ok(cover.startsWith('<section class="page cover photo"') && cover.includes(`<img class="ground" src="${ground}" alt="">`) && !cover.includes('class="seam"'));
  assert.ok(!coverOf(reportOf(all[0], told)).includes('<img') && coverOf(reportOf(all[0], told)).includes('class="seam"'));
  // who made it, when it was played and its code stand on the paper, under the picture: a printer that can't reach the edge of a sheet loses nothing
  for (const c of [cover, coverOf(reportOf(all[0], told))]) {
    const under = c.slice(c.indexOf('<div class="under">'));
    assert.ok(under.includes(NAME) && under.includes(told.day) && !c.slice(0, c.indexOf('<div class="under">')).includes(NAME));
  }
  // a light that fades to nothing is printed by iOS as a disc on black: the cover has none, only lines
  assert.ok(!/radial-gradient|rgba\([^)]*,\s*0\)/.test(reportOf(all[0], told)));
});

test('for iOS to print, the pages are laid out a quarter larger, and are the same pages', () => {
  const [plain, printed] = [reportOf(all[0], told), reportOf(all[0], { ...told, printed: true })];
  assert.equal(PRINTED, 1.25);
  assert.ok(printed.includes(`html{zoom:${PRINTED}}`) && printed.includes(`@page{size:${PAPER.w * PRINTED}px ${PAPER.h * PRINTED}px;margin:0}`));
  assert.ok(!plain.includes('zoom:') && plain.includes(`@page{size:${PAPER.w}px ${PAPER.h}px;margin:0}`));
  assert.equal(printed.slice(printed.indexOf('<body>')), plain.slice(plain.indexOf('<body>')));
});

test('a link’s code is drawn a run at a time, and is square for square the code', () => {
  const qrcode = createRequire(import.meta.url)('qrcode-generator');
  for (const address of ['https://the-tennis-umpire.netlify.app/m/q0Zt5xSg4yPq3hT8mVb2Lw', 'https://the-tennis-umpire.netlify.app/m/A', `https://the-tennis-umpire.netlify.app/m/${'x'.repeat(60)}`]) {
    const code = qrcode(0, 'M');
    code.addData(address);
    code.make();
    const { n, d } = codeOf(address);
    assert.equal(n, code.getModuleCount());
    const dark = Array.from({ length: n }, () => new Array(n).fill(false));
    for (const [, x, y, run] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < Number(run); i++) { assert.equal(dark[y][Number(x) + i], false); dark[y][Number(x) + i] = true; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) assert.equal(dark[y][x], code.isDark(y, x), `${x},${y}`);
    // nothing in it but those runs
    assert.equal(d.replace(/M\d+ \d+h\d+v1h-\d+z/g, ''), '');
  }
});

test('the cover by itself is the report’s own first page, letter for letter, and nothing after it', () => {
  const sky = lookOf('sky');
  const code = { ...codeOf('https://the-tennis-umpire.netlify.app/m/abc'), address: 'https://the-tennis-umpire.netlify.app/m/abc' };
  for (const m of all) {
    for (const cover of [{}, { look: sky }, { look: sky, ground: 'data:image/jpeg;base64,AAAA', code }]) {
      const alone = coverAlone(m, { day: told.day, time: told.time, ...cover });
      // one page, the cover, and it is the one the whole report opens on
      assert.equal(alone.split('<section class="page').length - 1, 1);
      assert.equal(coverOf(alone), coverOf(reportOf(m, { ...told, ...cover })));
      assert.equal(coverOf(alone), coverOf(reportOf(m, { ...told, ...cover, printed: true })));
      // nothing written of the match is in it, so it waits for nobody to write
      assert.ok(!alone.includes('class="say"') && !alone.includes('<h2>'));
      // it stands still: no zooming, nothing to scroll to, and whatever shows past its foot is its own paper
      assert.match(alone, /<meta name="viewport" content="width=595,user-scalable=no">/);
      assert.ok(alone.includes(`html,body{height:100%;overflow:hidden;background:${PAGE}}`));
      assert.ok(!alone.includes('zoom:'));
    }
  }
  // the whole report is laid out as before: its own viewport, and no style of the cover's
  const whole = reportOf(all[0], told);
  assert.match(whole, /<meta name="viewport" content="width=595">/);
  assert.ok(!whole.includes('html,body{height:100%;overflow:hidden'));
});


test('the pages wear the cover’s colour: Lime’s is the app’s green as it was, and every colour’s small words read', () => {
  assert.deepEqual(pageInk(null), { own: '#24744F', deep: '#1F5A3D', pill: '#E3F0DC', tile: '#F1F3EC', wash: '#EDF4E6' });
  assert.deepEqual(pageInk(lookOf('lime')), pageInk(null));
  const looks = [...COLOURS.filter((c) => c.id !== 'any').map((c) => lookOf(c.id)), ...Array.from({ length: 36 }, (_, i) => lookOf('any', i * 10))];
  for (const look of looks) {
    const k = pageInk(look);
    for (const [ink, on] of [[k.own, '#FDFDFB'], [k.own, k.tile], ['#FFFFFF', k.own], [k.deep, k.pill], [k.deep, k.wash], ['#0F1512', k.wash], ['#5F6963', k.tile]]) assert.ok(contrast(ink, on) >= 4.5, `${look.id} ${look.accent}: ${ink} on ${on} is ${contrast(ink, on).toFixed(2)}`);
  }
  const html = reportOf(pastMatches()[0], { look: lookOf('coral') });
  assert.ok(html.includes(`--own:${pageInk(lookOf('coral')).own}`));
  assert.doesNotMatch(html, /#24744F|#1F5A3D|#E3F0DC/, 'none of Lime’s left behind');
});
