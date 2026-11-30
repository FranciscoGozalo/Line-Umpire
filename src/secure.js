/* Keeping a secret, such as an ElevenLabs key for recorded calls: in the iPhone's Keychain where the build has it
   (expo-secure-store: 0.3.0 and later), and otherwise in the app's own file (src/store.js), which is all 0.2.0 has.
   A secret kept in the file moves into the Keychain the first time it is read on a build that has one. On a build
   with the Keychain a secret is never written to the file, even if the Keychain refuses it.

     getSecret(name)          the secret, or null
     setSecret(name, value)   keeps it (null or '' forgets it); answers whether it was kept

   A name is letters, digits, '.', '-' and '_' (the Keychain's own rule), e.g. 'elevenlabs.key'. */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { savedValue, saveValue } from './store';

function keychain() {
  if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoSecureStore')) return null;
  try {
    return require('expo-secure-store');
  } catch (e) {
    return null;
  }
}

const Keychain = keychain();
const named = (name) => typeof name === 'string' && /^[\w.-]+$/.test(name);
// where the file keeps one
const inFile = (name) => `secret:${name}`;

export async function getSecret(name) {
  if (!named(name)) return null;
  const filed = savedValue(inFile(name));
  const fromFile = typeof filed === 'string' && filed ? filed : null;
  if (!Keychain) return fromFile;
  try {
    const kept = await Keychain.getItemAsync(name);
    if (kept != null && kept !== '') return kept;
    if (fromFile) {
      // kept by 0.2.0: into the Keychain, and out of the file
      await Keychain.setItemAsync(name, fromFile);
      saveValue(inFile(name), null);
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
    saveValue(inFile(name), secret);
    return true;
  }
  try {
    if (secret == null) await Keychain.deleteItemAsync(name);
    else await Keychain.setItemAsync(name, secret);
    // nothing of it left in the file
    if (savedValue(inFile(name)) != null) saveValue(inFile(name), null);
    return true;
  } catch (e) {
    return false;
  }
}
