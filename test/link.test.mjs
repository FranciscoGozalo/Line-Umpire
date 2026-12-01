// 0.4.0 is tied to the site's address: a second phone's link handed to the app by iOS opens the calls it names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LINK_SITE, idFromLink, linkFor, tiedToSite } from '../src/core/live.js';

test('the link iOS hands the app is the site\'s, and its id is read from it', () => {
  const id = 'CiTLCp-P08Mro1pcy-4ue5ZK';
  const link = `https://line-umpire.netlify.app/l/${id}`;
  assert.ok(LINK_SITE.test(link));
  assert.equal(idFromLink(link), id);
  assert.equal(idFromLink(`${link}?from=camera`), id);
  assert.ok(!LINK_SITE.test('lineumpire://show?screen=home'));
  assert.ok(!LINK_SITE.test(`https://example.com/l/${id}`));
  assert.ok(!LINK_SITE.test('https://line-umpire.netlify.app/'));
  if (typeof linkFor === 'function') assert.ok(LINK_SITE.test(linkFor(id)) || LINK_SITE.test(`https://${linkFor(id)}`));
});

test('only 0.4.0 and later say the Camera opens the link in the app', () => {
  for (const v of ['0.1.0', '0.2.0', '0.3.0', undefined, '']) assert.equal(tiedToSite(v), false, String(v));
  for (const v of ['0.4.0', '0.5.1', '1.0.0']) assert.equal(tiedToSite(v), true, v);
});

test('the build asks for the site\'s address, and the site names the app for /l/*', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url))).expo;
  assert.deepEqual(app.ios.associatedDomains, ['applinks:line-umpire.netlify.app']);
  const aasa = JSON.parse(readFileSync(new URL('../public/.well-known/apple-app-site-association', import.meta.url)));
  const details = aasa.applinks.details;
  assert.ok(details.some((d) => (d.appIDs || [d.appID]).includes('3QWSUZ9K5S.com.franciscogozalo.lineumpire')
    && JSON.stringify(d.components || d.paths).includes('/l/')));
});
