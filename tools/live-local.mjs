/* The live link on this computer: the site (the app's web build in dist/) and its server (netlify/lib/live.mjs, with
   a store in memory in place of Netlify Blobs), and a made-up phone on the fence pushing to it, so the second phone's
   view can be opened in a browser and followed as it would be on the court.

     node tools/live-local.mjs [--export] [--dist <folder>] [--port 8787] [--shots <folder>] [--scale 2]

   --export   makes the web build first, as Netlify does (EXPO_PUBLIC_LIVE_SITE=1 npx expo export --platform web), into
              --dist (dist/ unless said: the browser preview's own build has no site's root, so keep them apart);
              otherwise that folder is used as it is
   --shots    opens the link in Playwright's Chromium at an iPhone's size and photographs it: live, a point given
              there (at once, and once the made-up phone has taken it), a call opened from above, the phone going
              quiet, and sharing stopped; it then ends. Without it, the link is printed and the made-up phone keeps
              playing until Ctrl-C.
   --app      with --shots: then the app itself is the phone on the fence, in a second browser page (Calling with a
              match, the browser preview's: so dist/ is then the preview's own build, npx expo export --platform web,
              without the site's flag), sharing through its own src/live.js (its requests to the live site are
              sent here), and the second phone gives a point that the app's own Calling takes and scores.

   The made-up phone speaks the live link's protocol as src/live.js does, with the same core (src/core/live.js: the
   state, the calls by number, the Pacer): a call every few seconds, a third of them out, landed and judged by
   geometry.js, and a match whose points it gives itself now and then. A point, Undo or a let from the browser is
   taken with its next push and done to the match with match.js, as Calling does it, and answered. With --shots the
   second phone gives a let too (and, with --app, takes it back), and its words are checked: "Let. First service."
   once the phone on the fence has taken it. */
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { COURT, FOOT, judge, rallyRect } from '../src/core/geometry.js';
import { LIVE_FORMAT, Pacer, callsToSend, liveState } from '../src/core/live.js';
import { SETUP, give, giveLet, startMatch, stateOf, takeBack } from '../src/core/match.js';
import { readCall } from '../src/core/review.js';
import { matchForWatch as boardOf } from '../src/core/watch.js';
import { handleCommand, handleCreate, handleSession } from '../netlify/lib/live.mjs';
import { memoryStore } from '../netlify/lib/memory-store.mjs';

const root = resolve(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const port = Number(arg('--port')) || 8787;
const shots = arg('--shots') ? resolve(arg('--shots')) : null;
const scale = Number(arg('--scale')) || 2;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css', '.wav': 'audio/wav' };

const dist = resolve(arg('--dist') || join(root, 'dist'));
if (args.includes('--export')) execSync(`EXPO_PUBLIC_LIVE_SITE=1 npx expo export --platform web --output-dir "${dist}"`, { cwd: root, stdio: 'inherit' });
if (!existsSync(join(dist, 'index.html'))) {
  console.error('No web build in dist/: run with --export.');
  process.exit(1);
}

// ---------- the site and its server ----------

const store = memoryStore();
const origin = `http://127.0.0.1:${port}`;

async function api(req, path) {
  const parts = path.split('/').filter(Boolean); // api, live, id?, command?
  const now = Date.now();
  if (parts.length === 2) return handleCreate({ req, store, now, origin });
  if (parts.length === 4 && parts[3] === 'command') return handleCommand({ req, store, id: parts[2], now });
  if (parts.length === 3) return handleSession({ req, store, id: parts[2], now });
  return new Response(JSON.stringify({ error: 'Not here.' }), { status: 404, headers: { 'content-type': 'application/json' } });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  try {
    if (url.pathname.startsWith('/api/live')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const r = await api(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), url.pathname);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    let file = join(dist, decodeURIComponent(url.pathname));
    // the site's rewrite (netlify.toml): a link's address is the app's page
    if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  } catch (e) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'The local server failed.' }));
  }
});

// ---------- the made-up phone on the fence ----------

function madePhone() {
  let seed = 23;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const session = new Date().toISOString();
  const calls = [];
  let outs = 0;
  let match = startMatch({ ...SETUP, players: [['Francisco', ''], ['Sam', '']] });
  let quiet = false;
  let link = null;
  let have = 0;
  let sentState = null;
  let answers = [];
  const pacer = new Pacer();
  const hw = COURT.halfS;
  const L = COURT.halfL;

  // a ball landed, judged as the umpire judges it, kept as calling keeps it, and looked at as review.js reads it
  function bounce() {
    const far = r() < 0.5 ? 1 : -1;
    let x = (r() * 2 - 1) * (hw - 0.3);
    let y = far * (2 + r() * (L - 2.5));
    const kind = r();
    if (kind < 0.3) { if (r() < 0.5) y = far * (L + FOOT + 0.01 + r() * 0.6); else x = (r() < 0.5 ? -1 : 1) * (hw + FOOT + 0.01 + r() * 0.5); }
    const half = y > 0 ? 'far' : 'near';
    const j = judge(rallyRect(half === 'far' ? 'near' : 'far', 'singles'), x, y);
    const doubt = 0.015 + 0.035 * ((y + L) / (2 * L));
    const called = !j.out ? 'in' : -j.margin <= doubt ? 'too close' : 'out';
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const event = { x: r3(x), y: r3(y), half, out: j.out, margin: r3(j.margin), line: j.line, called, doubt: r3(doubt), path: [[-0.15, r3(x * 0.8), r3(y - far * 2.4)], [-0.1, r3(x * 0.87), r3(y - far * 1.6)], [-0.05, r3(x * 0.93), r3(y - far * 0.8)]] };
    calls.push(readCall(event, calls.length + 1));
    if (called === 'out') {
      outs++;
      match = give(match, half === 'near' ? stateOf(match).nearEnd : 1 - stateOf(match).nearEnd, 'out').match;
    }
    pacer.changed(Date.now());
  }

  function parts() {
    return {
      app: { ready: true, hint: '', lines: 'singles' },
      calling: quiet ? null : { paused: false, muted: false, demo: false, hint: '', lines: 'singles' },
      session: { session, demo: false, calls: [], total: calls.length, outs, faults: 0 },
      match: quiet ? null : boardOf(match, { second: false, canLet: true }),
      game: quiet ? null : match,
    };
  }

  // a command from the browser, done as Calling's handlers do it (src/watch.js answers through them)
  function take(c) {
    let answer = { id: c.id, ok: true };
    if (quiet) answer = { id: c.id, ok: false, error: 'No match is being scored on the phone on the fence.' };
    else if (c.action === 'point') {
      if (stateOf(match).over) answer = { id: c.id, ok: false, error: 'The match is over.' };
      else match = give(match, c.player, 'live').match;
    } else if (c.action === 'undo') {
      const r = takeBack(match);
      if (!r.taken) answer = { id: c.id, ok: false, error: 'There’s no point to take back.' };
      else match = r.match;
    } else if (c.action === 'let') {
      const r = giveLet(match, null, null, 'live');
      if (r.match === match) answer = { id: c.id, ok: false, error: 'The match is over.' };
      else match = r.match;
    }
    answers.push(answer);
    console.log(`  the browser: ${c.action}${c.action === 'point' ? ` to ${c.player}` : ''} → ${answer.ok ? 'done' : answer.error}`);
    pacer.changed(Date.now());
  }

  async function push() {
    const state = liveState(parts());
    const key = JSON.stringify(state);
    const body = { v: LIVE_FORMAT, session };
    if (key !== sentState) body.state = { ...state, sentAt: Date.now() };
    const sending = callsToSend(calls, have);
    if (sending.length) body.calls = sending;
    const said = answers.slice();
    if (said.length) body.answers = said;
    pacer.started(Date.now());
    let ok = false;
    try {
      const res = await fetch(`${origin}/api/live/${link.id}`, { method: 'POST', headers: { authorization: `Bearer ${link.key}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await res.json();
      if (res.ok && reply.ok) {
        ok = true;
        if (body.state) sentState = key;
        have = reply.have;
        answers = answers.slice(said.length);
        for (const c of reply.commands) take(c);
      }
    } finally {
      pacer.finished(Date.now(), ok);
    }
  }

  let timer = null;
  let playing = null;
  const loop = () => {
    const w = pacer.wait(Date.now(), !quiet);
    timer = setTimeout(async () => { await push(); loop(); }, w == null ? 50 : w);
  };
  return {
    async start() {
      const res = await fetch(`${origin}/api/live`, { method: 'POST' });
      link = await res.json();
      for (let i = 0; i < 12; i++) bounce();
      // a few points already played
      for (const p of [0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 0]) match = give(match, p, 'tap').match;
      pacer.changed(Date.now());
      loop();
      playing = setInterval(() => { if (!quiet) bounce(); }, 3500);
      return link;
    },
    quiet() { quiet = true; pacer.changed(Date.now()); },
    lets() { return Array.isArray(match.lets) ? match.lets.length : 0; },
    stopPushing() { clearTimeout(timer); clearInterval(playing); },
    async stop() {
      this.stopPushing();
      await fetch(`${origin}/api/live/${link.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${link.key}` } });
    },
  };
}

// ---------- photographs ----------

async function photograph(link, phone) {
  mkdirSync(shots, { recursive: true });
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const problems = [];
  // (the browser notes the server's 410 once sharing has stopped: that is the answer it should get)
  page.on('console', (m) => { if (['warning', 'error'].includes(m.type()) && !/status of 410/.test(m.text())) problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.message));
  const shot = async (name) => { await page.screenshot({ path: join(shots, `live-${name}.png`) }); console.log(`  live-${name}.png`); };
  const score = () => page.locator('[aria-label^="Score:"]').first().getAttribute('aria-label');

  await page.goto(`${origin}/l/${link.id}`);
  await page.waitForTimeout(2500);
  await shot('1-live');
  const before = await score();
  await page.getByRole('button', { name: 'Point to Sam' }).click();
  await page.waitForTimeout(150);
  const shown = await score();
  await shot('2-point-at-once');
  await page.waitForTimeout(3000);
  const confirmed = await score();
  await shot('3-point-confirmed');
  console.log(`  the score: ${before}\n         at once: ${shown}\n       confirmed: ${confirmed}`);
  if (shown === before) problems.push('the point didn’t show at once');
  if (confirmed !== shown) problems.push('the point shown at once isn’t the one the phone confirmed');
  // a let: sent, taken by the phone with its next push, and the chair's words once its state confirms it
  await page.getByRole('button', { name: /^Let: Play the First Serve Again/ }).click();
  await page.waitForTimeout(3000);
  await shot('3b-let-taken');
  const letWords = await page.getByText('Let. First service.').count();
  console.log(`  a let: ${letWords ? 'taken, "Let. First service."' : 'not seen taken'}; the phone's match has ${(phone.lets && phone.lets()) || 0}`);
  if (!letWords) problems.push('the let wasn’t seen taken on the second phone');
  if (!(phone.lets && phone.lets() === 1)) problems.push('the phone on the fence didn’t keep the let');
  await page.getByRole('button', { name: /^The latest call/ }).click();
  await page.waitForTimeout(500);
  await shot('4-call-from-above');
  await page.getByRole('button', { name: 'Close' }).click();
  // the phone goes quiet (no pushes): "Last heard …" once 15 seconds have passed
  phone.stopPushing();
  await page.waitForTimeout(17000);
  await shot('5-not-heard');
  await phone.stop();
  await page.waitForTimeout(2500);
  await shot('6-sharing-stopped');
  const page2 = await context.newPage();
  page2.on('pageerror', (e) => problems.push(e.message));
  await page2.goto(`${origin}/l/${link.id}`);
  await page2.waitForTimeout(2000);
  await page2.screenshot({ path: join(shots, 'live-7-opened-after-it-stopped.png') });
  console.log('  live-7-opened-after-it-stopped.png');
  // the site's root (with --app the build is the browser preview's, whose root is the app's first screen)
  if (!args.includes('--app')) {
    await page.goto(`${origin}/`);
    await page.waitForTimeout(1500);
    await shot('8-site-root');
  }
  await browser.close();
  // what the store holds once sharing has stopped: only that it stopped
  const left = [...store.data.keys()];
  console.log(`  left in the store: ${left.join(', ')}`);
  if (left.length !== 1 || !left[0].startsWith('meta/')) problems.push(`the store still holds ${left.join(', ')}`);
  return problems;
}

/* The app as the phone on the fence: Calling (the browser preview's, with a match) shares with its own src/live.js,
   whose requests to the live site come here; the second phone, in another page, gives a point; the app's Calling
   takes it through the same handlers as the Apple Watch's and scores it; then calling stops, and sharing. */
async function appAsPhone() {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const problems = [];
  // (a browser can't keep files: Calling saving the session's calls as it stops says so, as it would in any preview)
  const expected = /status of 410|expo-file-system is not supported on web/;
  const watch = (page, who) => {
    page.on('console', (m) => { if (['warning', 'error'].includes(m.type()) && !expected.test(m.text())) problems.push(`${who}: ${m.text()}`); });
    page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`));
  };
  const fence = await (await browser.newContext({ viewport: { width: 852, height: 393 }, deviceScaleFactor: scale, reducedMotion: 'reduce' })).newPage();
  watch(fence, 'the fence phone');
  // the live site, answered here (the browser asks first whether it may, as it would of any other site)
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, DELETE' };
  await fence.route('https://line-umpire.netlify.app/api/**', async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const url = req.url().replace('https://line-umpire.netlify.app', origin);
    const res = await fetch(url, { method: req.method(), headers: req.headers(), body: req.postData() || undefined });
    return route.fulfill({ status: res.status, headers: { ...Object.fromEntries(res.headers), ...CORS }, body: Buffer.from(await res.arrayBuffer()) });
  });
  const shot = async (page, name) => { await page.screenshot({ path: join(shots, `app-${name}.png`) }); console.log(`  app-${name}.png`); };
  const label = async (page, start) => page.locator(`[aria-label^="${start}"]`).first().getAttribute('aria-label');

  await fence.goto(`${origin}/?screen=calling&calls=8&match=play`);
  await fence.waitForTimeout(1500);
  await fence.getByRole('button', { name: 'Share With Another Phone' }).click();
  await fence.waitForSelector('[aria-label^="The link: "]', { timeout: 10000 });
  await shot(fence, '1-fence-share-sheet');
  const linkWords = (await label(fence, 'The link: ')).slice('The link: '.length);
  const id = linkWords.split('/l/')[1];
  console.log(`  the app shared: ${linkWords}`);
  await fence.getByRole('button', { name: 'Close' }).click();
  await fence.waitForTimeout(1500);
  await shot(fence, '2-fence-sharing');

  const follower = await (await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: scale, reducedMotion: 'reduce' })).newPage();
  watch(follower, 'the second phone');
  await follower.goto(`${origin}/l/${id}`);
  await follower.waitForTimeout(2500);
  await shot(follower, '3-second-phone');
  const before = { fence: await label(fence, 'Score:'), follower: await label(follower, 'Score:') };
  await follower.getByRole('button', { name: 'Point to Sam' }).click();
  await follower.waitForTimeout(3500);
  const after = { fence: await label(fence, 'Score:'), follower: await label(follower, 'Score:') };
  await shot(follower, '4-second-phone-point');
  await shot(fence, '5-fence-point');
  console.log(`  before: the fence ${before.fence}\n          the second ${before.follower}\n  after:  the fence ${after.fence}\n          the second ${after.follower}`);
  if (before.fence === after.fence) problems.push('the fence phone didn’t take the point');
  if (after.fence !== after.follower) problems.push('the two phones don’t show the same score');
  // the point is the second phone's: kept as 'live' among the match's points
  await follower.getByRole('button', { name: 'Undo the Last Point' }).click();
  await follower.waitForTimeout(3500);
  const undone = { fence: await label(fence, 'Score:'), follower: await label(follower, 'Score:') };
  console.log(`  undone: the fence ${undone.fence}\n          the second ${undone.follower}`);
  if (undone.fence !== before.fence || undone.follower !== before.fence) problems.push('Undo from the second phone didn’t put the score back');
  // a let from the second phone: Calling's own handler takes it (the same as the Watch's), its chair says it, and the
  // second phone sees it taken; then Undo takes it back
  await follower.getByRole('button', { name: /^Let: Play the (First|Second) Serve Again/ }).click();
  await follower.waitForTimeout(3500);
  await shot(follower, '5b-second-phone-let');
  const taken = await follower.getByText(/^Let\. (First|Second) service\.$/).count();
  const letScore = { fence: await label(fence, 'Score:'), follower: await label(follower, 'Score:') };
  console.log(`  a let: ${taken ? 'taken by the app on the fence' : 'not seen taken'}; the fence ${letScore.fence}`);
  if (!taken) problems.push('the app on the fence didn’t take the let from the second phone');
  if (letScore.fence !== before.fence) problems.push('a let changed the score on the fence');
  await follower.getByRole('button', { name: 'Undo the Let' }).click();
  await follower.waitForTimeout(3500);
  if (!(await follower.getByRole('button', { name: 'Undo the Last Point' }).count())) problems.push('Undo didn’t take the let back');

  // calling stops on the fence: the second phone says so, and keeps the calls
  await fence.getByRole('button', { name: 'Stop Calling' }).click();
  await follower.waitForTimeout(6500);
  await shot(follower, '6-second-phone-calling-stopped');
  const stopped = await label(follower, 'Calling has stopped').catch(() => null);
  if (!stopped) problems.push('the second phone didn’t say calling had stopped');
  // and sharing stops, from the first screen's row
  await fence.getByRole('button', { name: 'Share With Another Phone' }).click();
  await fence.waitForTimeout(800);
  await fence.getByRole('button', { name: 'Stop Sharing' }).click();
  await follower.waitForTimeout(2500);
  await shot(follower, '7-second-phone-sharing-stopped');
  if (!(await label(follower, 'Sharing has stopped').catch(() => null))) problems.push('the second phone didn’t say sharing had stopped');
  await browser.close();
  return problems;
}

server.listen(port, '127.0.0.1', async () => {
  const phone = madePhone();
  const link = await phone.start();
  console.log(`The site: ${origin}/\nThe link: ${origin}/l/${link.id}`);
  if (!shots) {
    console.log('A made-up phone on the fence is pushing to it. Ctrl-C to end.');
    return;
  }
  const problems = await photograph(link, phone);
  if (args.includes('--app')) problems.push(...(await appAsPhone()));
  server.close();
  if (problems.length) {
    console.error(`\n${problems.length} problems:`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(`Pictures are in ${shots}`);
  process.exit(0);
});
