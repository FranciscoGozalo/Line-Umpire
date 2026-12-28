/* Your account (src/account.js): what it is for and how to have one, or once there is one, how your matches stand there and the ways out. */
import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { join, leave, signIn, signOut, sync, useAccount } from '../account';
import { SITE } from '../core/brand';
import { cleanName } from '../core/match';
import { useUmpire } from '../umpire';
import { clockOf, dayOf } from '../when';
import { useAsk } from '../ui/ask';
import { CloudIcon, LinkIcon, WebIcon } from '../ui/icons';
import { Go, Row, Rows, Section, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { usePrompt } from '../ui/prompt';
import { useColours, useType } from '../ui/theme';
import { inPlay } from '../core/naming';

const open = (path) => () => Linking.openURL(`${SITE}/${path}`).catch(() => {});

export default function Account({ back }) {
  const C = useColours();
  const T = useType();
  const { matches } = useUmpire();
  const { signedIn, name, busy, trouble, at } = useAccount();
  const [ask, sheet] = useAsk();
  const [prompt, box] = usePrompt();
  const make = () => prompt({ title: 'Your First Name', message: 'It’s all your account has, with a passkey.', value: inPlay(matches.map((m) => m.setup.players[0][0]).find(Boolean) || ''), confirm: 'Create Account', onConfirm: (typed) => { const own = cleanName(typed); if (own) join(own); } });
  const why = (Icon, title, detail) => <Row key={title} left={<View style={s.icon}><Icon size={26} color={C.you} /></View>} title={title} detail={detail} label={`${title}. ${detail}`} />;
  const said = trouble ? <Tx style={[T.foot, s.trouble, { color: C.danger }]} accessibilityLiveRegion="polite">{trouble}</Tx> : null;
  const today = at && dayOf(new Date(at).toISOString()) === dayOf(new Date().toISOString());
  const when = at ? `Saved to your account ${today ? `at ${clockOf(at)}` : `on ${dayOf(new Date(at).toISOString())}`}.` : 'Your matches are saved to your account as soon as this iPhone is online.';
  return (
    <>
      <Page
        title="Your Account"
        onBack={back}
        left={signedIn ? (
          <View style={s.parts}>
            <Section footer={`${when} Heart rate, calories and distance stay on this iPhone.`}>
              <Rows><Row title={name || 'Signed In'} value={`${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`} /></Rows>
              {said}
            </Section>
            <Rows>
              <Row title="See Your Matches on the Web" step onPress={open('matches')} />
              {trouble ? <Row title="Try Again" step onPress={sync} /> : null}
            </Rows>
          </View>
        ) : (
          <View style={s.parts}>
            <Rows>
              {why(CloudIcon, 'Every match, saved', 'They’re there on your next iPhone, too.')}
              {why(WebIcon, 'On the web, too', 'See your matches in any browser.')}
              {why(LinkIcon, 'A link to a match', 'Send it as you play, or afterwards.')}
            </Rows>
            {said}
          </View>
        )}
        right={signedIn ? (
          <Rows>
            <Row title="Sign Out" danger disabled={!!busy} onPress={() => ask({ title: 'Sign Out?', message: 'Your matches stay on this iPhone, and with your account.', confirm: 'Sign Out', onConfirm: signOut })} />
            <Row title={busy === 'leave' ? 'Deleting…' : 'Delete Account'} danger disabled={!!busy} onPress={() => ask({ title: 'Delete Your Account?', message: 'Your account, its matches on the web and every link you’ve sent are deleted for good. The matches on this iPhone stay.', confirm: 'Delete Account', onConfirm: leave })} />
          </Rows>
        ) : (
          <Section footer="All you need is a first name and a passkey. There’s no email address or password. By creating an account, you agree to the Terms of Service.">
            <Rows>
              <Row title={busy === 'in' ? 'Signing In…' : 'I Have an Account'} step disabled={!!busy} onPress={signIn} label="Sign in to your account" />
              <Row title="Terms of Service" opens onPress={open('terms')} />
              <Row title="Privacy Policy" opens onPress={open('privacy')} />
            </Rows>
          </Section>
        )}
        foot={signedIn ? null : <Go title={busy === 'new' ? 'Creating Your Account…' : 'Create Account'} disabled={!!busy} onPress={make} />}
      />
      {box}
      {sheet}
    </>
  );
}

const s = StyleSheet.create({ parts: { gap: 24 }, icon: { width: 32, alignItems: 'center' }, trouble: { marginTop: 8, marginHorizontal: 18 } });
