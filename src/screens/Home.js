import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, C, Panel, Segmented, T } from '../ui/kit';

export default function Home({ go, settings, setSettings, cal }) {
  const inset = useSafeAreaInsets();
  const set = (k) => (v) => setSettings({ ...settings, [k]: v });
  return (
    <ScrollView contentContainerStyle={[s.wrap, { paddingLeft: inset.left + 28, paddingRight: inset.right + 28 }]}>
      <View style={s.left}>
        <Text style={T.label}>Version 1 · TestFlight</Text>
        <Text style={T.h1}>Line Umpire</Text>
        <Text style={[T.dim, s.lede]}>
          Put the phone on the back fence, behind the middle of the baseline, and it calls the lines out loud through your
          speaker. It calls rally balls against the baselines and sidelines. Serves are not called yet.
        </Text>
        <View style={s.actions}>
          <Button title="Set up" kind="go" onPress={() => go('speaker')} />
          {cal && cal.ok ? <Button title="Back to calling" onPress={() => go('checks')} /> : null}
        </View>
      </View>
      <Panel style={s.right}>
        <Text style={T.label}>Camera</Text>
        <Segmented
          value={settings.camera}
          onChange={set('camera')}
          options={[['front', 'Front'], ['back', 'Back'], ['backWide', 'Back wide']]}
        />
        <Text style={T.dim}>
          {settings.camera === 'front'
            ? 'Front: on a MagSafe mount with the screen facing the court, so you can read it while you aim. 120 frames a second.'
            : settings.camera === 'back'
              ? 'Back main camera: the sharpest picture, up to 240 frames a second. The screen faces away from you.'
              : 'Back wide lens: sees the whole court from close to the baseline, with less detail.'}
        </Text>
        <Text style={[T.label, s.gap]}>Lines</Text>
        <Segmented value={settings.lines} onChange={set('lines')} options={[['singles', 'Singles'], ['doubles', 'Doubles']]} />
        <Text style={[T.label, s.gap]}>Spoken directions while you set up</Text>
        <Segmented value={settings.voice ? 'on' : 'off'} onChange={(v) => setSettings({ ...settings, voice: v === 'on' })} options={[['on', 'On'], ['off', 'Off']]} />
        <View style={s.gap}>
          <Button title="Test clips" kind="ghost" small onPress={() => go('clips')} />
        </View>
      </Panel>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 24, gap: 28, backgroundColor: C.bg },
  left: { flex: 1.2, gap: 10 },
  lede: { maxWidth: 460, fontSize: 16, lineHeight: 23 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  right: { flex: 1, gap: 10 },
  gap: { marginTop: 8 },
});
