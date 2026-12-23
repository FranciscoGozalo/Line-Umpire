/* A match's score as a card: a row for each side with the ball for who serves, the sets played, this set's games and,
   in lime, the points. A match that is over has its sets alone, the winner's brighter. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { boardOf, sideLabels } from '../core/match';
import { FEATURE, BRAND } from './theme';
import { F } from './feature';
import { Tx } from './kit';

export function Ball({ size = 10, color = BRAND.lime }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

const spoken = (b, names) => {
  if (b.over) return `${names[b.winner]} won, ${b.sets.map((x) => `${x[b.winner]} ${x[1 - b.winner]}`).join(', ')}`;
  const p = b.points.map((x) => (x === 'Ad' ? 'advantage' : x || '40'));
  return `${names.map((n, i) => `${n}: ${b.sets.map((x) => x[i]).concat(b.games ? [b.games[i]] : []).join(', ')}, ${p[i]}`).join('. ')}. ${names[b.server]} serving`;
};

export function ScoreRows({ match }) {
  const b = boardOf(match);
  const names = sideLabels(match.setup);
  return (
    <View style={s.rows} accessible accessibilityLabel={spoken(b, names)}>
      {[1, 0].map((side) => (
        <View key={side} style={s.row}>
          <View style={s.serve}>{!b.over && b.server === side ? <Ball /> : null}</View>
          <Tx style={[F.name, s.name, b.over && b.winner !== side && s.lost]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{names[side]}</Tx>
          {b.sets.map((x, i) => <Tx key={i} style={[s.set, x[side] > x[1 - side] && s.setWon]}>{x[side]}</Tx>)}
          {b.games ? <Tx style={s.games}>{b.games[side]}</Tx> : null}
          {b.over ? null : <Tx style={s.points}>{b.points[side]}</Tx>}
        </View>
      ))}
    </View>
  );
}

const n = { fontVariant: ['tabular-nums'], textAlign: 'center' };
const s = StyleSheet.create({
  rows: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 36 },
  serve: { width: 18 },
  name: { flex: 1, fontSize: 20, lineHeight: 26, marginRight: 8 },
  lost: { color: FEATURE.dim },
  set: { ...n, width: 28, color: FEATURE.dim, fontSize: 20, lineHeight: 26 },
  setWon: { color: FEATURE.ink, fontWeight: '600' },
  games: { ...n, width: 30, color: FEATURE.ink, fontSize: 24, lineHeight: 30, fontWeight: '600' },
  points: { ...n, width: 60, color: FEATURE.lime, fontSize: 32, lineHeight: 38, fontWeight: '700', textAlign: 'right' },
});
