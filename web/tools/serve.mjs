/* The website and its server on this computer, over a Postgres in memory: node tools/serve.mjs [port] [folder], after npm run build.
   It forgets everything as it stops. The folder is the built site, dist/ unless another is named (OUT=<folder> npm run build). */
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { answer } from '../server/api.js';
import link from '../netlify/functions/link.mjs';
import { startDatabase } from '../test/support.mjs';

const KINDS = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', txt: 'text/plain', mp3: 'audio/mpeg', xml: 'application/xml', json: 'application/json' };
// what the site's pages may load, as Netlify is told to say it (netlify.toml), so a page that breaks it breaks here too
const RULES = /Content-Security-Policy = "([^"]+)"/.exec(readFileSync(new URL('../../netlify.toml', import.meta.url), 'utf8'))[1];
export async function serve(port = 0, folder = null) {
  const db = await startDatabase();
  const root = folder ? pathToFileURL(`${resolve(folder)}/`) : new URL('../dist/', import.meta.url);
  const file = (path) => new URL(`.${path}`, root);
  const server = createServer(async (q, r) => {
    const url = new URL(q.url, `http://${q.headers.host}`);
    let out;
    if (/^\/(api|m)\//.test(url.pathname)) {
      const parts = [];
      for await (const p of q) parts.push(p);
      const request = new Request(url, { method: q.method, headers: q.headers, body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(parts) });
      out = await (url.pathname.startsWith('/api/') ? answer(request) : link(request));
      r.writeHead(out.status, Object.fromEntries(out.headers));
      r.end(Buffer.from(await out.arrayBuffer()));
      return;
    }
    const at = /^\/(matches|players)(\/|$)/.test(url.pathname) ? '/app.html' : [url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname, `${url.pathname}.html`].find((p) => /\.\w+$/.test(p) && !p.includes('..') && existsSync(file(p)));
    r.writeHead(at ? 200 : 404, { 'content-type': KINDS[(at || '.html').split('.').pop()] || 'application/octet-stream', 'content-security-policy': RULES });
    r.end(readFileSync(file(at || `${/^\/(pt-br|es)\//.exec(url.pathname)?.[0] || '/'}404.html`)));
  });
  await new Promise((ready) => server.listen(port, 'localhost', ready));
  return { address: `http://localhost:${server.address().port}`, db, stop: async () => { server.closeAllConnections(); server.close(); await db.close(); } };
}
if (import.meta.url === `file://${process.argv[1]}`) console.log((await serve(Number(process.argv[2]) || 8888, process.argv[3])).address);
