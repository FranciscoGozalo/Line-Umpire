/* The reminder to connect a speaker (Francisco, 26 December 2026: "add a bluetooth button on the app to remind the user to connect
   to a speaker"): the umpire speaks from this iPhone, which is hard to hear across a court. Pressed, it opens iPhone's own list of
   speakers. On New Match it stays, with the speaker's name once there is one; on the scoreboard it is there only until there is.
   A build before 1.3.0 has neither the list nor a word of what is connected, and no button. */
import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { onSpeaker, speaker } from '../../modules/umpire';
import { previewSpeaker } from '../preview';
import { Glass } from './glass';
import { LoudspeakerIcon, TickIcon } from './icons';
import { oneLine, Round, Tx } from './kit';
import { Picker } from './picker';
import { sizeFor } from './shape';
import { useColours } from './theme';

const now = () => (previewSpeaker ? { outside: true, name: previewSpeaker } : speaker());

// { outside, name }, and again as it changes; null where the build can't say.
export function useSpeaker() {
  const [to, setTo] = useState(now);
  useEffect(() => {
    const look = () => setTo(now());
    look();
    const stop = onSpeaker(look);
    // connected or gone while the app was away
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') look(); });
    return () => { stop(); sub.remove(); };
  }, []);
  return to;
}

// w: how wide it is, for a speaker with a long name
export function SpeakerCapsule({ to, w }) {
  const C = useColours();
  const words = to.outside ? to.name : 'Connect a Speaker';
  return (
    <View style={s.tall}>
      <Glass interactive={false} style={s.capsule}>
        <LoudspeakerIcon size={21} color={to.outside ? C.you : C.ink} />
        <Tx {...oneLine(0.7)} maxFontSizeMultiplier={1.25} style={[s.words, { color: C.ink, fontSize: sizeFor(words, w - 90, 16, 12) }]}>{words}</Tx>
        {to.outside ? <TickIcon size={17} color={C.you} /> : null}
      </Glass>
      <Picker label={to.outside ? `Connected to ${to.name}. Change Speaker` : 'Connect a Speaker'} />
    </View>
  );
}

export const SpeakerRound = ({ gone }) => <Round icon={LoudspeakerIcon} gone={gone} over={<Picker label="Connect a Speaker" />} />;

const s = StyleSheet.create({
  tall: { height: 50 },
  capsule: { flex: 1, borderRadius: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 16 },
  words: { fontWeight: '500', letterSpacing: -0.2, flexShrink: 1 },
});
