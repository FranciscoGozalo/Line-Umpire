/* A few words asked for, where there is no iOS to ask (the browser preview): the app draws a box like iOS's own (prompt.ios.js, which is
   what an iPhone shows).

     const [prompt, box, tell] = usePrompt();
     prompt({ title, message, value, confirm, onConfirm(text) });   tell({ title, message });   ... and {box}, anywhere on the page: it
     lies over the whole screen */
import React, { useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Tx } from './kit';
import { themed } from './theme';

export function usePrompt() {
  const [q, setQ] = useState(null);
  const prompt = useCallback((next) => setQ({ ...next, text: next.value || '' }), []);
  const tell = useCallback((next) => setQ({ ...next, confirm: 'OK' }), []);
  return [prompt, q ? <Modal visible transparent onRequestClose={() => setQ(null)}><Box q={q} setQ={setQ} /></Modal> : null, tell];
}

function Box({ q, setQ }) {
  const s = useS();
  const done = () => { setQ(null); if (q.onConfirm) q.onConfirm(q.text); };
  const button = (words, onPress, strong) => <Pressable accessibilityRole="button" accessibilityLabel={words} onPress={onPress} style={({ pressed }) => [s.button, pressed && s.pressed]}><Tx style={[s.words, strong && s.strong]}>{words}</Tx></Pressable>;
  return (
    <View style={[StyleSheet.absoluteFill, s.over]} accessibilityViewIsModal>
      <View style={s.box}>
        <View style={s.head}>
          <Tx style={s.title} accessibilityRole="header">{q.title}</Tx>
          {q.message ? <Tx style={s.message}>{q.message}</Tx> : null}
          {q.onConfirm ? <TextInput autoFocus value={q.text} onChangeText={(text) => setQ({ ...q, text })} onSubmitEditing={done} accessibilityLabel={q.title} style={s.field} /> : null}
        </View>
        <View style={s.foot}>{q.onConfirm ? button('Cancel', () => setQ(null)) : null}{button(q.confirm, done, true)}</View>
      </View>
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  over: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0, 0, 0, 0.34)' },
  box: { width: 280, borderRadius: 26, overflow: 'hidden', backgroundColor: C.dark ? '#262B29' : 'rgba(255, 255, 255, 0.98)' },
  head: { padding: 20, gap: 6 },
  title: { color: C.ink, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  message: { color: C.soft, fontSize: 14, lineHeight: 19 },
  field: { color: C.ink, fontSize: 16, height: 40, marginTop: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.dark ? '#141917' : '#EEF0EA', outlineStyle: 'none' },
  foot: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 14 },
  button: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.dark ? '#323836' : '#E9ECE6' },
  words: { color: C.ink, fontSize: 16 },
  strong: { fontWeight: '600' },
  pressed: { opacity: 0.6 },
}));
