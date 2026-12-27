/* The narrator as iPhone records it (src/narrator.js, src/elevenlabs.js), and a reel's songs as it has them composed (src/songs.js),
   with a stand-in for ElevenLabs, for the files and
   for the Keychain: what is asked for, what is kept, and what is said when it can't be had. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { pastMatches } from '../src/core/sample.js';
import { plotOf } from '../src/core/story.js';
import { written } from '../tools/pretend-claude.mjs';

const root = new URL('..', import.meta.url).pathname;
const FAKES = {
  react: 'export const useEffect = () => {}, useMemo = (f) => f(), useRef = (x) => ({ current: x }), useState = (x) => [typeof x === "function" ? x() : x, () => {}];',
  'expo/fetch': 'export const fetch = (...a) => globalThis.phone.fetch(...a);',
  'expo-file-system': `const files = () => globalThis.phone.files;
    export const Paths = { document: 'doc', cache: 'cache' };
    export class Directory { constructor(...p) { this.path = p.join('/'); } get exists() { return files().has(this.path); } create() { files().set(this.path, null); }
      list() { return [...files().keys()].filter((k) => k.startsWith(this.path + '/')).map((k) => new File(k)); } }
    export class File { constructor(...p) { this.path = p.map((x) => x.path || x).join('/'); } get exists() { return files().has(this.path); } get size() { return files().get(this.path).data.length; }
      get modificationTime() { return files().get(this.path).at; } create() { if (globalThis.phone.full) throw new Error('no space'); files().set(this.path, { data: new Uint8Array(), at: ++globalThis.phone.now }); }
      delete() { files().delete(this.path); } writeSync(d) { files().get(this.path).data = d; } base64Sync() { return Buffer.from(files().get(this.path).data).toString('base64'); } textSync() { return ''; } }`,
  './preview': 'export const previewScreen = null, previewKeys = false, previewTold = false, previewWriter = null, previewApple = null, previewChoices = {};',
  '../modules/umpire': "export const appleStands = () => globalThis.phone.apple || { state: 'none' }; export const appleWrites = (what) => globalThis.phone.writes(what);",
  './secure': 'const s = () => globalThis.phone.secrets; export const getSecret = async (n) => s().get(n) || null; export const setSecret = async (n, v) => { if (v) s().set(n, v); else s().delete(n); return true; };',
};
const made = await build({
  stdin: { contents: "export * from './src/narrator.js'; export { keepKey, keyNow } from './src/elevenlabs.js'; export * from './src/songs.js';", resolveDir: root },
  bundle: true, write: false, format: 'esm', logLevel: 'error',
  plugins: [{ name: 'fakes', setup(b) { b.onResolve({ filter: /.*/ }, (a) => (FAKES[a.path] ? { path: a.path, namespace: 'fake' } : null)); b.onLoad({ filter: /.*/, namespace: 'fake' }, (a) => ({ contents: FAKES[a.path] })); } }],
});
const file = join(mkdtempSync(join(tmpdir(), 'umpire-narrator-')), 'phone.mjs');
writeFileSync(file, made.outputFiles[0].text);

const VOICES = { voices: [{ name: 'The Tennis Broker (female)', voice_id: 'f' }, { name: 'The Tennis Broker', voice_id: 'm' }] };
const answer = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body), arrayBuffer: async () => body.buffer });
const KEY = `sk_${'a1'.repeat(20)}`;
function phone({ voices = VOICES, say = () => answer(200, new Uint8Array(48000)) } = {}) {
  const asked = [];
  globalThis.phone = {
    asked, files: new Map(), secrets: new Map(), now: 0, full: false,
    fetch: async (url, init) => { asked.push({ url, init }); return url.endsWith('/voices') ? answer(200, voices) : say(url, init); },
  };
  return globalThis.phone;
}
const LINE = '[calm] [unhurried] One point from losing it all.';

test('a line is recorded once in The Tennis Broker voice, and kept', async () => {
  const { keepKey, recordLine, recordedFor, recordingOf } = await import(file);
  const p = phone();
  assert.equal(recordedFor(LINE), null);
  assert.equal(await recordLine(LINE), 'none', 'nothing is asked of anyone without a key');
  assert.equal(p.asked.length, 0);
  assert.equal((await keepKey(`  ${KEY}\n`)).state, 'ready');
  assert.equal(await recordLine(LINE), 'ready');
  const { url, init } = p.asked.at(-1);
  assert.match(url, /^https:\/\/api\.elevenlabs\.io\/v1\/text-to-speech\/m\?/, 'his voice, not another of its versions');
  assert.equal(init.headers['xi-api-key'], KEY);
  assert.deepEqual(JSON.parse(init.body), { text: LINE, model_id: 'eleven_v4' });
  assert.equal(recordedFor(LINE), 3, 'three seconds of 128 kilobits');
  assert.equal(Buffer.from(recordingOf(LINE), 'base64').length, 48000);
  assert.ok(![...p.files.keys()].some((k) => k.includes(KEY)));
  assert.ok(p.asked.every((x) => x.url.startsWith('https://api.elevenlabs.io/')), 'the key goes to ElevenLabs alone');
});

test('what stops it is told apart, and nothing is kept for it', async () => {
  const { keepKey, recordLine, recordedFor } = await import(file);
  let n = 0;
  const stopped = async (say, more = {}) => {
    const line = `[low] Try ${++n}.`;
    const p = phone({ say, ...more });
    await keepKey(KEY);
    p.full = !!more.full;
    const state = await recordLine(line);
    assert.equal(recordedFor(line), null);
    return state;
  };
  assert.equal(await stopped(() => answer(401, { detail: { status: 'invalid_api_key' } })), 'refused');
  assert.equal(await stopped(() => answer(401, { detail: { status: 'quota_exceeded' } })), 'spent');
  assert.equal(await stopped(() => answer(429, {})), 'busy_there');
  assert.equal(await stopped(() => answer(500, {})), 'offline');
  assert.equal(await stopped(() => { throw new Error('no network'); }), 'offline');
  assert.equal(await stopped(() => answer(200, new Uint8Array(300))), 'offline', 'nothing said');
  assert.equal(await stopped(undefined, { voices: { voices: [{ name: 'Rachel', voice_id: 'r' }] } }), 'novoice', 'never another voice in its place');
  assert.equal(await stopped(undefined, { full: true }), 'full');
});

test('the oldest recordings go once there are too many', async () => {
  const { keepKey, recordLine, recordedFor, tidy } = await import(file);
  phone();
  await keepKey(KEY);
  for (let i = 0; i < 245; i++) await recordLine(`[low] Line ${i}.`);
  tidy();
  assert.equal([...globalThis.phone.files.keys()].filter((k) => k.endsWith('.mp3')).length, 240);
  assert.equal(recordedFor('[low] Line 0.'), null);
  assert.equal(recordedFor('[low] Line 244.'), 3);
});

test('a Claude key is one of Anthropic’s, and is shown without giving it away', async () => {
  const { checkClaudeKey, claudeKey, forgetClaudeKey, keepClaudeKey } = await import(file);
  phone();
  const key = `sk-ant-api03-${'b2'.repeat(30)}`;
  const asked = globalThis.phone.fetch;
  const answer = (status) => { globalThis.phone.fetch = async (url, init) => { assert.ok(url.startsWith('https://api.anthropic.com/v1/models')); assert.equal(init.headers['x-api-key'], key); return { ok: status === 200, status }; }; };
  const shown = 'sk-…b2b2';
  assert.equal((await keepClaudeKey(KEY)).state, 'bad', 'not ElevenLabs’');
  assert.deepEqual(await claudeKey(), { key: null, state: 'none' });
  answer(200);
  assert.deepEqual(await keepClaudeKey(key), { key: shown, state: 'ready' });
  assert.deepEqual(await claudeKey(), { key: shown, state: 'ready' });
  answer(401);
  assert.deepEqual(await checkClaudeKey(), { key: shown, state: 'refused' });
  assert.deepEqual(await claudeKey(), { key: shown, state: 'unchecked' });
  assert.equal((await keepClaudeKey('not a key')).state, 'bad');
  assert.equal((await claudeKey()).key, shown, 'the one there stays');
  globalThis.phone.fetch = async () => { throw new Error('no signal'); };
  assert.equal((await checkClaudeKey()).state, 'offline');
  await forgetClaudeKey();
  assert.deepEqual(await claudeKey(), { key: null, state: 'none' });
  globalThis.phone.fetch = asked;
});

test('Claude’s story is kept for its match, its style and its very pages, and waits for as long as it takes', async () => {
  const { keepClaudeKey, useStory } = await import(file);
  const p = phone();
  p.fetch = async () => ({ ok: true, status: 200 });
  await keepClaudeKey(`sk-ant-api03-${'b2'.repeat(30)}`);
  const match = pastMatches()[0];
  const plot = plotOf(match);
  const page = (chosen, more = {}) => useStory({ match, plot, chosen, umpire: true, style: 'trailer', asked: null, ...more });
  const pages = ['sets', 'turn'];
  const before = page(pages);
  assert.equal(before.theirs, null);
  assert.ok(before.lines.length && before.title, 'the app’s own, until there is one');
  const lines = [['sets', 'One set each, and neither side was finished.'], ['turn', 'Then {B} had the match on the end of one point.'], ['turned', '{A} kept it.'], ['after', '{A} had one point left, and it was enough.']].map(([slot, line]) => ({ slot, line, tone: 'still' }));
  const claude = (body, status = 200) => [status, new TextEncoder().encode(JSON.stringify(body))];
  const said = JSON.stringify({ story: 'S', title: 'One Point Left', plan: [], lines });
  const answer = [200, new TextEncoder().encode([{ type: 'message_start', message: {} }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: said } }, { type: 'message_delta', delta: { stop_reason: 'end_turn' } }].map(written).join(''))];
  const asked = composer([answer]);
  const [got, twice] = await Promise.all([before.write(), page(pages).write()]);
  assert.deepEqual([got.state, twice.state, asked.length], ['ready', 'ready', 1], 'asked for twice while it is being written, it is paid for once');
  assert.deepEqual([asked[0].method, asked[0].url, asked[0].timeout, asked[0].headers['x-api-key'].slice(0, 7)], ['POST', 'https://api.anthropic.com/v1/messages', 90000, 'sk-ant-']);
  assert.ok(asked[0].onprogress, 'an iPhone hands over what has come so far only where it was asked to before it was sent');
  const after = page(pages);
  assert.deepEqual([after.theirs, after.title, after.lines.map((l) => l.line)], ['claude', 'One Point Left', lines.map((l) => l.line)]);
  // other pages, another style, or turned off: not that story
  for (const other of [page([...pages, 'numbers']), page(pages, { style: 'dry' }), page(pages, { asked: 'own' })]) assert.equal(other.theirs, null);
  assert.equal(page(pages, { asked: 'own' }).due, false);
  // what can't be had says why, and leaves what there was
  composer([claude({}, 401)]);
  assert.equal((await after.write()).state, 'refused');
  assert.equal(page(pages).title, 'One Point Left');
  composer([[0]]);
  assert.equal((await page(['flow']).write()).state, 'offline');

  // Apple's model on this iPhone from now on: what Claude wrote stands, the next is Apple's, with no key and nothing sent to Claude
  p.apple = { state: 'ready' };
  const none = composer([]);
  assert.deepEqual([page(pages).writer, page(pages).theirs, page(pages).due], ['apple', 'claude', false]);
  let told = null;
  p.writes = async (what) => { told = what; what.onText(said.slice(0, 40)); return { text: said }; };
  assert.equal((await page(pages).write()).state, 'ready');
  assert.deepEqual([page(pages).theirs, none.length, told.slots, told.rules.includes('real tennis match')], ['apple', 0, ['sets', 'turn', 'turned', 'after'], true]);
  p.writes = async () => ({ state: 'limit' });
  assert.deepEqual([(await page(['flow']).write()).state, page(['flow']).theirs], ['limit', null]);
  // its use up for today and no key for Claude: what was written stays, and nothing is waited for
  p.apple = { state: 'limit' };
  assert.deepEqual([page(pages).theirs, page(pages).writer, page(['flow']).due], ['apple', 'own', false]);
});

test('a line’s recording can be let go, to be recorded afresh', async () => {
  const { keepKey, recordLine, recordedFor, forgetLines } = await import(file);
  const p = phone();
  await keepKey(KEY);
  await recordLine(LINE);
  assert.equal(recordedFor(LINE), 3);
  forgetLines([LINE, 'one never recorded']);
  assert.equal(recordedFor(LINE), null);
  await recordLine(LINE);
  assert.equal(p.asked.filter((x) => x.url.includes('text-to-speech')).length, 2);
});

/* A song is asked for by XMLHttpRequest, the one way an iPhone can be told to wait more than a minute. */
function composer(answers) {
  const asked = [];
  globalThis.XMLHttpRequest = class {
    headers = {};
    open(method, url) { Object.assign(this, { method, url }); }
    setRequestHeader(name, value) { this.headers[name] = value; }
    send(body) {
      asked.push({ ...this, body: JSON.parse(body) });
      const [status, data] = answers.shift();
      setTimeout(() => { if (!status) { this.onerror(); return; } this.status = status; this.readyState = 2; if (this.onreadystatechange) this.onreadystatechange(); this.response = data.buffer || new TextEncoder().encode(JSON.stringify(data)).buffer; this.responseText = this.responseType ? undefined : new TextDecoder().decode(this.response); if (this.onprogress) this.onprogress(); this.onload(); }, 5);
    }
  };
  return asked;
}
const SONG = (seconds) => new Uint8Array(seconds * 16000);
test('a song is composed once with one’s own key, stays with its match, and is there for others only once it is kept', async () => {
  const { keepKey, composeSong, composing, keepSong, keptSongs, removeSong, songById, songData, songFor } = await import(file);
  const p = phone();
  const about = { match: 'm1', label: 'Morag v Sam, Sun 20 Dec' };
  const songs = () => [...p.files.keys()].filter((k) => k.includes('.songs/')).length;
  let asked = composer([]);
  assert.equal((await composeSong('clay', 47.36, about)).state, 'none');
  assert.equal(asked.length, 0, 'nothing is asked of anyone without a key');

  await keepKey(KEY);
  asked = composer([[200, SONG(47)]]);
  const both = [composeSong('clay', 47.36, about), composeSong('clay', 47.36, about)];
  assert.ok(composing('m1', 'clay') && !composing('m1', 'park'));
  const [one, two] = await Promise.all(both);
  assert.equal(asked.length, 1, 'asked for twice while it is being composed, it is paid for once');
  assert.equal(one.song.id, two.song.id);
  assert.ok(!composing('m1', 'clay'));
  const [req] = asked;
  assert.deepEqual([req.method, req.url.split('?')[0], req.headers['xi-api-key'], req.timeout], ['POST', 'https://api.elevenlabs.io/v1/music', KEY, 240000]);
  assert.equal(req.body.music_length_ms, 47360);
  assert.equal(songFor('m1', 'clay').id, one.song.id);
  assert.equal(songFor('m2', 'clay'), null);
  assert.equal(Buffer.from(songData(one.song), 'base64').length, 47 * 16000);
  assert.deepEqual(keptSongs(), []);

  // one style beside another for the same match, both there; another of the same style takes its place, but for one that is kept
  const make = async (style, match = 'm1') => { composer([[200, SONG(30)]]); await new Promise((ok) => setTimeout(ok, 5)); return (await composeSong(style, 30, { ...about, match })).song; };
  const park = await make('park');
  assert.deepEqual([songs(), songFor('m1', 'clay').id, songFor('m1', 'park').id], [2, one.song.id, park.id]);
  const again = await make('park');
  assert.deepEqual([songs(), songById(park.id), songFor('m1', 'park').id], [2, null, again.id]);
  keepSong(one.song.id, true);
  await make('clay');
  assert.equal(songs(), 3);
  // and of those nobody kept, the latest few
  for (const style of ['grass', 'hard', 'carpet', 'show', 'park']) await make(style, 'm2');
  assert.equal(songs(), 7);
  assert.equal(songFor('m1', 'park'), null);
  assert.deepEqual(keptSongs().map((s) => [s.style, s.label]), [['clay', about.label]]);
  removeSong(one.song.id);
  assert.deepEqual([keptSongs().length, songs(), songData(one.song)], [0, 6, null]);
});

test('a song that can’t be had says why, and leaves what there was', async () => {
  const { keepKey, composeSong, songFor } = await import(file);
  const p = phone();
  await keepKey(KEY);
  const about = { match: 'm9', label: '' };
  composer([[200, SONG(20)], [401, { detail: { status: 'missing_permissions' } }], [402, { detail: { message: 'Upgrade' } }], [0], [200, SONG(1)], [200, SONG(20)]]);
  const { song } = await composeSong('show', 20, about);
  for (const state of ['closed', 'plan', 'offline', 'failed']) assert.equal((await composeSong('show', 20, about)).state, state);
  p.full = true;
  await new Promise((ok) => setTimeout(ok, 5));
  assert.equal((await composeSong('show', 20, about)).state, 'full');
  assert.equal(songFor('m9', 'show').id, song.id);
});
