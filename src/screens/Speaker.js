import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { audioRoute, say, RoutePicker } from '../../modules/line-umpire-camera';
import { Button, C, Panel, T } from '../ui/kit';

const SPEAKERS = ['BluetoothA2DPOutput', 'BluetoothLE', 'AirPlay', 'BluetoothHFP', 'CarAudio'];

export default function Speaker({ go }) {
  const inset = useSafeAreaInsets();
  const [route, setRoute] = useState({ name: '', type: '' });
  useEffect(() => {
    const read = () => { try { setRoute(audioRoute()); } catch (e) { /* not on this device */ } };
    read();
    const id = setInterval(read, 1000);
    return () => clearInterval(id);
  }, []);
  const external = SPEAKERS.includes(route.type);
  return (
    <View style={[s.wrap, { paddingLeft: inset.left + 28, paddingRight: inset.right + 28 }]}>
      <View style={s.left}>
        <Text style={T.label}>Step 1 of 4</Text>
        <Text style={T.h1}>Speaker</Text>
        <Text style={[T.dim, s.lede]}>
          Turn your Bluetooth speaker on and put it by the net post, facing the court. The first time, pair it in
          Settings › Bluetooth; after that it connects by itself.
        </Text>
      </View>
      <Panel style={s.right}>
        <Text style={T.label}>The calls will come from</Text>
        <Text style={[T.h2, { color: external ? C.go : C.warn }]}>{external ? route.name || 'Your speaker' : 'The phone’s own speaker'}</Text>
        <Text style={T.dim}>{external ? 'Connected.' : 'No Bluetooth speaker is connected. Choose one below, or carry on with the phone’s speaker.'}</Text>
        <View style={s.row}>
          <View style={s.picker}><RoutePicker style={s.pickerInner} /></View>
          <Text style={T.dim}>Choose where the sound plays</Text>
        </View>
        <View style={s.row}>
          <Button title="Test" small onPress={() => say('You’ll hear the calls from here.')} />
          <View style={{ flex: 1 }} />
          <Button title="Back" kind="ghost" small onPress={() => go('home')} />
          <Button title="Next" kind="go" small onPress={() => go('aim')} />
        </View>
      </Panel>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 28, backgroundColor: C.bg },
  left: { flex: 1.1, gap: 10 },
  lede: { maxWidth: 440, fontSize: 16, lineHeight: 23 },
  right: { flex: 1, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  picker: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#2c2c2e', alignItems: 'center', justifyContent: 'center' },
  pickerInner: { width: 30, height: 30 },
});
