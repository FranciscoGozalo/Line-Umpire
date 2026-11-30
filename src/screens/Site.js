/* The site's own front page (https://line-umpire.netlify.app/): what this is, in a few words, as The Tennis Broker's
   site has it: the app's ground, its icon and name, the one-line promise, and how to follow a phone's calls. The site
   is there for the live link's second phone (Viewer.js, at /l/<id>); its root never shows the app's camera screens.
   Light or dark as the phone reading it is. */
import React, { useEffect } from 'react';
import { Image, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { F, FeatureCard } from '../ui/feature';
import { Echo, Ground } from '../ui/ground';
import { QrIcon } from '../ui/icons';
import { Tx } from '../ui/kit';
import { useShape } from '../ui/layout';
import { BRAND, themed, useType } from '../ui/theme';

export default function Site() {
  const T = useType();
  const s = useS();
  const { pad, w, h } = useShape();
  // wide and low (a phone on its side): the name and the promise beside the way to follow, so both are in view
  const wide = w > h && w >= 700;
  // in Safari, the tab says what it is
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.title = 'Line Umpire';
  }, []);
  return (
    <View style={s.root}>
      <Ground width={w} />
      <Echo width={w} />
      <ScrollView
        contentContainerStyle={[s.scroll, { minHeight: h, paddingTop: pad.top + 32, paddingBottom: pad.bottom + 32, paddingLeft: pad.left, paddingRight: pad.right }]}
      >
        <View style={wide ? s.across : s.column}>
          <View style={[s.top, wide && s.topWide]}>
            <Image source={require('../../assets/icon.png')} style={s.icon} accessibilityIgnoresInvertColors accessible={false} />
            <Tx style={[T.large, s.name]} accessibilityRole="header">Line Umpire</Tx>
            <Tx style={s.promise}>An iPhone on the back fence of a tennis court calls the lines out loud.</Tx>
          </View>
          <FeatureCard style={[s.card, wide && s.cardWide]}>
            <View style={s.badge}>
              <QrIcon size={24} color={BRAND.limeInk} />
            </View>
            <View style={s.cardWords}>
              <Tx style={F.title} accessibilityRole="header">To follow its calls</Tx>
              <Tx style={F.line}>Open the link the phone on the fence shows, or scan its code with your Camera. You’ll see each call as it is made, from above, and the score.</Tx>
            </View>
          </FeatureCard>
        </View>
      </ScrollView>
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { justifyContent: 'center' },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 28 },
  across: { width: '100%', maxWidth: 900, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 36 },
  topWide: { flex: 1 },
  cardWide: { flex: 1 },
  top: { alignItems: 'center', gap: 10 },
  icon: { width: 96, height: 96, borderRadius: 22, marginBottom: 10, boxShadow: C.dark ? '0 0 0 1px rgba(255, 255, 255, 0.10)' : '0 14px 30px -12px rgba(23, 58, 42, 0.45)' },
  name: { textAlign: 'center' },
  promise: { color: C.dim, fontSize: 20, lineHeight: 27, textAlign: 'center', maxWidth: 400 },
  card: { padding: 22, gap: 16, flexDirection: 'row', alignItems: 'flex-start' },
  badge: { width: 44, height: 44, borderRadius: 22, backgroundColor: BRAND.lime, alignItems: 'center', justifyContent: 'center' },
  cardWords: { flex: 1, gap: 6 },
}));
