/* The look: a dark, camera-app style that stays readable outdoors, and the few pieces every screen uses. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export const C = {
  bg: '#0b0f0d',
  panel: 'rgba(16, 20, 18, 0.88)',
  panelSolid: '#151b18',
  line: 'rgba(255, 255, 255, 0.14)',
  ink: '#ffffff',
  dim: '#a5aca8',
  cyan: '#64d2ff',
  go: '#30d158',
  goInk: '#04210f',
  stop: '#ff453a',
  warn: '#ffd60a',
  ball: '#dcf24b',
};

export function Button({ title, onPress, kind = 'plain', disabled, style, small }) {
  const bg = kind === 'go' ? C.go : kind === 'stop' ? C.stop : kind === 'ghost' ? 'transparent' : '#2c2c2e';
  const fg = kind === 'go' ? C.goInk : C.ink;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        kind === 'ghost' && s.ghost,
        style,
      ]}
    >
      <Text style={[s.btnText, small && s.btnTextSmall, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Segmented({ options, value, onChange }) {
  return (
    <View style={s.seg}>
      {options.map(([v, label]) => (
        <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: v === value }} onPress={() => onChange(v)} style={[s.segItem, v === value && s.segOn]}>
          <Text style={[s.segText, v === value && s.segTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Panel({ children, style }) {
  return <View style={[s.panel, style]}>{children}</View>;
}

export const T = StyleSheet.create({
  h1: { color: C.ink, fontSize: 34, fontWeight: '800', letterSpacing: 0.2 },
  h2: { color: C.ink, fontSize: 22, fontWeight: '700' },
  body: { color: C.ink, fontSize: 16, lineHeight: 22 },
  dim: { color: C.dim, fontSize: 14, lineHeight: 20 },
  label: { color: C.dim, fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  num: { color: C.ink, fontSize: 16, fontVariant: ['tabular-nums'] },
});

const s = StyleSheet.create({
  btn: { borderRadius: 999, paddingVertical: 13, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 14 },
  btnText: { fontSize: 17, fontWeight: '700' },
  btnTextSmall: { fontSize: 14, fontWeight: '600' },
  ghost: { borderWidth: 1, borderColor: C.line },
  seg: { flexDirection: 'row', borderRadius: 10, backgroundColor: '#2c2c2e', padding: 2 },
  segItem: { flex: 1, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, alignItems: 'center' },
  segOn: { backgroundColor: C.ink },
  segText: { color: C.ink, fontSize: 14, fontWeight: '600' },
  segTextOn: { color: '#000' },
  panel: { backgroundColor: C.panel, borderRadius: 18, padding: 16 },
});
