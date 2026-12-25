/* What a match's reel says (studio/reel.js draws it): from the match and its numbers, the winner first. Plain values
   only, as it is handed to the page that draws. */
import { announce, whoFor } from './calls.js';
import { boardOf, isOver, sideLabels, sideNames, stateOf, wayOf } from './match.js';
import { long, momentsOf, percent, rowsOf, serveRows, statsOf, storyOf } from './stats.js';

// The music there is, in seconds: a reel is exactly one of these long, so that it ends on the music's last chord.
export const MUSIC = [25, 30, 40];
const END = 3600; // what the last page needs
const GIVE = 900; // what its scenes can do without between them

// The figures the Watch measured, for whoever wore it; [] when there are none.
export function bodyRows(body) {
  if (!body) return [];
  return [
    body.kcal ? { value: String(body.kcal), unit: 'kcal', line: 'Active calories' } : null,
    body.heart ? { value: String(body.heart), unit: 'bpm', line: body.peak ? `Average heart rate, ${body.peak} at its highest` : 'Average heart rate' } : null,
    body.metres >= 100 ? { value: (body.metres / 1000).toFixed(1), unit: 'km', line: 'On the move' } : null,
  ].filter(Boolean);
}

/* In doubles, the four and the points each won on serve, the best first: [{ name, percent }], or [] where it isn't known
   who served, or one of them never did. */
export function serversOf(stats) {
  const all = stats.players.map((p) => ({ name: p.name, percent: percent(p.serve.won, p.serve.of) }));
  return all.length === 4 && all.every((p) => p.percent != null) ? all.sort((a, b) => b.percent - a.percent) : [];
}

/* day: the match's day as this iPhone writes it. effort: whether what the Watch measured is in it. */
export function reelOf(match, { day = '', effort = false } = {}) {
  const stats = statsOf(match);
  if (!stats || !isOver(match)) return null;
  const b = boardOf(match);
  const labels = sideLabels(match.setup);
  const won = b.winner != null;
  const top = won ? b.winner : 0;
  const order = ([x, y]) => (top ? [y, x] : [x, y]);
  const sets = b.sets.map(order);
  if (!b.over) sets.push(order(b.games || stateOf(match).points));
  const line = stats.flow.map((v) => (top ? -v : v));
  const hi = Math.max(1, ...line);
  const lo = Math.min(0, ...line);
  const moments = momentsOf(match, stats);
  const body = effort ? bodyRows(stats.body) : [];
  const ordered = (rows) => rows.map((r) => ({ title: r.title, values: order(r.values), share: order(r.share) }));
  // in doubles each of the four, not the pairs again
  const servers = serversOf(stats);
  const serve = servers.length ? [] : ordered(serveRows(stats));
  const scenes = [{ id: 'result', ms: 4600 }, { id: 'flow', ms: 6000 }, { id: 'numbers', ms: 5400 }];
  if (servers.length || serve.length) scenes.push({ id: 'serve', ms: 5600 });
  if (moments.length) scenes.push({ id: 'moments', ms: moments.length > 1 ? 5400 : 4200 });
  if (body.length) scenes.push({ id: 'body', ms: 4800 });
  // the shortest music that leaves each scene time to be read; what is over, or short, is shared out between them
  const needs = scenes.reduce((n, s) => n + s.ms, END);
  const total = (MUSIC.find((n) => n * 1000 >= needs - GIVE) || MUSIC[MUSIC.length - 1]) * 1000;
  const spare = total - needs;
  scenes.forEach((s) => { s.ms += Math.floor(spare / scenes.length); });
  scenes.push({ id: 'end', ms: total - scenes.reduce((n, s) => n + s.ms, 0) });
  return {
    names: order(labels), won, sets, day,
    title: won ? 'Game, set and match' : 'As it stood',
    foot: `${long(stats.minutes)} · ${stats.played} points`,
    story: storyOf(match, stats),
    flow: { line, zero: hi / (hi - lo), step: 1 / (hi - lo), marks: stats.marks.map((m) => ({ at: m.at, words: order(m.games).join('–') })) },
    rows: ordered(rowsOf(stats)),
    servers, serve, moments, body, scenes,
  };
}

/* The recordings that open it, as the umpire called it: "Game, set and match, Ana. Six–four, six–two."; a match ended
   early has none. said: whether each side's name is recorded. */
export function openingCall(match, said) {
  const s = stateOf(match);
  if (!s.over) return [];
  return announce(s, [{ type: 'match', winner: s.winner }], whoFor(sideNames(match.setup), said), { way: wayOf(match) });
}
