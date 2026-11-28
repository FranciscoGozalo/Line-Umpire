/* Calling the lines: the ball finder runs on every frame, the umpire decides each bounce, and "Out" goes to the
   speaker. The picture dims to keep the phone cool, and the last call shows large enough to read from across the
   court. If the phone is knocked, or turned, calls pause until you say the court still lines up. */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { battery, motion, say, setCalling, thermalState } from '../../modules/line-umpire-camera';
import { applyH, lineSegments } from '../core/geometry';
import { searchArea, turnedBy } from '../core/guide';
import { LiveUmpire } from '../core/umpire';
import { TopCorners } from '../ui/camera';
import { EyeIcon, RecordDot, SpeakerIcon } from '../ui/icons';
import { Button, C, SIZE, T, Tx } from '../ui/kit';
import { boxStyle, StepPanel } from '../ui/layout';

const cm = (m) => { const v = Math.abs(m) * 100; return v >= 100 ? `${(v / 100).toFixed(1)} m` : `${v < 10 ? v.toFixed(1) : Math.round(v)} cm`; };

// A round control with its name under it.
function Tool({ title, label, on, disabled, onPress, children }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!on, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.tool, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }]}
    >
      <View style={[s.toolDisc, on && s.toolOn]}>{children}</View>
      <Tx style={s.toolText} numberOfLines={1}>{title}</Tx>
    </Pressable>
  );
}

export default function Calling({ go, cal, status, settings, setDetecting, setRoi, framesListener, map, frame, record, recording, initial }) {
  const [paused, setPaused] = useState(!!(initial && initial.paused));
  const [muted, setMuted] = useState(false);
  const [seeing, setSeeing] = useState(!!(initial && initial.seeing));
  const [calls, setCalls] = useState((initial && initial.calls) || []);
  const [, setTick] = useState(0);
  const ump = useRef(null);
  const ref = useRef(null);
  const view = useRef({ cands: (initial && initial.cands) || [], track: (initial && initial.track) || [] });
  const mutedRef = useRef(false);
  mutedRef.current = muted;
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const warned = useRef({});
  const started = useRef(Date.now());
  const begun = useRef(false);

  useEffect(() => {
    if (!cal || !cal.ok || !status) {
      // the court no longer belongs to the picture (the phone was turned): nothing is called until you say it lines up
      if (begun.current && !pausedRef.current) {
        setPaused(true);
        say('Phone moved. Calls paused.').catch(() => {});
      }
      return undefined;
    }
    ump.current = new LiveUmpire(cal, status.fps || 120, { lines: settings.lines });
    ref.current = motion();
    setRoi(searchArea(cal));
    setDetecting(!pausedRef.current);
    setCalling(true).catch(() => {});
    if (!begun.current) {
      begun.current = true;
      say('Line umpire on.').catch(() => {});
    }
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

  const { stage, panel } = frame;
  const ready = !!(cal && cal.ok);

  if (!ready && !begun.current) {
    return (
      <View style={StyleSheet.absoluteFill}>
        <StepPanel frame={frame} title="Mark the court first" text="Calling needs the court the phone has found.">
          <Button title="Mark the Court" kind="primary" onPress={() => go('mark')} />
          <Button title="Stop" onPress={() => go('home')} />
        </StepPanel>
      </View>
    );
  }

  const outs = calls.filter((c) => c.out).length;
  const last = calls[0];
  const showLast = last && Date.now() - last.at < 2500;
  const outline = ready && (paused || seeing) && map;
  const column = frame.side || panel.w < 440;
  const big = Math.max(72, Math.min(stage.h * 0.46, stage.w * 0.3, 220));
  const counts = `${calls.length} ${calls.length === 1 ? 'call' : 'calls'} · ${outs} out`;
  const info = status ? `${Math.round(status.measuredFps || status.fps)} fps · ${(status.procMs || 0).toFixed(1)} ms a frame` : '';
  const shown = calls.slice(0, column ? Math.max(1, Math.min(6, Math.floor((panel.h - 250) / 24))) : 2);

  const tools = (
    <View style={s.tools}>
      <Tool title={muted ? 'Muted' : 'Mute'} label={muted ? 'Unmute the Calls' : 'Mute the Calls'} on={muted} onPress={() => setMuted(!muted)}>
        <SpeakerIcon muted={muted} color={muted ? '#000' : '#fff'} />
      </Tool>
      <Tool title="View" label={seeing ? 'Hide What It Sees' : 'Show What It Sees'} on={seeing} onPress={() => setSeeing(!seeing)}>
        <EyeIcon color={seeing ? '#000' : '#fff'} />
      </Tool>
      <Tool title="Clip" label={recording ? 'Recording a test clip' : 'Record a Test Clip'} disabled={!!recording} onPress={() => record(30)}>
        <RecordDot />
      </Tool>
    </View>
  );
  const tally = (
    <View style={s.tally}>
      <Tx style={[T.title, T.num]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} accessibilityLiveRegion="polite">{counts}</Tx>
      {info ? <Tx style={[T.foot, T.num]} numberOfLines={1}>{info}</Tx> : null}
      <View style={s.list} accessibilityLabel="The latest calls">
        {shown.length === 0 ? <Tx style={T.foot}>No calls yet.</Tx> : null}
        {shown.map((c, i) => (
          <View key={`${c.at}-${i}`} style={s.item}>
            <View style={[s.itemDot, { backgroundColor: c.out ? C.stop : C.go }]} />
            <Tx style={[T.sub, T.num, c.out && { color: C.ink }]} numberOfLines={1}>{`${c.out ? 'Out' : 'In'} · ${cm(c.margin)} · ${c.line}`}</Tx>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={boxStyle(stage)}>
        {!paused ? <View style={[StyleSheet.absoluteFill, { backgroundColor: seeing ? 'rgba(0, 0, 0, 0.15)' : 'rgba(0, 0, 0, 0.6)' }]} /> : null}
        <Svg width={stage.w} height={stage.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          {outline
            ? lineSegments().map(([a, b], i) => {
              const p = map.toView(applyH(cal.H, a[0], a[1]).u, applyH(cal.H, a[0], a[1]).v);
              const q = map.toView(applyH(cal.H, b[0], b[1]).u, applyH(cal.H, b[0], b[1]).v);
              return <Line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={paused ? C.warn : 'rgba(48, 209, 88, 0.85)'} strokeWidth={2} strokeLinecap="round" />;
            })
            : null}
          {seeing && map && !paused ? view.current.track.map((p, i) => { const P = map.toView(p.u, p.v); return <Circle key={`t${i}`} cx={P.x} cy={P.y} r={2.5} fill={C.cyan} />; }) : null}
          {seeing && map && !paused ? view.current.cands.map((p, i) => { const P = map.toView(p.u, p.v); return <Circle key={`c${i}`} cx={P.x} cy={P.y} r={7} fill="none" stroke={C.ball} strokeWidth={2} />; }) : null}
        </Svg>
        {showLast && !paused ? (
          <View style={[StyleSheet.absoluteFill, s.lastWrap]} pointerEvents="none" accessible accessibilityLiveRegion="assertive" accessibilityLabel={`${last.out ? 'Out' : 'In'} by ${cm(last.margin)}, ${last.line}, ${last.half} half`}>
            <Tx style={[s.last, { fontSize: big, lineHeight: big * 1.05, color: last.out ? C.stop : C.go }]} maxFontSizeMultiplier={1}>{last.out ? 'OUT' : 'IN'}</Tx>
            <View style={s.lastSub}>
              <Tx style={[T.head, T.num]} numberOfLines={1}>{`${last.out ? 'Out' : 'In'} by ${cm(last.margin)} · ${last.line} · ${last.half} half`}</Tx>
            </View>
          </View>
        ) : null}
        <TopCorners
          left={(
            <View style={[s.pill, { backgroundColor: paused ? '#8A6A00' : '#C8261F' }]} accessible accessibilityLabel={paused ? 'Calls paused' : 'Calling'}>
              {paused ? null : <View style={s.pillDot} />}
              <Tx style={s.pillText}>{paused ? 'Paused' : 'Calling'}</Tx>
            </View>
          )}
        />
      </View>

      {paused ? (
        <StepPanel
          frame={frame}
          title="The phone moved"
          tone="warn"
          text={ready
            ? 'Calls are paused. If the yellow lines still sit on the court’s lines, carry on. If not, mark the court again.'
            : 'Calls are paused. Turn the phone back on its side, as it was when you marked the court.'}
        >
          <Button title="Still Lined Up" kind="primary" disabled={!ready} onPress={resume} />
          <Button title="Mark Again" onPress={() => go('mark')} />
        </StepPanel>
      ) : (
        <View style={[boxStyle(panel), s.panel, column ? s.column : s.row]}>
          {tally}
          <View style={column ? s.controls : s.controlsRow}>
            {tools}
            <Button title="Stop" kind="stop" onPress={stop} label="Stop Calling" style={column ? null : s.stopRow} />
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: C.card, borderRadius: 20, padding: 16 },
  column: { justifyContent: 'space-between', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  tally: { flex: 1, gap: 4, overflow: 'hidden' },
  list: { gap: 4, marginTop: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 20 },
  itemDot: { width: 8, height: 8, borderRadius: 4 },
  controls: { gap: 14 },
  controlsRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stopRow: { width: 100 },
  tools: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  tool: { minWidth: 52, alignItems: 'center', gap: 4 },
  toolDisc: { width: SIZE.control, height: SIZE.control, borderRadius: SIZE.control / 2, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' },
  toolOn: { backgroundColor: C.ink },
  toolText: { color: C.dim, fontSize: 12, fontWeight: '500' },
  lastWrap: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  last: { fontWeight: '900', letterSpacing: 2, textAlign: 'center' },
  lastSub: { height: 32, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(0, 0, 0, 0.72)' },
  pill: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 16 },
  pillDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' },
  pillText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
