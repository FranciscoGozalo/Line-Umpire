/* Asking before something is deleted, where there is no iOS to ask (the browser preview): the app draws an action
   sheet like iOS's own (ask.ios.js, which is what an iPhone shows), so the question can be seen and answered. Over a
   dimmed screen, at its foot inside the safe areas: the title and a sentence saying what happens, the red button that
   does it, and Cancel apart under them; touching the dimmed screen is Cancel, as it is on iPhone.

     const [ask, sheet] = useAsk();
     ask({ title, message, confirm, onConfirm, also: [{ words, onPress }], onCancel });
     ... and {sheet} last over the screen, so it lies over everything. */
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { oneLine, Tx } from './kit';
import { useShape } from './page';
import { themed } from './theme';
// as wide as iOS's sheet on an iPhone upright, and no wider where the screen is
const WIDEST = 400;

export function useAsk() {
  const [q, setQ] = useState(null);
  // one question at a time
  const ask = useCallback((next) => setQ((now) => now || next), []);
  const answer = (yes) => {
    setQ(null);
    const then = q && (typeof yes === 'number' ? q.also[yes].onPress : yes ? q.onConfirm : q.onCancel);
    if (then) then();
  };
  return [ask, q ? <Sheet q={q} onAnswer={answer} /> : null];
}

function Sheet({ q, onAnswer }) {
  const s = useS();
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
            <Tx style={[s.optionText, s.destructive]} {...oneLine(0.6)}>{q.confirm}</Tx>
          </Pressable>
          {(q.also || []).map(({ words }, i) => (
            <React.Fragment key={words}>
              <View style={s.rule} />
              <Pressable accessibilityRole="button" accessibilityLabel={words} onPress={() => onAnswer(i)} style={({ pressed }) => [s.option, pressed && s.pressed]}>
                <Tx style={[s.optionText, s.plain]} {...oneLine(0.6)}>{words}</Tx>
              </Pressable>
            </React.Fragment>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={() => onAnswer(false)} style={({ pressed }) => [s.group, s.option, pressed && s.pressed]}>
          <Tx style={[s.optionText, s.cancel]} numberOfLines={1}>Cancel</Tx>
        </Pressable>
      </View>
    </View>
  );
}

// as iOS draws its own in light and dark: the system's red for what deletes, its blue for Cancel
const useS = themed((C) => StyleSheet.create({
  over: { justifyContent: 'flex-end', alignItems: 'center' },
  dim: { backgroundColor: 'rgba(0, 0, 0, 0.34)' },
  sheet: { gap: 8 },
  group: { backgroundColor: C.dark ? '#262B29' : 'rgba(255, 255, 255, 0.97)', borderRadius: 14, overflow: 'hidden' },
  head: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, gap: 4, alignItems: 'center' },
  title: { color: C.soft, fontSize: 13, lineHeight: 18, fontWeight: '600', textAlign: 'center' },
  message: { color: C.soft, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: C.line },
  option: { height: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  optionText: { fontSize: 18, lineHeight: 23 },
  destructive: { color: C.dark ? '#FF453A' : '#FF3B30' },
  plain: { color: C.dark ? '#0A84FF' : '#007AFF' },
  cancel: { color: C.dark ? '#0A84FF' : '#007AFF', fontWeight: '600' },
  pressed: { backgroundColor: C.dark ? '#323836' : '#E9ECE6' },
}));
