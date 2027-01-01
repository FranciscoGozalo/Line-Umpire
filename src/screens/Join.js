/* Create Account, a step at a time, as The Tennis Broker's is (Francisco, 1 January 2027: "So there should be like a flow for you to make an account"):
   your first name; the Terms of Service and the Privacy Policy in full, to agree to; then a passkey, made in iPhone's own sheet, with what it is said
   first. Opened from the app's first screen (Welcome.js) and from Your Account (Account.js) alike, as a sheet over the one and the next page of the other.
   Nothing is made, or sent, before its last button. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { join, signIn, useAccount } from '../account';
import { cleanName } from '../core/match';
import { inPlay } from '../core/naming';
import { youOf } from '../core/players';
import { PRIVACY, TERMS } from '../legal';
import { previewPane } from '../preview';
import { useUmpire } from '../umpire';
import { Panel } from '../ui/card';
import { CloudIcon, KeyIcon, PersonIcon } from '../ui/icons';
import { Journey } from '../ui/journey';
import { Go, Row, Rows, Section, SIDE, Tx } from '../ui/kit';
import { Body } from '../ui/page';
import { useColours, useType } from '../ui/theme';

const STEPS = ['Name', 'Terms', 'Passkey'];

function Name({ typed, setTyped, on, back, busy, trouble }) {
  const C = useColours();
  const T = useType();
  const ready = !!cleanName(typed);
  return (
    <Body
      title="Your First Name"
      onBack={back}
      left={(
        <View style={s.parts}>
          <Section footer="It’s how you appear in your matches. There’s no email address and no password.">
            <Panel style={s.field}>
              <TextInput
                value={typed}
                onChangeText={setTyped}
                autoFocus={!previewPane}
                placeholder="First Name"
                placeholderTextColor={C.soft}
                selectionColor={C.you}
                keyboardAppearance={C.dark ? 'dark' : 'light'}
                accessibilityLabel="Your first name"
                autoCapitalize="words"
                autoComplete="given-name"
                textContentType="givenName"
                autoCorrect={false}
                spellCheck={false}
                returnKeyType="next"
                maxLength={60}
                maxFontSizeMultiplier={2}
                onSubmitEditing={() => { if (ready) on(); }}
                submitBehavior={ready ? 'blurAndSubmit' : 'submit'}
                style={[T.body, s.input, { outlineStyle: 'none' }]}
              />
            </Panel>
          </Section>
          {/* under the field rather than at the page's foot, where the keyboard is */}
          <Go title="Continue" disabled={!ready || !!busy} onPress={on} />
          <Section footer="Accounts are for people aged 13 or over, or older where the law says so.">
            <Rows><Row title={busy === 'in' ? 'Signing In…' : 'I Already Have an Account'} step disabled={!!busy} onPress={signIn} /></Rows>
            {trouble ? <Tx style={[T.foot, s.trouble, { color: C.danger }]} accessibilityLiveRegion="polite">{trouble}</Tx> : null}
          </Section>
        </View>
      )}
    />
  );
}

// One of them, whole, as the website has it (src/legal.js).
function Legal({ of }) {
  const T = useType();
  return (
    <View style={s.legal}>
      <Tx style={T.name} accessibilityRole="header">{of.title}</Tx>
      <Tx style={T.foot}>{of.when}</Tx>
      {of.blocks.map(([kind, words], i) => (kind === 'h' ? <Tx key={i} style={[T.head, s.under]} accessibilityRole="header">{words}</Tx>
        : kind === 'li' ? <View key={i} style={s.item}><Tx style={T.soft} accessible={false}>•</Tx><Tx style={[T.soft, s.words]}>{words}</Tx></View>
          : <Tx key={i} style={T.soft}>{words}</Tx>))}
    </View>
  );
}
function Terms({ on, back }) {
  const T = useType();
  return (
    <Body
      title="Read and Agree"
      onBack={back}
      left={(
        <View style={s.both}>
          <Tx style={T.soft}>To have an account, agree to the Terms of Service. The Privacy Policy, below them, says how your data is used.</Tx>
          <Legal of={TERMS} />
          <Legal of={PRIVACY} />
        </View>
      )}
      foot={<View style={s.pair}><Go plain title="Disagree" onPress={back} style={s.half} /><Go title="Agree" onPress={on} style={s.half} /></View>}
    />
  );
}

function Passkey({ name, on, back, busy, trouble }) {
  const C = useColours();
  const T = useType();
  const line = (Icon, title, detail) => <Row key={title} left={<View style={s.icon}><Icon size={26} color={C.you} /></View>} title={title} detail={detail} label={`${title}. ${detail}`} />;
  return (
    <Body
      title="Your Passkey"
      onBack={back}
      left={(
        <View style={s.parts}>
          <Rows>
            {line(KeyIcon, 'Nothing to Remember', 'You sign in with Face ID, Touch ID or your passcode.')}
            {line(CloudIcon, 'On Your Next iPhone, Too', 'It’s kept where your passwords are, such as iCloud Keychain.')}
            {line(PersonIcon, `Made for ${name || 'You'}`, 'Your first name is all we ask for.')}
          </Rows>
          {trouble ? <Tx style={[T.foot, s.trouble, { color: C.danger }]} accessibilityLiveRegion="polite">{trouble}</Tx> : null}
        </View>
      )}
      foot={<Go title={busy === 'new' ? 'Creating Your Account…' : 'Create Account'} disabled={!!busy} onPress={on} />}
    />
  );
}

// fresh: it was opened from the app's first screen, which gives way to the app by itself once there is an account (App.js)
export default function Join({ back, fresh }) {
  const { people, matches } = useUmpire();
  const { signedIn, busy, trouble } = useAccount();
  const [step, setStep] = useState(Math.max(0, ['name', 'terms', 'passkey'].indexOf(previewPane)));
  const [typed, setTyped] = useState(() => (previewPane ? 'Morag' : inPlay(youOf(people, matches) || '')));
  useEffect(() => { if (signedIn && !fresh) back(); }, [signedIn]);
  const before = () => { if (busy) return; if (step) setStep(step - 1); else back(); };
  const name = cleanName(typed);
  return (
    <Journey steps={STEPS} at={step} onBack={before}>
      <Name {...{ typed, setTyped, busy }} trouble={step === 0 ? trouble : null} on={() => setStep(1)} back={before} />
      <Terms on={() => setStep(2)} back={before} />
      <Passkey {...{ name, busy }} trouble={step === 2 ? trouble : null} on={() => join(name)} back={before} />
    </Journey>
  );
}

const s = StyleSheet.create({
  parts: { gap: 22 },
  field: { paddingHorizontal: SIDE },
  input: { minHeight: 60, paddingVertical: 12 },
  trouble: { marginTop: 8, marginHorizontal: 18 },
  both: { gap: 34 },
  legal: { gap: 10 },
  under: { marginTop: 10 },
  item: { flexDirection: 'row', gap: 10 },
  words: { flex: 1 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  icon: { width: 32, alignItems: 'center' },
});
