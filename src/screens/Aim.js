/* Step 2: aim the phone, and it finds the court by itself. The camera's whole picture, the far baseline's corner marks,
   one sentence; the level only when the phone is more than 2 degrees off. Once the phone has been still for a second it
   looks for the court (src/core/findCourt.js), and again every couple of seconds while it stays still. Found: the court
   in green with a tick, and calling starts by itself after three more seconds of stillness (Adjust and Start Now
   beside it); unless its far baseline can't be called from where the phone is (guide.js farBaseline: the net hides it,
   or it is too far): then the far baseline is drawn in the warning colour, the words say what would let it be called
   ("Raise the phone about 30 cm"), and calling waits for Start Now. Moved: the count stops and aiming goes on. Not found after about ten seconds of trying: it says so, and
   points to Mark It Myself, which is always there and goes to Mark the court as before.

   The looking keeps out of the camera's way: one still at a time, and no new still for anything else while it is
   being looked at (the line finder reads the latest still, so another taken meanwhile would change the picture under
   it: holdStills, App.js); only while the phone is still, on its side and on Aim; never while a test clip records (the
   line finder works on the camera's own queue, and the clip would lose frames); and it stops when Aim is left.

   Spoken Directions, all in The Tennis Broker voice through src/voice.js: the court found and not found are the
   chair's recorded lines (found and notFound); the level and the sentence are recorded directions (sayWords plays a
   take of each where one says exactly its words: core/directions.js). The iPhone voice says a line wherever its
   recording can't play. */
import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { File } from 'expo-file-system';
import { motion } from '../../modules/line-umpire-camera';
import { CHAIR_LINES } from '../core/calls';
import { COURT, applyH, lineSegments } from '../core/geometry';
import { farBaseline, farWords, levelFrom, levelAdvice } from '../core/guide';
import { findCourt } from '../core/findCourt';
import { StillWatch } from '../core/steady';
import { ClipButton, GUIDE, guideText, HALO, LINE, StepCaption, TopCorners } from '../ui/camera';
import { TickIcon } from '../ui/icons';
import { Button, Tx } from '../ui/kit';
import { BackButton, boxStyle, StepPanel } from '../ui/layout';
import { PALETTES } from '../ui/theme';
import { hush, sayChair, sayWords } from '../voice';

// how it goes: still this long before looking, this long between looks, this long trying before saying it can't find
// the court, and this long still with the court found before calling starts (seconds)
export const AUTO = { settle: 1, between: 1.5, notFound: 10, count: 3 };
// the level is shown, and spoken, only past this many degrees off (the search allows for the rest)
const OFF_LEVEL = 2;

// what is said: the court found and not found are the chair's recorded lines (calls.js CHAIR_LINES)
const SAY = {
  aim: 'Put the far baseline inside the marks. The phone finds the court by itself.',
  found: CHAIR_LINES.found,
  lost: CHAIR_LINES.notFound,
  // a court found whose far baseline can't be called from where the phone is (guide.js farBaseline): calling doesn't
  // start by itself; a recorded direction (core/directions.js)
  foundFar: 'Court found, but the far baseline won’t be called from here: raise the phone, or tap Start Now.',
};

// a still once it has been looked at: the file goes (the picture on screen is the live one)
// a camera step: always dark around the picture (App.js), so its colours are the dark ones
const C = PALETTES.dark;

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

export default function Aim({ go, settings, map, frame, status, record, recording, cam, setCal, setMarkFrom, holdStills, turn, initial }) {
  const camera = settings.camera === 'front' ? 'front' : 'back';
  // in the browser preview a state can be asked for (?find=aiming|searching|found|lost), and nothing is looked for by
  // itself
  const shown = initial && initial.find;
  const auto = !initial || shown === 'live';
  const [level, setLevel] = useState(null);
  const [phase, setPhase] = useState(shown && shown !== 'live' ? shown : 'aiming');
  const [found, setFound] = useState((initial && initial.foundCal) || null);
  const [count, setCount] = useState(AUTO.count);
  const spoken = useRef({ text: '', at: 0 });
  // what the looking needs between ticks, without starting it again
  const latest = useRef({});
  latest.current = { status, cam, camera, setCal, go, holdStills, turn: !!turn, recording: !!recording };
  const run = useRef({ busy: false, cancel: false, next: 0, lastEnd: 0, tried: 0, lastT: null, foundAt: 0, found: null, held: false, phase: 'aiming' });
  run.current.phase = phase;

  useEffect(() => {
    let live = true;
    const watch = new StillWatch();
    const r = run.current;
    const hold = (on) => { const h = latest.current.holdStills; if (h) h(on); };
    const attempt = async () => {
      const { status: st, cam: c, camera: which } = latest.current;
      if (!st || !st.fov || !c.current) return;
      r.busy = true;
      r.cancel = false;
      let kept = false;
      if (r.phase === 'aiming') setPhase('searching');
      // no other still until this one has been looked at
      hold(true);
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
          kept = true;
          r.foundAt = Date.now() / 1000;
          r.found = res.cal;
          // where the far baseline can't be called from here, calling waits for Start Now (or the phone raised)
          r.held = !farBaseline(res.cal).callable;
          setFound(res.cal);
          setCount(AUTO.count);
          setPhase('found');
        } else {
          r.next = res.next || 0;
        }
      } catch (e) {
        // the camera wasn't ready, or a newer still was asked for: the next look will do
      } finally {
        r.busy = false;
        r.lastEnd = Date.now() / 1000;
        hold(false);
        // a look that found nothing, or was stopped, goes back to aiming (not found stays not found)
        if (live && !kept) setPhase((p) => (p === 'searching' ? 'aiming' : p));
      }
    };
    const tick = () => {
      let g = null;
      try { g = motion(); } catch (e) { g = null; }
      setLevel(g ? levelFrom(g, camera) : null);
      if (!auto) return;
      const { turn: turned, recording: rec } = latest.current;
      const t = Date.now() / 1000;
      const held = watch.read(t, g);
      const dt = r.lastT == null ? 0 : Math.min(0.5, t - r.lastT);
      r.lastT = t;
      if (held === 0 || turned) {
        // moved, or turned upright (or the Duo opened): whatever was under way stops, and aiming goes on
        if (r.busy) r.cancel = true;
        r.tried = 0;
        if (r.phase !== 'aiming') { r.found = null; setPhase('aiming'); setFound(null); }
        return;
      }
      if (r.phase === 'found') {
        if (r.held) return;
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
      // while a test clip records, the camera's queue is the clip's: nothing is looked for, and nothing counts
      if (rec) {
        if (r.busy) r.cancel = true;
        return;
      }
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
      hold(false);
    };
  }, [camera, auto]);

  const advice = levelAdvice(level);
  const offLevel = !!(level && (!level.sideways || Math.abs(level.roll) > OFF_LEVEL));
  // the court found, where its far baseline can't be called from here: what to do instead
  const far = phase === 'found' && found && found.ok ? farWords(farBaseline(found)) : null;
  // what is said: the level while it's off, else where the search is
  const words = phase === 'found' ? (far ? SAY.foundFar : SAY.found) : phase === 'lost' ? SAY.lost : offLevel ? advice.text : level ? SAY.aim : '';
  // the court found, and not found, are the chair's recorded lines; they are said at once, as is the court found with
  // its far baseline not called
  const chair = phase === 'found' && !far ? 'found' : phase === 'lost' ? 'notFound' : null;
  const atOnce = !!(chair || far);
  useEffect(() => {
    if (!settings.voice || !words) return;
    const now = Date.now();
    if (words !== spoken.current.text && (atOnce || now - spoken.current.at > 2500)) {
      spoken.current = { text: words, at: now };
      if (chair) sayChair(chair, { interrupt: true });
      else {
        // only the newest direction waits its turn behind what is being said; the court found with its far baseline
        // not called is said at once
        hush();
        sayWords(words, far ? { interrupt: true } : undefined);
      }
    }
  }, [words, chair, atOnce, settings.voice]);
  // nothing of Aim's is left waiting to be said once it is left
  useEffect(() => () => hush(), []);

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
  if (phase === 'found' && far) {
    panel = { title: 'Court found', tone: 'warn', text: `${far.text} Or start now: the rest of the court is called.`, brief: far.brief };
  } else if (phase === 'found') {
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
                  <Line x1={P.x} y1={P.y} x2={Q.x} y2={Q.y} stroke={far && p0[1] > COURT.halfL - 0.1 && p1[1] > COURT.halfL - 0.1 ? C.warn : C.greenInk} strokeWidth={LINE} strokeLinecap="round" />
                </React.Fragment>
              );
            })
            : null}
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
        {tick ? (
          <View style={[s.tick, { left: tick.x - TICK / 2, top: tick.y - TICK / 2 }]} pointerEvents="none">
            <TickIcon size={20} color={C.bg} />
          </View>
        ) : null}
        {showLevel ? (
          <View style={[s.degrees, { left: cx + half + 38, top: cy - 9 }]} pointerEvents="none" accessible accessibilityLabel={`${Math.abs(roll).toFixed(1)} degrees off level`}>
            <Tx style={[guideText, s.degreesText, { color: C.warn }]}>{`${Math.abs(roll).toFixed(1)}°`}</Tx>
          </View>
        ) : null}
        <TopCorners
          over={over}
          left={<BackButton onPress={() => go('speaker')} />}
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

// the tick on the court found: a green disc, Apple's checkmark in it where the build has the symbols (icons.js)
const TICK = 34;

const s = StyleSheet.create({
  tick: { position: 'absolute', width: TICK, height: TICK, borderRadius: TICK / 2, backgroundColor: C.greenInk, borderWidth: 1, borderColor: HALO, alignItems: 'center', justifyContent: 'center' },
  bandLabel: { position: 'absolute', height: 16, justifyContent: 'center' },
  bandText: { fontSize: 11, letterSpacing: 0.9, textTransform: 'uppercase' },
  degrees: { position: 'absolute', width: 64, height: 18, justifyContent: 'center' },
  degreesText: { fontSize: 13, fontVariant: ['tabular-nums'] },
});
