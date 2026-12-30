/* What Apple's model on this iPhone writes of a match as it is followed live (core/livewords.js; Francisco, 30 December 2026: "Yes, use Apple
   Intelligence"): three sentences once each game has ended, sent with the score (account.js) and shown on the match's page, one at a time.

     liveWords(match, then)   what goes with the match as it stands: { game, writing: true } while the sentences are being written,
                              { game, lines } once they are, and null where there are none to send: no model here, no game over yet, or
                              nothing it wrote could be used. then() is called when that has changed

   A match is mostly played with iPhone in a bag, and Apple limits how often an app is answered from there, so it is asked once then and
   what is right of the answer is used. Umpire's own sentences are on the page wherever these aren't. */
import { AppState } from 'react-native';
import { summarise, writesHere } from '../modules/umpire';
import { endedAt, liveBy } from './core/livewords';

const WAIT = 15000; // for one asking
const AGAIN = 20000; // after this it isn't asked to put anything right: whoever is following is waiting

const within = (promise) => Promise.race([promise, new Promise((ok) => { setTimeout(() => ok({ state: 'failed' }), WAIT); })]);
let now = null; // the last game asked about: { key, match, words }
let asking = false;

async function write(own, then) {
  if (asking) return; // whatever is the last game by then comes next
  asking = true;
  const began = Date.now();
  const until = () => now === own && AppState.currentState === 'active' && Date.now() - began < AGAIN;
  const words = await liveBy(own.match, { here: (what) => within(summarise(what)), until }).catch(() => null);
  asking = false;
  if (now !== own) { write(now, then); return; }
  own.words = words;
  then();
}

export function liveWords(match, then) {
  const game = writesHere() === 'ready' ? endedAt(match) : null;
  if (!game) return null;
  const { kind, server, format } = match.setup;
  const key = JSON.stringify([match.id, match.won.slice(0, game), (match.filled || '').slice(0, game), kind, server, format]);
  if (!now || now.key !== key) {
    now = { key, match, words: { game, writing: true } };
    write(now, then);
  }
  return now.words;
}
