/* Deleting a session (src/core/deleting.js, and where a swipe ends: src/ui/swipe.js). The screens can only be tried
   on an iPhone, so what goes, what stays, the question's words, the session shown after and the swipe's rule are held
   here; and, by reading them, that Sessions and Test Clips delete a session the same way. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clipsDuring, deleteQuestion, isCallsFile, isClipFile, sameSession, shownAfter } from '../src/core/deleting.js';
import { lookBack } from '../src/core/review.js';
import { ACTION, FLICK, dragged, fullAt, swipeEnd } from '../src/ui/swipe.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// a session as Review reads it: calling from 14:05:09 to 15:12:40 (UTC), kept as calling keeps it
const FILE = { started: '2026-11-28T14:05:09.000Z', ended: '2026-11-28T15:12:40.000Z', lines: 'singles', events: [] };
const NAME = 'calls-2026-11-28T15-12-40Z.json';
const SESSION = { name: NAME, ...lookBack(FILE, NAME) };

test('a session is its calls file, named as calling names it; a clip, as the camera names it', () => {
  // App.js saveNotes: calls-<ISO time to the second, colons as dashes>Z.json
  const app = read('src/App.js');
  assert.match(app, /new File\(dir, `calls-\$\{stamp\}Z\.json`\)/);
  const stamp = new Date(Date.UTC(2026, 10, 28, 15, 12, 40)).toISOString().slice(0, 19).replace(/:/g, '-');
  assert.ok(isCallsFile(`calls-${stamp}Z.json`));
  // the camera's Swift: clip-<ISO8601DateFormatter, colons as dashes>.mov, with its note beside it as .json
  const swift = read('modules/line-umpire-camera/ios/LineUmpireCameraView.swift');
  assert.match(swift, /appendingPathComponent\("clip-\\\(stamp\)\.mov"\)/);
  assert.ok(isClipFile('clip-2026-11-28T14-20-31Z.mov'));
  // neither is the other, nor a clip's note, nor what the app remembers
  for (const name of ['clip-2026-11-28T14-20-31Z.json', 'line-umpire.json', 'calls-2026.json.bak', '', null]) {
    assert.equal(isCallsFile(name) && isClipFile(name), false);
  }
  assert.equal(isCallsFile('clip-2026-11-28T14-20-31Z.json'), false);
  assert.equal(isClipFile(NAME), false);
});

test('the test clips recorded during a session are those that began while it was calling', () => {
  const names = [
    'clip-2026-11-28T13-58-02Z.mov', // on Aim, before calling began
    'clip-2026-11-28T14-05-09Z.mov', // as calling began
    'clip-2026-11-28T14-41-55Z.mov',
    'clip-2026-11-28T15-12-41Z.mov', // within a second of its end (a clip's name is to the second)
    'clip-2026-11-28T15-20-00Z.mov', // after it
    'clip-2026-11-28T14-41-55Z.json', // a clip's note, not a clip
    NAME,
  ];
  assert.deepEqual(clipsDuring(SESSION, names), ['clip-2026-11-28T14-05-09Z.mov', 'clip-2026-11-28T14-41-55Z.mov', 'clip-2026-11-28T15-12-41Z.mov']);
  assert.deepEqual(clipsDuring(SESSION, []), []);
  // a session that can't say when it was: none counted
  assert.deepEqual(clipsDuring({ started: null, ended: null }, names), []);
  assert.deepEqual(clipsDuring(null, names), []);
});

test('the question says what goes and that test clips stay, in one sentence', () => {
  const q = deleteQuestion({ calls: 38, clips: 2 });
  assert.equal(q.title, 'Delete This Session?');
  assert.equal(q.confirm, 'Delete Session');
  assert.equal(q.message, 'Its 38 calls are deleted from this iPhone; the 2 test clips recorded during it are kept.');
  assert.equal(deleteQuestion({ calls: 38, clips: 1 }).message, 'Its 38 calls are deleted from this iPhone; the test clip recorded during it is kept.');
  assert.equal(deleteQuestion({ calls: 38 }).message, 'Its 38 calls are deleted from this iPhone; test clips are kept.');
  assert.equal(deleteQuestion({ calls: 1 }).message, 'Its one call is deleted from this iPhone; test clips are kept.');
  // nothing judged in it (serves only, or a match's points)
  assert.equal(deleteQuestion({ calls: 0 }).message, 'It is deleted from this iPhone; test clips are kept.');
  // its file couldn't be read: its calls go all the same
  assert.equal(deleteQuestion({ calls: null }).message, 'Its calls are deleted from this iPhone; test clips are kept.');
  for (const calls of [null, 0, 1, 38]) {
    for (const clips of [0, 1, 2]) {
      const { message } = deleteQuestion({ calls, clips });
      // one sentence, with a full stop at its end and nowhere else
      assert.equal(message.split('.').length, 2, message);
      assert.match(message, /^[A-Z].*\.$/);
    }
  }
});

test('after a session is deleted, the one shown stays, or the next older takes its place, else the one before', () => {
  const names = ['d', 'c', 'b', 'a']; // newest first
  // another one deleted: the one shown stays
  assert.equal(shownAfter(names, 'c', 'b'), 'c');
  // the one shown deleted: the next older takes its place
  assert.equal(shownAfter(names, 'c', 'c'), 'b');
  assert.equal(shownAfter(names, 'd', 'd'), 'c');
  // the oldest deleted: the one before it, now the last
  assert.equal(shownAfter(names, 'a', 'a'), 'b');
  // none chosen yet (the newest is shown): it goes on being the newest left
  assert.equal(shownAfter(names, null, 'd'), 'c');
  assert.equal(shownAfter(names, null, 'b'), 'd');
  // the last one left: none, and the empty state
  assert.equal(shownAfter(['a'], 'a', 'a'), null);
  assert.equal(shownAfter([], null, 'a'), null);
});

test('the Apple Watch (and a second phone following) lets go of a deleted session only if it is the one it still shows', () => {
  const started = Date.parse(FILE.started);
  // the Watch's session is stamped as the same Calling screen comes up, a moment from the file's own start
  assert.ok(sameSession('2026-11-28T14:05:09.012Z', started));
  assert.ok(sameSession('2026-11-28T14:05:08.950Z', started));
  // another session's, an hour later; none at all; a session with no start of its own
  assert.equal(sameSession('2026-11-28T15:20:00.000Z', started), false);
  assert.equal(sameSession('', started), false);
  assert.equal(sameSession(null, started), false);
  assert.equal(sameSession('2026-11-28T14:05:09.012Z', null), false);
  const watch = read('src/watch.js');
  assert.match(watch, /export function forgetWatchSession\(started\)[\s\S]*?sameSession\(s\.session, started\)\) \{\s*setPart\('session', null\);/);
  // and the live link's second phone with it: its calls go from the server with the next push
  assert.match(watch, /export function forgetWatchSession\(started\)[\s\S]*?setPart\('all', null\);/);
});

test('Sessions and Test Clips delete a session the same way, asked first in an action sheet', () => {
  const sessions = read('src/sessions.js');
  assert.match(sessions, /export function deleteSession\(\{ name, started = null \}\)/);
  // the file goes, and the Watch's copy of its calls; nothing else is deleted here
  assert.match(sessions, /file\.delete\(\);/);
  assert.match(sessions, /forgetWatchSession\(started\);/);
  assert.equal((sessions.match(/\.delete\(\)/g) || []).length, 1);
  for (const screen of ['src/screens/Review.js', 'src/screens/Clips.js']) {
    const text = read(screen);
    assert.match(text, /deleteSession\(/, `${screen} deletes through src/sessions.js`);
    assert.match(text, /deleteQuestion\(/, `${screen} asks the same question`);
    assert.match(text, /useAsk\(\)/, `${screen} asks in an action sheet`);
    // never an alert, and nothing deleted without asking (as Test Clips once did in the browser)
    assert.doesNotMatch(text, /Alert\.alert|Platform\.OS === 'web'/, screen);
  }
  // on iPhone the sheet is iOS's own, its red button the one that deletes
  const ios = read('src/ui/ask.ios.js');
  assert.match(ios, /ActionSheetIOS\.showActionSheetWithOptions/);
  assert.match(ios, /options: \[confirm, 'Cancel'\], destructiveButtonIndex: 0, cancelButtonIndex: 1/);
});

test('a swipe left opens a row, a long one deletes it, and a short one or a flick back closes it', () => {
  const W = 361; // a row on an iPhone upright
  assert.equal(fullAt(W), 0.55 * W);
  // never under two Deletes, on a narrow row
  assert.equal(fullAt(264), 2 * ACTION);
  assert.equal(swipeEnd(0, 0, W), 'closed');
  assert.equal(swipeEnd(-ACTION / 2 + 1, 0, W), 'closed');
  assert.equal(swipeEnd(-ACTION / 2, 0, W), 'open');
  assert.equal(swipeEnd(-ACTION, 0, W), 'open');
  // a flick to the left opens it sooner; one back to the right closes it from anywhere short of a long swipe
  assert.equal(swipeEnd(-ACTION / 3, -FLICK, W), 'open');
  assert.equal(swipeEnd(-ACTION / 3, 0, W), 'closed');
  assert.equal(swipeEnd(-ACTION, FLICK, W), 'closed');
  assert.equal(swipeEnd(-fullAt(W) + 1, 0, W), 'open');
  // a long swipe deletes, however it is let go
  assert.equal(swipeEnd(-fullAt(W), 0, W), 'delete');
  assert.equal(swipeEnd(-W, FLICK, W), 'delete');
  // dragged, it never goes right of where it rests, nor past its own width
  assert.equal(dragged(0, 40, W), 0);
  assert.equal(dragged(-ACTION, 30, W), -ACTION + 30);
  assert.equal(dragged(-ACTION, 200, W), 0);
  assert.equal(dragged(0, -500, W), -W);
});
