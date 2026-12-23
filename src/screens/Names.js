/* Names: the players' names in The Tennis Broker voice. Each is recorded once, on this iPhone, with an ElevenLabs key
   (src/names.js); until then the umpire calls the score without it. */
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { say } from '../../modules/umpire';
import { spokenNames } from '../core/match';
import { nameId } from '../core/names';
import { checkKey, forgetKey, keepKey, keyNow, recordName } from '../names';
import { pasted } from '../paste';
import { previewScreen } from '../preview';
import { hasName, useUmpire } from '../umpire';
import { CallIcon, KeyIcon } from '../ui/icons';
import { Divider, Group, Row, Tx } from '../ui/kit';
import { Page } from '../ui/layout';
import { useColours, useType } from '../ui/theme';

const WORDS = {
  none: 'Copy your key in ElevenLabs (Developers › API Keys), then tap Paste Key.',
  busy: 'Checking with ElevenLabs…',
  ready: 'The Tennis Broker voice is ready.',
  unchecked: 'Kept. It’s checked with ElevenLabs when a name is recorded.',
  novoice: 'The key works, but its account has no voice called The Tennis Broker.',
  refused: 'ElevenLabs didn’t accept this key. Copy it again and paste it.',
  offline: 'ElevenLabs couldn’t be reached. Try again in a moment.',
  silent: 'That recording came back silent. Try again.',
  bad: 'What was copied isn’t a key. Copy the key itself, then tap Paste Key.',
};
const TONE = { ready: 'greenInk', novoice: 'warn', refused: 'dangerInk', bad: 'warn', offline: 'warn', silent: 'warn' };

export default function Names({ go }) {
  const C = useColours();
  const T = useType();
  const { match, setup, people } = useUmpire();
  const [key, setKey] = useState({ key: null, state: 'none' });
  const [making, setMaking] = useState(null);

  useEffect(() => { if (!previewScreen) keyNow().then(setKey).catch(() => {}); }, []);

  // the sides of the match first (a pair is one name: "Ana and Ben"), then anyone used lately
  const list = [...new Set([...spokenNames(match ? match.setup : setup), ...people].filter(Boolean))];
  async function paste() {
    setKey((k) => ({ ...k, state: 'busy' }));
    setKey(await keepKey(await pasted()));
  }
  async function record(name) {
    if (making) return;
    setMaking(name);
    const state = await recordName(name);
    setMaking(null);
    if (state !== 'ready') setKey((k) => ({ ...k, state }));
  }
  return (
    <Page
      title="Names"
      onBack={() => go('calls')}
      lede="Each name is recorded once in The Tennis Broker voice, then called with no signal, here and on Apple Watch."
      actions={{ main: { title: key.key ? 'Paste a New Key' : 'Paste Key', icon: KeyIcon, onPress: paste, disabled: key.state === 'busy' } }}
    >
      {list.length ? (
        <Group title="Players" footer="Until a name is recorded, the umpire calls the score without it.">
          {list.map((name, i) => {
            const there = hasName(name);
            return (
              <React.Fragment key={name}>
                {i ? <Divider /> : null}
                <Row
                  title={name}
                  value={there ? null : making === name ? 'Recording…' : 'Record'}
                  tone="good"
                  label={there ? `Hear ${name}` : `Record ${name}`}
                  right={there ? <CallIcon size={22} color={C.greenInk} /> : null}
                  disabled={!there && (!key.key || !!making)}
                  onPress={() => (there ? say([[nameId(name)]]) : record(name))}
                />
              </React.Fragment>
            );
          })}
        </Group>
      ) : null}
      <Group title="ElevenLabs Key" footer="The key stays on this iPhone, and is only ever sent to ElevenLabs.">
        <Row title="Key" value={key.key || 'None'} label={key.key ? 'A key is kept' : 'No key yet'} />
        {key.key ? (
          <>
            <Divider />
            <Row title="Check Again" tint onPress={() => { setKey((k) => ({ ...k, state: 'busy' })); checkKey().then(setKey); }} />
            <Divider />
            <Row title="Remove Key" danger onPress={() => forgetKey().then(() => setKey({ key: null, state: 'none' }))} />
          </>
        ) : null}
      </Group>
      <Tx style={[T.sub, s.state, TONE[key.state] && { color: C[TONE[key.state]] }]} accessibilityLiveRegion="polite">{WORDS[key.state] || ''}</Tx>
    </Page>
  );
}

const s = StyleSheet.create({ state: { marginHorizontal: 16, marginTop: -8 } });
