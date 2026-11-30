/* Neural Ball Finder: the switch on the first screen that has the ball network confirm each call (src/tuning.js
   ballNetFor; docs/ball-net.md, "The switch"). Off by default, remembered with the first screen's other choices,
   there only where the build has the network, given to the camera and the umpire only while on; which finder is
   calling, and what is said when the standard finder carries on in the neural one's place (src/core/finder.js); and
   which finder each session was called with, older sessions reading as the standard finder (review.js lookBack). The
   screens can only run on an iPhone or in the browser preview, so what they do with these is read from their source,
   as test/ball-net.test.mjs reads the wiring. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { BALL_NET, ballNetFor } from '../src/tuning.js';
import { BALL_NET_DEFAULTS, LiveUmpire } from '../src/core/umpire.js';
import { FELL_BACK, finderInfo, finderNow, finderOf, finderWords, sessionFinder } from '../src/core/finder.js';
import { lookBack, sessionWords } from '../src/core/review.js';
import { calibrateFromCorners, intrinsics } from '../src/core/geometry.js';

const root = resolve(new URL('..', import.meta.url).pathname);
const read = (p) => readFileSync(join(root, p), 'utf8');
const APP = read('src/App.js');
const HOME = read('src/screens/Home.js');
const CALLING = read('src/screens/Calling.js');

// a court as a phone 2.5 m up the back fence would mark it (enough for an umpire to be made)
const CAL = calibrateFromCorners([{ u: 760, v: 380 }, { u: 1160, v: 380 }, { u: 1520, v: 980 }, { u: 400, v: 980 }], intrinsics(1920, 1080, 72), 'singles');

// ---------- the switch ----------

test('off by default: only the switch turns it on, and only on a build that has the network', () => {
  // the settings the app starts with (App.js) say nothing of it, and nothing but true turns it on
  const start = /useState\(\(\) => \(preview && preview\.settings\) \|\| (\{[^}]*\})/.exec(APP);
  assert.ok(start, 'App.js has its first settings');
  assert.doesNotMatch(start[1], /ballNet/);
  for (const settings of [undefined, null, {}, { camera: 'front', lines: 'singles', voice: true, clipSeconds: 30 }, { ballNet: false }, { ballNet: 1 }, { ballNet: 'true' }]) {
    assert.equal(ballNetFor(settings, true), null, JSON.stringify(settings));
  }
  // on: the settings src/tuning.js keeps, the ones docs/ball-net.md recommends for the first calls with it
  assert.equal(ballNetFor({ ballNet: true }, true), BALL_NET);
  assert.deepEqual(BALL_NET, { every: 1, perFrame: 2, minConfidence: 0.5 });
  assert.ok(read('docs/ball-net.md').includes('{ every: 1, perFrame: 2, minConfidence: 0.5 }'));
  // a build without it (0.2.0, the browser preview unless it asks): never, whatever the switch says
  assert.equal(ballNetFor({ ballNet: true }, false), null);
  assert.equal(ballNetFor({ ballNet: true }, undefined), null);
});

test('the switch is on the first screen, under Lines, only where the build has the network', () => {
  // inside can('ballNet'), so 0.2.0's first screen is exactly as it was
  const at = HOME.indexOf('<SwitchRow title="Neural Ball Finder"');
  assert.ok(at > 0);
  const before = HOME.slice(0, at);
  assert.ok(before.lastIndexOf("{can('ballNet') ? (") > before.lastIndexOf('<Group title="Lines">'));
  assert.match(HOME, /\{can\('ballNet'\) \? \(\s*<Group footer=\{NEURAL\}>\s*<SwitchRow title="Neural Ball Finder" value=\{settings\.ballNet === true\} onChange=\{set\('ballNet'\)\} \/>\s*<\/Group>\s*\) : null\}/);
  assert.match(HOME, /import \{ can \} from '\.\.\/\.\.\/modules\/line-umpire-camera';/);
  // its footer: one sentence, in the app's own way of writing (curly apostrophes), saying what it does and that it
  // is new, to be compared
  const footer = /export const NEURAL = '([^']*)';/.exec(HOME)[1];
  assert.equal(footer.split(/[.!?](\s|$)/).filter((x) => x && x.trim()).length, 1, footer);
  assert.match(footer, /neural network checks each ball before it’s called/);
  assert.match(footer, /\bnew\b/);
  assert.match(footer, /standard finder/);
  assert.doesNotMatch(footer, /'/);
  // VoiceOver reads the switch by its title (kit.js SwitchRow labels the Switch with it)
  assert.match(read('src/ui/kit.js'), /<Switch\s+accessibilityLabel=\{title\}/);
});

/* store.js run as it is, with expo-file-system's File made up here on a folder in memory: each load is the app opened
   again, reading the file the last one wrote. */
let loads = 0;
async function storeOn(disk) {
  globalThis.__files = {
    Paths: { document: 'Documents' },
    File: class {
      constructor(dir, name) { this.path = `${dir}/${name}`; }
      get exists() { return disk.has(this.path); }
      create() { disk.set(this.path, ''); }
      textSync() { return disk.get(this.path); }
      writeSync(text) { disk.set(this.path, text); }
    },
  };
  const from = "import { File, Paths } from 'expo-file-system';";
  const src = read('src/store.js');
  assert.ok(src.includes(from));
  loads += 1;
  return import(`data:text/javascript,${encodeURIComponent(`${src.replace(from, 'const { File, Paths } = globalThis.__files;')}\n// ${loads}`)}`);
}

test('the choice is remembered with the first screen’s other choices', async () => {
  // the switch sets it as the camera and the lines are set, and App.js remembers the settings whole
  assert.match(HOME, /const set = \(k\) => \(v\) => setSettings\(\{ \.\.\.settings, \[k\]: v \}\);/);
  assert.match(APP, /const changeSettings = \(next\) => \{[\s\S]*?setSettings\(next\);\s*if \(!preview\) saveSettings\(next\);/);
  assert.match(APP, /useState\(\(\) => \(preview && preview\.settings\) \|\| \{[^}]*\.\.\.\(savedSettings\(\) \|\| \{\}\) \}\)/);
  const disk = new Map();
  const first = await storeOn(disk);
  assert.equal(first.savedSettings(), null);
  first.saveSettings({ camera: 'back', lines: 'doubles', voice: false, clipSeconds: 5, ballNet: true });
  // the app opened again: the same choices, the switch on among them
  const again = await storeOn(disk);
  const kept = again.savedSettings();
  assert.deepEqual(kept, { camera: 'back', lines: 'doubles', voice: false, clipSeconds: 5, ballNet: true });
  assert.equal(ballNetFor(kept, true), BALL_NET);
  // turned off, it stays off
  again.saveSettings({ ...kept, ballNet: false });
  assert.equal(ballNetFor((await storeOn(disk)).savedSettings(), true), null);
  // settings kept before the switch existed read as off
  disk.set('Documents/line-umpire.json', JSON.stringify({ settings: { camera: 'front', lines: 'singles', voice: true, clipSeconds: 30 } }));
  assert.equal(ballNetFor((await storeOn(disk)).savedSettings(), true), null);
});

test('the camera and the umpire are given the settings only while it is on, and never for the made-up rally', () => {
  // App.js: the camera's prop; Calling.js: the umpire's option (test/ball-net.test.mjs reads the lines themselves)
  assert.match(APP, /const ballNet = ballNetFor\(settings, can\('ballNet'\)\);/);
  assert.match(CALLING, /const ballNet = demo \? null : ballNetFor\(settings, can\('ballNet'\)\);/);
  // the umpire as Calling makes it, for each choice: the network's settings only where it is on, on a build with it
  const made = (settings, has, demo = false) => {
    const ballNet = demo ? null : ballNetFor(settings, has);
    return new LiveUmpire(CAL, 120, { lines: 'singles', ...(ballNet ? { ballNet, netReady: true } : null) });
  };
  assert.equal(made({ ballNet: false }, true).bnet, null);
  assert.equal(made({ ballNet: true }, false).bnet, null);
  assert.equal(made({ ballNet: true }, true, true).bnet, null);
  const on = made({ ballNet: true }, true);
  assert.deepEqual(on.bnet, { ...BALL_NET_DEFAULTS, ...BALL_NET });
  assert.equal(on.netCalling(), true);
});

// ---------- which finder is calling ----------

test('which finder is calling, as Calling says it, and the calm line when the standard one carries on', () => {
  assert.equal(finderNow(false, 'ready', false), null);
  assert.equal(finderNow(true, 'ready', false), 'neural');
  assert.equal(finderNow(true, 'ready', true), 'quiet');
  for (const state of [undefined, null, 'idle', 'loading']) assert.equal(finderNow(true, state, false), 'loading');
  assert.equal(finderNow(true, 'failed: The ball network isn’t in this build.', false), 'failed');
  // the status line: the network's cost while it confirms the calls, else how it is; nothing when off
  assert.equal(finderInfo('neural', 2.14), ' · net 2.1 ms');
  assert.equal(finderInfo('neural', undefined), ' · net 0.0 ms');
  assert.equal(finderInfo('loading'), ' · net loading');
  assert.equal(finderInfo('failed'), ' · net failed');
  assert.equal(finderInfo('quiet'), ' · net not answering');
  assert.equal(finderInfo(null, 2.1), '');
  // the count beside it never gives way to it: the status line is cut instead (Calling's bar)
  assert.match(CALLING, /<Tx style=\{\[T\.head, T\.num, s\.countsKept\]\}/);
  // Calling's badge says so where the status line has no room (a match), and VoiceOver hears it
  assert.match(CALLING, /finder === 'neural' \? 'Calling · Neural' : 'Calling'/);
  assert.match(CALLING, /finder === 'neural' \? 'Calling with the neural ball finder' : 'Calling'/);
  // the calm line: one sentence, plain, said once a session (App.js's note, which VoiceOver hears)
  for (const line of Object.values(FELL_BACK)) {
    assert.match(line, /^The neural ball finder [a-z’ ]+, so the standard finder is calling\.$/);
  }
  assert.match(CALLING, /if \(net\.current\.told \|\| !setNote\) return;\s*net\.current\.told = true;\s*setNote\(FELL_BACK\[why\]\);/);
  assert.match(CALLING, /if \(netState\.startsWith\('failed'\)\) tellFellBack\('failed'\);/);
  assert.match(CALLING, /if \(ump\.current\.netQuiet\) tellFellBack\('quiet'\);/);
  // and the umpire is told whether the network is ready each time the camera's status says
  assert.match(CALLING, /ump\.current\.netReady\(ready, /);
});

// ---------- which finder called a session ----------

test('each session keeps which finder called it, and its settings when it was the neural one', () => {
  // off (or a build without it): the standard finder, and nothing else
  assert.deepEqual(sessionFinder({ settings: null, used: true, state: 'ready' }), { finder: 'standard' });
  assert.deepEqual(sessionFinder(), { finder: 'standard' });
  // on, and ready for some of the session
  const changes = [{ t: 812.4, to: 'standard', why: 'the ball network stopped answering' }, { t: 815.1, to: 'neural', why: 'the ball network is answering again' }];
  assert.deepEqual(sessionFinder({ settings: BALL_NET, used: true, state: 'ready', changes }), { finder: 'neural', ballNet: { settings: BALL_NET, state: 'ready', changes } });
  // on, but never ready (it failed to start): the standard finder called, and the file says why
  const failed = sessionFinder({ settings: BALL_NET, used: false, state: 'failed: The ball network isn’t in this build.' });
  assert.equal(failed.finder, 'standard');
  assert.equal(failed.ballNet.state, 'failed: The ball network isn’t in this build.');
  // Calling keeps it with the session's calls, beside the rest of the file
  assert.match(CALLING, /\.\.\.sessionFinder\(\{ settings: ballNet, used: net\.current\.used, state: net\.current\.state, changes: /);
});

const FILE = {
  app: 'Line Umpire 0.3.0', started: '2026-11-30T14:05:09.000Z', ended: '2026-11-30T15:12:09.000Z', lines: 'singles',
  events: [
    { t: 12.1, bounce: 12.05, x: 1.2, y: 9.4, half: 'far', out: false, margin: 2.485, line: 'baseline', called: 'in', doubt: 0.038 },
    { t: 15.8, bounce: 15.74, x: -3.9, y: 11.942, half: 'far', out: true, margin: -0.042, line: 'baseline', called: 'out', doubt: 0.031, net: { before: 'seen', after: 'seen', at: 15.83 } },
  ],
  letGo: [],
};

test('Sessions says which sessions were called with the neural finder; older files read as the standard finder', () => {
  const name = 'calls-2026-11-30T15-12-09Z.json';
  const now = Date.parse('2026-11-30T18:00:00Z');
  // a file kept by calling with it on, written and read back as the phone does
  const neural = lookBack(JSON.parse(JSON.stringify({ ...FILE, ...sessionFinder({ settings: BALL_NET, used: true, state: 'ready' }) })), name);
  assert.equal(neural.finder, 'neural');
  const w = sessionWords(neural, now);
  assert.equal(w.finder, 'Neural ball finder');
  // under the row's detail, on a line of its own (Review.js); the totals under the session's heading as they were
  assert.match(w.detail, /^\d\d:\d\d · Singles$/);
  assert.equal(w.summary, '2 calls · 1 out · 0 too close to call');
  assert.match(read('src/screens/Review.js'), /detail=\{`\$\{side \? w\.detail : `\$\{w\.detail\} · \$\{w\.counts\}`\}\$\{w\.finder \? `\\n\$\{w\.finder\}` : ''\}`\}/);
  // an older file (from before the switch), one kept with it off, and anything else: the standard finder, its words
  // exactly as they were
  for (const file of [FILE, { ...FILE, finder: 'standard' }, { ...FILE, finder: 'hawk-eye' }, { ...FILE, ...sessionFinder({ settings: BALL_NET, used: false, state: 'failed: x' }) }]) {
    const it = lookBack(file, name);
    assert.equal(it.finder, 'standard');
    const words = sessionWords(it, now);
    assert.equal(words.finder, '');
    assert.match(words.detail, /^\d\d:\d\d · Singles$/);
  }
  assert.equal(finderOf(null), 'standard');
  assert.equal(finderWords('standard'), '');
  // the counts and the summary are as they were either way
  assert.equal(sessionWords(neural, now).counts, sessionWords(lookBack(FILE, name), now).counts);
  assert.equal(sessionWords(neural, now).summary, sessionWords(lookBack(FILE, name), now).summary);
  // VoiceOver hears it on the session's row too (Review.js)
  assert.match(read('src/screens/Review.js'), /label=\{`\$\{w\.title\}, \$\{w\.lines\}, \$\{w\.finder \? `\$\{w\.finder\}, ` : ''\}/);
});
