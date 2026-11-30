/* POST /api/live/<id>/command: the second phone asks for a point or Undo, which waits for the phone on the fence to
   take it with its next push (netlify/lib/live.mjs). Netlify holds each address to a point a second, on average,
   over a minute; the link itself holds no more than ten waiting. */
import { getStore } from '@netlify/blobs';
import { handleCommand, storeName } from '../lib/live.mjs';

export default async (req, context) => {
  const store = getStore({ name: storeName(context), consistency: 'strong' });
  return handleCommand({ req, store, id: context.params.id, now: Date.now() });
};

export const config = {
  path: '/api/live/:id/command',
  method: ['POST'],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
