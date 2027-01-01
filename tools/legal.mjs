/* The Terms of Service and the Privacy Policy, written into the app as the website has them: node tools/legal.mjs (npm run legal), after any change
   to web/pages/terms.html or web/pages/privacy.html. They are read in full before an account is made (src/screens/Join.js). src/legal.js is committed,
   and a test fails once it is not what the website says (test/welcome.test.mjs). */
import { readFileSync, writeFileSync } from 'node:fs';
import { NAME } from '../src/core/brand.js';

const root = new URL('..', import.meta.url).pathname;
const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/\{NAME\}/g, NAME).replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

// ['h', words] a heading, ['p', words] a paragraph, ['li', words] one of a list
export function blocksOf(page) {
  const html = readFileSync(`${root}web/pages/${page}.html`, 'utf8');
  const title = plain(/<h1>(.*?)<\/h1>/s.exec(html)[1]);
  const when = plain(/<p class="when">(.*?)<\/p>/s.exec(html)[1]);
  const body = html.slice(html.indexOf('</p>', html.indexOf('class="when"')) + 4);
  const blocks = [...body.matchAll(/<(h2|p|li)(?:\s[^>]*)?>(.*?)<\/\1>/gs)].map(([, tag, words]) => [tag === 'h2' ? 'h' : tag, plain(words)]);
  // nothing of the page may be left out: every word of it is in one of them
  const all = plain(body.replace(/<\/(h2|p|li)>/g, ' ')).replace(/\s+/g, ' ');
  const got = blocks.map(([, words]) => words).join(' ').replace(/\s+/g, ' ');
  if (all !== got) throw new Error(`${page}.html has words in something other than a heading, a paragraph or a list`);
  return { title, when, blocks };
}
export const written = () => `// Written by tools/legal.mjs from the website's own pages: change web/pages, then npm run legal.\nexport const TERMS = ${JSON.stringify(blocksOf('terms'), null, 1)};\nexport const PRIVACY = ${JSON.stringify(blocksOf('privacy'), null, 1)};\n`;

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(`${root}src/legal.js`, written());
  console.log(`The Terms and the Privacy Policy: ${Math.round(written().length / 1024)} KB`);
}
