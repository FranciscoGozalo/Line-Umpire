/* The website, into dist/: every page in the one frame (shared/shell.js), the script that draws your matches, and what they are drawn
   with. node build.mjs. */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { playedOut } from '../src/core/sample.js';
import { shell } from './shared/shell.js';
import { APP_ID, NAME } from './shared/site.js';

const here = (path) => new URL(path, import.meta.url);
const out = (path) => here(`dist/${path}`);
rmSync(out(''), { recursive: true, force: true });
mkdirSync(out('.well-known'), { recursive: true });

const words = (name) => readFileSync(here(`pages/${name}.html`), 'utf8').replace(/<!--[\s\S]*?-->\s*/g, '').replaceAll('{NAME}', NAME);
const page = (name, frame) => writeFileSync(out(`${name}.html`), shell(frame));
page('index', { main: words('first'), index: true, about: `${NAME} keeps the score of your tennis match on Apple Watch, and iPhone calls it the way a chair umpire does.` });
page('app', { title: 'Your Matches', about: 'Every match you’ve scored, point by point.' });
for (const [name, title, about] of [
  ['help', 'Help', `Answers about your matches and your account in ${NAME}.`], ['contact', 'Contact Us', 'Write to us, and we’ll reply by email.'], ['privacy', 'Privacy Policy', `What ${NAME} keeps, where, and for how long.`],
  ['terms', 'Terms of Service', `What you agree to when you use ${NAME}.`], ['accessibility', 'Accessibility', `What ${NAME} supports on iPhone and Apple Watch.`],
]) page(name, { title, about, main: words(name), index: true });
page('thanks', { title: 'Message Sent', main: words('thanks') });
page('404', { title: 'Page Not Found', main: words('404') });

/* The first page's match, invented. */
const sample = playedOut({ at: '2026-12-20T10:32:00.000Z', players: [['Morag', ''], ['Sam', '']], seed: 36, edge: 0.02, final: 'tiebreak', shots: true });
await build({
  entryPoints: [here('site/app.js').pathname], outfile: out('app.js').pathname, bundle: true, minify: true, format: 'iife', target: ['safari16', 'chrome110', 'firefox115'], legalComments: 'none', logLevel: 'warning',
  plugins: [{ name: 'sample', setup(b) { b.onResolve({ filter: /^\.\/sample\.json$/ }, () => ({ path: 'sample', namespace: 'sample' })); b.onLoad({ filter: /.*/, namespace: 'sample' }, () => ({ contents: JSON.stringify(sample), loader: 'json' })); } }],
});
await build({ entryPoints: [here('site/style.css').pathname], outfile: out('style.css').pathname, minify: true, logLevel: 'warning', target: ['safari17.5', 'chrome123', 'firefox120'] });
for (const f of readdirSync(here('public'))) copyFileSync(here(`public/${f}`), out(f));
copyFileSync(here('../assets/icon.svg'), out('icon.svg'));
copyFileSync(here('../assets/icon.png'), out('icon.png'));
// the app may use this address's passkeys
writeFileSync(out('.well-known/apple-app-site-association'), JSON.stringify({ webcredentials: { apps: [APP_ID] } }));
writeFileSync(out('robots.txt'), 'User-agent: *\nDisallow: /m/\nDisallow: /api/\n');
console.log(`${NAME}'s website: ${readdirSync(out('')).length} files, its script ${Math.round(readFileSync(out('app.js')).length / 1024)} KB`);
