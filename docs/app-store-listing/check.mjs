/* The App Store page's words (en.json), held to Apple's limits and to this app's own rules before anyone pastes them:

     node docs/app-store-listing/check.mjs            checks, and says how long each is
     node docs/app-store-listing/check.mjs --print    then prints each field, ready to paste

   It writes nothing anywhere: App Store Connect is filled in by hand, or by whoever runs the release. */
import { readFileSync } from 'node:fs';
import { CHROME } from '../../web/shared/chrome.js';

const PROMISE = CHROME.en.promise;

const listing = JSON.parse(readFileSync(new URL('./en.json', import.meta.url), 'utf8'));
const SITE = 'https://the-tennis-umpire.netlify.app';
const LIMITS = { name: 30, subtitle: 30, promotionalText: 170, description: 4000, keywords: 100, whatsNew: 4000, reviewNotes: 4000 };
const wrong = [];
const check = (ok, words) => { if (!ok) wrong.push(words); };
const long = (s) => Math.max(s.length, [...s].length); // Apple counts characters; the longer of two ways of counting, to be safe

for (const [field, most] of Object.entries(LIMITS)) {
  const text = listing[field];
  check(typeof text === 'string' && text.trim() === text && text.length > 0, `${field} is there, with no space at either end`);
  if (typeof text === 'string') { check(long(text) <= most, `${field} is ${long(text)} characters, and ${most} is the most`); console.log(`${field.padEnd(16)} ${String(long(text)).padStart(4)} of ${most}`); }
}

// keywords: a comma between them and no space after it, none twice, none a word the name or the subtitle already has
const keywords = listing.keywords.split(',');
const taken = new Set(`${listing.name} ${listing.subtitle}`.toLowerCase().match(/[a-z]+/g));
check(!/,\s|\s,/.test(listing.keywords), 'keywords have no space beside a comma');
check(new Set(keywords).size === keywords.length, 'no keyword is there twice');
for (const k of keywords) {
  check(/^[a-z][a-z -]*[a-z]$/.test(k), `the keyword “${k}” is plain lower-case words`);
  for (const word of k.split(/[ -]/)) check(!taken.has(word), `the keyword “${k}” repeats a word of the name or the subtitle`);
}

// the addresses are this site's own pages
for (const [field, path] of [['supportUrl', '/help'], ['marketingUrl', '/'], ['privacyUrl', '/privacy'], ['accessibilityUrl', '/accessibility']]) check(listing[field] === SITE + path, `${field} is ${SITE}${path}`);
check(listing.primaryCategory === 'Sports', 'the first category is Sports');
check(typeof listing.secondaryCategory === 'string' && listing.secondaryCategory !== listing.primaryCategory, 'a second category, another one');
check(/^\d{4} \S/.test(listing.copyright) && !listing.copyright.includes('©'), 'the copyright line is the year and the name: the App Store adds the sign itself');

// ten screenshots, each a headline that is a short sentence with a full stop, and a line under it
check(Array.isArray(listing.screenshots) && listing.screenshots.length === 10, 'ten screenshots');
for (const [i, shot] of (listing.screenshots || []).entries()) {
  check(typeof shot.headline === 'string' && shot.headline.length <= 32 && shot.headline.endsWith('.'), `screenshot ${i + 1}'s headline is a short sentence with a full stop`);
  check(typeof shot.line === 'string' && shot.line.length <= 70 && shot.line.endsWith('.'), `screenshot ${i + 1}'s line is one short sentence`);
}
/* The promise leads the page as it leads the site (web/shared/site.js): the first screenshot's headline and the promotional text's first
   words. The subtitle is another line, which says what the app does: the promise is 32 characters and Apple allows a subtitle 30, and it
   stands under a name that already says Umpire. */
check(listing.promise === PROMISE, `the promise is the site's: ${PROMISE}`);
check(listing.screenshots?.[0]?.headline === listing.promise, 'the first screenshot says the promise');
check(listing.promotionalText.startsWith(`${listing.promise} `), 'the promotional text opens with the promise');
check(listing.subtitle !== listing.promise && !/umpire/i.test(listing.subtitle), 'the subtitle says something the name and the promise do not');
check(new Set((listing.screenshots || []).map((s) => s.headline)).size === 10, 'no headline is there twice');

// what none of it may say: a price, anything to come, another platform, somebody's address, or the typewriter's quotes
const all = JSON.stringify(listing);
const shown = ['name', 'subtitle', 'promotionalText', 'description', 'keywords', 'whatsNew'].map((f) => listing[f]).concat((listing.screenshots || []).flatMap((s) => [s.headline, s.line])).join('\n');
check(!/[A-Z0-9._%+-]+@[A-Z0-9-]+\.[A-Z]{2,}/i.test(all), 'no email address anywhere');
check(!/\+?\d[\d ()-]{8,}\d/.test(all.replace(/id\d+/g, '')), 'no telephone number anywhere');
check(!/[£$€]|\bprice|\bfree\b|\bpaid\b|\bpurchase|\bsubscri|\bbuy\b/i.test(shown), 'nothing about a price');
check(!/coming soon|\bsoon\b|\bcoming\b|\bwill be\b|\bandroid\b|google play|\bbeta\b|testflight/i.test(shown), 'nothing that is still to come, and no other platform');
check(!/["']/.test(shown), 'curly quotes and apostrophes, never straight ones');
check(!/\bApple watch\b|\bapple Watch\b|\bIphone\b|\biphone\b|\bAPPLE WATCH\b|\bIPHONE\b/.test(all), 'Apple’s names as Apple writes them');
check(/\bcolour\b/.test(listing.description) && !/\bcolor\b|\bcenter\b|\borganiz|\bfavorite/i.test(shown), 'British English');

if (wrong.length) { console.log(`\n${wrong.length} not right:`); for (const w of wrong) console.log(`  ✗ ${w}`); process.exit(1); }
console.log(`\nThe App Store page’s words are within Apple’s limits: ${keywords.length} keywords, ${listing.screenshots.length} screenshots.`);
if (process.argv.includes('--print')) for (const [field, value] of Object.entries(listing)) console.log(`\n── ${field} ──\n${Array.isArray(value) ? value.map((s, i) => `${i + 1}. ${s.headline}\n   ${s.line}`).join('\n') : value}`);
