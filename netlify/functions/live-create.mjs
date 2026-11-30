/* POST /api/live: the phone on the fence opens a link (netlify/lib/live.mjs, src/core/live.js). Netlify itself holds
   each address to ten a minute, so a stray script can't open links by the thousand (the store also holds no more
   than a few hundred at once). */
import { getStore } from '@netlify/blobs';
import { handleCreate, storeName } from '../lib/live.mjs';

export default async (req, context) => {
  const store = getStore({ name: storeName(context), consistency: 'strong' });
  return handleCreate({ req, store, now: Date.now(), origin: new URL(req.url).origin });
};

export const config = {
  path: '/api/live',
  method: ['POST'],
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
