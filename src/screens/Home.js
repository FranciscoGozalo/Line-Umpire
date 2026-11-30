/* The first screen: what the app does, the few choices it needs before setting up, and the way in. On an iPhone Duo
   that is open, the first screen is for looking back (Review.js) and this page is opened from there: onBack is the
   way back to it.

   Its ways on are described once (Page's actions) and the page puts them where the screen's shape has room: Set Up
   pinned at the foot, Back to Checks beside it, Sessions, Match, Share With Another Phone and Follow Another Phone
   (the live link), Test Clips and Try It Here as rows under Spoken Directions. In the strip down the side of an
   iPhone Duo that is closed and upright there is room for three discs above Set Up: Sessions, Match and Back to
   Checks are discs there, and the live link's two, Test Clips and Try It Here stay rows of the page (spare), whether
   or not a court is kept, so the strip is the same every time. Sessions (looking back over the calls, Review.js) is
   left out where this page was opened from there, on an iPhone Duo that is open. The
   ElevenLabs Key is a row of the page at every shape.

   Its hero, where there is something to show (ui/feature.js): the court kept, ready to call, and the match in play
   with its score.

   Neural Ball Finder, under Lines, only where the build has the ball network (can('ballNet'): 0.3.0 on; never on
   0.2.0, where the page is exactly as it was): each ball is checked by the network before it is called
   (docs/ball-net.md). Off until turned on, and remembered with the camera and the lines (settings.ballNet). */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { can } from '../../modules/line-umpire-camera';
import { scoreLine, sideNames, stateOf } from '../core/match';
import { useShare } from '../live';
import { ArrowIcon, ChecksIcon, ClipIcon, Disclosure, KeyIcon, LiveIcon, MatchIcon, PlayIcon, QrIcon, SessionsIcon } from '../ui/icons';
import { F, FeatureCard } from '../ui/feature';
import { Divider, Group, Row, Segmented, SwitchRow, Tx } from '../ui/kit';
import { ListedActions, Page } from '../ui/layout';
import { themed, useType } from '../ui/theme';

const CAMERAS = {
  front: 'On a MagSafe mount with the screen facing the court, so you can read it while you aim. 120 frames a second.',
  back: 'The sharpest picture, up to 240 frames a second. The screen faces away from you.',
  backWide: 'Sees the whole court from close to the baseline, with less detail.',
};

// What Share With Another Phone says under it, as the link is.
const SHARING = {
  on: 'Sharing now: another phone can follow the calls.',
  offline: 'Sharing, but not getting through just now.',
  starting: 'Opening a link…',
};

const CAMERA_NAMES = { front: 'Front camera', back: 'Back camera', backWide: 'Back Wide camera' };

// What Neural Ball Finder does, under its switch.
export const NEURAL = 'A new neural network checks each ball before it’s called: compare its sessions with the standard finder’s.';

/* The page's hero: the court kept from setting up, so calling is a check away, and the match in play with its score
   (the score as the chair calls it, in lime). Nothing, until there is one or the other. */
function Ready({ court, settings, state, names }) {
  const s = useS();
  const inPlay = !!state && !state.over;
  if (!court && !inPlay) return null;
  const lines = settings.lines === 'doubles' ? 'Doubles' : 'Singles';
  return (
    <FeatureCard style={s.hero}>
      {court ? (
        <View style={s.heroPart} accessible accessibilityLabel={`Ready to call. The court is set. ${CAMERA_NAMES[settings.camera] || 'Camera'}, ${lines}.`}>
          <Tx style={F.caps}>Ready to Call</Tx>
          <Tx style={F.title}>The court is set</Tx>
          <Tx style={F.line}>{`${CAMERA_NAMES[settings.camera] || 'Camera'} · ${lines}`}</Tx>
        </View>
      ) : null}
      {court && inPlay ? <View style={F.rule} /> : null}
      {inPlay ? (
        <View style={s.heroPart} accessible accessibilityLabel={`Match in play: ${names[0]} against ${names[1]}, ${scoreLine(state)}.`}>
          <Tx style={F.caps}>Match in Play</Tx>
          <Tx style={F.name} numberOfLines={1}>{`${names[0]} v ${names[1]}`}</Tx>
          <Tx style={F.figure} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{scoreLine(state)}</Tx>
        </View>
      ) : null}
    </FeatureCard>
  );
}

export default function Home({ go, settings, setSettings, cal, version, onBack, match, openShare, initial }) {
  const T = useType();
  const s = useS();
  const live = useShare();
  const share = (initial && initial.shareMade) || live;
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
      lede="Put the phone on the back fence, behind the middle of the baseline, and it calls the lines out loud through your speaker: “Out” in a rally, “Fault” for a serve that misses its box."
      actions={{
        main: { title: 'Set Up', icon: ArrowIcon, onPress: () => go('speaker') },
        others: [
          onBack ? null : { title: 'Sessions', icon: SessionsIcon, detail: 'Every call of each session, from above.', onPress: () => go('review'), listed: true },
          { title: 'Match', icon: MatchIcon, detail: matchDetail, onPress: () => go('match'), listed: true },
          // the live link: a second phone sees the calls, and keeps the score (README, "Second phone")
          { title: 'Share With Another Phone', icon: QrIcon, detail: SHARING[share.phase] || 'A link and a QR code: another phone sees the calls and keeps the score.', onPress: openShare, listed: true, spare: true },
          { title: 'Follow Another Phone', icon: LiveIcon, detail: 'See the calls of a phone on the fence, from its link.', onPress: () => go('follow'), listed: true, spare: true },
          { title: 'Test Clips', icon: ClipIcon, onPress: () => go('clips'), listed: true, spare: true },
          { title: 'Try It Here', icon: PlayIcon, detail: 'A made-up rally, to hear the calls and see the screen without a court.', onPress: () => go('demo'), listed: true, spare: true },
          cal && cal.ok ? { title: 'Back to Checks', icon: ChecksIcon, onPress: () => go('checks') } : null,
        ],
      }}
      note={<Tx style={[T.foot, s.version]}>{`Version ${version}`}</Tx>}
    >
      <Ready court={!!(cal && cal.ok)} settings={settings} state={state} names={names} />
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
      {can('ballNet') ? (
        <Group footer={NEURAL}>
          <SwitchRow title="Neural Ball Finder" value={settings.ballNet === true} onChange={set('ballNet')} />
        </Group>
      ) : null}
      <Group>
        <SwitchRow title="Spoken Directions" detail="The phone talks you through setting up." value={!!settings.voice} onChange={set('voice')} />
        <ListedActions />
        <Divider />
        <Row title="ElevenLabs Key" icon={KeyIcon} detail="For the players’ names in The Tennis Broker voice." onPress={() => go('key')} chevron={<Disclosure />} />
      </Group>
    </Page>
  );
}

const useS = themed(() => StyleSheet.create({
  inset: { padding: 12 },
  version: { textAlign: 'center' },
  hero: { paddingHorizontal: 20, paddingVertical: 18, gap: 14 },
  heroPart: { gap: 3 },
}));
