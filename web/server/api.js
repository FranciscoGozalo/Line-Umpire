/* Umpire's server: accounts, the matches they keep, and a link to one. Everything is under /api and speaks JSON.

     POST /api/passkey   { new, name }          what the passkey is asked to sign
     POST /api/join      { name, passkey, app } a new account              POST /api/sign-in  { passkey, app }
     POST /api/sign-out                                                    GET, PUT, DELETE /api/me
     GET  /api/matches?since=n                  what has changed since     PUT /api/matches   { matches, gone }
     POST /api/links  { match, names }          a link to a match          DELETE /api/links { match }
     GET  /api/shared/<token>?at=<mark>         what it shows, or that it hasn't changed since
     PUT  /api/live   { match }                 the match being played, for whoever follows it from its link
     POST /api/keep      { token, side, i }     somebody else's match, kept from their link

   A browser is signed in by a cookie its pages can't read, the app by the same in its Authorization (app: true asks for it).
   Matches are the account's alone; a link shows one of them, until it is stopped. */
import { createHash, randomBytes } from 'node:crypto';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { NAME_STYLES, namedFor } from '../../src/core/naming.js';
import { cleanName, isOver } from '../../src/core/match.js';
import { GUARD } from '../shared/guard.js';
import { NAME } from '../shared/site.js';
import { seatsIn, seenBy } from '../shared/turn.js';
import { query, together } from './db.js';
import { AT_ONCE, MOST, kept, wordsWith } from './matches.js';

const BODY = 2_000_000;
const SIGNED = 180; // days without being used before a sign-in ends
const COOKIE = '__Host-umpire';

class Refused extends Error { constructor(status, words, more) { super(words); this.status = status; this.more = more; } }
const refuse = (status, words, more) => { throw new Refused(status, words, more); };
const LOST_LINK = 'This link has been stopped, or it isn’t whole. Ask whoever sent it for a new one.';

const id = (bytes = 16) => randomBytes(bytes).toString('base64url');
const markOf = (token) => createHash('sha256').update(token).digest('base64url');
const cookie = (token, days) => `${COOKIE}=${token}; Path=/; Max-Age=${days * 86400}; Secure; HttpOnly; SameSite=Lax`;

const tokenOf = (request) => (/^Bearer (\S+)$/.exec(request.headers.get('authorization') || '') || new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(request.headers.get('cookie') || '') || [])[1] || null;
async function whoIs(request) {
  const token = tokenOf(request);
  if (!token) return null;
  const [who] = await query('SELECT a.id, a.name, s.mark, s.seen_at < now() - interval \'1 day\' AS stale FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.mark = $1 AND s.seen_at > now() - $2 * interval \'1 day\'', [markOf(token), SIGNED]);
  if (who?.stale) await query('UPDATE sessions SET seen_at = now() WHERE mark = $1', [who.mark]);
  return who || null;
}
const signedIn = async (request) => (await whoIs(request)) || refuse(401, 'You’re signed out. Sign in to see your matches.');

// A sign-in made: in a cookie for a browser, and in the answer only where the app asks.
async function open(account, app, ask = query) {
  const token = id(32);
  await ask('INSERT INTO sessions (mark, account_id) VALUES ($1, $2)', [markOf(token), account.id]);
  return app ? { body: { name: account.name, token } } : { body: { name: account.name }, cookie: cookie(token, SIGNED) };
}

/* ---------- passkeys ---------- */
const siteOf = (request) => { const { origin, hostname } = new URL(request.url); return { origin, hostname }; };
async function toSign(challenge, account = null) {
  await query('DELETE FROM challenges WHERE until < now()');
  await query("INSERT INTO challenges (challenge, account_id, until) VALUES ($1, $2, now() + interval '10 minutes')", [challenge, account]);
}
// Taken as it is used, so that one is never good twice: the account it was made for, '' for none, or null where it isn't one of ours.
async function signed(challenge) {
  const [row] = await query('DELETE FROM challenges WHERE challenge = $1 AND until > now() RETURNING account_id', [String(challenge)]);
  return row ? row.account_id || '' : null;
}
const NOT_READ = 'The passkey couldn’t be checked. Try again.';

const routes = {
  async 'POST passkey'({ request, body }) {
    const { hostname } = siteOf(request);
    if (!body.new) {
      const options = await generateAuthenticationOptions({ rpID: hostname, userVerification: 'preferred' });
      await toSign(options.challenge);
      return { body: options };
    }
    const name = cleanName(body.name) || refuse(400, 'Type your first name.');
    const account = id();
    const options = await generateRegistrationOptions({
      rpName: NAME, rpID: hostname, userID: new TextEncoder().encode(account), userName: name, userDisplayName: name,
      attestationType: 'none', authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    });
    await toSign(options.challenge, account);
    return { body: options };
  },

  async 'POST join'({ request, body }) {
    const { origin, hostname } = siteOf(request);
    const name = cleanName(body.name) || refuse(400, 'Type your first name.');
    let account = null;
    const checked = await verifyRegistrationResponse({
      response: body.passkey, expectedOrigin: origin, expectedRPID: hostname, requireUserVerification: false,
      expectedChallenge: async (c) => { account = await signed(c); return !!account; },
    }).catch(() => null);
    if (!checked?.verified || !account) refuse(400, NOT_READ);
    const { credential } = checked.registrationInfo;
    return together(async (ask) => {
      await ask('INSERT INTO accounts (id, name) VALUES ($1, $2)', [account, name]);
      await ask('INSERT INTO passkeys (id, account_id, public_key, counter) VALUES ($1, $2, $3, $4)', [credential.id, account, Buffer.from(credential.publicKey).toString('base64url'), credential.counter]);
      return open({ id: account, name }, body.app === true, ask);
    });
  },

  async 'POST sign-in'({ request, body }) {
    const { origin, hostname } = siteOf(request);
    const [key] = await query('SELECT p.id, p.public_key, p.counter::int AS counter, a.id AS account, a.name FROM passkeys p JOIN accounts a ON a.id = p.account_id WHERE p.id = $1', [String(body.passkey?.id || '')]);
    if (!key) refuse(404, 'That passkey isn’t for an account here. Choose another, or create an account.');
    const checked = await verifyAuthenticationResponse({
      response: body.passkey, expectedOrigin: origin, expectedRPID: hostname, requireUserVerification: false,
      expectedChallenge: async (c) => (await signed(c)) === '',
      credential: { id: key.id, publicKey: new Uint8Array(Buffer.from(key.public_key, 'base64url')), counter: key.counter },
    }).catch(() => null);
    if (!checked?.verified) refuse(400, NOT_READ);
    await query('UPDATE passkeys SET counter = $2 WHERE id = $1', [key.id, checked.authenticationInfo.newCounter]);
    await query("DELETE FROM sessions WHERE seen_at < now() - $1 * interval '1 day'", [SIGNED]);
    return open({ id: key.account, name: key.name }, body.app === true);
  },

  async 'POST sign-out'({ request }) {
    const token = tokenOf(request);
    if (token) await query('DELETE FROM sessions WHERE mark = $1', [markOf(token)]);
    return { body: {}, cookie: cookie('', 0) };
  },

  /* ---------- the account ---------- */
  async 'GET me'({ request }) { const { name } = await signedIn(request); return { body: { name } }; },
  async 'PUT me'({ request, body }) {
    const who = await signedIn(request);
    const name = cleanName(body.name) || refuse(400, 'Type your first name.');
    await query('UPDATE accounts SET name = $2 WHERE id = $1', [who.id, name]);
    return { body: { name } };
  },
  // with everything in it: its passkeys, sign-ins, matches and links
  async 'DELETE me'({ request }) {
    const who = await signedIn(request);
    await query('DELETE FROM accounts WHERE id = $1', [who.id]);
    return { body: {}, cookie: cookie('', 0) };
  },

  /* ---------- its matches ---------- */
  async 'GET matches'({ request, url }) {
    const who = await signedIn(request);
    const since = Math.max(0, Number.parseInt(url.searchParams.get('since') || '0', 10) || 0);
    // one statement, so that the count and the matches are of the same moment
    const [{ rev, rows }] = await query(`SELECT a.rev, coalesce((SELECT json_agg(json_build_object('id', m.id, 'data', m.data, 'kept', m.kept, 'gone', m.gone, 'link', l.token, 'initials', l.initials, 'names', l.names) ORDER BY m.id DESC)
      FROM matches m LEFT JOIN links l ON l.account_id = m.account_id AND l.match_id = m.id WHERE m.account_id = a.id AND m.rev > $2 AND NOT m.live AND ($2 > 0 OR NOT m.gone)), '[]'::json) AS rows FROM accounts a WHERE a.id = $1`, [who.id, since]);
    return { body: { name: who.name, rev, matches: rows.filter((r) => !r.gone).map((r) => ({ ...r.data, kept: r.kept, link: r.link, initials: styleOf(r) === 'initials', names: styleOf(r) })), gone: rows.filter((r) => r.gone).map((r) => r.id) } };
  },

  async 'PUT matches'({ request, body }) {
    const who = await signedIn(request);
    const sent = Array.isArray(body.matches) ? body.matches : [];
    const gone = (Array.isArray(body.gone) ? body.gone : []).filter((x) => typeof x === 'string').slice(0, 1000);
    if (sent.length > AT_ONCE) refuse(413, `Send up to ${AT_ONCE} matches at a time.`);
    const good = [...new Map(sent.map(kept).filter(Boolean).map((m) => [m.id, m])).values()];
    return together(async (ask) => {
      const [{ rev }] = await ask('UPDATE accounts SET rev = rev + 1 WHERE id = $1 RETURNING rev', [who.id]);
      if (gone.length) {
        await ask('DELETE FROM links WHERE account_id = $1 AND match_id = ANY($2::text[])', [who.id, gone]);
        await ask('UPDATE matches SET gone = true, live = false, data = NULL, rev = $3 WHERE account_id = $1 AND id = ANY($2::text[]) AND NOT gone', [who.id, gone, rev]);
      }
      if (good.length) {
        // the newer of two copies stays, as on iPhone (match.js newer), and one deleted doesn't come back
        await ask(`INSERT INTO matches (account_id, id, data, rev) SELECT $1, m->>'id', m, $3 FROM jsonb_array_elements($2::jsonb) m
          ON CONFLICT (account_id, id) DO UPDATE SET data = excluded.data, rev = excluded.rev, live = false
          WHERE NOT matches.gone AND NOT matches.kept AND (matches.live OR matches.data IS DISTINCT FROM excluded.data)
            AND ((matches.data->>'rev')::bigint, (matches.data->>'at')::numeric) <= ((excluded.data->>'rev')::bigint, (excluded.data->>'at')::numeric)`, [who.id, JSON.stringify(good), rev]);
        const [{ n }] = await ask('SELECT count(*)::int AS n FROM matches WHERE account_id = $1 AND NOT gone AND NOT live', [who.id]);
        if (n > MOST) refuse(413, `An account keeps up to ${MOST.toLocaleString('en-GB')} matches. Delete some to add more.`);
      }
      return { body: { rev, taken: good.map((m) => m.id) } };
    });
  },

  /* The one being played, sent after each point. It is seen from its link alone, isn't among the matches until it is over, and any
     other left like it, from a match that was never finished, goes. What Apple's model wrote of it comes with it and goes with it: the
     next that is sent takes its place, and so does the finished match. With its last point it is kept as the others are. One that was over and
     is played again is live again: a match point taken back, or a match let go of and finished another day. */
  async 'PUT live'({ request, body }) {
    const who = await signedIn(request);
    const match = kept(body.match, { live: true }) || refuse(400, 'That match couldn’t be read.');
    if (isOver(match)) return routes['PUT matches']({ request, body: { matches: [match] } });
    await query('DELETE FROM matches WHERE account_id = $1 AND live AND id <> $2', [who.id, match.id]);
    await query(`INSERT INTO matches (account_id, id, data, live, rev) SELECT id, $2, $3::jsonb, true, rev FROM accounts WHERE id = $1
      ON CONFLICT (account_id, id) DO UPDATE SET data = excluded.data, live = true WHERE matches.live OR (NOT matches.gone AND NOT matches.kept
        AND ((matches.data->>'rev')::bigint, (matches.data->>'at')::numeric) < ((excluded.data->>'rev')::bigint, (excluded.data->>'at')::numeric))`, [who.id, match.id, JSON.stringify({ ...match, words: wordsWith(body.words, match) })]);
    return { body: {} };
  },

  /* ---------- a link to one ---------- */
  async 'POST links'({ request, body }) {
    const who = await signedIn(request);
    // how they are named there: said outright, or by the switch there was before ("Initials Only"), or left as it is
    const names = NAME_STYLES.some((s) => s.id === body.names) ? body.names : typeof body.initials === 'boolean' ? (body.initials ? 'initials' : 'initial') : null;
    const [link] = await query(`INSERT INTO links (token, account_id, match_id, initials, names) SELECT $1, account_id, id, coalesce($4::text = 'initials', false), $4::text FROM matches WHERE account_id = $2 AND id = $3 AND NOT gone
      ON CONFLICT (account_id, match_id) DO UPDATE SET initials = coalesce($4::text = 'initials', links.initials), names = coalesce($4::text, links.names) RETURNING token`, [id(), who.id, String(body.match || ''), names]);
    return { body: { link: (link || refuse(404, 'That match isn’t here any more.')).token } };
  },
  async 'DELETE links'({ request, body }) {
    const who = await signedIn(request);
    await query('DELETE FROM links WHERE account_id = $1 AND match_id = $2', [who.id, String(body.match || '')]);
    return { body: {} };
  },
  async 'GET shared'({ request, rest, url }) {
    const found = (await shared(rest)) || refuse(404, LOST_LINK);
    const { match, words } = found;
    const mark = `${match.rev}.${match.at}.${found.live ? 1 : 0}${found.names}${words ? `.${words.game}${words.writing ? 'w' : ''}` : ''}`;
    if (url.searchParams.get('at') === mark) return { body: { same: true } };
    const who = await whoIs(request);
    // (one kept before it was finished, or put right since, can be kept again)
    const [has] = who ? await query("SELECT kept FROM matches WHERE account_id = $1 AND id = $2 AND NOT gone AND (NOT kept OR (data->>'rev')::bigint >= $3)", [who.id, found.match.id, found.match.rev]) : [];
    return { body: { match, words, mark, live: found.live, name: who ? who.name : null, has: !!has } };
  },
  async 'POST keep'({ request, body }) {
    const who = await signedIn(request);
    const found = (await shared(body.token)) || refuse(404, LOST_LINK);
    if (found.live) refuse(409, 'It can be kept once it’s over.');
    if (found.account === who.id) refuse(409, 'This match is already yours.');
    const seat = seatsIn(found.match).find((s) => s.side === body.side && s.i === body.i && (s.side || s.i)) || refuse(400, 'Say which of the players you were.');
    await together(async (ask) => {
      const [{ rev }] = await ask('UPDATE accounts SET rev = rev + 1 WHERE id = $1 RETURNING rev', [who.id]);
      await ask(`INSERT INTO matches (account_id, id, data, kept, rev) VALUES ($1, $2, $3::jsonb, true, $4)
        ON CONFLICT (account_id, id) DO UPDATE SET data = excluded.data, kept = true, gone = false, rev = excluded.rev WHERE matches.gone OR matches.kept`, [who.id, found.match.id, JSON.stringify(seenBy(asKept(found.match), seat)), rev]);
    });
    return { body: { match: found.match.id } };
  },
};

// How a link names whoever played: what it was given, or what its switch said before there were three ways
const styleOf = ({ names, initials }) => names || (initials ? 'initials' : 'initial');
// A match taken from a link, as it is kept by whoever took it: the names the link showed are all that is known of who played
const asKept = ({ setup: { asIs, ...setup }, ...match }) => ({ ...match, setup });

/* The match a link shows, as it shows it, and whose it is: { account, match, live, names, words }; null where there is none. live: it is
   still being played, and words what Apple's model has written of it so far, if anything (matches.js wordsWith). Nobody's whole name leaves here unless the link says Full Name (src/core/naming.js). */
export async function shared(token) {
  const [row] = await query('SELECT m.account_id AS account, m.data AS match, m.live, l.initials, l.names FROM links l JOIN matches m ON m.account_id = l.account_id AND m.id = l.match_id WHERE l.token = $1 AND NOT m.gone', [String(token || '')]);
  if (!row) return null;
  const { words = null, ...match } = row.match;
  return { ...row, names: styleOf(row), match: namedFor(match, styleOf(row)), words: row.live ? words : null };
}

const json = (status, body, set) => new Response(JSON.stringify(body), { status, headers: { ...GUARD, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(set ? { 'set-cookie': set } : {}) } });

export async function answer(request) {
  try {
    const url = new URL(request.url);
    const [, , what = '', rest = ''] = url.pathname.split('/');
    const route = routes[`${request.method} ${what}`];
    if (!route || !Object.hasOwn(routes, `${request.method} ${what}`)) return json(404, { error: 'There’s nothing here.' });
    let body = {};
    if (request.method !== 'GET') {
      // a page of another site can't act for somebody signed in here; the app sends no Origin
      const from = request.headers.get('origin');
      if (from && from !== url.origin) return json(403, { error: 'That came from another site.' });
      const text = await request.text();
      if (text.length > BODY) return json(413, { error: 'That’s too much at once.' });
      try { body = text ? JSON.parse(text) : {}; } catch { return json(400, { error: 'That couldn’t be read.' }); }
      if (!body || typeof body !== 'object') body = {};
    }
    const out = await route({ request, url, rest: decodeURIComponent(rest), body });
    return json(200, out.body, out.cookie);
  } catch (e) {
    if (e instanceof Refused) return json(e.status, { error: e.message });
    console.error('api', request.method, new URL(request.url).pathname.split('/')[2], e?.code || '', e?.message || e);
    return json(500, { error: 'Something went wrong on the server. Try again in a moment.' });
  }
}
