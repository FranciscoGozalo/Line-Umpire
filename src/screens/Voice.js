/* What the umpire says, and whose names it knows. A name is recorded once in The Tennis Broker voice, on this iPhone, with an
   ElevenLabs key (src/names.js); until then the umpire calls the score without it. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { say } from '../../modules/umpire';
import { cleanName, voices } from '../core/match';
import { nameId } from '../core/names';
import { checkKey, forgetKey, keepKey, keyNow } from '../elevenlabs';
import { recordName } from '../names';
import { pasted } from '../paste';
import { previewScreen } from '../preview';
import { addName, hasName, removeName, sample, setSays, useUmpire } from '../umpire';
import { PlayIcon, PlusIcon } from '../ui/icons';
import { Round, Row, Rows, Rule, Section, SwitchRow, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useSwipeList } from '../ui/swipeList';
import { useColours, useType } from '../ui/theme';

const WORDS = {
  none: 'Copy your key in ElevenLabs, under Developers › API Keys, then paste it here. It records the names, and a reel’s narrator.',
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
  bad: 'What was copied isn’t a key. Copy the key itself, then paste it again.',
};
const WRONG = ['novoice', 'refused', 'bad', 'offline', 'silent', 'busy_there', 'spent', 'full'];

export default function Voice({ back }) {
  const C = useColours();
  const T = useType();
  const { match, people, says } = useUmpire();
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
  const [rows, sheet] = useSwipeList({
    items: list,
    idOf: (name) => name,
    onDelete: removeName,
    row: (name, { closeFirst, remove }) => {
      const there = hasName(name);
      return (
        <Row
          title={name}
          label={there ? `Hear ${name}` : key.key ? `Record ${name}` : name}
          right={there ? <PlayIcon size={22} color={C.you} /> : making === name ? <Tx style={T.soft}>Recording…</Tx> : key.key ? <Tx style={[T.body, { color: C.you, fontWeight: '500' }]}>Record</Tx> : null}
          onPress={closeFirst(() => (there ? say([[nameId(name)]]) : key.key && record(name)))}
          actions={[{ name: 'delete', label: 'Remove' }]}
          onAction={remove}
        />
      );
    },
  });
  const ready = !!cleanName(typed);
  return (
    <>
      <Page
        title="Voice"
        onBack={back}
        left={(
          <Section title="Names" footer={list.length ? 'Each is recorded once in The Tennis Broker voice, then called with no signal. Until then the score is called without it. Swipe one left to remove it.' : 'Names added here can be picked for a match, and called by the umpire once they are recorded.'}>
            <Rule />
            <View style={s.field}>
              <TextInput
                value={typed}
                onChangeText={setTyped}
                placeholder="Add a first name"
                placeholderTextColor={C.soft}
                selectionColor={C.you}
                keyboardAppearance={C.dark ? 'dark' : 'light'}
                accessibilityLabel="Add a player’s first name"
                autoCapitalize="words"
                autoComplete="off"
                autoCorrect={false}
                spellCheck={false}
                textContentType="none"
                returnKeyType="done"
                maxLength={20}
                maxFontSizeMultiplier={1.4}
                onSubmitEditing={add}
                submitBehavior="submit"
                style={[T.body, s.input, { outlineStyle: 'none' }]}
              />
              {ready ? <Round icon={PlusIcon} label={`Add ${cleanName(typed)}`} onPress={add} /> : null}
            </View>
            {rows}
          </Section>
        )}
        right={(
          <View style={s.parts}>
            <Section title="Called, besides the score">
              <Rows>
                <SwitchRow title="Change of Ends" value={says.ends} onChange={(ends) => setSays({ ends })} />
                <SwitchRow title="Who Serves" value={says.server} onChange={(server) => setSays({ server })} />
                <SwitchRow title="Faults" value={says.faults} onChange={(faults) => setSays({ faults })} />
                <Row title="Hear the Umpire" right={<PlayIcon size={22} color={C.you} />} onPress={sample} label="Hear the umpire" />
              </Rows>
            </Section>
            <Section title="ElevenLabs">
              <Rows>
                {key.key ? <Row title="Key" value={key.key} label="A key is kept" /> : null}
                <Row title={key.key ? 'Paste a New Key' : 'Paste Your Key'} step disabled={key.state === 'busy'} onPress={paste} />
                {key.key ? <Row title="Check Again" step disabled={key.state === 'busy'} onPress={() => { setKey((k) => ({ ...k, state: 'busy' })); checkKey().then(setKey); }} /> : null}
                {key.key ? <Row title="Remove Key" danger onPress={() => forgetKey().then(() => setKey({ key: null, state: 'none' }))} /> : null}
              </Rows>
              <Tx style={[T.foot, s.state, WRONG.includes(key.state) && { color: C.danger }]} accessibilityLiveRegion="polite">{WORDS[key.state] || ''}</Tx>
              <Tx style={[T.foot, s.stays]}>The key stays on this iPhone, and is only ever sent to ElevenLabs.</Tx>
            </Section>
          </View>
        )}
      />
      {sheet}
    </>
  );
}

const s = StyleSheet.create({
  parts: { gap: 34 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  input: { flex: 1, minHeight: 48, paddingVertical: 8 },
  state: { marginTop: 10 },
  stays: { marginTop: 6 },
});
