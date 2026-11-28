import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { audioRoute, battery, motion, say, thermalState } from '../../modules/line-umpire-camera';
import { expectations, framing, turnedBy } from '../core/guide';
import { Button, C, Panel, T } from '../ui/kit';

const SPEAKERS = ['BluetoothA2DPOutput', 'BluetoothLE', 'AirPlay', 'BluetoothHFP', 'CarAudio'];

function Row({ label, value, tone }) {
  return (
    <View style={s.row}>
      <Text style={T.dim}>{label}</Text>
      <Text style={[T.num, tone === 'good' && { color: C.go }, tone === 'warn' && { color: C.warn }]}>{value}</Text>
    </View>
  );
}

export default function Checks({ go, cal, settings, record, recording, status }) {
  const inset = useSafeAreaInsets();
  const [shake, setShake] = useState({ state: 'todo' });
  const [phone, setPhone] = useState({ battery: null, heat: 'nominal', route: { name: '', type: '' } });
  const timer = useRef(null);

  useEffect(() => {
    let live = true;
    const read = async () => {
      try {
        const b = await battery();
        if (live) setPhone({ battery: b, heat: thermalState(), route: audioRoute() });
      } catch (e) { /* not on this device */ }
    };
    read();
    const id = setInterval(read, 5000);
    return () => { live = false; clearInterval(id); if (timer.current) clearInterval(timer.current); };
  }, []);

  if (!cal || !cal.ok) {
    return (
      <View style={[StyleSheet.absoluteFill, s.center]}>
        <Panel style={{ gap: 10 }}>
          <Text style={T.body}>Mark the court first.</Text>
          <Button title="Mark the court" onPress={() => go('mark')} />
        </Panel>
      </View>
    );
  }

  const ex = expectations(cal);
  const fr = framing(cal);

  function testMount() {
    if (settings.voice) say('Give the fence a gentle shake, then let go.').catch(() => {});
    let first = null;
    let last = null;
    let most = 0;
    let n = 0;
    setShake({ state: 'testing' });
    timer.current = setInterval(() => {
      const g = motion();
      if (!g || g.gx == null) return;
      if (!first) first = g;
      last = g;
      most = Math.max(most, turnedBy(first, g));
      n++;
      if (n >= 90) {
        clearInterval(timer.current);
        timer.current = null;
        const settled = turnedBy(first, last);
        const verdict = settled > 0.4 ? 'moved' : most > 1.5 ? 'wobbly' : 'solid';
        setShake({ state: verdict, most, settled });
        const words = { moved: 'It moved. Aim it and mark the court again.', wobbly: 'It wobbles. Tighten the mount, then test again.', solid: 'Mount is solid.' };
        if (settings.voice) say(words[verdict]).catch(() => {});
      }
    }, 50);
  }

  const lvl = phone.battery ? phone.battery.level : null;
  const batteryText = lvl == null || lvl < 0 ? 'unknown' : `${Math.round(lvl * 100)}%${phone.battery.state === 'charging' ? ', charging' : ''}`;
  const external = SPEAKERS.includes(phone.route.type);

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)' }]} />
      <ScrollView contentContainerStyle={[s.wrap, { paddingLeft: inset.left + 20, paddingRight: inset.right + 20 }]}>
        <Panel style={s.col}>
          <Text style={T.label}>Step 4 of 4 · Checks</Text>
          <Text style={T.h2}>Where the phone is</Text>
          <Row label="Height" value={`${cal.height.toFixed(2)} m`} tone={cal.height >= 2.5 ? 'good' : cal.height < 1.8 ? 'warn' : null} />
          <Row label="Off the middle" value={`${Math.abs(cal.x).toFixed(1)} m`} tone={Math.abs(cal.x) <= 1.5 ? 'good' : null} />
          <Row label="Fence behind the baseline" value={`${cal.back.toFixed(1)} m`} />
          <Row label="Line crossings found" value={cal.refined ? `${cal.found} of ${cal.expected || cal.found}` : 'none used'} tone={cal.refined ? 'good' : 'warn'} />
          <Row label="Typical miss, near half" value={ex.nearCm ? `±${ex.nearCm.toFixed(1)} cm` : '–'} />
          <Row label="Typical miss, far half" value={ex.farCm ? `±${Math.round(ex.farCm)} cm` : 'rough'} tone={ex.farCm && ex.farCm <= 8 ? 'good' : 'warn'} />
          <Text style={[T.dim, { marginTop: 4 }]}>{fr.text}</Text>
          {ex.advice.map((a, i) => <Text key={i} style={[T.dim, { color: C.warn }]}>{a}</Text>)}
          <Text style={[T.dim, s.small]}>The typical miss comes from the simulator, for a court this size in the picture. Real play will tell.</Text>
        </Panel>
        <Panel style={s.col}>
          <Text style={T.h2}>Before you play</Text>
          <Row
            label="Mount"
            value={{ todo: 'not tested', testing: 'shake the fence…', solid: 'solid', wobbly: 'wobbles: tighten it', moved: 'it moved: aim again' }[shake.state]}
            tone={shake.state === 'solid' ? 'good' : shake.state === 'todo' || shake.state === 'testing' ? null : 'warn'}
          />
          <Row label="Speaker" value={external ? phone.route.name : 'the phone’s own'} tone={external ? 'good' : 'warn'} />
          <Row label="Battery" value={batteryText} tone={lvl != null && lvl >= 0 && lvl < 0.3 && phone.battery.state !== 'charging' ? 'warn' : null} />
          <Row label="Temperature" value={{ nominal: 'normal', fair: 'warm', serious: 'hot', critical: 'too hot' }[phone.heat] || phone.heat} tone={phone.heat === 'nominal' ? 'good' : 'warn'} />
          <Row label="Camera" value={status ? `${status.fps} fps` : '–'} />
          <View style={s.buttons}>
            {shake.state === 'moved' ? (
              <Button title="Aim again" small onPress={() => go('aim')} />
            ) : (
              <Button title={shake.state === 'testing' ? 'Testing…' : 'Test the mount'} small disabled={shake.state === 'testing'} onPress={testMount} />
            )}
            <Button title={recording ? 'Recording…' : 'Record a test clip'} kind="ghost" small disabled={!!recording} onPress={() => record(30)} />
          </View>
          <View style={s.buttons}>
            <Button title="Mark again" kind="ghost" small onPress={() => go('mark')} />
            <View style={{ flex: 1 }} />
            <Button title="Start calling" kind="go" onPress={() => go('calling')} />
          </View>
        </Panel>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  wrap: { flexGrow: 1, flexDirection: 'row', gap: 16, paddingVertical: 16, alignItems: 'flex-start' },
  col: { flex: 1, gap: 7 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' },
  small: { fontSize: 12, marginTop: 4 },
});
