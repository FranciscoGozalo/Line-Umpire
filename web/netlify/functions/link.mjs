/* The page a match's link opens, named after the match, so that the link says who won wherever it is sent. The match itself is drawn
   by the page's script, in the language of whoever opens it; the link's own words, which a chat shows before anyone has, are English. */
import { shared } from '../../server/api.js';
import { GUARD } from '../../shared/guard.js';
import { shell } from '../../shared/shell.js';
import { said } from '../../site/match.js';

export default async function link(request) {
  const token = new URL(request.url).pathname.split('/')[2] || '';
  const found = await shared(token).catch(() => null);
  const words = found ? said(found.match, found.live) : { title: 'A Match', about: 'This link doesn’t show a match any more.' };
  return new Response(shell({ own: true, follow: true, ...words }), { status: 200, headers: { ...GUARD, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
export const config = { path: '/m/*' };
