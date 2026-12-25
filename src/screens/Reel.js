/* A match's reel: it plays as it will be, with what is in it to choose, then is filmed on this iPhone, in the time it
   takes to play, and handed to iOS's share sheet. Nothing is sent anywhere until then. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { bytes, have } from '../../modules/umpire';
import { sayable, takes, words } from '../core/calls';
import { spokenNames } from '../core/match';
import { recordingsOf } from '../core/names';
import { bodyRows, MUSIC, openingCall, reelOf } from '../core/reel';
import { stayAwake } from '../awake';
import { previewMake } from '../preview';
import { hasName, useUmpire } from '../umpire';
import { Studio } from '../ui/Studio';
import { ArrowIcon, CloseIcon } from '../ui/icons';
import { Divider, Group, SwitchRow, Tx, useReduceMotion } from '../ui/kit';
import { Page, useShape } from '../ui/layout';
import { themed, useType } from '../ui/theme';
import { dayOf, stampOf } from '../when';

const there = (id) => have([id]).size === 1;
// the umpire's own call of the result, as recordings and in words
function callOf(match) {
  const names = spokenNames(match.setup);
  const call = sayable(openingCall(match, names.map(hasName)), there);
  const pick = takes(there);
  return { words: words(call), ids: recordingsOf(call, names).map((sentence) => sentence.map(pick)) };
}
const WRONG = {
  away: 'Umpire has to stay in front while the reel is made. Try again.',
  unsupported: 'This iPhone can’t make a reel. It needs iOS 16.4 or later.',
  full: 'The reel couldn’t be saved. Free some space on this iPhone, then try again.',
};

export default function Reel({ go, id }) {
  const T = useType();
  const s = useS();
  const still = useReduceMotion();
  const { h } = useShape();
  const { matches, recorded } = useUmpire();
  const match = matches.find((m) => m.id === id);
  const [music, setMusic] = useState(true);
  const [call, setCall] = useState(true);
  const [effort, setEffort] = useState(false);
  const [at, setAt] = useState(null); // how far along the film is, 0 to 1
  const [note, setNote] = useState('');
  const studio = useRef(null);

  const content = useMemo(() => (match ? reelOf(match, { day: dayOf(match.id), effort }) : null), [match, effort]);
  const said = useMemo(() => (match ? callOf(match) : { words: '', ids: [] }), [match, recorded]);
  useEffect(() => {
    // a simulator asked to make one as it opens (preview.js)
    const asked = previewMake ? setTimeout(make, 4000) : null;
    return () => { clearTimeout(asked); stayAwake(false); };
  }, []);
  if (!content) return null;
  const measured = bodyRows(match.body).length > 0;
  const seconds = Math.round(content.scenes.reduce((n, x) => n + x.ms, 0) / 1000);

  async function make() {
    setNote('');
    setAt(0);
    stayAwake(true);
    try {
      const track = music ? await bytes(`music_${MUSIC.find((n) => n >= seconds) || MUSIC[0]}`) : null;
      const voice = call ? await Promise.all(said.ids.map((sentence) => Promise.all(sentence.map(async (r) => ({ data: await bytes(r) }))))) : [];
      const made = await studio.current.make({ name: `Umpire ${stampOf(match.id)}`, music: track, call: voice, onProgress: setAt });
      if (made.silent) setNote('The sound couldn’t be played, so this reel has none.');
      Share.share({ url: made.uri }).catch(() => {});
    } catch (e) {
      if (e.message !== 'cancelled') setNote(WRONG[e.message] || 'The reel couldn’t be made. Try again.');
    }
    stayAwake(false);
    setAt(null);
  }
  const making = at != null;
  return (
    <Page
      title="Reel"
      onBack={() => { if (making) studio.current.cancel(); go('match', id); }}
      lede={`${seconds} seconds, made on this iPhone.`}
      actions={{ main: making ? { title: 'Cancel', icon: CloseIcon, onPress: () => studio.current.cancel() } : { title: 'Make the Reel', icon: ArrowIcon, onPress: make } }}
    >
      <View style={[s.film, { height: Math.max(240, Math.min(440, h - 120)) }]}><Studio ref={studio} content={content} still={still && !making} style={s.view} /></View>
      {making ? (
        <View style={s.making} accessible accessibilityRole="progressbar" accessibilityLabel="Making the reel" accessibilityValue={{ min: 0, max: 100, now: Math.round(at * 100) }}>
          <View style={s.track}><View style={[s.done, { width: `${at * 100}%` }]} /></View>
          <Tx style={T.sub}>{`Making the reel… ${Math.max(0, Math.ceil(seconds * (1 - at)))} seconds left`}</Tx>
        </View>
      ) : (
        <>
          {note ? <Tx style={T.sub} accessibilityLiveRegion="polite">{note}</Tx> : null}
          <Group title="Sound">
            <SwitchRow title="Music" value={music} onChange={setMusic} />
            {said.ids.length ? <Divider /> : null}
            {said.ids.length ? <SwitchRow title="The Umpire’s Call" detail={said.words} value={call} onChange={setCall} /> : null}
          </Group>
          {measured ? (
            <Group title="From Apple Watch" footer="Calories, heart rate and distance, as measured on your wrist.">
              <SwitchRow title="Your Effort" value={effort} onChange={setEffort} />
            </Group>
          ) : null}
        </>
      )}
    </Page>
  );
}

const useS = themed((C) => StyleSheet.create({
  film: { alignSelf: 'center', aspectRatio: 9 / 16, borderRadius: 18, overflow: 'hidden', backgroundColor: '#1F4D37' },
  view: { flex: 1 },
  making: { gap: 10 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.raised, overflow: 'hidden' },
  done: { height: 8, borderRadius: 4, backgroundColor: C.green },
}));
