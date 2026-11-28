/* Calling the lines: the ball finder runs on every frame, the umpire decides each bounce, and "Out" goes to the
   speaker. The screen dims to keep the phone cool. If the phone is knocked, calls pause until you say the court
   still lines up. */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { battery, motion, say, setCalling, thermalState } from '../../modules/line-umpire-camera';
import { applyH, lineSegments } from '../core/geometry';
import { searchArea, turnedBy } from '../core/guide';
import { LiveUmpire } from '../core/umpire';
import { Button, C, Panel, T } from '../ui/kit';

const cm = (m) => { const v = Math.abs(m) * 100; return v >= 100 ? `${(v / 100).toFixed(1)} m` : `${v < 10 ? v.toFixed(1) : Math.round(v)} cm`; };

export default function Calling({ go, cal, status, settings, setDetecting, setRoi, framesListener, map, layout, record, recording }) {
  const inset = useSafeAreaInsets();
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [seeing, setSeeing] = useState(false);
  const [calls, setCalls] = useState([]);
  const [, setTick] = useState(0);
  const ump = useRef(null);
  const ref = useRef(null);
  const view = useRef({ cands: [], track: [] });
  const mutedRef = useRef(false);
  mutedRef.current = muted;
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const warned = useRef({});
  const started = useRef(Date.now());

  useEffect(() => {
    if (!cal || !cal.ok || !status) return undefined;
    ump.current = new LiveUmpire(cal, status.fps || 120, { lines: settings.lines });
    ref.current = motion();
    setRoi(searchArea(cal));
    setDetecting(true);
    setCalling(true).catch(() => {});
    say('Line umpire on.').catch(() => {});
    framesListener.current = (e) => {
      if (pausedRef.current || !ump.current) return;
      for (const row of e.frames) {
        const t = row[0];
        const n = row[1];
        const cands = [];
        for (let i = 0; i < n; i++) cands.push({ u: row[2 + i * 3], v: row[3 + i * 3], d: row[4 + i * 3] });
        view.current.cands = cands;
        const ev = ump.current.frame(t, cands);
        if (ev && ev.type === 'call') {
          if (ev.out && !mutedRef.current) say('Out').catch(() => {});
          setCalls((list) => [{ ...ev, at: Date.now() }, ...list].slice(0, 30));
        }
      }
      view.current.track = ump.current.pts.slice(-40);
    };
    // knocks, heat and battery
    const watch = setInterval(async () => {
      const g = motion();
      if (!pausedRef.current && ref.current && g && g.gx != null && turnedBy(ref.current, g) > 0.6) {
        setPaused(true);
        setDetecting(false);
        say('Phone moved. Calls paused.').catch(() => {});
      }
      if (Date.now() - started.current > 5000) {
        const heat = thermalState();
        if ((heat === 'serious' || heat === 'critical') && !warned.current.heat) { warned.current.heat = true; say('The phone is getting hot. Shade it if you can.').catch(() => {}); }
        try {
          const b = await battery();
          if (b.level >= 0 && b.level < 0.15 && b.state !== 'charging' && !warned.current.battery) { warned.current.battery = true; say('Battery low.').catch(() => {}); }
        } catch (e) { /* not on this device */ }
      }
    }, 200);
    const redraw = setInterval(() => setTick((n) => n + 1), 100);
    return () => {
      clearInterval(watch);
      clearInterval(redraw);
      framesListener.current = null;
      setDetecting(false);
      setCalling(false).catch(() => {});
    };
  }, [cal, status && status.fps]);

  function resume() {
    ref.current = motion();
    if (ump.current) ump.current.reset();
    setPaused(false);
    setDetecting(true);
    say('Back on.').catch(() => {});
  }

  function stop() {
    say('Line umpire off.').catch(() => {});
    go('home');
  }

  const outs = calls.filter((c) => c.out).length;
  const last = calls[0];
  const showLast = last && Date.now() - last.at < 2500;
  const outline = (paused || seeing) && map;

  return (
    <View style={StyleSheet.absoluteFill}>
      {!paused ? <View style={[StyleSheet.absoluteFill, { backgroundColor: seeing ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.6)' }]} /> : null}
      <Svg width={layout.w} height={layout.h} style={StyleSheet.absoluteFill} pointerEvents="none">
        {outline
          ? lineSegments().map(([a, b], i) => {
            const p = map.toView(applyH(cal.H, a[0], a[1]).u, applyH(cal.H, a[0], a[1]).v);
            const q = map.toView(applyH(cal.H, b[0], b[1]).u, applyH(cal.H, b[0], b[1]).v);
            return <Line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={paused ? C.warn : 'rgba(48,209,88,0.8)'} strokeWidth={1.5} />;
          })
          : null}
        {seeing && map ? view.current.track.map((p, i) => { const P = map.toView(p.u, p.v); return <Circle key={`t${i}`} cx={P.x} cy={P.y} r={2.5} fill={C.cyan} />; }) : null}
        {seeing && map ? view.current.cands.map((p, i) => { const P = map.toView(p.u, p.v); return <Circle key={`c${i}`} cx={P.x} cy={P.y} r={7} fill="none" stroke={C.ball} strokeWidth={2} />; }) : null}
      </Svg>

      <View style={[s.top, { paddingLeft: inset.left + 16, paddingRight: inset.right + 16 }]}>
        <View style={[s.pill, { backgroundColor: paused ? 'rgba(150,110,0,0.92)' : 'rgba(214,48,38,0.92)' }]}>
          <Text style={s.pillText}>{paused ? 'PAUSED' : '● CALLING'}</Text>
        </View>
        <Text style={s.info}>{status ? `${Math.round(status.measuredFps || status.fps)} fps · ${(status.procMs || 0).toFixed(1)} ms a frame` : ''}</Text>
        <Text style={s.info}>{`${calls.length} calls · ${outs} out`}</Text>
      </View>

      {showLast && !paused ? (
        <View style={s.lastWrap} pointerEvents="none">
          <Text style={[s.last, { color: last.out ? C.stop : C.go }]}>{last.out ? 'OUT' : 'IN'}</Text>
          <Text style={s.lastSub}>{`${last.out ? 'out' : 'in'} by ${cm(last.margin)} · ${last.line} · ${last.half} half`}</Text>
        </View>
      ) : null}

      <View style={[s.bottom, { paddingLeft: inset.left + 16, paddingRight: inset.right + 16 }]}>
        {paused ? (
          <Panel style={s.panel}>
            <Text style={[T.h2, { color: C.warn }]}>The phone moved</Text>
            <Text style={T.dim}>Calls are paused. If the yellow lines still sit on the court’s lines, carry on. If not, mark the court again.</Text>
            <View style={s.row}>
              <Button title="Mark again" kind="ghost" small onPress={() => go('mark')} />
              <View style={{ flex: 1 }} />
              <Button title="Still lined up" kind="go" onPress={resume} />
            </View>
          </Panel>
        ) : (
          <View style={s.bar}>
            <Button title={muted ? 'Unmute' : 'Mute'} kind="ghost" small onPress={() => setMuted(!muted)} />
            <Button title={seeing ? 'Hide what it sees' : 'Show what it sees'} kind="ghost" small onPress={() => setSeeing(!seeing)} />
            <Button title={recording ? 'Recording…' : 'Record a test clip'} kind="ghost" small disabled={!!recording} onPress={() => record(30)} />
            <View style={{ flex: 1 }} />
            <Button title="Stop" kind="stop" onPress={stop} />
          </View>
        )}
      </View>

      {calls.length ? (
        <View style={[s.list, { right: inset.right + 16 }]} pointerEvents="none">
          {calls.slice(0, 6).map((c, i) => (
            <Text key={c.at + '-' + i} style={[s.item, { color: c.out ? C.stop : C.dim }]}>
              {`${c.out ? 'Out' : 'In'} · ${cm(c.margin)} · ${c.line}`}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: 'absolute', top: 12, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999 },
  pillText: { color: '#fff', fontWeight: '800', fontSize: 14, letterSpacing: 0.5 },
  info: { color: C.dim, fontSize: 13, backgroundColor: C.panel, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, overflow: 'hidden' },
  lastWrap: { position: 'absolute', top: '22%', left: 0, right: 0, alignItems: 'center' },
  last: { fontSize: 96, fontWeight: '900', letterSpacing: 2 },
  lastSub: { color: C.ink, fontSize: 16, backgroundColor: C.panel, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 999, overflow: 'hidden' },
  bottom: { position: 'absolute', bottom: 12, left: 0, right: 0, alignItems: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%' },
  panel: { width: '100%', maxWidth: 640, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  list: { position: 'absolute', top: 60, gap: 4, alignItems: 'flex-end' },
  item: { fontSize: 13, backgroundColor: C.panel, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6, overflow: 'hidden', fontVariant: ['tabular-nums'] },
});
