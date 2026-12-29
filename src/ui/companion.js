/* The Tennis Broker at the foot of Settings, as Umpire's social companion (Francisco, 29 December 2026: "Present the "social companion"
   the tennis broker at the bottom of the app as in from the same creator"): the website's card (web/pages/first.html), in the app's own
   green. The whole of it is one button, to its page on the App Store. */
import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { BROKER } from '../core/brand';
import { Card } from './card';
import { Section, Tx } from './kit';
import { useColours, useType } from './theme';

// its icon, as The Tennis Broker draws it
const Mark = () => (
  <Svg width={44} height={44} viewBox="0 0 512 512">
    <Rect width={512} height={512} rx={112} fill="#D7F24A" />
    <G transform="translate(56 56) scale(4)" fill="none" stroke="#0F1512" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <Path d="M94 50 85.6 24.1 63.6 8.2H36.4L14.4 24.1 6 50 14.4 75.9 36.4 91.8H63.6L85.6 75.9Z" />
      <Path d="M53 8.2V24L27 54H7.3M47 91.8V76L73 46H92.7" />
    </G>
  </Svg>
);
function Words() {
  const C = useColours();
  const T = useType();
  return (
    <>
      <View style={s.name}><Mark /><Tx style={[T.head, s.shrinks]}>{BROKER.name}</Tx></View>
      <Tx style={[T.name, s.title]}>Meet Umpire’s social companion.</Tx>
      <Tx style={[T.soft, s.say, { color: C.ink }]}>Umpire looks after a match. The Tennis Broker looks after the whole session: who’s playing, fair pairings on every court, the round clock and the scores.</Tx>
      <View style={[s.see, { backgroundColor: C.lime }]}><Tx style={{ color: C.onLime, fontSize: 15, fontWeight: '600', letterSpacing: -0.1 }}>See on the App Store</Tx></View>
    </>
  );
}
export const Companion = () => (
  <Section title="More from the Developer">
    <Card onPress={() => Linking.openURL(BROKER.store).catch(() => {})} label={`${BROKER.name}, Umpire’s social companion`} hint="Opens its page on the App Store."><Words /></Card>
  </Section>
);

const s = StyleSheet.create({
  name: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shrinks: { flexShrink: 1 },
  title: { marginTop: 16 },
  say: { marginTop: 8, opacity: 0.86 },
  see: { alignSelf: 'flex-start', minHeight: 40, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 9, justifyContent: 'center', marginTop: 16 },
});
