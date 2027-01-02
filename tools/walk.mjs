/* Walks through the app as somebody would, in a browser, with an Apple Watch played by this script (modules/umpire/index.web.js):
   whatever the Watch says or doesn't, there is always a way on, and nothing is shown that isn't so (Francisco, 26 December
   2026: "every time I'm opening the app, I'm stuck on a match that doesn't exist").

     node tools/walk.mjs [--no-export] [--only <words>] [--part <n/of>] [--dist <folder, exported before>]      (npm run walk)

   Each walk is a page of its own, all at once. It fails if one is stuck, or if a page of tools/preview.mjs has no way out. */
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { endMatch, give, playUnder, serverOf, startMatch, takeBack, waiting } from '../src/core/match.js';
import { trendMatches } from '../src/core/sample.js';
import { asOpened } from '../src/core/state.js';
import { clockOf } from '../src/when.js';
import { STATES } from './preview.mjs';

const require = createRequire(import.meta.url);
const root = resolve(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const dist = args.includes('--dist') ? resolve(args[args.indexOf('--dist') + 1]) : join(root, 'dist');
const HOUR = 3600 * 1000;

if (!args.includes('--no-export') && !args.includes('--dist')) execSync('npx expo export --platform web --output-dir dist', { cwd: root, stdio: 'inherit' });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wav': 'audio/wav', '.json': 'application/json', '.webp': 'image/webp' };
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
  for (let i = 1; i <= points; i++) m = give(m, 0, {}, from + i * 30000).match;
  return m;
}
const WON = 24; // points: six games to love
// Morag and Sam, best of three, game by game: '0' hers
function games(who, from) {
  let m = startMatch({ ...SETUP, format: { sets: 3 } }, from);
  for (const g of who) for (let i = 0; i < 4; i++) m = give(m, Number(g), {}, m.at + 25000).match;
  return m;
}

class Walk {
  constructor(page, name) { this.page = page; this.name = name; }
  async open(query = '') { await this.page.goto(at + query); await this.page.waitForFunction(() => document.querySelectorAll('[role=button]').length > 0); }
  now() { return this.page.evaluate(() => Date.now()); }
  // the Watch says how things stand
  async says(what) { const now = await this.now(); await this.page.evaluate((x) => window.umpireHeard(x), { by: 'watch', people: [], sentAt: now, ...what }); }
  async finished(match) { await this.page.evaluate((x) => window.umpireHeard(x), { by: 'watch', finished: match }); }
  told() { return this.page.evaluate(() => window.umpireTold); }
  // whether the Watch's calls are said by this iPhone, by what it has told the Watch and its own side of it alike
  async calls(on, when) {
    const said = await this.page.evaluate(() => ({ told: window.umpireTold.board, here: window.umpireCalls.on }));
    if (said.told !== on || said.here !== on) throw new Error(`${on ? 'doesn’t call' : 'calls'} ${when}: ${JSON.stringify(said)}`);
  }
  async tap(label) {
    try { await this.page.getByRole('button', { name: label, exact: typeof label === 'string' }).last().click({ timeout: 4000 }); } catch (e) {
      const there = await this.page.evaluate(() => [...document.querySelectorAll('[role=button]')].map((b) => b.getAttribute('aria-label') || b.textContent).filter(Boolean).slice(0, 14).join(' · ')).catch(() => '');
      throw new Error(`can't tap ${label}; there is: ${there || 'nothing to tap'}${args.includes('--why') ? `\n${e.message}` : ''}`);
    }
  }
  // the way out of the page in front: Back, or Close on the first page of a sheet (ui/sheet.js) and on a journey's
  async out() {
    const which = await this.page.evaluate(() => {
      const all = [...document.querySelectorAll('[role=button]')].map((b) => b.getAttribute('aria-label')).filter((name) => name === 'Back' || name === 'Close');
      return all.length ? all[all.length - 1] : null;
    });
    await this.tap(which || 'Back');
  }
  // one of the app's places, along its foot (ui/tabs.js)
  async tab(name) { await this.page.getByRole('tab', { name, exact: true }).first().click({ timeout: 4000 }); }
  // a row dragged aside by so many points, to the left below zero, as a finger does it: held still before it is let go, so that it isn't a flick
  async swipe(label, by) {
    const it = this.page.getByRole('button', { name: label, exact: typeof label === 'string' }).last();
    // clear of the buttons over the page; and across, as it was: a browser scrolls a row that is open back to its own edge, which iPhone has no way to
    await it.evaluate((x) => { x.scrollIntoView({ block: 'center' }); for (let p = x.parentElement; p; p = p.parentElement) p.scrollLeft = 0; }, null, { timeout: 4000 });
    const { x, y, width, height } = await it.boundingBox({ timeout: 4000 });
    const from = Math.max(30, Math.min(this.page.viewportSize().width - 30, by < 0 ? x + width - 20 : x + 20));
    // a touch and not a mouse, whose letting go is a click too
    this.finger ||= await this.page.context().newCDPSession(this.page);
    const touch = (type, at, off = 0) => this.finger.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: at, y: y + height / 2 + off }] });
    await touch('touchStart', from);
    for (let i = 1; i <= 8; i++) await touch('touchMove', from + (by * i) / 8);
    for (let i = 0; i < 3; i++) await touch('touchMove', from + by, i % 2);
    await touch('touchEnd');
  }
  // a row that is ticked
  async pick(label) { await this.page.getByRole('checkbox', { name: label }).first().click({ timeout: 4000 }); }
  async sees(what) {
    const it = typeof what === 'string' ? this.page.getByRole('header', { name: what, exact: true }).or(this.page.getByRole('heading', { name: what, exact: true })) : this.page.getByRole('button', { name: what.button, exact: true });
    try { await it.first().waitFor({ state: 'visible', timeout: 4000 }); } catch (e) { throw new Error(`doesn't show ${JSON.stringify(what)}, but: ${(await this.page.innerText('body')).replace(/\s+/g, ' ').slice(0, 160) || 'an empty page'}`); }
  }
  later(ms) { return this.page.clock.fastForward(ms); }
  // iPhone locked, or another app in front; and the app back in the hand
  async away(is = true) {
    await this.page.evaluate((hidden) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    }, is);
  }
  /* The app with a key pasted in Settings and an ElevenLabs played by this script (how: 'spent', an account with no credits; 'slow', a second and a half for each), and what
     is played listened to: this.heard, a recording's id or the line it says; this.asked, the lines ElevenLabs was sent. */
  async voice(how) {
    this.heard = [];
    this.asked = [];
    const lines = [];
    await this.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await this.page.route('https://api.elevenlabs.io/**', async (route) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (route.request().method() === 'OPTIONS') { await route.fulfill({ status: 204, headers }); return; }
      if (/\/voices$/.test(route.request().url())) { await route.fulfill({ headers, json: { voices: [{ voice_id: 'one', name: 'The Tennis Broker' }] } }); return; }
      if (how === 'spent') { await route.fulfill({ status: 401, headers, json: { detail: { status: 'quota_exceeded' } } }); return; }
      // a passage (core/passage.js): each of its lines half a second of its own loudness, by which it is known again, then a second of nothing
      const { text } = route.request().postDataJSON();
      const read = text.replace(/^(\[[^\]]*\] )+/, '').split(' [long pause] ');
      this.asked.push(...read);
      const pcm = new Int16Array(read.length * 36000);
      read.forEach((words, i) => { lines.push(words); for (let n = 0; n < 12000; n++) pcm[i * 36000 + n] = (n % 2 ? -1 : 1) * (8000 + lines.length); });
      await new Promise((ok) => { setTimeout(ok, how === 'slow' ? 1500 : 250); });
      await route.fulfill({ headers, contentType: 'application/octet-stream', body: Buffer.from(pcm.buffer) });
    });
    await this.page.exposeFunction('umpirePlays', (id) => { this.heard.push(typeof id === 'number' ? lines[id - 8001] : id); });
    await this.page.addInitScript(() => {
      window.Audio = function Sound(src) {
        const plays = async () => {
          const said = src.startsWith('blob:') ? new Int16Array(await (await fetch(src)).arrayBuffer(), 44).reduce((a, b) => Math.max(a, b), 0) : src.split('/').pop().split('.')[0];
          window.umpirePlays(said);
          setTimeout(() => this.onended && this.onended(), 40);
        };
        this.play = async () => { plays(); };
        this.pause = () => {};
      };
    });
    await this.open();
    await this.page.evaluate(() => navigator.clipboard.writeText('sk_a_key_for_the_walks_0001'));
    await this.tap('Settings');
    await this.tap(/^ElevenLabs/);
    await this.tap('Paste your ElevenLabs key');
    await this.page.getByText('sk_', { exact: false }).first().waitFor({ timeout: 4000 });
    await this.out();
    await this.sees('Settings');
    await this.out();
  }
  // New Match, as far as its rules, with whoever is named
  async players(names, kind) {
    await this.tap('New Match');
    await this.sees('Who’s Playing?');
    if (kind) await this.page.getByText(kind, { exact: true }).last().click({ timeout: 4000 });
    for (const name of names) {
      const box = this.page.getByRole('textbox').first();
      await box.fill(name);
      await box.press('Enter'); // the field itself: a browser's lets go of the keyboard a moment after each
      await this.page.getByRole('button', { name: new RegExp(`, ${name}$`) }).first().waitFor({ timeout: 4000 }); // in their seat
    }
    await this.tap(names.length ? 'Continue' : 'Continue Without Names');
    await this.sees('The Rules');
  }
  // the same, begun on the Watch, which waits for who serves first
  async begin() {
    await this.tap('Start on Apple Watch');
    const { start } = await this.told();
    this.match = { ...waiting(startMatch(start.setup, await this.now())), id: start.id };
    await this.says({ match: this.match });
    await this.sees('Who Serves First?');
  }
  // the Watch does what was said here of how it opens, and says so
  async does(more) {
    const { opens } = await this.told();
    this.match = asOpened({ match: this.match, warm: null, opens }).match;
    await this.says({ match: { ...this.match, rev: this.match.rev + 1 }, opened: opens.at, ...more });
    return opens;
  }
  async player(name) {
    if (!await this.page.getByRole('header', { name: 'Players', exact: true }).or(this.page.getByRole('heading', { name: 'Players', exact: true })).count()) {
      await this.tab('Players');
    }
    await this.page.getByRole('button', { name: new RegExp(`^${name}\\b`) }).first().click({ timeout: 4000 });
    await this.sees(name);
  }
  async rename(from, to) {
    await this.tap(`Edit ${from}’s name`);
    await this.page.getByRole('textbox', { name: 'Edit Name' }).fill(to);
    await this.tap('Save');
  }
  async toss() {
    await this.tap('Toss a Coin');
  }
  // a match with points in it, ended: as it stands, or because somebody couldn't go on
  async ends(how = 'End as Not Finished') { await this.tap('End Match'); await this.tap(how); }
  // whoever the page says has won it
  async won() {
    await this.page.getByText('won the toss.', { exact: true }).waitFor({ timeout: 4000 });
    return this.page.evaluate(() => [...document.querySelectorAll('*')].find((x) => !x.children.length && x.textContent === 'won the toss.').parentElement.firstElementChild.textContent);
  }
  async hears(yes, what) {
    for (let i = 0; i < 80 && !yes(this.heard); i++) await new Promise((ok) => { setTimeout(ok, 100); });
    if (!yes(this.heard)) throw new Error(`doesn't hear ${what}, but: ${this.heard.join(' + ') || 'nothing'}`);
  }
  // until ElevenLabs is asked for nothing more
  async quiet() { for (let n = -1; n !== this.asked.length;) { n = this.asked.length; await new Promise((ok) => { setTimeout(ok, 1200); }); } }
}
const BOARD = { button: 'Close the Scoreboard' };
const NEW = { button: 'New Match' }; // on the first page alone

const WALKS = {
  // iPhone locked in a bag, or showing something else: its scoreboard was opened, and that is enough
  'called until the match is over': async (w) => {
    await w.open();
    await w.calls(false, 'with no match');
    const from = await w.now() - WON * 30000;
    await w.says({ match: played(5, from) });
    await w.sees(BOARD);
    await w.calls(true, 'on the scoreboard');
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
    await w.calls(true, 'with the scoreboard closed');
    await w.tap('Settings');
    await w.says({ match: played(6, from) });
    await w.calls(true, 'on another page');
    await w.says({ match: played(WON, from) });
    await w.calls(true, 'as it is won');
    await w.later(100000);
    await w.calls(true, 'for a point taken back');
    await w.later(21000);
    await w.calls(false, 'two minutes after it was won');
  },
  // the Watch wakes the app in a pocket: iPhone says nothing of a match nobody has opened here
  'a match kept on the Watch alone': async (w) => {
    await w.open();
    await w.away();
    const from = await w.now() - 200000;
    await w.says({ match: played(4, from) });
    await w.calls(false, 'a match nobody has opened here');
    await w.says({ match: played(5, from) });
    await w.calls(false, 'its next point');
    await w.away(false);
    await w.sees(BOARD);
    await w.calls(true, 'once it is opened');
    await w.away();
    await w.says({ match: played(6, from) });
    await w.calls(true, 'locked again');
  },
  // the app started by the Watch, behind the lock, and started again after iOS stopped it
  'a match kept on the Watch alone, the app started again': async (w) => {
    await w.page.addInitScript(() => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }));
    await w.open();
    const from = await w.now() - 200000;
    await w.says({ match: played(4, from) });
    await w.calls(false, 'a match nobody has opened here');
    await w.open();
    await w.says({ match: played(5, from) });
    await w.calls(false, 'its next point, the app started again');
  },
  'set up here, and iPhone put away before it begins': async (w) => {
    await w.open();
    await w.players([]);
    await w.tap('Start on Apple Watch');
    await w.sees({ button: 'Call the Match Off' });
    await w.away();
    await w.calls(true, 'as it waits for the Watch');
    await w.later(8000);
    await w.says({ match: played(0, await w.now()) });
    await w.calls(true, 'begun with iPhone put away');
  },
  // two matches with iPhone in the bag throughout, and one another time
  'the next match, with iPhone still in the bag': async (w) => {
    await w.open();
    const first = await w.now() - WON * 30000;
    await w.says({ match: played(5, first) });
    await w.sees(BOARD);
    await w.away();
    await w.says({ match: played(WON, first) });
    await w.later(10 * 60000);
    await w.calls(false, 'ten minutes after it was won');
    const next = await w.now();
    await w.says({ match: played(0, next) });
    await w.calls(true, 'the next one');
    await w.later(WON * 30000);
    await w.says({ match: played(WON, next) });
    await w.later(2 * HOUR);
    await w.says({ match: played(0, await w.now()) });
    await w.calls(false, 'one begun two hours later');
  },
  'a match called, or not, from its page': async (w) => {
    await w.open();
    await w.says({ match: played(5, await w.now() - 200000) });
    await w.sees(BOARD);
    await w.tap('Turn iPhone’s Calls Off');
    await w.calls(false, 'with its sound off');
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
    await w.page.getByRole('switch', { name: /Call the Score/ }).click({ timeout: 4000 });
    await w.calls(true, 'once switched on again');
    await w.page.getByRole('switch', { name: /Call the Score/ }).click({ timeout: 4000 });
    await w.calls(false, 'once switched off');
  },
  'a match ended is called no more': async (w) => {
    await w.open();
    await w.says({ match: played(5, await w.now() - 200000) });
    await w.sees(BOARD);
    await w.ends();
    await w.sees('Morag v Sam');
    await w.calls(false, 'once ended here');
  },
  // Francisco, 30 December 2026: "could the warm-up be variable, defined by the user"
  'a warm-up as long as they like': async (w) => {
    await w.open();
    await w.says({ minutes: true });
    await w.players(['Morag', 'Sam']);
    const [length, more, less] = [w.page.getByText('Length', { exact: true }), w.page.getByLabel('More', { exact: true }), w.page.getByLabel('Less', { exact: true })];
    if (await length.count()) throw new Error('asks how long it is before there is one');
    await w.page.getByRole('switch', { name: 'Warm-Up', exact: true }).click();
    // on an iPhone it opens under the page's button, and is brought clear of it
    const clear = async () => { const [a, b] = [await more.boundingBox(), await w.page.getByRole('button', { name: 'Start on Apple Watch' }).last().boundingBox()]; return !!a && a.height === 44 && a.y + a.height <= b.y; };
    const by = await w.now() + 4000;
    while (!(await clear())) { if (await w.now() > by) throw new Error('how long it is stays behind the button'); await w.page.waitForTimeout(100); }
    const reads = (words) => w.page.getByText(words, { exact: true }).waitFor({ timeout: 4000 });
    await reads('5 min');
    for (const n of [6, 7]) { await more.click(); await reads(`${n} min`); }
    // held down it goes on by itself, as far as it goes and no further
    const at = await more.boundingBox();
    await w.page.mouse.move(at.x + 22, at.y + 22);
    await w.page.mouse.down();
    await reads('20 min');
    await w.page.waitForTimeout(300);
    await w.page.mouse.up();
    await reads('20 min');
    await less.click();
    await reads('19 min');
    await w.tap('Start on Apple Watch');
    const { start } = await w.told();
    if (start.setup.format.warm !== true || start.setup.format.warmFor !== 19) throw new Error(`the Watch is told ${JSON.stringify(start.setup.format)}`);
  },
  'a warm-up with a Watch app from before it could be of any length': async (w) => {
    await w.open();
    await w.says({});
    await w.players(['Morag', 'Sam']);
    await w.page.getByRole('switch', { name: 'Warm-Up', exact: true }).click();
    // iPhone's app has it, and the Watch's was last heard from as the one before: what to do is said there
    await w.page.getByText('Five minutes. To set how long, open the latest version of Umpire on Apple Watch.').waitFor({ timeout: 4000 });
    await w.page.waitForTimeout(500);
    if (await w.page.getByText('Length', { exact: true }).count()) throw new Error('offers what the Watch hasn’t got');
    // and once it has been opened there, the length is there to set, with the page still open
    await w.says({ minutes: true });
    await w.page.getByText('Length', { exact: true }).waitFor({ timeout: 4000 });
    await w.page.getByText('Called as it starts and ends.').waitFor({ timeout: 4000 });
    await w.says({});
    await w.page.getByText('Length', { exact: true }).waitFor({ state: 'detached', timeout: 4000 });
    await w.tap('Start on Apple Watch');
    const { start } = await w.told();
    if (start.setup.format.warm !== true || 'warmFor' in start.setup.format) throw new Error(`the Watch is told ${JSON.stringify(start.setup.format)}`);
  },
  // "Allow the warm-up to be increased and reduced after the warm up is already running like the tennis broker does, saying when its due to finish"
  'a warm-up made longer and shorter as it runs': async (w) => {
    await w.open();
    const t = await w.now();
    const match = waiting(played(0, t));
    const ends = (minutes) => w.page.getByText(new RegExp(`^Ends ${clockOf(t + minutes * 60000)}$`)).waitFor({ timeout: 4000 });
    const reads = (words) => w.page.getByText(words, { exact: true }).waitFor({ timeout: 4000 });
    const [less, more] = [w.page.getByLabel('Less', { exact: true }), w.page.getByLabel('More', { exact: true })];
    // from a Watch app that can't be told, only when it ends
    await w.says({ match, warm: { until: t + 5 * 60000 } });
    await w.sees('Warm-Up');
    await ends(5);
    if (await more.count()) throw new Error('offers what the Watch can’t do');
    await w.says({ minutes: true, match, warm: { until: t + 5 * 60000, added: 0 } });
    await reads('1 min each');
    // shown at once, whatever the Watch has yet to hear, and the last of them is what it is told
    await more.click();
    await ends(6);
    await reads('1 min added');
    await more.click();
    await ends(7);
    await w.says({ minutes: true, match, warm: { until: t + 5 * 60000, added: 0 } });
    await ends(7);
    await reads('2 min added');
    let { opens } = await w.told();
    if (opens.until !== t + 7 * 60000 || opens.warm) throw new Error(`the Watch is told ${JSON.stringify(opens)}`);
    await w.says({ minutes: true, match, warm: { until: t + 7 * 60000, added: 2 }, opened: opens.at });
    await reads('2 min added');
    for (const n of [6, 5, 4]) { await less.click(); await ends(n); }
    await reads('1 min shorter');
    ({ opens } = await w.told());
    await w.says({ minutes: true, match, warm: { until: opens.until, added: -1 }, opened: opens.at });
    // a tap on the Watch shows here
    await w.says({ minutes: true, match, warm: { until: t + 5 * 60000, added: 0 }, opened: opens.at });
    await ends(5);
    await reads('1 min each');
    // what it said before that, come late by its other way, puts nothing back
    await w.says({ minutes: true, match, warm: { until: t + 4 * 60000, added: -1 }, opened: opens.at, sentAt: (await w.now()) - 3000 });
    await w.page.waitForTimeout(150);
    await ends(5);
    // the keys stay where they are under a finger, though the time has a figure more from ten minutes on
    const stood = await more.boundingBox();
    for (const n of [6, 7, 8, 9, 10, 11]) { await more.click(); await ends(n); }
    const stands = await more.boundingBox();
    if (Math.hypot(stands.x - stood.x, stands.y - stood.y) > 0.5) throw new Error(`+ moves from ${JSON.stringify(stood)} to ${JSON.stringify(stands)}`);
    for (const n of [10, 9, 8, 7, 6, 5]) { await less.click(); await ends(n); }
    // held down it goes on by itself, and no shorter than a minute
    const at = await less.boundingBox();
    await w.page.mouse.move(at.x + 22, at.y + 22);
    await w.page.mouse.down();
    await reads('3 min shorter');
    await w.page.waitForTimeout(500);
    await w.page.mouse.up();
    await ends(2);
    await w.page.getByText(/^1:\d\d$/).waitFor({ timeout: 4000 });
    // Home says until when
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
    await reads(`Warm-up until ${clockOf(t + 2 * 60000)}`);
    await w.tap('Scoreboard');
    // its time up, there is nothing left to change
    await w.later(121000);
    await reads('Time');
    if (await more.count() || await w.page.getByText(/^Ends /).count()) throw new Error('offers more of a warm-up that is over');
    await w.says({ minutes: true, match, warm: { until: t + 2 * 60000, added: -3, called: true }, opened: opens.at + 60000 });
    await w.tap('Close the Scoreboard');
    await reads('Warm-up over');
  },
  // Francisco, 27 December 2026: "Shouldn't toss a coin be part of the match itself?"; "Warm up is before toss"
  'a warm-up, the toss, then the match': async (w) => {
    await w.open();
    const t = await w.now();
    w.match = waiting(played(0, t));
    const warm = { until: t + 300000 };
    await w.says({ match: w.match, warm });
    await w.sees('Warm-Up');
    await w.calls(true, 'for "Time."');
    await w.page.getByText(/^[45]:\d\d$/).waitFor({ timeout: 4000 });
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
    await w.tap('Scoreboard');
    await w.later(301000);
    await w.page.getByText('Time', { exact: true }).waitFor({ timeout: 4000 });
    // ended here: shown at once, whatever the Watch has yet to hear
    await w.tap('End Warm-Up');
    await w.sees('Who Serves First?');
    await w.says({ match: w.match, warm });
    await w.sees('Who Serves First?');
    if (!(await w.does()).warm) throw new Error('the Watch isn’t told that the warm-up is over');
    await w.toss();
    const won = await w.won();
    await w.tap('Receive');
    await w.sees('Ready to Play?');
    await w.does();
    await w.page.getByText(`${won} won the toss and chose to receive.`).waitFor({ timeout: 4000 });
    await w.tap('Play');
    await w.sees({ button: 'Turn iPhone’s Calls Off' });
    const { opens } = await w.told();
    if (!opens.play || opens.toss || opens.id !== w.match.id) throw new Error(`the Watch is told ${JSON.stringify(opens)}`);
    await w.does();
    if (w.match.waits || w.match.setup.server !== (won === 'Morag' ? 1 : 0)) throw new Error('the wrong side serves');
    if (await w.page.getByText('Who Serves First?').count()) throw new Error('still asks who serves');
  },
  // Francisco, 30 December 2026: "on start have a line saying it has started as well as one for when it finishes"
  'a warm-up ended on iPhone is called there, unless the Watch has called it': async (w) => {
    await w.voice();
    const over = () => w.heard.filter((id) => /^warmed_up/.test(id)).length;
    const begins = async (warm) => {
      w.match = waiting(played(0, await w.now()));
      await w.says({ match: w.match, minutes: true, warm });
      await w.sees('Warm-Up');
    };
    await begins({ until: await w.now() + 300000, called: false });
    await w.tap('End Warm-Up');
    await w.sees('Who Serves First?');
    await w.hears(() => over() === 1, 'that the warm-up is over');
    if (!(await w.does()).warm) throw new Error('the Watch isn’t told that the warm-up is over');
    // the next one's time has come, and the Watch had it called then
    await begins({ until: await w.now() - 5000, called: true });
    await w.tap('End Warm-Up');
    await w.sees('Who Serves First?');
    await new Promise((ok) => { setTimeout(ok, 800); });
    if (over() !== 1) throw new Error(`says again that it is over: ${w.heard.join(' + ')}`);
    // and one whose call never reached this iPhone is called here after all
    await begins({ until: await w.now() - 5000, called: false });
    await w.tap('End Warm-Up');
    await w.hears(() => over() === 2, 'the one the Watch could not have called');
  },
  // all of it on the Watch, with iPhone looking on
  'opened on the Watch': async (w) => {
    await w.open();
    const m = waiting(played(0, await w.now()));
    await w.says({ match: m, warm: { until: await w.now() + 300000 } });
    await w.sees('Warm-Up');
    await w.says({ match: m });
    await w.sees('Who Serves First?');
    await w.tap('Toss a Coin');
    await w.won();
    // tossed there meanwhile
    const tossed = { ...m, rev: 2, waits: 'play', toss: { won: 1, serve: true }, setup: { ...m.setup, server: 1 } };
    await w.says({ match: tossed });
    await w.sees('Ready to Play?');
    await w.page.getByText('Sam won the toss and chose to serve.').waitFor({ timeout: 4000 });
    await w.says({ match: { ...m, rev: 3 } }); // Undo there
    await w.sees('Who Serves First?');
    await w.says({ match: { ...tossed, rev: 4, waits: null, from: await w.now() } });
    await w.page.getByText('Who Serves First?').waitFor({ state: 'detached', timeout: 4000 });
    await w.sees(BOARD);
  },
  'who serves first in doubles, by the coin and by hand': async (w) => {
    await w.open();
    await w.players(['Morag', 'Sam', 'Isla', 'Callum'], 'Doubles');
    await w.begin();
    for (const name of ['Morag', 'Sam', 'Isla', 'Callum']) await w.sees({ button: `${name} serves first` });
    await w.toss();
    const won = await w.won();
    await w.tap('Serve');
    // which of the pair, and nobody else
    const [one, two] = won.split(' & ');
    await w.sees({ button: `${two} serves first` });
    const left = await w.page.getByRole('button', { name: / serves first$/ }).count();
    if (left !== 2) throw new Error(`asks between ${left}`);
    await w.tap(`${one} serves first`);
    const opens = await w.does();
    if (opens.player !== 0 || w.match.waits || serverOf(w.match) !== 0) throw new Error(`the Watch is told ${JSON.stringify(opens)}`);
    await w.sees(BOARD);
  },
  // the match that stayed for ever
  'the Watch has no match any more': async (w) => {
    await w.open();
    await w.says({ match: played(5, await w.now() - 200000) });
    await w.sees(BOARD);
    await w.says({});
    await w.sees('Morag v Sam');
    await w.out();
    await w.sees(NEW);
  },
  'a match ended on the scoreboard': async (w) => {
    await w.open();
    const match = played(5, await w.now() - 200000);
    await w.says({ match });
    await w.sees(BOARD);
    await w.tap('End Match');
    await w.tap('Cancel');
    await w.sees(BOARD);
    await w.ends();
    await w.sees('Morag v Sam');
    const { ended } = await w.told();
    if (!ended || ended.id !== match.id) throw new Error('the Watch isn’t told');
    // told again how it stood, as each time the app opens
    await w.says({ match });
    await w.out();
    await w.sees(NEW);
  },
  'a match ended on Playing Now, then played on': async (w) => {
    await w.open();
    const match = played(5, await w.now() - 200000);
    await w.says({ match });
    await w.sees(BOARD);
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
    await w.ends();
    await w.sees(NEW);
    await w.says({ match: give(match, 1, {}, (await w.now()) + 5000).match });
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
    await w.sees(NEW);
  },
  'its last point taken back while its page is open': async (w) => {
    await w.open();
    const won = played(WON, (await w.now()) - WON * 30000);
    await w.says({ match: won });
    await w.tab('History');
    await w.page.getByRole('button', { name: /Morag/ }).first().click();
    await w.sees('Morag won');
    await w.tap('Every Number');
    await w.sees('Every Number');
    await w.says({ match: takeBack(won, (await w.now()) + 1000).match });
    await w.sees(BOARD);
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
  },
  'a match the Watch never begins': async (w) => {
    await w.open();
    await w.players([]);
    await w.tap('Start on Apple Watch');
    await w.sees({ button: 'Call the Match Off' });
    await w.later(13000);
    await w.page.getByText('Open Umpire on Apple Watch to begin.').waitFor({ timeout: 4000 });
    await w.later(10 * 60 * 1000);
    await w.sees(NEW);
    if ((await w.told()).start) throw new Error('the Watch is still asked for it');
  },
  'a match called off': async (w) => {
    await w.open();
    await w.players([]);
    await w.tap('Start on Apple Watch');
    await w.tap('Call the Match Off');
    // back where it was set up
    await w.sees('The Rules');
    await w.out();
    await w.sees('Who’s Playing?');
    await w.tap('Close');
    await w.sees(NEW);
  },
  'another in play on the Watch, ended from here': async (w) => {
    await w.open();
    const other = played(5, (await w.now()) - 200000);
    await w.players([]);
    await w.tap('Start on Apple Watch');
    const { start } = await w.told();
    await w.says({ match: other, refused: start.id });
    await w.sees(BOARD);
    await w.ends();
    await w.says({ match: endMatch(other, await w.now()).match });
    await w.sees('Morag v Sam');
  },
  // Francisco, 26 December 2026: "add a bluetooth button on the app to remind the user to connect to a speaker"
  'a speaker connected, and gone again': async (w) => {
    await w.open();
    const match = played(5, await w.now() - 200000);
    await w.says({ match });
    await w.sees(BOARD);
    await w.tap('Connect a Speaker');
    if (await w.page.getByRole('button', { name: 'Connect a Speaker', exact: true }).count()) throw new Error('still asks for a speaker on the scoreboard');
    await w.tap('Close the Scoreboard');
    await w.ends();
    await w.players([]);
    await w.begin();
    await w.tap('Connected to Courtside Speaker. Change Speaker');
    await w.sees({ button: 'Connect a Speaker' });
  },
  // Say It As (28 December 2026): a name the voice got wrong is typed the way it sounds, recorded again that way, and put back as it is written
  'a name typed the way it sounds': async (w) => {
    await w.voice();
    await w.players(['Morag', 'Sam']);
    await w.quiet();
    await w.out();
    await w.tap('Close');
    await w.tap('Settings');
    await w.tap(/^Players’ names/);
    await w.sees('Players’ Names');
    await w.tap('Hear Morag');
    await w.hears((x) => x.some((line) => /Morag/.test(line)), 'Morag as it was recorded');
    let from = w.asked.length;
    await w.tap('Say Morag as');
    await w.page.getByRole('textbox', { name: 'Say It As' }).fill('Moh-rag');
    await w.tap('Record');
    await w.page.getByRole('button', { name: 'Say Morag as, Moh-rag', exact: true }).waitFor({ timeout: 8000 });
    await w.quiet();
    let since = w.asked.slice(from);
    if (!since.includes('Game, Moh-rag.') || since.some((line) => /Morag/.test(line))) throw new Error(`asked for ${since.join(' + ') || 'nothing'}`);
    // heard under the name as it is written, which is how the match asks for it
    w.heard.length = 0;
    await w.tap('Hear Morag');
    await w.hears((x) => x.some((line) => /Moh-rag/.test(line)), 'Morag as it was typed');
    from = w.asked.length;
    await w.tap('Say Morag as, Moh-rag');
    await w.page.getByRole('textbox', { name: 'Say It As' }).fill('Morag');
    await w.tap('Record');
    await w.page.getByRole('button', { name: 'Say Morag as', exact: true }).waitFor({ timeout: 8000 });
    await w.quiet();
    since = w.asked.slice(from);
    if (!since.includes('Game, Morag.') || since.some((line) => /Moh-rag/.test(line))) throw new Error(`asked again for ${since.join(' + ') || 'nothing'}`);
  },
  // Francisco, 27 December 2026: "i would also like to be able to edit the player's name"
  'a name edited, in the match being played too': async (w) => {
    await w.open();
    const match = played(5, await w.now() - 200000);
    await w.says({ match, people: ['Morag', 'Sam'] });
    await w.tap('Close the Scoreboard');
    await w.player('Sam');
    await w.rename('Sam', 'Samuel');
    await w.sees('Samuel');
    // told of it, and what it says before it has heard brings nothing back
    const { renames, people, dropped } = await w.told();
    if (renames.length !== 1 || renames[0].to !== 'Samuel' || !people.includes('Samuel') || people.includes('Sam') || !dropped.includes('Sam')) throw new Error(`the Watch is told ${JSON.stringify({ renames, people, dropped })}`);
    await w.says({ match: give(match, 0, {}, (await w.now()) + 1000).match, people: ['Morag', 'Sam'] });
    await w.out();
    await w.page.getByRole('button', { name: /^Samuel/ }).first().waitFor({ timeout: 4000 });
    if (await w.page.getByRole('button', { name: /^Sam,/ }).count()) throw new Error('Sam is back');
    // nothing typed, or the same again, changes nothing
    await w.player('Samuel');
    await w.rename('Samuel', '  ');
    await w.rename('Samuel', 'Samuel');
    await w.sees('Samuel');
    if ((await w.told()).renames.length !== 1) throw new Error('changed for nothing');
  },
  'a name that is somebody else’s': async (w) => {
    await w.open();
    await w.says({ match: played(WON, (await w.now()) - WON * 30000), people: ['Morag', 'Sam', 'Samuel'] });
    await w.player('Sam');
    // they have played each other
    await w.rename('Sam', 'Morag');
    await w.sees('Sam and Morag Are Two Players');
    await w.tap('OK');
    await w.sees('Sam');
    // and one written two ways is one
    await w.rename('Sam', 'samuel');
    await w.sees('Is Sam the Same Player as Samuel?');
    await w.tap('Cancel');
    await w.sees('Sam');
    await w.rename('Sam', 'samuel');
    await w.tap('Merge');
    await w.sees('Samuel');
    await w.out();
    if (await w.page.getByRole('button', { name: /^Samuel/ }).count() !== 1) throw new Error('not one Samuel');
  },
  'a page that can’t be drawn': async (w) => {
    await w.open('?screen=nothing');
    await w.sees('Something Went Wrong');
    await w.tap('Try Again');
    await w.sees('Something Went Wrong');
    await w.tap('Go to the First Page');
    await w.sees(NEW);
  },
  // Francisco, 26 December 2026: "The toss should announce the players; right now it says goes to you or goes to your opponent"
  'a toss as soon as who is playing is chosen': async (w) => {
    await w.voice();
    await w.players(['Morag', 'Sam']);
    await w.begin();
    await w.toss();
    const won = await w.won();
    await w.hears((x) => x.some((line) => line.includes(won)), `${won} named`);
    if (w.heard.some((id) => /^toss_/.test(id))) throw new Error(`said ${w.heard.join(' + ')}`);
    await w.tap('Serve');
    await w.hears((x) => new RegExp(`^${won} .*serve`).test(x[x.length - 1]) && x.some((line) => line.includes(won) && !/serve/.test(line)), 'whoever won named to the end, then what they chose');
  },
  // the coin on its way before the name is there: it is heard to its end, and then whoever won is
  'a toss before the names are recorded': async (w) => {
    await w.page.emulateMedia({ reducedMotion: 'no-preference' });
    await w.voice('slow');
    await w.players(['Morag', 'Sam']);
    await w.begin();
    await w.toss();
    const won = await w.won();
    await w.hears((x) => x.some((line) => line.includes(won)), `${won} named`);
    if (!/^coin/.test(w.heard[0]) || w.heard.some((id) => /^toss_/.test(id))) throw new Error(`heard ${w.heard.join(' + ')}`);
  },
  'a toss in doubles names both of a pair': async (w) => {
    await w.voice();
    await w.players(['Morag', 'Sam', 'Isla', 'Callum'], 'Doubles');
    await w.begin();
    await w.toss();
    const won = (await w.won()).replace(' & ', ' and ');
    await w.hears((x) => x.some((line) => line.includes(won)), `${won} named`);
    await w.quiet();
    // each line asked for once, but for what is only read before others
    const own = w.asked.filter((line) => !['Thirty love.', 'Change ends, please.'].includes(line));
    if (!own.length || new Set(own).size !== own.length) throw new Error(`${w.asked.length} recordings asked for, ${new Set(w.asked).size} of them different`);
  },
  'a name that can’t be recorded is said to be': async (w) => {
    await w.voice('spent');
    await w.players(['Morag', 'Sam']);
    await w.page.getByText('Your ElevenLabs account has no credits left.').waitFor({ timeout: 4000 });
    await w.tap(/^The umpire can’t say/);
    await w.sees('Players’ Names');
    await w.out();
    await w.begin();
    await w.toss();
    await w.hears((x) => x.some((id) => /^toss_(you|to_you|opponent|to_opponent)/.test(id)), 'whoever won, without a name');
  },
  // Francisco, 27 December 2026: "a new match should always have empty players"; and 1 January 2027: "on the "you" section; shouldn't that be pre populated with you already?"
  'a new match with nobody in it but you': async (w) => {
    await w.open();
    await w.tap('New Match');
    await w.sees({ button: 'You, nobody yet' }); // nothing has been played
    await w.tap('Close');
    await w.players(['Morag', 'Sam']);
    await w.tap('Start on Apple Watch');
    const { start } = await w.told();
    if (String(start.setup.players) !== 'Morag,,Sam,') throw new Error(`the Watch was told ${start.setup.players}`);
    const now = await w.now();
    const m = { ...startMatch(start.setup, now), id: start.id };
    await w.says({ match: m });
    await w.sees(BOARD);
    await w.says({ match: endMatch(give(m, 0, {}, now + 1000).match, now + 2000).match });
    await w.says({});
    await w.tap('See the Match');
    await w.sees('Morag v Sam');
    await w.out();
    await w.tap('New Match');
    await w.sees({ button: 'You, Morag' });
    await w.sees({ button: 'Opponent, nobody yet' });
    if ((await w.told()).you !== 'Morag') throw new Error(`the Watch was told ${(await w.told()).you} wears it`);
    // whoever was chosen for one that was left isn't in the next, and whoever is tapped sits opposite
    await w.pick('Sam');
    await w.sees({ button: 'Opponent, Sam' });
    await w.tap('Close');
    await w.tap('New Match');
    await w.sees({ button: 'You, Morag' });
    await w.sees({ button: 'Opponent, nobody yet' });
    // somebody else with your Watch: a tap takes you out, and the next one chosen sits there
    await w.pick('Morag');
    await w.sees({ button: 'You, nobody yet' });
    await w.pick('Sam');
    await w.sees({ button: 'You, Sam' });
    // signed in to The Tennis Broker, before the first match: whoever a group there says you are
    await w.open('?screen=home&past=0&broker=1');
    await w.tap('New Match');
    await w.sees({ button: 'You, Morag' });
    await w.sees({ button: 'Opponent, nobody yet' });
  },
  // Francisco, 27 December 2026: "The app should have a familiar journey like the tennis broker as in with steps before the match"
  'the steps of a new match, there and back': async (w) => {
    await w.open();
    await w.players(['Morag', 'Sam']);
    // back for somebody else
    await w.out();
    await w.sees('Who’s Playing?');
    await w.tap('Opponent, Sam');
    await w.page.getByRole('textbox').first().fill('Priya');
    await w.page.keyboard.press('Enter');
    await w.tap('Continue');
    await w.pick('One Set');
    await w.page.getByRole('switch', { name: 'Sudden-Death Deuce' }).click({ timeout: 4000 });
    await w.begin();
    const { setup } = w.match;
    if (String(setup.players) !== 'Morag,,Priya,' || setup.format.sets !== 1 || !setup.format.deciding) throw new Error(`the Watch was told ${JSON.stringify(setup)}`);
    // who serves first, by hand: play begins with it
    await w.tap('Priya serves first');
    await w.sees(BOARD);
    if ((await w.does()).server !== 1 || w.match.waits || w.match.setup.server !== 1) throw new Error('the wrong side serves');
  },
  'names with no key': async (w) => {
    await w.open();
    await w.players(['Morag', 'Sam']);
    await w.tap(/^The umpire can’t say/);
    await w.sees('ElevenLabs');
    await w.out();
    await w.sees('The Rules');
  },
  // Francisco, 27 December 2026: "Build everything except 15"
  'a match ended because somebody couldn’t go on': async (w) => {
    await w.open();
    await w.says({ match: played(5, await w.now() - 200000) });
    await w.sees(BOARD);
    await w.ends('Sam Retired');
    await w.sees('Morag won');
    await w.page.getByText('Sam couldn’t go on.', { exact: false }).first().waitFor({ timeout: 4000 });
    await w.tap('Edit Match');
    await w.pick('Morag Retired');
    await w.tap('Save');
    await w.sees('Sam won');
  },
  // Francisco, 30 December 2026, offered it: "Yes"
  'a match somebody can’t go on with, closed aloud': async (w) => {
    await w.voice();
    await w.says({ match: games('0101010100', await w.now() - 40 * 25000) });
    await w.sees(BOARD);
    await w.quiet();
    w.heard.length = 0;
    await w.ends('Sam Retired');
    await w.hears((x) => x.length === 2 && /^Sam retires\.$/.test(x[0]) && /^Game, set and match, Morag\.$/.test(x[1]), 'Sam retiring, then who wins');
  },
  'a match stopped for the light, closed aloud with no key': async (w) => {
    await w.open();
    await w.page.exposeFunction('umpirePlays', (id) => { (w.heard = w.heard || []).push(id); });
    await w.page.evaluate(() => {
      window.Audio = function Sound(src) {
        this.play = async () => { window.umpirePlays(src.split('/').pop().split('.')[0]); setTimeout(() => this.onended && this.onended(), 40); };
        this.pause = () => {};
      };
    });
    await w.says({ match: games('0101010100' + '01', await w.now() - 48 * 25000) });
    await w.sees(BOARD);
    w.heard = [];
    await w.ends();
    // the sets, then the games of the one they were in, each a whole recording
    await w.hears((x) => x.length === 3 && /^stops(_b)?$/.test(x[0]) && x[1] === 'sets_1_0' && /^games_all_1/.test(x[2]), 'how it stands as they stop');
  },
  'a match left behind, ended without a word': async (w) => {
    await w.voice();
    await w.says({ match: games('0101010100', await w.now() - 60 * 60000) }); // its last point 43 minutes ago
    await w.sees(BOARD);
    await w.quiet();
    w.heard.length = 0;
    await w.ends();
    await w.sees({ button: 'Edit Match' });
    await new Promise((ok) => { setTimeout(ok, 1500); });
    if (w.heard.length) throw new Error(`said ${w.heard.join(' + ')} to nobody`);
  },
  'a third set they settled with a match tie-break, put right afterwards': async (w) => {
    await w.open();
    await w.says({ match: games('0101010100110101011' + '01', await w.now() - 90 * 60000) });
    await w.sees(BOARD);
    await w.ends();
    await w.sees({ button: 'Edit Match' });
    await w.tap('Edit Match');
    const rule = w.page.getByRole('switch', { name: 'Match Tie-Break' });
    if (await rule.isChecked()) throw new Error('a set begun is a tie-break before anybody says so');
    await rule.click({ timeout: 4000 });
    await w.sees('Match tie-break');
    // nothing of the set that was begun is in it
    const more = w.page.getByLabel('More', { exact: true }); // three sets of two: theirs over yours
    const [theirs, yours] = [more.nth(4), more.nth(5)];
    for (let i = 0; i < 7; i++) await theirs.click({ timeout: 4000 });
    for (let i = 0; i < 10; i++) await yours.click({ timeout: 4000 });
    if (await w.page.getByText('How it ended', { exact: true }).count()) throw new Error('one won 10–7 is asked how it ended');
    await w.tap('Save');
    await w.sees('Morag won');
    await w.page.getByText('10–7', { exact: false }).first().waitFor({ timeout: 4000 });
    // and back to a set, as it was
    await w.tap('Edit Match');
    await w.page.getByRole('switch', { name: 'Match Tie-Break' }).click({ timeout: 4000 });
    await w.sees('Final set');
    await w.page.getByText('How it ended', { exact: true }).waitFor({ timeout: 4000 });
    // what is wrong with scores no match can have is said, and Save waits until it is put right
    const taps = async (label, n, times) => { for (let i = 0; i < times; i++) await w.page.getByLabel(label, { exact: true }).nth(n).click({ timeout: 4000 }); };
    const why = (words) => w.page.getByText(`These scores don’t make a match. ${words}`, { exact: true }).waitFor({ timeout: 4000 });
    await taps('More', 5, 1); // a game of the third
    await taps('Less', 2, 1); // 3–5 in the second
    await why('A set is won by two games, or on a tie-break at 7–6.');
    await taps('More', 3, 3); // 6–5
    await why('A set is won by two games, or on a tie-break at 7–6.');
    await taps('Less', 2, 1); // 6–4: Morag’s, as the first was
    await why('The first two sets already win it, so there was no third.');
    await taps('Less', 5, 1);
    await w.tap('Save');
    await w.sees('Morag won');
    await w.page.waitForFunction(() => document.body.innerText.replace(/\s+/g, ' ').includes('Morag won 6–4 6–4 In straight sets'), null, { timeout: 4000 });
  },
  'the court booked, and the Watch told until when': async (w) => {
    await w.open();
    await w.players(['Morag', 'Sam']);
    await w.tap(/^Court Time/);
    await w.page.getByRole('radio', { name: /^Until/ }).first().click({ timeout: 4000 });
    await w.tap('Start on Apple Watch');
    const { start } = await w.told();
    if (!(start.until > await w.now())) throw new Error(`the Watch was told ${start.until}`);
  },
  'the sample match, all the way in and out': async (w) => {
    await w.open('?screen=home&past=0');
    await w.tab('History');
    await w.tap('Try Sample Matches');
    await w.sees({ button: 'Close the sample matches. Their players and scores are made up.' });
    await w.tap(/^Morag beat Sam 2–6 6–0 10–4/);
    if (await w.page.getByRole('button', { name: 'Match Link' }).count()) throw new Error('a sample match has a link');
    await w.tap('Every Number');
    await w.out();
    // Share is its reel, its picture and its report, each a tap from the others and one Back from the match
    await w.tap('Share');
    await w.sees({ button: 'Make the Reel' });
    await w.page.getByRole('radio', { name: 'Report', exact: true }).first().click({ timeout: 4000 });
    await w.sees({ button: 'Share Report' });
    // its cover takes a colour and a photograph, and a link needs an account
    const cover = () => w.page.evaluate(() => { const f = document.querySelector('iframe[title="Report"]'); const d = f ? f.srcdoc : ''; return d.slice(d.indexOf('<section class="page cover'), d.indexOf('</section>')); });
    if (!(await cover()).includes('class="seam"') || !(await cover()).includes('>Winner<')) throw new Error('the cover has no lines or no winner');
    await w.page.getByRole('radio', { name: 'Sky' }).first().click({ timeout: 4000 });
    await w.page.getByRole('radio', { name: 'The Net' }).first().click({ timeout: 4000 });
    await w.page.waitForFunction(() => { const f = document.querySelector('iframe[title="Report"]'); return !!f && f.srcdoc.includes('<img class="ground" src="data:image/jpeg;base64,') && f.srcdoc.includes('color:#5AC8FA'); }, null, { timeout: 15000 });
    if ((await cover()).includes('class="scan"')) throw new Error('a code nobody asked for');
    // only its cover is shown, and nothing is made until it is shared; then the whole of it is, on that cover
    const shown = await w.page.evaluate(() => document.querySelector('iframe[title="Report"]').srcdoc);
    if ((shown.match(/<section class="page/g) || []).length !== 1) throw new Error('more than the cover is shown');
    if (await w.page.evaluate(() => typeof globalThis.umpireReport === 'string')) throw new Error('a report was made before it was shared');
    await w.tap('Share Report');
    await w.page.waitForFunction(() => typeof globalThis.umpireReport === 'string', null, { timeout: 8000 });
    const whole = await w.page.evaluate(() => globalThis.umpireReport);
    if ((whole.match(/<section class="page/g) || []).length < 3 || !whole.includes('<h2>The match</h2>')) throw new Error('the report that was shared is not the whole of it');
    // its pages wear the cover's colour, and Coach's Notes are its last part until they are turned off
    if (whole.includes('#24744F') || !whole.includes('<h2>Coach’s Notes</h2>')) throw new Error('its pages are another colour than its cover, or have no Coach’s Notes');
    await w.page.getByRole('switch', { name: 'Coach’s Notes' }).click({ timeout: 4000 });
    await w.page.evaluate(() => { globalThis.umpireReport = null; });
    await w.tap('Share Report');
    await w.page.waitForFunction(() => typeof globalThis.umpireReport === 'string', null, { timeout: 8000 });
    if ((await w.page.evaluate(() => globalThis.umpireReport)).includes('Coach’s Notes')) throw new Error('Coach’s Notes are in a report they were turned off for');
    if (whole.slice(whole.indexOf('<section class="page cover'), whole.indexOf('</section>')) !== (await cover())) throw new Error('the report that was shared has another cover than the one shown');
    await w.sees({ button: 'Share Report' });
    if (await w.page.getByText('QR Code').count()) throw new Error('a sample match has a code to scan');
    await w.page.getByRole('radio', { name: 'Picture', exact: true }).first().click({ timeout: 4000 });
    await w.sees({ button: 'Share Picture' });
    for (const shape of ['Story', 'Post', 'Sticker']) await w.page.getByRole('radio', { name: shape, exact: true }).first().click({ timeout: 4000 });
    await w.page.getByRole('radio', { name: 'Reel', exact: true }).first().click({ timeout: 4000 });
    await w.sees({ button: 'Make the Reel' });
    await w.out();
    await w.sees({ button: 'Every Number' });
    await w.out();
    await w.sees('History');
  },
  /* A report of several matches (Francisco, 31 December 2026: "it could be based on the day… also be able to generate reports for the players"):
     from History, the latest day ticked already; for any of those who played; and the same from a player's own page. */
  'one report of a day’s matches, for any of the players': async (w) => {
    await w.open('?screen=home&past=day');
    await w.tab('History');
    await w.tap('Report on several matches');
    await w.sees('Choose Matches');
    await w.sees({ button: 'Continue with 4 Matches' });
    await w.pick(/^The whole of /);
    await w.sees({ button: 'Choose at Least One' });
    await w.pick(/^The whole of /);
    await w.tap('Continue with 4 Matches');
    const cover = () => w.page.evaluate(() => { const all = [...document.querySelectorAll('iframe')]; const d = all.length ? all[all.length - 1].srcdoc : ''; return d.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); });
    const reads = async (words, not) => { for (let i = 0; i < 40; i++) { const x = await cover(); if (x.includes(words) && !(not && x.includes(not))) return; await new Promise((ok) => { setTimeout(ok, 100); }); } throw new Error(`the cover isn't ${words}: ${(await cover()).slice(0, 300)}`); };
    await w.sees({ button: 'Share Report' });
    await reads('Morag &amp; Ewan');
    const first = await cover();
    if (await w.page.evaluate(() => typeof globalThis.umpireReport === 'string')) throw new Error('a report was made before it was shared');
    // hers, from the other side of the net
    await w.page.getByRole('checkbox', { name: 'Priya' }).or(w.page.getByRole('radio', { name: 'Priya' })).first().click({ timeout: 4000 });
    await w.page.waitForFunction((was) => { const all = [...document.querySelectorAll('iframe')]; return all.length && all[all.length - 1].srcdoc.indexOf('Priya') < all[all.length - 1].srcdoc.indexOf('Morag') && was; }, first.length, { timeout: 8000 });
    await w.tap('Share Report');
    await w.page.waitForFunction(() => typeof globalThis.umpireReport === 'string', null, { timeout: 8000 });
    const whole = await w.page.evaluate(() => globalThis.umpireReport);
    if ((whole.match(/<section class="page/g) || []).length < 3) throw new Error('the report that was shared is not the whole of it');
    if (!whole.includes('<h2>Coach’s Notes</h2>')) throw new Error('it has no Coach’s Notes');
    // and back the way it came, with the same ticked; one alone is that match's own report
    await w.out();
    await w.sees({ button: 'Continue with 4 Matches' });
    await w.pick(/^The whole of /);
    await w.page.getByRole('checkbox').nth(1).click({ timeout: 4000 });
    await w.tap('Continue with 1 Match');
    await w.sees({ button: 'Share Report' });
    await w.out();
    await w.out();
    await w.sees('History');
    // from a player's page: that player's matches, and theirs the report
    await w.tab('Players');
    await w.tap(/^Callum/);
    await w.tap('Report for Callum');
    await w.tap(/^Continue with \d Matches/);
    await w.sees({ button: 'Share Report' });
    await reads('Priya &amp; Callum');
    await w.out();
    await w.out();
    await w.sees('Callum');
  },
  /* The sample matches (src/sample.js) are in place of one's own, not among them: what is done to them is theirs alone, and the Watch, the Lock
     Screen and Settings go on with one's own throughout. */
  'a patch is sewn on where it was won, once, and is then on the bag, to open and to share': async (w) => {
    const row = async (name) => { const it = w.page.getByRole('button', { name }).last(); await it.waitFor({ timeout: 9000 }); return it.getAttribute('aria-label'); };
    const none = async (name) => { if (await w.page.getByRole('button', { name }).count()) throw new Error(`there is ${name}`); };
    await w.open();
    const from = await w.now() - 7200000;
    await w.finished(games('000000' + '000000', from));
    await w.tab('Home');
    const won = await row(/^Achievements, /);
    if (won !== 'Achievements, 3 of 12 won, 3 new') throw new Error(`Home says ${won}`);
    await w.tab('History');
    await w.page.getByRole('button', { name: /^Morag beat Sam|^Morag.*Sam.*6/ }).first().click({ timeout: 4000 });
    // sewn on once it has been scrolled to, and seen by then, the match's others with it
    const fresh = w.page.getByRole('button', { name: 'New patch: Golden Set. You won a set without losing a point.' });
    await fresh.scrollIntoViewIfNeeded({ timeout: 4000 });
    await row(/^Love Match patch\. /);
    await row(/^Untouchable patch\. /);
    await w.page.frameLocator('iframe[data-drawn]').locator('canvas').first().waitFor({ timeout: 9000 });
    await w.page.waitForFunction(() => { // its words come in once it has been
      const said = [...document.querySelectorAll('*')].find((x) => !x.children.length && x.textContent === 'You won a set without losing a point.');
      return !!said && Number(getComputedStyle(said.parentElement).opacity) === 1;
    }, null, { timeout: 15000 }).catch(() => { throw new Error('it was never sewn on'); });
    await w.out();
    await w.tab('Home');
    await row('Achievements, 3 of 12 won');
    // the next time the match is opened it is a row, as the others are
    await w.tab('History');
    await w.page.getByRole('button', { name: /^Morag beat Sam|^Morag.*Sam.*6/ }).first().click({ timeout: 4000 });
    await row(/^Golden Set patch\. /);
    await none(/^New patch: /);
    await w.out();
    // those just for fun are not of the twelve, and are new as any other is
    await w.finished(games('111111' + '0111111', from + 3600000));
    await w.tab('Home');
    await row('Achievements, 3 of 12 won, 3 new');
    await w.tap(/^Achievements, /);
    await w.sees('Achievements');
    await w.page.getByText('3 of 12 won', { exact: true }).waitFor({ timeout: 4000 });
    await w.tap(/^Giant Killer\. .* Not won yet\.$/);
    await w.sees('Giant Killer');
    await none('Share Patch');
    await w.out();
    await w.tap(/^Love Match\. .* Won once\.$/); // on the bag
    await w.sees('Love Match');
    await w.tap('Share Patch');
    await w.sees('Shape');
    // what is seen is the picture itself, and not the soft bag that is there until it has been drawn
    await w.page.waitForFunction(() => {
      const of = [...document.querySelectorAll('iframe[data-drawn]')].at(-1);
      if (!of) return false;
      const { left, top, width, height } = of.getBoundingClientRect();
      return width > 100 && document.elementsFromPoint(left + width / 2, top + height / 2)[0] === of;
    }, null, { timeout: 9000 }).catch(() => { throw new Error('something lies over the picture to share'); });
    if (!(await w.page.frameLocator('iframe[data-drawn]').last().locator('canvas').count())) throw new Error('there is no picture');
    await w.page.getByRole('radio', { name: 'Sticker' }).click({ timeout: 4000 });
    await w.out();
    await w.sees('Love Match');
    await w.tap(/^Morag beat Sam 6–0 6–0\. /); // the match it was won in
    await row(/^Love Match patch\. /);
  },
  'the whole bag is there to share once there is a patch on it, and says what is on it': async (w) => {
    await w.open();
    const from = await w.now() - 9000000;
    await w.finished(games('1010101011' + '1010101011', from)); // one that gives none
    await w.tap(/^Achievements/);
    await w.sees('Achievements');
    await w.page.getByText('Each patch you win is sewn on your bag.', { exact: true }).waitFor({ timeout: 4000 });
    if (await w.page.getByRole('button', { name: 'Share Bag' }).count()) throw new Error('an empty bag is there to share');
    await w.out();
    const bag = async (label) => {
      await w.tap(/^Achievements/);
      await w.tap('Share Bag');
      await w.sees('Shape');
      const there = () => w.page.evaluate(() => [...document.querySelectorAll('iframe[data-drawn]')].map((x) => x.title)); // (the bag on the page behind it is one too)
      for (const until = Date.now() + 9000; !(await there()).includes(label);) { if (Date.now() > until) throw new Error(`it says ${(await there()).join(' · ')}`); await new Promise((ok) => setTimeout(ok, 100)); }
      for (const [name, there] of [['Story', 1], ['Post', 1], ['Sticker', 0]]) if ((await w.page.getByText(name, { exact: true }).count() > 0) !== !!there) throw new Error(`${name}: ${there ? 'isn’t' : 'is'} there`);
      await w.out(); await w.out();
    };
    await w.finished(games('111111' + '0111111', from + 2400000));
    // the last thing shared was a sticker, which a whole bag can't be
    await w.tap(/^Achievements/);
    await w.tap(/^Doughnut\. .* Once\.$/);
    await w.tap('Share Patch');
    await w.page.getByRole('radio', { name: 'Sticker' }).click({ timeout: 4000 });
    await w.out(); await w.out(); await w.out();
    await bag('A tennis bag with 3 patches on it. The best of my tennis is still to come. All 12 still to win.');
    await w.finished(games('000000' + '000000', from + 5400000));
    await bag('A tennis bag with 6 patches on it. The best of my tennis, and the bits we don’t talk about. 3 of 12 won.');
  },
  'a story of the bag, or of a patch, can be a video, and that is remembered': async (w) => {
    await w.open();
    await w.finished(games('000000' + '000000', await w.now() - 7200000));
    const radio = (name) => w.page.getByRole('radio', { name, exact: true });
    const there = async (name, yes) => { if ((await w.page.getByRole('button', { name, exact: true }).count() > 0) !== yes) throw new Error(`${name} ${yes ? 'isn’t' : 'is'} there`); };
    const drawn = async (label) => { for (const until = Date.now() + 9000; !(await w.page.evaluate(() => [...document.querySelectorAll('iframe[data-drawn]')].map((x) => x.title))).some((x) => label.test(x));) { if (Date.now() > until) throw new Error(`no ${label}`); await new Promise((ok) => setTimeout(ok, 100)); } };
    await w.tap(/^Achievements/);
    await w.tap('Share Bag');
    await radio('Picture').waitFor({ timeout: 4000 });
    await there('Share Bag', true); await there('Make the Video', false);
    await radio('Video').click({ timeout: 4000 });
    await w.page.getByText('Five seconds. A ball bounces in and comes to rest beside your bag.', { exact: true }).waitFor({ timeout: 4000 });
    // the umpire's call is on until it is turned off, music is off until it is turned on, and with neither there is only the ball
    const sound = (name) => w.page.getByRole('switch', { name, exact: true }).isChecked({ timeout: 4000 });
    if (!(await sound('Umpire’s Voice')) || await sound('Music')) throw new Error('not the umpire alone to begin with');
    await w.page.getByRole('switch', { name: 'Umpire’s Voice', exact: true }).click({ timeout: 4000 });
    await w.page.getByText('You hear only the ball, so there’s room for a song of your own.', { exact: true }).waitFor({ timeout: 4000 });
    await there('Make the Video', true);
    await drawn(/comes to rest beside the bag\.$/);
    // a post is a picture, and the story is a video again after it
    await radio('Post').click({ timeout: 4000 });
    if (await w.page.getByRole('switch', { name: 'Music', exact: true }).count()) throw new Error('a picture has a sound');
    await w.page.getByText('A picture for a post.', { exact: true }).waitFor({ timeout: 4000 });
    if (await radio('Video').count()) throw new Error('a post can be a video');
    await there('Make the Video', false);
    await radio('Story').click({ timeout: 4000 });
    // a browser can't make one, and the page says what can still be done
    await w.tap('Make the Video');
    await w.page.getByText(/You can still share a picture\.$/).waitFor({ timeout: 4000 });
    await radio('Picture').click({ timeout: 4000 });
    await w.page.getByText(/You can still share a picture\.$/).waitFor({ state: 'detached', timeout: 4000 }); // what went wrong isn't said of a picture
    await radio('Video').click({ timeout: 4000 });
    await w.out(); await w.out();
    await w.tap(/^Achievements/);
    await w.tap(/^Love Match\. .* Won once\.$/);
    await w.tap('Share Patch');
    await w.page.getByText('Five seconds. A ball bounces past, then the picture moves in on your patch.', { exact: true }).waitFor({ timeout: 4000 });
    if (await sound('Umpire’s Voice')) throw new Error('the umpire, turned off, is back');
    await drawn(/A tennis ball bounces past\.$/);
  },
  'Pride is sewn on with three taps, kept, and there to share, whatever was won': async (w) => {
    const sewn = () => w.page.getByText('Sewn on your bag', { exact: true }).waitFor({ timeout: 4000 });
    const shares = async (yes, when) => { if ((await w.page.getByRole('button', { name: 'Share Patch' }).count() > 0) !== yes) throw new Error(`${yes ? 'there is no way' : 'there is a way'} to share it ${when}`); };
    await w.page.emulateMedia({ reducedMotion: 'no-preference' });
    await w.open();
    await w.finished(games('0101010100' + '0101010100', await w.now() - 7200000));
    await w.tab('Home');
    await w.tap(/^Achievements, 1 of 12 won, 1 new$/);
    await w.tap(/^Pride\. .* Not sewn on yet\.$/);
    await w.page.getByText('Tap the patch three times to sew it on', { exact: true }).waitFor({ timeout: 4000 });
    await w.page.locator('iframe').last().waitFor({ timeout: 4000 });
    for (let i = 0; i < 2; i++) await w.tap('The Pride patch');
    await w.later(12000);
    await shares(false, 'after two taps');
    await w.tap('The Pride patch');
    await shares(false, 'before it is sewn on');
    await w.page.getByRole('button', { name: 'Share Patch' }).waitFor({ timeout: 15000 });
    await sewn();
    await w.tap('Share Patch');
    await w.sees('Shape');
    if (await w.page.getByText('Names', { exact: true }).count()) throw new Error('it asks whose names to show');
    await w.out();
    await w.out();
    // in its colours on the shelf and on the bag; and neither one of the twelve nor new
    const both = async () => { await w.page.getByRole('button', { name: /^Pride\. .* Sewn on your bag\.$/ }).nth(1).waitFor({ timeout: 4000 }); };
    await both();
    await w.out();
    await w.tap(/^Achievements, 1 of 12 won$/);
    await both();
    await w.tap(/^Pride\. .* Sewn on your bag\.$/);
    await sewn();
    await shares(true, 'the next time');
  },
  'with Reduce Motion Pride is there at once, and left as it is sewn it is on the bag all the same': async (w) => {
    await w.open();
    await w.finished(games('0101010100' + '0101010100', await w.now() - 7200000));
    await w.tab('Home');
    await w.tap(/^Achievements, /);
    await w.tap(/^Pride\. .* Not sewn on yet\.$/);
    for (let i = 0; i < 3; i++) await w.tap('The Pride patch');
    await w.page.getByRole('button', { name: 'Share Patch' }).waitFor({ timeout: 1500 });
    await w.page.emulateMedia({ reducedMotion: 'no-preference' });
    await w.open();
    await w.finished(games('0101010100' + '0101010100', await w.now() - 7200000));
    await w.tab('Home');
    await w.tap(/^Achievements, /);
    await w.tap(/^Pride\. .* Not sewn on yet\.$/);
    for (let i = 0; i < 3; i++) await w.tap('The Pride patch');
    await w.out();
    await w.page.getByRole('button', { name: /^Pride\. .* Sewn on your bag\.$/ }).nth(1).waitFor({ timeout: 4000 });
  },
  'a season started counts from there, and nothing of the one before it is lost': async (w) => {
    const sum = async () => { const all = await w.page.getByRole('header').or(w.page.getByRole('heading')).evaluateAll((x) => x.map((e) => e.getAttribute('aria-label') || e.textContent)); return (all.join(' | ').match(/\d+ of \d+ match(?:es)? won/) || ['none'])[0]; };
    const row = async (name) => { const it = w.page.getByRole('button', { name }).last(); await it.waitFor({ timeout: 4000 }); return it.getAttribute('aria-label'); };
    const choose = async (which) => { await w.tap(/^Season: /); await w.page.getByRole('menuitem', { name: which, exact: true }).click({ timeout: 4000 }); };
    const gone = async (name) => { if (await w.page.getByRole('button', { name }).count()) throw new Error(`there is still ${name}`); };
    await w.open('?screen=home&past=trend');
    const before = await sum();
    await w.tab('Players');
    const ewan = await row(/^Ewan/);
    await w.tab('History');
    await gone(/^Season: /); // nothing about seasons until there is one, but the way to them
    await w.tap('Seasons');
    await w.tap('Start a New Season');
    await w.tap(/^Name, /);
    await w.page.getByRole('textbox').last().fill('Club Season');
    await w.tap('Save');
    await w.page.getByRole('checkbox').nth(3).click({ timeout: 4000 }); // with a day already played
    await w.tap('Start Club Season');
    await row(/^Club Season, being played now\./);
    await w.out();
    await row('Season: Club Season');
    await w.tab('Home');
    const now = await sum();
    if (now === before || !/ of 3 /.test(now)) throw new Error(`Home says ${now}, and ${before} before it`);
    // Trends and Players are of it too
    await w.tab('Trends');
    await row('Season: Club Season');
    await w.tab('Players');
    if ((await row(/^Ewan/)) === ewan) throw new Error(`Players still says ${ewan}`);
    // every match, and the season before, are a tap away, for all three pages at once
    await choose('All Matches');
    if ((await row(/^Ewan/)) !== ewan) throw new Error('with every match it isn’t as it was');
    await w.tab('History');
    await row('Season: All Matches');
    // back to the one being played by going Home
    await w.tab('Home');
    await w.tab('History');
    await row('Season: Club Season');
    // and another begun with the next match: nothing in it yet, and the last one's matches one tap from Home
    await choose('Seasons…');
    await w.tap('Start a New Season');
    await w.page.getByRole('button', { name: /^Start (?!a New)/ }).last().click({ timeout: 4000 });
    await w.out();
    await w.tab('Home');
    await w.page.getByText('It starts with your next match.').waitFor({ timeout: 4000 });
    await w.tap(/^Club Season/);
    await row('Season: Club Season');
    await w.finished({ ...played(WON, await w.now() - 900000), id: new Date(await w.now() + 1000).toISOString() });
    await w.tab('Home');
    if ((await sum()) !== '1 of 1 match won') throw new Error(`the next match isn't the first of it: ${await sum()}`);
    // both deleted, from its page and then with a swipe in the list, everything is as it was, and the match since
    await w.tab('History');
    for (let i = 0; i < 2; i++) {
      await w.tap('Seasons, ' + (3 - i));
      if (i) { await w.swipe(/, being played now\./, -260); } else { await w.tap(/, being played now\./); await w.tap('Delete Season'); }
      await w.page.getByText('No match is deleted.').last().waitFor({ timeout: 4000 });
      await w.page.getByRole('button', { name: 'Delete', exact: true }).last().click({ timeout: 4000 });
      await w.sees('Seasons');
      await w.out();
    }
    await gone(/^Season: /);
    await w.tab('Home');
    const [won, of] = before.match(/\d+/g).map(Number);
    if ((await sum()) !== `${won + 1} of ${of + 1} matches won`) throw new Error(`deleted, Home says ${await sum()}, and it was ${before}`);
  },
  'a match is archived with a swipe to the right, counts nowhere, and is put back': async (w) => {
    const sum = async () => { const all = await w.page.getByRole('header').or(w.page.getByRole('heading')).evaluateAll((x) => x.map((e) => e.getAttribute('aria-label') || e.textContent)); return (all.find((t) => / won$/.test(t)) || '').trim(); };
    const count = () => w.page.getByRole('button', { name: /^Archived, / }).last().getAttribute('aria-label', { timeout: 4000 });
    await w.open('?screen=home&past=trend');
    const before = await sum();
    const [won, of] = before.match(/\d+/g).map(Number);
    await w.tab('History');
    const results = () => w.page.getByRole('button', { name: /\b(beat|played|retired)\b/ });
    const all = await results().count();
    const latest = await results().first().getAttribute('aria-label');
    // a short swipe shows Archive, and a tap on the row closes it again; a long one archives it there and then
    await w.swipe(latest, 100);
    await w.page.getByText('Archive', { exact: true }).first().waitFor({ state: 'visible', timeout: 4000 });
    if (!(await results().first().getAttribute('aria-label')).startsWith(latest)) throw new Error('the swipe opened it');
    await results().first().click();
    await w.sees({ button: latest });
    await w.swipe(latest, 300);
    if ((await count()) !== 'Archived, 1') throw new Error(`History says ${await count()}`);
    if ((await results().count()) !== all - 1) throw new Error('it is still among the others');
    await w.tab('Home');
    const then = await sum();
    if (!then.includes(` of ${of - 1} `)) throw new Error(`Home says ${then}, and it was ${before}`);
    // it has its page, which says so, and can be archived and put back from Every Number too
    await w.tab('History');
    await w.tap('Archived, 1');
    await w.tap(latest);
    await w.page.getByText('Archived, so it isn’t in your statistics.').waitFor({ timeout: 4000 });
    await w.tap(/^Put Match Back/);
    await w.out();
    await w.sees('History');
    // with Archive touched, once it shows
    await w.swipe(latest, 100);
    await w.page.getByText('Archive', { exact: true }).first().click({ timeout: 4000 });
    if ((await count()) !== 'Archived, 1') throw new Error('not with Archive touched');
    await w.tap('Archived, 1');
    await w.swipe(latest, 300);
    await w.tap(latest);
    await w.tap(/^Every Number/);
    await w.tap(/^Archive Match/);
    if ((await count()) !== 'Archived, 1') throw new Error('not from Every Number');
    // the last one put back, there is nothing to show
    await w.tap('Archived, 1');
    await w.swipe(latest, 300);
    await w.sees({ button: latest });
    if (await w.page.getByRole('button', { name: /^Archived, / }).count()) throw new Error('there is still an Archived row');
    await w.tab('Home');
    if ((await sum()) !== before) throw new Error(`put back, Home says ${await sum()}, and it was ${before}`);
    if (!won) throw new Error('nothing won');
  },
  'sample matches, and one’s own as they were': async (w) => {
    const close = 'Close the sample matches. Their players and scores are made up.';
    const reads = (words) => w.page.getByText(words, { exact: true }).first().waitFor({ state: 'visible', timeout: 4000 });
    const mine = async () => {
      await w.page.getByRole('header', { name: '1 of 1 match won' }).or(w.page.getByRole('heading', { name: '1 of 1 match won' })).first().waitFor({ state: 'visible', timeout: 4000 });
      if (await w.page.getByRole('button', { name: close }).count()) throw new Error('one’s own matches are said to be samples');
    };
    await w.open();
    const own = played(WON, (await w.now()) - HOUR);
    own.setup.players = [['Ailsa', ''], ['Lewis', '']];
    await w.says({ people: ['Ailsa', 'Lewis'], finished: own });
    await mine();
    const told = JSON.stringify((await w.told()).people);
    // from Settings, whenever nothing is being played, and on to the first page
    await w.tap('Settings');
    await w.tap('Try Sample Matches');
    await w.sees({ button: close });
    await reads('Sample Matches');
    await w.page.getByRole('header', { name: '9 of 14 matches won' }).or(w.page.getByRole('heading', { name: '9 of 14 matches won' })).first().waitFor({ state: 'visible', timeout: 4000 });
    // every place says so, and none has one's own among them
    for (const [place, has] of [['Players', /^Callum/], ['Trends', /^First serves in: 66%/], ['History', /^Records, 10/], ['Home', /^Morag, won 9 of 14/]]) {
      await w.tab(place);
      await w.sees({ button: close });
      await w.page.getByRole('button', { name: has }).first().waitFor({ state: 'visible', timeout: 4000 });
      if (/Ailsa|Lewis/.test(await w.page.innerText('body'))) throw new Error(`${place} has one’s own among the samples`);
    }
    // a match deleted, a player's name changed and another added, all of it among them
    await w.tab('History');
    await w.tap(/^Morag beat Sam 2–6 6–0 10–4/);
    await w.tap('Every Number');
    await w.tap('Delete Match');
    await w.tap('Delete');
    await reads('13');
    await w.tab('Players');
    await w.tap(/^Fiona/);
    await w.tap('Edit Fiona’s name');
    await w.page.getByRole('textbox').last().fill('Rhona');
    await w.tap('Save');
    await w.sees('Rhona');
    await w.out();
    await w.tap('Add Player');
    await w.page.getByRole('textbox').last().fill('Callum Reid');
    await w.tap('Add');
    await w.page.getByRole('button', { name: /^Callum Reid/ }).first().waitFor({ state: 'visible', timeout: 4000 });
    // Settings are of one's own, and close them too
    await w.tap('Settings');
    await reads('0 of 2');
    await w.tap('Close Sample Matches');
    await mine();
    await w.tab('Players');
    if (/Rhona|Fiona|Callum|Morag/.test(await w.page.innerText('body'))) throw new Error('a sample player is among one’s own');
    if (JSON.stringify((await w.told()).people) !== told) throw new Error(`the Watch was told of them: ${JSON.stringify((await w.told()).people)}`);
    // closed from the page they are on, which stays; opened again they are as they first were
    await w.tab('Trends');
    await reads('How your tennis is changing appears here from your second match.');
    await w.tap('Try Sample Matches');
    await w.sees('Getting better');
    await w.tap(/^First serves in: 66%/);
    await w.sees('What it means');
    await w.out();
    await w.tab('Home');
    await w.page.getByRole('header', { name: '9 of 14 matches won' }).or(w.page.getByRole('heading', { name: '9 of 14 matches won' })).first().waitFor({ state: 'visible', timeout: 4000 });
    await w.tab('Trends');
    await w.tap(close);
    await reads('How your tennis is changing appears here from your second match.');
    // opened again with them showing, the app is on one's own (that no file has them is test/samplekept.test.mjs's to say)
    await w.tap('Try Sample Matches');
    await w.sees({ button: close });
    await w.page.reload();
    await w.sees({ button: 'Try Sample Matches' });
    if (await w.page.getByRole('button', { name: close }).count()) throw new Error('the app opened on the samples');
  },
  // the group at the top has New Match in it once there are matches: tapped in the moment it comes, each is still the one tapped (ui/actions.js)
  'a button tapped as its group grows with the samples is the one tapped': async (w) => {
    for (const [which, opens] of [['New Match', 'Who’s Playing?'], ['Settings', 'Settings']]) {
      await w.open();
      await w.page.evaluate((name) => {
        const all = () => [...document.querySelectorAll('[role=button]')];
        const watch = new MutationObserver(() => {
          if (!all().some((x) => /^Close the sample/.test(x.getAttribute('aria-label') || ''))) return;
          watch.disconnect();
          const it = all().filter((x) => x.getAttribute('aria-label') === name).pop();
          const r = it.getBoundingClientRect();
          for (const what of ['mousedown', 'mouseup', 'click']) it.dispatchEvent(new MouseEvent(what, { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0, buttons: what === 'mousedown' ? 1 : 0, detail: 1 }));
        });
        watch.observe(document.body, { subtree: true, childList: true, attributes: true });
      }, which);
      await w.tap('Try Sample Matches');
      await w.sees(opens);
    }
  },
  'a match of one’s own takes the place of the samples': async (w) => {
    const close = { button: 'Close the sample matches. Their players and scores are made up.' };
    const gone = async (when) => { if (await w.page.getByRole('button', { name: close.button }).count()) throw new Error(`still showing the samples ${when}`); };
    await w.open();
    await w.tap('Try Sample Matches');
    await w.sees(close);
    // New Match is one's own: nobody to choose from yet, and none of theirs
    await w.tap('New Match');
    await w.sees('Who’s Playing?');
    if (/Morag|Callum|Fiona/.test(await w.page.innerText('body'))) throw new Error('New Match offers a sample player');
    await w.out();
    await w.sees('Umpire');
    await gone('after New Match');
    // one begun on the Watch while a sample match's report is being looked at
    await w.tap('Try Sample Matches');
    await w.tab('History');
    await w.tap(/^Morag beat Sam 2–6 6–0 10–4/);
    await w.tap('Share');
    await w.sees({ button: 'Make the Reel' });
    await w.says({ match: played(5, (await w.now()) - 180000) });
    await w.sees('History');
    await gone('with a match being played');
    await w.tab('Home');
    await w.sees('Playing Now');
    // nor are they offered while it is
    await w.tap('Settings');
    await w.sees('Settings');
    if (await w.page.getByRole('button', { name: /Sample Matches/ }).count()) throw new Error('offered while a match is being played');
    await w.out();
    // and one that ended before a word of it came
    await w.open();
    await w.tap('Try Sample Matches');
    await w.finished(played(WON, (await w.now()) - HOUR));
    await w.page.getByRole('header', { name: '1 of 1 match won' }).or(w.page.getByRole('heading', { name: '1 of 1 match won' })).first().waitFor({ state: 'visible', timeout: 4000 });
    await gone('after a match of one’s own');
    // begun on the Watch with the samples on the first page, it opens on its scoreboard
    await w.open();
    await w.tap('Try Sample Matches');
    await w.sees(close);
    await w.says({ match: played(5, (await w.now()) - 180000) });
    await w.sees({ button: 'End Match' });
  },
  'a report of a match Apple’s model wrote up can be shared': async (w) => {
    await w.open('?screen=report&summary=apple');
    await w.sees({ button: 'Share Report' });
    await w.page.waitForTimeout(1200);
    const grey = () => w.page.evaluate(() => { const b = [...document.querySelectorAll('[role="button"]')].find((x) => /Share Report|Making the Report/.test(x.textContent)); return !b || b.getAttribute('aria-disabled') === 'true' || !/Share Report/.test(b.textContent); });
    if (await grey()) throw new Error('Share Report cannot be tapped');
    if (await w.page.evaluate(() => typeof globalThis.umpireReport === 'string')) throw new Error('a report was made before it was shared');
    await w.tap('Share Report');
    await w.page.waitForFunction(() => typeof globalThis.umpireReport === 'string', null, { timeout: 8000 });
    await w.page.evaluate(() => { globalThis.umpireReport = undefined; });
    await w.page.waitForTimeout(2000);
    if (await w.page.evaluate(() => typeof globalThis.umpireReport === 'string')) throw new Error('the report was made again by itself');
    if (await grey()) throw new Error('Share Report cannot be tapped again');
    await w.out();
  },
  /* Coach's Notes by Apple's model (Francisco, 1 January 2027: "The coach notes, on the .pdf report should all be AI"): how far the writing is, under
     the switch and on the button once it is tapped, whose words they are once it has, and the same on the page that is shared. */
  'Coach’s Notes say how far Apple’s model is with them, and whose words they are': async (w) => {
    await w.open('?screen=report&notes=writing');
    await w.page.getByRole('switch', { name: 'Coach’s Notes' }).waitFor({ state: 'visible', timeout: 4000 });
    if (!(await w.page.getByLabel('Apple Intelligence is writing them, 2 of 6.').count())) throw new Error('it doesn’t say how far the notes are');
    await w.tap('Share Report');
    await w.page.getByText('Writing the Notes, 2 of 6…').first().waitFor({ state: 'visible', timeout: 4000 });
    await w.page.waitForTimeout(800);
    if (await w.page.evaluate(() => typeof globalThis.umpireReport === 'string')) throw new Error('the report was made before its notes were written');
    await w.open('?screen=report&notes=apple');
    await w.sees({ button: 'Written by Apple Intelligence' });
    await w.tap('Share Report');
    await w.page.waitForFunction(() => typeof globalThis.umpireReport === 'string', null, { timeout: 8000 });
    const made = await w.page.evaluate(() => globalThis.umpireReport);
    const notes = made.slice(made.indexOf('<h2>Coach’s Notes</h2>'));
    if (!/^<h2>Coach’s Notes<\/h2><p class="say"><svg class="ai"/.test(notes) || !notes.includes('Written by Apple Intelligence, which read your figures')) throw new Error('the page doesn’t say whose words the notes are');
    // turned off, they are neither waited for nor there
    await w.open('?screen=report&notes=writing');
    await w.page.getByRole('switch', { name: 'Coach’s Notes' }).click();
    await w.tap('Share Report');
    await w.page.waitForFunction(() => typeof globalThis.umpireReport === 'string', null, { timeout: 8000 });
    if ((await w.page.evaluate(() => globalThis.umpireReport)).includes('<h2>Coach’s Notes</h2>')) throw new Error('notes that were turned off are on the page');
  },
  /* Trends, one of the app's places: each figure the way to its closer look, each look the way back, and the singles or doubles alone. */
  'trends, its closer looks, and back': async (w) => {
    await w.open('?screen=home&past=trend');
    const reads = (words) => w.page.getByText(words, { exact: true }).first().waitFor({ state: 'visible', timeout: 4000 });
    await w.tab('Trends');
    await w.sees('Trends');
    await reads('Your last 5 matches against the 5 before them.');
    await w.sees('Getting better');
    for (const [row, has] of [['Return and pressure', 'What happens next'], ['As the match goes on', 'Set by set'], ['Effort', 'Work rate']]) {
      await w.tap(new RegExp(`^${row}$`));
      await w.sees(has);
      await w.out();
      await w.sees('Look closer');
    }
    await w.page.getByRole('radio', { name: 'Doubles', exact: true }).click({ timeout: 4000 });
    await reads('Three matches so far.');
    await w.sees('So far');
    await w.tap(/^Serve$/);
    await w.sees('Points won returning, in doubles');
    await w.out();
    await w.sees('So far');
    // its own page's buttons, and on to another place and back to the doubles
    await w.tap('Settings');
    await w.sees('Settings');
    await w.out();
    await w.tab('History');
    await w.sees('History');
    if (await w.page.getByRole('button', { name: /^Trends/ }).count()) throw new Error('History still has a row for Trends');
    await w.tab('Trends');
    await w.sees('So far');
    // before there is a second match it says what comes
    await w.open('?screen=home&past=0');
    await w.tab('Trends');
    await reads('How your tennis is changing appears here from your second match.');
  },
  /* Trends itself is opened by a paragraph on all of it (Francisco, 31 December 2026: "I'm at the trends section, shouldn't it use AI?"):
     Apple's model's with its sparkles, faint lines while it is being written, and Umpire's own without them. */
  'Trends says what it all comes to, and whose words they are': async (w) => {
    const mark = () => w.page.getByRole('button', { name: 'Written by Apple Intelligence', exact: true }).count();
    const words = /^\s*You’ve won 4 of your last 5 matches, against 2 of the 5 before\./;
    await w.open('?screen=trends&past=trend&insight=apple');
    await w.page.getByText(words).first().waitFor({ timeout: 4000 });
    if (await mark() !== 1) throw new Error('Apple’s words have no sparkles');
    await w.open('?screen=trends&past=trend&insight=writing');
    await w.page.getByLabel('Apple Intelligence is writing how your tennis is going').first().waitFor({ timeout: 4000 });
    await w.open('?screen=trends&past=trend');
    await w.page.getByText(words).first().waitFor({ timeout: 4000 });
    if (await mark()) throw new Error('Umpire’s own words have Apple’s sparkles');
    await w.page.getByRole('radio', { name: 'Doubles', exact: true }).click({ timeout: 4000 });
    await w.page.getByText(/^You’ve won \d of your 3 matches so far/).first().waitFor({ timeout: 4000 });
  },
  /* A figure tapped says what it means in a sheet over the page, from Trends with a closer look to go on to, where a figure is tapped
     again as the sheet's next page; and every row and chart of a closer look has its own. */
  'what a figure means, from Trends and from a closer look': async (w) => {
    await w.open('?screen=trends&past=trend');
    const means = async () => { for (const part of ['What it means', 'One thing to try', 'What usually moves it']) await w.sees(part); };
    await w.tap(/^First serves in: 66%/);
    await means();
    await w.tap(/^Serve$/);
    await w.sees('Behind it');
    await w.tap(/^Won on second serve/);
    await w.page.getByText('Swing just as fast.', { exact: true }).waitFor({ timeout: 4000 });
    await w.out();
    await w.sees('Behind it');
    await w.out();
    await means();
    await w.out();
    await w.sees('Getting better');
    await w.tap(/^Points won: 55%/);
    await means();
    await w.out();
    for (const [row, asks] of [
      ['Serve', [/^What First serves in means/, /^Service games held/, /^What Points won serving, by court means/, /^What Points won returning, in doubles means/]],
      ['Return and pressure', [/^What Break points won means/, /^Tie-breaks/, /^Deciding sets/, /^After a double fault/, /^After a long game lost/]],
      ['As the match goes on', [/^What Set by set means/, /^What Points won, by the clock means/, /^What Games you won, by their length means/]],
      ['Effort', [/^What Average heart rate means/, /^First serves in/, /^On big points/, /^Distance an hour/, /^Fall between points/]],
    ]) {
      await w.tap(new RegExp(`^${row}$`));
      for (const ask of asks) { await w.tap(ask); await means(); await w.out(); }
      await w.out();
      await w.sees('Look closer');
    }
  },
  /* The app opened for the first time, with the server's part and iPhone's sheet played by this script: signed up, on without an account, and signed in */
  'opened for the first time, and an account made': async (w) => {
    const asked = [];
    await w.page.addInitScript(() => { window.umpirePasskey = true; });
    await w.page.route('**/api/**', async (route) => {
      const request = route.request();
      const what = `${request.method()} ${new URL(request.url()).pathname.split('/')[2]}`;
      asked.push([what, request.postDataJSON()]);
      await route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { 'POST passkey': { rp: { id: 'x' }, rpId: 'x', challenge: 'x', user: { id: 'x', name: 'Ailsa' } }, 'POST join': { token: 'one', name: 'Ailsa' }, 'GET matches': { rev: 1, matches: [], gone: [] } }[what] || {} });
    });
    await w.open('?first=1');
    await w.sees({ button: 'Create Account' });
    if (await w.page.getByRole('tab').count()) throw new Error('the app’s places are there beside it');
    await w.tap('Create Account');
    await w.sees('Your First Name');
    if (await w.page.getByRole('button', { name: 'Continue' }).getAttribute('aria-disabled') !== 'true') throw new Error('it goes on without a name');
    await w.page.getByLabel('Your first name').fill(' ailsa ');
    await w.tap('Continue');
    await w.sees('Terms of Service');
    await w.sees('Privacy Policy');
    // back to the name, which is as it was left
    await w.tap('Disagree');
    if (!/ailsa/i.test(await w.page.getByLabel('Your first name').inputValue())) throw new Error('the name typed is gone');
    await w.tap('Continue');
    await w.tap('Agree');
    await w.sees('Your Passkey');
    if (asked.length) throw new Error(`asked of the server before the last step: ${JSON.stringify(asked)}`);
    await w.tap('Create Account');
    await w.sees('Welcome, Ailsa.');
    if (asked[0][0] !== 'POST passkey' || !asked[0][1].new || asked[1][0] !== 'POST join' || !/ailsa/i.test(asked[1][1].name)) throw new Error(JSON.stringify(asked.slice(0, 2)));
    // the first match has its player already
    await w.tap('New Match');
    await w.sees({ button: /^You, Ailsa/ });
    await w.tap('Close');
    // and signed out of, it is back to the first screen
    await w.tap('Settings');
    await w.tap(/^Your Account/);
    await w.tap('Sign Out');
    await w.page.getByRole('button', { name: 'Sign Out' }).last().click();
    await w.sees({ button: 'Not Now' });
    await w.tap('Not Now');
    await w.sees(NEW);
  },
  'opened for the first time, and on without an account': async (w) => {
    await w.open('?first=1');
    await w.tap('Create Account');
    await w.sees('Your First Name');
    await w.tap('Close');
    await w.tap('Not Now');
    await w.sees(NEW);
    await w.tap('Settings');
    await w.tap(/^Your Account/);
    // from there it is the same screen and the same steps, and Not Now is back to Settings
    await w.sees(/on every court/);
    await w.sees({ button: 'Sign In' });
    await w.tap('Create Account');
    await w.sees('Your First Name');
    await w.tap('Back');
    await w.tap('Not Now');
    await w.sees({ button: /^Your Account/ });
  },
  'a match begun on Apple Watch before the first screen is answered': async (w) => {
    await w.open('?first=1');
    await w.sees({ button: 'Create Account' });
    await w.says({ match: startMatch(SETUP, await w.now()) });
    await w.sees(BOARD);
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
  },
  /* A match followed from its link as it is played (src/account.js), the server's part and Apple's model's played by this script: it is sent
     after each point, and once a game is over so are the three sentences written of it (src/followed.js): that they are being written, then
     what was right of them, never a name, and none where the model doesn't answer. */
  'a match followed live, with what Apple’s model writes of it': async (w) => {
    const sent = [];
    let how = 'well';
    let asked = 0;
    await w.page.addInitScript(() => { window.umpirePasskey = true; });
    await w.page.route('**/api/**', async (route) => {
      const request = route.request();
      const what = `${request.method()} ${new URL(request.url()).pathname.split('/')[2]}`;
      const body = request.postDataJSON() || {};
      if (what === 'PUT live') sent.push(body);
      await route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { 'POST passkey': { rpId: 'x', challenge: 'x' }, 'POST sign-in': { token: 'one', name: 'Morag' }, 'GET matches': { matches: [], gone: [], rev: 1, name: 'Morag' }, 'POST links': { link: 'abc' } }[what] || {} });
    });
    await w.page.exposeFunction('umpireWrites', async ({ content }) => {
      asked++;
      if (how === 'never') return new Promise(() => {});
      // a fact or two of each, joined; the first time with a word no score says
      const facts = content.split(/For line \d/).slice(1).map((x) => x.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2, -1)));
      const join = ([a, b]) => (b ? `${a}, and ${b.replace(/^(If|The|That|Nobody|There)\b/, (x) => x.toLowerCase()).replace(new RegExp(`^${a.split(' ')[0]} `), '')}` : a);
      return facts.map((of, i) => `${i + 1}. ${join(of)}${asked === 1 && !i ? ' in a crucial game' : ''}.`).join('\n');
    });
    const last = () => sent[sent.length - 1];
    const until = async (is, why) => { for (let i = 0; i < 40; i++) { if (last() && is(last())) return; await w.later(400); await w.page.waitForTimeout(25); } throw new Error(`${why}: ${JSON.stringify(last()?.words)}`); };
    await w.open();
    await w.tap('Settings');
    await w.tap(/^Your Account/);
    await w.tap('Sign In');
    await w.sees(/^Sign Out/);
    await w.out();
    await w.out();
    const from = await w.now() - 40 * 60000;
    let m = startMatch({ ...SETUP, format: { sets: 3 } }, from);
    const point = async (side) => { m = give(m, side, {}, m.at + 20000).match; await w.says({ match: m }); };
    for (let i = 0; i < 3; i++) await point(0);
    await w.tap('Close the Scoreboard');
    await w.tap(/^Follow live/i);
    await w.sees('Follow Live');
    await w.tap('Share Link');
    await until((x) => x.match.won === '000' && !x.words, 'the match as it stands');
    // her game: they are being written, and then they are there, all three, though the first answer had one wrong
    await point(0);
    await until((x) => x.match.won === '0000' && x.words?.game === 4 && x.words.lines, 'what was written of the first game');
    if (!sent.some((x) => x.match.won === '0000' && x.words?.writing)) throw new Error('it never said that they were being written');
    if (asked !== 2) throw new Error(`asked ${asked} times`);
    if (!last().words.lines[0].startsWith('{0} holds to love') || /crucial|Morag|Sam|Alder|Birch/.test(JSON.stringify(last().words))) throw new Error(JSON.stringify(last().words));
    // the same three go with the points after it, and nothing is asked again until the next game is over
    const first = JSON.stringify(last().words);
    await point(1);
    await until((x) => x.match.won === '00001', 'the next point');
    if (JSON.stringify(last().words) !== first || asked !== 2) throw new Error('a point changed what is said of the game before it');
    // no answer: the score goes on without them
    how = 'never';
    for (let i = 0; i < 3; i++) await point(1);
    await until((x) => x.match.won === '00001111' && x.words?.writing, 'the second game');
    await until((x) => x.match.won === '00001111' && !x.words, 'the second game, with nothing written of it');
    // over, there is nothing more to say here: it is one of the finished ones
    const many = sent.length;
    await w.finished(endMatch(m, m.at + 60000, 1).match);
    await w.later(8000);
    if (sent.length !== many) throw new Error('a finished match is still sent as one being played');
  },
  /* What a figure means as Apple's model writes it (src/reading.js), its part played by this script: written and said to be, kept for the
     next tap, asked for again where it was wrong, Umpire's own words where it stays wrong or never comes, and nothing the Watch measured
     ever given to it. */
  'what a figure means, written by Apple’s model': async (w) => {
    const asked = [];
    let how = 'well';
    await w.page.exposeFunction('umpireWrites', async ({ content }) => {
      if (!content.startsWith('The sentences:')) return ''; // a match's summary, which is asked for as the match arrives
      asked.push(content);
      if (how === 'never') return new Promise(() => {});
      if (how === 'wrong') return 'Great job! Your toss is much better, at 99%.';
      const again = content.includes('It can’t be used');
      if (how === 'at the second go' && !again) return 'Great job! Your toss is much better, at 99%.';
      // the sentences it was given, as they are, one after another: true, and within the length asked for
      return content.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2)).filter((s) => !/^“|^\d+ isn’t|^No |^It /.test(s)).slice(0, 4).join(' ');
    });
    const reads = (words) => w.page.getByText(words).first().waitFor({ state: 'visible', timeout: 4000 });
    const by = { button: 'Written by Apple Intelligence' }; // the sparkles before them
    // Trends itself has them too, behind the sheet, before the paragraph that opens it: these are the ones under What It Means
    const marked = () => w.page.evaluate((name) => {
      const heads = [...document.querySelectorAll('[role=heading], [role=header], h1, h2, h3')].filter((h) => h.textContent === 'What it means');
      let part = heads[heads.length - 1];
      while (part && part.textContent === 'What it means') part = part.parentElement;
      return part ? !!part.querySelector(`[aria-label="${name}"]`) : null;
    }, by.button);
    const theirs = async () => { await w.sees('What it means'); for (let i = 0; i < 80 && !await marked(); i++) await w.page.waitForTimeout(50); if (!await marked()) throw new Error('Apple’s words have no sparkles'); };
    const none = async () => { if (await marked() !== false) throw new Error('Umpire’s own words are said to be Apple’s'); };
    // the matches themselves, as Apple Watch sends them: a page posed for a photograph asks a model for nothing
    await w.open();
    for (const match of trendMatches().reverse()) await w.finished(match);
    // tapped at once, before anything has been written ahead
    await w.tab('Trends');
    await w.tap(/^First serves in: 66%/);
    await theirs();
    await reads('You also hold more of your service games, 73% against 70% before');
    // touched, they say who wrote it, where, and that it can be wrong
    await w.tap(by.button);
    await reads('On your iPhone, from these figures. It can make mistakes.');
    await w.tap('OK');
    await reads('Umpire writes the rest from your figures');
    await w.out();
    await w.sees('Getting better');
    // the ten figures on the page, and what they come to, are written ahead, one at a time, and a figure tapped again isn't asked for again
    // (one that could be better put is asked for once more), so until nothing more is
    for (let i = 0, still = 0, had = 0; i < 80 && still < 8; i++) { await w.later(400); await w.page.waitForTimeout(50); still = asked.length >= 11 && asked.length === had ? still + 1 : 0; had = asked.length; }
    const before = asked.length;
    if (before < 11) throw new Error(`only ${before} written ahead`);
    await w.tap(/^First serves in: 66%/);
    await theirs();
    await w.out();
    if (asked.length !== before || new Set(asked).size !== before) throw new Error('a figure already written was asked for again');
    // what Apple Watch measured is Umpire's own to say
    await w.tap(/^Effort$/);
    await w.tap(/^What Average heart rate means/);
    await w.sees('What it means');
    await none();
    await w.out();
    await w.out();
    // wrong at first, and put right
    how = 'at the second go';
    await w.tap(/^Return and pressure$/);
    await w.tap(/^Tie-breaks/);
    await theirs();
    if (!asked[asked.length - 1].includes('It can’t be used')) throw new Error('it wasn’t told what was wrong');
    await w.out();
    // wrong every time: Umpire's own words
    how = 'wrong';
    await w.tap(/^Deciding sets/);
    await reads('You’ve won 2 of 3 deciding sets');
    await none();
    await w.out();
    // no answer: its lines while it is waited for, then Umpire's own words
    how = 'never';
    await w.tap(/^After a long game lost/);
    await w.page.getByLabel('Apple Intelligence is writing what it means').waitFor({ state: 'visible', timeout: 4000 });
    await w.later(21000);
    await reads('After losing a long game you win the next one');
    await none();
    if (asked.some((what) => /heart|pulse|calor/i.test(what))) throw new Error('something Apple Watch measured was given to the model');
    if (await w.page.getByText(/99%|toss is much/).count()) throw new Error('something untrue was shown');
    // how many it wrote of those it was asked for, under the version: two it couldn't, and the rest it did
    await w.out();
    await w.out();
    await w.tab('Home');
    await w.tap('Settings');
    await w.tap(/^Version/);
    const wrote = await w.page.getByLabel(/^Trends: Apple Intelligence wrote/).first().getAttribute('aria-label', { timeout: 4000 });
    const [, some, of] = wrote.match(/wrote (\d+) of (\d+)$/) || [];
    if (!(+some >= 10 && +of === +some + 2)) throw new Error(`Settings says “${wrote}”`);
  },
  'records and a year, and back': async (w) => {
    await w.open('?screen=matches&past=year');
    await w.tap(/^Records/);
    await w.tap(/^Longest Match/);
    await w.out();
    await w.sees('Records');
    await w.out();
    await w.tap(/^Your Year/);
    await w.page.getByText('Reel', { exact: true }).last().click({ timeout: 4000 });
    await w.sees({ button: 'Make the Reel' });
    await w.out();
    await w.sees('History');
  },
  /* A page's actions are one group (ui/actions.js): a tap uses the one tapped; held, the group grows with their names, and letting go on
     one uses it, or away from the group nothing. The app's places slide the same way (ui/tabs.js). */
  'a page’s actions, tapped and held': async (w) => {
    await w.open('?screen=home');
    const middle = async (it) => { const b = await it.first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const gear = w.page.getByRole('button', { name: 'Settings', exact: true });
    // held: their names show, in the layer over the page
    await w.page.mouse.move(...await middle(gear));
    await w.page.mouse.down();
    await w.later(300);
    const named = w.page.getByText('New Match', { exact: true });
    try { await named.first().waitFor({ state: 'visible', timeout: 4000 }); } catch (e) { throw new Error('held, the group shows no names'); }
    // let go well away from it: nothing is used
    await w.page.mouse.move(120, 500, { steps: 4 });
    await w.page.mouse.up();
    await w.later(300);
    await w.sees('Umpire');
    // held, then slid to another and let go on it: that one is used
    await w.page.mouse.move(...await middle(gear));
    await w.page.mouse.down();
    await w.later(300);
    await w.page.mouse.move(...await middle(named), { steps: 4 });
    await w.page.mouse.up();
    await w.sees('Who’s Playing?');
    await w.tap('Close');
    // a tap uses the one tapped
    await w.tap('Settings');
    await w.sees('Settings');
    await w.out();
    // tapped the moment its page comes, before the app knows where the group sits: the tap still counts
    await w.page.clock.pauseAt(await w.page.evaluate(() => Date.now() + 1000));
    await w.tab('Players');
    await w.tap('Settings');
    await w.page.clock.resume();
    await w.sees('Settings');
    await w.out();
    await w.tab('Home');
    // a place, pressed and slid to another along the bar
    const [x, y] = await middle(w.page.getByRole('tab', { name: 'Home', exact: true }));
    const [to] = await middle(w.page.getByRole('tab', { name: 'History', exact: true }));
    await w.page.mouse.move(x, y);
    await w.page.mouse.down();
    await w.page.mouse.move(to, y, { steps: 6 });
    await w.page.mouse.up();
    await w.sees('History');
    // on an open Duo upright the places lie along the top, beside the page's actions: nothing of them is over the actions
    await w.page.setViewportSize({ width: 669, height: 951 });
    await w.open('?screen=home&inset=84,0,21,0');
    await w.tap('Settings');
    await w.sees('Settings');
    await w.out();
    await w.tab('Trends');
    await w.sees('Trends');
    await w.tab('Players');
    await w.sees('Players');
    await w.tap('Add Player');
    // and in the Duo's column, closed, where both are groups one over the other
    await w.page.setViewportSize({ width: 466, height: 678 });
    await w.open('?screen=home&inset=0,84,34,0');
    await w.tab('History');
    await w.sees('History');
    await w.tap('Settings');
    await w.sees('Settings');
    // closed and on its side, its column is the places' alone: the actions are at the end of the title's line, and grow from there
    await w.page.setViewportSize({ width: 678, height: 466 });
    await w.open('?screen=home&inset=0,84,21,0');
    for (const place of ['Players', 'Trends', 'History', 'Home']) {
      await w.tab(place);
      const [, up] = await middle(gear);
      const bar = await w.page.getByRole('tab', { name: 'Home', exact: true }).first().boundingBox();
      if (up + 22 > bar.y - 12) throw new Error(`${place}: Settings runs into the places`);
      await w.tap('Settings');
      await w.sees('Settings');
      await w.out();
    }
    await w.page.mouse.move(...await middle(gear));
    await w.page.mouse.down();
    await w.later(300);
    await w.page.mouse.move(...await middle(named), { steps: 4 });
    await w.page.mouse.up();
    await w.tap('Close'); // New Match's own way out: a screen this short leaves its title out
  },
  /* Settings, a player and a match's share are a sheet over the page they are opened from (ui/sheet.js): its first page is put away
     with Close, what is opened from it is the same sheet's next page with a way back, and its actions grow in the sheet itself. */
  'a sheet over the page it is opened from': async (w) => {
    await w.open('?screen=home');
    const named = () => w.page.evaluate(() => [...document.querySelectorAll('[role=button]')].map((b) => b.getAttribute('aria-label')));
    await w.tap('Settings');
    await w.sees('Settings');
    if (!(await named()).includes('Close')) throw new Error('a sheet’s first page has no Close');
    if (!(await named()).includes('New Match')) throw new Error('the page under a sheet has gone');
    await w.tap(/^Players’ names/);
    await w.sees('Players’ Names');
    if ((await named()).includes('Close')) throw new Error('a sheet’s second page is put away, not gone back from');
    await w.tap('Back');
    await w.sees('Settings');
    await w.tap('Close');
    await w.sees('Umpire');
    if ((await named()).includes('Close')) throw new Error('the sheet is still there');
    // the page's own actions grow over the page again, not in the sheet that has gone
    await w.later(900);
    const gear = await w.page.getByRole('button', { name: 'Settings', exact: true }).last().boundingBox();
    await w.page.mouse.move(gear.x + gear.width / 2, gear.y + gear.height / 2);
    await w.page.mouse.down();
    await w.later(300);
    try { await w.page.getByText('New Match', { exact: true }).first().waitFor({ state: 'visible', timeout: 4000 }); } catch (e) { throw new Error('after a sheet, the page’s actions show no names'); }
    await w.page.mouse.move(120, 600, { steps: 4 });
    await w.page.mouse.up();
    await w.later(300);
    // a player's: its action held shows its name, in the sheet
    await w.player('Morag');
    const edit = await w.page.getByRole('button', { name: 'Edit Morag’s name', exact: true }).last().boundingBox();
    await w.page.mouse.move(edit.x + edit.width / 2, edit.y + edit.height / 2);
    await w.page.mouse.down();
    await w.later(300);
    try { await w.page.getByText('Edit Name', { exact: true }).first().waitFor({ state: 'visible', timeout: 4000 }); } catch (e) { throw new Error('held in a sheet, the action shows no name'); }
    await w.page.mouse.move(120, 600, { steps: 4 });
    await w.page.mouse.up();
    await w.later(300);
    await w.tap('Close');
    await w.sees('Players');
    // on an open Duo it floats in the middle, its pages one column
    await w.page.setViewportSize({ width: 951, height: 669 });
    await w.open('?screen=home&inset=0,84,21,0');
    await w.tap('Settings');
    await w.sees('Settings');
    await w.tap('Close');
    await w.sees('Umpire');
  },
  /* What is opened in Trends draws itself in, from the first match to the last (ui/drawn.js; Francisco, 29 December 2026: "The trends all
     lines when expanding an item should be animated"). It does so once: a page come back to is whole, and with Reduce Motion so is everything. */
  'a figure opened in Trends draws its line': async (w) => {
    // how much there is of the line in front: how far across the chart the edge it is seen up to has come, 1 at its end (it starts by the first match, after the scale)
    const drawn = () => w.page.evaluate(() => {
      const chart = [...document.querySelectorAll('[role=img]')].filter((x) => x.getBoundingClientRect().height > 100).pop();
      const box = chart && [...chart.querySelectorAll('div')].find((d) => getComputedStyle(d).overflow === 'hidden' && d.firstElementChild && getComputedStyle(d.firstElementChild).transform !== 'none');
      if (!box) return null;
      const far = new DOMMatrix(getComputedStyle(box).transform).e;
      return Math.round(100 * (1 + far / box.offsetWidth)) / 100;
    });
    const is = async (what, test) => { const d = await drawn(); if (d == null || !test(d)) throw new Error(`${what}: ${d} of the line is there`); };
    for (const still of [false, true]) {
      await w.page.emulateMedia({ reducedMotion: still ? 'reduce' : 'no-preference' });
      await w.open();
      await w.tap('Try Sample Matches');
      await w.tab('Trends');
      await w.sees('Getting better');
      await w.page.clock.pauseAt(await w.now() + 1500);
      await w.tap(/^First serves in: 66%/);
      // until it has been measured, and so drawn: a few thousandths of a second by the clock, and as long as it takes by ours
      for (let n = 0; n < 60 && (await drawn()) == null; n++) { await w.page.clock.runFor(1); await new Promise((ok) => { setTimeout(ok, 25); }); }
      if (still) { await is('Reduce Motion is on', (d) => d === 1); await w.page.clock.resume(); continue; }
      await w.page.clock.runFor(300);
      await is('the page is on its way up', (d) => d < 0.2);
      await w.page.clock.runFor(560);
      await is('half a second on', (d) => d > 0.3 && d < 0.95);
      await w.page.clock.runFor(1200);
      await is('a second later', (d) => d === 1);
      // the closer look, and back again
      await w.tap('Serve');
      await w.page.clock.runFor(700);
      await is('the closer look', (d) => d > 0 && d < 1);
      await w.page.clock.runFor(1500);
      await is('the closer look, drawn', (d) => d === 1);
      await w.tap('Back');
      await w.page.clock.runFor(40);
      await is('come back to', (d) => d === 1);
      await w.page.clock.resume();
    }
  },
  /* What opens under a row glides open and shut, and the capsule of a few to choose from goes to the one touched (ui/unfold.js, ui/kit.js
     Choice; Francisco, 29 December 2026: "Review the app for this minor tweaks and polishing that are required"). On its way there is
     nothing to touch that is leaving, a second touch turns it round, and shut it takes no room. With Reduce Motion the same is there. */
  'what opens under a row, and the one of a few that is chosen': async (w) => {
    const tall = (label) => w.page.getByRole('radiogroup', { name: label }).evaluate((el) => el.parentElement.parentElement.getBoundingClientRect().height);
    const here = () => w.page.getByRole('radiogroup', { name: 'The court is booked until' }).count();
    for (const still of [false, true]) {
      await w.page.emulateMedia({ reducedMotion: still ? 'reduce' : 'no-preference' });
      await w.open('?screen=new&step=1');
      if (await here()) throw new Error('the court’s times are there before they are asked for');
      await w.tap(/^Court Time/);
      await w.page.waitForFunction(() => { const all = [...document.querySelectorAll('[role=radiogroup]')].pop(); return all && all.parentElement.parentElement.getBoundingClientRect().height > 200; }, null, { timeout: 4000 });
      const open = await tall('The court is booked until');
      await w.page.getByRole('radio', { name: /^Until / }).nth(1).click({ timeout: 4000 });
      await w.page.waitForFunction(() => ![...document.querySelectorAll('[role=radiogroup]')].some((el) => el.getAttribute('aria-label') === 'The court is booked until'), null, { timeout: 4000 });
      await w.sees({ button: await w.page.getByRole('button', { name: /^Court Time, until/ }).getAttribute('aria-label', { timeout: 4000 }) });
      // opened, and touched again before it is
      await w.tap(/^Court Time/);
      await w.tap(/^Court Time/);
      await w.page.waitForTimeout(700);
      if (await here()) throw new Error('the court’s times stay though they were shut again');
      if (!(open > 200)) throw new Error(`the court’s times are only ${open} tall`);
      // Reel, Picture and Report are three pages, each with the same three over it
      await w.open('?screen=reel');
      await w.page.getByRole('radio', { name: 'Report', exact: true }).waitFor({ timeout: 4000 });
      // its width is measured, so the capsule is there, however busy the computer; and the sheet is up
      await w.page.waitForFunction(() => { const g = [...document.querySelectorAll('[role=radiogroup]')].find((el) => el.getAttribute('aria-label') === 'What to share'); return g && g.firstElementChild.children.length === 4; }, null, { timeout: 8000 });
      await w.page.waitForTimeout(400);
      const under = () => w.page.evaluate(() => { const g = [...document.querySelectorAll('[role=radiogroup]')].find((el) => el.getAttribute('aria-label') === 'What to share'); const [mark, ...all] = g.firstElementChild.children; const at = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; }; return all.map(at).map((x) => Math.abs(x - at(mark)) < 1.5).indexOf(true); });
      if (await under() !== 0) throw new Error('nothing lies under Reel');
      await w.page.getByRole('radio', { name: 'Report', exact: true }).click({ timeout: 4000 });
      const soon = await under();
      if (still ? soon !== 2 : soon === 2) throw new Error(still ? 'the capsule moves with Reduce Motion' : 'the capsule jumps to Report');
      await w.page.waitForTimeout(900);
      if (await under() !== 2) throw new Error('the capsule never reaches Report');
    }
  },
  /* A reel's music (Francisco, 2 January 2027: "add other genres, like Pop, Lounge (other genres suitable) with a few variants each. (As many as we have
     today). Also add the option for no soundtrack"): six genres, one open at a time onto its six styles, the one chosen said on its genre once that is
     shut, and the reel's own track and none at all above them. */
  'a reel’s music is chosen from six genres, or there is none': async (w) => {
    await w.open('?screen=reel&pane=music&keys=1&music=own');
    const genre = (name) => w.page.getByRole('button', { name: new RegExp(`^${name}\\. `) });
    const styles = () => w.page.getByRole('checkbox').count();
    await genre('Latin').waitFor({ timeout: 8000 });
    const before = await styles(); // the reel's own, none at all, and the songs kept
    for (const name of ['Electronic', 'Pop', 'Lounge', 'Hip-Hop', 'Rock', 'Latin']) {
      await genre(name).click({ timeout: 4000 });
      // the one before is shut, and its six have gone
      for (let i = 0; i < 40 && await styles() !== before + 6; i++) await w.page.waitForTimeout(100);
      if (await styles() !== before + 6) throw new Error(`${name}: ${await styles() - before} styles, not six`);
    }
    await genre('Pop').click({ timeout: 4000 });
    await w.page.getByRole('checkbox', { name: /^Sweet Spot\. / }).click({ timeout: 4000 });
    await w.page.getByRole('button', { name: 'Compose It Now' }).waitFor({ timeout: 4000 });
    await genre('Lounge').click({ timeout: 4000 });
    await w.page.getByRole('button', { name: 'Pop. Big hooks, bright and catchy. Sweet Spot chosen.' }).waitFor({ timeout: 4000 });
    await w.page.getByRole('checkbox', { name: 'No Music' }).click({ timeout: 4000 });
    await w.page.getByRole('button', { name: 'Pop. Big hooks, bright and catchy.', exact: true }).waitFor({ timeout: 4000 });
    await w.tap('Done');
    await w.page.getByRole('button', { name: 'Music, None' }).waitFor({ timeout: 4000 });
  },
  /* Where iPhone draws Liquid Glass a page comes in whole, under a veil of the ground's colour that fades away (App.js): shown here as a
     browser draws it. Once it has gone nothing lies over the page, and a finger reaches it. */
  'a page that comes in under the veil is whole': async (w) => {
    await w.open('?screen=home&then=new&names=again&fade=veil');
    await w.later(1600);
    await w.sees('Who’s Playing?');
    await w.later(600);
    const veil = await w.page.evaluate(() => [...document.querySelectorAll('div')].filter((d) => { const r = d.getBoundingClientRect(); const c = getComputedStyle(d); return r.width >= window.innerWidth && r.height >= window.innerHeight && c.pointerEvents === 'none' && c.position === 'absolute' && c.backgroundColor !== 'rgba(0, 0, 0, 0)'; }).map((d) => Number(getComputedStyle(d).opacity)));
    if (!veil.length) throw new Error('no veil was drawn');
    if (veil.some((o) => o > 0.01)) throw new Error(`the veil is still there: ${veil.join(' ')}`);
    await w.tap('Continue');
    await w.sees('The Rules');
    await w.out();
    await w.tap('Close');
    await w.sees('Umpire');
    await w.later(600);
    await w.tab('Players');
    await w.sees('Players');
  },
  /* The rules of a match changed as it is played (Francisco, 31 December 2026: "i need to be able to change a match settings during the match itself"): what
     can't be had says why, what can goes to the Watch, which does it, and is told of until then. */
  'the rules of a match, changed as it is played': async (w) => {
    const reads = (words) => w.page.getByText(words).first().waitFor({ state: 'visible', timeout: 4000 });
    const row = (words) => w.page.getByRole('button', { name: words }).first().waitFor({ state: 'visible', timeout: 4000 });
    await w.open();
    let m = games('0101010100010', await w.now() - 40 * 60000); // 6–4 2–1
    await w.says({ match: m, ruled: 0 });
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
    await w.tap(/^Match rules/);
    await w.sees('Match Rules');
    const save = async (on) => { const is = await w.page.getByRole('button', { name: 'Save', exact: true }).last().isEnabled(); if (is !== on) throw new Error(`Save can${is ? '' : 'not'} be tapped`); };
    await save(false);
    await w.pick(/^One Set/);
    await reads(/A set has been won, so it can’t be one set/);
    await save(false);
    await w.pick(/^Best of Three/);
    await save(false);
    await w.page.getByRole('switch', { name: /Short Sets/ }).last().click();
    await reads(/Changes apply from the next point/);
    await save(true);
    await w.tap('Save');
    await w.sees('Playing Now');
    const { rules } = await w.told();
    if (!rules || rules.id !== m.id || rules.format.games !== 4 || rules.format.sets !== 3 || rules.match || 'until' in rules) throw new Error(`the Watch is told ${JSON.stringify(rules)}`);
    // not in reach: that is said after a moment, and the score goes on
    await row(/^Match rules, Best of three short sets/);
    await w.later(2500);
    await row(/^Match rules, Waiting for Apple Watch/);
    m = give(m, 0, {}, await w.now()).match;
    await w.says({ match: m, ruled: 0 });
    await row(/^Match rules, Waiting for Apple Watch/);
    m = playUnder(m, rules.format, {}, await w.now()).match;
    await w.says({ match: m, ruled: rules.at });
    await row(/^Match rules, Best of three short sets/);
    if ((await w.told()).rules) throw new Error('the Watch is still told of rules it has taken in');
    // a Watch whose app is from before this says nothing of it
    await w.says({ match: m });
    await w.tap(/^Match rules/);
    await reads(/open the latest version of Umpire on Apple Watch/);
    await save(false);
    // over meanwhile, the page gives way
    await w.says({ match: endMatch(m, await w.now()).match, ruled: 0 });
    await w.sees('Umpire');
  },
  /* One that is over played on ("and also if needed reopen a closed one to continue if changes from 1 set to 3, that type of thing"): one set that becomes
     the first of three, on the Watch and out of History until it is over again, once; called off on the way; and refused for another being played. */
  'a finished match, played on': async (w) => {
    const reads = (words) => w.page.getByText(words).first().waitFor({ state: 'visible', timeout: 4000 });
    await w.open();
    const over = played(WON, await w.now() - 3 * HOUR);
    await w.says({ match: over, ruled: 0 });
    await w.says({ cleared: over.id, ruled: 0 });
    const there = async () => { await w.tab('History'); await w.tap(/Morag beat Sam/); await w.sees('Morag won'); };
    await there();
    await w.tap(/^Play on, /);
    await w.sees('Play On');
    await reads(/It goes on from here\. Morag leads one set to love/);
    await w.pick(/^One Set/);
    await reads(/By these rules the match is still over/);
    await w.pick(/^Best of Three/);
    await w.tap('Play On');
    await reads(/Playing on…/);
    const { rules, start } = await w.told();
    if (start || !rules || rules.id !== over.id || rules.format.sets !== 3 || rules.match.won !== over.won) throw new Error(`the Watch is told ${JSON.stringify({ rules, start })}`);
    // called off, it is as it was
    await w.tap('Call the Match Off');
    await w.sees('Morag won');
    if ((await w.told()).rules) throw new Error('called off, and the Watch is still told of it');
    // another being played there is what is shown
    await w.tap(/^Play on, /);
    await w.tap('Play On');
    const other = played(3, await w.now() - 60000);
    await w.says({ match: other, cleared: over.id, ruled: 0, refused: `${over.id} ${(await w.told()).rules.at}` });
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
    if ((await w.told()).rules) throw new Error('refused, and the Watch is still told of it');
    await w.says({ cleared: other.id, ruled: 0 });
    // and then it is played on, and won again
    await w.sees('Umpire');
    await there();
    await w.tap(/^Play on, /);
    await w.tap('Play On');
    const asked = (await w.told()).rules;
    let m = playUnder(asked.match, asked.format, {}, await w.now()).match;
    await w.says({ match: m, cleared: other.id, ruled: asked.at });
    await w.tap('Close the Scoreboard');
    await w.sees('Playing Now');
    if ((await w.told()).rules) throw new Error('taken up again, and the Watch is still told of it');
    await w.tab('History');
    if (await w.page.getByRole('button', { name: /Morag beat Sam 6–0/ }).count()) throw new Error('it is among the finished ones while it is played');
    for (let i = 0; i < WON; i++) m = give(m, 0, {}, m.at + 20000).match;
    await w.says({ match: m, cleared: other.id, ruled: asked.at });
    await w.finished(m);
    const rows = await w.page.getByRole('button', { name: /Morag beat Sam/ }).evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')));
    if (rows.filter((x) => /6–0 6–0/.test(x)).length !== 1 || rows.some((x) => /6–0(?! 6–0)/.test(x.replace('6–0 6–0', '')))) throw new Error(`History has ${JSON.stringify(rows)}`);
  },
  // every page there is has a button that leaves it
  'the way out of every page': async (w) => {
    const OUT = ['Back', 'Close', 'Cancel', 'Done', 'Close the Scoreboard', 'Call the Match Off', 'Not Now'];
    const stuck = [];
    for (const [state, query] of STATES.filter(([, q]) => !/screen=home(&|$)/.test(q))) {
      await w.open(`?${query}`);
      const labels = await w.page.evaluate(() => [...document.querySelectorAll('[role=button]')].filter((b) => b.getAttribute('aria-disabled') !== 'true' && b.getBoundingClientRect().width).map((b) => b.getAttribute('aria-label') || b.textContent));
      // one of the app's places is left by its tabs
      const tabs = await w.page.evaluate(() => [...document.querySelectorAll('[role=tab]')].filter((b) => b.getBoundingClientRect().width).length);
      if (!labels.some((l) => OUT.includes(l)) && tabs < 2) stuck.push(state);
    }
    if (stuck.length) throw new Error(`no way out of ${stuck.join(', ')}`);
  },
};

const [part, parts] = args.includes('--part') ? args[args.indexOf('--part') + 1].split('/').map(Number) : [1, 1]; // 1/2: every other one of them
const asked = Object.entries(WALKS).filter(([name]) => !only || name.includes(only)).filter((_, i) => i % parts === part - 1);
const results = await Promise.all(asked.map(async ([name, walk]) => {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.clock.install({ time: Date.now() });
  const wrong = [];
  page.on('pageerror', (e) => { if (!name.startsWith('a page that')) wrong.push(e.message); });
  try { await walk(new Walk(page, name)); } catch (e) { wrong.push(args.includes('--why') ? e.message : e.message.split('\n')[0]); }
  await context.close();
  console.log(`${wrong.length ? 'STUCK' : 'ok   '} ${name}${wrong.length ? `: ${wrong.join('; ')}` : ''}`);
  return !wrong.length;
}));
await browser.close();
server.close();
console.log(`${results.filter(Boolean).length} of ${results.length} walks`);
process.exitCode = results.every(Boolean) ? 0 : 1;
