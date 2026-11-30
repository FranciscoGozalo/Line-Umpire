/* Asking before something is deleted, where there is no iOS to ask (the browser preview): the app draws an action
   sheet like iOS's own (ask.ios.js, which is what an iPhone shows), so the question can be seen and answered. Over a
   dimmed screen, at its foot inside the safe areas: the title and a sentence saying what happens, the red button that
   does it, and Cancel apart under them; touching the dimmed screen is Cancel, as it is on iPhone.

     const [ask, sheet] = useAsk();
     ask({ title, message, confirm, onConfirm, onCancel });
     ... and {sheet} last over the screen, so it lies over everything. */
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C, SIZE, Tx } from './kit';
import { useShape } from './layout';

// iOS's own blue for Cancel, as its action sheet has it with the system's tint
const CANCEL = '#0A84FF';
// as wide as iOS's sheet on an iPhone upright, and no wider where the screen is
const WIDEST = 400;

export function useAsk() {
  const [q, setQ] = useState(null);
  // one question at a time
  const ask = useCallback((next) => setQ((now) => now || next), []);
  const answer = (yes) => {
    setQ(null);
    const then = q && (yes ? q.onConfirm : q.onCancel);
    if (then) then();
  };
  return [ask, q ? <Sheet q={q} onAnswer={answer} /> : null];
}

function Sheet({ q, onAnswer }) {
  const { w, inset } = useShape();
  const width = Math.min(WIDEST, w - (inset.left || 0) - (inset.right || 0) - 16);
  return (
    <View
      style={[StyleSheet.absoluteFill, s.over, { paddingBottom: Math.max(inset.bottom || 0, 8), paddingLeft: inset.left || 0, paddingRight: inset.right || 0 }]}
      accessibilityViewIsModal
    >
      <Pressable style={[StyleSheet.absoluteFill, s.dim]} accessible={false} importantForAccessibility="no" onPress={() => onAnswer(false)} />
      <View style={[s.sheet, { width }]}>
        <View style={s.group}>
          <View style={s.head}>
            <Tx style={s.title} accessibilityRole="header">{q.title}</Tx>
            {q.message ? <Tx style={s.message}>{q.message}</Tx> : null}
          </View>
          <View style={s.rule} />
          <Pressable accessibilityRole="button" accessibilityLabel={q.confirm} onPress={() => onAnswer(true)} style={({ pressed }) => [s.option, pressed && s.pressed]}>
            <Tx style={[s.optionText, s.destructive]} numberOfLines={1}>{q.confirm}</Tx>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={() => onAnswer(false)} style={({ pressed }) => [s.group, s.option, pressed && s.pressed]}>
          <Tx style={[s.optionText, s.cancel]} numberOfLines={1}>Cancel</Tx>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  over: { justifyContent: 'flex-end', alignItems: 'center' },
  dim: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: { gap: 8 },
  group: { backgroundColor: C.raised, borderRadius: SIZE.radius, overflow: 'hidden' },
  head: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, gap: 4, alignItems: 'center' },
  title: { color: C.dim, fontSize: 13, lineHeight: 18, fontWeight: '600', textAlign: 'center' },
  message: { color: C.dim, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: C.edge },
  option: { height: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  optionText: { fontSize: 18, lineHeight: 23 },
  destructive: { color: C.stop },
  cancel: { color: CANCEL, fontWeight: '600' },
  pressed: { backgroundColor: C.chosen },
});
