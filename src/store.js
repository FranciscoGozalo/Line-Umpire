/* What the app remembers between openings: one small file in its Documents folder, read once and kept in memory, written
   whole on each change, and a copy of it written first (its name with a dot before it and .copy after). iPhone may stop the
   app half way through a write: one of the two is then still whole, and is what is read. Nothing here fails: with neither,
   it starts as new, and a write that fails lasts for this opening: write answers whether it
   was kept. A key given as undefined leaves the file. */
import { File, Paths } from 'expo-file-system';

export function fileStore(name) {
  let cache = null;
  const files = [`.${name.replace(/^\./, '')}.copy`, name];
  const read = () => {
    if (cache) return cache;
    cache = {};
    for (const one of [...files].reverse()) {
      try {
        const f = new File(Paths.document, one);
        const data = f.exists ? JSON.parse(f.textSync()) : null;
        if (data && typeof data === 'object') { cache = data; break; }
      } catch (e) {
        // the other, then
      }
    }
    return cache;
  };
  const write = (patch) => {
    cache = { ...read(), ...patch };
    const text = JSON.stringify(cache);
    for (const one of files) {
      try {
        const f = new File(Paths.document, one);
        if (!f.exists) f.create();
        f.writeSync(text);
      } catch (e) {
        // it stays for this opening only
        return false;
      }
    }
    return true;
  };
  return { read, write };
}
