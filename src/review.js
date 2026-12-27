/* Apple's own rating prompt (guideline 5.6.1 allows no other): a moment after a match just played is opened, once three have been kept,
   and at most once for each version of the app, which is noted before it is asked so that one that fails isn't tried again. iOS decides
   whether it shows, a few times a year at most and never in TestFlight. Settings has the page to write a review on. */
import { ON_SALE } from './core/brand';
import { timely } from './core/review';
import { previewScreen } from './preview';
import { fileStore } from './store';
import { VERSION } from './updates';

const store = fileStore('review.json');
export function askSoon(match, matches) {
  if (previewScreen || !ON_SALE) return undefined;
  const { asked } = store.read() || {};
  if (!timely({ match, matches, asked, version: VERSION, now: Date.now() })) return undefined;
  const wait = setTimeout(() => {
    store.write({ asked: VERSION });
    try { require('expo-store-review').requestReview().catch(() => {}); } catch (e) { /* a build without it */ }
  }, 2500);
  return () => clearTimeout(wait);
}
