/* ---------------------------------------------------------------
   THE FIRST BUILD, in one go:  node tools/first-build.mjs

   It needs you, because it signs in to Expo and to Apple as you; nothing
   here knows or keeps a password. What it does, in order:
     1. signs in to Expo, if this PC isn't signed in yet (you type);
     2. makes the app's project on Expo, if there isn't one, and writes
        its id and the updates address into app.json (and commits that);
     3. starts the build for TestFlight. Apple's questions come here:
        your Apple ID, its password, the six digits from your iPhone,
        then Yes to each thing it offers to make or reuse. It makes the
        certificate, the profile and the app's page in App Store Connect, and sends the build to TestFlight when it is done.
   You can close the window once it says the build is queued.
   Run it again any time: each step is skipped once it is done.
--------------------------------------------------------------- */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const EAS = ['--yes', 'eas-cli@latest'];
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const say = (text = '') => console.log(text);
const rule = (title) => say(`\n──── ${title} ${'─'.repeat(Math.max(4, 60 - title.length))}`);

// On Windows npx is a .cmd file, which Node only starts through the shell: so words with spaces are quoted here.
const win = process.platform === 'win32';
const quoted = (a) => (win && /[\s"&|<>^()]/.test(a) ? `"${String(a).replace(/"/g, '')}"` : a);

function run(args, { quiet = false } = {}) {
  const opts = { cwd: root, stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit', encoding: 'utf8' };
  // One line for the shell on Windows; the program and its words as they are elsewhere.
  const r = win ? spawnSync([npx, ...EAS, ...args].map(quoted).join(' '), { ...opts, shell: true }) : spawnSync(npx, [...EAS, ...args], opts);
  return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}` };
}
const git = (args) => spawnSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
const readApp = () => JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));

// 1. Expo
rule('1 of 3 · Expo');
let who = run(['whoami'], { quiet: true });
if (!who.ok) {
  say('This PC is not signed in to Expo. Sign in with the Expo account you made for Court Booker (faogozalo86): Line Umpire lives on the same one.');
  say('It opens your browser to sign in there. (To approve from your phone instead: stop with Ctrl+C and run  npx eas-cli login --device )\n');
  if (!run(['login']).ok) { say('\nSigning in to Expo did not finish. Run this again when ready.'); process.exit(1); }
  who = run(['whoami'], { quiet: true });
}
say(`Signed in to Expo as: ${who.out.trim().split('\n').filter(Boolean).join(' · ')}`);
// The project lives on one account (app.json's owner): signed in as anyone without it, the build would be refused.
const owner = readApp().expo.owner;
if (owner && !who.out.split(/\s+/).includes(owner)) {
  say(`\nThat account cannot build Line Umpire: its project is on ${owner}. Run  npx eas-cli logout  and then this again,`);
  say(`signing in as ${owner}.`);
  process.exit(1);
}

// 2. The project
rule('2 of 3 · The app\'s project on Expo');
let app = readApp();
if (process.argv.includes('--other-account') && app.expo.extra && app.expo.extra.eas) {
  // Start the project afresh: app.json forgets the one it was linked to (that one stays on Expo, unused).
  delete app.expo.extra.eas;
  if (!Object.keys(app.expo.extra).length) delete app.expo.extra;
  delete app.expo.owner;
  if (app.expo.updates) delete app.expo.updates.url;
  writeFileSync(join(root, 'app.json'), `${JSON.stringify(app, null, 2)}\n`);
  say('Forgot the project app.json was linked to. Choose the other account when it asks.');
}
let id = app.expo.extra && app.expo.extra.eas && app.expo.extra.eas.projectId;
if (!id) {
  say('Making the project. If it asks which account should own it, pick the one you made for Court Booker (faogozalo86).\n');
  if (!run(['init']).ok) { say('\nThe project was not made. Run this again when ready.'); process.exit(1); }
  app = readApp();
  id = app.expo.extra && app.expo.extra.eas && app.expo.extra.eas.projectId;
  if (!id) { say('\nExpo did not write the project\'s id into app.json. Run this again, or tell Claude.'); process.exit(1); }
}
const url = `https://u.expo.dev/${id}`;
if (!app.expo.updates || app.expo.updates.url !== url) {
  app.expo.updates = { ...(app.expo.updates || {}), url };
  writeFileSync(join(root, 'app.json'), `${JSON.stringify(app, null, 2)}\n`);
}
say(`Project: ${app.expo.owner ? `@${app.expo.owner}/` : ''}${app.expo.slug}  (${id})`);
if (git(['status', '--porcelain', 'app.json']).stdout.trim()) {
  // This PC's git has no name of its own set: the commit goes in under the name on the repository's last commit
  // (yours). The build takes app.json as it is on disk either way (EAS copies uncommitted changes).
  const [name, email] = git(['log', '-1', '--format=%an%n%ae']).stdout.trim().split('\n');
  const as = git(['config', 'user.email']).stdout.trim() || !email ? [] : ['-c', `user.name=${name}`, '-c', `user.email=${email}`];
  git(['add', 'app.json']);
  const done = git([...as, 'commit', '-m', 'Link the app to its project on Expo, and say where its updates come from']);
  say(done.status === 0 ? 'Saved that in app.json (committed).' : 'Saved that in app.json (git would not commit it; the build takes it all the same).');
}

// 3. The build
rule('3 of 3 · The build, and TestFlight');
say('Apple\'s questions now. What to answer:');
say('  · "Do you want to log in to your Apple account?"            Yes, then your Apple ID, password and the six digits');
say('  · a certificate, a provisioning profile:                  Yes to each (reuse one it offers, or make a new one)');
say('  · "App Store Connect API Key":                             Yes (reuse the one it offers, or make a new one)');
say('  · "too many certificates", asking you to revoke one:       do not; stop with Ctrl+C and tell Claude');
say('It then makes the app\'s page in App Store Connect and queues the build. About 15 to 25 minutes later');
say('the build is in TestFlight on your iPhone. You can close this window once it says the build is queued.\n');
// No --what-to-test: a TestFlight note sent with a build is for Expo's Enterprise plan only, and asking for one stops
// the upload to TestFlight after the build has started (seen 20 November 2026).
const built = run(['build', '--platform', 'ios', '--profile', 'production', '--auto-submit', '--no-wait']);
if (!built.ok) {
  say('\nSomething above went wrong. If it printed "See logs: …/builds/…", the build itself is on its way and only what');
  say('came after that failed. Either way nothing is lost: copy what it said to Claude.');
  process.exit(1);
}
rule('Done');
say('The build is on its way. Apple emails when it has processed it (the build takes about 15 minutes, Apple a few more).');
say('If Line Umpire is not in TestFlight on your iPhone by then, add yourself as a tester, once, as for Court Booker:');
say('  App Store Connect > Apps > Line Umpire Glasgow > TestFlight > Internal Testing > the group there');
say('  (or the + beside Internal Testing to make one) > Testers > + > tick yourself > Add.');
say('Then install it from TestFlight, open it, and tap Set up.');
