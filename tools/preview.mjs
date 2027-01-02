/* Photographs every screen at every shape, in a browser, with made-up matches (src/preview.web.js).

     node tools/preview.mjs [--out <folder>] [--no-export] [--only <words>] [--scheme light|dark] [--scale 2] [--text 2] [--contrast] [--who full]

   It exports the app for the web, serves dist/, and with Playwright's Chromium opens each state below at each shape,
   with the safe areas that shape has (--only: names, a comma between them; --shape: one shape). It writes one PNG a state and a contact sheet (sheet.html), says which words are
   wider or taller than their room, and fails if the page logged a warning or an error. */
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const root = resolve(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const out = resolve(arg('--out') || join(root, 'preview-out'));
const only = arg('--only');
const shapes = arg('--shape');
const scale = Number(arg('--scale')) || 1;
const scheme = arg('--scheme') === 'dark' ? 'dark' : 'light';
const looks = [arg('--text') && `text=${arg('--text')}`, args.includes('--contrast') && 'contrast=1', arg('--who') && `who=${arg('--who')}`].filter(Boolean).map((x) => `&${x}`).join(''); // Larger Text's scale, Increase Contrast
const dist = join(root, 'dist');

// points, and the safe areas each really has: top, right, bottom, left
export const SHAPES = [
  ['iphone-upright', 393, 852, [59, 0, 34, 0]], ['iphone-sideways', 852, 393, [0, 59, 21, 59]],
  ['duo-closed-upright', 466, 678, [0, 84, 34, 0]], ['duo-closed-sideways', 678, 466, [0, 84, 21, 0]],
  ['duo-open-upright', 669, 951, [84, 0, 34, 0]], ['duo-open-sideways', 951, 669, [0, 84, 21, 0]],
];
// What iOS draws over a Duo's page, where it was measured (src/ui/shape.js STATUS): island, time, ring; each { x, y, w, h }.
const STATUS_ON = {
  'duo-closed-upright': [[399.5, 28.5, 37, 115], [398, 170, 40, 13], [395, 192, 46, 50]],
  'duo-open-sideways': [[884.5, 26.5, 37, 79], [882, 132.5, 41, 13], [880, 155, 46, 50]],
  'duo-open-upright': [[579, 28.5, 67, 39], [473.5, 42, 42, 13], [523, 26, 46, 46]],
};
const drawStatus = (boxes) => { for (const [i, [x, y, w, h]] of boxes.entries()) { const d = document.createElement('div'); d.style.cssText = `position:fixed;z-index:9;pointer-events:none;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${i === 1 ? 3 : 23}px;${i === 2 ? 'border:4px solid #888;box-sizing:border-box' : `background:${i ? '#888' : '#000'}`}`; document.body.append(d); } };

export const STATES = [
  // the app's first screen, and the steps of making an account: over it, and from Your Account
  ['welcome', 'screen=welcome'], ['welcome-trouble', 'screen=welcome&account=trouble'], ['join', 'screen=join&pane=name'], ['join-terms', 'screen=join&pane=terms'], ['join-passkey', 'screen=join&pane=passkey'], ['join-trouble', 'screen=join&pane=passkey&account=trouble'],
  ['home-named', 'screen=home&past=0&account=1'],
  // the patches won: the bag, one of each kind, one shared, and a new one on its match's page (the last of them, as it was before, a row)
  ['achievements', 'screen=achievements&past=patches'], ['achievements-none', 'screen=achievements&past=trend'], ['achievements-all', 'screen=achievements&past=patchall'], ['achievements-rose', 'screen=achievements&past=patchall&bag=rose'],
  ['patch', 'screen=patch&past=patches&about=escape'], ['patch-not', 'screen=patch&past=patches&about=giant'], ['patch-fun', 'screen=patch&past=patches&about=doughnut'], ['patch-many', 'screen=patch&past=patchall&about=untouched'],
  ['patch-given', 'screen=patch&past=patches&about=pride'], ['patch-given-on', 'screen=patch&past=patches&about=pride&given=1'], ['achievements-given', 'screen=achievements&past=patchall&given=1'], ['sharepatch-given', 'screen=sharepatch&past=patches&about=pride&given=1&shape=story'], ['sharepatch-given-post', 'screen=sharepatch&past=patches&about=pride&given=1&shape=post'], ['sharepatch-given-sticker', 'screen=sharepatch&past=patches&about=pride&given=1&shape=sticker'],
  ['sharepatch', 'screen=sharepatch&past=patches&about=love&shape=story'], ['sharepatch-post', 'screen=sharepatch&past=patches&about=clean&shape=post&bag=coral'], ['sharepatch-sticker', 'screen=sharepatch&past=patches&about=love&shape=sticker'], ['sharepatch-giant', 'screen=sharepatch&past=patchall&about=giant&shape=story'], ['sharepatch-smash', 'screen=sharepatch&past=patchall&about=smash&shape=post&who=full&names=full'], ['sharepatch-many', 'screen=sharepatch&past=patchall&about=ten&shape=post'], ['sharepatch-doubles', 'screen=sharepatch&past=patches&about=love&shape=story&who=full&names=full'],
  // the whole bag shared: with something of everything, and full
  ['sharebag', 'screen=sharepatch&past=patches&about=bag&given=1&shape=story'], ['sharebag-post', 'screen=sharepatch&past=patches&about=bag&given=1&shape=post'], ['sharebag-all', 'screen=sharepatch&past=patchall&about=bag&given=1&shape=story&bag=coral'],
  // and as a video: what it starts on, while it is made and once it is
  ['sharebag-video', 'screen=sharepatch&past=patches&about=bag&given=1&shape=story&as=video'], ['sharebag-making', 'screen=sharepatch&past=patches&about=bag&given=1&shape=story&as=video&making=film'], ['sharebag-made', 'screen=sharepatch&past=patches&about=bag&given=1&shape=story&as=video&made=1'],
  ['sharepatch-video', 'screen=sharepatch&past=patches&about=love&shape=story&as=video&bag=sky&track=1'],
  ['match-seen', 'screen=match&seen=1'], ['match-patch', 'screen=match&past=patches'], ['match-patches', 'screen=match&past=patches&seen=1'], ['home-patches', 'screen=home&past=patches'],
  ['home', 'screen=home'], ['home-new', 'screen=home&past=0'], ['home-restore', 'screen=home&past=0&cloud=34'],
  ['who-empty', 'screen=new&names=0&kind=singles'], ['who', 'screen=new&about=10'], ['who-first', 'screen=new&names=0&past=0'], ['who-singles', 'screen=new&names=again'], ['who-long', 'screen=new&names=long'], ['who-group', 'screen=new&about=10&broker=1'], ['who-group-new', 'screen=new&names=0&past=0&broker=2'], ['who-group-long', 'screen=new&names=long&broker=long'], ['who-choose', 'screen=new&broker=0&menu=group'], ['who-trouble', 'screen=new&past=0&names=0&broker=unknown'],
  ['rules', 'screen=new&step=1'], ['rules-one', 'screen=new&step=1&length=one'], ['rules-tiebreak', 'screen=new&step=1&length=tiebreak'], ['rules-court', 'screen=new&step=1&length=pro&until=5&menu=court'], ['rules-court-set', 'screen=new&step=1&until=5'],
  // a warm-up, and how long it is, which opens under it; and as long as one can be, on its clock
  ['rules-warm', 'screen=new&step=1&warm=5'], ['rules-warm-long', 'screen=new&step=1&length=one&warm=20&until=5'], ['warm-long', 'screen=board&match=warm&warm=20'],
  // made longer and shorter as it runs; and with a Watch app from before it could be, which has only when it ends
  ['warm-added', 'screen=board&match=warm&added=12'], ['warm-shorter', 'screen=board&match=warm&warm=8&added=-3'], ['warm-old', 'screen=board&match=warm&arm=none'],
  ['warm', 'screen=board&match=warm'], ['warm-time', 'screen=board&match=warmed&speaker=JBL%20Flip%206'], ['first', 'screen=board&match=first'], ['first-speaker', 'screen=board&match=first&speaker=Bose%20SoundLink%20Flex&hearing=speaker'], ['first-doubles', 'screen=board&match=first2'], ['first-coin', 'screen=board&match=first&menu=coin&won=1'], ['first-coin-pair', 'screen=board&match=first2&menu=coin&won=0'], ['ready', 'screen=board&match=ready'], ['ready-pair', 'screen=board&match=pair'],
  ['rules-singles', 'screen=new&step=1&names=again'],
  // Raised Arm among the rules: on, where the Watch can't watch for one, and with a Watch app from before it
  ['rules-arm', 'screen=new&step=1&arm=1&twist=1'], ['rules-arm-only', 'screen=new&step=1&arm=1&twist=none'], ['rules-arm-cant', 'screen=new&step=1&arm=cant'], ['rules-arm-none', 'screen=new&step=1&arm=none'],
  // a match's rules as it is played: as they are, changed, and with what can't be had any more; one that is over played on, longer, and as it was stopped
  ['change', 'screen=rules&match=deuce&about=live'], ['change-arm', 'screen=rules&match=doubles&about=live&arm=1&twist=1&until=5&menu=deciding'], ['change-not', 'screen=rules&match=deuce&about=live&menu=one'],
  ['playon', 'screen=rules&match=short'], ['playon-not', 'screen=rules&match=short&menu=one'], ['playon-stopped', 'screen=rules&match=stopped'], ['match-short', 'screen=match&match=short'], ['match-short-end', 'screen=match&match=short&end=1'],
  ['board-playon', 'screen=board&match=none&start=on&past=short'],
  ['players', 'screen=players'], ['players-none', 'screen=players&past=0'], ['players-add', 'screen=players&menu=add'], ['board-pro', 'screen=board&match=pro'], ['board-alone', 'screen=board&match=alone'], ['playing-warm', 'screen=home&match=warm'], ['playing-pro', 'screen=home&match=pro'], ['board-speaker', 'screen=board&match=play&speaker=JBL%20Flip%206'],
  ['playing', 'screen=home&match=play'], ['playing-unnamed', 'screen=home&match=unnamed'], ['playing-end', 'screen=home&match=play&menu=end'], ['board', 'screen=board&match=play'], ['board-end', 'screen=board&match=begun&menu=end'], ['board-called', 'screen=board&match=called'], ['board-advantage', 'screen=board&match=deuce'],
  ['board-doubles', 'screen=board&match=doubles'], ['board-long', 'screen=board&match=long'], ['board-tiebreak', 'screen=board&match=tiebreak'], ['board-third', 'screen=board&match=third'],
  ['board-rest', 'screen=board&match=rest'], ['board-sudden', 'screen=board&match=sudden'], ['board-waiting', 'screen=board&start=1'], ['board-away', 'screen=board&start=away'],
  ['board-unnamed', 'screen=board&match=unnamed'], ['board-over', 'screen=board&match=over'],
  // Trends (screens/Trends.js): fourteen matches of somebody getting better, the first three of them alone, a year without a Watch, and each closer look
  ['trends', 'screen=trends&past=trend'], ['trends-apple', 'screen=trends&past=trend&insight=apple'], ['trends-writing', 'screen=trends&past=trend&insight=writing'], ['trends-few', 'screen=trends&past=few'], ['trends-none', 'screen=trends&past=0'], ['trends-year', 'screen=trends&past=year'], ['trends-doubles', 'screen=trends&past=trend&about=doubles'], ['trends-one', 'screen=trends&past=0'],
  ['trend-serve', 'screen=trend&past=trend&about=serve:all'], ['trend-return', 'screen=trend&past=trend&about=return:all'], ['trend-match', 'screen=trend&past=trend&about=match:all'], ['trend-effort', 'screen=trend&past=trend&about=effort:all'],
  ['trend-serve-few', 'screen=trend&past=few&about=serve:all'], ['trend-serve-doubles', 'screen=trend&past=trend&about=serve:doubles'], ['trend-match-year', 'screen=trend&past=year&about=match:all'], ['matches-trend', 'screen=matches&past=trend'],
  // and what a figure or a chart there means (screens/Insight.js), each of them
  ...['points', 'firstIn', 'onFirst', 'onSecond', 'faults', 'held', 'ret', 'breaks', 'saved', 'deuce', 'gap', 'heart', 'tiebreaks', 'deciders', 'fault', 'ace', 'broken', 'broke', 'long', 'courtServe', 'courtRet', 'pair', 'sets', 'clock', 'lengths', 'thirds', 'big', 'work', 'recovery'].map((k) => [`insight-${k}`, `screen=insight&past=trend&about=${k}:all:trends`]),
  ['insight-few', 'screen=insight&past=few&about=firstIn:all:trends'], ['insight-apple', 'screen=insight&past=trend&about=firstIn:all:trends&insight=apple'], ['insight-writing', 'screen=insight&past=trend&about=firstIn:all:trends&insight=writing'], ['insight-doubles', 'screen=insight&past=trend&about=saved:doubles'],
  ['matches', 'screen=matches'], ['records', 'screen=records&about=all'], ['matches-year', 'screen=matches&past=year'], ['year', 'screen=year&past=year'], ['year-reel', 'screen=year&past=year&pane=reel&colour=sky'], ['year-initials', 'screen=year&past=year&initials=1&colour=rose'], ['year-made', 'screen=year&past=year&pane=reel&made=1'], ['year-few', 'screen=year'], ['edit', 'screen=edit'], ['report', 'screen=report'], ['report-initials', 'screen=report&about=1&initials=1'], ['report-cover', 'screen=report&colour=sky&cover=net&account=linked'], ['report-linked', 'screen=report&account=linked'], ['report-in', 'screen=report&account=in&colour=coral'], ['report-written', 'screen=report&summary=apple'], ['report-shared', 'screen=report&summary=apple&make=1&colour=rose'], ['match-written', 'screen=match&summary=apple'], ['reel-making', 'screen=reel&making=film'], ['reel-making-song', 'screen=reel&making=song&colour=sky'], ['year-making', 'screen=year&past=year&pane=reel&making=film&colour=amber'], ['picture-initials', 'screen=picture&about=1&initials=1'], ['reel-initials', 'screen=reel&about=1&initials=1'], ['edit-doubles', 'screen=edit&about=1'], ['edit-set', 'screen=edit&about=3'], ['home-sample', 'screen=home&sample=1'], ['matches-sample', 'screen=matches&sample=1'], ['players-sample', 'screen=players&sample=1'], ['trends-sample', 'screen=trends&sample=1'], ['settings-sample', 'screen=settings&sample=1&end=1'], ['match-sample', 'screen=match&sample=1'], ['report-sample', 'screen=report&sample=1&end=1'], ['matches-none', 'screen=matches&past=0'], ['match', 'screen=match'], ['match-doubles', 'screen=match&about=1'],
  ['match-unnamed', 'screen=match&about=3'], ['numbers', 'screen=numbers'], ['numbers-doubles', 'screen=numbers&about=1'], ['numbers-unnamed', 'screen=numbers&about=3'], ['reel', 'screen=reel'], ['reel-story-apple', 'screen=reel&pane=story&apple=ready&keys=1'], ['reel-story-limit', 'screen=reel&pane=story&apple=limit'], ['reel-story-unwritten', 'screen=reel&pane=story&apple=ask'], ['reel-apple', 'screen=reel&apple=ready&story=1'], ['reel-plain', 'screen=reel&photo=plain&colour=coral'], ['reel-floodlights', 'screen=reel&photo=floodlights&colour=sky'], ['reel-grass', 'screen=reel&photo=grass'], ['reel-doubles', 'screen=reel&about=1'],
  ['picture', 'screen=picture'], ['picture-doubles', 'screen=picture&about=1'], ['picture-sky', 'screen=picture&about=2&colour=sky'],
  ['picture-post', 'screen=picture&shape=post'], ['picture-story', 'screen=picture&about=1&shape=story'], ['picture-full', 'screen=picture&about=1&shape=post&names=full'], ['picture-full-singles', 'screen=picture&shape=post&names=full'], ['picture-full-story', 'screen=picture&shape=story&names=full'],
  // a report of several matches: chosen from History and from a player's page, a day together, and matches of different people
  ['choose', 'screen=choose&past=day'], ['choose-player', 'screen=choose&past=day&about=Priya'], ['report-notes', 'screen=report&notes=apple'], ['report-notes-writing', 'screen=report&notes=writing'], ['overall', 'screen=overall&past=day'], ['overall-sky', 'screen=overall&past=day&colour=sky&cover=net'], ['overall-shared', 'screen=overall&past=day&make=1'], ['matches-day', 'screen=matches&past=day'], ['report-theirs', 'screen=report&past=day'],
  // seasons (screens/Seasons.js): the pages that follow one, one with nothing in it yet, all of them, one of them, and the next
  ['season-home', 'screen=home&past=trend&seasons=1'], ['season-home-fresh', 'screen=home&past=trend&seasons=fresh'], ['season-trends', 'screen=trends&past=trend&seasons=1'], ['season-trends-menu', 'screen=trends&past=trend&seasons=3&menu=season'], ['season-trends-fresh', 'screen=trends&past=trend&seasons=fresh'],
  ['season-players', 'screen=players&past=trend&seasons=1'], ['season-player', 'screen=player&past=trend&seasons=1'], ['season-matches', 'screen=matches&past=trend&seasons=1'], ['season-matches-fresh', 'screen=matches&past=trend&seasons=fresh'], ['season-records', 'screen=records&about=all&past=trend&seasons=1'],
  ['archived', 'screen=archived&past=trend&archived=3'], ['archived-row', 'screen=matches&past=trend&archived=3'], ['archived-all', 'screen=matches&past=trend&archived=all'], ['archived-match', 'screen=match&past=trend&archived=1&about=archived'],
  ['seasons-none', 'screen=seasons&past=trend'], ['seasons', 'screen=seasons&past=trend&seasons=3'], ['season', 'screen=season&past=trend&seasons=1'], ['season-first', 'screen=season&past=trend&seasons=1&about=s0'], ['season-new', 'screen=newseason&past=trend'], ['season-next', 'screen=newseason&past=trend&seasons=3'],
  ['player', 'screen=player'], ['player-edit', 'screen=player&menu=edit'], ['player-once', 'screen=player&about=Priya'], ['settings', 'screen=settings'], ['settings-in', 'screen=settings&keys=1&broker=1&account=1&cloud=kept'], ['settings-restore', 'screen=settings&cloud=12'], ['settings-foot', 'screen=settings&keys=1&broker=1&end=1'], ['connect-elevenlabs', 'screen=connect&about=elevenlabs'], ['connect-keys', 'screen=connect&about=elevenlabs&keys=1'], ['connect-broker', 'screen=connect&about=broker'], ['connect-in', 'screen=connect&about=broker&broker=1'], ['connect-ended', 'screen=connect&about=broker&broker=ended'], ['account', 'screen=account'], ['account-in', 'screen=account&account=1'], ['account-trouble', 'screen=account&account=trouble'], ['link', 'screen=link&account=1'], ['link-on', 'screen=link&account=linked'], ['link-out', 'screen=link'], ['link-live', 'screen=link&account=1&match=play&about=live'], ['settings-latest', 'screen=settings&keys=1&update=latest'], ['settings-written', 'screen=settings&keys=1&update=latest&insight=apple&end=1'], ['settings-ready', 'screen=settings&keys=1&update=ready'], ['settings-offline', 'screen=settings&update=offline'], ['settings-hearing', 'screen=settings&hearing=umpire&broker=1'], ['match-unmeasured', 'screen=match&body=0'], ['names', 'screen=names&keys=1'], ['names-hearing', 'screen=names&keys=1&named=Morag,Sam,Priya&hearing=Sam'], ['names-said', 'screen=names&keys=1&named=Morag,Sam,Priya&hearing=Priya&said=Priya:Pree-ya'], ['names-none', 'screen=names&past=0'], ['reel-keys', 'screen=reel&keys=1'], ['reel-narrator', 'screen=reel&pane=narrator&style=dry&colour=amber'], ['reel-narrator-keys', 'screen=reel&pane=narrator&keys=1&style=live&colour=rose'], ['reel-story', 'screen=reel&pane=story'], ['reel-story-told', 'screen=reel&pane=story&apple=ready&story=1&about=1'], ['reel-claude', 'screen=reel&keys=1&story=1'], ['reel-music', 'screen=reel&pane=music&colour=mint'], ['reel-music-keys', 'screen=reel&pane=music&keys=1&music=lofi&colour=rose'], ['reel-hearing', 'screen=reel&pane=music&keys=1&music=own&hearing=own'], ['reel-music-genres', 'screen=reel&pane=music&keys=1&music=lofi&end=430'], ['reel-music-foot', 'screen=reel&pane=music&keys=1&music=dancerock&end=1'], ['reel-music-unset', 'screen=reel&pane=music&end=1'], ['reel-any', 'screen=reel&colour=any&style=wild&keys=1&music=clay'], ['reel-place', 'screen=reel&pane=place'], ['reel-place-out', 'screen=reel&pane=place&place=partlyCloudy,9,14'], ['reel-place-in', 'screen=reel&pane=place&place=in'], ['reel-weather', 'screen=reel&place=drizzle,9,22'], ['reel-made', 'screen=reel&made=1&keys=1&colour=sky'], ['playing-first', 'screen=home&match=first'], ['playing-begun', 'screen=home&match=begun'],
];

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!args.includes('--no-export')) execSync('npx expo export --platform web', { cwd: root, stdio: 'inherit' });
  mkdirSync(out, { recursive: true });
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wav': 'audio/wav', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = join(dist, path === '/' ? 'index.html' : path);
    if (!file.startsWith(dist) || !existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, ok));
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const wrong = [];
  const cards = [];
  for (const [shape, width, height, inset] of SHAPES) {
    if (shapes && !shapes.split(',').includes(shape)) continue;
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: scheme });
    // three pages at a time: most of the wait is for what moves to come to rest
    const todo = STATES.filter(([state]) => !only || only.split(',').some((x) => `${state}--${shape}`.includes(x)));
    const take = async () => { for (let next = todo.shift(); next; next = todo.shift()) await picture(...next); };
    const picture = async (state, query) => {
      const name = `${state}--${shape}`;
      const page = await context.newPage();
      page.on('console', (m) => { if (['warning', 'error'].includes(m.type())) wrong.push(`${name}: ${m.text().slice(0, 200)}`); });
      page.on('pageerror', (e) => wrong.push(`${name}: ${e.message}`));
      await page.goto(`http://localhost:${server.address().port}/?${query}${looks}&inset=${inset.join(',')}`);
      // a reel's opening has arrived by then
      await page.waitForTimeout(state.startsWith('reel') ? 3500 : query.includes('menu=coin') ? 2300 : query.includes('menu=') ? 900 : /screen=(report|overall)\b/.test(query) ? 800 : 300); // a report: once its cover's page is drawn in its frame
      // a report whose cover stands on a photograph is there once the studio has drawn it
      // the tennis bag, once it has been drawn (src/ui/Studio.web.js)
      await page.waitForFunction(() => !document.querySelector('iframe[data-bag]:not([data-drawn])'), null, { timeout: 15000 }).catch(() => wrong.push(`${name}: the bag was never drawn`));
      if (/screen=(report|overall)\b/.test(query) && /cover=(?!plain)/.test(query)) await page.waitForFunction(() => { const f = document.querySelector('iframe[title="Report"]'); return !!f && f.srcdoc.includes('class="ground"'); }, null, { timeout: 15000 }).then(() => page.waitForTimeout(600)).catch(() => {});
      const cut = await page.evaluate(() => {
        const found = [];
        // wider than its room, or more lines than it is given
        const spills = (el, only) => {
          if (el.scrollWidth > el.clientWidth + 1) return true;
          const { whiteSpace, webkitLineClamp } = getComputedStyle(el);
          if (Number(webkitLineClamp) > 1) return el.scrollHeight > el.clientHeight + 1;
          if (!only || !whiteSpace.includes('nowrap')) return false;
          const range = document.createRange(); range.selectNodeContents(el);
          return range.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.2;
        };
        // made smaller until it fits, as iOS does, and no smaller than iOS would (src/ui/kit.js marks what may be, in a preview of Larger Text)
        const fits = (el, only) => {
          const least = Number(el.dataset.least) || 1;
          const all = [el, ...el.querySelectorAll('*')].map((x) => [x, parseFloat(getComputedStyle(x).fontSize)]);
          for (let by = 0.98; by > least - 0.01; by -= 0.02) {
            for (const [x, size] of all) x.style.fontSize = `${size * Math.max(by, least)}px`;
            if (!spills(el, only)) return true;
          }
          return false;
        };
        for (const el of document.querySelectorAll('div, span')) {
          // words, or a line of words with others inside it, as a set's score is
          if (!el.childNodes.length || !el.textContent.trim() || !([...el.childNodes].every((n) => n.nodeType === 3) || getComputedStyle(el).textOverflow === 'ellipsis')) continue;
          const r = el.getBoundingClientRect();
          if (!r.width) continue;
          // out of sight, as a row's Delete is until it is swiped
          let up = el.parentElement;
          while (up) { const u = up.getBoundingClientRect(); if (getComputedStyle(up).overflowX === 'hidden' && (r.left >= u.right || r.right <= u.left)) break; up = up.parentElement; }
          if (up) continue;
          // its words' own width where iOS would put an ellipsis, a part of a point over included
          const only = getComputedStyle(el).textOverflow === 'ellipsis';
          const over = spills(el, only) && !fits(el, only);
          if (over) found.push(`"${el.textContent}" is cut`);
          else if (r.right > innerWidth + 1 || r.left < -1) found.push(`"${el.textContent}" leaves the screen`);
        }
        return found;
      });
      for (const c of cut) wrong.push(`${name}: ${c}`);
      if (STATUS_ON[shape]) await page.evaluate(drawStatus, STATUS_ON[shape]);
      await page.screenshot({ path: join(out, `${name}.png`) });
      cards.push(`<figure><img src="${name}.png" width="${Math.round(width / 2)}"><figcaption>${name}</figcaption></figure>`);
      await page.close();
    };
    await Promise.all([take(), take(), take()]);
    await context.close();
  }
  await browser.close();
  server.close();
  cards.sort();
  writeFileSync(join(out, 'sheet.html'), `<style>body{font:12px sans-serif;background:#999;display:flex;flex-wrap:wrap;gap:12px}figure{margin:0}</style>${cards.join('')}`);
  for (const w of wrong) console.log(w);
  console.log(`${cards.length} pictures in ${out}, ${wrong.length} to look at`);
  process.exitCode = wrong.length ? 1 : 0;
}
