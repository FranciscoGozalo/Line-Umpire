/* Every hour, at 17 minutes past (UTC; the time of day doesn't matter, only that it runs hourly): every link not
   heard from for 12 hours is deleted, with anything left of one (netlify/lib/live.mjs cleanUp). Scheduled functions
   run on the published site only. */
import { getStore } from '@netlify/blobs';
import { cleanUp, storeName } from '../lib/live.mjs';

export default async (req, context) => {
  const store = getStore({ name: storeName(context), consistency: 'strong' });
  const gone = await cleanUp(store, Date.now());
  console.log(`live: ${gone} links cleaned up`);
};

export const config = {
  schedule: '17 * * * *',
};
