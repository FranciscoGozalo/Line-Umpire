/* What a reel stands on, to choose from (core/photographs.js): the photographs as they are, small, in one row to slide along, the one
   chosen ringed as a colour is (ui/colours.js); first the reel's own ground, in its colours. onChange(id) */
import React, { useRef } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BACKGROUNDS, PLAIN } from '../core/photographs';
import photographs from '../studio/photographs';
import { useColours } from './theme';

const TILE = { width: 63, height: 112 }; // a reel's shape
const GAP = 14;
const EDGE = 16;
const sources = {};
const sourceOf = (id) => (sources[id] = sources[id] || { uri: `data:image/jpeg;base64,${photographs[id]}` });

function Ground({ look }) {
  const [top, foot] = look.lights;
  return (
    <Svg width={TILE.width} height={TILE.height} viewBox="0 0 1080 1920" preserveAspectRatio="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <RadialGradient id="top" gradientUnits="userSpaceOnUse" cx={1060} cy={-120} r={900}><Stop offset={0} stopColor={`rgb(${top[0]})`} stopOpacity={top[1]} /><Stop offset={1} stopColor={`rgb(${top[0]})`} stopOpacity={0} /></RadialGradient>
        <RadialGradient id="foot" gradientUnits="userSpaceOnUse" cx={20} cy={2060} r={980}><Stop offset={0} stopColor={`rgb(${foot[0]})`} stopOpacity={foot[1]} /><Stop offset={1} stopColor={`rgb(${foot[0]})`} stopOpacity={0} /></RadialGradient>
      </Defs>
      <Rect width={1080} height={1920} fill={look.flat} />
      <Rect width={1080} height={1920} fill="url(#top)" />
      <Rect width={1080} height={1920} fill="url(#foot)" />
    </Svg>
  );
}

export function Backgrounds({ value, look, onChange }) {
  const C = useColours();
  // as the page opens, the one chosen is in view, with the one before it
  const row = useRef(null);
  const from = useRef(Math.max(0, BACKGROUNDS.findIndex((b) => b.id === value) - 1) * (TILE.width + GAP));
  const there = () => { if (from.current && row.current) row.current.scrollTo({ x: from.current, animated: false }); from.current = 0; };
  return (
    <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={there} contentContainerStyle={s.row} accessibilityRole="radiogroup">
      {BACKGROUNDS.map((b) => (
        <Pressable key={b.id} onPress={() => onChange(b.id)} accessibilityRole="radio" accessibilityLabel={b.name} accessibilityState={{ checked: b.id === value, selected: b.id === value }} style={({ pressed }) => (pressed ? s.pressed : null)}>
          <View style={s.tile}>{b.id === PLAIN.id ? <Ground look={look} /> : <Image source={sourceOf(b.id)} style={TILE} resizeMode="cover" fadeDuration={0} accessible={false} />}</View>
          {b.id === value ? <View style={[s.ring, { borderColor: C.you }]} /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { gap: GAP, paddingHorizontal: EDGE, paddingVertical: EDGE },
  tile: { ...TILE, borderRadius: 12, overflow: 'hidden', backgroundColor: '#0F1512' },
  ring: { position: 'absolute', top: -5, left: -5, right: -5, bottom: -5, borderRadius: 17, borderWidth: 2.5, pointerEvents: 'none' },
  pressed: { opacity: 0.6 },
});
