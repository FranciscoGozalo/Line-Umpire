/* Step 2: aim the phone. A level from the motion sensor, a band the far baseline should sit in, and the whole picture
   in view, corners and all: the words and the button sit beside it, never over it. */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { motion, say } from '../../modules/line-umpire-camera';
import { levelFrom, levelAdvice } from '../core/guide';
import { ClipButton, StepCaption, TopCorners } from '../ui/camera';
import { Button, C, Tx } from '../ui/kit';
import { BackButton, boxStyle, StepPanel } from '../ui/layout';

const SHADE = 'rgba(0, 0, 0, 0.55)';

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
    const text = advice.ok ? 'Level. Now put the far baseline in the blue band, and the whole court in the picture.' : advice.text;
    if (text !== spoken.current.text && now - spoken.current.at > 2500) {
      spoken.current = { text, at: now };
      say(text).catch(() => {});
    }
  }, [advice.text, advice.ok, settings.voice, level]);

  const { stage } = frame;
  const roomy = stage.w >= 520;
  // the band the far baseline should sit in: across the middle of the picture, clear of the controls in its corners
  const edge = Math.max(stage.w * 0.2, roomy ? 140 : 64);
  const bandTop = map ? map.toView(0, map.imgH * 0.05).y : 0;
  const band = map ? { x: edge, y: bandTop, w: stage.w - 2 * edge, h: map.toView(0, map.imgH * 0.42).y - bandTop } : null;
  // the level: two fixed marks, and between them a line that lies along the true horizontal, drawn steeper than it
  // is so a degree can be seen
  const roll = level ? level.roll : 0;
  const cx = stage.w / 2;
  const cy = stage.h * 0.64;
  const half = Math.min(stage.w * 0.2, 150);
  const a = (-Math.max(-12, Math.min(12, roll)) * 3 * Math.PI) / 180;
  const dx = half * Math.cos(a);
  const dy = half * Math.sin(a);
  const colour = advice.ok ? C.go : C.warn;

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={boxStyle(stage)}>
        <Svg width={stage.w} height={stage.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          {band ? (
            <>
              <Rect x={band.x} y={band.y} width={band.w} height={band.h} rx={10} fill="rgba(100, 210, 255, 0.12)" stroke={SHADE} strokeWidth={4} />
              <Rect x={band.x} y={band.y} width={band.w} height={band.h} rx={10} fill="none" stroke={C.cyan} strokeWidth={2} />
              <Path d={`M${cx} ${band.y + band.h} v10`} stroke={C.cyan} strokeWidth={2} strokeLinecap="round" />
              <Path d={`M${cx} ${stage.h - 4} v-12`} stroke={SHADE} strokeWidth={5} strokeLinecap="round" />
              <Path d={`M${cx} ${stage.h - 4} v-12`} stroke="#fff" strokeWidth={2} strokeLinecap="round" />
            </>
          ) : null}
          {level && level.sideways ? (
            <>
              <Line x1={cx - half - 26} y1={cy} x2={cx - half - 6} y2={cy} stroke={SHADE} strokeWidth={6} strokeLinecap="round" />
              <Line x1={cx + half + 6} y1={cy} x2={cx + half + 26} y2={cy} stroke={SHADE} strokeWidth={6} strokeLinecap="round" />
              <Line x1={cx - dx} y1={cy - dy} x2={cx + dx} y2={cy + dy} stroke={SHADE} strokeWidth={7} strokeLinecap="round" />
              <Line x1={cx - half - 26} y1={cy} x2={cx - half - 6} y2={cy} stroke="#fff" strokeWidth={3} strokeLinecap="round" />
              <Line x1={cx + half + 6} y1={cy} x2={cx + half + 26} y2={cy} stroke="#fff" strokeWidth={3} strokeLinecap="round" />
              <Line x1={cx - dx} y1={cy - dy} x2={cx + dx} y2={cy + dy} stroke={colour} strokeWidth={3.5} strokeLinecap="round" />
              <Circle cx={cx} cy={cy} r={5} fill={colour} stroke={SHADE} strokeWidth={2} />
            </>
          ) : null}
        </Svg>
        {band ? (
          <View style={[s.bandLabel, { left: band.x + 8, top: band.y + 8 }]} pointerEvents="none">
            <Tx style={s.bandText} numberOfLines={1}>Far baseline here</Tx>
          </View>
        ) : null}
        {level && level.sideways ? (
          <View style={[s.degrees, { left: cx - 32, top: cy + 14 }]} pointerEvents="none" accessible accessibilityLabel={`${Math.abs(roll).toFixed(1)} degrees off level`}>
            <Tx style={[s.degreesText, { color: colour }]}>{`${Math.abs(roll).toFixed(1)}°`}</Tx>
          </View>
        ) : null}
        <TopCorners
          left={<BackButton glass onPress={() => go('speaker')} />}
          right={<ClipButton record={record} recording={recording} disabled={!status} showTitle={roomy} />}
        />
      </View>
      <StepPanel
        frame={frame}
        caption={<StepCaption step={2} name="Aim" info={status ? `${status.fps} fps · ${status.position === 'front' ? 'front' : 'back'}` : null} />}
        title={!status ? 'Starting the camera…' : advice.ok ? 'Level' : advice.short}
        tone={!status ? null : advice.ok ? 'good' : 'warn'}
        text={advice.ok ? 'Now put the far baseline in the blue band, with all four corners in view.' : advice.text}
      >
        <Button title={advice.ok ? 'Mark the Court' : 'Mark It Anyway'} kind={advice.ok ? 'primary' : 'secondary'} disabled={!status} onPress={() => go('mark')} />
      </StepPanel>
    </View>
  );
}

const s = StyleSheet.create({
  bandLabel: { position: 'absolute', height: 24, justifyContent: 'center', paddingHorizontal: 8, borderRadius: 8, backgroundColor: 'rgba(6, 30, 44, 0.92)' },
  bandText: { color: '#9FE3FF', fontSize: 13, fontWeight: '600' },
  degrees: { position: 'absolute', width: 64, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: 'rgba(0, 0, 0, 0.72)' },
  degreesText: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
