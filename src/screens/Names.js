/* The players' names, each recorded once in The Tennis Broker voice with the ElevenLabs key of Settings (src/names.js), and
   then said with no signal. Until then the umpire calls the score without it. */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { saidAs } from '../core/groups';
import { voices } from '../core/match';
import { nameId } from '../core/names';
import { keyNow } from '../elevenlabs';
import { hear, stopHearing, useHearing } from '../hearing';
import { recordName } from '../names';
import { previewKeys, previewScreen } from '../preview';
import { hasName, useUmpire } from '../umpire';
import { HearDisc } from '../ui/hear';
import { Disc, Row, Rows, Section, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useColours, useType } from '../ui/theme';
import { tick } from '../ui/touch';

const STOPPED = {
  none: 'Add your ElevenLabs key in Settings to record names.',
  novoice: 'Your ElevenLabs account has no voice called The Tennis Broker.',
  refused: 'ElevenLabs didn’t accept your key. Paste it again in Settings.',
  offline: 'ElevenLabs couldn’t be reached. Try again in a moment.',
  busy_there: 'ElevenLabs is busy. Try again in a moment.',
  spent: 'Your ElevenLabs account has no credits left.',
  full: 'The recording couldn’t be saved. Free some space on this iPhone, then try again.',
  silent: 'That recording came back silent. Try again.',
};

export default function Names({ back }) {
  const C = useColours();
  const T = useType();
  const { match, people, links } = useUmpire();
  const [voiced, setVoiced] = useState(previewKeys);
  const [making, setMaking] = useState(null);
  const [stopped, setStopped] = useState(null);
  const hearing = useHearing();
  useEffect(() => stopHearing, []);
  useEffect(() => { if (!previewScreen) keyNow().then((k) => setVoiced(!!k.key)).catch(() => {}); }, []);

  // everyone in the match first, a pair by both names together ("Ana and Ben") and each by their own, then everyone else
  const list = [...new Set([...(match ? voices(match.setup) : []), ...people].filter(Boolean))];
  async function record(name) {
    if (making) return;
    setMaking(name);
    setStopped(null);
    const state = await recordName(name, saidAs(name, links));
    setMaking(null);
    if (state !== 'ready') setStopped(state);
  }
  return (
    <Page
      title="Players’ Names"
      onBack={back}
      left={(
        <View>
          {stopped || (!voiced && list.length) ? <Tx style={[T.soft, { marginBottom: 16 }, stopped && { color: C.danger }]} accessibilityLiveRegion="polite">{STOPPED[stopped || 'none']}</Tx> : null}
          {list.length ? (
            <Section footer="Each is recorded once with your ElevenLabs credits, then said with no signal.">
              <Rows>
                {list.map((name) => {
                  const there = hasName(name);
                  const on = hearing && hearing.id === name ? hearing : null;
                  return (
                    <Row
                      key={name}
                      title={name}
                      left={<Disc name={name} />}
                      label={there ? `${on ? 'Stop' : 'Hear'} ${name}` : voiced ? `Record ${name}` : name}
                      right={there ? <HearDisc of={on} /> : making === name ? <Tx style={T.soft}>Recording…</Tx> : voiced ? <Tx style={[T.body, { color: C.you, fontWeight: '500' }]}>Record</Tx> : null}
                      onPress={there ? () => { tick(); hear(name, [[nameId(name)]]); } : voiced ? () => record(name) : null}
                    />
                  );
                })}
              </Rows>
            </Section>
          ) : <Tx style={T.say}>Once there are players, their names can be recorded here for the umpire to call.</Tx>}
        </View>
      )}
    />
  );
}
