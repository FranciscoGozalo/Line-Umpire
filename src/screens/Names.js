/* Names: who plays, for the Watch to offer, and each name in The Tennis Broker voice. A name is recorded once, on this
   iPhone, with an ElevenLabs key (src/names.js); until then the umpire calls the score without it. */
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { say } from '../../modules/umpire';
import { cleanName, voices } from '../core/match';
import { nameId } from '../core/names';
import { checkKey, forgetKey, keepKey, keyNow } from '../elevenlabs';
import { recordName } from '../names';
import { pasted } from '../paste';
import { previewScreen } from '../preview';
import { addName, hasName, removeName, useUmpire } from '../umpire';
import { CallIcon, KeyIcon } from '../ui/icons';
import { Button, Divider, Field, FieldRow, Group, Row, Tx } from '../ui/kit';
import { Page } from '../ui/layout';
import { useSwipeList } from '../ui/swipeList';
import { useColours, useType } from '../ui/theme';

const WORDS = {
  none: 'Copy your key in ElevenLabs (Developers › API Keys), then tap Paste Key.',
  busy: 'Checking with ElevenLabs…',
  ready: 'The Tennis Broker voice is ready.',
  unchecked: 'Kept. It’s checked with ElevenLabs when something is recorded.',
  novoice: 'The key works, but its account has no voice called The Tennis Broker.',
  refused: 'ElevenLabs didn’t accept this key. Copy it again and paste it.',
  offline: 'ElevenLabs couldn’t be reached. Try again in a moment.',
  busy_there: 'ElevenLabs is busy. Try again in a moment.',
  spent: 'This ElevenLabs account has no credits left.',
  full: 'The recording couldn’t be saved. Free some space on this iPhone, then try again.',
  silent: 'That recording came back silent. Try again.',
  bad: 'What was copied isn’t a key. Copy the key itself, then tap Paste Key.',
};
const TONE = { ready: 'greenInk', novoice: 'warn', refused: 'dangerInk', bad: 'warn', offline: 'warn', silent: 'warn', busy_there: 'warn', spent: 'warn', full: 'warn' };

export default function Names({ back }) {
  const C = useColours();
  const T = useType();
  const { match, people } = useUmpire();
  const [typed, setTyped] = useState('');
  const [key, setKey] = useState({ key: null, state: 'none' });
  const [making, setMaking] = useState(null);

  useEffect(() => { if (!previewScreen) keyNow().then(setKey).catch(() => {}); }, []);

  // everyone in the match first, a pair by both names together ("Ana and Ben") and each by their own, then everyone else
  const list = [...new Set([...(match ? voices(match.setup) : []), ...people].filter(Boolean))];
  const add = () => { addName(cleanName(typed)); setTyped(''); };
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
  const [rows] = useSwipeList({
    items: list,
    idOf: (name) => name,
    onDelete: removeName,
    row: (name, { closeFirst, remove }) => {
      const there = hasName(name);
      return (
        <Row
          title={name}
          value={there ? null : making === name ? 'Recording…' : key.key ? 'Record' : null}
          tone="good"
          label={there ? `Hear ${name}` : key.key ? `Record ${name}` : name}
          right={there ? <CallIcon size={22} color={C.greenInk} /> : null}
          onPress={closeFirst(() => (there ? say([[nameId(name)]]) : key.key && record(name)))}
          actions={[{ name: 'delete', label: 'Remove' }]}
          onAction={remove}
        />
      );
    },
  });
  return (
    <Page
      title="Names"
      onBack={back}
      lede="Names added here are offered on Apple Watch. Each is recorded once in The Tennis Broker voice, then called with no signal."
      actions={{ main: key.key ? null : { title: 'Paste Key', icon: KeyIcon, onPress: paste, disabled: key.state === 'busy' } }}
    >
      <Group title="Players" footer={list.length ? 'Until a name is recorded, the umpire calls the score without it. Swipe one left to remove it.' : null}>
        <FieldRow title="Name">
          <Field value={typed} onChangeText={setTyped} placeholder="First name" accessibilityLabel="A player’s first name" autoCapitalize="words" autoComplete="off" textContentType="none" returnKeyType="done" maxLength={20} onSubmitEditing={add} submitBehavior="submit" />
          {cleanName(typed) ? <Button title="Add" size="card" onPress={add} /> : null}
        </FieldRow>
        {list.length ? <Divider /> : null}
        {rows}
      </Group>
      <Group title="ElevenLabs Key" footer="The key records the names, and a reel’s narrator. It stays on this iPhone, and is only ever sent to ElevenLabs.">
        <Row title="Key" value={key.key || 'None'} label={key.key ? 'A key is kept' : 'No key yet'} />
        {key.key ? (
          <>
            <Divider />
            <Row title="Paste a New Key" tint onPress={paste} />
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
