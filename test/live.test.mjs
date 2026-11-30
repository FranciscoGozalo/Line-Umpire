/* The live link: the formats the two phones and the server share (src/core/live.js), when the fence phone sends
   (Pacer), and the server itself (netlify/lib/live.mjs) run against a store in memory, as Netlify Blobs would hold
   it: a link opened, pushed to, read, a point asked for and answered, stopped and cleaned up, and the limits that
   keep a stray link from filling the store. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SETUP, give, scoreboard, startMatch, stateOf } from '../src/core/match.js';
import { readCall } from '../src/core/review.js';
import { matchForWatch, watchState } from '../src/core/watch.js';
import {
  LIMITS, LIVE_COMMANDS, LIVE_FORMAT, PACE, Pacer, agoWords, callsToSend, followStatus, idFromLink, idFromPath, idOk, keyOk, linkFor, liveCall,
  liveCounts, liveMatch, liveState, matchFromLive, mergeCalls, predicted, readLiveCall,
} from '../src/core/live.js';
import { cleanUp, handleCommand, handleCreate, handleSession, storeName } from '../netlify/lib/live.mjs';
import { memoryStore } from '../netlify/lib/memory-store.mjs';

const root = resolve(new URL('..', import.meta.url).pathname);
const read = (p) => readFileSync(join(root, p), 'utf8');

// Calls as calling keeps them in a session's file (Calling.js), and as it looks at them (review.js readCall).
const EVENTS = [
  { t: 12.1, bounce: 12.05, x: 1.2, y: 9.4, half: 'far', out: false, margin: 2.485, line: 'baseline', called: 'in', doubt: 0.038, path: [[-0.15, 0.6, 6.4], [-0.1, 0.8, 7.4], [-0.05, 1, 8.4]] },
  { t: 15.8, bounce: 15.74, x: -3.9, y: 11.942, half: 'far', out: true, margin: -0.042, line: 'baseline', called: 'out', doubt: 0.031, path: [[-0.15, -3.21, 8.94], [-0.1, -3.44, 9.94], [-0.05, -3.67, 10.94]], score: '15–0', point: 0 },
  { t: 19.3, bounce: 19.22, x: 4.151, y: -6.2, half: 'near', out: true, margin: -0.021, line: 'sideline', called: 'too close' },
  { t: 23.9, bounce: 23.81, x: 4.615, y: 7.7, half: 'far', out: true, margin: -0.485, line: 'sideline', called: 'out, muted' },
  { t: 27.2, bounce: 27.1, x: 2.1, y: -6.457, half: 'near', out: true, margin: -0.042, line: 'service line', called: 'fault', doubt: 0.02, serve: 'deuce', from: 'match', second: true, net: { before: 3, after: 2 } },
];
const CALLS = EVENTS.map((e, i) => readCall(e, i + 1));
const aMatch = (more = {}) => startMatch({ ...SETUP, players: [['Morag', ''], ['Sam', '']], ...more }, Date.parse('2026-11-30T14:05:00Z'));
const play = (match, seq, by = 'tap') => { let m = match; for (const ch of seq) m = give(m, Number(ch), by).match; return m; };

// ---------- the formats ----------

test('a link is its id, and the id is found in whatever was pasted', () => {
  const id = 'AbCdEfGhIjKlMnOpQrStUv_-';
  assert.ok(idOk(id));
  assert.equal(linkFor(id), `https://line-umpire.netlify.app/l/${id}`);
  for (const text of [linkFor(id), ` ${linkFor(id)}/ `, `Follow the calls: ${linkFor(id)}`, id, `line-umpire.netlify.app/l/${id}?x=1`]) assert.equal(idFromLink(text), id, text);
  for (const text of ['', 'hello', `${linkFor(id)}x`, linkFor(id.slice(1)), null, 'https://line-umpire.netlify.app/']) assert.equal(idFromLink(text), null, String(text));
  assert.equal(idFromPath(`/l/${id}`), id);
  assert.equal(idFromPath(`/l/${id}/`), id);
  assert.equal(idFromPath('/'), null);
  assert.equal(idFromPath(`/x/l/${id}`), null);
  assert.ok(!idOk(`${id}A`) && !idOk('short') && !idOk(null));
  assert.ok(keyOk('a'.repeat(43)) && !keyOk('a'.repeat(42)));
});

test('a call goes to the second phone as calling keeps it, and is read there exactly as the phone reads it', () => {
  for (const c of CALLS) {
    const sent = liveCall(c);
    assert.ok(JSON.stringify(sent).length < 400, JSON.stringify(sent));
    const back = readLiveCall(JSON.parse(JSON.stringify(sent)));
    assert.deepEqual(back, c, `call ${c.n}`);
  }
  // what only the file needs stays behind
  const fault = liveCall(CALLS[4]);
  for (const key of ['t', 'bounce', 'from', 'net', 'score', 'point']) assert.equal(fault[key], undefined, key);
  assert.deepEqual(Object.keys(fault).sort(), ['called', 'doubt', 'half', 'line', 'margin', 'n', 'second', 'serve', 'x', 'y']);
  assert.equal(liveCall(CALLS[3]).called, 'out, muted');
  // nothing without its number or its place
  assert.equal(liveCall({ ...CALLS[0], n: undefined }), null);
  assert.equal(liveCall({ ...CALLS[0], x: null }), null);
  assert.equal(readLiveCall({ n: 1 }), null);
  assert.equal(readLiveCall('x'), null);
  // the calls to send: those after what the server has, oldest first, at most a push's worth
  assert.deepEqual(callsToSend(CALLS, 3).map((c) => c.n), [4, 5]);
  const many = Array.from({ length: 250 }, (_, i) => ({ ...CALLS[i % 5], n: i + 1 }));
  assert.equal(callsToSend(many, 0).length, LIMITS.callsPerPush);
  assert.equal(callsToSend(many, 200).length, 50);
  assert.equal(callsToSend(many, 200)[0].n, 201);
});

test('the state is the Watch’s, without the court and the calls, with the match the second phone can score on', () => {
  const match = play(aMatch(), '0010');
  const session = { session: '2026-11-30T14:05:00.000Z', demo: false, calls: CALLS.map((c) => ({ verdict: c.verdict })), total: 5, outs: 3, faults: 1 };
  const parts = {
    app: { ready: true, hint: '', lines: 'singles' },
    calling: { paused: false, muted: false, demo: false, hint: '', lines: 'doubles' },
    session,
    match: matchForWatch(match),
    all: { session: session.session, calls: CALLS },
    game: match,
  };
  const state = liveState(parts);
  const watch = watchState(parts);
  for (const key of Object.keys(watch).filter((k) => !['calls', 'court', 'match'].includes(k))) assert.deepEqual(state[key], watch[key], key);
  assert.equal(state.calls, undefined);
  assert.equal(state.court, undefined);
  assert.equal(state.v, LIVE_FORMAT);
  assert.equal(state.lines, 'doubles');
  assert.equal(state.faults, 1);
  assert.deepEqual(Object.keys(state.match).sort(), [...Object.keys(matchForWatch(match)), 'setup', 'won', 'lets', 'letLast'].sort());
  assert.deepEqual([state.match.lets, state.match.letLast], [0, false]);
  assert.equal(state.match.won, '0010');
  assert.deepEqual(state.match.setup.players, [['Morag', ''], ['Sam', '']]);
  // nothing null anywhere, as the Watch's; and small
  const plain = (v) => (Array.isArray(v) ? v.every(plain) : v && typeof v === 'object' ? Object.values(v).every(plain) : v !== null && v !== undefined);
  assert.ok(plain(state));
  assert.ok(JSON.stringify(state).length < 2000, `${JSON.stringify(state).length} characters`);
  // without a match there is none
  assert.equal(liveState({ ...parts, game: null, match: null }).match, undefined);
  assert.equal(liveState({}).session, '');
  assert.equal(liveCounts(state), '5 calls · 2 out · 1 fault');
  // a long match still fits well inside the server's limit
  let long = aMatch();
  for (let i = 0; i < 300 && !stateOf(long).over; i++) long = give(long, i % 3 ? 0 : 1).match;
  assert.ok(JSON.stringify(liveState({ ...parts, game: long })).length < LIMITS.state / 4);
  // the comment that sets the format out names every field
  const comment = read('src/core/live.js');
  for (const key of Object.keys(state).concat(['sentAt', 'setup', 'won', 'lets', 'letLast', 'second', 'canLet'], Object.keys(liveCall(CALLS[4])), ['path'])) assert.match(comment, new RegExp(`\\b${key}\\b`), key);
});

test('a point from the second phone shows at once, as the phone will score it', () => {
  const match = play(aMatch(), '00100');
  const m = liveMatch(match);
  const after = predicted(m, { action: 'point', player: 1 });
  assert.equal(after.won, '001001');
  assert.deepEqual(after.points, scoreboard(stateOf(give(match, 1).match)).points);
  assert.equal(after.line, scoreboard(stateOf(give(match, 1).match)).line);
  const back = predicted(m, { action: 'undo' });
  assert.equal(back.won, '0010');
  assert.equal(back.canUndo, true);
  // nothing to show where nothing would change
  assert.equal(predicted(liveMatch(aMatch()), { action: 'undo' }), null);
  let over = aMatch();
  for (let i = 0; i < 48; i++) over = give(over, 0).match;
  assert.equal(predicted(liveMatch(over), { action: 'point', player: 1 }), null);
  assert.equal(predicted(m, { action: 'point', player: 2 }), null);
  assert.equal(predicted({ ...m, won: '01x' }, { action: 'undo' }), null);
  assert.equal(matchFromLive(null), null);
  // doubles, a no-ad format and a match tie-break come across in the setup
  const doubles = play(aMatch({ kind: 'doubles', players: [['Ana', 'Ben'], ['Cat', 'Dan']], format: { ...SETUP.format, noAd: true } }), '000111');
  const d = predicted(liveMatch(doubles), { action: 'point', player: 0 });
  assert.deepEqual(d.games, [1, 0], 'one deciding point at deuce');
  assert.deepEqual(d.names, ['Ana & Ben', 'Cat & Dan']);
});

test('the fence phone sends a change a moment after it, a second after the one before at most, and beats while idle', () => {
  const p = new Pacer();
  assert.equal(p.wait(0), 0, 'the first goes at once');
  p.started(0);
  assert.equal(p.wait(10), null, 'never two at once');
  p.finished(80, true);
  // nothing changed: a heartbeat, every five seconds, or every second with a match on
  assert.equal(p.wait(100), PACE.idleBeat - 100);
  assert.equal(p.wait(100, true), PACE.beat - 100);
  // a change soon after: held until a second after the last
  p.changed(200);
  assert.equal(p.wait(200), PACE.every - 200);
  p.changed(300);
  assert.equal(p.wait(300), PACE.every - 300, 'a burst goes as one');
  p.started(1000);
  p.finished(1050, true);
  // a change long after: a moment after it, so what changes with it goes too
  p.changed(5000);
  assert.equal(p.wait(5000), Math.max(PACE.settle, 0));
  // a change during a send waits for the next
  p.started(5120);
  p.changed(5150);
  assert.equal(p.wait(5150), null);
  p.finished(5200, true);
  assert.equal(p.wait(5200), 5120 + PACE.every - 5200);
  // failures: again after 1, 2, 4, 8 and then every 15 seconds, changed or not
  p.started(6200);
  p.finished(6300, false);
  assert.equal(p.wait(6300), 1000);
  const waits = [];
  let now = 7300;
  for (let i = 0; i < 6; i++) {
    p.started(now);
    p.finished(now, false);
    waits.push(p.wait(now));
    now += waits[waits.length - 1];
  }
  assert.deepEqual(waits, [2000, 4000, 8000, 15000, 15000, 15000]);
  p.started(now);
  p.finished(now + 50, true);
  assert.equal(p.wait(now + 50), now + PACE.idleBeat - (now + 50), 'back to beating once it works');
  // over a busy minute of play (a change every 300 ms) no more than one send a second
  const q = new Pacer();
  let sends = 0;
  for (let t = 0; t < 60000; t += 10) {
    if (t % 300 === 0) q.changed(t);
    if (q.wait(t) === 0) {
      q.started(t);
      q.finished(t + 5, true);
      sends++;
    }
  }
  assert.ok(sends <= 60 && sends >= 55, `${sends} sends`);
});

test('the second phone keeps each call once, in order, and says plainly how the link is', () => {
  const live = CALLS.map(liveCall);
  let have = mergeCalls([], live.slice(0, 3));
  have = mergeCalls(have, [live[2], live[4], live[3], { n: 9 }, null]);
  assert.deepEqual(have.map((c) => c.n), [1, 2, 3, 4, 5]);
  assert.deepEqual(have[4], CALLS[4]);
  const many = Array.from({ length: 30 }, (_, i) => ({ ...live[0], n: i + 1 }));
  assert.deepEqual(mergeCalls([], many, 10).map((c) => c.n), [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);

  const state = { calling: true, session: 's', paused: false, demo: false };
  assert.equal(followStatus({ reached: true, state }).title, 'Live');
  assert.equal(followStatus({ reached: true, state, age: 2 * 60000 }).title, 'Last heard from the phone 2 min ago');
  assert.equal(followStatus({ reached: true, state: { ...state, calling: false } }).title, 'Calling has stopped');
  assert.equal(followStatus({ reached: true, state: { ...state, calling: false, session: '' } }).title, 'Waiting for calling to start');
  assert.equal(followStatus({ reached: true, state: { ...state, paused: true } }).title, 'Live · Paused');
  assert.equal(followStatus({ reached: true, state: null }).title, 'Waiting for the phone');
  assert.equal(followStatus({}).title, 'Connecting…');
  assert.equal(followStatus({ reached: true, ended: 'stopped', state }).title, 'Sharing has stopped');
  assert.equal(followStatus({ reached: true, ended: 'gone' }).title, 'This link has ended');
  assert.equal(followStatus({ reached: true, offline: true, state }).tone, 'warn');
  assert.equal(agoWords(20000), '20 s ago');
  // short enough for the pill on an iPhone held upright, whenever it was
  for (const ms of [16000, 59000, 59 * 60000, 11 * 3600000]) assert.ok(followStatus({ reached: true, state, age: ms }).title.length <= 36, agoWords(ms));
  assert.equal(agoWords(61 * 60000), '1 h ago');
});

// ---------- the server ----------

const ORIGIN = 'https://line-umpire.netlify.app';
const request = (method, path, { key, body, raw } = {}) => new Request(`${ORIGIN}${path}`, {
  method,
  headers: { ...(key ? { authorization: `Bearer ${key}` } : null), ...(body || raw ? { 'content-type': 'application/json' } : null) },
  body: raw != null ? raw : body ? JSON.stringify(body) : undefined,
});
async function answer(res) {
  const text = await res.text();
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = JSON.parse(text);
  // an error is words to show, never a stack
  if (body.error) assert.doesNotMatch(body.error, /\bat\s+\S+\s+\(|Error:|\.mjs|\.js:/);
  return { status: res.status, body };
}

function server(store = memoryStore()) {
  let clock = Date.parse('2026-11-30T14:00:00Z');
  return {
    store,
    tick: (ms) => { clock += ms; },
    now: () => clock,
    open: async () => answer(await handleCreate({ req: request('POST', '/api/live'), store, now: clock, origin: ORIGIN })),
    push: async (id, key, body) => answer(await handleSession({ req: request('POST', `/api/live/${id}`, { key, body }), store, id, now: clock })),
    read: async (id, q = '') => answer(await handleSession({ req: request('GET', `/api/live/${id}${q}`), store, id, now: clock })),
    stop: async (id, key) => answer(await handleSession({ req: request('DELETE', `/api/live/${id}`, { key }), store, id, now: clock })),
    command: async (id, body, raw) => answer(await handleCommand({ req: request('POST', `/api/live/${id}/command`, { body, raw }), store, id, now: clock })),
  };
}

test('a link opened, pushed to and read: the second phone gets the state and every call, each once', async () => {
  const s = server();
  const { status, body } = await s.open();
  assert.equal(status, 201);
  assert.ok(idOk(body.id) && keyOk(body.key));
  assert.equal(body.link, linkFor(body.id));
  // the key is kept only as its hash
  const meta = JSON.parse(s.store.data.get(`meta/${body.id}`));
  assert.equal(meta.key.length, 64);
  assert.ok(!JSON.stringify(meta).includes(body.key));
  const { id, key } = body;

  // nothing pushed yet: the second phone waits
  let r = await s.read(id);
  assert.equal(r.status, 200);
  assert.equal(r.body.state, null);
  assert.deepEqual(r.body.calls, []);

  const state = liveState({ app: { ready: true, lines: 'singles' }, calling: { lines: 'singles' }, session: { session: 'S1', total: 5, outs: 3, faults: 1 }, game: play(aMatch(), '01') });
  r = await s.push(id, key, { v: 1, session: 'S1', state, calls: CALLS.map(liveCall) });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, now: s.now(), session: 'S1', have: 5, commands: [] });

  s.tick(400);
  r = await s.read(id);
  assert.deepEqual(r.body.state, state);
  assert.equal(r.body.session, 'S1');
  assert.deepEqual(r.body.calls.map((c) => c.n), [1, 2, 3, 4, 5]);
  assert.deepEqual(mergeCalls([], r.body.calls), CALLS, 'read back as the phone reads them');
  assert.equal(r.body.more, false);
  assert.equal(r.body.now - r.body.heard, 400);
  // asked again with what it has: only what is new, and the state only if it has changed since
  r = await s.read(id, '?after=5&session=S1');
  assert.deepEqual(r.body.calls, []);
  assert.deepEqual(r.body.state, state);
  const stamped = { ...state, sentAt: 1764511200123 };
  await s.push(id, key, { v: 1, state: stamped });
  r = await s.read(id, `?after=5&session=S1&seen=${stamped.sentAt}`);
  assert.equal(r.body.same, true);
  assert.equal(r.body.state, undefined);
  assert.ok(JSON.stringify(r.body).length < 300, JSON.stringify(r.body));
  r = await s.read(id, '?after=5&session=S1&seen=17');
  assert.deepEqual(r.body.state, stamped);
  r = await s.read(id, '?after=3&session=S1');
  assert.deepEqual(r.body.calls.map((c) => c.n), [4, 5]);
  // another session's numbers mean nothing here: all of this one's
  r = await s.read(id, '?after=5&session=OLD');
  assert.equal(r.body.calls.length, 5);

  // a heartbeat: written down only every few seconds
  const sets = s.store.counts.set;
  s.tick(1000);
  r = await s.push(id, key, { v: 1, session: 'S1' });
  assert.equal(r.body.have, 5);
  assert.equal(s.store.counts.set, sets, 'a heartbeat a second after a write is not written');
  s.tick(LIMITS.heardEvery);
  await s.push(id, key, { v: 1, session: 'S1' });
  assert.equal(s.store.counts.set, sets + 1);
  assert.equal((await s.read(id)).body.heard, s.now());

  // a new session: the last one's calls go, and the numbers start again
  r = await s.push(id, key, { v: 1, state: { ...state, session: 'S2', total: 1 }, calls: [liveCall(CALLS[2])] });
  assert.equal(r.body.session, 'S2');
  assert.equal(r.body.have, 3);
  assert.deepEqual((await s.read(id, '?after=5&session=S1')).body.calls.map((c) => c.n), [3]);
  assert.ok(![...s.store.data.keys()].some((k) => k.startsWith(`calls/${id}/`) && JSON.parse(s.store.data.get(k)).some((c) => c.n === 1)));
});

test('a long session: a read hands over a few hundred at a time, and only the latest thousand are kept', async () => {
  const s = server();
  const { id, key } = (await s.open()).body;
  const one = liveCall(CALLS[1]);
  for (let from = 1; from <= 1300; from += LIMITS.callsPerPush) {
    const calls = Array.from({ length: LIMITS.callsPerPush }, (_, i) => ({ ...one, n: from + i }));
    const r = await s.push(id, key, { session: 'S', calls });
    assert.equal(r.body.have, from + LIMITS.callsPerPush - 1);
  }
  const meta = JSON.parse(s.store.data.get(`meta/${id}`));
  assert.equal(meta.have, 1300);
  assert.equal(meta.first, 301);
  // the pieces wholly before the first kept are gone
  const pieces = [...s.store.data.keys()].filter((k) => k.startsWith(`calls/${id}/`));
  assert.equal(pieces.length, 1000 / LIMITS.page);
  let got = [];
  let after = 0;
  for (let i = 0; i < 10; i++) {
    const r = await s.read(id, `?after=${after}&session=S`);
    got = got.concat(r.body.calls);
    assert.ok(r.body.calls.length <= LIMITS.callsPerRead);
    if (!r.body.more) break;
    after = r.body.calls[r.body.calls.length - 1].n;
  }
  assert.equal(got.length, 1000);
  assert.equal(got[0].n, 301);
  assert.equal(got[999].n, 1300);
});

test('a point asked for by the second phone reaches the fence phone with its next push, and its answer comes back', async () => {
  const s = server();
  const { id, key } = (await s.open()).body;
  await s.push(id, key, { session: 'S', state: liveState({ session: { session: 'S' }, game: aMatch() }) });
  let r = await s.command(id, { id: 'c1', action: 'point', player: 1 });
  assert.equal(r.status, 202);
  assert.deepEqual(r.body, { ok: true, id: 'c1' });
  s.tick(300);
  r = await s.command(id, { id: 'c2', action: 'undo' });
  assert.equal(r.status, 202);
  s.tick(400);
  r = await s.push(id, key, { session: 'S' });
  assert.deepEqual(r.body.commands, [{ id: 'c1', action: 'point', player: 1, age: 700 }, { id: 'c2', action: 'undo', age: 400 }]);
  // taken once
  r = await s.push(id, key, { session: 'S' });
  assert.deepEqual(r.body.commands, []);
  // the answers, for the second phone, for a minute
  await s.push(id, key, { session: 'S', answers: [{ id: 'c1', ok: true }, { id: 'c2', ok: false, error: 'There’s no point to take back.' }] });
  r = await s.read(id);
  assert.deepEqual(r.body.answers, [{ id: 'c1', ok: true }, { id: 'c2', ok: false, error: 'There’s no point to take back.' }]);
  s.tick(LIMITS.answerKeeps);
  assert.deepEqual((await s.read(id)).body.answers, []);
  // a command the fence phone didn't take in time is let go: the second phone has stopped waiting
  await s.command(id, { id: 'late', action: 'point', player: 0 });
  s.tick(LIMITS.commandFresh + 1);
  assert.deepEqual((await s.push(id, key, { session: 'S' })).body.commands, []);
  assert.equal([...s.store.data.keys()].filter((k) => k.startsWith('cmd/')).length, 0);
  // only points, Undo and lets, from anyone with the link; nothing else
  for (const [body, status] of [
    [{ id: 'x', action: 'stop' }, 400], [{ id: 'x', action: 'mute', on: true }, 400], [{ id: 'x', action: 'point', player: 2 }, 400],
    [{ id: 'x y', action: 'undo' }, 400], [{ action: 'undo' }, 400], [{ id: 'x', action: 'point', player: '0' }, 400],
  ]) assert.equal((await s.command(id, body)).status, status, JSON.stringify(body));
  assert.equal((await s.command(id, null, '{"id":')).status, 400);
  assert.equal((await s.command(id, null, JSON.stringify({ id: 'x', action: 'undo', pad: 'x'.repeat(LIMITS.command) }))).status, 413);
  assert.deepEqual(LIVE_COMMANDS, ['point', 'undo', 'let']);
  assert.equal((await s.command(id, { id: 'l', action: 'let' })).status, 202);
});

test('a stray link can’t fill the store: commands wait ten at most, pushes need the key and are kept small', async () => {
  const s = server();
  const { id, key } = (await s.open()).body;
  for (let i = 0; i < LIMITS.commandsQueued; i++) assert.equal((await s.command(id, { id: `c${i}`, action: 'undo' })).status, 202);
  const r = await s.command(id, { id: 'more', action: 'undo' });
  assert.equal(r.status, 429);
  assert.match(r.body.error, /Wait a moment/);
  // without the key, or with another, nothing is pushed or stopped
  const other = 'b'.repeat(43);
  assert.equal((await s.push(id, other, { session: 'S' })).status, 403);
  assert.equal((await s.push(id, null, { session: 'S' })).status, 403);
  assert.equal((await s.stop(id, other)).status, 403);
  // too much at once
  assert.equal((await s.push(id, key, { session: 'S', state: { session: 'S', pad: 'x'.repeat(LIMITS.state) } })).status, 400);
  assert.equal((await s.push(id, key, { session: 'S', calls: Array.from({ length: LIMITS.callsPerPush + 1 }, (_, i) => ({ n: i + 1 })) })).status, 400);
  assert.equal((await s.push(id, key, { session: 'S', calls: [{ n: 1, pad: 'x'.repeat(LIMITS.call) }] })).status, 400);
  assert.equal((await s.push(id, key, { session: 'S', calls: [{ n: 0 }] })).status, 400);
  assert.equal((await s.push(id, key, { calls: [{ n: 1 }] })).status, 400, 'calls need their session');
  assert.equal((await s.push(id, key, { session: 'S', pad: 'x'.repeat(LIMITS.body) })).status, 413);
  assert.equal((await s.push(id, key, { v: 2 })).status, 400);
  // ids that were never made, and ids that aren't ids
  for (const bad of ['nope', 'A'.repeat(24), '../meta/x']) {
    const g = await s.read(bad);
    assert.equal(g.status, 404);
    assert.equal(g.body.gone, true);
  }
  // only so many links at once
  const full = server();
  for (let i = 0; i < LIMITS.sessions; i++) await full.store.setJSON(`meta/x${i}`, { created: full.now() });
  assert.equal((await full.open()).status, 503);
  // nothing but POST opens one
  assert.equal((await answer(await handleCreate({ req: request('GET', '/api/live'), store: full.store }))).status, 405);
});

test('Stop Sharing deletes the session at once; an idle link is gone after 12 hours; the clean-up leaves nothing behind', async () => {
  const s = server();
  const a = (await s.open()).body;
  const b = (await s.open()).body;
  for (const { id, key } of [a, b]) {
    await s.push(id, key, { session: 'S', state: liveState({ session: { session: 'S', total: 5 }, game: play(aMatch(), '0011') }), calls: CALLS.map(liveCall) });
    await s.command(id, { id: 'c', action: 'undo' });
  }
  let r = await s.stop(a.id, a.key);
  assert.deepEqual(r.body, { ok: true });
  // what is left of a: only that it stopped
  const left = [...s.store.data.keys()].filter((k) => k.includes(a.id));
  assert.deepEqual(left, [`meta/${a.id}`]);
  const tomb = JSON.parse(s.store.data.get(`meta/${a.id}`));
  assert.deepEqual(Object.keys(tomb).sort(), ['created', 'heard', 'stopped', 'v']);
  r = await s.read(a.id);
  assert.equal(r.status, 410);
  assert.equal(r.body.stopped, true);
  assert.equal((await s.push(a.id, a.key, { session: 'S' })).status, 403, 'a stopped link has no key left');
  assert.equal((await s.command(a.id, { id: 'c', action: 'undo' })).status, 410);
  assert.equal((await s.stop(a.id, a.key)).status, 200, 'stopping twice is fine');

  // b: heard from 11 hours ago is still there; 12, and it's gone, on reading it
  s.tick(11 * 3600 * 1000);
  assert.equal((await cleanUp(s.store, s.now())), 0);
  assert.equal((await s.read(b.id)).status, 200);
  s.tick(3600 * 1000);
  r = await s.read(b.id);
  assert.equal(r.status, 410);
  assert.equal(r.body.gone, true);
  assert.ok(![...s.store.data.keys()].some((k) => k.includes(b.id)));
  // a's note goes with the hourly clean-up, and anything left of a link whose note has gone
  await s.store.setJSON('calls/orphanorphanorphanorph1/00000', [{ n: 1 }]);
  await s.store.setJSON('cmd/orphanorphanorphanorph1/0-c', { id: 'c' });
  const fresh = (await s.open()).body;
  assert.equal(await cleanUp(s.store, s.now()), 1);
  assert.deepEqual([...s.store.data.keys()], [`meta/${fresh.id}`]);
});

test('the functions are where the app and the site look for them, on Netlify', () => {
  const toml = read('netlify.toml');
  assert.match(toml, /command = "EXPO_PUBLIC_LIVE_SITE=1 npx expo export --platform web && npm ci --prefix netlify"/);
  assert.match(toml, /publish = "dist"/);
  assert.match(toml, /directory = "netlify\/functions"/);
  assert.match(toml, /from = "\/l\/\*"\s+to = "\/index.html"\s+status = 200/);
  const fn = (name) => read(`netlify/functions/${name}.mjs`);
  assert.match(fn('live-create'), /path: '\/api\/live',/);
  assert.match(fn('live'), /path: '\/api\/live\/:id',/);
  assert.match(fn('live-command'), /path: '\/api\/live\/:id\/command',/);
  assert.match(fn('live-cleanup'), /schedule: '17 \* \* \* \*'/);
  // two rate limits, as the free plan allows: opening links and commands
  const limited = ['live-create', 'live', 'live-command', 'live-cleanup'].filter((n) => /rateLimit/.test(fn(n)));
  assert.deepEqual(limited, ['live-create', 'live-command']);
  for (const name of ['live-create', 'live', 'live-command', 'live-cleanup']) assert.match(fn(name), /getStore\(\{ name: storeName\(context\), consistency: 'strong' \}\)/);
  assert.equal(storeName({ deploy: { context: 'production' } }), 'live');
  assert.equal(storeName({ deploy: { context: 'deploy-preview' } }), 'live-deploy-preview');
  // the server's packages are its own: the app's are untouched by them
  const app = JSON.parse(read('package.json'));
  assert.equal(app.dependencies['@netlify/blobs'], undefined);
  assert.ok(JSON.parse(read('netlify/package.json')).dependencies['@netlify/blobs']);
  // the app and the site look at the same address
  assert.match(read('src/core/live.js'), /LIVE_ORIGIN = 'https:\/\/line-umpire\.netlify\.app'/);
  const aasa = JSON.parse(read('public/.well-known/apple-app-site-association'));
  assert.match(aasa.applinks.details[0].appIDs[0], /^[A-Z0-9]{10}\.com\.franciscogozalo\.lineumpire$/);
  assert.deepEqual(aasa.applinks.details[0].components.map((c) => c['/']), ['/l/*']);
});
