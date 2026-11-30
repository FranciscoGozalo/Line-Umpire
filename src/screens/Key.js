/* ElevenLabs Key: Francisco's own key, pasted once, so sentences with the players' names ("Game, Francisco.") can
   be made in The Tennis Broker voice (src/broker.js). Without one, the iPhone voice says them; everything else the
   umpire says is recorded in the app and needs no key. The key stays on this iPhone (src/secure.js). */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { checkKey, forgetKey, keepKey, keyNow } from '../broker';
import { pasted } from '../paste';
import { KeyIcon } from '../ui/icons';
import { Divider, Group, Row, Tx } from '../ui/kit';
import { Page } from '../ui/layout';
import { useColours, useType } from '../ui/theme';

const WORDS = {
  none: 'Copy your key in ElevenLabs (Developers › API Keys), then tap Paste.',
  checking: 'Checking with ElevenLabs…',
  ready: 'The Tennis Broker voice is ready.',
  unchecked: 'Kept. It is checked with ElevenLabs the first time a name is said.',
  novoice: 'The key works, but its account has no voice called The Tennis Broker.',
  refused: 'ElevenLabs didn’t accept this key. Copy it again and paste it.',
  offline: 'Kept. ElevenLabs couldn’t be reached: it is checked the first time a name is said.',
  bad: 'What was copied isn’t a key. Copy the key itself, then tap Paste.',
  empty: 'Nothing has been copied. Copy the key in ElevenLabs first.',
};
const TONE = { ready: 'greenInk', novoice: 'warn', refused: 'dangerInk', bad: 'warn', empty: 'warn' };

export default function Key({ go, initial }) {
  const C = useColours();
  const T = useType();
  const preview = initial && initial.keyState;
  const [now, setNow] = useState(preview || { key: null, state: 'none' });
  const [busy, setBusy] = useState(false);
  // a check with ElevenLabs on its way is dropped when the page is left
  const leaving = useRef(null);

  useEffect(() => {
    const ctl = new AbortController();
    leaving.current = ctl;
    let live = true;
    if (!preview) keyNow().then((k) => { if (live) setNow(k); }).catch(() => {});
    return () => { live = false; ctl.abort(); };
  }, []);

  async function paste() {
    if (preview) return;
    const text = await pasted();
    if (!text || !text.trim()) { setNow((k) => ({ ...k, state: 'empty' })); return; }
    setBusy(true);
    setNow((k) => ({ ...k, state: 'checking' }));
    const r = await keepKey(text, leaving.current && leaving.current.signal);
    if (leaving.current && leaving.current.signal.aborted) return;
    setBusy(false);
    setNow((k) => (r.state === 'bad' ? { ...k, state: 'bad' } : r));
  }

  async function check() {
    if (preview || busy) return;
    setBusy(true);
    setNow((k) => ({ ...k, state: 'checking' }));
    const r = await checkKey(leaving.current && leaving.current.signal);
    if (leaving.current && leaving.current.signal.aborted) return;
    setBusy(false);
    setNow(r);
  }

  async function remove() {
    if (preview) return;
    await forgetKey();
    setNow({ key: null, state: 'none' });
  }

  const has = !!now.key;
  return (
    <Page
      title="ElevenLabs Key"
      onBack={() => go('home')}
      lede="For the players’ names in The Tennis Broker voice: “Game, Francisco.” Each sentence with a name is made once and kept. Without a key, the iPhone voice says them."
      actions={{ main: { title: has ? 'Paste a New Key' : 'Paste', icon: KeyIcon, onPress: paste, disabled: busy } }}
    >
      <Group title="Your Key" footer="The key stays on this iPhone. It is only ever sent to ElevenLabs.">
        <Row title="Key" value={has ? now.key : 'None'} label={has ? 'A key is kept' : 'No key yet'} />
        {has ? (
          <>
            <Divider />
            <Row title="Check Again" tint onPress={check} disabled={busy} />
            <Divider />
            <Row title="Remove Key" danger onPress={remove} disabled={busy} />
          </>
        ) : null}
      </Group>
      <Tx style={[T.sub, s.state, TONE[now.state] && { color: C[TONE[now.state]] }]} accessibilityLiveRegion="polite">{WORDS[now.state] || ''}</Tx>
    </Page>
  );
}

const s = StyleSheet.create({
  state: { marginHorizontal: 16, marginTop: -8 },
});
