/* What the app remembers between openings: one small file in its Documents folder, read once and kept in memory, written
   whole on each change. Nothing here fails: a file that can't be read is an empty one, and a write that fails lasts for
   this opening. */
import { File, Paths } from 'expo-file-system';

export function fileStore(name) {
  let cache = null;
  const read = () => {
    if (cache) return cache;
    cache = {};
    try {
      const f = new File(Paths.document, name);
      if (f.exists) {
        const data = JSON.parse(f.textSync());
        if (data && typeof data === 'object') cache = data;
      }
    } catch (e) {
      // nothing remembered: the app starts as new
    }
    return cache;
  };
  const write = (patch) => {
    cache = { ...read(), ...patch };
    try {
      const f = new File(Paths.document, name);
      if (!f.exists) f.create();
      f.writeSync(JSON.stringify(cache));
    } catch (e) {
      // it stays for this opening only
    }
  };
  return { read, write };
}
