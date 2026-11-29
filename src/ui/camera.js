/* What floats over the camera's picture: glass controls in its top corners, clear of the court (the far baseline sits
   in the middle of the picture's top, the near corners at its foot). */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { RecordDot } from './icons';
import { C, SIZE, Steps, T, Tx } from './kit';

/* Guides drawn over the picture (the level, the far baseline's marks, the court's lines): one fine line, white, with
   a faint dark edge so it reads on a bright court as on a dark one. Colour is kept for what has changed: green once
   it is right, yellow where it needs looking at. Nothing is filled in and nothing sits in a box. */
export const LINE = 1.25;
export const GUIDE = 'rgba(255, 255, 255, 0.94)';
export const HALO = 'rgba(0, 0, 0, 0.32)';
export const guideText = { color: GUIDE, fontWeight: '600', textShadowColor: 'rgba(0, 0, 0, 0.75)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 3 };

// A glass capsule with a picture and, where there is room, its name.
export function GlassButton({ onPress, title, label, icon, disabled, showTitle = true, on }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || title}
      accessibilityState={{ disabled: !!disabled, selected: !!on }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [s.glass, !showTitle && s.round, on && s.on, { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 }]}
    >
      {icon}
      {showTitle && title ? <Tx numberOfLines={1} style={[s.glassText, on && s.onText]}>{title}</Tx> : null}
    </Pressable>
  );
}

// Record a test clip: the same button on Aim and on Calling.
export function ClipButton({ record, recording, disabled, showTitle }) {
  // while a clip records, the time left shows here instead (App.js)
  if (recording) return null;
  return (
    <GlassButton
      title="Test Clip"
      label="Record a Test Clip"
      icon={<RecordDot size={20} />}
      showTitle={showTitle}
      disabled={disabled}
      onPress={() => record()}
    />
  );
}

// A row across the picture's top: what is on the left, and what is on the right.
export function TopCorners({ left, right, fade }) {
  return (
    <View style={[s.corners, fade && s.faded]} pointerEvents={fade ? 'none' : 'box-none'}>
      <View style={s.side}>{left}</View>
      <View style={s.side}>{right}</View>
    </View>
  );
}

// The small line at the top of a camera step's panel: the four steps, and what the camera is doing.
export function StepCaption({ step, name, info }) {
  return (
    <View style={s.caption}>
      <Steps step={step} name={name} />
      {info ? <Tx style={[T.foot, T.num]} numberOfLines={1}>{info}</Tx> : null}
    </View>
  );
}

const s = StyleSheet.create({
  glass: { height: SIZE.control, borderRadius: SIZE.control / 2, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, backgroundColor: C.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: C.edge },
  round: { width: SIZE.control, paddingHorizontal: 0, justifyContent: 'center' },
  glassText: { color: C.ink, fontSize: 15, fontWeight: '600' },
  on: { backgroundColor: C.ink },
  onText: { color: '#000' },
  corners: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  side: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  faded: { opacity: 0.25 },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 2 },
});
