/* A match's link, sent to whoever wants to see it: once it is over, or while it is being played, to follow point by point (src/account.js).
   It opens on the website with no account, until it is stopped. Its code is there to be scanned from beside the court. */
import React, { useEffect, useMemo } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import qrcode from 'qrcode-generator';
import { addressOf, follow, linkTo, unlink, useAccount } from '../account';
import { isOver } from '../core/match';
import { previewScreen } from '../preview';
import { useUmpire } from '../umpire';
import { useAsk } from '../ui/ask';
import { Panel } from '../ui/card';
import { ShareIcon } from '../ui/icons';
import { Go, Row, Rows, Tx } from '../ui/kit';
import { useNamed } from '../ui/named';
import { Page, useShape } from '../ui/page';
import { useColours, useType } from '../ui/theme';

function Code({ address, size }) {
  const { n, d } = useMemo(() => {
    const code = qrcode(0, 'M');
    code.addData(address);
    code.make();
    const n = code.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { n, d };
  }, [address]);
  return <View style={s.code} accessible accessibilityRole="image" accessibilityLabel="The link as a code to scan"><Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}><Path d={d} fill="#0F1512" /></Svg></View>;
}

export default function Link({ go, back, id }) {
  const C = useColours();
  const T = useType();
  const { kind } = useShape();
  const { match: now, matches } = useUmpire();
  const { signedIn, links, live, busy, trouble } = useAccount();
  const [ask, sheet] = useAsk();
  const playing = !!now && now.id === id && !isOver(now);
  const match = playing ? now : matches.find((m) => m.id === id);
  const { initials, row } = useNamed(match || null);
  const token = links[id];
  useEffect(() => { if (!match) back(); }, [!match]);
  // chosen after it has been sent, it changes what the link shows
  useEffect(() => { if (token && signedIn && !previewScreen) linkTo(id, initials); }, [initials]);
  if (!match) return null;
  const send = async () => {
    const address = playing && live !== id ? await follow(initials) : await linkTo(id, initials);
    if (address) Share.share({ url: address }).catch(() => {});
  };
  const stop = () => ask({ title: playing ? 'Stop Following?' : 'Stop Sharing?', message: 'The link stops working immediately for everyone who has it.', confirm: 'Stop', onConfirm: () => unlink(id) });
  return (
    <>
      <Page
        title={playing ? 'Follow Live' : 'Match Link'}
        onBack={back}
        left={(
          <View style={s.parts}>
            <Tx style={T.say}>{playing ? 'Anyone with the link can follow the score as it’s played, without an account. Afterwards, it shows the match.' : 'Anyone with the link can see this match and its numbers, without an account. Anyone who played in it can keep it with their own matches.'}</Tx>
            {token ? <Panel style={s.panel}><Code address={addressOf(token)} size={kind === 'low' || kind === 'closed' ? 132 : 168} /></Panel> : null}
            {trouble ? <Tx style={[T.foot, { color: C.danger }]} accessibilityLiveRegion="polite">{trouble}</Tx> : null}
          </View>
        )}
        right={signedIn ? <View style={s.parts}>{row}{token ? <Rows><Row title="Stop Sharing" danger disabled={!!busy} onPress={stop} /></Rows> : null}</View> : <Tx style={T.say}>To share a link, you need an account. All it takes is a first name and a passkey.</Tx>}
        foot={signedIn ? <Go title={busy === 'link' && !token ? 'Making the Link…' : 'Share Link'} icon={ShareIcon} disabled={!!busy && !token} onPress={send} /> : <Go title="Your Account" onPress={() => go('account')} />}
      />
      {sheet}
    </>
  );
}

const s = StyleSheet.create({ parts: { gap: 20 }, panel: { padding: 18, alignItems: 'center' }, code: { padding: 14, borderRadius: 14, backgroundColor: '#FFFFFF' } });
