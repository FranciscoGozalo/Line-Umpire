/* Secrets kept on this iPhone (Francisco's ElevenLabs key), and nowhere else: never sent anywhere but to the
   service they belong to, never in a session's notes or a test clip's.

     getSecret(name)          → Promise of the value, or null
     setSecret(name, value)   → Promise of whether it was kept; a value of null (or '') forgets it

   In the iPhone's Keychain where the build has it (expo-secure-store: 0.3.0 and later). Otherwise (0.2.0, which
   JavaScript updates also reach, and the browser preview) in a file of the app's own (src/store.js), whose name
   starts with a dot so the Files app doesn't list it beside the test clips. A secret kept in that file moves into the
   Keychain the first time it is read on a build that has one, and leaves the file. On a build with the Keychain a
   secret is never written to the file, even if the Keychain refuses it.

   A name is letters, digits, '.', '-' and '_' (the Keychain's own rule), e.g. 'elevenlabs'. */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { fileStore } from './store';

function keychain() {
  if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoSecureStore')) return null;
  try {
    return require('expo-secure-store');
  } catch (e) {
    return null;
  }
}

const Keychain = keychain();
const secrets = fileStore('.line-umpire-secrets.json');
const named = (name) => typeof name === 'string' && /^[\w.-]+$/.test(name);

function inFile(name) {
  const v = secrets.read()[name];
  return typeof v === 'string' && v ? v : null;
}

export async function getSecret(name) {
  if (!named(name)) return null;
  const fromFile = inFile(name);
  if (!Keychain) return fromFile;
  try {
    const kept = await Keychain.getItemAsync(name);
    if (kept != null && kept !== '') return kept;
    if (fromFile) {
      // kept by a build without the Keychain: into the Keychain, and out of the file
      await Keychain.setItemAsync(name, fromFile);
      secrets.write({ [name]: null });
    }
    return fromFile;
  } catch (e) {
    return fromFile;
  }
}

export async function setSecret(name, value) {
  if (!named(name)) return false;
  const secret = typeof value === 'string' && value ? value : null;
  if (!Keychain) {
    secrets.write({ [name]: secret });
    return true;
  }
  try {
    if (secret == null) await Keychain.deleteItemAsync(name);
    else await Keychain.setItemAsync(name, secret);
    // nothing of it left in the file
    if (secrets.read()[name] != null) secrets.write({ [name]: null });
    return true;
  } catch (e) {
    return false;
  }
}
