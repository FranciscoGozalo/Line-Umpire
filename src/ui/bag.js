/* The tennis bag on a page (core/bag.js, studio/bag.js), in a frame of its own as wide as its place: small and soft at once, as Photos shows a
   picture that is on its way, and the photograph over that as soon as it has been drawn. children: what lies over it. */
import React, { useRef } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { behind, softOf, tallOf } from '../core/bag';
import { previewScreen } from '../preview';
import soft from '../studio/soft';
import { Studio } from './Studio';
import { themed, useReduceMotion } from './theme';

const part = (n) => `${n * 100}%`;
// inside: that much within its frame, where the frame has an edge. iOS lets a picture under what is drawn show through an edge (Francisco, 2 January 2027: a
// light line round a patch's video, in dark mode)
export function Soft({ content, inside = 0 }) {
  const at = behind(content);
  return (
    <View style={{ position: 'absolute', top: inside, left: inside, right: inside, bottom: inside, overflow: 'hidden', pointerEvents: 'none' }}>
      <Image
        source={{ uri: `data:image/webp;base64,${soft[softOf(content.look)] || soft.lime}` }}
        accessible={false}
        fadeDuration={0}
        resizeMode="stretch"
        style={{ position: 'absolute', left: part(at.left), top: part(at.top), width: part(at.width), height: part(at.height) }}
      />
    </View>
  );
}

export function Bag({ content, still, onSewn, label, style, children }) {
  const s = useS();
  const reduce = useReduceMotion();
  const come = useRef(new Animated.Value(0)).current;
  const drawn = () => { if (reduce || previewScreen) come.setValue(1); else Animated.timing(come, { toValue: 1, duration: 320, useNativeDriver: true }).start(); };
  return (
    <View style={[s.cast, style]}>
      <View style={[s.frame, { aspectRatio: 1 / tallOf(content) }]} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}>
        <Soft content={content} />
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
