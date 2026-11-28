import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { motion, say } from '../../modules/line-umpire-camera';
import { levelFrom, levelAdvice } from '../core/guide';
import { Button, C, Panel, T } from '../ui/kit';

export default function Aim({ go, settings, map, layout, status, record, recording }) {
  const inset = useSafeAreaInsets();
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

  // the band the far baseline should sit in, and the middle of the picture
  const band = map ? [map.toView(0, map.imgH * 0.05).y, map.toView(0, map.imgH * 0.42).y] : null;
  const roll = level ? level.roll : 0;
  const cx = layout.w / 2;
  const cy = layout.h / 2;
  const half = Math.min(layout.w, layout.h) * 0.45;
  const a = (-roll * Math.PI) / 180;

  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width={layout.w} height={layout.h} style={StyleSheet.absoluteFill} pointerEvents="none">
        {band && map ? <Rect x={map.ox} y={band[0]} width={map.imgW * map.s} height={band[1] - band[0]} fill="rgba(100,210,255,0.13)" stroke="rgba(100,210,255,0.7)" strokeDasharray="6 6" /> : null}
        {map ? <Line x1={cx} y1={map.oy} x2={cx} y2={map.oy + map.imgH * map.s} stroke="rgba(255,255,255,0.35)" strokeDasharray="4 6" /> : null}
        <Line x1={cx - half} y1={cy} x2={cx + half} y2={cy} stroke="rgba(255,255,255,0.45)" strokeWidth={1.5} strokeDasharray="10 8" />
        <Line
          x1={cx - half * Math.cos(a)} y1={cy - half * Math.sin(a)} x2={cx + half * Math.cos(a)} y2={cy + half * Math.sin(a)}
          stroke={advice.ok ? C.go : C.warn} strokeWidth={3}
        />
      </Svg>
      {band ? <Text style={[s.bandLabel, { top: band[0] + 6, left: (map ? map.ox : 0) + inset.left + 12 }]}>far baseline goes in this band</Text> : null}
      <View style={[s.top, { paddingLeft: inset.left + 16, paddingRight: inset.right + 16 }]}>
        <Button title="Back" kind="ghost" small onPress={() => go('speaker')} />
        <Text style={s.step}>Step 2 of 4 · Aim</Text>
        <Text style={s.fps}>{status ? `${status.fps} fps · ${status.position === 'front' ? 'front camera' : 'back camera'}` : 'Starting the camera…'}</Text>
      </View>
      <View style={[s.bottom, { paddingLeft: inset.left + 16, paddingRight: inset.right + 16 }]}>
        <Panel style={s.panel}>
          <Text style={[T.h2, { color: advice.ok ? C.go : C.warn }]}>{advice.ok ? 'Level' : advice.short}</Text>
          <Text style={T.dim}>
            {advice.ok
              ? 'Tilt and turn the mount until the far baseline sits in the blue band and you can see all four corners of the court. Stand to one side so you are not in the way.'
              : advice.text}
          </Text>
          <View style={s.row}>
            <Button title={recording ? 'Recording…' : 'Record a test clip'} kind="ghost" small disabled={!!recording || !status} onPress={() => record(30)} />
            <View style={{ flex: 1 }} />
            <Button title={advice.ok ? 'Mark the court' : 'Mark it anyway'} kind={advice.ok ? 'go' : 'plain'} disabled={!status} onPress={() => go('mark')} />
          </View>
        </Panel>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: 'absolute', top: 12, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { color: C.ink, fontWeight: '700', fontSize: 16, backgroundColor: C.panel, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, overflow: 'hidden' },
  fps: { color: C.dim, fontSize: 13, marginLeft: 'auto', backgroundColor: C.panel, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, overflow: 'hidden' },
  bandLabel: { position: 'absolute', color: '#9fe3ff', fontSize: 12, fontWeight: '600', backgroundColor: 'rgba(10,30,45,0.7)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  bottom: { position: 'absolute', bottom: 12, left: 0, right: 0, alignItems: 'center' },
  panel: { width: '100%', maxWidth: 640, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
});
