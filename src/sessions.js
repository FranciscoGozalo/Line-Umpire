/* The sessions of calling this iPhone keeps, and deleting one. Each is one calls file in the clips folder,
   calls-<when calling stopped>Z.json, written as calling stops (App.js saveNotes). Sessions (screens/Review.js) and
   Test Clips (screens/Clips.js) both list it, and both delete it here, so the same things go whichever screen it is
   deleted from; and each reads the folder again as it opens, so neither shows a session the other has deleted. What
   goes, and what doesn't, is set out in src/core/deleting.js. */
import { File } from 'expo-file-system';
import { clipsDirectory } from './clips';
import { isCallsFile, isClipFile } from './core/deleting';
import { lookBack } from './core/review';
import { forgetWatchSession } from './watch';

// The calls files in the clips folder, newest first (each is named by when calling stopped).
export function callsFiles() {
  const dir = clipsDirectory();
  if (!dir.exists) return [];
  return dir.list()
    .filter((f) => f instanceof File && isCallsFile(f.name))
    .sort((a, b) => (a.name < b.name ? 1 : -1));
}

// A session from its file; a file that can't be read is left out (it is still under Test Clips).
export function readSession(file) {
  try {
    return { name: file.name, file, ...lookBack(JSON.parse(file.textSync()), file.name) };
  } catch (e) {
    return null;
  }
}

// The names of the test clips in the folder (clip-….mov), for saying which were recorded during a session.
export function clipNames() {
  try {
    const dir = clipsDirectory();
    if (!dir.exists) return [];
    return dir.list().filter((f) => f instanceof File && isClipFile(f.name)).map((f) => f.name);
  } catch (e) {
    return [];
  }
}

/* Deletes a session, { name, started } (its file's name, and when it began as lookBack reads it, or null): its calls
   file, and the Apple Watch's copy of its calls where the Watch still shows them. A file already gone counts as
   deleted. It throws if the file is still there, and then nothing of the session has gone: the screen says so and
   keeps it. */
export function deleteSession({ name, started = null }) {
  if (!isCallsFile(name)) throw new Error(`${name} is not a session's calls`);
  const file = new File(clipsDirectory(), name);
  if (file.exists) file.delete();
  if (new File(clipsDirectory(), name).exists) throw new Error(`${name} is still there`);
  forgetWatchSession(started);
}
