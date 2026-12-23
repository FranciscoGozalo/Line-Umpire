/* Calls: whether the score is called, from which of the two, and what of it. */
import React from 'react';
import { route, watch } from '../../modules/umpire';
import { changeSettings, sample, useUmpire } from '../umpire';
import { CallIcon, KeyIcon, Disclosure } from '../ui/icons';
import { Divider, Group, Row, Segmented, SwitchRow } from '../ui/kit';
import { Page } from '../ui/layout';

export default function Calls({ go }) {
  const { settings } = useUmpire();
  const paired = watch().paired;
  const speaker = route().name;
  return (
    <Page title="Calls" onBack={() => go('home')} lede="The umpire speaks in The Tennis Broker voice, on iPhone and Apple Watch.">
      <Group title="What Is Called">
        <SwitchRow title="Call the Score" value={settings.calls} onChange={(calls) => changeSettings({ calls })} />
        <Divider />
        <SwitchRow title="Change of Ends" detail="“Change ends.” after every odd game." value={settings.ends} onChange={(ends) => changeSettings({ ends })} />
      </Group>
      <Group title="Where It’s Heard" footer={speaker ? `iPhone’s sound goes to ${speaker}. For a whole court, connect a Bluetooth speaker.` : 'For a whole court, connect a Bluetooth speaker to iPhone.'}>
        <Row title="Hear a Call" icon={CallIcon} tint onPress={sample} />
      </Group>
      {paired ? (
        <Group title="Apple Watch" footer="With iPhone out of reach, Apple Watch always speaks itself. A match recorded as a workout keeps the score on screen, and is added to Fitness.">
          <Row title="Speak From" right={<Segmented snug label="Speak From" value={settings.from} onChange={(from) => changeSettings({ from })} options={[['iphone', 'iPhone'], ['watch', 'Apple Watch']]} />} />
          <Divider />
          <SwitchRow title="Match as a Workout" value={settings.workout} onChange={(workout) => changeSettings({ workout })} />
        </Group>
      ) : null}
      <Group>
        <Row title="Names" detail="Players’ names in The Tennis Broker voice." icon={KeyIcon} onPress={() => go('names')} chevron={<Disclosure />} />
      </Group>
    </Page>
  );
}
