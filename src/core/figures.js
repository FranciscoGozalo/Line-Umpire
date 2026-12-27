/* Every number of a match, in the parts they are looked at in: its page (screens/Numbers.js), its report (report.js) and the website's
   (web/site/match.js) show the same (Francisco, 27 December 2026: "check for other useful metrics if any that can be surfaced"). All of
   it comes from who won each point and when, so it is there for every match, faults tapped or not. Nothing is said twice: what one
   side saved is what the other missed.

     partsOf(match, stats)  [{ id, title, footer, rows: as stats.js rowsOf's }], only those there is something for. The first, 'all',
                            is what tells it, and has no title */
import { bySetRows, decidersRow, percent, playersTable, pressureRows, rowsOf, serveRows } from './stats.js';

const shareOf = ([a, b]) => (a + b > 0 ? [a / (a + b), b / (a + b)] : [0.5, 0.5]);
const count = (title, n) => (n[0] + n[1] ? { title, values: n.map(String), share: shareOf(n) } : null);
const outOf = (title, { won, of }) => (of[0] + of[1] ? { title, values: [0, 1].map((x) => (of[x] ? `${won[x]} of ${of[x]}` : '–')), share: shareOf(won) } : null);
const share = (title, { won, of }, few = 4) => {
  const v = [0, 1].map((x) => (of[x] >= few ? percent(won[x], of[x]) : null));
  return v.some((x) => x != null) ? { title, values: v.map((x) => (x == null ? '–' : `${x}%`)), share: v.includes(null) ? [0.5, 0.5] : shareOf(v) } : null;
};
// "2:40", of seconds
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function partsOf(match, stats) {
  const { held, opened, level, love, fromLove, deuce, setPoints, matchPoints, backed, replied, runs, front, taken, played } = stats;
  const levels = level[0] + level[1];
  const pressure = pressureRows(stats);
  const parts = [
    { id: 'all', rows: [...rowsOf(stats), ...(playersTable(stats) ? [] : serveRows(stats)), outOf('Service Games Held', held)] },
    {
      id: 'big', title: 'When it mattered', footer: levels ? 'Level is thirty–all or deuce: the next point puts one side a point from the game.' : null,
      rows: [levels >= 4 ? count('Won When Level', level) : null, count('Deuce Games Won', deuce), decidersRow(stats), outOf('Set Points Won', setPoints), outOf('Match Points Won', matchPoints)],
    },
    { id: 'pressure', title: 'Serving under pressure', footer: 'On break points and at deuce. Double Faults is how many of them came then.', rows: pressure },
    {
      id: 'games', title: 'Game by game', footer: opened.of[0] + opened.of[1] >= 8 ? 'Won After First Point is how many of the games they began by winning a point they went on to win.' : null,
      rows: [share('Won After First Point', opened), count('Won to Love', love), count('Won from Love–Forty', fromLove), outOf('Held After a Break', backed), outOf('Broke Straight Back', replied)],
    },
    { id: 'runs', title: 'In a row', rows: [count('Most Points', runs.points), count('Most Games', runs.games), played >= 20 && front[0] + front[1] ? { ...share('Spent Ahead', { won: front, of: [played, played] }), title: 'Time Spent Ahead' } : null] },
    { id: 'pace', title: 'Pace', footer: stats.gap ? `A point went by every ${stats.gap} seconds or so.` : null, rows: [taken[0] && taken[1] ? { title: 'A Service Game Took', values: taken.map(clock), share: shareOf(taken) } : null] },
    { id: 'sets', title: 'First serves in, set by set', rows: bySetRows(stats, match) },
  ];
  return parts.map((p) => ({ ...p, rows: p.rows.filter(Boolean) })).filter((p) => p.rows.length);
}

// What is said of games put in afterwards, under the numbers they are not in; null where there is none.
export const unseenWords = ({ unseen }) => (unseen ? `${unseen === 1 ? 'One game was' : `${unseen} games were`} put in afterwards. ${unseen === 1 ? 'Its' : 'Their'} points aren’t in these numbers.` : null);
