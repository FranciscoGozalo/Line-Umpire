/* The site in its three languages: the page a visitor is shown (shared/decide.js), and that nothing of the English is left on a page in
   another: every piece of the first page, every word the signed-in pages ask for, everything the server may answer, and a match's page as
   it is drawn, over some hundreds of matches of every kind, against the English of the same match. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { recordsOf } from '../../src/core/history.js';
import { endMatch, sideNames } from '../../src/core/match.js';
import { playedOut } from '../../src/core/sample.js';
import { ENGLISH, soFar } from '../../src/core/sofar.js';
import { showOf } from '../../src/core/tv.js';
import { CHROME, LANGS, WRITTEN, brokerIn, linksIn, pathIn } from '../shared/chrome.js';
import { decide, takenAlong } from '../shared/decide.js';
import { eachUnit, unitsOf } from '../shared/units.js';
import { WORDS, speaks } from '../site/tongue.js';

const web = (path) => new URL(`../${path}`, import.meta.url);
const OTHERS = LANGS.filter((l) => l !== 'en');
const file = (path) => readFileSync(web(path), 'utf8');

test('a visitor reads the language chosen with the flag, else the tab’s, else the browser’s, else English', () => {
  const alternates = { en: '/help', 'pt-BR': '/pt-br/help', es: '/es/help' };
  const at = (over) => decide({ page: 'en', alternates, offered: LANGS, ...over });
  assert.deepEqual(at({ tags: ['en-GB'] }), { want: 'en', current: 'en', go: null, note: false, family: true });
  assert.equal(at({ tags: ['pt-PT', 'en'] }).go, '/pt-br/help', 'any Portuguese reads Brazil’s');
  assert.equal(at({ tags: ['es-MX'] }).go, '/es/help', 'and any Spanish Spain’s');
  assert.equal(at({ tags: ['fr-FR', 'es-ES', 'en'] }).go, '/es/help', 'the first of the browser’s that the site has');
  assert.equal(at({ tags: ['fr-FR'] }).go, null, 'none of them: English');
  assert.equal(at({ tags: ['es'], chosen: 'en' }).go, null, 'the flag’s choice before the browser’s');
  assert.equal(at({ tags: ['es'], chosen: 'en', tab: 'pt-BR' }).want, 'en', 'and before the tab’s');
  assert.equal(at({ tags: ['en'], tab: 'es' }).go, '/es/help', 'the tab’s before the browser’s');
  assert.equal(at({ tags: ['en'], chosen: 'en', asked: 'pt-BR' }).go, '/pt-br/help', 'an address that asks for one before them all');
  assert.equal(at({ tags: ['en'], asked: 'xx' }).go, null, 'but only for one the site has');
  // an address in a language, as somebody sent it, is shown as it is
  assert.deepEqual(at({ page: 'es', tags: ['en-GB'], chosen: 'en' }), { want: 'en', current: 'es', go: null, note: false, family: true });
  assert.equal(at({ page: 'es', asked: 'en' }).go, '/help');
  // your matches keep one address, and are in the reader's; the Terms are in English, and say so
  assert.deepEqual(decide({ page: '', offered: LANGS, tags: ['es-ES'] }), { want: 'es', current: 'es', go: null, note: false, family: false });
  assert.deepEqual(decide({ page: 'en', offered: LANGS, tags: ['es-ES'] }), { want: 'es', current: 'es', go: null, note: true, family: false });
  assert.equal(decide({ page: 'en', offered: LANGS, tags: ['en'] }).note, false);
});

test('someone who chose English on a phone in another language takes it along to The Tennis Broker’s site', () => {
  const broker = 'https://the-tennis-broker.netlify.app/';
  const along = (href, over) => takenAlong(href, { offered: LANGS, ...over });
  assert.equal(along(broker, { current: 'en', tags: ['pt-BR'] }), `${broker}?lang=en`);
  assert.equal(along(`${broker}voices.html`, { current: 'en', tags: ['es-ES', 'en'] }), `${broker}voices.html?lang=en`);
  assert.equal(along(`${broker}?lang=en`, { current: 'en', tags: ['pt-BR'] }), `${broker}?lang=en`, 'touched, then followed: once');
  for (const as of [{ current: 'en', tags: ['en-GB'] }, { current: 'en', tags: ['de-DE'] }, { current: 'es', tags: ['es-ES'] }]) assert.equal(along(broker, as), broker);
  // the Terms are in English alone, their link with them: a language chosen with the flag goes along
  assert.equal(along(broker, { current: 'es', tags: ['en-GB'] }), `${broker}?lang=es`);
  assert.equal(along(broker, { current: 'pt-BR', tags: ['es-ES'] }), `${broker}?lang=pt-BR`);
  assert.equal(along(brokerIn('es'), { current: 'es', tags: ['en-GB'] }), brokerIn('es'), 'an address in it already says so');
});

test('an address stays in the language it is read in, where there is a page in it', () => {
  assert.equal(pathIn('es', '/'), '/es/');
  assert.equal(pathIn('pt-BR', '/help#names'), '/pt-br/help#names');
  assert.equal(pathIn('es', '/terms'), '/terms', 'the Terms have one page');
  assert.equal(pathIn('es', '/matches'), '/matches', 'and so have your matches');
  assert.equal(pathIn('en', '/help'), '/help');
  const linked = linksIn('es', `<a href="/contact">x</a><a href="#top">y</a><a href="/matches">z</a><a href="${brokerIn('en')}">b</a>`);
  assert.equal(linked, `<a href="/es/contact">x</a><a href="#top">y</a><a href="/matches">z</a><a href="${brokerIn('es')}">b</a>`);
  for (const l of LANGS) for (const [to] of CHROME[l].foot) assert.ok(WRITTEN.includes(to) || to === '/terms', `${to} is a page`);
  for (const l of OTHERS) assert.deepEqual(Object.keys(CHROME[l]).sort(), Object.keys(CHROME.en).sort(), `${l} has every word of the frame`);
});

test('the first page is whole in each language: every piece of it, with its marks and its numbers', () => {
  const pieces = unitsOf(file('pages/first.html').replace(/<!--[\s\S]*?-->\s*/g, ''));
  assert.ok(pieces.length > 150);
  const marks = (s) => (s.match(/<[^>]+>|\{[A-Z]+\}/g) || []).sort();
  for (const l of OTHERS) {
    const own = JSON.parse(file(`words/first.${l}.json`));
    assert.deepEqual(pieces.filter((p) => !own[p]), [], `${l}: nothing without its words`);
    assert.deepEqual(Object.keys(own).filter((p) => !pieces.includes(p)), [], `${l}: and no words for what has gone`);
    for (const p of pieces) assert.deepEqual(marks(own[p]), marks(p), `${l}: ${p.slice(0, 60)}`);
    const out = eachUnit(file('pages/first.html'), (said) => own[said] || said);
    assert.equal((out.match(/<section /g) || []).length, (file('pages/first.html').match(/<section /g) || []).length);
    for (const name of ['help', 'contact', 'accessibility', 'privacy', 'thanks', '404']) assert.ok(file(`pages/${l}/${name}.html`).length > 100, `${l}: ${name}`);
    // the translation follows the English part for part
    for (const name of ['privacy', 'accessibility']) assert.equal((file(`pages/${l}/${name}.html`).match(/<h2\b/g) || []).length, (file(`pages/${name}.html`).match(/<h2\b/g) || []).length, `${l}: ${name} has every part`);
  }
});

const known = (own, words) => Object.hasOwn(own.strings, words) || Object.hasOwn(own.strings, String(words).replace(/\d+/g, (() => { let i = 0; return () => `{${'abcdef'[i++]}}`; })()));
test('every word the signed-in pages ask for is there in each language, and whatever the server may answer', () => {
  const asked = new Set();
  for (const path of ['site/app.js', 'site/match.js', 'site/live.js']) {
    // every quoted piece inside a t(…), the two sides of a choice among them
    for (const m of file(path).matchAll(/\bt\(((?:[^()'"`]|'(?:[^'\\]|\\.)*'|\((?:[^()]|'[^']*')*\))*)/g)) for (const q of m[1].split(/, \{/)[0].replace(/=== '[^']*'/g, '').matchAll(/'((?:[^'\\]|\\.)*)'/g)) asked.add(q[1].replace(/\\'/g, "'"));
  }
  for (const f of readdirSync(web('server')).filter((x) => x.endsWith('.js'))) for (const m of file(`server/${f}`).matchAll(/(?:refuse\(\d+, |LOST_LINK = |error: )'((?:[^'\\]|\\.)*)'/g)) asked.add(m[1]);
  assert.ok(asked.size > 95, `${asked.size} found`);
  for (const l of OTHERS) assert.deepEqual([...asked].filter((w) => /[A-Za-z]{2}/.test(w) && !known(WORDS[l], w)), [], `${l}: nothing left in English`);
  assert.deepEqual(Object.keys(WORDS.es.strings).sort(), Object.keys(WORDS['pt-BR'].strings).sort(), 'the two have the same words');
  assert.deepEqual(Object.keys(WORDS.es.voice).sort(), Object.keys(WORDS['pt-BR'].voice).sort());
});

/* The page's own drawing, as a browser of each language runs it: site/match.js bundled with a page that says which it is. */
const drawing = async (lang) => {
  const page = `const els = {}; const document = { documentElement: { dataset: { language: '${lang}' } }, querySelectorAll: () => [], getElementById: (id) => (els[id] ??= { clientWidth: 361, closest: () => null, dataset: { label: '' }, querySelector: () => ({ value: '3', setAttribute() {}, addEventListener() {} }), style: {}, addEventListener() {}, setAttribute() {}, lastElementChild: { setAttribute() {} } }) }; const window = {}; export const seen = els;`;
  const { outputFiles } = await build({ stdin: { contents: "export * from './site/match.js'; export { t } from './site/tongue.js';", resolveDir: fileURLToPath(web('.')) }, bundle: true, write: false, format: 'esm', banner: { js: page }, logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
};
const NAMES = [[['Morag', ''], ['Sam', '']], [['', ''], ['', '']], [['Morag', 'Ewan'], ['Priya', 'Callum']], [['', ''], ['Fiona', '']], [['Morag', 'Ewan'], ['', '']]];
const FORMATS = [{}, { sets: 3 }, { sets: 1, games: 6 }, { sets: 1, games: 8 }, { sets: 1, games: 0 }, { sets: 3, games: 4 }, { deciding: true }, { sets: 1, games: 4 }];
function played(i) {
  const players = NAMES[i % 5];
  let m = playedOut({ at: new Date(Date.UTC(2026, i % 12, 1 + (i % 27), 9, 5)).toISOString(), players, seed: 11 + i * 17, edge: [0, 0.02, 0.05, 0.12, -0.08, 0.2, -0.2][i % 7], final: i % 2 ? 'tiebreak' : 'set', format: FORMATS[i % 8], shots: i % 3 !== 0, faults: i % 4 !== 1, order: players[0][1] ? '00' : '' });
  if (!players[0][1] && i % 7 === 3) m = { ...m, setup: { ...m.setup, kind: 'doubles' } };
  if (i % 9 !== 4 && i % 9 !== 7) return m;
  const n = 1 + Math.floor((m.won.length * ((i * 37) % 100)) / 100);
  return endMatch({ ...m, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: m.faults.slice(0, n), shots: (m.shots || '').slice(0, n), order: '' }, m.at, i % 9 === 4 ? i % 2 : null).match;
}
const plainText = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/(?:aria-label|data-label|alt)="([^"]*)"/g, '>$1<').split(/<[^>]*>|[<>]/).map((x) => x.replace(/&amp;/g, '&').trim()).filter(Boolean);
test('a match’s page has nothing of the English left in it, over every kind of match, and the same figures in its sentences', async () => {
  const [en, ...others] = await Promise.all(LANGS.map(drawing));
  const page = (d, m, live) => {
    d.drawFlow(m);
    return [d.cardOf(m), d.wordsOf(m), d.figuresOf(m), d.rowOf(m, false), d.boardOf(live, ''), d.said(m, false).title, d.said(m, false).about, d.seen.flow.innerHTML, d.seen['flow-sets'].innerHTML].map(plainText).flat();
  };
  // names, and the words tennis has in common in the two
  const shared = /^(?:Morag|Ewan|Sam|Priya|Callum|Fiona|Aces|Winners|Pro set|Tie-break|TB|Break|\d+ h(?: \d+ min)?|\d+ min|[\d–:.%&\s]|1 game|\d+ games|\d+ match points?|set|Ad)+$/;
  const left = Object.fromEntries(OTHERS.map((l) => [l, new Set()]));
  for (let i = 0; i < 360; i++) {
    const m = played(i);
    const live = { ...m, ended: null, retired: null, won: m.won.slice(0, i % m.won.length), when: m.when.slice(0, i % m.won.length), faults: '', shots: '', order: '' };
    const english = new Set(page(en, m, live));
    others.forEach((d, k) => {
      const own = page(d, m, live);
      const where = `${OTHERS[k]}, match ${i} of ${sideNames(m.setup).join(' v ')}`;
      own.forEach((x) => {
        assert.doesNotMatch(x, /undefined|NaN|\[object|\{[a-z]+\}|\bnull\b/, `${where}: ${x}`);
        if (english.has(x) && !shared.test(x)) left[OTHERS[k]].add(x);
        if (x.length > 60) assert.doesNotMatch(x, / {2}|\s[,.;]|\.\.|^[a-z]/, `${where}: ${x}`);
      });
      // deuce is "40 iguais" there
      const digits = (d2) => plainText(d2.wordsOf(m)).join(' ').replace(/\b[34]0(?=(?: y 40)? igual?[ei]?s)/g, '').match(/\d+(?:–\d+)?/g)?.sort().join(' ');
      assert.equal(digits(d), digits(en), `${where}: the same figures`);
    });
  }
  for (const l of OTHERS) assert.deepEqual([...left[l]], [], `${l}: nothing left in English`);
});

test('your records are told in each language', () => {
  const all = Array.from({ length: 120 }, (_, i) => played(i));
  const english = JSON.stringify(recordsOf(all));
  for (const l of OTHERS) {
    const t = speaks(WORDS[l]);
    const missing = new Set();
    const own = recordsOf(all, (w, given) => { if (!known(WORDS[l], w)) missing.add(w); return t(w, given); });
    assert.deepEqual([...missing], []);
    assert.notEqual(JSON.stringify(own), english);
    assert.equal(own.length, recordsOf(all).length);
  }
});

test('a match followed as it is played: its figures and its sentence, in each language and with the same numbers', () => {
  for (const l of OTHERS) assert.deepEqual(Object.keys(WORDS[l].live).sort(), Object.keys(ENGLISH).sort(), `${l}: every sentence`);
  const shared = /^(?:Aces|Winners|[\d–:.%&\s]|Morag|Ewan|Sam|Priya|Callum|Fiona)*$/; // names, and the words tennis has in common
  const numbers = (x) => (x.match(/\d+(?:–\d+)?/g) || []).sort().join(' ');
  for (const l of OTHERS) {
    const t = speaks(WORDS[l]);
    const missing = new Set();
    const say = (w, given) => { if (/[A-Za-z]{2}/.test(w) && !shared.test(w) && !known(WORDS[l], w)) missing.add(w); return t(w, given); };
    for (let i = 0; i < 64; i++) {
      const m = played(i);
      for (let n = i % 5; n < m.won.length; n += 3) {
        const at = { ...m, ended: null, retired: null, won: m.won.slice(0, n), when: m.when.slice(0, n), faults: (m.faults || '').slice(0, n), shots: (m.shots || '').slice(0, n), order: '' };
        const where = `${l}, match ${i} after ${n}`;
        const [en, own] = [showOf(at, (w, g) => speaks({ strings: {}, voice: {} })(w, g)), showOf(at, say)];
        assert.equal(own.cards.length, en.cards.length, where);
        assert.equal(own.matters?.id, en.matters?.id, where);
        en.cards.forEach((c, k) => {
          const d = own.cards[k];
          assert.equal(d.id, c.id, where);
          for (const key of ['title', 'line']) if (c[key] && !shared.test(c[key])) assert.notEqual(d[key], c[key], `${where}: ${c[key]}`);
          assert.equal(numbers(String(d.values)), numbers(String(c.values)), where);
        });
        const [a, b] = [soFar(at), soFar(at, WORDS[l].live, say)];
        assert.equal(b?.game, a?.game, where);
        a?.lines.forEach((line, k) => {
          assert.notEqual(b.lines[k], line, where);
          assert.match(b.lines[k], /^\p{Lu}.*\.$/u, `${where}: ${b.lines[k]}`);
          assert.doesNotMatch(b.lines[k], /undefined|NaN|\bnull\b|\{| {2}| \.|\.\./, `${where}: ${b.lines[k]}`);
          const score = (x) => (x.match(/\d+–\d+/g) || []).join(' ');
          assert.equal(score(b.lines[k]), score(line), `${where}: ${line} / ${b.lines[k]}`);
        });
      }
    }
    assert.deepEqual([...missing], [], `${l}: nothing left in English`);
  }
});
