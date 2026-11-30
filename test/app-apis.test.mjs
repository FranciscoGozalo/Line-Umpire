/* The app's screens can only be run on an iPhone, so a name that an Expo package doesn't have (a lock that doesn't
   exist, a function spelt differently) would only show there, as something quietly not happening. This reads the
   app's source and checks every name it takes from those packages against what the installed packages declare. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const PACKAGES = ['expo-screen-orientation', 'expo-keep-awake', 'expo-file-system', 'expo-sharing', 'expo-status-bar', 'expo-asset', 'expo-haptics'];
// expo-asset comes with expo, and is installed inside it
const where = (pkg) => [join(root, 'node_modules', pkg), join(root, 'node_modules', 'expo', 'node_modules', pkg)].find((p) => existsSync(join(p, 'build')));

function files(dir, pick) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...files(p, pick));
    else if (pick(p)) out.push(p);
  }
  return out;
}

const sources = files(join(root, 'src'), (p) => p.endsWith('.js') && !p.endsWith('.web.js'));
const declared = (pkg) => files(join(where(pkg), 'build'), (p) => p.endsWith('.d.ts')).map((p) => readFileSync(p, 'utf8')).join('\n');

test('every name taken from an Expo package is one the package has', () => {
  const missing = [];
  for (const pkg of PACKAGES) {
    assert.ok(where(pkg), `${pkg} is installed`);
    const types = declared(pkg);
    const has = (name) => new RegExp(`\\b${name}\\b`).test(types);
    for (const file of sources) {
      const text = readFileSync(file, 'utf8');
      const named = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*'${pkg}'`).exec(text);
      const star = new RegExp(`import\\s*\\*\\s*as\\s+(\\w+)\\s+from\\s*'${pkg}'`).exec(text);
      const names = named ? named[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean) : [];
      if (star) for (const m of text.matchAll(new RegExp(`\\b${star[1]}\\.(\\w+)`, 'g'))) names.push(m[1]);
      for (const name of names) if (!has(name)) missing.push(`${pkg}: ${name} (${file.replace(root + '/', '')})`);
    }
  }
  assert.deepEqual(missing, []);
});

test('every screen lock asked for is one that exists', () => {
  const types = declared('expo-screen-orientation');
  const body = /enum OrientationLock \{([\s\S]*?)\n\}/.exec(types);
  assert.ok(body, 'the OrientationLock list was found');
  const locks = new Set([...body[1].matchAll(/^\s*([A-Z_]+)\s*=/gm)].map((m) => m[1]));
  assert.ok(locks.has('DEFAULT') && locks.has('LANDSCAPE_LEFT'));
  const asked = [];
  for (const file of sources) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('OrientationLock')) continue;
    for (const m of text.matchAll(/\b(?:Lock|OrientationLock)\.([A-Z_]+)\b/g)) asked.push(m[1]);
  }
  assert.ok(asked.length > 0);
  assert.deepEqual(asked.filter((n) => !locks.has(n)), []);
});
