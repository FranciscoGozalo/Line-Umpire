/* Step 2: aim the phone. A level from the motion sensor, a band the far baseline should sit in, and the whole picture
   in view, corners and all: the words and the button sit under it or beside it, never over it. */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { motion, say } from '../../modules/line-umpire-camera';
import { levelFrom, levelAdvice } from '../core/guide';
import { ClipButton, GUIDE, guideText, HALO, LINE, StepCaption, TopCorners } from '../ui/camera';
import { Button, C, Tx } from '../ui/kit';
import { BackButton, boxStyle, StepPanel } from '../ui/layout';


export default function Aim({ go, settings, map, frame, status, record, recording }) {
  const [level, setLevel] = useState(null);
  const spoken = useRef({ text: '', at: 0 });
  const cam = settings.camera === 'front' ? 'front' : 'back';

  useEffect(() => {
    const id = setInterval(() => {
      try { setLevel(levelFrom(motion(), cam)); } catch (e) { /* no sensor */ }
    }, 100);
    return () => clearInterval(id);
  }, [cam]);

  const advice = levelAdvice(level);
  useEffect(() => {
    if (!settings.voice || !level) return;
    const now = Date.now();
    const text = advice.ok ? 'Level. Now put the far baseline between the corner marks, and the whole court in the picture.' : advice.text;
    if (text !== spoken.current.text && now - spoken.current.at > 2500) {
      spoken.current = { text, at: now };
      say(text).catch(() => {});
    }
  }, [advice.text, advice.ok, settings.voice, level]);

  const { stage, over } = frame;
  // Test Clip has its name where the picture has the width for it between the safe areas
  const roomy = stage.w - over.left - over.right >= 560;
  // the band the far baseline should sit in: across the middle of the picture, clear of the controls in its corners,
  // which keep inside the safe areas: the way back on the left; on the right Test Clip or, while a clip records, the
  // time left, which is the wider of the two
  const edge = Math.min(stage.w * 0.4, Math.max(stage.w * 0.2, over.left + 56, over.right + (roomy ? 132 : 88)));
  const bandTop = map ? map.toView(0, map.imgH * 0.05).y : 0;
  const band = map ? { x: edge, y: bandTop, w: stage.w - 2 * edge, h: map.toView(0, map.imgH * 0.42).y - bandTop } : null;
  // the level: two fixed marks, and between them a line that lies along the true horizontal, drawn steeper than it
  // is so a degree can be seen
  const roll = level ? level.roll : 0;
  const cx = stage.w / 2;
  const cy = stage.h * 0.64;
  // (its readout, at its right end, keeps inside the safe areas too)
  const half = Math.max(40, Math.min(stage.w * 0.2, 150, stage.w / 2 - Math.max(over.left, over.right) - 70));
  const a = (-Math.max(-12, Math.min(12, roll)) * 3 * Math.PI) / 180;
  const dx = half * Math.cos(a);
  const dy = half * Math.sin(a);
  // the line that tilts is yellow until it is level, then everything is green; the fixed marks stay white till then
  const colour = advice.ok ? C.go : C.warn;
  const fixed = advice.ok ? C.go : GUIDE;
  // the band's four corners, drawn as a viewfinder's: thin arms, nothing filled in
  const arm = band ? Math.min(18, band.h * 0.22) : 0;
  const corners = band
    ? `M${band.x} ${band.y + arm}V${band.y}h${arm}M${band.x + band.w - arm} ${band.y}h${arm}v${arm}`
      + `M${band.x + band.w} ${band.y + band.h - arm}v${arm}h${-arm}M${band.x + arm} ${band.y + band.h}h${-arm}v${-arm}`
    : '';

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={boxStyle(stage)}>
        <Svg width={stage.w} height={stage.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          {band ? (
            <>
              <Path d={corners} stroke={HALO} strokeWidth={LINE + 2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <Path d={corners} stroke={GUIDE} strokeWidth={LINE} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <Path d={`M${cx} ${stage.h - 4} v-8`} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
              <Path d={`M${cx} ${stage.h - 4} v-8`} stroke={GUIDE} strokeWidth={LINE} strokeLinecap="round" />
            </>
          ) : null}
          {level && level.sideways ? (
            <>
              <Line x1={cx - half - 30} y1={cy} x2={cx - half - 8} y2={cy} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
              <Line x1={cx + half + 8} y1={cy} x2={cx + half + 30} y2={cy} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
              <Line x1={cx - dx} y1={cy - dy} x2={cx + dx} y2={cy + dy} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
              <Line x1={cx - half - 30} y1={cy} x2={cx - half - 8} y2={cy} stroke={fixed} strokeWidth={LINE} strokeLinecap="round" />
              <Line x1={cx + half + 8} y1={cy} x2={cx + half + 30} y2={cy} stroke={fixed} strokeWidth={LINE} strokeLinecap="round" />
              <Line x1={cx - dx} y1={cy - dy} x2={cx + dx} y2={cy + dy} stroke={colour} strokeWidth={LINE} strokeLinecap="round" />
            </>
          ) : null}
        </Svg>
        {band ? (
          <View style={[s.bandLabel, { left: band.x + 10, top: Math.max(band.y + 8, over.top) }]} pointerEvents="none">
            <Tx style={[guideText, s.bandText]} numberOfLines={1}>Far baseline</Tx>
          </View>
        ) : null}
        {level && level.sideways ? (
          <View style={[s.degrees, { left: cx + half + 38, top: cy - 9 }]} pointerEvents="none" accessible accessibilityLabel={`${Math.abs(roll).toFixed(1)} degrees off level`}>
            <Tx style={[guideText, s.degreesText, { color: colour }]}>{`${Math.abs(roll).toFixed(1)}°`}</Tx>
          </View>
        ) : null}
        <TopCorners
          over={over}
          left={<BackButton glass onPress={() => go('speaker')} />}
          right={<ClipButton record={record} recording={recording} disabled={!status} showTitle={roomy} />}
        />
      </View>
      <StepPanel
        frame={frame}
        caption={<StepCaption step={2} name="Aim" bar={frame.bar} info={!status ? null : frame.bar ? `${status.fps} fps` : `${status.fps} fps · ${status.position === 'front' ? 'front' : 'back'}`} />}
        title={!status ? 'Starting the camera…' : advice.ok ? 'Level' : advice.short}
        tone={!status ? null : advice.ok ? 'good' : 'warn'}
        text={advice.ok ? 'Now put the far baseline between the corner marks, with all four corners of the court in view.' : advice.text}
        brief={advice.ok ? 'Put the far baseline between the marks, all four corners in view.' : null}
      >
        <Button title={advice.ok ? 'Mark the Court' : 'Mark It Anyway'} kind={advice.ok ? 'primary' : 'secondary'} disabled={!status} onPress={() => go('mark')} />
      </StepPanel>
    </View>
  );
}

const s = StyleSheet.create({
  bandLabel: { position: 'absolute', height: 16, justifyContent: 'center' },
  bandText: { fontSize: 11, letterSpacing: 0.9, textTransform: 'uppercase' },
  degrees: { position: 'absolute', width: 64, height: 18, justifyContent: 'center' },
  degreesText: { fontSize: 13, fontVariant: ['tabular-nums'] },
});
