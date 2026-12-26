/* Settings, behind the first page's gear: what the umpire calls besides the score, the players' names it can say (Names.js),
   the account of The Tennis Broker whose groups can be picked from (src/broker.js), and the two keys, each with what it is for and whether it works (Francisco, 25 December 2026: "ElevenLabs Key and Claude
   should sit behind a settings button"). Both are kept in this iPhone's Keychain. */
import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { refresh, signIn, signOut, TROUBLE as BROKER, useBroker } from '../broker';
import { checkKey, forgetKey, keepKey, keyNow } from '../elevenlabs';
import { checkClaudeKey, claudeKey, forgetClaudeKey, keepClaudeKey } from '../narrator';
import { pasted } from '../paste';
import { previewKeys, previewScreen } from '../preview';
import { hasName, sample, setSays, useUmpire } from '../umpire';
import { useAsk } from '../ui/ask';
import { PlayIcon } from '../ui/icons';
import { Row, Rows, Section, SwitchRow, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useColours, useType } from '../ui/theme';

const TROUBLE = {
  refused: (who) => `${who} didn’t accept this key. Copy it again, then paste it here.`,
  offline: (who) => `${who} couldn’t be reached. Try again in a moment.`,
  novoice: () => 'This key works, but its account has no voice called The Tennis Broker.',
  bad: (who) => `What was copied isn’t ${who === 'Claude' ? 'a Claude' : 'an ElevenLabs'} key. Copy the key itself, then paste it again.`,
};
const STANDS = { busy: 'Checking…', ready: 'Ready', unchecked: 'Not Checked' };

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

function KeyPart({ who, what, from, of, ask, kept }) {
  const C = useColours();
  const T = useType();
  const trouble = TROUBLE[of.state];
  const checking = of.state === 'busy';
  return (
    <Section title={who} footer={what}>
      <Rows>
        {of.key ? <Row title="Your Key" detail={of.key} value={STANDS[of.state] || 'Not Working'} label={`Your key, ${STANDS[of.state] || 'not working'}`} /> : <Row title="Get a Key" step onPress={() => Linking.openURL(from).catch(() => {})} label={`Get a key, on ${who}’s website`} />}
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
  const out = () => ask({ title: 'Sign Out?', message: 'Your groups leave this iPhone. Players you’ve already picked stay.', confirm: 'Sign Out', onConfirm: signOut });
  return (
    <Section title="The Tennis Broker" footer="Who’s playing can be picked from the groups you run or play in. Umpire gets their players’ names, and sends nothing back.">
      <Rows>
        {signedIn ? <Row title={name || 'Signed In'} value={many} /> : <Row title={busy ? 'Signing In…' : 'Sign In'} step disabled={!!busy} onPress={signIn} label="Sign in to The Tennis Broker" />}
        {signedIn ? <Row title="Sign Out" step onPress={out} /> : null}
      </Rows>
      {trouble ? <Tx style={[T.foot, s.trouble, { color: C.danger }]} accessibilityLiveRegion="polite">{BROKER[trouble]}</Tx> : null}
    </Section>
  );
}

export default function Settings({ go, back }) {
  const C = useColours();
  const T = useType();
  const { people, says } = useUmpire();
  const [ask, sheet] = useAsk();
  const voice = useKey({ now: keyNow, keep: keepKey, check: checkKey, forget: forgetKey }, { key: 'sk_…4f2a', state: 'ready' });
  const claude = useKey({ now: claudeKey, keep: keepClaudeKey, check: checkClaudeKey, forget: forgetClaudeKey }, { key: 'sk-…9c1e', state: 'ready' });
  const known = people.filter(hasName).length;
  return (
    <>
      <Page
        title="Settings"
        onBack={back}
        left={(
          <View style={s.parts}>
            <Section title="Called, besides the score">
              <Rows>
                <SwitchRow title="Change of Ends" value={says.ends} onChange={(ends) => setSays({ ends })} />
                <SwitchRow title="Who Serves" value={says.server} onChange={(server) => setSays({ server })} />
                <SwitchRow title="Faults" value={says.faults} onChange={(faults) => setSays({ faults })} />
                <Row title="Hear the Umpire" right={<PlayIcon size={22} color={C.you} />} onPress={sample} label="Hear the umpire" />
              </Rows>
            </Section>
            <Section footer="The score is called with a player’s name once it’s recorded in The Tennis Broker voice.">
              <Rows><Row title="Players’ Names" value={people.length ? `${known} of ${people.length} recorded` : 'None Yet'} opens onPress={() => go('names')} /></Rows>
            </Section>
            <Broker ask={ask} />
          </View>
        )}
        right={(
          <View style={s.parts}>
            <KeyPart who="ElevenLabs" of={voice} ask={ask} from="https://elevenlabs.io/app/developers/api-keys" what="Records the players’ names, and a reel’s narrator, in The Tennis Broker voice." kept="What’s already recorded stays on this iPhone." />
            <KeyPart who="Claude" of={claude} ask={ask} from="https://platform.claude.com/settings/keys" what="Writes each reel’s story. It’s sent the score, never a name. It uses Claude API credit, which is separate from a Claude plan." kept="Reels go back to Umpire’s own telling. The stories already written are kept." />
            <Tx style={[T.foot, s.end]}>{`Each key stays on this iPhone, and is only ever sent to its own service.\n\nUmpire ${(Constants.expoConfig || {}).version || ''}`}</Tx>
          </View>
        )}
      />
      {sheet}
    </>
  );
}

const s = StyleSheet.create({ parts: { gap: 30 }, trouble: { marginTop: 8, marginHorizontal: 18 }, end: { marginHorizontal: 18 } });
