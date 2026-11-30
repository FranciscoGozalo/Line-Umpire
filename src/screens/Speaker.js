/* Step 1: where the calls will be heard. It shows where sound goes now, Apple's own button chooses the speaker, and
   a test call proves it: the chair's "You will hear the calls from here." and an "Out", as calling will say them. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { audioRoute, RoutePicker } from '../../modules/line-umpire-camera';
import { hush, sayChair, sayLine } from '../voice';
import { ArrowIcon, SpeakerBox } from '../ui/icons';
import { C, Divider, Group, Row, T, Tx } from '../ui/kit';
import { Page } from '../ui/layout';

export const SPEAKERS = ['BluetoothA2DPOutput', 'BluetoothLE', 'AirPlay', 'BluetoothHFP', 'CarAudio'];

export default function Speaker({ go }) {
  const [route, setRoute] = useState({ name: '', type: '' });
  useEffect(() => {
    const read = () => { try { setRoute(audioRoute()); } catch (e) { /* not on this device */ } };
    read();
    const id = setInterval(read, 1000);
    // the test call's "Out" waits its turn: it isn't said once the page is left
    return () => { clearInterval(id); hush(); };
  }, []);
  const external = SPEAKERS.includes(route.type);
  const name = external ? route.name || 'Your speaker' : 'The phone’s own speaker';
  return (
    <Page
      title="Speaker"
      step={1}
      onBack={() => go('home')}
      lede="Turn your Bluetooth speaker on and put it by the net post, facing the court."
      actions={{ main: { title: 'Continue', icon: ArrowIcon, onPress: () => go('aim') } }}
    >
      <Group
        title="The calls will come from"
        footer={external ? null : 'The first time, pair the speaker in Settings › Bluetooth. After that it connects by itself.'}
      >
        <View style={s.now} accessible accessibilityLabel={`The calls will come from ${name}`} accessibilityLiveRegion="polite">
          <View style={[s.badge, { backgroundColor: external ? 'rgba(48, 209, 88, 0.16)' : 'rgba(255, 214, 10, 0.14)' }]}>
            <SpeakerBox color={external ? C.go : C.warn} />
          </View>
          <View style={s.nowText}>
            <Tx style={[T.title, { color: external ? C.go : C.warn }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{name}</Tx>
            <Tx style={T.sub}>{external ? 'Connected.' : 'No Bluetooth speaker is connected.'}</Tx>
          </View>
        </View>
        <Divider />
        <Row
          title="Choose a Speaker"
          right={<View style={s.picker}><RoutePicker style={s.pickerInner} /></View>}
        />
        <Divider />
        <Row title="Play a Test Call" tint onPress={() => { sayChair('test', { interrupt: true }); sayLine('firm', { inTurn: true }); }} />
      </Group>
    </Page>
  );
}

const s = StyleSheet.create({
  now: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  badge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  nowText: { flex: 1, gap: 2 },
  picker: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center', marginVertical: -4 },
  pickerInner: { width: 44, height: 44 },
});
