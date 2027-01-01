/* A film as it is made, in the place of what it was chosen from: what is being made, how long is left, and how far along it is (at: 0 to 1). */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Tx } from './kit';
import { themed, useType } from './theme';

export function Filming({ what, seconds, at }) {
  const T = useType();
  const s = useS();
  return (
    <View style={s.making} accessible accessibilityRole="progressbar" accessibilityLabel={what} accessibilityValue={{ min: 0, max: 100, now: Math.round(at * 100) }}>
      <Tx style={T.name}>{`${what}…`}</Tx>
      <Tx style={[T.say, T.num]}>{`${Math.max(0, Math.ceil(seconds * (1 - at)))} seconds left. Keep Umpire open.`}</Tx>
      <View style={s.track}><View style={[s.done, { width: `${at * 100}%` }]} /></View>
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  making: { gap: 14, paddingTop: 8 },
  track: { height: 6, borderRadius: 3, backgroundColor: C.fill, overflow: 'hidden' },
  done: { height: 6, borderRadius: 3, backgroundColor: C.you },
}));
