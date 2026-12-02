/* Photographs every screen at every shape, in a browser, with the stand-in camera.

     node tools/preview.mjs [--out <folder>] [--no-export] [--only <screen or shape>] [--plain] [--scale 2]
                            [--duo-bottom <points>] [--scheme light|dark] [--dist <folder>]

   It exports the app for the web (npx expo export --platform web), serves dist/, and with Playwright's Chromium opens
   each state (src/preview.web.js lists what the address can ask for) at each shape below, with the shape's real safe
   areas set through the browser. Each picture is tinted where the system draws (the Dynamic Island's band, the Duo's
   column, the Home indicator) unless --plain, so anything of ours under it shows. It writes one PNG a state, a
   contact sheet a shape (sheet-<shape>.html) and index.html, and fails if the page logged a warning or an error.
   --duo-bottom gives the closed Duo on its side another bottom safe area than the one measured (see SHAPES).
   --scheme is the iPhone's appearance, light (the default, as an iPhone comes) or dark: the pages that aren't the
   camera's follow it (src/ui/theme.js), as prefers-color-scheme tells the browser. --dist photographs another export
   (with --no-export: an earlier build kept to compare with). A state may be photographed scrolled to its end
   (STATES' fourth field, 'end'). */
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
const plain = args.includes('--plain');
// pictures a person will look at are sharper at 2 (--scale 2); 1 is enough for checking
const scale = Number(arg('--scale')) || 1;
const scheme = arg('--scheme') === 'dark' ? 'dark' : 'light';
const dist = resolve(arg('--dist') || join(root, 'dist'));

/* Points, with the safe areas each really has. The closed Duo's on its side are measured from Francisco's screenshot
   of Aim on the device (29 November 2026, 2034 by 1398 pixels at 3 to a point): the panel ran from 121 to 641 points
   across and ended 432 down, and the layout of the day kept 12 points inside the safe areas, which makes them 109 on
   the side with the system's pill, 25 on the other and 34 at the foot. */
const duoBottom = Number(arg('--duo-bottom')) || 34;
export const SHAPES = [
  { id: 'iphone-upright', name: 'iPhone, upright', w: 393, h: 852, top: 59, bottom: 34 },
  { id: 'iphone-sideways', name: 'iPhone, on its side', w: 852, h: 393, left: 59, right: 59, bottom: 21 },
  { id: 'duo-closed-upright', name: 'iPhone Duo closed, upright', w: 466, h: 678, right: 84, bottom: 34 },
  { id: 'duo-closed-sideways', name: 'iPhone Duo closed, on its side', w: 678, h: 466, left: 25, right: 109, bottom: duoBottom },
  { id: 'duo-closed-sideways-left', name: 'iPhone Duo closed, on its other side', w: 678, h: 466, left: 109, right: 25, bottom: duoBottom },
  { id: 'duo-open-upright', name: 'iPhone Duo open, upright', w: 669, h: 951, top: 84, bottom: 34 },
  { id: 'duo-open-sideways', name: 'iPhone Duo open, on its side', w: 951, h: 669, right: 84, bottom: 21 },
];

const JBL = 'speaker=JBL+Flip+6';
export const STATES = [
  ['home', 'screen=home'],
  ['home-marked-back-wide', 'screen=home&cal=1&camera=backWide&lines=doubles&voice=0'],
  ['speaker', 'screen=speaker'],
  ['speaker-connected', `screen=speaker&${JBL}`],
  ['aim', 'screen=aim&roll=3'],
  ['aim-level-recording', 'screen=aim&roll=0.4&recording=1&camera=back'],
  ['aim-aiming', 'screen=aim&roll=0.6&find=aiming'],
  ['aim-searching', 'screen=aim&roll=0.6&find=searching'],
  ['aim-found', 'screen=aim&roll=0.6&find=found'],
  // the phone 2.2 m up the fence: the net hides the far baseline (guide.js farBaseline)
  ['aim-found-far', 'screen=aim&roll=0.6&find=found&height=2.2'],
  ['aim-not-found', 'screen=aim&roll=0.6&find=lost'],
  ['mark', 'screen=mark'],
  ['mark-dragging', 'screen=mark&drag=0'],
  ['mark-found', 'screen=mark&phase=result'],
  ['mark-found-far', 'screen=mark&phase=result&height=2.2'],
  ['mark-marks-only', 'screen=mark&phase=result&crossings=0'],
  ['mark-failed', 'screen=mark&phase=result&marks=off'],
  ['checks', `screen=checks&${JBL}&mount=solid`],
  ['checks-warnings', 'screen=checks&cal=marks&mount=moved&battery=22&heat=serious'],
  ['checks-far', `screen=checks&${JBL}&mount=solid&height=2.2`],
  // the same two scrolled to their end, where the phone is and how close its calls should be
  ['checks-end', `screen=checks&${JBL}&mount=solid`, null, 'end'],
  ['checks-far-end', `screen=checks&${JBL}&mount=solid&height=2.2`, null, 'end'],
  ['calling', `screen=calling&calls=8&${JBL}`],
  ['calling-out', 'screen=calling&calls=8&last=out'],
  ['calling-in', 'screen=calling&calls=3&last=in'],
  ['calling-close', 'screen=calling&calls=8&last=close'],
  // a serve long of its box: "Fault"
  ['calling-fault', 'screen=calling&calls=8&last=fault'],
  ['calling-remembered', 'screen=calling&remembered=1'],
  ['calling-seeing', 'screen=calling&calls=2&seeing=1'],
  ['calling-paused', 'screen=calling&calls=8&paused=1'],
  ['clips', 'screen=clips&clips=4'],
  ['demo', 'screen=demo'],
  ['clips-none', 'screen=clips&clips=0'],
  ['note', 'screen=speaker&note=Test+clip+saved.+Find+it+under+Test+Clips+on+the+first+screen.'],
  // keeping the score: the Match page, Calling with a match, the ElevenLabs Key page
  ['home-match', 'screen=home&match=play&cal=1'],
  ['match', 'screen=match'],
  ['match-filled', 'screen=match&match=setup&results=1'],
  ['match-doubles', 'screen=match&match=setup-doubles'],
  ['match-in-play', 'screen=match&match=play'],
  ['match-over', 'screen=match&match=over&results=1'],
  ['calling-match', `screen=calling&calls=8&match=play&${JBL}`],
  ['calling-match-out', 'screen=calling&calls=8&last=out&match=play'],
  ['calling-match-fault', 'screen=calling&calls=8&last=fault&match=play'],
  ['calling-match-doubles', 'screen=calling&calls=3&match=doubles'],
  ['calling-match-long', 'screen=calling&calls=5&match=long&recording=1'],
  ['calling-match-over', 'screen=calling&calls=8&match=over'],
  ['calling-match-paused', 'screen=calling&calls=8&match=play&paused=1'],
  ['key', 'screen=key&key=none'],
  ['key-added', 'screen=key&key=ready'],
  ['key-refused', 'screen=key&key=refused'],
  // an upright window whose camera picture is on its side all the same (should iOS not turn the screen)
  ['aim-picture-sideways', 'screen=aim&roll=1.5&picture=landscape', 'upright'],
  // looking back, the first screen of an iPhone Duo that is open (there, 'home' above is this with nothing kept yet)
  ['review', 'screen=home&sessions=4&call=12', 'open'],
  ['review-out', 'screen=home&sessions=4&show=out', 'open'],
  ['review-fault', 'screen=home&sessions=4&call=22', 'open'],
  ['review-close', 'screen=home&sessions=4&session=1&show=close&call=30', 'open'],
  ['review-doubles', 'screen=home&sessions=4&session=2&call=31', 'open'],
  ['review-long', 'screen=home&sessions=4&session=3&call=127', 'open'],
  ['review-many', 'screen=home&sessions=9', 'open'],
  ['review-nothing-judged', 'screen=home&sessions=4&session=1&quiet=1', 'open'],
  ['review-larger-text', 'screen=home&sessions=4&call=12&larger=1', 'open'],
  ['review-none', 'screen=home&sessions=0', 'open'],
  ['review-set-up', 'screen=home&sessions=4&setup=1&cal=1', 'open'],
  // deleting a session there: a row swiped open, and the question asked from the session's trash
  ['review-swiped', 'screen=home&sessions=4&swiped=2', 'open'],
  ['review-ask', 'screen=home&sessions=4&call=12&ask=1', 'open'],
  // looking back everywhere else: the sessions, then one session's page (Sessions on the first screen opens it)
  ['sessions', 'screen=review&sessions=4', 'closed'],
  ['sessions-none', 'screen=review&sessions=0', 'closed'],
  ['session', 'screen=review&sessions=4&session=0&call=12', 'closed'],
  ['session-fault', 'screen=review&sessions=4&session=0&call=28', 'closed'],
  ['session-close', 'screen=review&sessions=4&session=1&show=close&call=30', 'closed'],
  // deleting a session: a row swiped open, a row swiped all the way with its question, and the question from the
  // session's own page; under Test Clips, the same question of a session's calls
  ['sessions-swiped', 'screen=review&sessions=4&swiped=1', 'closed'],
  ['sessions-ask', 'screen=review&sessions=4&swiped=0&ask=1', 'closed'],
  ['session-ask', 'screen=review&sessions=4&session=0&call=12&ask=1', 'closed'],
  ['clips-ask', 'screen=clips&clips=4&ask=1'],
  // one call from above, at every shape: out, in, too close to call, and a call from an older file (no way in, no
  // doubt kept), then one opened from Calling while it calls
  ['call-out', 'screen=review&sessions=4&session=0&call=12&view=1'],
  ['call-in', 'screen=review&sessions=4&session=0&call=5&view=1'],
  ['call-close', 'screen=review&sessions=4&session=0&call=7&view=1'],
  ['call-old-file', 'screen=review&sessions=4&session=3&call=2&view=1'],
  // serves from above: a fault long of the near box, one over the far box's centre line, one whose box wasn't known
  ['call-fault', 'screen=review&sessions=4&session=0&call=22&view=1'],
  ['call-fault-centre', 'screen=review&sessions=4&session=0&call=28&view=1'],
  ['call-serve-either', 'screen=review&sessions=4&session=0&call=40&view=1'],
  ['calling-fault-call', 'screen=calling&calls=8&last=fault&view=1'],
  ['calling-call', 'screen=calling&calls=8&last=out&view=1'],
  // both at once: a match being called, and one of its calls opened from above over it
  ['calling-match-call', 'screen=calling&calls=8&last=out&match=play&view=1'],
  // the live link: sharing from the first screen and from Calling, the second phone following (as Safari shows the
  // link, and in the app), and Follow Another Phone
  ['share', 'screen=home&share=on'],
  ['share-starting', 'screen=home&share=starting'],
  ['share-failed', 'screen=home&share=failed'],
  ['home-sharing', 'screen=home&shared=on'],
  ['calling-share', 'screen=calling&calls=8&share=on'],
  ['calling-sharing', 'screen=calling&calls=8&last=out&shared=on'],
  ['calling-match-sharing', 'screen=calling&calls=8&match=play&shared=offline'],
  ['viewer', 'screen=viewer&live=match'],
  // Let there: just taken on the fence ("Let. Second service."), and waiting while a rally is on
  ['viewer-let', 'screen=viewer&live=let'],
  ['viewer-rally', 'screen=viewer&live=rally'],
  ['viewer-call', 'screen=viewer&live=match&view=28'],
  ['viewer-no-match', 'screen=viewer&live=calls&lines=doubles'],
  ['viewer-waiting', 'screen=viewer&live=waiting'],
  ['viewer-stale', 'screen=viewer&live=stale'],
  ['viewer-refused', 'screen=viewer&live=refused'],
  ['viewer-calling-stopped', 'screen=viewer&live=quiet'],
  ['viewer-stopped', 'screen=viewer&live=stopped'],
  ['viewer-ended', 'screen=viewer&live=gone'],
  ['viewer-in-app', 'screen=viewer&live=match&app=1'],
  ['follow', 'screen=follow'],
  ['follow-link', 'screen=follow&link=https%3A%2F%2Fline-umpire.netlify.app%2Fl%2Fq3Vx9TfL2mWk8Rb0YcJ7sNhA'],
  ['follow-not-a-link', 'screen=follow&link=hello'],
  // the site's own front page (line-umpire.netlify.app), as its build shows it at the root
  ['site', 'screen=site'],
  // Neural Ball Finder, on a build with the ball network (0.3.0): the first screen with it off and on; Calling with it
  // confirming the calls (with a match too, where the badge says so), still loading, and failed to start (the calm
  // line); and the sessions called with it
  ['home-neural-off', 'screen=home&net=off'],
  ['home-neural', 'screen=home&net=on&cal=1'],
  ['calling-neural', `screen=calling&calls=8&net=on&${JBL}`],
  ['calling-neural-match', 'screen=calling&calls=8&match=play&net=on'],
  ['calling-neural-loading', 'screen=calling&calls=8&net=loading'],
  ['calling-neural-failed', 'screen=calling&calls=8&net=failed'],
  ['review-neural', 'screen=home&sessions=4&call=12&net=on', 'open'],
  ['sessions-neural', 'screen=review&sessions=4&net=on', 'closed'],
  ['session-neural', 'screen=review&sessions=4&session=0&call=12&net=on', 'closed'],
];

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css' };

function serve(dir) {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = join(dir, path);
    if (!file.startsWith(dir) || !existsSync(file) || path.endsWith('/')) file = join(dir, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

// tint where the system draws, so our own things under it are plain to see
function tint({ top = 0, left = 0, bottom = 0, right = 0 }) {
  const bands = [];
  const css = 'position:fixed;pointer-events:none;z-index:99999;background:repeating-linear-gradient(45deg,rgba(255,60,160,.20) 0 6px,rgba(255,60,160,.07) 6px 12px);';
  if (top) bands.push(`${css}top:0;left:0;right:0;height:${top}px`);
  if (bottom) bands.push(`${css}bottom:0;left:0;right:0;height:${bottom}px`);
  if (left) bands.push(`${css}top:0;bottom:0;left:0;width:${left}px`);
  if (right) bands.push(`${css}top:0;bottom:0;right:0;width:${right}px`);
  for (const b of bands) { const d = document.createElement('div'); d.style.cssText = b; document.body.appendChild(d); }
}

async function main() {
  if (!args.includes('--no-export')) execSync('npx expo export --platform web', { cwd: root, stdio: 'inherit' });
  mkdirSync(out, { recursive: true });
  const server = await serve(dist);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const problems = [];
  const made = [];

  for (const shape of SHAPES) {
    if (only && !shape.id.includes(only) && !STATES.some(([id]) => id.includes(only))) continue;
    const upright = shape.h > shape.w;
    const context = await browser.newContext({ viewport: { width: shape.w, height: shape.h }, deviceScaleFactor: scale, reducedMotion: 'reduce', colorScheme: scheme });
    const shots = [];
    for (const [id, query, when, how] of STATES) {
      if (when === 'upright' && !upright) continue;
      if (when === 'open' && Math.min(shape.w, shape.h) < 600) continue;
      if (when === 'closed' && Math.min(shape.w, shape.h) >= 600) continue;
      if (only && !shape.id.includes(only) && !id.includes(only)) continue;
      const page = await context.newPage();
      page.on('console', (m) => { if (['warning', 'error'].includes(m.type())) problems.push(`${shape.id} ${id}: ${m.text()}`); });
      page.on('pageerror', (e) => problems.push(`${shape.id} ${id}: ${e.message}`));
      const insets = { top: shape.top || 0, left: shape.left || 0, bottom: shape.bottom || 0, right: shape.right || 0 };
      await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets });
      await page.goto(`${base}?${query}`);
      await page.waitForTimeout(id.startsWith('demo') ? 4600 : id.startsWith('mark') ? 900 : 600);
      // a state photographed scrolled to its end: every list that scrolls, as far down as it goes
      if (how === 'end') {
        await page.evaluate(() => {
          for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = e.scrollHeight;
        });
        await page.waitForTimeout(300);
      }
      if (!plain) await page.evaluate(tint, insets);
      const file = `${shape.id}--${id}.png`;
      await page.screenshot({ path: join(out, file) });
      await page.close();
      shots.push({ id, file });
    }
    await context.close();
    if (!shots.length) continue;
    const cells = shots.map((s) => `<figure><img src="${s.file}" width="${shape.w}" height="${shape.h}"><figcaption>${s.id}</figcaption></figure>`).join('\n');
    const html = `<!doctype html><meta charset="utf-8"><title>${shape.name}</title>
<style>body{background:#2a2a2e;color:#eee;font:14px system-ui;margin:24px}h1{font-size:20px}main{display:flex;flex-wrap:wrap;gap:24px}figure{margin:0}img{display:block;border-radius:6px;box-shadow:0 0 0 1px #555}figcaption{margin-top:6px;color:#bbb}</style>
<h1>${shape.name} · ${shape.w} × ${shape.h} · ${scheme}</h1><p>Striped pink: where the system draws (nothing of ours belongs there).</p><main>
${cells}
</main>`;
    writeFileSync(join(out, `sheet-${shape.id}.html`), html);
    made.push(shape);
    console.log(`${shape.id}: ${shots.length} pictures`);
  }

  if (!only) {
    writeFileSync(join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Line Umpire: every screen at every shape</title>
<style>body{background:#2a2a2e;color:#eee;font:16px system-ui;margin:24px}a{color:#7fd6ff}</style>
<h1>Line Umpire: every screen at every shape</h1><ul>
${made.map((s) => `<li><a href="sheet-${s.id}.html">${s.name}</a> · ${s.w} × ${s.h}</li>`).join('\n')}
</ul>`);
  }
  await browser.close();
  server.close();
  if (problems.length) {
    console.error(`\nThe page logged ${problems.length} warnings or errors:`);
    for (const p of [...new Set(problems)].slice(0, 40)) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(`Pictures and contact sheets are in ${out}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
