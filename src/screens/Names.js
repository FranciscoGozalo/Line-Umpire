/* The players' names, each recorded once in The Tennis Broker voice with the ElevenLabs key of Settings (src/names.js), and
   then said with no signal: by themselves for whoever is playing, or here. Until then the umpire calls the score without it. One that came out wrong is recorded again once it
   has been heard. */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { saidAs } from '../core/groups';
import { isOver, voices } from '../core/match';
import { nameId } from '../core/names';
import { keyNow } from '../elevenlabs';
import { hear, stopHearing, useHearing } from '../hearing';
import { recordName, STOPPED, useRecording, useStopped } from '../names';
import { previewHearing, previewKeys, previewScreen } from '../preview';
import { hasName, useUmpire } from '../umpire';
import { HearDisc } from '../ui/hear';
import { Disc, Row, Rows, Section, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useColours, useType } from '../ui/theme';
import { tick } from '../ui/touch';

export default function Names({ back }) {
  const C = useColours();
  const T = useType();
  const { match, setup, people, links } = useUmpire();
  const [voiced, setVoiced] = useState(previewKeys);
  const making = useRecording();
  const [last, setLast] = useState(previewHearing); // the name heard last
  const [stopped, setStopped] = useState(useStopped());
  const hearing = useHearing();
  useEffect(() => stopHearing, []);
  useEffect(() => { if (!previewScreen) keyNow().then((k) => setVoiced(!!k.key)).catch(() => {}); }, []);

  // everyone playing first, a pair by both names together ("Ana and Ben") and each by their own, then everyone else
  const list = [...new Set([...(match && !isOver(match) ? voices(match.setup) : []), ...voices(setup), ...people].filter(Boolean))];
  async function record(name, again) {
    if (making) return;
    stopHearing();
    setStopped(null);
    const state = await recordName(name, saidAs(name, links), again);
    if (state && state !== 'ready') setStopped(state);
  }
  return (
    <Page
      title="Players’ Names"
      onBack={back}
      left={(
        <View>
          {stopped || (!voiced && list.length) ? <Tx style={[T.soft, { marginBottom: 16 }, stopped && { color: C.danger }]} accessibilityLiveRegion="polite">{STOPPED[stopped || 'none']}</Tx> : null}
          {list.length ? (
            <Section footer="Whoever you choose to play is recorded once with your ElevenLabs credits, then said with no signal.">
              <Rows>
                {list.map((name) => {
                  const there = hasName(name);
                  const on = hearing && hearing.id === name ? hearing : null;
                  const busy = making === name;
                  return [
                    <Row
                      key={name}
                      title={name}
                      left={<Disc name={name} />}
                      label={there ? `${on ? 'Stop' : 'Hear'} ${name}` : voiced ? `Record ${name}` : name}
                      right={busy ? <Tx style={T.soft}>Recording…</Tx> : there ? <HearDisc of={on} /> : voiced ? <Tx style={[T.body, { color: C.you, fontWeight: '500' }]}>Record</Tx> : null}
                      onPress={busy ? null : there ? () => { tick(); setLast(name); hear(name, [[nameId(name)]]); } : voiced ? () => record(name) : null}
                    />,
                    there && voiced && last === name && !busy ? <Row key={`${name} again`} title="Record Again" step disabled={!!making} onPress={() => record(name, true)} label={`Record ${name} again`} /> : null,
                  ];
                })}
              </Rows>
            </Section>
          ) : <Tx style={T.say}>Once there are players, their names can be recorded here for the umpire to call.</Tx>}
        </View>
      )}
    />
  );
}
