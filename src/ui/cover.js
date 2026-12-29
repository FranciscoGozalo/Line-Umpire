/* A report's cover, to be looked at while its choices are made (core/report.js coverOf): the page itself, as wide as its frame, in a
   web view that is only a picture here. It is never scrolled, zoomed or touched, and VoiceOver hears one thing, what it is.
   (cover.web.js: the same page in a frame.) */
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';

const SETTLES = 140; // a colour slid along is drawn once, where it stops

export function Cover({ html, label, style }) {
  // the first is drawn at once; one that takes its place, a moment after the last change
  const [shown, setShown] = useState(html);
  useEffect(() => {
    if (html === shown) return undefined;
    const soon = setTimeout(() => setShown(html), SETTLES);
    return () => clearTimeout(soon);
  }, [html]);
  const source = useMemo(() => ({ html: shown }), [shown]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[style, { pointerEvents: 'none' }]}>
      <WebView
        source={source}
        originWhitelist={['*']}
        javaScriptEnabled={false}
        scrollEnabled={false}
        bounces={false}
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flex: 1, backgroundColor: 'transparent' }}
      />
    </View>
  );
}
