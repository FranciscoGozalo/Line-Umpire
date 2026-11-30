/* /api/live/<id>: the second phone reads a link (GET), the phone on the fence pushes to it (POST) and stops it
   (DELETE). netlify/lib/live.mjs does the work; src/core/live.js sets out the formats. */
import { getStore } from '@netlify/blobs';
import { handleSession, storeName } from '../lib/live.mjs';

export default async (req, context) => {
  const store = getStore({ name: storeName(context), consistency: 'strong' });
  return handleSession({ req, store, id: context.params.id, now: Date.now() });
};

export const config = {
  path: '/api/live/:id',
  method: ['GET', 'POST', 'DELETE'],
};
