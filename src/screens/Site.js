/* The site's own front page (https://line-umpire.netlify.app/): what this is, in a few words. The site is there for
   the live link's second phone (Viewer.js, at /l/<id>); its root never shows the app's camera screens. */
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { C, Card, T, Tx } from '../ui/kit';
import { useShape } from '../ui/layout';

export default function Site() {
  const { pad } = useShape();
  return (
    <View style={[s.root, { paddingTop: pad.top, paddingBottom: pad.bottom, paddingLeft: pad.left, paddingRight: pad.right }]}>
      <View style={s.column}>
        <Image source={require('../../assets/icon.png')} style={s.icon} accessibilityIgnoresInvertColors accessible={false} />
        <Tx style={T.large} accessibilityRole="header">Line Umpire</Tx>
        <Tx style={T.sub}>An iPhone on the back fence of a tennis court calls the lines out loud.</Tx>
        <Card style={s.card}>
          <Tx style={T.head}>To follow its calls</Tx>
          <Tx style={T.sub}>Open the link the phone on the fence shows, or scan its code with your Camera. You’ll see each call as it is made, from above, and the score.</Tx>
        </Card>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, justifyContent: 'center' },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 12 },
  icon: { width: 72, height: 72, borderRadius: 16, marginBottom: 8 },
  card: { padding: 18, gap: 6, marginTop: 12 },
});
