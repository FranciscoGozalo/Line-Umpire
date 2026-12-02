/* Step 3, mark the court: a still from the camera, four circles you drag onto the corners of the singles court, then
   the phone finds the line crossings near your marks to a fraction of a pixel and shows the court it has worked out
   (src/core/markFit.js: asked several ways, leaning on the lines it can trust, never on those by the net's band; kept
   only where it explains the lines better than your marks do). The still is shown whole, with the words under it or
   beside it, so all four corners can be reached. Where the far baseline can't be called from where the phone is
   (guide.js farBaseline), it is drawn in the warning colour and the words say so. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { motion } from '../../modules/line-umpire-camera';
import { COURT, applyH, calibrateFromCorners, intrinsics, lineSegments, sortCorners } from '../core/geometry';
import { farBaseline, farWords, framing } from '../core/guide';
import { refineMarks } from '../core/markFit';
import { GUIDE, HALO, LINE, StepCaption, TopCorners } from '../ui/camera';
import { Button } from '../ui/kit';
import { BackButton, boxStyle, StepPanel } from '../ui/layout';
import { PALETTES } from '../ui/theme';

// a camera step: always dark around the picture (App.js), so its colours are the dark ones
const C = PALETTES.dark;

const ZOOM = 3;
const LOUPE = 120;
const HANDLE = 52;
// the magnifier's glass, inside its 3-point rim
const GLASS = LOUPE - 6;

function defaultMarks(w, h) {
  return [
    { u: 0.36 * w, v: 0.26 * h },
    { u: 0.64 * w, v: 0.26 * h },
    { u: 0.86 * w, v: 0.86 * h },
    { u: 0.14 * w, v: 0.86 * h },
  ];
}

export default function Mark({ go, cam, status, map, frame, cal, setCal, setNote, initial, markFrom }) {
  const [still, setStill] = useState(null);
  const [marks, setMarks] = useState(null);
  const [active, setActive] = useState(initial && initial.markActive != null ? initial.markActive : -1);
  const [phase, setPhase] = useState('marking');
  const [result, setResult] = useState(null);
  const marksRef = useRef(null);
  marksRef.current = marks;
  const mapRef = useRef(null);
  mapRef.current = map;
  // which way down was as the still was taken: the court refined is held to it
  const gravity = useRef(null);

  useEffect(() => {
    let live = true;
    let got = false;
    const timer = setTimeout(() => { if (live && !got) setNote('The camera did not give a picture. Go back and try again.'); }, 4000);
    (async () => {
      try {
        // the camera may only just have been asked for: give it a moment to be there
        for (let i = 0; i < 20 && live && !cam.current; i++) await new Promise((r) => setTimeout(r, 100));
        const st = await cam.current.takeStill();
        got = true;
        try { gravity.current = motion(); } catch (e) { gravity.current = null; }
        if (!live) return;
        setStill(st);
        const old = cal && cal.marks ? [cal.marks.farLeft, cal.marks.farRight, cal.marks.nearRight, cal.marks.nearLeft] : null;
        const first = initial && initial.marks ? initial.marks(st.w, st.h) : null;
        // a court the phone found, being adjusted by hand (Aim's Adjust), starts from its own corners
        const found = markFrom && markFrom.length === 4 ? markFrom.map((p) => ({ u: p.u, v: p.v })) : null;
        setMarks(first || found || (old && old.every(Boolean) ? old.map((p) => ({ u: p.u, v: p.v })) : defaultMarks(st.w, st.h)));
      } catch (e) {
        got = true;
        if (live) setNote('The camera did not give a picture. Go back and try again.');
      }
    })();
    return () => { live = false; clearTimeout(timer); };
  }, []);

  // made once, so a drag is never cut off when the screen redraws
  const responders = useMemo(() => [0, 1, 2, 3].map((i) => {
    let start = null;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const m = marksRef.current[i];
        const mp = mapRef.current;
        start = mp ? mp.toView(m.u, m.v) : null;
        setActive(i);
      },
      onPanResponderMove: (_, g) => {
        const mp = mapRef.current;
        if (!start || !mp) return;
        const p = mp.toImage(start.x + g.dx, start.y + g.dy);
        const next = marksRef.current.slice();
        next[i] = { u: Math.max(0, Math.min(mp.imgW, p.u)), v: Math.max(0, Math.min(mp.imgH, p.v)) };
        setMarks(next);
      },
      onPanResponderRelease: () => setActive(-1),
      onPanResponderTerminate: () => setActive(-1),
    });
  }), []);

  async function done() {
    if (!status || !marksRef.current) return;
    setPhase('working');
    const fov = status.fov || 70;
    const cal0 = calibrateFromCorners(marksRef.current, intrinsics(status.w, status.h, fov), 'singles');
    if (!cal0.ok) { setResult(cal0); setPhase('result'); return; }
    let next = cal0;
    try {
      next = await refineMarks({
        marks: marksRef.current, w: status.w, h: status.h, fov, gravity: gravity.current,
        camera: status.position === 'back' ? 'back' : 'front', ask: (points) => cam.current.findCrossings(points),
      });
      if (!next || !next.ok) next = { ...cal0, refined: false, found: 0 };
    } catch (e) {
      next = { ...cal0, refined: false, found: 0 };
    }
    setResult(next);
    setPhase('result');
  }

  // the preview opens straight on what the phone found
  const wantsResult = !!(initial && initial.markPhase === 'result');
  const canRun = !!(still && marks && status);
  useEffect(() => {
    if (wantsResult && canRun) done();
  }, [wantsResult, canRun]);

  const { stage, over, bar } = frame;
  const caption = <StepCaption step={3} name="Mark the court" bar={bar} />;
  const back = <BackButton glass onPress={() => go('aim')} />;

  if (!still || !marks || !map) {
    return (
      <View style={StyleSheet.absoluteFill}>
        <View style={boxStyle(stage)}><TopCorners over={over} left={back} /></View>
        <StepPanel frame={frame} caption={caption} title="Taking a still…" />
      </View>
    );
  }

  const named = sortCorners(marks);
  const ring = [named.farLeft, named.farRight, named.nearRight, named.nearLeft].map((p) => map.toView(p.u, p.v));
  const img = { left: map.ox, top: map.oy, width: map.imgW * map.s, height: map.imgH * map.s };
  const flip = map.mirrored ? [{ scaleX: -1 }] : [];
  const dragging = phase === 'marking' && active >= 0;
  const at = dragging ? map.toView(marks[active].u, marks[active].v) : null;
  const fr = result && result.ok ? framing(result) : null;
  const good = result && result.ok && result.refined;
  // the far baseline, where it can't be called from here: drawn in the warning colour, and said
  const far = result && result.ok ? farWords(farBaseline(result)) : null;
  const farLine = ([a, b]) => a[1] > COURT.halfL - 0.1 && b[1] > COURT.halfL - 0.1;

  // the magnifier: above the finger where there is room, else beside it, and always inside the picture and inside
  // the safe areas (a mark can be dragged under the system's pill; what magnifies it can't sit there)
  let loupe = null;
  if (at) {
    const above = at.y > LOUPE + 44;
    const left = above ? at.x - LOUPE / 2 : at.x < stage.w / 2 ? at.x + 52 : at.x - LOUPE - 52;
    const top = above ? at.y - LOUPE - 44 : at.y - LOUPE / 2;
    loupe = {
      left: Math.max(4, over.left - 4, Math.min(stage.w - LOUPE - Math.max(4, over.right - 4), left)),
      top: Math.max(4, over.top - 4, Math.min(stage.h - LOUPE - Math.max(4, over.bottom - 4), top)),
    };
  }
  // what the phone found, in a sentence; the bar under the picture has room for the one thing to check
  const off = !!(fr && !fr.ok);
  // (Checks says the rest: the far baseline in full, and where the far half rests on the marks)
  const then = off ? ` ${fr.text}` : far ? ` ${far.brief}` : '';
  const found = !result || !result.ok ? '' : good
    ? `The phone found ${result.found} of ${result.expected} line crossings. The green lines should sit on the court’s lines.${then}`
    : off
      ? `The phone found only ${result.found || 0} line crossings: far-side calls will be rough. ${fr.text}`
      : `The phone found only ${result.found || 0} line crossings, too few to sharpen your marks. Check the marks sit right on the corners, or carry on: far-side calls will be rough.${then}`;
  const foundBrief = off ? fr.brief : far ? far.brief : good ? 'The green lines should sit on the court’s lines.' : 'Too few crossings found: the far side will be rough.';

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={boxStyle(stage)}>
        <View style={[StyleSheet.absoluteFill, s.black]} />
        <Image source={{ uri: still.uri }} style={[s.abs, img, { transform: flip }]} resizeMode="stretch" accessibilityIgnoresInvertColors />
        <Svg width={stage.w} height={stage.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          {phase !== 'result' ? (
            <>
              <Polygon points={ring.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={HALO} strokeWidth={LINE + 2} strokeLinejoin="round" />
              <Polygon points={ring.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={GUIDE} strokeWidth={LINE} strokeLinejoin="round" />
            </>
          ) : null}
          {phase === 'result' && result && result.ok
            ? lineSegments().map(([a, b], i) => {
              const p = applyH(result.H, a[0], a[1]);
              const q = applyH(result.H, b[0], b[1]);
              const P = map.toView(p.u, p.v);
              const Q = map.toView(q.u, q.v);
              return (
                <React.Fragment key={i}>
                  <Line x1={P.x} y1={P.y} x2={Q.x} y2={Q.y} stroke={HALO} strokeWidth={LINE + 2} strokeLinecap="round" />
                  <Line x1={P.x} y1={P.y} x2={Q.x} y2={Q.y} stroke={result.refined && !(far && farLine([a, b])) ? C.greenInk : C.warn} strokeWidth={LINE} strokeLinecap="round" />
                </React.Fragment>
              );
            })
            : null}
          {phase === 'result' && result && result.foundPoints
            ? result.foundPoints.map((p, i) => { const P = map.toView(p.u, p.v); return <Circle key={i} cx={P.x} cy={P.y} r={2.25} fill="#fff" stroke={HALO} strokeWidth={1} />; })
            : null}
        </Svg>
        {phase === 'marking' ? marks.map((m, i) => {
          const p = map.toView(m.u, m.v);
          const where = m === named.farLeft ? 'Far left' : m === named.farRight ? 'Far right' : m === named.nearRight ? 'Near right' : 'Near left';
          return (
            <View
              key={i}
              {...responders[i].panHandlers}
              accessible
              accessibilityLabel={`${where} corner mark`}
              accessibilityHint="Drag it onto the corner of the singles court"
              style={[s.handle, { left: p.x - HANDLE / 2, top: p.y - HANDLE / 2 }]}
            >
              <View style={[s.dot, active === i && s.dotActive]}><View style={[s.pip, active === i && s.pipActive]} /></View>
            </View>
          );
        }) : null}
        {phase === 'marking' ? (
          // kept on screen (unseen) between drags: a picture this size is decoded afresh each time it appears
          <View style={[s.loupe, loupe || s.loupeAway]} pointerEvents="none">
            <Image
              source={{ uri: still.uri }}
              resizeMode="stretch"
              fadeDuration={0}
              style={{
                position: 'absolute', width: img.width * ZOOM, height: img.height * ZOOM,
                left: at ? GLASS / 2 - (at.x - map.ox) * ZOOM : 0, top: at ? GLASS / 2 - (at.y - map.oy) * ZOOM : 0, transform: flip,
              }}
            />
            <View style={s.crossH} />
            <View style={s.crossV} />
          </View>
        ) : null}
        <TopCorners over={over} left={back} fade={dragging} />
      </View>

      {phase === 'marking' ? (
        <StepPanel
          frame={frame}
          caption={caption}
          title="Mark the court"
          text="Drag the circles onto the four corners of the singles court. Close is enough: the phone finds the exact spots."
          brief="Drag the circles onto the four corners of the singles court. Close is enough."
        >
          <Button title="Find the Court" kind="primary" onPress={done} />
        </StepPanel>
      ) : phase === 'working' ? (
        <StepPanel frame={frame} caption={caption} title="Finding the lines…" />
      ) : result && result.ok ? (
        <StepPanel
          frame={frame}
          caption={caption}
          title={good ? 'Court found' : 'Your marks only'}
          tone={good ? 'good' : 'warn'}
          text={found}
          brief={foundBrief}
        >
          <Button title="Looks Right" kind="primary" onPress={() => { setCal(result); go('checks'); }} />
          <Button title="Adjust Marks" onPress={() => setPhase('marking')} />
        </StepPanel>
      ) : (
        <StepPanel frame={frame} caption={caption} title="That didn’t work" tone="warn" text={result ? result.why : ''}>
          <Button title="Adjust Marks" kind="primary" onPress={() => setPhase('marking')} />
        </StepPanel>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  abs: { position: 'absolute' },
  black: { backgroundColor: '#000' },
  handle: { position: 'absolute', width: HANDLE, height: HANDLE, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#fff', backgroundColor: 'rgba(0, 0, 0, 0.16)', alignItems: 'center', justifyContent: 'center' },
  dotActive: { borderColor: C.ball },
  pip: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#fff' },
  pipActive: { backgroundColor: C.ball },
  loupe: { position: 'absolute', width: LOUPE, height: LOUPE, borderRadius: LOUPE / 2, overflow: 'hidden', borderWidth: 1.5, borderColor: '#fff', backgroundColor: '#000' },
  loupeAway: { left: 0, top: 0, opacity: 0 },
  crossH: { position: 'absolute', left: 0, right: 0, top: GLASS / 2 - 0.5, height: 1, backgroundColor: C.ball },
  crossV: { position: 'absolute', top: 0, bottom: 0, left: GLASS / 2 - 0.5, width: 1, backgroundColor: C.ball },
});
