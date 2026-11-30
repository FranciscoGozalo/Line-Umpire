/* The native build, 0.3.0: the Apple Watch app (targets/watch), Liquid Glass, SF Symbols and the Keychain. None of
   it can run here, so this holds it together by reading it:
   - the version is the same everywhere a build reads it;
   - every new native package is loaded only after asking whether the build has it, so the same JavaScript runs on
     0.2.0, which has none of them;
   - the names asked for are ones the installed packages and their Swift really have;
   - the iPhone and the Watch speak the same formats (src/core/watch.js and the Swift that reads them);
   - Apple's symbols asked for exist on the systems the builds run on. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { COURT, FOOT, STRIPS, calibrateFromCorners, cornerPoints, intrinsics, judge, rallyRect, serveRect } from '../src/core/geometry.js';
import { doubtAt } from '../src/core/calls.js';
import { SETUP, give, scoreboard, startMatch, stateOf, takeBack } from '../src/core/match.js';
import { readCall } from '../src/core/review.js';
import { CALLS_KEPT, COMMANDS, WATCH_FORMAT, callForWatch, matchForWatch, watchState } from '../src/core/watch.js';

const root = resolve(new URL('..', import.meta.url).pathname);
const read = (p) => readFileSync(join(root, p), 'utf8');
const SIM = createRequire(import.meta.url)('./helpers/sim.cjs');

function files(dir, pick) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...files(p, pick));
    else if (pick(p)) out.push(p);
  }
  return out;
}
const WATCH_SWIFT = files(join(root, 'targets/watch'), (p) => p.endsWith('.swift')).map((p) => readFileSync(p, 'utf8')).join('\n');
const LINK_SWIFT = read('targets/watch/WatchLink.swift');
const JS = files(join(root, 'src'), (p) => p.endsWith('.js') && !p.endsWith('.web.js'))
  .concat(files(join(root, 'modules'), (p) => p.endsWith('.js') && !p.endsWith('.web.js')))
  .map((p) => ({ name: p.replace(`${root}/`, ''), text: readFileSync(p, 'utf8') }));

test('the version is the same in app.json, the app and the Watch app', () => {
  const app = JSON.parse(read('app.json')).expo;
  assert.equal(app.version, '0.3.0');
  assert.match(read('src/App.js'), new RegExp(`export const VERSION = '${app.version.replace(/\./g, '\\.')}';`));
  const plist = read('targets/watch/Info.plist');
  assert.match(plist, new RegExp(`<key>CFBundleShortVersionString</key>\\s*<string>${app.version}</string>`));
  // the iPhone app's own build number, as prebuild writes it (EAS sets both builds' numbers alike)
  assert.match(plist, /<key>CFBundleVersion<\/key>\s*<string>1<\/string>/);
  assert.match(plist, /<key>WKApplication<\/key>\s*<true\/>/);
  assert.match(plist, /<key>WKRunsIndependentlyOfCompanionApp<\/key>\s*<false\/>/);
});

test('the Watch app is a watch target of its own, added at prebuild', () => {
  const app = JSON.parse(read('app.json')).expo;
  assert.ok(app.plugins.includes('@bacons/apple-targets'));
  assert.equal(app.orientation, 'default');
  assert.equal(app.ios.bundleIdentifier, 'com.franciscogozalo.lineumpire');
  // no Face ID text in the app for a Keychain that never asks for it
  assert.deepEqual(app.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-secure-store'), ['expo-secure-store', { faceIDPermission: false }]);
  const target = createRequire(import.meta.url)(join(root, 'targets/watch/expo-target.config.js'))(app);
  assert.equal(target.type, 'watch');
  assert.equal(target.bundleIdentifier, '.watchkitapp');
  assert.equal(`${app.ios.bundleIdentifier}${target.bundleIdentifier}`, 'com.franciscogozalo.lineumpire.watchkitapp');
  assert.ok(Number(target.deploymentTarget) >= 10, 'watchOS 10 or later');
  assert.ok(existsSync(join(root, 'targets/watch', target.icon)));
  assert.equal(target.entitlements, undefined, 'no capabilities to turn on for its App ID');
  // the packages, at SDK 58's versions
  const pkg = JSON.parse(read('package.json')).dependencies;
  assert.equal(pkg['@bacons/apple-targets'], '5.0.0');
  for (const name of ['expo-glass-effect', 'expo-symbols', 'expo-secure-store']) assert.match(pkg[name], /^~58\./, name);
});

/* What 0.2.0 has none of: each is loaded with require() inside a function or a guard, never imported at the top of a
   file (an import runs as the file loads), and only after requireOptionalNativeModule has found its native module. */
const NATIVE = {
  'expo-glass-effect': 'ExpoGlassEffect',
  'expo-symbols': 'SymbolModule',
  'expo-secure-store': 'ExpoSecureStore',
};

test('the new native packages are loaded only where the build has them', () => {
  for (const [pkg, native] of Object.entries(NATIVE)) {
    const users = JS.filter((f) => f.text.includes(`'${pkg}'`));
    assert.ok(users.length > 0, `${pkg} is used`);
    for (const f of users) {
      assert.doesNotMatch(f.text, new RegExp(`(import|export)[^;]*from\\s*'${pkg}'`), `${f.name} imports ${pkg} as it loads`);
      assert.match(f.text, new RegExp(`requireOptionalNativeModule\\('${native}'\\)`), `${f.name} asks for ${native} first`);
      // the check comes before the require
      assert.ok(f.text.indexOf(`requireOptionalNativeModule('${native}')`) < f.text.indexOf(`require('${pkg}')`), f.name);
    }
    // and the native module's name is the one its Swift gives
    const swift = files(join(root, 'node_modules', pkg, 'ios'), (p) => p.endsWith('.swift')).map((p) => readFileSync(p, 'utf8')).join('\n');
    assert.match(swift, new RegExp(`Name\\("${native}"\\)`), `${pkg}'s module is called ${native}`);
  }
  // the Watch link is a module of the app's own, asked for the same way
  const link = read('modules/watch-link/index.js');
  assert.match(link, /requireOptionalNativeModule\('WatchLink'\)/);
  assert.doesNotMatch(link, /requireNativeModule\(/);
  // nothing else reaches for it
  for (const f of JS) if (f.name !== 'modules/watch-link/index.js') assert.doesNotMatch(f.text, /requireNativeModule\('WatchLink'\)/, f.name);
});

/* What every build has, 0.2.0's included: the packages it was built with (its package.json) and what comes inside
   expo (expo-asset, which finds the recorded calls; expo/fetch, which asks ElevenLabs). The app's own JavaScript, and
   the modules' own, take only these as they load: anything else is one of NATIVE, asked for first. */
const IN_EVERY_BUILD = [
  'react', 'react-native', 'expo', 'expo/fetch', 'expo-asset', 'expo-constants', 'expo-file-system', 'expo-haptics',
  'expo-keep-awake', 'expo-screen-orientation', 'expo-sharing', 'expo-status-bar', 'expo-updates',
  'react-native-safe-area-context', 'react-native-svg', '@expo/metro-runtime',
];

/* Packages of plain JavaScript, which an update carries to every build inside the app's own bundle, as it carries
   the app's own code: the live link's QR code (src/ui/qr.js). Each is checked to have nothing native in it. */
const PLAIN_JS = ['qrcode-generator'];

test('the plain JavaScript packages the app takes have nothing native in them', () => {
  const pkg = JSON.parse(read('package.json')).dependencies;
  for (const name of PLAIN_JS) {
    assert.ok(pkg[name], `${name} is the app's own dependency`);
    const dir = join(root, 'node_modules', name);
    for (const native of ['ios', 'android', 'expo-module.config.json', 'react-native.config.js', 'binding.gyp']) {
      assert.ok(!existsSync(join(dir, native)), `${name} has ${native}`);
    }
    assert.deepEqual(files(dir, (p) => /\.(podspec|swift|m|mm|h|java|kt|node)$/.test(p)), [], name);
    assert.ok(!JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dependencies, `${name} takes no packages of its own`);
  }
});

test('as it loads, the app takes only packages every build has', () => {
  const taken = [];
  for (const f of JS) {
    for (const m of f.text.matchAll(/^\s*(?:import|export)\s+(?:[\w{},*\s$]+?\s+from\s+)?'([^'.][^']*)'/gm)) taken.push([f.name, m[1]]);
    for (const m of f.text.matchAll(/\brequire\('([^'.][^']*)'\)/g)) {
      assert.ok(Object.keys(NATIVE).includes(m[1]), `${f.name} requires ${m[1]}, which isn't one asked for first`);
    }
  }
  assert.ok(taken.length > 20);
  assert.deepEqual(taken.filter(([, pkg]) => !IN_EVERY_BUILD.includes(pkg) && !PLAIN_JS.includes(pkg)).map((x) => x.join(': ')), []);
  // and each of them is installed as the app's own dependency, or inside expo
  const pkg = JSON.parse(read('package.json')).dependencies;
  for (const name of IN_EVERY_BUILD) {
    const base = name.startsWith('@') ? name.split('/').slice(0, 2).join('/') : name.split('/')[0];
    assert.ok(pkg[base] || existsSync(join(root, 'node_modules/expo/node_modules', base)) || base === 'react-native' || base === 'react', name);
  }
});

test('what the app asks of the new packages is what they have', () => {
  const types = (pkg) => files(join(root, 'node_modules', pkg, 'build'), (p) => p.endsWith('.d.ts')).map((p) => readFileSync(p, 'utf8')).join('\n');
  assert.match(types('expo-glass-effect'), /\bGlassView\b/);
  assert.match(types('expo-symbols'), /\bSymbolView\b/);
  for (const fn of ['getItemAsync', 'setItemAsync', 'deleteItemAsync']) assert.match(types('expo-secure-store'), new RegExp(`function ${fn}\\(`));
  // the glass's props and the constants read to decide on it
  const glassTypes = types('expo-glass-effect');
  for (const prop of ['glassEffectStyle', 'isInteractive', 'colorScheme']) assert.match(glassTypes, new RegExp(`\\b${prop}\\?`));
  const glassSwift = readFileSync(join(root, 'node_modules/expo-glass-effect/ios/GlassEffectModule.swift'), 'utf8');
  for (const c of ['isLiquidGlassAvailable', 'isGlassEffectAPIAvailable']) {
    assert.match(glassSwift, new RegExp(`Constant\\("${c}"\\)`));
    assert.match(read('src/ui/glass.js'), new RegExp(`native\\.${c}\\b`));
  }
  const symbolTypes = types('expo-symbols');
  for (const prop of ['tintColor', 'weight', 'size', 'type', 'fallback']) assert.match(symbolTypes, new RegExp(`\\b${prop}\\?`));
  // the Watch link's functions and event, as its Swift declares them
  const linkSwift = read('modules/watch-link/ios/WatchLinkModule.swift');
  assert.match(linkSwift, /Name\("WatchLink"\)/);
  assert.match(linkSwift, /Events\("onCommand"\)/);
  for (const fn of ['isSupported', 'status', 'setState', 'takeCommands', 'reply']) {
    assert.match(linkSwift, new RegExp(`Function\\("${fn}"\\)`));
    assert.match(read('modules/watch-link/index.js'), new RegExp(`Native\\.${fn}\\(`));
  }
  assert.match(read('modules/watch-link/index.js'), /addListener\('onCommand'/);
});

test('the watch hooks are called before any early return', () => {
  const app = read('src/App.js');
  assert.ok(app.indexOf('useWatchPhone({') > 0 && app.indexOf('useWatchPhone({') < app.indexOf('if (!ready) return'));
  const calling = read('src/screens/Calling.js');
  for (const hook of ['useWatchCalling({', 'useWatchMatch(']) {
    assert.ok(calling.indexOf(hook) > 0 && calling.indexOf(hook) < calling.indexOf('if (!ready && !begun.current)'), hook);
  }
});

// ---------- the formats ----------

// The keys a Swift initialiser reads from its dictionary: dict["…"]
function keysRead(swift, from, to) {
  const body = swift.slice(swift.indexOf(from), swift.indexOf(to, swift.indexOf(from)));
  return new Set([...body.matchAll(/dict\["(\w+)"\]/g)].map((m) => m[1]));
}

function aCourt() {
  const cam = SIM.makeCamera({ lens: 'front', fps: 120, height: 2.6, back: 4, offsetX: 0.3 });
  const K = intrinsics(cam.W, cam.H, cam.hfov);
  const marks = Object.values(cornerPoints('singles')).map(([X, Y]) => { const p = SIM.project(cam, [X, Y, 0]); return { u: p.u, v: p.v }; });
  return { ...calibrateFromCorners(marks, K, 'singles'), refined: true };
}

// A match as the Match page starts it (src/core/match.js), with these first names a side.
const aMatch = (players, more = {}) => startMatch({ ...SETUP, ...more, players }, Date.parse('2026-11-30T14:05:00Z'));

// plain values only, as WatchConnectivity carries them: nothing null or undefined anywhere
const plainOf = (v) => (Array.isArray(v) ? v.every(plainOf) : v && typeof v === 'object' ? Object.values(v).every(plainOf) : v !== null && v !== undefined && (typeof v !== 'number' || Number.isFinite(v)));

// A judged call as Calling keeps it in the session's file (Calling.js), with its doubt and its way in.
const KEPT_EVENT = {
  t: 3.512, bounce: 3.49, x: -3.9, y: 11.942, half: 'far', out: true, margin: -0.042, line: 'baseline', called: 'out', doubt: 0.031,
  path: [[-0.15, -3.75, 9.64], [-0.1, -3.8, 10.41], [-0.05, -3.85, 11.18]],
};

test('the state the iPhone sends is the state the Watch reads', () => {
  const cal = aCourt();
  const calls = [
    { out: true, close: false, margin: -0.0423, line: 'baseline', x: -3.9, y: 11.9423, half: 'far', at: 1 },
    { out: false, close: false, margin: 0.31, line: 'sideline', x: 3.82, y: 4.1, half: 'far', at: 2 },
  ].map((c) => callForWatch(c, cal));
  const match = matchForWatch(aMatch([['Morag', ''], ['Sam', '']]));
  const state = watchState({
    app: { ready: true, hint: '', lines: 'singles' },
    calling: { paused: false, muted: true, demo: false, hint: '', lines: 'singles' },
    session: { session: '2026-11-30T14:05:00.000Z', demo: false, calls, total: 2, outs: 1 },
    match,
  });
  const sent = { ...state, sentAt: 1, route: 'JBL Flip 6' };
  // everything sent is read, and everything read is sent (v is for a later format to tell itself apart)
  const readKeys = keysRead(LINK_SWIFT, 'struct UmpireState', 'var counts');
  assert.deepEqual([...readKeys].sort(), Object.keys(sent).filter((k) => k !== 'v').sort());
  assert.deepEqual([...keysRead(LINK_SWIFT, 'struct CallInfo', 'var name:')].sort(), ['box', 'doubt', 'line', 'margin', 'path', 'serve', 'verdict', 'x', 'y']);
  assert.deepEqual([...keysRead(LINK_SWIFT, 'struct MatchInfo', 'struct UmpireState')].sort(), Object.keys(match).sort());
  for (const c of calls) assert.deepEqual(Object.keys(c).sort(), ['doubt', 'line', 'margin', 'verdict', 'x', 'y']);
  // a call with its way in, as Calling keeps it, has the one key more the Watch reads; a serve, two more
  assert.deepEqual(Object.keys(callForWatch(readCall(KEPT_EVENT, 1))).sort(), ['doubt', 'line', 'margin', 'path', 'verdict', 'x', 'y']);
  const fault = callForWatch(readCall({ ...KEPT_EVENT, x: 2.1, y: -6.457, half: 'near', margin: -0.042, line: 'service line', called: 'fault', path: undefined, serve: 'deuce' }, 1));
  assert.deepEqual(Object.keys(fault).sort(), ['box', 'doubt', 'line', 'margin', 'serve', 'verdict', 'x', 'y']);
  assert.ok(plainOf(fault));
  assert.equal(state.v, WATCH_FORMAT);
  // plain values only, as WatchConnectivity carries them: nothing null or undefined anywhere
  assert.ok(plainOf(state));
  assert.deepEqual(state.play, [COURT.halfS, COURT.halfL]);
  assert.equal(state.court.length, STRIPS.length);
  // the comment that sets the format out names every field
  const comment = read('src/core/watch.js');
  const named = (key) => new RegExp(`(\\n {5}|; |, )${key}\\b`);
  for (const key of Object.keys(sent).concat(Object.keys(calls[0]), ['path', 'serve', 'box'], Object.keys(match))) assert.match(comment, named(key), key);
});

test('a call for the Watch is in the form calls are kept, with the doubt where it landed', () => {
  const cal = aCourt();
  const ev = { out: true, close: false, margin: -0.04231, line: 'baseline', x: -3.90049, y: 11.94233, half: 'far', U: 1, V: 2, t: 3, tb: 3, at: 4 };
  const c = callForWatch(ev, cal);
  assert.deepEqual(c, { verdict: 'out', margin: -0.042, line: 'baseline', x: -3.9, y: 11.942, doubt: Math.round(doubtAt(cal, ev.x, ev.y) * 1000) / 1000 });
  assert.ok(c.doubt > 0.01 && c.doubt <= 0.15);
  assert.equal(callForWatch({ ...ev, close: true }, cal).verdict, 'close');
  assert.equal(callForWatch({ ...ev, out: false, margin: 0.2 }, cal).verdict, 'in');
  // a call already in the kept form passes through as it is
  const kept = { verdict: 'close', margin: -0.021, line: 'sideline', x: 4.151, y: -6.2, doubt: 0.025 };
  assert.deepEqual(callForWatch(kept), kept);
  // a path in the Watch's own form: only points, to the millimetre, the 16 nearest the bounce in their order
  const path = Array.from({ length: 40 }, (_, i) => [-3.9 + (i - 30) * 0.001, 11.94233 + (i - 30) * 0.05]);
  const withPath = callForWatch({ ...kept, x: -3.9, y: 11.942, path: [...path, [NaN, 1], 'x'] });
  assert.equal(withPath.path.length, 16);
  assert.ok(withPath.path.some((p) => p[0] === -3.9 && p[1] === 11.942));
  for (let i = 1; i < withPath.path.length; i++) assert.ok(withPath.path[i][1] > withPath.path[i - 1][1]);
  assert.equal(callForWatch({ verdict: 'out' }), null);
});

test('a call kept by Calling reaches the Watch with its own doubt and its way in, ending where it landed', () => {
  // as Calling keeps it and looks at it from above (review.js readCall), and as the Watch is sent it
  const c = callForWatch(readCall(KEPT_EVENT, 1), aCourt());
  assert.equal(c.verdict, 'out');
  assert.equal(c.margin, KEPT_EVENT.margin);
  assert.equal(c.doubt, KEPT_EVENT.doubt, 'the doubt calling used, not one worked out again');
  // the way in: [s, x, y] kept, [x, y] for the Watch, oldest first, then the bounce itself
  assert.deepEqual(c.path, [[-3.75, 9.64], [-3.8, 10.41], [-3.85, 11.18], [-3.9, 11.942]]);
  // the Watch draws the mark along the path's first point to its last: the way the ball came in
  const [a, b] = [c.path[0], c.path[c.path.length - 1]];
  const heading = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const last = KEPT_EVENT.path[KEPT_EVENT.path.length - 1];
  assert.ok(Math.abs(heading - Math.atan2(KEPT_EVENT.y - last[2], KEPT_EVENT.x - last[1])) < 0.01);
  // the same from the event itself, and points after the bounce (a later version's) follow it
  assert.deepEqual(callForWatch({ ...KEPT_EVENT, verdict: 'out', path: [...KEPT_EVENT.path, [0.05, -3.95, 12.7]] }).path.slice(-2), [[-3.9, 11.942], [-3.95, 12.7]]);
  // a call without a way in (an older file, or one whose flight couldn't be fitted) has none, and its doubt comes
  // from the court
  const older = callForWatch(readCall({ ...KEPT_EVENT, doubt: undefined, path: undefined }, 1), aCourt());
  assert.equal(older.path, undefined);
  assert.ok(older.doubt > 0);
  // a broken way in is no way in
  assert.equal(callForWatch(readCall({ ...KEPT_EVENT, path: [[-0.1, 'x', 1]] }, 1)).path, undefined);
});

test('the latest calls of a long session stay well inside what WatchConnectivity carries', () => {
  const call = { verdict: 'close', margin: -0.123, line: 'sideline', x: -4.151, y: -11.2, doubt: 0.025, path: Array.from({ length: 16 }, (_, i) => [-4.123 + i / 1000, -11.234 + i / 100]) };
  const calls = Array.from({ length: 400 }, () => callForWatch(call));
  const state = watchState({ app: { ready: true }, calling: {}, session: { session: 'x', calls, total: 400, outs: 0 }, match: matchForWatch(aMatch([['Morag', ''], ['Sam', '']])) });
  assert.equal(state.calls.length, CALLS_KEPT);
  assert.equal(state.total, 400);
  assert.ok(JSON.stringify(state).length < 32768, `${JSON.stringify(state).length} characters`);
});

test('a match for the Watch is the match being played, as its scoreboard shows it', () => {
  let match = aMatch([['Morag', ''], ['Sam', '']]);
  let m = matchForWatch(match);
  assert.deepEqual(m.names, ['Morag', 'Sam']);
  assert.deepEqual(m.points, ['0', '0']);
  assert.equal(m.canUndo, false);
  assert.equal(m.winner, -1);
  const play = (seq) => { for (const ch of seq) match = give(match, Number(ch), 'watch').match; return matchForWatch(match); };
  m = play('001');
  assert.deepEqual(m.points, ['30', '15']);
  assert.equal(m.canUndo, true);
  m = play('011');
  assert.deepEqual(m.points, ['40', '40']);
  m = play('0');
  assert.deepEqual(m.points, ['Ad', '40']);
  m = play('0');
  assert.deepEqual(m.games, [1, 0]);
  assert.deepEqual(m.points, ['0', '0']);
  assert.equal(m.server, 1, 'the other side serves the second game');
  assert.match(m.line, /1–0/);
  // the Watch's Point is 'watch' among the match's points, and Undo takes back the last however it was given
  assert.ok(match.points.every((p) => p.by === 'watch'));
  match = takeBack(match).match;
  assert.deepEqual(matchForWatch(match).points, ['Ad', '40']);
  // everything but what WatchConnectivity can't carry is the scoreboard the iPhone shows (docs/scoring.md)
  const board = scoreboard(stateOf(match));
  m = matchForWatch(match);
  for (const key of ['names', 'sets', 'games', 'points', 'server', 'line', 'over']) assert.deepEqual(m[key], board[key], key);
  // a whole match: over, its winner, its sets, and the winning point can still be taken back, as on the iPhone
  for (let i = 0; i < 48 && !stateOf(match).over; i++) match = give(match, 0, 'tap').match;
  m = matchForWatch(match);
  assert.equal(m.over, true);
  assert.equal(m.winner, 0);
  assert.deepEqual(m.points, ['', '']);
  assert.deepEqual(m.sets, [[6, 0], [6, 0]]);
  assert.equal(m.canUndo, true);
  assert.equal(matchForWatch(null), null);
  // doubles: each side by both its names, as the Point buttons on the iPhone show them
  assert.deepEqual(matchForWatch(aMatch([['Ana', 'Ben'], ['Cat', 'Dan']], { kind: 'doubles' })).names, ['Ana & Ben', 'Cat & Dan']);
  // plain values only
  const plain = (v) => (Array.isArray(v) ? v.every(plain) : v && typeof v === 'object' ? Object.values(v).every(plain) : v !== null && v !== undefined);
  assert.ok(plain(m));
});

test('every command the Watch sends is one the iPhone answers', () => {
  const sent = new Set([...WATCH_SWIFT.matchAll(/"action": "(\w+)"/g)].map((m) => m[1]));
  assert.deepEqual([...sent].sort(), [...COMMANDS].sort());
  // sync is the module's own; the rest are answered by the screens' handlers (src/watch.js)
  const glue = read('src/watch.js');
  for (const action of COMMANDS.filter((a) => a !== 'sync')) assert.match(glue, new RegExp(`(\\b${action}: \\(|map\\.${action} = )`), action);
  assert.match(read('modules/watch-link/ios/WatchLinkModule.swift'), /action == "sync"/);
  // the format's comment names each
  const comment = read('src/core/watch.js');
  for (const action of COMMANDS) assert.match(comment, new RegExp(`action: '${action}'`));
  // what the Watch reads of an answer is what the iPhone gives
  for (const key of ['ok', 'error', 'unanswered']) assert.match(LINK_SWIFT, new RegExp(`reply\\["${key}"\\]`));
});

test('the Watch draws a call as the umpire judged it', () => {
  const replay = read('targets/watch/ReplayView.swift');
  const num = (name) => Number(new RegExp(`static let ${name} = ([0-9.]+)`).exec(replay)[1]);
  assert.equal(num('markWide'), FOOT, 'the mark is as wide as the umpire takes it');
  assert.equal(num('lineWidth'), COURT.lw);
  assert.ok(Math.abs(2 * num('markLong') - 0.045) < 1e-9, 'a mark about 4.5 cm long');
  // The rule the Swift follows: the oval moved back from the line by as much as it reaches past FOOT towards it, so
  // the gap drawn between it and the line's outer edge is the call's own margin, whichever way the ball travelled.
  const long = num('markLong');
  const wide = num('markWide');
  for (const [x, y, hitter, line] of [[-3.9, 11.942, 'near', 'baseline'], [1.0, -11.8, 'far', 'baseline'], [4.3, 7.7, 'near', 'sideline'], [-4.05, -6.1, 'far', 'sideline']]) {
    const j = judge(rallyRect(hitter, 'singles'), x, y);
    assert.equal(j.line, line);
    const edge = line === 'baseline' ? { x, y: Math.sign(y) * COURT.halfL } : { x: Math.sign(x) * COURT.halfS, y };
    const n = line === 'baseline' ? [0, -Math.sign(y)] : [-Math.sign(x), 0];
    for (const angle of [0, 20, 45, 70, 90, 135]) {
      const a = (angle * Math.PI) / 180;
      const along = [Math.sin(a), Math.cos(a)];
      const across = [-along[1], along[0]];
      const reach = Math.hypot(long * (along[0] * n[0] + along[1] * n[1]), wide * (across[0] * n[0] + across[1] * n[1]));
      const shift = Math.max(0, reach - wide);
      const centre = [x - shift * n[0], y - shift * n[1]];
      // the oval's point furthest into the court, measured from the line's outer edge into the court
      const inmost = (centre[0] - edge.x) * n[0] + (centre[1] - edge.y) * n[1] + reach;
      assert.ok(Math.abs(inmost - j.margin) < 1e-9, `${line} at ${angle}°: ${inmost} against ${j.margin}`);
    }
  }
  // the Watch's made-up calls (for its photographs) agree with the umpire too
  const samples = [...LINK_SWIFT.matchAll(/\["verdict": "(\w+)", "margin": (-?[0-9.]+), "line": "(\w+)", "x": (-?[0-9.]+), "y": (-?[0-9.]+)/g)];
  assert.equal(samples.length, 4);
  for (const [, verdict, margin, line, x, y] of samples) {
    const j = judge(rallyRect(Number(y) > 0 ? 'near' : 'far', 'singles'), Number(x), Number(y));
    assert.equal(j.line, line);
    assert.ok(Math.abs(j.margin - Number(margin)) < 0.0015, `${verdict} ${margin}: the umpire makes it ${j.margin}`);
    assert.equal(verdict === 'in', !j.out);
  }
});

test('the Watch draws a serve against the line of its box the umpire judged it by', () => {
  const replay = read('targets/watch/ReplayView.swift');
  assert.match(replay, /if call\.box\.count == 4 \{ return boxEdge\(call\.box\) \}/);
  // the Swift's rule, followed here: out of the box the edge it is furthest past, in it the nearest, as judge() does
  const edgeOf = (b, x, y) => {
    const d = [x - b[0], b[1] - x, y - b[2], b[3] - y];
    const outX = Math.max(-d[0], 0, -d[1]);
    const outY = Math.max(-d[2], 0, -d[3]);
    let key = 0;
    if (outX > 0 || outY > 0) key = outX >= outY ? (d[0] < 0 ? 0 : 1) : (d[2] < 0 ? 2 : 3);
    else for (let k = 1; k < 4; k++) if (d[k] < d[key]) key = k;
    return { key: ['x0', 'x1', 'y0', 'y1'][key], edge: key === 0 ? [b[0], y] : key === 1 ? [b[1], y] : key === 2 ? [x, b[2]] : [x, b[3]], n: [[1, 0], [-1, 0], [0, 1], [0, -1]][key] };
  };
  // the code itself says the same as edgeOf, branch for branch
  for (const bit of ['let d = [x - b[0], b[1] - x, y - b[2], b[3] - y]', 'let outX = max(-d[0], 0, -d[1])', 'let outY = max(-d[2], 0, -d[3])',
    'key = outX >= outY ? (d[0] < 0 ? 0 : 1) : (d[2] < 0 ? 2 : 3)', 'for k in 1..<4 where d[k] < d[key] { key = k }',
    'case 0: return (CGPoint(x: b[0], y: y), CGVector(dx: 1, dy: 0))', 'case 2: return (CGPoint(x: x, y: b[2]), CGVector(dx: 0, dy: 1))']) {
    assert.ok(replay.includes(bit), bit);
  }
  const rand = SIM.makeRand(9);
  for (let i = 0; i < 300; i++) {
    const end = rand() < 0.5 ? 'near' : 'far';
    const court = [null, 'deuce', 'ad'][Math.floor(rand() * 3)];
    const r = serveRect(end, court);
    const x = rand.range(-5, 5);
    const y = (end === 'near' ? 1 : -1) * rand.range(0.5, 8);
    const j = judge(r, x, y);
    const e = edgeOf([r.x0, r.x1, r.y0, r.y1], x, y);
    assert.equal(r.n[e.key], j.line);
    // the ball's centre from that edge, into the box, and the mark's half width: the umpire's own margin (except past
    // a corner, where the umpire measures to the corner and the drawing, as a rally ball's, to the nearer line)
    const into = (x - e.edge[0]) * e.n[0] + (y - e.edge[1]) * e.n[1];
    const pastCorner = j.out && (x < r.x0 || x > r.x1) && (y < r.y0 || y > r.y1);
    if (!pastCorner) assert.ok(Math.abs(into + FOOT - j.margin) < 1e-9, `${end} ${court} at ${x}, ${y}`);
  }
  // the Watch's made-up fault (for its photographs) is the umpire's: a serve from the far deuce court, long
  const sample = /"verdict": "out", "margin": (-?[0-9.]+), "line": "service line", "x": (-?[0-9.]+), "y": (-?[0-9.]+), "doubt": [0-9.]+,\s*"serve": "deuce", "box": \[([^\]]+)\]/.exec(LINK_SWIFT);
  assert.ok(sample, 'a made-up fault');
  const r = serveRect('far', 'deuce');
  assert.deepEqual(sample[4].split(',').map(Number), [r.x0, r.x1, r.y0, r.y1]);
  const j = judge(r, Number(sample[2]), Number(sample[3]));
  assert.equal(j.line, 'service line');
  assert.ok(Math.abs(j.margin - Number(sample[1])) < 0.0015);
  // a serve out of its box is "Fault" on the Watch; a rally ball's, "Out"
  assert.match(LINK_SWIFT, /case "out": return serve\.isEmpty \? "Out" : "Fault"/);
});

// ---------- Apple's symbols ----------

/* Each symbol's first version, from sf-symbols-typescript (expo-symbols' own list), with the iOS and watchOS versions
   that version came with. */
function symbolVersions() {
  const text = readFileSync(join(root, 'node_modules/sf-symbols-typescript/dist/index.d.ts'), 'utf8');
  const first = new Map();
  const blocks = text.split('/**').slice(1);
  for (const block of blocks) {
    const ios = /iOS v([0-9.]+)\+/.exec(block);
    const watch = /watchOS v([0-9.]+)\+/.exec(block);
    const type = /export type SFSymbols[0-9_]+ =([\s\S]*)/.exec(block);
    if (!ios || !type) continue;
    for (const m of type[1].matchAll(/'([^']+)'/g)) if (!first.has(m[1])) first.set(m[1], { ios: Number(ios[1]), watch: watch ? Number(watch[1]) : Infinity });
  }
  return first;
}

test('the symbols asked for exist where the builds run', () => {
  const versions = symbolVersions();
  assert.ok(versions.size > 3000);
  const icons = read('src/ui/icons.js');
  const phone = [...icons.matchAll(/name=\{?'([a-z0-9.]+)'|name="([a-z0-9.]+)"|'([a-z0-9]+(?:\.[a-z0-9]+)+)'/g)].map((m) => m[1] || m[2] || m[3]);
  assert.ok(phone.length >= 12, phone.join(' '));
  for (const name of phone) {
    assert.ok(versions.has(name), `${name} is an SF Symbol`);
    assert.ok(versions.get(name).ios <= 16.4, `${name} is on iOS 16.4`);
  }
  const watch = [...WATCH_SWIFT.matchAll(/(?:systemName|systemImage|symbol): (?:[^"\n]*\? )?"([a-z0-9.]+)"(?: : "([a-z0-9.]+)")?/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);
  assert.ok(watch.length >= 3, watch.join(' '));
  for (const name of watch) {
    assert.ok(versions.has(name), `${name} is an SF Symbol`);
    assert.ok(versions.get(name).watch <= 10, `${name} is on watchOS 10`);
  }
});
