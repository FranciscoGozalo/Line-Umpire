/* The live link's server: what the fence phone pushes, kept for the second phone to ask for. The formats, the
   addresses and the limits are src/core/live.js's; this is only where they are kept and checked. The functions in
   netlify/functions hand each request here with the store (Netlify Blobs, strongly consistent), so the same code runs
   in the tests with a store in memory (memory-store.mjs).

   What is kept, by link id:
     meta/<id>            the link: its key's SHA-256, when it was opened and last heard from (the server's clock),
                          whether it has stopped, the latest STATE, the session the calls belong to, the highest call
                          number kept (have) and the lowest (first), and the fence phone's latest answers. Written by
                          the fence phone's requests alone, one at a time, so nothing else races it
     calls/<id>/<piece>   the session's calls, LIMITS.page to a piece (call n is in piece ⌊(n − 1) / page⌋)
     cmd/<id>/<when>-<c>  each command from a second phone (a point, Undo or a let: LIVE_COMMANDS), one blob each (so
                          two at once never overwrite each other),
                          deleted as the fence phone takes them
   A stopped link keeps only meta/<id>, without its key or its state, for 12 hours, so the second phone can say that
   sharing stopped rather than that the link is unknown. Nothing else is kept: no addresses, no names but the first
   names a match's setup has, nothing once the session is over.

   Every answer is JSON, never cached; an error is { error: "what to do" } (with gone or stopped where the second
   phone needs to tell), never a stack. */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { LIMITS, LIVE_COMMANDS, LIVE_FORMAT, idOk, keyOk, linkFor } from '../../src/core/live.js';

const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const fail = (status, error, more = null) => json(status, { error, ...more });

const GONE = 'This link has ended. Ask the phone on the fence for a new one.';
const STOPPED = 'The phone on the fence stopped sharing.';
const UNKNOWN = 'This isn’t a link the phone on the fence made, or it has ended.';

const metaKey = (id) => `meta/${id}`;
const pieceOf = (n) => Math.floor((n - 1) / LIMITS.page);
const pieceKey = (id, p) => `calls/${id}/${String(p).padStart(5, '0')}`;
const commandsAt = (id) => `cmd/${id}/`;

const hash = (key) => createHash('sha256').update(String(key)).digest('hex');
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const sizeOf = (v) => JSON.stringify(v).length;

// The store's name: production's own, and one of its own for each other kind of deploy (a preview's never touches
// production's links).
export function storeName(context) {
  const c = context && context.deploy && context.deploy.context;
  return !c || c === 'production' ? 'live' : `live-${String(c).replace(/[^a-z0-9-]/gi, '')}`;
}

// The link has been heard from within LIMITS.idle.
const alive = (meta, now) => now - (meta.heard || meta.created || 0) < LIMITS.idle;

async function bodyOf(req, most) {
  const said = Number(req.headers.get('content-length'));
  if (said > most) return { error: fail(413, 'That was too much to send at once.') };
  let text = '';
  try {
    text = await req.text();
  } catch (e) {
    return { error: fail(400, 'Nothing could be read.') };
  }
  if (text.length > most) return { error: fail(413, 'That was too much to send at once.') };
  if (!text) return { value: {} };
  try {
    const value = JSON.parse(text);
    return plain(value) ? { value } : { error: fail(400, 'That wasn’t understood.') };
  } catch (e) {
    return { error: fail(400, 'That wasn’t understood.') };
  }
}

function keyMatches(meta, req) {
  const m = /^Bearer\s+(\S+)$/.exec(req.headers.get('authorization') || '');
  if (!m || !keyOk(m[1]) || typeof meta.key !== 'string' || meta.key.length !== 64) return false;
  return timingSafeEqual(Buffer.from(hash(m[1])), Buffer.from(meta.key));
}

const readMeta = (store, id) => store.get(metaKey(id), { type: 'json' });

async function keys(store, prefix) {
  const { blobs } = await store.list({ prefix });
  return (blobs || []).map((b) => b.key).sort();
}

async function deleteAll(store, prefix) {
  for (const key of await keys(store, prefix)) await store.delete(key);
}

// Everything of a link, its meta too.
async function forget(store, id) {
  await deleteAll(store, `calls/${id}/`);
  await deleteAll(store, commandsAt(id));
  await store.delete(metaKey(id));
}

// ---------- opening a link ----------

export async function handleCreate({ req, store, now = Date.now(), origin = null }) {
  if (req.method !== 'POST') return fail(405, 'A link is opened with POST.');
  try {
    // a few hundred links at once, at most: each is small, but a stray script mustn't fill the store
    if ((await keys(store, 'meta/')).length >= LIMITS.sessions) return fail(503, 'Too many links are open just now. Try again later.');
    const id = randomBytes(18).toString('base64url');
    const key = randomBytes(32).toString('base64url');
    await store.setJSON(metaKey(id), { v: LIVE_FORMAT, key: hash(key), created: now, heard: now, stopped: 0, session: '', have: 0, first: 0, state: null, answers: [] });
    return json(201, { id, key, link: linkFor(id, origin || undefined) });
  } catch (e) {
    console.error('live: opening a link', e && e.message);
    return fail(500, 'The link couldn’t be opened. Try again.');
  }
}

// ---------- a link: the second phone reading it, the fence phone pushing to it or stopping it ----------

export async function handleSession({ req, store, id, now = Date.now() }) {
  try {
    if (!idOk(id)) return fail(404, UNKNOWN, { gone: true });
    const meta = await readMeta(store, id);
    if (!plain(meta)) return fail(404, UNKNOWN, { gone: true });
    if (req.method === 'GET') return await read(req, store, id, meta, now);
    if (req.method === 'POST') return await push(req, store, id, meta, now);
    if (req.method === 'DELETE') return await stop(req, store, id, meta, now);
    return fail(405, 'That can’t be done to a link.');
  } catch (e) {
    console.error('live: a link', e && e.message);
    return fail(500, 'Something went wrong on the server. Try again in a moment.');
  }
}

async function ended(store, id, meta, now) {
  if (meta.stopped) return fail(410, STOPPED, { stopped: true });
  if (!alive(meta, now)) {
    await forget(store, id);
    return fail(410, GONE, { gone: true });
  }
  return null;
}

// The calls from number `from` up to `to`, oldest first, at most `most`.
async function callsFrom(store, id, from, to, most) {
  const out = [];
  if (!(to >= from) || from < 1) return out;
  for (let p = pieceOf(from); p <= pieceOf(to) && out.length < most; p++) {
    const piece = await store.get(pieceKey(id, p), { type: 'json' });
    if (!Array.isArray(piece)) continue;
    for (const c of piece) if (c && c.n >= from && c.n <= to && out.length < most) out.push(c);
  }
  return out;
}

async function read(req, store, id, meta, now) {
  const over = await ended(store, id, meta, now);
  if (over) return over;
  const q = new URL(req.url).searchParams;
  const after = Math.max(0, Math.floor(Number(q.get('after')) || 0));
  const sameSession = q.get('session') === meta.session;
  const from = Math.max(sameSession ? after + 1 : 1, meta.first || 1);
  const calls = await callsFrom(store, id, from, meta.have || 0, LIMITS.callsPerRead);
  const last = calls.length ? calls[calls.length - 1].n : from - 1;
  // the state the second phone already has (by when the fence phone sent it) isn't sent again: most asks are then a
  // few hundred bytes
  const seen = Number(q.get('seen'));
  const same = !!meta.state && Number.isFinite(seen) && seen > 0 && meta.state.sentAt === seen;
  return json(200, {
    v: LIVE_FORMAT,
    now,
    heard: meta.heard,
    ...(same ? { same: true } : { state: meta.state || null }),
    session: meta.session || '',
    have: meta.have || 0,
    first: meta.first || 0,
    calls,
    more: last < (meta.have || 0),
    answers: (meta.answers || []).filter((a) => now - a.at < LIMITS.answerKeeps).map(({ at, ...a }) => a),
  });
}

// What a push carries, checked: null where it is wrong, with why.
function checkPush(body) {
  if (body.v != null && body.v !== LIVE_FORMAT) return { why: 'Update Line Umpire on the phone on the fence.' };
  const out = {};
  if (body.state != null) {
    if (!plain(body.state) || sizeOf(body.state) > LIMITS.state) return { why: 'The state wasn’t understood.' };
    out.state = body.state;
  }
  const session = out.state ? out.state.session : body.session;
  if (session != null) {
    if (typeof session !== 'string' || session.length > 64) return { why: 'The session wasn’t understood.' };
    out.session = session;
  }
  if (body.calls != null) {
    if (!Array.isArray(body.calls) || body.calls.length > LIMITS.callsPerPush) return { why: 'Too many calls at once.' };
    if (out.session == null) return { why: 'Calls need their session.' };
    for (const c of body.calls) {
      if (!plain(c) || !Number.isInteger(c.n) || c.n < 1 || c.n > 1e7 || sizeOf(c) > LIMITS.call) return { why: 'A call wasn’t understood.' };
    }
    out.calls = body.calls;
  }
  if (body.answers != null) {
    if (!Array.isArray(body.answers) || body.answers.length > LIMITS.answers) return { why: 'Too many answers at once.' };
    out.answers = [];
    for (const a of body.answers) {
      if (!plain(a) || typeof a.id !== 'string' || !a.id || a.id.length > 64) return { why: 'An answer wasn’t understood.' };
      out.answers.push({ id: a.id, ok: a.ok === true, ...(typeof a.error === 'string' && a.error ? { error: a.error.slice(0, 200) } : null) });
    }
  }
  return out;
}

async function push(req, store, id, meta, now) {
  if (!keyMatches(meta, req)) return fail(403, 'This phone can’t send to this link.');
  const over = await ended(store, id, meta, now);
  if (over) return over;
  const { value, error } = await bodyOf(req, LIMITS.body);
  if (error) return error;
  const got = checkPush(value);
  if (got.why) return fail(400, got.why);

  const next = { ...meta };
  let changed = false;
  // a new session: the last one's calls go
  if (got.session != null && got.session !== meta.session) {
    await deleteAll(store, `calls/${id}/`);
    Object.assign(next, { session: got.session, have: 0, first: 0 });
    changed = true;
  }
  if (got.calls && got.calls.length) {
    const byPiece = new Map();
    for (const c of got.calls) byPiece.set(pieceOf(c.n), (byPiece.get(pieceOf(c.n)) || []).concat([c]));
    for (const [p, list] of byPiece) {
      const kept = await store.get(pieceKey(id, p), { type: 'json' });
      const byN = new Map((Array.isArray(kept) ? kept : []).map((c) => [c.n, c]));
      for (const c of list) byN.set(c.n, c);
      await store.setJSON(pieceKey(id, p), [...byN.values()].sort((a, b) => a.n - b.n));
    }
    const low = Math.min(...got.calls.map((c) => c.n));
    next.have = Math.max(next.have || 0, ...got.calls.map((c) => c.n));
    next.first = next.first ? Math.min(next.first, low) : low;
    // only the latest LIMITS.callsKept: the pieces wholly before them go
    const first = Math.max(next.first, next.have - LIMITS.callsKept + 1);
    for (let p = pieceOf(next.first); p < pieceOf(first); p++) await store.delete(pieceKey(id, p));
    next.first = first;
    changed = true;
  }
  if (got.state) {
    next.state = got.state;
    changed = true;
  }
  const answers = (meta.answers || []).filter((a) => now - a.at < LIMITS.answerKeeps);
  if (got.answers && got.answers.length) {
    next.answers = answers.concat(got.answers.map((a) => ({ ...a, at: now }))).slice(-LIMITS.answers);
    changed = true;
  } else if (answers.length !== (meta.answers || []).length) {
    next.answers = answers;
    changed = true;
  }

  // what the second phones asked for since the last push: taken (deleted), and handed over while still fresh
  const commands = [];
  for (const key of await keys(store, commandsAt(id))) {
    const c = await store.get(key, { type: 'json' });
    await store.delete(key);
    if (plain(c) && now - c.at <= LIMITS.commandFresh) commands.push({ id: c.id, action: c.action, ...(c.action === 'point' ? { player: c.player } : null), age: now - c.at });
  }

  // a heartbeat alone is written down only every few seconds: the second phone needs no finer than that
  if (changed || now - (meta.heard || 0) >= LIMITS.heardEvery) {
    next.heard = now;
    await store.setJSON(metaKey(id), next);
  }
  return json(200, { ok: true, now, session: next.session, have: next.have || 0, commands });
}

async function stop(req, store, id, meta, now) {
  if (meta.stopped) return json(200, { ok: true });
  if (!keyMatches(meta, req)) return fail(403, 'This phone can’t stop this link.');
  await deleteAll(store, `calls/${id}/`);
  await deleteAll(store, commandsAt(id));
  // only that it stopped, and when: kept so the second phone can say so, until the clean-up
  await store.setJSON(metaKey(id), { v: LIVE_FORMAT, created: meta.created, heard: now, stopped: now });
  return json(200, { ok: true });
}

// ---------- a command from the second phone ----------

export async function handleCommand({ req, store, id, now = Date.now() }) {
  try {
    if (req.method !== 'POST') return fail(405, 'A command is sent with POST.');
    if (!idOk(id)) return fail(404, UNKNOWN, { gone: true });
    const meta = await readMeta(store, id);
    if (!plain(meta)) return fail(404, UNKNOWN, { gone: true });
    const over = await ended(store, id, meta, now);
    if (over) return over;
    const { value, error } = await bodyOf(req, LIMITS.command);
    if (error) return error;
    const { id: cid, action, player } = value;
    if (typeof cid !== 'string' || !/^[\w-]{1,40}$/.test(cid)) return fail(400, 'That wasn’t understood.');
    if (!LIVE_COMMANDS.includes(action)) return fail(400, 'Only points, lets and Undo can be sent from here.');
    if (action === 'point' && player !== 0 && player !== 1) return fail(400, 'That point wasn’t for either side.');
    if ((await keys(store, commandsAt(id))).length >= LIMITS.commandsQueued) return fail(429, 'Too many at once. Wait a moment, then try again.');
    const key = `${commandsAt(id)}${now.toString(36).padStart(9, '0')}-${cid}`;
    await store.setJSON(key, { id: cid, action, ...(action === 'point' ? { player } : null), at: now });
    return json(202, { ok: true, id: cid });
  } catch (e) {
    console.error('live: a command', e && e.message);
    return fail(500, 'Something went wrong on the server. Try again in a moment.');
  }
}

// ---------- the clean-up ----------

/* Every link not heard from for LIMITS.idle (a stopped one's note included), and anything left of a link whose meta
   has gone, is deleted. Returns how many links went. */
export async function cleanUp(store, now = Date.now()) {
  let gone = 0;
  const known = new Set();
  for (const key of await keys(store, 'meta/')) {
    const id = key.slice('meta/'.length);
    const meta = await store.get(key, { type: 'json' });
    if (plain(meta) && alive(meta, now)) {
      known.add(id);
      continue;
    }
    await forget(store, id);
    gone++;
  }
  for (const prefix of ['calls/', 'cmd/']) {
    const { directories } = await store.list({ prefix, directories: true });
    for (const dir of directories || []) {
      const id = dir.replace(prefix, '').replace(/\/$/, '');
      if (!known.has(id)) await deleteAll(store, `${prefix}${id}/`);
    }
  }
  return gone;
}
