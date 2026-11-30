/* The first screen: what the app does, the few choices it needs before setting up, and the way in. On an iPhone Duo
   that is open, the first screen is for looking back (Review.js) and this page is opened from there: onBack is the
   way back to it.

   Its ways on are described once (Page's actions) and the page puts them where the screen's shape has room: Set Up
   pinned at the foot, Back to Checks beside it, Match, Test Clips and Try It Here as rows under Spoken Directions;
   or all of them in the strip down the side of an iPhone Duo that is closed and upright. The ElevenLabs Key is a
   row of the page at every shape. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { scoreLine, sideNames, stateOf } from '../core/match';
import { ArrowIcon, ChecksIcon, ClipIcon, Disclosure, MatchIcon, PlayIcon } from '../ui/icons';
import { Divider, Group, Row, Segmented, SwitchRow, T, Tx } from '../ui/kit';
import { ListedActions, Page } from '../ui/layout';

const CAMERAS = {
  front: 'On a MagSafe mount with the screen facing the court, so you can read it while you aim. 120 frames a second.',
  back: 'The sharpest picture, up to 240 frames a second. The screen faces away from you.',
  backWide: 'Sees the whole court from close to the baseline, with less detail.',
};

export default function Home({ go, settings, setSettings, cal, version, onBack, match }) {
  const set = (k) => (v) => setSettings({ ...settings, [k]: v });
  const state = match ? stateOf(match) : null;
  const names = match ? sideNames(match.setup) : null;
  const matchDetail = !state
    ? 'Keep the score: the chair calls it after every point.'
    : state.over ? `Over: ${names[state.winner]} won.` : `In play: ${names[0]} v ${names[1]} · ${scoreLine(state)}`;
  return (
    <Page
      title="Line Umpire"
      onBack={onBack}
      lede="Put the phone on the back fence, behind the middle of the baseline, and it calls the lines out loud through your speaker. Rally balls only: serves are not called yet."
      actions={{
        main: { title: 'Set Up', icon: ArrowIcon, onPress: () => go('speaker') },
        others: [
          { title: 'Match', icon: MatchIcon, detail: matchDetail, onPress: () => go('match'), listed: true },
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
        <Divider />
        <Row title="ElevenLabs Key" detail="For the players’ names in The Tennis Broker voice." onPress={() => go('key')} chevron={<Disclosure />} />
      </Group>
    </Page>
  );
}

const s = StyleSheet.create({
  inset: { padding: 12 },
  version: { textAlign: 'center' },
});
