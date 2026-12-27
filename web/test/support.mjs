/* The server on a Postgres in memory (PGlite) with the migrations applied, and an authenticator of the tests' own: a key that
   makes and signs as iPhone's passkeys do, so what is checked is the server's own checking. */
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { useInstead } from '../server/db.js';

export const SITE = 'https://umpire.example';

export async function startDatabase() {
  const db = new PGlite();
  const dir = new URL('../netlify/database/migrations/', import.meta.url);
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'));
  // one connection, taken in turn, as a transaction has it to itself
  let turn = Promise.resolve();
  const take = () => { let free; const before = turn; turn = new Promise((r) => { free = r; }); return before.then(() => free); };
  const run = (text, values) => db.query(text, values);
  useInstead({
    query: async (text, values) => { const free = await take(); try { return await run(text, values); } finally { free(); } },
    connect: async () => { const free = await take(); return { query: run, release: free }; },
  });
  return db;
}

const sha = (x) => createHash('sha256').update(x).digest();
// CBOR, as much of it as a passkey needs
const head = (major, n) => (n < 24 ? Buffer.from([(major << 5) | n]) : n < 256 ? Buffer.from([(major << 5) | 24, n]) : Buffer.from([(major << 5) | 25, n >> 8, n & 255]));
const cbor = (x) => (typeof x === 'number' ? (x < 0 ? head(1, -1 - x) : head(0, x)) : typeof x === 'string' ? Buffer.concat([head(3, Buffer.byteLength(x)), Buffer.from(x)])
  : x instanceof Map ? Buffer.concat([head(5, x.size), ...[...x].flatMap(([k, v]) => [cbor(k), cbor(v)])]) : Buffer.concat([head(2, x.length), x]));

export function authenticator(site = SITE) {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const { x, y } = publicKey.export({ format: 'jwk' });
  const id = randomBytes(20);
  const client = (type, challenge, origin) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  const data = (host, flags, more = Buffer.alloc(0)) => Buffer.concat([sha(host), Buffer.from([flags]), Buffer.alloc(4), more]);
  const b = (buf) => buf.toString('base64url');
  const shape = (response) => ({ id: b(id), rawId: b(id), type: 'public-key', clientExtensionResults: {}, response });
  return {
    id: b(id),
    make({ challenge, rp }, origin = site) {
      const key = cbor(new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(x, 'base64url')], [-3, Buffer.from(y, 'base64url')]]));
      const auth = data(rp.id, 0x5d, Buffer.concat([Buffer.alloc(16), Buffer.from([0, id.length]), id, key]));
      return shape({ clientDataJSON: b(client('webauthn.create', challenge, origin)), attestationObject: b(cbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', auth]]))) });
    },
    sign({ challenge, rpId }, origin = site) {
      const c = client('webauthn.get', challenge, origin);
      const auth = data(rpId, 0x1d);
      return shape({ clientDataJSON: b(c), authenticatorData: b(auth), signature: b(sign('sha256', Buffer.concat([auth, sha(c)]), privateKey)), userHandle: null });
    },
  };
}

// Somebody using the server: a browser with its cookie, or the app with its token.
export function visitor(answer, { app = false } = {}) {
  let cookie = null;
  let token = null;
  const ask = async (method, path, body, headers = {}) => {
    const r = await answer(new Request(SITE + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { ...(app ? {} : { origin: SITE }), ...(cookie ? { cookie } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    }));
    const set = r.headers.get('set-cookie');
    if (set) cookie = /=;/.test(set) ? null : set.split(';')[0];
    const out = await r.json();
    if (out.token) token = out.token;
    return { status: r.status, set, ...out };
  };
  const key = authenticator();
  return {
    ask, key,
    signedOut() { cookie = null; token = null; },
    async join(name) { const o = await ask('POST', '/api/passkey', { new: true, name }); return o.status !== 200 ? o : ask('POST', '/api/join', { name, app, passkey: key.make(o) }); },
    async signIn() { const o = await ask('POST', '/api/passkey', {}); return ask('POST', '/api/sign-in', { app, passkey: key.sign(o) }); },
  };
}
