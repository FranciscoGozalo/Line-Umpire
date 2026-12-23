/* Made-up matches with invented names, for photographing the app in a browser (preview.web.js) and on a simulator
   (preview.js). Asked for as an address's query: screen=board&match=deuce. */
import { give, setupOf, startMatch } from './match.js';

const AT = Date.UTC(2026, 11, 23, 14, 5);

function played(kind) {
  const doubles = kind === 'doubles' || kind === 'long';
  const players = kind === 'long' ? [['Alexandrina', 'Bartholomew'], ['Maximiliana', 'Christopher']]
    : kind === 'unnamed' ? [['', ''], ['', '']] : doubles ? [['Morag', 'Ewan'], ['Priya', 'Callum']] : [['Morag', ''], ['Sam', '']];
  let m = startMatch(setupOf({ kind: doubles ? 'doubles' : 'singles', players, server: 0, format: { sets: 3, final: 'tiebreak' } }), AT);
  const points = (who) => { for (const p of who) m = give(m, Number(p), [true, true], {}, m.at + 28000).match; };
  const games = (who) => { for (const g of who) points(g.repeat(4)); };
  games('0101010100');
  if (kind === 'over') { games('0101010100'); return m; }
  if (kind === 'tiebreak') { games('010101010101'); points('0010101'); return m; }
  games('010');
  points(kind === 'deuce' ? '0001110' : kind === 'called' ? '0011' : '001');
  return m;
}

const RESULTS = [
  ['2026-12-20T10:32:00.000Z', 'Morag beat Sam 6–4 3–6 10–7', 94], ['2026-12-16T18:05:00.000Z', 'Priya & Callum beat Morag & Ewan 6–3 7–5', 81],
  ['2026-12-13T11:10:00.000Z', 'Morag beat Fiona 6–2 6–4', 62], ['2026-12-09T18:00:00.000Z', 'Won 6–4', 38],
].map(([id, words, minutes]) => ({ id, words, minutes, winner: 0, names: ['Us', 'Them'], sets: [] }));

// screen: home, board, matches, calls or names; match: play, called, deuce, doubles, long, unnamed, tiebreak, over or
// none; new=1: nothing set up yet; results=0: no past matches. null when nothing is asked.
export function sampleFor(query) {
  const q = {};
  for (const part of String(query || '').replace(/^\?/, '').split('&')) {
    const [k, v] = part.split('=');
    if (k) q[k] = decodeURIComponent(v || '');
  }
  if (!q.screen) return null;
  return {
    screen: q.screen,
    inset: q.inset,
    state: {
      match: q.match && q.match !== 'none' ? played(q.match) : null,
      setup: q.new ? {} : { kind: 'singles', players: [['Morag', ''], ['Sam', '']], server: 0, format: { sets: 3, final: 'tiebreak' } },
      results: q.results === '0' ? [] : RESULTS,
      people: ['Morag', 'Sam'],
      caption: q.match === 'called' ? 'Thirty–all' : q.match === 'deuce' ? 'Advantage Morag' : '',
    },
  };
}
