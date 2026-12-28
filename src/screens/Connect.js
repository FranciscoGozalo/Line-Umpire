/* What Umpire can be connected to, each on a page of its own opened from Settings: the account of The Tennis Broker whose groups can be
   picked from (src/broker.js), and the two keys, each with what it is for and whether it works (Francisco, 25 December 2026: "ElevenLabs
   Key and Claude should sit behind a settings button"). Both keys are kept in this iPhone's Keychain.
   The Tennis Broker voice isn't in ElevenLabs' library, so whoever has an account of their own there makes it first, from the words it was
   made from, which The Tennis Broker's website gives. */
import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { refresh, signIn, signOut, TROUBLE as BROKER, useBroker } from '../broker';
import { checkKey, forgetKey, keepKey, keyNow } from '../elevenlabs';
import { checkClaudeKey, claudeKey, forgetClaudeKey, keepClaudeKey } from '../narrator';
import { pasted } from '../paste';
import { previewKeys, previewScreen } from '../preview';
import { useAsk } from '../ui/ask';
import { Row, Rows, Section, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useColours, useType } from '../ui/theme';

const VOICES = 'https://the-tennis-broker.netlify.app/voices.html';
const TROUBLE = {
  refused: (who) => `${who} didn’t accept this key. Copy it again, then paste it here.`,
  offline: (who) => `${who} couldn’t be reached. Try again in a moment.`,
  novoice: () => 'This key works, but its account has no voice called The Tennis Broker.',
  bad: (who) => `What was copied isn’t ${who === 'Claude' ? 'a Claude' : 'an ElevenLabs'} key. Copy the key itself, then paste it again.`,
};
const STANDS = { busy: 'Checking…', ready: 'Ready', unchecked: 'Not checked' };

/* One of the two: { key (as shown), state } and what can be done about it. shown: how it stands before the first look. */
function useKey({ now, keep, check, forget }, shown) {
  const [key, setKey] = useState(previewKeys ? shown : { key: null, state: 'none' });
  useEffect(() => { if (!previewScreen) now().then(setKey).catch(() => {}); }, []);
  const busy = async (fn) => {
    const was = key;
    setKey({ ...was, state: 'busy' });
    const next = await fn();
    // what was copied wasn't a key: the one there stays
    setKey(next.state === 'bad' ? { ...was, state: 'bad' } : next);
  };
  return {
    ...key,
    paste: () => busy(async () => keep(await pasted())),
    again: () => busy(check),
    remove: () => forget().then(() => setKey({ key: null, state: 'none' })),
  };
}

function KeyPart({ who, what, from, of, ask, kept, first }) {
  const C = useColours();
  const T = useType();
  const trouble = TROUBLE[of.state];
  const checking = of.state === 'busy';
  return (
    <Section footer={what}>
      <Rows>
        {first || null}
        {of.key ? <Row title="Your Key" detail={of.key} value={STANDS[of.state] || 'Not Working'} label={`Your key, ${STANDS[of.state] || 'not working'}`} /> : <Row title="Get a Key" step onPress={() => Linking.openURL(from).catch(() => {})} label={`Get a key, on the ${who} website`} />}
        <Row title={of.key ? 'Paste a New Key' : checking ? 'Checking…' : 'Paste Your Key'} step disabled={checking} onPress={of.paste} label={`Paste your ${who} key`} />
        {of.key && of.state !== 'ready' && !checking ? <Row title="Check Again" step onPress={of.again} /> : null}
        {of.key ? <Row title="Remove Key" danger disabled={checking} onPress={() => ask({ title: `Remove Your ${who} Key?`, message: kept, confirm: 'Remove Key', onConfirm: of.remove })} /> : null}
      </Rows>
      {trouble ? <Tx style={[T.foot, s.trouble, { color: C.danger }]} accessibilityLiveRegion="polite">{trouble(who)}</Tx> : null}
    </Section>
  );
}

/* The account of The Tennis Broker: signed in with its passkey, or not. */
function Broker({ ask }) {
  const C = useColours();
  const T = useType();
  const { signedIn, name, groups, busy, trouble } = useBroker();
  useEffect(() => { refresh(true); }, []);
  const many = groups.length === 1 ? '1 group' : groups.length ? `${groups.length} groups` : busy ? 'Updating…' : 'No groups yet';
  const stay = 'Your groups are removed from this iPhone. Players you’ve already chosen stay.';
  const out = () => ask({ title: 'Sign Out?', message: stay, confirm: 'Sign Out', onConfirm: signOut });
  // a sign-in that ended by itself leaves the groups here
  const remove = () => ask({ title: 'Remove Your Groups?', message: stay, confirm: 'Remove Groups', onConfirm: signOut });
  return (
    <Section footer="Choose who’s playing from the groups you run or play in. Umpire reads only the players’ names, and sends nothing back.">
      <Rows>
        {signedIn ? <Row title={name || 'Signed In'} value={many} /> : <Row title={busy ? 'Signing In…' : 'Sign In'} step disabled={!!busy} onPress={signIn} label="Sign in to The Tennis Broker" />}
        {signedIn ? <Row title="Sign Out" danger onPress={out} /> : groups.length ? <Row title="Remove Groups" danger disabled={!!busy} onPress={remove} /> : null}
      </Rows>
      {trouble ? <Tx style={[T.foot, s.trouble, { color: C.danger }]} accessibilityLiveRegion="polite">{BROKER[trouble]}</Tx> : null}
    </Section>
  );
}


function ElevenLabs({ ask }) {
  const voice = useKey({ now: keyNow, keep: keepKey, check: checkKey, forget: forgetKey }, { key: 'sk_…4f2a', state: 'ready' });
  return (
    <View style={s.parts}>
      <KeyPart who="ElevenLabs" of={voice} ask={ask} from="https://elevenlabs.io/app/developers/api-keys" what="ElevenLabs records your players’ names and a reel’s narrator in The Tennis Broker voice, and composes a reel’s music, with your ElevenLabs credits. It’s sent the names, the reel’s words and a description of the music." kept="What’s already recorded stays on this iPhone." />
      <Section title="The voice" footer="Your ElevenLabs account needs a voice called The Tennis Broker. Copy its description from the page that opens, and paste it into Voice Design. You only do this once.">
        <Rows><Row title="Make the Voice" step onPress={() => Linking.openURL(VOICES).catch(() => {})} /></Rows>
      </Section>
    </View>
  );
}
function Claude({ ask }) {
  const claude = useKey({ now: claudeKey, keep: keepClaudeKey, check: checkClaudeKey, forget: forgetClaudeKey }, { key: 'sk-…9c1e', state: 'ready' });
  return <KeyPart who="Claude" of={claude} ask={ask} from="https://platform.claude.com/settings/keys" what="Claude can write the story of a reel, with Claude API credit, which is separate from a Claude subscription. It’s sent the match’s score and numbers, the time of day and the weather, and never a name." kept="The stories already written stay on this iPhone." />;
}

const PAGES = { broker: ['The Tennis Broker', Broker], elevenlabs: ['ElevenLabs', ElevenLabs], claude: ['Claude', Claude] };
export default function Connect({ back, id }) {
  const T = useType();
  const [ask, sheet] = useAsk();
  const [title, Of] = PAGES[id] || PAGES.broker;
  return (
    <>
      <Page
        title={title}
        onBack={back}
        left={<View style={s.keys}><Of ask={ask} />{id === 'broker' ? null : <Tx style={[T.foot, s.end]}>Your key stays on this iPhone. It’s sent only to {title}.</Tx>}</View>}
      />
      {sheet}
    </>
  );
}

const s = StyleSheet.create({ parts: { gap: 30 }, keys: { gap: 9 }, trouble: { marginTop: 8, marginHorizontal: 18 }, end: { marginHorizontal: 18 } });
