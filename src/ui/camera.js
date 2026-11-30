/* What floats over the camera's picture: glass controls in its top corners, clear of the court (the far baseline sits
   in the middle of the picture's top, the near corners at its foot). The picture runs under the system's areas (the
   Dynamic Island, the Duo's pill); what floats over it keeps inside them (the frame's `over`, ui/stage.js). */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { RecordDot } from './icons';
import { Glass, liquidGlass } from './glass';
import { SIZE, Steps, Tx } from './kit';
import { themed, useColours, useType } from './theme';

/* Guides drawn over the picture (the level, the far baseline's marks, the court's lines): one fine line, white, with
   a faint dark edge so it reads on a bright court as on a dark one. Colour is kept for what has changed: green once
   it is right, yellow where it needs looking at. Nothing is filled in and nothing sits in a box. */
export const LINE = 1.25;
export const GUIDE = 'rgba(255, 255, 255, 0.94)';
export const HALO = 'rgba(0, 0, 0, 0.32)';
export const guideText = { color: GUIDE, fontWeight: '600', textShadowColor: 'rgba(0, 0, 0, 0.75)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 3 };

// A glass capsule with a picture and, where there is room, its name (ui/glass.js: Apple's Liquid Glass where the
// iPhone has it). Turned on, it is solid white.
export function GlassButton({ onPress, title, label, icon, disabled, showTitle = true, on }) {
  const s = useS();
  const shape = [s.capsule, !showTitle && s.round];
  const inside = (
    <>
      {icon}
      {showTitle && title ? <Tx numberOfLines={1} style={[s.glassText, on && s.onText]}>{title}</Tx> : null}
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || title}
      accessibilityState={{ disabled: !!disabled, selected: !!on }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({ opacity: disabled ? 0.5 : pressed && (on || !liquidGlass) ? 0.7 : 1 })}
    >
      {on ? <View style={[shape, s.on]}>{inside}</View> : <Glass style={shape}>{inside}</Glass>}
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

// A row across the picture's top, inside the safe areas: what is on the left, and what is on the right.
export function TopCorners({ over, left, right, fade }) {
  const s = useS();
  return (
    <View style={[s.corners, { top: over.top, left: over.left, right: over.right }, fade && s.faded]} pointerEvents={fade ? 'none' : 'box-none'}>
      <View style={s.side}>{left}</View>
      <View style={s.side}>{right}</View>
    </View>
  );
}

/* The small line over a camera step's heading: the four steps, and what the camera is doing. In the bar under the
   picture it is one line, in small capitals throughout. */
export function StepCaption({ step, name, info, bar }) {
  const T = useType();
  const s = useS();
  if (bar) {
    return (
      <View style={s.captionBar}>
        <Steps step={step} name={name} small />
        {info ? <Tx style={[T.caps, T.num, s.captionInfo]} numberOfLines={1} maxFontSizeMultiplier={1.1}>{info}</Tx> : null}
      </View>
    );
  }
  return (
    <View style={s.caption}>
      <Steps step={step} name={name} small />
      {info ? <Tx style={[T.foot, T.num]} numberOfLines={1}>{info}</Tx> : null}
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  capsule: { height: SIZE.control, borderRadius: SIZE.control / 2, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  round: { width: SIZE.control, paddingHorizontal: 0, justifyContent: 'center' },
  glassText: { color: C.ink, fontSize: 15, fontWeight: '600' },
  on: { backgroundColor: '#FFFFFF' },
  onText: { color: '#000000' },
  corners: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  side: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  faded: { opacity: 0.25 },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 2 },
  captionBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  captionInfo: { flexShrink: 1 },
}));
