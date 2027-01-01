/* The tennis bag on a page (core/bag.js, studio/bag.js), in a frame of its own as wide as its place: there as soon as it has been drawn, and
   until then the frame alone. children: what lies over it. */
import React, { useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { tallOf } from '../core/bag';
import { previewScreen } from '../preview';
import { Studio } from './Studio';
import { themed, useReduceMotion } from './theme';

export function Bag({ content, still, onSewn, label, style, children }) {
  const s = useS();
  const reduce = useReduceMotion();
  const come = useRef(new Animated.Value(0)).current;
  const drawn = () => { if (reduce || previewScreen) come.setValue(1); else Animated.timing(come, { toValue: 1, duration: 320, useNativeDriver: true }).start(); };
  return (
    <View style={[s.cast, style]}>
      <View style={[s.frame, { aspectRatio: 1 / tallOf(content) }]} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: come }]}><Studio content={content} still={still || reduce} onDrawn={drawn} onSewn={onSewn} style={s.view} /></Animated.View>
        {children}
      </View>
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  cast: { borderRadius: 28, ...(C.dark ? null : { boxShadow: '0 8px 22px rgba(20, 55, 39, 0.16)' }) },
  frame: { borderRadius: 28, overflow: 'hidden', backgroundColor: C.fill },
  view: { flex: 1 },
}));
