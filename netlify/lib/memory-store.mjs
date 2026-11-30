/* A store in memory that answers as much of Netlify Blobs' as the live link's server uses (get, setJSON, delete,
   list), for the tests and for trying the link on this computer (tools/live-local.mjs). Values are copied in and
   out as JSON, as the real store keeps text. */
export function memoryStore() {
  const data = new Map();
  const counts = { get: 0, set: 0, delete: 0, list: 0 };
  return {
    data,
    counts,
    async get(key, { type } = {}) {
      counts.get++;
      if (!data.has(key)) return null;
      const text = data.get(key);
      return type === 'json' ? JSON.parse(text) : text;
    },
    async setJSON(key, value) {
      counts.set++;
      data.set(key, JSON.stringify(value));
      return { modified: true };
    },
    async delete(key) {
      counts.delete++;
      data.delete(key);
    },
    async list({ prefix = '', directories = false } = {}) {
      counts.list++;
      const blobs = [];
      const dirs = new Set();
      for (const key of [...data.keys()].sort()) {
        if (!key.startsWith(prefix)) continue;
        const rest = key.slice(prefix.length);
        if (directories && rest.includes('/')) dirs.add(prefix + rest.slice(0, rest.indexOf('/')));
        else blobs.push({ key, etag: '' });
      }
      return { blobs, directories: [...dirs] };
    },
  };
}
