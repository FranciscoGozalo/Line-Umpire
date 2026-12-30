/* The website walked through in a browser as two people would, with passkeys of the browser's own making, over the real server:
   node tools/walk.mjs [--out <folder>] after npm run build. Each step must end where it says; every page is measured for
   anything wider than the screen, and photographed. */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { playedOut } from '../../src/core/sample.js';
import { endedAt } from '../../src/core/livewords.js';
import { endMatch, give, startMatch, stateOf } from '../../src/core/match.js';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const folder = process.argv[process.argv.indexOf('--out') + 1] && process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
if (folder) mkdirSync(folder, { recursive: true });

const one = (at, b, seed, more) => playedOut({ at: `2026-${at}:00.000Z`, players: [['Morag', ''], [b, '']], seed, edge: 0.02, final: 'tiebreak', shots: true, ...more });
const two = (at, b, c, seed) => playedOut({ at: `2026-${at}:00.000Z`, players: [['Morag', 'Ewan'], [b, c]], seed, edge: 0.02, final: 'tiebreak', shots: true, order: '00' });
export const MATCHES = [
  one('12-20T10:32', 'Sam', 36), two('12-16T18:05', 'Priya', 'Callum', 6), one('12-13T11:10', 'Fiona', 27), one('12-06T10:40', 'Sam', 7), one('11-29T13:15', 'Isla', 40),
  two('11-22T11:00', 'Isla', 'Sam', 8), one('11-15T10:20', 'Fiona', 31), one('11-08T14:30', 'Sam', 13), one('11-01T11:45', 'Isla', 14), one('10-18T09:50', 'Fiona', 22),
];
const began = Date.parse('2026-10-11T10:00:00.000Z');
const cut = { ...startMatch({ kind: 'singles', players: [['', ''], ['', '']], server: 0, format: {} }, began), won: '0110010011010', at: began + 9 * 60000 };
const LEFT_OFF = endMatch(cut, began + 10 * 60000).match; // nobody named, and never finished

let failed = 0;
const step = async (words, fn) => { try { await fn(); console.log('ok  ', words); } catch (e) { failed++; console.log('FAIL', words, '\n     ', String(e.message).split('\n').slice(0, 4).join('\n      ')); } };
const { address, stop } = await serve();
const browser = await chromium.launch();

async function person(size, scheme = 'light') {
  const context = await browser.newContext({ viewport: size, colorScheme: scheme, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  page.on('pageerror', (e) => { failed++; console.log('FAIL a page’s script:', e.message); });
  return {
    page,
    see: (text) => page.getByText(text, { exact: false }).first().waitFor(),
    tap: (name) => page.getByRole('button', { name, exact: true }).first().click(),
    open: (path) => page.goto(address + path),
    // photographed, and nothing of it past the screen's edge
    async shot(name) {
      await page.waitForTimeout(folder ? 320 : 30);
      const over = await page.evaluate(() => { const w = document.documentElement.clientWidth; return document.documentElement.scrollWidth > w ? [...document.querySelectorAll('main *')].filter((x) => x.getBoundingClientRect().right > w + 1).slice(0, 3).map((x) => x.className || x.tagName).join(', ') || 'something' : ''; });
      if (over) { failed++; console.log(`FAIL ${name}: wider than the screen (${over})`); }
      if (folder) await page.screenshot({ path: `${folder}/${name}.png` });
    },
    send: (matches) => page.evaluate((m) => fetch('/api/matches', { method: 'PUT', body: JSON.stringify({ matches: m }) }).then((r) => r.json()), matches),
  };
}

const DESK = { width: 1280, height: 860 };
const PHONE = { width: 393, height: 852 };
const morag = await person(DESK);
let link = '';
await step('the first page, and its match to try', async () => {
  await morag.open('/');
  await morag.page.locator('#sample .card').waitFor();
  await morag.shot('first');
});
await step('no account yet: signing in is asked for, and one is made with a passkey', async () => {
  await morag.page.getByRole('link', { name: 'See Your Matches' }).click();
  await morag.page.locator('main').getByRole('button', { name: 'Sign In' }).click();
  await morag.shot('sign-in');
  await morag.tap('Create Account');
  await morag.page.getByLabel('First name').fill('Morag');
  await morag.shot('create');
  await morag.tap('Create with a Passkey');
  await morag.see('No Matches Yet');
  await morag.shot('none');
});
await step('matches sent from iPhone are here', async () => {
  const { taken } = await morag.send([...MATCHES, LEFT_OFF]);
  if (taken.length !== 11) throw new Error(`${taken.length} taken`);
  await morag.open('/matches');
  await morag.see('Your Matches');
  if ((await morag.page.locator('.row').count()) !== 11) throw new Error('not every match is listed');
  await morag.shot('matches');
});
await step('one chosen, another, then back', async () => {
  await morag.page.locator('.row').nth(1).click();
  await morag.page.locator('.card h1', { hasText: 'Priya & Callum won' }).waitFor();
  await morag.shot('doubles');
  await morag.page.locator('.row').nth(10).click();
  await morag.page.locator('.card h1', { hasText: 'Not Finished' }).waitFor();
  await morag.page.goBack();
  await morag.page.locator('.card h1', { hasText: 'Priya & Callum won' }).waitFor();
});
await step('only doubles, then only those with Fiona', async () => {
  await morag.page.getByRole('link', { name: 'Doubles' }).click();
  await morag.page.waitForFunction(() => document.querySelectorAll('.row').length === 2);
  await morag.page.getByRole('link', { name: 'Players' }).click();
  await morag.see('Head to head');
  await morag.shot('players');
  await morag.page.locator('.face', { hasText: 'Fiona' }).click();
  await morag.see('With Fiona');
  await morag.page.waitForFunction(() => document.querySelectorAll('.row').length === 3);
});
await step('a link shared and copied', async () => {
  await morag.open('/matches');
  await morag.page.getByRole('button', { name: 'Share Link' }).click();
  await morag.see('Share This Match');
  await morag.shot('share');
  await morag.tap('Copy Link');
  link = new URL(await morag.page.evaluate(() => navigator.clipboard.readText())).pathname;
  await morag.page.getByRole('button', { name: 'Shared' }).waitFor();
});

const sam = await person(PHONE);
await step('the link says who won before anything is drawn', async () => {
  const html = await (await fetch(address + link)).text();
  if (!html.includes('content="Morag won 7–6 4–6 12–10"') || !html.includes('noindex')) throw new Error(/og:title" content="[^"]*/.exec(html)?.[0]);
});
await step('Sam opens it with no account, and keeps it from Sam’s side of the net', async () => {
  await sam.open(link);
  await sam.see('Were you Sam?');
  await sam.shot('link-phone');
  await sam.tap('Yes, I’m Sam');
  await sam.shot('link-sign-in');
  await sam.tap('Create Account');
  if ((await sam.page.getByLabel('First name').inputValue()) !== 'Sam') throw new Error('the name isn’t there already');
  await sam.tap('Create with a Passkey');
  await sam.see('Kept with your matches');
  if (!/\/matches\/\d+$/.test(sam.page.url())) throw new Error(sam.page.url());
  if ((await sam.page.locator('.big b').allTextContents()).join(' ') !== '6 6 10') throw new Error('not from Sam’s side');
  await sam.shot('kept-phone');
  await sam.open(link);
  await sam.see('This match is with yours.');
});
await step('a match followed from its link as it is played, by initials when Morag asks for them', async () => {
  const now = Date.now();
  let m = startMatch({ kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 0, format: {} }, now - 20 * 60000);
  const points = (all) => { for (const side of all) m = give(m, Number(side), {}, m.at + 20000).match; m = { ...m, at: Date.now() }; };
  let words = null; // what Apple's model on Morag's iPhone has written of it (src/core/livewords.js)
  const told = () => morag.page.evaluate((body) => fetch('/api/live', { method: 'PUT', body: JSON.stringify(body) }).then((r) => r.status), { match: m, words });
  m = { ...m, at: now };
  await told();
  const { link: to } = await morag.page.evaluate((match) => fetch('/api/links', { method: 'POST', body: JSON.stringify({ match, initials: false }) }).then((r) => r.json()), m.id);
  const html = await (await fetch(`${address}/m/${to}`)).text();
  if (!html.includes('content="Morag v Sam"')) throw new Error(/og:title" content="[^"]*/.exec(html)?.[0]);
  const anyone = await person(PHONE);
  await anyone.open(`/m/${to}`);
  await anyone.see('The first point is on its way.');
  // the light on the ground: three pictures moving, livelier while the match is played
  const light = () => anyone.page.evaluate(() => document.querySelector('.ground').getAnimations({ subtree: true }).filter((a) => /^wash-/.test(a.animationName)).map((a) => `${a.playState} ${a.playbackRate}`).join(', '));
  // asked for as the board is drawn, and taken up by the browser a moment later
  for (let i = 0; i < 20 && (await light()) !== 'running 2.6, running 2.6, running 2.6'; i++) await anyone.page.waitForTimeout(50);
  if (await light() !== 'running 2.6, running 2.6, running 2.6') throw new Error(`the light while a match is played: ${await light()}`);
  points('0010110001011010010011110');
  await told();
  await anyone.page.waitForFunction(() => document.querySelector('.board .games')?.textContent === '2', null, { timeout: 9000 });
  await anyone.shot('live-phone');
  // the next game ends: the sparkles while the iPhone writes, then what it wrote, and another of the three as the page is opened again
  const before = endedAt(m);
  while (endedAt(m) === before) points('0');
  words = { game: endedAt(m), writing: true };
  await told();
  await anyone.page.locator('.word .soon').waitFor({ timeout: 9000 });
  words = { game: endedAt(m), lines: ['{0} takes that game from {1}.', '{0} leads {1} until now.', '{1} serves to {0} next.'] };
  await told();
  await anyone.page.locator('.word', { hasText: 'Morag takes that game from Sam.' }).waitFor({ timeout: 9000 });
  await anyone.page.getByRole('button', { name: 'Written by Apple Intelligence' }).click();
  await anyone.see('It can make mistakes.');
  await anyone.shot('live-apple-phone');
  await morag.page.evaluate((match) => fetch('/api/links', { method: 'POST', body: JSON.stringify({ match, initials: true }) }), m.id);
  await anyone.page.waitForFunction(() => document.querySelector('.board .who')?.textContent === 'M', null, { timeout: 9000 });
  await anyone.open(`/m/${to}`);
  await anyone.page.locator('.word', { hasText: 'M leads S until now.' }).waitFor({ timeout: 9000 });
  m = endMatch(m, Date.now(), 1).match;
  await told();
  await anyone.page.locator('.card h1', { hasText: 'M won' }).waitFor({ timeout: 9000 });
  await anyone.see('Were you S?');
  if (await light() !== 'running 1, running 1, running 1') throw new Error(`the light once the match is over: ${await light()}`);
  await anyone.shot('live-over-phone');
  // and not over after all: whoever still has the page open is following it again, and sees it end once more
  const over = m;
  m = { ...m, ended: null, retired: null, rev: m.rev + 1, at: Date.now() };
  await told();
  await anyone.page.waitForFunction((games) => document.querySelector('.board .games')?.textContent === games, String(stateOf(m).games[0]), { timeout: 9000 });
  m = { ...over, rev: m.rev + 1, at: Date.now() };
  await told();
  await anyone.page.locator('.card h1', { hasText: 'M won' }).waitFor({ timeout: 9000 });
  await morag.send([]);
  await morag.page.evaluate((id) => fetch('/api/matches', { method: 'PUT', body: JSON.stringify({ gone: [id] }) }), m.id);
  await anyone.open(`/m/${to}`);
  await anyone.see('This Link Doesn’t Work');
});
await step('Contact Us from the app shows what it would send, and sends it only while ticked', async () => {
  const kim = await person(PHONE);
  await kim.open(`/contact#${encodeURIComponent('Version 1.4.0\nNothing to read (reel, 2026-12-27 10:00)')}`);
  await kim.see('Nothing to read (reel');
  const sent = () => kim.page.locator('[name=problem]').inputValue();
  if (!(await sent()).startsWith('Version 1.4.0')) throw new Error('not in the message');
  await kim.shot('contact-phone');
  await kim.page.getByLabel('Include this with your message').uncheck();
  if (await sent()) throw new Error('still in the message');
});
await step('signed out, then in again with the passkey', async () => {
  await sam.page.locator('#account').click();
  await sam.shot('account-phone');
  await sam.tap('Sign Out');
  await sam.see('Were you Sam?');
  await sam.open('/matches');
  await sam.page.locator('main').getByRole('button', { name: 'Sign In' }).click();
  await sam.tap('Sign In with a Passkey');
  await sam.page.waitForFunction(() => document.querySelectorAll('.row').length === 1);
  await sam.shot('list-phone');
});
await step('Morag’s own link, opened signed in, says so', async () => { await morag.open(link); await morag.see('This match is with yours.'); });
await step('a link to doubles asks which of them you were', async () => {
  await morag.open('/matches');
  await morag.page.locator('.row').nth(1).click();
  await morag.page.locator('.card h1', { hasText: 'Priya' }).waitFor();
  await morag.page.getByRole('button', { name: 'Share Link' }).click();
  const other = new URL(await morag.page.locator('.address').inputValue()).pathname;
  await sam.open(other);
  await sam.see('Did you play in this?');
  await sam.page.getByRole('button', { name: 'Callum' }).scrollIntoViewIfNeeded();
  await sam.shot('link-doubles-phone');
  await sam.tap('Callum');
  await sam.page.locator('.card h1', { hasText: 'Callum & Priya won' }).waitFor();
});
await step('sharing stopped, the link stops', async () => {
  await morag.open('/matches');
  await morag.tap('Shared');
  await morag.tap('Stop Sharing');
  await morag.see('The link has stopped working');
  const anyone = await person(PHONE, 'dark');
  await anyone.open(link);
  await anyone.see('This Link Doesn’t Work');
  await anyone.shot('stopped-phone');
});
await step('no signal: it says so, and Try Again brings it back', async () => {
  await sam.page.route('**/api/**', (r) => r.abort());
  await sam.open('/matches');
  await sam.see('couldn’t be reached');
  await sam.page.unroute('**/api/**');
  await sam.tap('Try Again');
  await sam.page.locator('.row').first().waitFor();
});
await step('a match deleted, and then the account', async () => {
  await morag.open('/matches');
  await morag.page.locator('.row').first().waitFor();
  await morag.tap('Delete Match');
  await morag.shot('delete');
  await morag.page.locator('dialog').getByRole('button', { name: 'Delete Match' }).click();
  await morag.page.waitForFunction(() => document.querySelectorAll('.row').length === 10);
  await sam.open('/matches');
  await sam.page.locator('#account').click();
  await sam.tap('Delete Account');
  await sam.page.locator('dialog').getByRole('button', { name: 'Delete Account' }).click();
  await sam.page.waitForURL(`${address}/`);
  await sam.open('/matches');
  await sam.page.locator('main').getByRole('button', { name: 'Sign In' }).waitFor();
});
await step('every page at every size, in light and dark', async () => {
  for (const [name, size, scheme] of [['small', { width: 320, height: 640 }, 'light'], ['phone', PHONE, 'dark'], ['mid', { width: 720, height: 960 }, 'light'], ['duo', { width: 951, height: 669 }, 'dark'], ['wide', { width: 1728, height: 1000 }, 'light']]) {
    await morag.page.setViewportSize(size);
    await morag.page.emulateMedia({ colorScheme: scheme });
    for (const [at, path] of [['first', '/'], ['list', '/matches'], ['match', `/matches/${MATCHES[1].id.replace(/\D/g, '')}`], ['players', '/players'], ['help', '/help'], ['contact', '/contact'], ['privacy', '/privacy'], ['terms', '/terms'], ['accessibility', '/accessibility'], ['nothing', '/nowhere']]) {
      await morag.open(path);
      if (at === 'list' || at === 'match') await morag.page.locator('.row').first().waitFor({ state: 'attached' });
      if (at === 'players') await morag.see('Head to head');
      await morag.shot(`${name}-${at}`);
    }
  }
});
await browser.close();
await stop();
console.log(failed ? `${failed} failed` : 'All of it passed.');
process.exit(failed ? 1 : 0);
