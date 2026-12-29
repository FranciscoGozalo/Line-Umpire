/* A reel's colours to choose from (core/looks.js), as circles, the one chosen ringed, in as few rows as they fit on; and for Any
   Colour the hues under them, to slide along. onChange({ colour, hue }) */
import React, { useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { anyColour, COLOURS } from '../core/looks';
import { SIDE } from './kit';
import { useHold, Wide } from './page';
import { Ring } from './ring';
import { useColours } from './theme';
import { tick } from './touch';
import { Unfold } from './unfold';

const DOT = 30;
const CELL = 44; // to press, with room for the ring
const HUES = Array.from({ length: 25 }, (_, i) => i * 15);
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

function Face({ of }) {
  const r = DOT / 2;
  if (of.hex) return <View style={{ width: DOT, height: DOT, borderRadius: r, backgroundColor: of.hex }} />;
  if (of.stripes) {
    const h = DOT / of.stripes.length;
    return (
      <Svg width={DOT} height={DOT} {...hidden}>
        <Defs><ClipPath id="pride"><Circle cx={r} cy={r} r={r} /></ClipPath></Defs>
        <G clipPath="url(#pride)">{of.stripes.map((c, i) => <Rect key={c} x={0} y={i * h} width={DOT} height={h + 0.5} fill={c} />)}</G>
      </Svg>
    );
  }
  // every hue, as a wheel
  const at = (deg) => `${r + r * Math.sin((deg * Math.PI) / 180)} ${r - r * Math.cos((deg * Math.PI) / 180)}`;
  return <Svg width={DOT} height={DOT} {...hidden}>{HUES.slice(1).map((h) => <Path key={h} d={`M${r} ${r}L${at(h - 15)}A${r} ${r} 0 0 1 ${at(h)}Z`} fill={anyColour(h)} stroke={anyColour(h)} strokeWidth={0.5} />)}</Svg>;
}

export function Colours({ colour, hue, onChange }) {
  const C = useColours();
  return (
    <View style={s.box}>
      <Wide>
        {(w) => {
          const rows = Math.ceil(COLOURS.length / Math.floor(w / CELL));
          const across = Math.ceil(COLOURS.length / rows);
          return Array.from({ length: rows }, (_, n) => (
            <View key={n} style={s.row} accessibilityRole="radiogroup">
              {COLOURS.slice(n * across, (n + 1) * across).map((c) => (
                <Pressable key={c.id} onPress={() => { if (c.id !== colour) tick(); onChange({ colour: c.id }); }} accessibilityRole="radio" accessibilityLabel={c.name} accessibilityState={{ checked: c.id === colour, selected: c.id === colour }} style={({ pressed }) => [s.cell, { opacity: pressed ? 0.6 : 1 }]}>
                  <Face of={c} />
                  <Ring on={c.id === colour} style={s.ring} />
                </Pressable>
              ))}
              {/* a last row that is short keeps to the columns of those over it */}
              {n && n === rows - 1 ? Array.from({ length: rows * across - COLOURS.length }, (_, i) => <View key={i} style={s.cell} />) : null}
            </View>
          ));
        }}
      </Wide>
      <Unfold open={colour === 'any'}><Wide style={s.hues}>{(w) => <Hues w={w} hue={hue} onChange={(to) => onChange({ colour: 'any', hue: to })} />}</Wide></Unfold>
    </View>
  );
}

const NAMES = ['Pink', 'Coral', 'Orange', 'Yellow', 'Lime', 'Green', 'Turquoise', 'Cyan', 'Blue', 'Violet', 'Purple', 'Magenta'];
function Hues({ w, hue, onChange }) {
  const C = useColours();
  const hold = useHold();
  const now = useRef({});
  now.current = { hold, onChange, hue, w };
  const pan = useRef(null);
  if (!pan.current) {
    let from = 0;
    // by threes, so that the reel is drawn again only where the eye would tell
    const to = (x) => {
      const next = Math.round((Math.min(1, Math.max(0, (x - 14) / (now.current.w - 28))) * 357) / 3) * 3;
      if (next !== now.current.hue) now.current.onChange(next);
    };
    const end = () => now.current.hold(false);
    pan.current = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: (_, g) => Math.abs(g.dx) < 8,
      onPanResponderGrant: (e) => { from = e.nativeEvent.locationX; to(from); },
      onPanResponderMove: (_, g) => { if (Math.abs(g.dx) > 8) now.current.hold(true); to(from + g.dx); },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }
  const step = (by) => onChange(Math.min(357, Math.max(0, hue + by)));
  return (
    <View
      {...pan.current.panHandlers}
      style={s.slide}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Colour"
      accessibilityValue={{ text: NAMES[Math.round(hue / 30) % 12] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 15 : -15)}
    >
      <Svg width={w} height={14} style={{ pointerEvents: 'none' }} {...hidden}>
        <Defs><LinearGradient id="hues" x1={0} y1={0} x2={1} y2={0}>{HUES.map((h, i) => <Stop key={h} offset={i / 24} stopColor={anyColour(h)} />)}</LinearGradient></Defs>
        <Rect x={0} y={0} width={w} height={14} rx={7} fill="url(#hues)" />
      </Svg>
      <View style={[s.thumb, { left: ((w - 28) * hue) / 357, borderColor: C.dark ? '#FFFFFF' : C.bg, backgroundColor: anyColour(hue) }]} />
    </View>
  );
}

const s = StyleSheet.create({
  box: { paddingVertical: 8, paddingHorizontal: SIDE - 7 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { width: CELL, height: CELL, alignItems: 'center', justifyContent: 'center' },
  ring: { width: DOT + 10, height: DOT + 10, borderRadius: DOT },
  hues: { marginHorizontal: 7, minHeight: 44 },
  slide: { height: 44, justifyContent: 'center' },
  thumb: { position: 'absolute', width: 28, height: 28, borderRadius: 14, borderWidth: 3, pointerEvents: 'none', boxShadow: '0px 1px 4px rgba(0, 0, 0, 0.35)' },
});
