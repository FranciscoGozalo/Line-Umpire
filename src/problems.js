/* The last thing that went wrong, kept on this iPhone for Contact Us (screens/Settings.js): what it was, where and when, and nobody's name.
   It goes nowhere until somebody sends it. */
import * as Updates from 'expo-updates';
import { SITE } from './core/brand';
import { previewScreen } from './preview';
import { fileStore } from './store';
import { VERSION } from './updates';

const kept = fileStore('problem.json'); // { words, at, where, version }
const LATELY = 30 * 86400000;

export function wentWrong(error, where) {
  if (previewScreen) return;
  const words = String((error && error.message) || error || 'Unknown').slice(0, 300);
  kept.write({ words, at: Date.now(), where: String(where || '').slice(0, 60), version: `${VERSION} ${Updates.updateId ? Updates.updateId.slice(0, 8) : ''}`.trim() });
}
export function lastProblem() {
  if (previewScreen) return null;
  const { words, at, where, version } = kept.read();
  return words && Date.now() - at < LATELY ? { words, at, where, version } : null;
}
/* Contact Us on the website, with the version and the last problem after the #, which a browser keeps to itself: the page shows them, and they
   are sent only if whoever writes leaves them in. */
export function contactAddress() {
  const p = lastProblem();
  const about = [`Version ${VERSION}`, p && `${p.words} (${[p.where, new Date(p.at).toISOString().slice(0, 16).replace('T', ' '), p.version].filter(Boolean).join(', ')})`].filter(Boolean).join('\n');
  return `${SITE}/contact#${encodeURIComponent(about)}`;
}
// Whatever nothing else caught, noted on its way to whoever had it before.
if (!previewScreen && global.ErrorUtils) {
  const before = global.ErrorUtils.getGlobalHandler();
  global.ErrorUtils.setGlobalHandler((error, fatal) => { try { wentWrong(error, fatal ? 'the app closed' : 'the app'); } catch (e) { /* it has gone wrong already */ } before(error, fatal); });
}
