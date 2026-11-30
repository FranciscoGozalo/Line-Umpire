/* Keeping a secret (src/secure.js): in the Keychain where the build has it, else in the app's own file, and a secret
   the file kept before (a build without the Keychain) moved into the Keychain the first time it is read. secure.js
   is run here as it is, with the three things it takes from the app (react-native's Platform, expo's
   requireOptionalNativeModule, store.js's fileStore) and the Keychain made up here. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const SOURCE = readFileSync(new URL('src/secure.js', root), 'utf8');
// the file the version before the Keychain kept the ElevenLabs key in (src/store.js fileStore)
const FILE = '.line-umpire-secrets.json';

let loads = 0;
async function load({ keychain = null, os = 'ios', files = new Map(), refuse = false } = {}) {
  const stand = {
    Platform: { OS: os },
    requireOptionalNativeModule: (name) => (name === 'ExpoSecureStore' && keychain ? {} : null),
    fileStore: (name) => ({
      read: () => ({ ...(files.get(name) || {}) }),
      write: (patch) => files.set(name, { ...(files.get(name) || {}), ...patch }),
    }),
    require: (name) => {
      assert.equal(name, 'expo-secure-store');
      return {
        getItemAsync: async (k) => (keychain.has(k) ? keychain.get(k) : null),
        setItemAsync: async (k, v) => { if (refuse) throw new Error('refused'); keychain.set(k, v); },
        deleteItemAsync: async (k) => { if (refuse) throw new Error('refused'); keychain.delete(k); },
      };
    },
  };
  globalThis.__secure = stand;
  const swaps = [
    ["import { Platform } from 'react-native';", 'const { Platform } = globalThis.__secure;'],
    ["import { requireOptionalNativeModule } from 'expo';", 'const { requireOptionalNativeModule } = globalThis.__secure;'],
    ["import { fileStore } from './store';", 'const { fileStore } = globalThis.__secure;\nconst require = (n) => globalThis.__secure.require(n);'],
  ];
  let src = SOURCE;
  for (const [from, to] of swaps) {
    assert.ok(src.includes(from), `secure.js takes ${from}`);
    src = src.replace(from, to);
  }
  loads += 1;
  const mod = await import(`data:text/javascript,${encodeURIComponent(`${src}\n// ${loads}`)}`);
  return { ...mod, files, keychain };
}

const fileHas = (files) => files.get(FILE) || {};

test('a key kept in the file before the Keychain moves into it the first time it is read, and leaves the file', async () => {
  const files = new Map([[FILE, { elevenlabs: 'sk_kept_before', elevenlabsVoice: 'voice123' }]]);
  const keychain = new Map();
  const s = await load({ keychain, files });
  assert.equal(await s.getSecret('elevenlabs'), 'sk_kept_before');
  assert.equal(keychain.get('elevenlabs'), 'sk_kept_before');
  assert.equal(fileHas(files).elevenlabs, null);
  // the voice the key found moves the same way when it is read
  assert.equal(await s.getSecret('elevenlabsVoice'), 'voice123');
  assert.equal(keychain.get('elevenlabsVoice'), 'voice123');
  assert.equal(fileHas(files).elevenlabsVoice, null);
  // from then on, from the Keychain
  assert.equal(await s.getSecret('elevenlabs'), 'sk_kept_before');
});

test('with the Keychain a secret is never written to the file; forgotten, it goes from both', async () => {
  const files = new Map();
  const keychain = new Map();
  const s = await load({ keychain, files });
  assert.equal(await s.setSecret('elevenlabs', 'sk_new'), true);
  assert.equal(keychain.get('elevenlabs'), 'sk_new');
  assert.equal(fileHas(files).elevenlabs, undefined);
  assert.equal(await s.getSecret('elevenlabs'), 'sk_new');
  // forgotten (the ElevenLabs Key page's Remove): a key the file still held from before goes too
  files.set(FILE, { elevenlabs: 'sk_left_in_file' });
  assert.equal(await s.setSecret('elevenlabs', null), true);
  assert.equal(keychain.has('elevenlabs'), false);
  assert.equal(fileHas(files).elevenlabs, null);
  assert.equal(await s.getSecret('elevenlabs'), null);
});

test('a Keychain that refuses keeps nothing in the file, and says so', async () => {
  const files = new Map();
  const s = await load({ keychain: new Map(), files, refuse: true });
  assert.equal(await s.setSecret('elevenlabs', 'sk_new'), false);
  assert.equal(fileHas(files).elevenlabs, undefined);
  // a key from before still reads, from the file, while the Keychain won't take it
  files.set(FILE, { elevenlabs: 'sk_kept_before' });
  assert.equal(await s.getSecret('elevenlabs'), 'sk_kept_before');
  assert.equal(fileHas(files).elevenlabs, 'sk_kept_before');
});

test('without the Keychain (0.2.0, the browser preview) the file keeps it, as before', async () => {
  for (const [os, keychain] of [['ios', null], ['web', new Map()]]) {
    const files = new Map();
    const s = await load({ os, keychain, files });
    assert.equal(await s.getSecret('elevenlabs'), null);
    assert.equal(await s.setSecret('elevenlabs', 'sk_here'), true);
    assert.equal(fileHas(files).elevenlabs, 'sk_here');
    assert.equal(await s.getSecret('elevenlabs'), 'sk_here');
    assert.equal(await s.setSecret('elevenlabs', ''), true);
    assert.equal(await s.getSecret('elevenlabs'), null);
    if (keychain) assert.equal(keychain.size, 0, 'nothing of the Keychain is used off iPhone');
  }
});

test('the names the app keeps secrets under are ones the Keychain takes', async () => {
  const s = await load({ keychain: new Map() });
  const broker = readFileSync(new URL('src/broker.js', root), 'utf8');
  const names = [...broker.matchAll(/^const (?:KEY|VOICE) = '([^']+)';/gm)].map((m) => m[1]);
  assert.deepEqual(names, ['elevenlabs', 'elevenlabsVoice']);
  for (const name of names) {
    assert.equal(await s.setSecret(name, 'x'), true, name);
    assert.equal(await s.getSecret(name), 'x', name);
  }
  assert.equal(await s.setSecret('eleven labs', 'x'), false);
  assert.equal(await s.getSecret('eleven labs'), null);
});
