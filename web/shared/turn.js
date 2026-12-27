/* A match as somebody else in it sees it: whoever scored it is always the first of the first side, and so whoever keeps a copy
   from their link is put there, with the sides, the points and who serves turned round to match. Nothing else of it changes. */
const over = (text) => text.replace(/[01]/g, (x) => 1 - x);

// Everybody in it, first to last: { side, i, name }; a side in singles is one player.
export const seatsIn = (match) => [0, 1].flatMap((side) => (match.setup.kind === 'doubles' ? [0, 1] : [0]).map((i) => ({ side, i, name: match.setup.players[side][i] })));

export function seenBy(match, { side, i }) {
  let { setup, won, order, toss, retired } = match;
  let players = setup.players.map((pair) => [...pair]);
  let { server } = setup;
  if (side) {
    players.reverse();
    server = 1 - server;
    won = over(won);
    order = order.replace(/(.)(.)/g, '$2$1');
    toss = toss && { ...toss, won: 1 - toss.won };
    retired = retired == null ? null : 1 - retired;
  }
  if (i) {
    players[0].reverse();
    order = order.replace(/(.)(.)/g, (_, a, b) => over(a) + b);
  }
  return { ...match, setup: { ...setup, players, server }, won, order, toss, retired };
}
