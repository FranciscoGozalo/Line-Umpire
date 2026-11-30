/* Secrets kept on this iPhone (Francisco's ElevenLabs key), and nowhere else: never sent anywhere but to the
   service they belong to, never in a session's notes or a test clip's.

     getSecret(name)          → Promise of the value, or null
     setSecret(name, value)   → Promise; a value of null (or '') forgets it

   For now they are kept like the app's other choices (src/store.js), in a file of their own whose name starts with
   a dot, so the Files app doesn't list it beside the test clips. A build with the iPhone's Keychain replaces this
   file with one of the same two functions; callers always await them, so either kind serves. */
import { fileStore } from './store';

const secrets = fileStore('.line-umpire-secrets.json');

export async function getSecret(name) {
  const v = secrets.read()[name];
  return typeof v === 'string' && v ? v : null;
}

export async function setSecret(name, value) {
  secrets.write({ [name]: typeof value === 'string' && value ? value : null });
}
