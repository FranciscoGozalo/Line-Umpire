/* A match as a row: a small scoreboard, yours first, with its day and its line drawn small. */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { resultOf, sideLabels, stateOf } from '../core/match';
import { statsFor } from '../core/players';
import { long } from '../core/stats';
import { dayOf } from '../when';
import { Spark } from './flow';
import { oneLine, SIDE, Tx } from './kit';
import { themed, useBig, useType } from './theme';

// tight: little room across, so only its day beside its line
export function Result({ match, picked, onPress, actions, onAction, tight }) {
  const T = useType();
  const s = useS();
  const big = useBig();
  const { sets, words } = resultOf(match);
  const names = sideLabels(match.setup);
  const over = stateOf(match).over;
  const stats = statsFor(match);
  const two = sets.some((g) => Math.max(...g) > 9);
  const line = (side) => (
    <View style={s.line}>
      {/* a pair too long for the line goes on to two, each name whole; one name is made smaller to fit */}
      <Tx {...(names[side].includes(' & ') ? { numberOfLines: 2, adjustsFontSizeToFit: true, minimumFontScale: 0.8 } : oneLine(0.7))} style={[s.name, !side && s.you]}>{names[side]}</Tx>
      {sets.map((g, i) => <Tx key={i} maxFontSizeMultiplier={1.2} style={[s.figure, two && s.wide, T.num, !side && s.you, over && g[side] < g[1 - side] && s.lost]}>{g[side]}</Tx>)}
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${words}. ${dayOf(match.id)}`}
      accessibilityState={{ selected: !!picked }}
      accessibilityActions={actions}
      onAccessibilityAction={onAction ? (e) => onAction(e.nativeEvent.actionName) : undefined}
      onPress={onPress}
      style={({ pressed }) => [s.small, (picked || pressed) && s.picked]}
    >
      {line(0)}
      {line(1)}
      <View style={s.foot}>
        <Tx {...(big ? { numberOfLines: 3 } : oneLine(0.65))} style={[T.soft, s.day]}>{tight ? dayOf(match.id) : `${dayOf(match.id)}${big ? '\n' : ' · '}${long(stats.minutes)}`}</Tx>
        <Spark stats={stats} w={72} />
      </View>
    </Pressable>
  );
}

const useS = themed((C) => StyleSheet.create({
  small: { paddingHorizontal: SIDE, paddingTop: 14, paddingBottom: 13, gap: 1 },
  picked: { backgroundColor: C.fill },
  line: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, color: C.ink, fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.45, paddingRight: 10 },
  you: { color: C.you },
  figure: { width: 30, textAlign: 'right', color: C.ink, fontSize: 20, lineHeight: 26, fontWeight: '600', letterSpacing: -0.4 },
  wide: { width: 36 },
  lost: { opacity: 0.42 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 5 },
  day: { flex: 1 },
}));
