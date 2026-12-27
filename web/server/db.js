/* The database: Netlify Database (Postgres), one pool for as long as the function stays warm. A connection it closed while
   nothing was being asked is opened again, once. */
import { getConnectionString, getDatabase } from '@netlify/database';

let pool = null;
export const useInstead = (other) => { pool = other; }; // the tests' own Postgres
function open() {
  if (!pool) {
    pool = getDatabase({ connectionString: process.env.NETLIFY_DB_URL || getConnectionString() }).pool;
    // without a listener, a resting connection closed by the database would end the function
    pool.on('error', (e) => console.error('a resting connection closed', e.code || ''));
  }
  return pool;
}

const LOST = /^(08|57P)|^(ECONNRESET|ECONNREFUSED|ETIMEDOUT|EPIPE|EHOSTUNREACH)$/;
const lost = (e) => LOST.test(String(e?.code || e?.cause?.code || '')) || /Connection terminated|Client was closed/i.test(String(e?.message || ''));
async function again(fn) {
  try { return await fn(); } catch (e) {
    if (!lost(e) || e.sent) throw e;
    return fn();
  }
}

// One statement: its rows.
export const query = (text, values = []) => again(async () => (await open().query(text, values)).rows);

/* Several statements, all kept or none of them. fn is given a query of its own, and may be run twice, so it does nothing
   but ask the database. */
export const together = (fn) => again(async () => {
  const client = await open().connect();
  let whole = false;
  let sent = false;
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('lock_timeout', '5s', true), set_config('idle_in_transaction_session_timeout', '10s', true)");
    const out = await fn(async (text, values = []) => (await client.query(text, values)).rows);
    sent = true;
    await client.query('COMMIT');
    whole = true;
    return out;
  } catch (e) {
    if (sent) e.sent = true; // it may have been kept: not to be done twice
    else whole = await client.query('ROLLBACK').then(() => true, () => false);
    throw e;
  } finally {
    client.release(whole ? undefined : new Error('left in the middle'));
  }
});
