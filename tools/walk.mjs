/* Walks through the app as somebody would, in a browser, with an Apple Watch played by this script (modules/umpire/index.web.js):
   whatever the Watch says or doesn't, there is always a way on, and nothing is shown that isn't so (Francisco, 26 December
   2026: "every time I'm opening the app, I'm stuck on a match that doesn't exist").

     node tools/walk.mjs [--no-export] [--only <words>] [--dist <folder, exported before>]      (npm run walk)

   Each walk is a page of its own, all at once. It fails if one is stuck, or if a page of tools/preview.mjs has no way out. */
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { endMatch, give, startMatch, takeBack } from '../src/core/match.js';
import { STATES } from './preview.mjs';

const require = createRequire(import.meta.url);
const root = resolve(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const dist = args.includes('--dist') ? resolve(args[args.indexOf('--dist') + 1]) : join(root, 'dist');
const HOUR = 3600 * 1000;

if (!args.includes('--no-export') && !args.includes('--dist')) execSync('npx expo export --platform web --output-dir dist', { cwd: root, stdio: 'inherit' });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wav': 'audio/wav', '.json': 'application/json' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(dist, path === '/' ? 'index.html' : path);
  if (!file.startsWith(dist) || !existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, ok));
const at = `http://localhost:${server.address().port}/`;
const { chromium } = require('playwright');
const browser = await chromium.launch();

// Morag beats Sam by as many points as asked for, one every half a minute
const SETUP = { kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 0, format: { sets: 1 } };
function played(points, from) {
  let m = startMatch(SETUP, from);
  for (let i = 1; i <= points; i++) m = give(m, 0, [true, true], {}, from + i * 30000).match;
  return m;
}
const WON = 24; // points: six games to love

class Walk {
  constructor(page, name) { this.page = page; this.name = name; }
  async open(query = '') { await this.page.goto(at + query); await this.page.waitForFunction(() => document.querySelectorAll('[role=button]').length > 0); }
  now() { return this.page.evaluate(() => Date.now()); }
  // the Watch says how things stand
  async says(what) { const now = await this.now(); await this.page.evaluate((x) => window.umpireHeard(x), { by: 'watch', people: [], sentAt: now, ...what }); }
  async finished(match) { await this.page.evaluate((x) => window.umpireHeard(x), { by: 'watch', finished: match }); }
  told() { return this.page.evaluate(() => window.umpireTold); }
  async tap(label) { await this.page.getByRole('button', { name: label, exact: true }).last().click({ timeout: 4000 }); }
  async sees(what) {
    const it = typeof what === 'string' ? this.page.getByRole('header', { name: what, exact: true }).or(this.page.getByRole('heading', { name: what, exact: true })) : this.page.getByRole('button', { name: what.button, exact: true });
    try { await it.first().waitFor({ state: 'visible', timeout: 4000 }); } catch (e) { throw new Error(`doesn't show ${JSON.stringify(what)}, but: ${(await this.page.innerText('body')).replace(/\s+/g, ' ').slice(0, 160) || 'an empty page'}`); }
  }
  later(ms) { return this.page.clock.fastForward(ms); }
}
const BOARD = { button: 'Close the Scoreboard' };

const WALKS = {
  // the match that stayed for ever
  'the Watch has no match any more': async (w) => {
    await w.open();
    await w.says({ match: played(5, await w.now() - 200000) });
    await w.sees(BOARD);
    await w.says({});
    await w.sees('Morag v Sam');
    await w.tap('Back');
    await w.sees('New Match');
  },
  'a match ended on the scoreboard': async (w) => {
    await w.open();
    const match = played(5, await w.now() - 200000);
    await w.says({ match });
    await w.sees(BOARD);
    await w.tap('End Match');
    await w.tap('Cancel');
    await w.sees(BOARD);
    await w.tap('End Match');
    await w.tap('End Match');
    await w.sees('Morag v Sam');
    const { ended } = await w.told();
    if (!ended || ended.id !== match.id) throw new Error('the Watch isn’t told');
    // told again how it stood, as each time the app opens
    await w.says({ match });
    await w.tap('Back');
    await w.sees('New Match');
  },
  'a match ended on Playing Now, then played on': async (w) => {
    await w.open();
    const match = played(5, await w.now() - 200000);
    await w.says({ match });
    await w.sees(BOARD);
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
    await w.tap('End Match');
    await w.tap('End Match');
    await w.sees('New Match');
    await w.says({ match: give(match, 1, [true, true], {}, (await w.now()) + 5000).match });
    await w.sees(BOARD);
  },
  'a match nobody has scored in for hours': async (w) => {
    await w.open();
    await w.says({ match: played(5, await w.now() - 200000) });
    await w.sees(BOARD);
    await w.later(3 * HOUR + 1000);
    await w.sees('Morag v Sam');
  },
  'a match that ended before a word of it came': async (w) => {
    await w.open();
    await w.says({ match: played(0, await w.now() - 200000) });
    await w.sees(BOARD);
    await w.says({});
    await w.sees('New Match');
  },
  'its last point taken back while its page is open': async (w) => {
    await w.open();
    const won = played(WON, (await w.now()) - WON * 30000);
    await w.says({ match: won });
    await w.tap('Matches');
    await w.page.getByRole('button', { name: /Morag/ }).first().click();
    await w.sees('Morag won');
    await w.tap('Every Number');
    await w.sees('Every Number');
    await w.says({ match: takeBack(won, [true, true], (await w.now()) + 1000).match });
    await w.sees(BOARD);
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
  },
  'a match the Watch never begins': async (w) => {
    await w.open();
    await w.tap('Choose Players');
    await w.tap('Done');
    await w.tap('Start on Apple Watch');
    await w.sees({ button: 'Call the Match Off' });
    await w.later(13000);
    await w.page.getByText('Open Umpire on Apple Watch to begin.').waitFor({ timeout: 4000 });
    await w.later(10 * 60 * 1000);
    await w.sees('New Match');
    if ((await w.told()).start) throw new Error('the Watch is still asked for it');
  },
  'a match called off': async (w) => {
    await w.open();
    await w.tap('Choose Players');
    await w.tap('Done');
    await w.tap('Start on Apple Watch');
    await w.tap('Call the Match Off');
    await w.sees('New Match');
  },
  'another in play on the Watch, ended from here': async (w) => {
    await w.open();
    const other = played(5, (await w.now()) - 200000);
    await w.tap('Choose Players');
    await w.tap('Done');
    await w.tap('Start on Apple Watch');
    const { start } = await w.told();
    await w.says({ match: other, refused: start.id });
    await w.sees(BOARD);
    await w.tap('End Match');
    await w.tap('End Match');
    await w.says({ match: endMatch(other, await w.now()).match });
    await w.sees('Morag v Sam');
  },
  'a page that can’t be drawn': async (w) => {
    await w.open('?screen=nothing');
    await w.sees('Something Went Wrong');
    await w.tap('Try Again');
    await w.sees('Something Went Wrong');
    await w.tap('Go to New Match');
    await w.sees('New Match');
  },
  // every page there is has a button that leaves it
  'the way out of every page': async (w) => {
    const OUT = ['Back', 'Close', 'Cancel', 'Done', 'Close the Scoreboard', 'Call the Match Off'];
    const stuck = [];
    for (const [state, query] of STATES.filter(([, q]) => !/screen=new(&|$)/.test(q))) {
      await w.open(`?${query}`);
      const labels = await w.page.evaluate(() => [...document.querySelectorAll('[role=button]')].filter((b) => b.getAttribute('aria-disabled') !== 'true' && b.getBoundingClientRect().width).map((b) => b.getAttribute('aria-label') || b.textContent));
      if (!labels.some((l) => OUT.includes(l))) stuck.push(state);
    }
    if (stuck.length) throw new Error(`no way out of ${stuck.join(', ')}`);
  },
};

const asked = Object.entries(WALKS).filter(([name]) => !only || name.includes(only));
const results = await Promise.all(asked.map(async ([name, walk]) => {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.clock.install({ time: Date.now() });
  const wrong = [];
  page.on('pageerror', (e) => { if (!name.startsWith('a page that')) wrong.push(e.message); });
  try { await walk(new Walk(page, name)); } catch (e) { wrong.push(e.message.split('\n')[0]); }
  await context.close();
  console.log(`${wrong.length ? 'STUCK' : 'ok   '} ${name}${wrong.length ? `: ${wrong.join('; ')}` : ''}`);
  return !wrong.length;
}));
await browser.close();
server.close();
console.log(`${results.filter(Boolean).length} of ${results.length} walks`);
process.exitCode = results.every(Boolean) ? 0 : 1;
