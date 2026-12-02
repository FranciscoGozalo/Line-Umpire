/* Step 4: what the phone has worked out about where it is, how close its calls should be, and a few things to check
   before you play: the mount (a shake test), the speaker, the battery, the heat. Where the phone is says whether the
   far baseline can be called from there (guide.js farBaseline: the net hides it from a phone too low, or a pixel
   covers too much of it), and if not, what would let it be ("Raise the phone about 30 cm to call it."). Then Start
   Calling. With Spoken Directions on, the shake test is talked through in The Tennis Broker voice (src/voice.js;
   core/directions.js), at once, as the iPhone voice said it before. */
import React, { useEffect, useRef, useState } from 'react';
import { audioRoute, battery, motion, thermalState } from '../../modules/line-umpire-camera';
import { expectations, farBaseline, farWords, framing, turnedBy } from '../core/guide';
import { Button, Group, Row, Rows, Tx } from '../ui/kit';
import { Page } from '../ui/layout';
import { useColours, useType } from '../ui/theme';
import { SPEAKERS } from './Speaker';
import { sayWords } from '../voice';

const MOUNT = { todo: 'Not tested', testing: 'Shake the fence…', solid: 'Solid', wobbly: 'Wobbles: tighten it', moved: 'It moved: aim again' };
const HEAT = { nominal: 'Normal', fair: 'Warm', serious: 'Hot', critical: 'Too hot' };

export default function Checks({ go, cal, settings, record, recording, status, initial }) {
  const C = useColours();
  const T = useType();
  const [shake, setShake] = useState((initial && initial.shake) || { state: 'todo' });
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
      <Page
        title="Checks"
        step={4}
        onBack={() => go('aim')}
        lede="Mark the court first: the checks are about the court the phone has found."
        primary={<Button title="Mark the Court" kind="primary" size="foot" onPress={() => go('mark')} />}
      />
    );
  }

  const ex = expectations(cal);
  const fr = framing(cal);
  // the far baseline: called, or not from here (hidden by the net, or too far), with what would let it be
  const far = farWords(farBaseline(cal));

  function testMount() {
    if (settings.voice) sayWords('Give the fence a gentle shake, then let go.', { interrupt: true });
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
        if (settings.voice) sayWords(words[verdict], { interrupt: true });
      }
    }, 50);
  }

  const lvl = phone.battery ? phone.battery.level : null;
  const batteryText = lvl == null || lvl < 0 ? 'Unknown' : `${Math.round(lvl * 100)}%${phone.battery.state === 'charging' ? ', charging' : ''}`;
  const external = SPEAKERS.includes(phone.route.type);
  const testing = shake.state === 'testing';

  return (
    <Page
      title="Checks"
      step={4}
      onBack={() => go('mark')}
      backLabel="Mark the Court Again"
      lede={fr.text}
      primary={<Button title="Start Calling" kind="primary" size="foot" onPress={() => go('calling')} />}
    >
      <Group
        title="Before you play"
        footer={shake.state === 'todo' ? 'To test the mount, give the fence a gentle shake when asked. The phone feels whether it comes back to where it was.' : null}
      >
        <Rows>
          <Row title="Mount" value={MOUNT[shake.state]} tone={shake.state === 'solid' ? 'good' : shake.state === 'todo' || testing ? null : 'warn'} />
          <Row title="Speaker" value={external ? phone.route.name || 'Your speaker' : 'The phone’s own'} tone={external ? 'good' : 'warn'} />
          <Row title="Battery" value={batteryText} tone={lvl != null && lvl >= 0 && lvl < 0.3 && phone.battery.state !== 'charging' ? 'warn' : null} />
          <Row title="Temperature" value={HEAT[phone.heat] || phone.heat} tone={phone.heat === 'nominal' ? 'good' : 'warn'} />
          <Row title="Camera" value={status ? `${status.fps} fps` : '–'} />
          {shake.state === 'moved'
            ? <Row title="Aim Again" tint onPress={() => go('aim')} />
            : <Row title={testing ? 'Testing the Mount…' : 'Test the Mount'} tint disabled={testing} onPress={testMount} />}
          <Row title={recording ? 'Recording a Test Clip…' : 'Record a Test Clip'} tint disabled={!!recording} onPress={() => record()} />
        </Rows>
      </Group>
      <Group
        title="Where the phone is"
        footer={ex.advice.length ? ex.advice.map((a, i) => <Tx key={i} style={[T.foot, { color: C.warn }]}>{a}</Tx>) : null}
      >
        <Rows>
          <Row title="Height" value={`${cal.height.toFixed(2)} m`} tone={cal.height >= 2.5 ? 'good' : cal.height < 1.8 ? 'warn' : null} />
          <Row title="Off the Middle" value={`${Math.abs(cal.x).toFixed(1)} m`} tone={Math.abs(cal.x) <= 1.5 ? 'good' : null} />
          <Row title="Fence Behind the Baseline" value={`${cal.back.toFixed(1)} m`} />
          <Row title="Far Baseline" value={far ? far.short : 'Called'} tone={far ? 'warn' : 'good'} />
          <Row title="Line Crossings Found" value={cal.refined ? `${cal.found} of ${cal.expected || cal.found}` : 'None used'} tone={cal.refined ? 'good' : 'warn'} />
        </Rows>
      </Group>
      <Group title="How close its calls should be" footer="A typical miss, from the simulator, for a court this size in the picture. Real play will tell.">
        <Rows>
          <Row title="Near Half" value={ex.nearCm ? `±${ex.nearCm.toFixed(1)} cm` : '–'} />
          <Row title="Far Half" value={ex.farCm ? `±${Math.round(ex.farCm)} cm` : 'Rough'} tone={ex.farCm && ex.farCm <= 8 ? 'good' : 'warn'} />
        </Rows>
      </Group>
    </Page>
  );
}
