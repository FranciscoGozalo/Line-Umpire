/* Mark the court: a still from the camera, four circles you drag onto the corners of the singles court, then the
   phone finds the line crossings near your marks to a fraction of a pixel and shows the court it has worked out. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { applyH, calibrateFromCorners, intrinsics, lineSegments, predictKeypoints, refineCalibration, sortCorners } from '../core/geometry';
import { framing } from '../core/guide';
import { Button, C, Panel, T } from '../ui/kit';

const ZOOM = 3;
const LOUPE = 120;

function defaultMarks(w, h) {
  return [
    { u: 0.36 * w, v: 0.26 * h },
    { u: 0.64 * w, v: 0.26 * h },
    { u: 0.86 * w, v: 0.86 * h },
    { u: 0.14 * w, v: 0.86 * h },
  ];
}

export default function Mark({ go, cam, status, map, cal, setCal, setNote }) {
  const inset = useSafeAreaInsets();
  const [still, setStill] = useState(null);
  const [marks, setMarks] = useState(null);
  const [active, setActive] = useState(-1);
  const [phase, setPhase] = useState('marking');
  const [result, setResult] = useState(null);
  const marksRef = useRef(null);
  marksRef.current = marks;
  const mapRef = useRef(null);
  mapRef.current = map;

  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => { if (live && !still) setNote('The camera did not give a picture. Go back and try again.'); }, 4000);
    (async () => {
      try {
        const st = await cam.current.takeStill();
        if (!live) return;
        setStill(st);
        const old = cal && cal.marks ? [cal.marks.farLeft, cal.marks.farRight, cal.marks.nearRight, cal.marks.nearLeft] : null;
        setMarks(old && old.every(Boolean) ? old.map((p) => ({ u: p.u, v: p.v })) : defaultMarks(st.w, st.h));
      } catch (e) {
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
    if (!status || !marks) return;
    setPhase('working');
    const K = intrinsics(status.w, status.h, status.fov || 70);
    const cal0 = calibrateFromCorners(marks, K, 'singles');
    if (!cal0.ok) { setNote(cal0.why); setPhase('marking'); return; }
    let next = cal0;
    try {
      const pred = predictKeypoints(cal0);
      const res = await cam.current.findCrossings(pred.map((p) => [p.u, p.v, p.e1[0], p.e1[1], p.e2[0], p.e2[1]]));
      const found = pred.map((p, i) => ({ X: p.X, Y: p.Y, u: res[i][0], v: res[i][1], ok: res[i][2] >= 5 }));
      next = refineCalibration(cal0, found);
      next.expected = pred.length;
      next.foundPoints = found.filter((p) => p.ok);
    } catch (e) {
      next = { ...cal0, refined: false, found: 0 };
    }
    setResult(next);
    setPhase('result');
  }

  if (!still || !marks || !map) {
    return (
      <View style={[StyleSheet.absoluteFill, s.center]}>
        <Panel><Text style={T.body}>Taking a still…</Text></Panel>
      </View>
    );
  }

  const named = sortCorners(marks);
  const ring = [named.farLeft, named.farRight, named.nearRight, named.nearLeft].map((p) => map.toView(p.u, p.v));
  const img = { left: map.ox, top: map.oy, width: map.imgW * map.s, height: map.imgH * map.s };
  const flip = map.mirrored ? [{ scaleX: -1 }] : [];
  const activeView = active >= 0 ? map.toView(marks[active].u, marks[active].v) : null;
  const fr = result && result.ok ? framing(result) : null;

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]} />
      <Image source={{ uri: still.uri }} style={[s.abs, img, { transform: flip }]} resizeMode="stretch" />
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        {phase !== 'result' ? (
          <Polygon points={ring.map((p) => `${p.x},${p.y}`).join(' ')} fill="rgba(100,210,255,0.10)" stroke={C.cyan} strokeWidth={2} />
        ) : null}
        {phase === 'result' && result && result.ok
          ? lineSegments().map(([a, b], i) => {
            const p = applyH(result.H, a[0], a[1]);
            const q = applyH(result.H, b[0], b[1]);
            const P = map.toView(p.u, p.v);
            const Q = map.toView(q.u, q.v);
            return <Line key={i} x1={P.x} y1={P.y} x2={Q.x} y2={Q.y} stroke={result.refined ? C.go : C.warn} strokeWidth={1.6} />;
          })
          : null}
        {phase === 'result' && result && result.foundPoints
          ? result.foundPoints.map((p, i) => { const P = map.toView(p.u, p.v); return <Circle key={i} cx={P.x} cy={P.y} r={4} fill={C.go} stroke="#000" strokeWidth={1} />; })
          : null}
      </Svg>
      {phase === 'marking' ? marks.map((m, i) => {
        const p = map.toView(m.u, m.v);
        return (
          <View key={i} {...responders[i].panHandlers} style={[s.handle, { left: p.x - 24, top: p.y - 24 }]}>
            <View style={[s.dot, active === i && s.dotActive]} />
          </View>
        );
      }) : null}
      {activeView ? (
        <View style={[s.loupe, { left: activeView.x - LOUPE / 2, top: activeView.y > LOUPE + 40 ? activeView.y - LOUPE - 40 : activeView.y + 40 }]} pointerEvents="none">
          <Image
            source={{ uri: still.uri }}
            resizeMode="stretch"
            style={{
              position: 'absolute', width: img.width * ZOOM, height: img.height * ZOOM,
              left: LOUPE / 2 - (activeView.x - map.ox) * ZOOM, top: LOUPE / 2 - (activeView.y - map.oy) * ZOOM, transform: flip,
            }}
          />
          <View style={s.crossH} />
          <View style={s.crossV} />
        </View>
      ) : null}
      <View style={[s.bottom, { paddingLeft: inset.left + 16, paddingRight: inset.right + 16 }]}>
        <Panel style={s.panel}>
          {phase === 'marking' ? (
            <>
              <Text style={T.h2}>Mark the court</Text>
              <Text style={T.dim}>Drag the four circles onto the corners of the singles court, where the singles sidelines meet the baselines. Close is enough: the phone finds the exact spots itself.</Text>
              <View style={s.row}>
                <Button title="Back" kind="ghost" small onPress={() => go('aim')} />
                <View style={{ flex: 1 }} />
                <Button title="Done" kind="go" onPress={done} />
              </View>
            </>
          ) : phase === 'working' ? (
            <Text style={T.body}>Finding the lines…</Text>
          ) : result && result.ok ? (
            <>
              <Text style={[T.h2, { color: result.refined ? C.go : C.warn }]}>{result.refined ? 'Court found' : 'Court from your marks only'}</Text>
              <Text style={T.dim}>
                {result.refined
                  ? `The phone found ${result.found} of ${result.expected} line crossings. The green lines should sit on the court’s lines.`
                  : `The phone found only ${result.found || 0} line crossings, too few to sharpen your marks. Check the marks sit right on the corners, or carry on: far-side calls will be rough.`}
                {fr && !fr.ok ? ` ${fr.text}` : ''}
              </Text>
              <View style={s.row}>
                <Button title="Adjust the marks" kind="ghost" small onPress={() => setPhase('marking')} />
                <View style={{ flex: 1 }} />
                <Button title="Looks right" kind="go" onPress={() => { setCal(result); go('checks'); }} />
              </View>
            </>
          ) : (
            <>
              <Text style={[T.h2, { color: C.warn }]}>{'That didn\u2019t work'}</Text>
              <Text style={T.dim}>{result ? result.why : ''}</Text>
              <Button title="Adjust the marks" small onPress={() => setPhase('marking')} />
            </>
          )}
        </Panel>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
  handle: { position: 'absolute', width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: C.cyan, backgroundColor: 'rgba(100,210,255,0.25)' },
  dotActive: { borderColor: C.ball, backgroundColor: 'rgba(220,242,75,0.25)' },
  loupe: { position: 'absolute', width: LOUPE, height: LOUPE, borderRadius: LOUPE / 2, overflow: 'hidden', borderWidth: 3, borderColor: '#fff', backgroundColor: '#000' },
  crossH: { position: 'absolute', left: 0, right: 0, top: LOUPE / 2 - 0.5, height: 1, backgroundColor: C.ball },
  crossV: { position: 'absolute', top: 0, bottom: 0, left: LOUPE / 2 - 0.5, width: 1, backgroundColor: C.ball },
  bottom: { position: 'absolute', bottom: 12, left: 0, right: 0, alignItems: 'center' },
  panel: { width: '100%', maxWidth: 660, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
});
