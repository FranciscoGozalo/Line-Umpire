/* Your account (src/account.js): how your matches stand there, and the ways out. While there is none it is the app's own first screen (Welcome.js), so that
   making one or signing in is the same wherever it is started from (Francisco, 1 January 2027: "From the settings menu the journey looks different"). */
import React, { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { leave, signOut, sync, useAccount } from '../account';
import { SITE } from '../core/brand';
import { useUmpire } from '../umpire';
import { clockOf, dayOf } from '../when';
import { useAsk } from '../ui/ask';
import { Row, Rows, Section, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useColours, useType } from '../ui/theme';
import Welcome from './Welcome';

const open = (path) => () => Linking.openURL(`${SITE}/${path}`).catch(() => {});

export default function Account({ back, go }) {
  const C = useColours();
  const T = useType();
  const { matches } = useUmpire();
  const { signedIn, name, busy, trouble, at } = useAccount();
  const [ask, sheet] = useAsk();
  // signed out of, it is as it was while the sheet it is in goes down over the app's first screen, rather than turning into a second one
  const was = useRef(null);
  if (signedIn) was.current = { name };
  const [, gone] = useState(0);
  useEffect(() => {
    if (signedIn || !was.current) return undefined;
    const soon = setTimeout(() => { was.current = null; gone((n) => n + 1); }, trouble ? 0 : 700);
    return () => clearTimeout(soon);
  }, [signedIn]);
  if (!signedIn && !was.current) return <Welcome go={go} onLater={back} />;
  const today = at && dayOf(new Date(at).toISOString()) === dayOf(new Date().toISOString());
  const when = at ? `Saved to your account ${today ? `at ${clockOf(at)}` : `on ${dayOf(new Date(at).toISOString())}`}.` : 'Your matches are saved to your account as soon as this iPhone is online.';
  return (
    <>
      <Page
        title="Your Account"
        onBack={back}
        left={(
          <View style={s.parts}>
            <Section footer={`${when} Heart rate, calories and distance stay on this iPhone.`}>
              <Rows><Row title={was.current.name || 'Signed In'} value={`${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`} /></Rows>
              {trouble ? <Tx style={[T.foot, s.trouble, { color: C.danger }]} accessibilityLiveRegion="polite">{trouble}</Tx> : null}
            </Section>
            <Rows>
              <Row title="See Your Matches on the Web" step onPress={open('matches')} />
              {trouble ? <Row title="Try Again" step onPress={sync} /> : null}
            </Rows>
          </View>
        )}
        right={(
          <Rows>
            <Row title="Sign Out" danger disabled={!!busy || !signedIn} onPress={() => ask({ title: 'Sign Out?', message: 'Your matches stay on this iPhone, and with your account.', confirm: 'Sign Out', onConfirm: signOut })} />
            <Row title={busy === 'leave' ? 'Deleting…' : 'Delete Account'} danger disabled={!!busy || !signedIn} onPress={() => ask({ title: 'Delete Your Account?', message: 'Your account, its matches on the web and every link you’ve sent are deleted for good. The matches on this iPhone stay.', confirm: 'Delete Account', onConfirm: leave })} />
          </Rows>
        )}
      />
      {sheet}
    </>
  );
}

const s = StyleSheet.create({ parts: { gap: 24 }, trouble: { marginTop: 8, marginHorizontal: 18 } });
