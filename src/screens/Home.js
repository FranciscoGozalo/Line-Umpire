/* The first screen: what the app does, the few choices it needs before setting up, and the way in. On an iPhone Duo
   that is open, the first screen is for looking back (Review.js) and this page is opened from there: onBack is the
   way back to it.

   Its ways on are described once (Page's actions) and the page puts them where the screen's shape has room: Set Up
   pinned at the foot, Back to Checks beside it, Sessions, Test Clips and Try It Here as rows under Spoken Directions;
   or all of them in the strip down the side of an iPhone Duo that is closed and upright. Sessions (looking back over
   the calls, Review.js) is left out where this page was opened from there, on an iPhone Duo that is open. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ArrowIcon, ChecksIcon, ClipIcon, PlayIcon, SessionsIcon } from '../ui/icons';
import { Group, Segmented, SwitchRow, T, Tx } from '../ui/kit';
import { ListedActions, Page } from '../ui/layout';

const CAMERAS = {
  front: 'On a MagSafe mount with the screen facing the court, so you can read it while you aim. 120 frames a second.',
  back: 'The sharpest picture, up to 240 frames a second. The screen faces away from you.',
  backWide: 'Sees the whole court from close to the baseline, with less detail.',
};

export default function Home({ go, settings, setSettings, cal, version, onBack }) {
  const set = (k) => (v) => setSettings({ ...settings, [k]: v });
  return (
    <Page
      title="Line Umpire"
      onBack={onBack}
      lede="Put the phone on the back fence, behind the middle of the baseline, and it calls the lines out loud through your speaker. Rally balls only: serves are not called yet."
      actions={{
        main: { title: 'Set Up', icon: ArrowIcon, onPress: () => go('speaker') },
        others: [
          onBack ? null : { title: 'Sessions', icon: SessionsIcon, detail: 'Every call of each session, from above.', onPress: () => go('review'), listed: true },
          { title: 'Test Clips', icon: ClipIcon, onPress: () => go('clips'), listed: true },
          { title: 'Try It Here', icon: PlayIcon, detail: 'A made-up rally, to hear the calls and see the screen without a court.', onPress: () => go('demo'), listed: true },
          cal && cal.ok ? { title: 'Back to Checks', icon: ChecksIcon, onPress: () => go('checks') } : null,
        ],
      }}
      note={<Tx style={[T.foot, s.version]}>{`Version ${version}`}</Tx>}
    >
      <Group title="Camera" footer={CAMERAS[settings.camera]}>
        <View style={s.inset}>
          <Segmented label="Camera" value={settings.camera} onChange={set('camera')} options={[['front', 'Front'], ['back', 'Back'], ['backWide', 'Back Wide']]} />
        </View>
      </Group>
      <Group title="Lines">
        <View style={s.inset}>
          <Segmented label="Lines" value={settings.lines} onChange={set('lines')} options={[['singles', 'Singles'], ['doubles', 'Doubles']]} />
        </View>
      </Group>
      <Group>
        <SwitchRow title="Spoken Directions" detail="The phone talks you through setting up." value={!!settings.voice} onChange={set('voice')} />
        <ListedActions />
      </Group>
    </Page>
  );
}

const s = StyleSheet.create({
  inset: { padding: 12 },
  version: { textAlign: 'center' },
});
