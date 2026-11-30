/* Step 2: aim the phone, and it finds the court by itself. The camera's whole picture, the far baseline's corner marks,
   one sentence; the level only when the phone is more than 2 degrees off. Once the phone has been still for a second it
   looks for the court (src/core/findCourt.js), and again every couple of seconds while it stays still. Found: the court
   in green with a tick, and calling starts by itself after three more seconds of stillness (Adjust and Start Now
   beside it). Moved: the count stops and aiming goes on. Not found after about ten seconds of trying: it says so, and
   points to Mark It Myself, which is always there and goes to Mark the court as before. */
import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { File } from 'expo-file-system';
import { motion, say } from '../../modules/line-umpire-camera';
import { COURT, applyH, lineSegments } from '../core/geometry';
import { levelFrom, levelAdvice } from '../core/guide';
import { findCourt } from '../core/findCourt';
import { StillWatch } from '../core/steady';
import { ClipButton, GUIDE, guideText, HALO, LINE, StepCaption, TopCorners } from '../ui/camera';
import { Button, C, Tx } from '../ui/kit';
import { BackButton, boxStyle, StepPanel } from '../ui/layout';

// how it goes: still this long before looking, this long between looks, this long trying before saying it can't find
// the court, and this long still with the court found before calling starts (seconds)
export const AUTO = { settle: 1, between: 1.5, notFound: 10, count: 3 };
// the level is shown, and spoken, only past this many degrees off (the search allows for the rest)
const OFF_LEVEL = 2;

const SAY = {
  aim: 'Put the far baseline inside the marks. The phone finds the court by itself.',
  found: 'Court found. Calling starts in three seconds.',
  lost: 'I can’t find the court. Hold the phone still, or mark it yourself.',
};

// a still once it has been looked at: the file goes (the picture on screen is the live one)
function forget(uri) {
  if (!uri || Platform.OS === 'web') return;
  try { new File(uri).delete(); } catch (e) { /* already gone */ }
}

// The four corners Mark starts from when the court found is adjusted, inside the picture where they can be dragged.
export function cornersToMark(cal, w, h) {
  const m = cal && cal.marks;
  if (!m || !m.farLeft) return null;
  const inside = (p) => ({ u: Math.max(0.03 * w, Math.min(0.97 * w, p.u)), v: Math.max(0.03 * h, Math.min(0.97 * h, p.v)) });
  return [m.farLeft, m.farRight, m.nearRight, m.nearLeft].map(inside);
}

export default function Aim({ go, settings, map, frame, status, record, recording, cam, setCal, setMarkFrom, initial }) {
  const camera = settings.camera === 'front' ? 'front' : 'back';
  // in the browser preview a state can be asked for (?find=searching|found|lost), and nothing is looked for by itself
  const shown = initial && initial.find;
  const auto = !initial || shown === 'live';
  const [level, setLevel] = useState(null);
  const [phase, setPhase] = useState(shown && shown !== 'live' ? shown : 'aiming');
  const [found, setFound] = useState((initial && initial.foundCal) || null);
  const [count, setCount] = useState(AUTO.count);
  const spoken = useRef({ text: '', at: 0 });
  // what the looking needs between ticks, without starting it again
  const latest = useRef({});
  latest.current = { status, cam, camera, setCal, go };
  const run = useRef({ busy: false, cancel: false, next: 0, lastEnd: 0, tried: 0, lastT: null, foundAt: 0, found: null, phase: 'aiming' });
  run.current.phase = phase;

  useEffect(() => {
    let live = true;
    const watch = new StillWatch();
    const r = run.current;
    const attempt = async () => {
      const { status: st, cam: c, camera: which } = latest.current;
      if (!st || !st.fov || !c.current) return;
      r.busy = true;
      r.cancel = false;
      if (r.phase === 'aiming') setPhase('searching');
      try {
        const still = await c.current.takeStill();
        forget(still && still.uri);
        const g = motion();
        if (!live || r.cancel || !still || !(still.w > 0)) return;
        const res = await findCourt({
          w: still.w, h: still.h, fov: st.fov, gravity: g, camera: which,
          ask: (points) => c.current.findCrossings(points),
          cancelled: () => !live || r.cancel || !c.current,
          start: r.next,
        });
        if (!live || r.cancel) return;
        if (res.ok) {
          r.foundAt = Date.now() / 1000;
          r.found = res.cal;
          setFound(res.cal);
          setCount(AUTO.count);
          setPhase('found');
        } else {
          r.next = res.next || 0;
          if (r.phase === 'searching') setPhase('aiming');
        }
      } catch (e) {
        // the camera wasn't ready, or a newer still was asked for: the next look will do
        if (live && r.phase === 'searching') setPhase('aiming');
      } finally {
        r.busy = false;
        r.lastEnd = Date.now() / 1000;
      }
    };
    const tick = () => {
      let g = null;
      try { g = motion(); } catch (e) { g = null; }
      setLevel(g ? levelFrom(g, camera) : null);
      if (!auto) return;
      const t = Date.now() / 1000;
      const held = watch.read(t, g);
      const dt = r.lastT == null ? 0 : Math.min(0.5, t - r.lastT);
      r.lastT = t;
      if (held === 0) {
        // moved: whatever was under way stops, and aiming goes on
        if (r.busy) r.cancel = true;
        r.tried = 0;
        if (r.phase !== 'aiming') { r.found = null; setPhase('aiming'); setFound(null); }
        return;
      }
      if (r.phase === 'found') {
        const left = AUTO.count - (t - r.foundAt);
        if (left <= 0 && r.found) {
          const { setCal: keep, go: next } = latest.current;
          r.phase = 'done';
          keep(r.found);
          next('calling');
        } else setCount(Math.max(1, Math.ceil(left)));
        return;
      }
      if (r.phase === 'done') return;
      if (held >= AUTO.settle) r.tried += dt;
      if (r.tried >= AUTO.notFound && r.phase !== 'lost') setPhase('lost');
      if (!r.busy && held >= AUTO.settle && t - r.lastEnd >= AUTO.between) attempt();
    };
    tick();
    const id = setInterval(tick, 100);
    return () => {
      live = false;
      r.cancel = true;
      clearInterval(id);
    };
  }, [camera, auto]);

  const advice = levelAdvice(level);
  const offLevel = !!(level && (!level.sideways || Math.abs(level.roll) > OFF_LEVEL));
  // what is said: the level while it's off, else where the search is
  const words = phase === 'found' ? SAY.found : phase === 'lost' ? SAY.lost : offLevel ? advice.text : level ? SAY.aim : '';
  useEffect(() => {
    if (!settings.voice || !words) return;
    const now = Date.now();
    const urgent = words === SAY.found || words === SAY.lost;
    if (words !== spoken.current.text && (urgent || now - spoken.current.at > 2500)) {
      spoken.current = { text: words, at: now };
      say(words).catch(() => {});
    }
  }, [words, settings.voice]);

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
  // the band's four corners, drawn as a viewfinder's: thin arms, nothing filled in
  const arm = band ? Math.min(18, band.h * 0.22) : 0;
  const corners = band
    ? `M${band.x} ${band.y + arm}V${band.y}h${arm}M${band.x + band.w - arm} ${band.y}h${arm}v${arm}`
      + `M${band.x + band.w} ${band.y + band.h - arm}v${arm}h${-arm}M${band.x + arm} ${band.y + band.h}h${-arm}v${-arm}`
    : '';
  const showLevel = !!(level && level.sideways && offLevel && phase !== 'found');
  // the court found, over the picture: its lines, and a tick where its far service line meets the centre line
  const court = phase === 'found' && found && found.ok && map && (!found.K || found.K.w === map.imgW);
  const view = (X, Y) => { const p = applyH(found.H, X, Y); return map.toView(p.u, p.v); };
  const tick = court ? view(0, COURT.svc) : null;

  const adjust = () => {
    const m = found ? cornersToMark(found, found.K.w, found.K.h) : null;
    if (setMarkFrom) setMarkFrom(m);
    go('mark');
  };
  const keep = () => {
    if (!found) return;
    run.current.phase = 'done';
    setCal(found);
    go('calling');
  };

  let panel;
  if (phase === 'found') {
    const seconds = `${count} second${count === 1 ? '' : 's'}`;
    panel = { title: 'Court found', tone: 'good', text: `Calling starts in ${seconds}. Keep the phone still.` };
  } else if (phase === 'lost') {
    panel = { title: 'Court not found', tone: 'warn', text: 'The phone can’t find the court. Keep the whole court in the picture and the phone still, or mark it yourself.', brief: 'Can’t find the court. Keep the phone still, or mark it yourself.' };
  } else if (!status) {
    panel = { title: 'Starting the camera…', text: SAY.aim };
  } else if (offLevel) {
    panel = { title: advice.short, tone: 'warn', text: advice.text };
  } else {
    panel = { title: phase === 'searching' ? 'Looking for the court…' : 'Aim at the court', text: SAY.aim };
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={boxStyle(stage)}>
        <Svg width={stage.w} height={stage.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          {band && !court ? (
            <>
              <Path d={corners} stroke={HALO} strokeWidth={LINE + 2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <Path d={corners} stroke={GUIDE} strokeWidth={LINE} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : null}
          {court
            ? lineSegments().map(([p0, p1], i) => {
              const P = view(p0[0], p0[1]);
              const Q = view(p1[0], p1[1]);
              return (
                <React.Fragment key={i}>
                  <Line x1={P.x} y1={P.y} x2={Q.x} y2={Q.y} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
                  <Line x1={P.x} y1={P.y} x2={Q.x} y2={Q.y} stroke={C.go} strokeWidth={LINE} strokeLinecap="round" />
                </React.Fragment>
              );
            })
            : null}
          {tick ? (
            <>
              <Circle cx={tick.x} cy={tick.y} r={17} fill={C.go} stroke={HALO} strokeWidth={1} />
              <Path d={`M${tick.x - 7} ${tick.y + 0.5}l4.6 4.6l9.4 -9.6`} stroke={C.goInk} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : null}
          {showLevel ? (
            <>
              <Line x1={cx - half - 30} y1={cy} x2={cx - half - 8} y2={cy} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
              <Line x1={cx + half + 8} y1={cy} x2={cx + half + 30} y2={cy} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
              <Line x1={cx - dx} y1={cy - dy} x2={cx + dx} y2={cy + dy} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
              <Line x1={cx - half - 30} y1={cy} x2={cx - half - 8} y2={cy} stroke={GUIDE} strokeWidth={LINE} strokeLinecap="round" />
              <Line x1={cx + half + 8} y1={cy} x2={cx + half + 30} y2={cy} stroke={GUIDE} strokeWidth={LINE} strokeLinecap="round" />
              <Line x1={cx - dx} y1={cy - dy} x2={cx + dx} y2={cy + dy} stroke={C.warn} strokeWidth={LINE} strokeLinecap="round" />
            </>
          ) : null}
        </Svg>
        {band && !court ? (
          <View style={[s.bandLabel, { left: band.x + 10, top: Math.max(band.y + 8, over.top) }]} pointerEvents="none">
            <Tx style={[guideText, s.bandText]} numberOfLines={1}>Far baseline</Tx>
          </View>
        ) : null}
        {showLevel ? (
          <View style={[s.degrees, { left: cx + half + 38, top: cy - 9 }]} pointerEvents="none" accessible accessibilityLabel={`${Math.abs(roll).toFixed(1)} degrees off level`}>
            <Tx style={[guideText, s.degreesText, { color: C.warn }]}>{`${Math.abs(roll).toFixed(1)}°`}</Tx>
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
        title={panel.title}
        tone={panel.tone}
        text={panel.text}
        brief={panel.brief}
      >
        {phase === 'found' ? <Button title="Adjust" onPress={adjust} /> : null}
        {phase === 'found'
          ? <Button title="Start Now" kind="primary" onPress={keep} />
          : <Button title="Mark It Myself" kind={phase === 'lost' ? 'primary' : 'secondary'} disabled={!status} onPress={() => { if (setMarkFrom) setMarkFrom(null); go('mark'); }} />}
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
