/* A figure made less or more a step at a time, with − and + either side of it. Held down, a key goes on by itself, faster after a moment, as
   The Tennis Broker's do. To VoiceOver the whole of it is one thing, swiped up and down. */
import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MinusIcon, PlusIcon } from './icons';
import { SIDE, Tx } from './kit';
import { themed, useBig, useColours, useType } from './theme';
import { tick } from './touch';

const HELD = 400; // how long a key is down before it goes on by itself
const [SLOW, FAST] = [140, 70]; // and then from one step to the next, the first few and the rest

// shown: the figure as it is written, where that is more than the figure itself; said: as it is heard; children: what stands between the two in its place
export function Stepper({ label, value, least = 0, most, shown, said, onChange, children }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const now = useRef(null); // as last drawn, for a key held down
  now.current = { value, onChange };
  const next = useRef(null);
  const stop = () => clearTimeout(next.current);
  useEffect(() => stop, []);
  const ends = (by, from = value) => (by < 0 ? from <= least : from >= most);
  const step = (by) => { tick(); now.current.onChange(now.current.value + by); };
  const on = (by, n = 0) => { if (ends(by, now.current.value)) return; step(by); next.current = setTimeout(() => on(by, n + 1), n < 5 ? SLOW : FAST); };
  const key = (Icon, by) => (
    <Pressable accessibilityLabel={by < 0 ? 'Less' : 'More'} disabled={ends(by)} onPress={() => step(by)} delayLongPress={HELD} onLongPress={() => on(by)} onPressOut={stop} hitSlop={4} style={({ pressed }) => [s.key, { opacity: ends(by) ? 0.35 : pressed ? 0.5 : 1 }]}>
      <Icon size={20} color={C.ink} />
    </Pressable>
  );
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: said || shown || String(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => { const by = e.nativeEvent.actionName === 'increment' ? 1 : -1; if (!ends(by)) onChange(value + by); }}
      style={[s.steps, children && s.apart]}
    >
      {key(MinusIcon, -1)}
      {children || <Tx maxFontSizeMultiplier={1.2} numberOfLines={1} style={[T.num, s.figure, shown && s.words]}>{shown || value}</Tx>}
      {key(PlusIcon, 1)}
    </View>
  );
}

/* A row with one at its end, heard as one thing; at the accessibility sizes a pair's names and the three beside them have no room on one line,
   and it goes under them. label: what it is to VoiceOver, where its name leaves some of that to the row over it. */
export function StepRow({ title, label = title, ink, lines = 2, ...of }) {
  const T = useType();
  const s = useS();
  const big = useBig();
  return (
    <View style={[s.row, big && s.under]}>
      <Tx accessible={false} numberOfLines={big ? lines * 2 : lines} style={[T.body, !big && s.name, ink]}>{title}</Tx>
      <Stepper label={label} {...of} />
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  row: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: SIDE, paddingRight: 10 },
  under: { flexDirection: 'column', alignItems: 'flex-start', gap: 6, paddingVertical: 12 },
  name: { flex: 1 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  apart: { alignSelf: 'stretch', marginHorizontal: -8, justifyContent: 'center', gap: 4 }, // their round edges past what is square above them, where there is little room
  key: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  figure: { width: 48, textAlign: 'center', color: C.ink, fontSize: 24, lineHeight: 30, fontWeight: '600', letterSpacing: -0.5 },
  words: { width: 76, fontSize: 19, lineHeight: 26, letterSpacing: -0.3 },
}));
