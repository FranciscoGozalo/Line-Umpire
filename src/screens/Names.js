/* The players' names, each in a sentence of the umpire's as a match has it, recorded in The Tennis Broker voice with the ElevenLabs key of
   Settings (src/names.js): by themselves for whoever is playing, or here. Until then the umpire calls the score without the name. One that came
   out wrong is recorded again once it has been heard, as it is written or, with Say It As, typed the way it sounds (Shiv-awn for Siobhan),
   as The Tennis Broker has for its players. */
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { isOver, voices } from '../core/match';
import { inPlay } from '../core/naming';
import { keyNow } from '../elevenlabs';
import { hear, stopHearing, useHearing } from '../hearing';
import { recordName, sayAs, STOPPED, useRecording, useStopped } from '../names';
import { previewHearing, previewKeys, previewScreen } from '../preview';
import { hasName, nameHeard, useUmpire } from '../umpire';
import { HearDisc } from '../ui/hear';
import { Disc, Row, Rows, Section, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { usePrompt } from '../ui/prompt';
import { useColours, useType } from '../ui/theme';
import { tick } from '../ui/touch';

export default function Names({ back }) {
  const C = useColours();
  const T = useType();
  const { match, setup, people, sayings } = useUmpire();
  const [prompt, box] = usePrompt();
  const [voiced, setVoiced] = useState(previewKeys);
  const making = useRecording();
  const [last, setLast] = useState(previewHearing); // the name heard last
  const [stopped, setStopped] = useState(useStopped());
  const hearing = useHearing();
  useEffect(() => stopHearing, []);
  useEffect(() => { if (!previewScreen) keyNow().then((k) => setVoiced(!!k.key)).catch(() => {}); }, []);

  // everyone playing first, a pair by both names together ("Ana and Ben") and each by their own, then everyone else: each as the umpire says
  // it, which is the first name
  const list = [...new Set([...(match && !isOver(match) ? voices(match.setup) : []), ...voices(setup), ...people.map((n) => inPlay(n))].filter(Boolean))];
  async function record(name, again) {
    if (making) return;
    stopHearing();
    setStopped(null);
    const state = await recordName(name, again);
    if (state && state !== 'ready') setStopped(state);
  }
  async function say(name, typed) {
    if (making) return;
    stopHearing();
    setStopped(null);
    const state = await sayAs(name, typed, list);
    if (state && state !== 'ready') setStopped(state);
  }
  const saidOf = (name) => sayings[name.toLowerCase()] || null;
  const askHow = (name) => prompt({ title: 'Say It As', message: `Type ${name} the way it sounds, like Shiv-awn for Siobhan. It’s recorded again.`, value: saidOf(name) || name, confirm: 'Record', onConfirm: (typed) => say(name, typed) });
  return (
    <>
    <Page
      title="Players’ Names"
      onBack={back}
      left={(
        <View>
          {stopped || (!voiced && list.length) ? <Tx style={[T.soft, { marginBottom: 16 }, stopped && { color: C.danger }]} accessibilityLiveRegion="polite">{STOPPED[stopped || 'none']}</Tx> : null}
          {list.length ? (
            <Section footer="Calls with a player’s name are recorded the first time a match needs them, using your ElevenLabs credits, and kept on this iPhone. If a name sounds wrong, play it, then choose Say It As.">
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
                      onPress={busy ? null : there ? () => { tick(); setLast(name); hear(name, [[nameHeard(name)]]); } : voiced ? () => record(name) : null}
                    />,
                    there && voiced && last === name && !busy ? <Row key={`${name} again`} title="Record Again" step disabled={!!making} onPress={() => record(name, true)} label={`Record ${name} again`} /> : null,
                    // a pair is said as each of its two is
                    there && voiced && last === name && !busy && !name.includes(' and ') ? <Row key={`${name} say`} title="Say It As" value={saidOf(name)} opens disabled={!!making} onPress={() => askHow(name)} label={`Say ${name} as${saidOf(name) ? `, ${saidOf(name)}` : ''}`} /> : null,
                  ];
                })}
              </Rows>
            </Section>
          ) : <Tx style={T.say}>Add players when you start a match. Then record their names here for the umpire to call.</Tx>}
        </View>
      )}
    />
    {box}
    </>
  );
}
