/* The app in a page of the browser with its clock held, for pictures and films of it as it is in use (pictures.mjs, films.mjs): at iPhone's
   points and safe areas, with nothing of it moving until the clock is moved on. And iPhone at the court: the app told of a match by a
   stand-in for Apple Watch (modules/umpire/index.web.js), a point at a time, as Apple Watch tells it. */
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { give, setupOf, startMatch } from '../../src/core/match.js';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wav': 'audio/wav', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf' };

/* The app's web export (npx expo export --platform web), served: { address, close }. A browser can't tell whether anyone is using
   VoiceOver, and React Native's stand-in for it there says that somebody is: the app is told no, as an iPhone without it says, so that the
   scoreboard's buttons go once nobody is touching them. */
export async function serve(app) {
  let told = 0;
  const quiet = (code) => code.replace(/\{isScreenReaderEnabled:[\w$]+,/g, () => { told += 1; return '{isScreenReaderEnabled:()=>Promise.resolve(!1),'; });
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = join(app, path === '/' ? 'index.html' : path);
    if (!file.startsWith(app) || !existsSync(file)) { res.writeHead(404).end(); return; }
    const bytes = readFileSync(file);
    const sent = extname(file) === '.js' ? quiet(bytes.toString('utf8')) : bytes;
    if (extname(file) === '.js' && !told) console.log(`${path}: nothing in it says whether VoiceOver is on, so the scoreboard may keep its buttons`);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(sent);
  });
  await new Promise((ok) => server.listen(0, ok));
  return { address: `http://localhost:${server.address().port}`, close: () => server.close() };
}

/* A page of the app with its clock held at `now`: { page, run, wrong, close }. query: what it is asked to show (tools/preview.mjs STATES),
   or '' for the app as it opens. run(ms) moves its clock on, and waits until what that asked for is drawn. */
export async function held(browser, { address, size: [width, height], inset: [top, right, bottom, left], scheme, scale = 2, query = '', now = '2026-12-20T11:40:00Z' }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: scheme, locale: 'en-GB' });
  const page = await context.newPage();
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  // the safe areas as the browser itself has them, for the app as it opens; a preview is told them in its address
  const tools = await context.newCDPSession(page);
  await tools.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } });
  await page.clock.install({ time: new Date(Date.parse(now) - 1000) });
  await page.clock.pauseAt(new Date(now));
  await page.goto(`${address}/${query ? `?${query}&inset=${[top, right, bottom, left].join(',')}` : ''}`);
  // one hop of the page's own queue, in which React draws what a frame asked for (the clock's timers are not in it)
  const drawn = () => page.evaluate(() => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { const d = new MessageChannel(); d.port1.onmessage = () => ok(true); d.port2.postMessage(0); }; c.port2.postMessage(0); }));
  const run = async (ms) => { await page.clock.runFor(ms); await drawn(); };
  await page.waitForFunction(() => document.querySelectorAll('[role=button]').length > 0);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await new Promise((ok) => setTimeout(ok, 300));
  return { page, run, wrong, close: () => context.close() };
}

/* A match between Morag and Sam, played as far as it's wanted: serves, who served first (0 is Morag); games, who won each game, a set
   after another ('0101…'); points, who won each point of the game in play. */
export function playedTo({ serves = 0, games = '', points = '', at = '2026-12-20T10:32:00Z' }) {
  let m = startMatch(setupOf({ kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: serves, format: { sets: 3, final: 'set' } }), Date.parse(at));
  const won = (side) => { m = give(m, side, {}, m.at + 27000).match; };
  for (const side of games) for (let i = 0; i < 4; i++) won(Number(side));
  for (const side of points) won(Number(side));
  return m;
}
export const next = (m, side) => give(m, side, {}, m.at + 27000).match;

/* iPhone out by the net: its scoreboard, opened by the match Apple Watch says is being played, with nothing on it but the score. says(match)
   is each thing the Watch says after that. */
export async function scoreboard(browser, { match, ...as }) {
  const app = await held(browser, as);
  const says = (m) => app.page.evaluate((x) => window.umpireHeard({ by: 'watch', people: [], sentAt: Date.now(), match: x }), m);
  await says(match);
  // its buttons are there for a moment, and what was called for a little longer; then the score alone
  await app.run(4200);
  return { ...app, says };
}
