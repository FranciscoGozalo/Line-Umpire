/* Share the calls with a second phone (the live link: src/live.js on this phone, src/core/live.js for the formats):
   a sheet laid over the screen it was opened from (Calling carries on underneath, as under a call opened from above)
   with the link's QR code, the link itself, Share Link (iOS's own share sheet) and Stop Sharing. Opening it shares:
   the link is opened on the server at once, and the code shows as soon as it is there. Closing it keeps sharing;
   Stop Sharing ends the link.

   Upright, everything is in one column; on its side (Calling), the code on the left and the words on the right, so
   the code is as large as the screen's height allows.

   ShareButton is the glass button that opens it from over the camera's picture: "Share", and while sharing "Live" (or
   "Offline", while the pushes aren't getting through) with a dot of that colour. */
import React, { useEffect } from 'react';
import { ActivityIndicator, Share as Shared, StyleSheet, View } from 'react-native';
import { forgetShareProblem, startSharing, stopSharing, useShare } from '../live';
import { GlassButton } from '../ui/camera';
import { CloseIcon, LinkIcon, QrIcon } from '../ui/icons';
import { Button, C, RoundButton, SIZE, T, Tx } from '../ui/kit';
import { useShape } from '../ui/layout';
import { QrCode } from '../ui/qr';

const PHASE = {
  starting: { colour: C.dim, words: 'Opening a link…' },
  on: { colour: C.go, words: 'Live: the other phone sees each call as it is made.' },
  offline: { colour: C.warn, words: 'Not getting through just now: is there internet? Calling carries on, and the other phone catches up once the connection is back.' },
  failed: { colour: C.warn, words: '' },
  ended: { colour: C.warn, words: '' },
  off: { colour: C.dim, words: '' },
};

// The link without its https://, as it is read out or typed.
const shortLink = (link) => String(link || '').replace(/^https?:\/\//, '');
// As it is shown: never broken at the hyphen in its name, but after /l/ where it needs two lines (the link to copy is
// Share Link's, not these words).
const shownLink = (link) => shortLink(link).replace(/-/g, '\u2011').replace('/l/', '/l/\u200B');

export function ShareButton({ onPress, showTitle = true, made = null }) {
  const live = useShare();
  const share = made || live;
  const on = share.phase === 'on' || share.phase === 'offline';
  const title = share.phase === 'on' ? 'Live' : share.phase === 'offline' ? 'Offline' : 'Share';
  const icon = (
    <View>
      <QrIcon size={20} />
      {on ? <View style={[s.badge, { backgroundColor: share.phase === 'on' ? C.go : C.warn }]} /> : null}
    </View>
  );
  return (
    <GlassButton
      title={title}
      label={on ? `Sharing with another phone${share.phase === 'offline' ? ', no internet just now' : ''}: show the link` : 'Share With Another Phone'}
      icon={icon}
      showTitle={showTitle}
      onPress={onPress}
    />
  );
}

/* made: the browser preview's share ({ phase, link, error }), in place of this phone's. */
export default function ShareSheet({ onClose, made = null }) {
  const shape = useShape();
  const live = useShare();
  const share = made || live;

  // opening the sheet shares (and a problem from before is put away first)
  useEffect(() => {
    if (made) return;
    if (live.phase === 'failed' || live.phase === 'ended') forgetShareProblem();
    if (live.phase === 'off' || live.phase === 'failed' || live.phase === 'ended') startSharing();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { w, h, inset, pad } = shape;
  const sideways = w > h;
  const top = Math.max(inset.top || 0, 8);
  const bottom = inset.bottom > 0 ? inset.bottom : 12;
  const linked = (share.phase === 'on' || share.phase === 'offline') && !!share.link;
  const problem = share.phase === 'failed' || share.phase === 'ended';
  const phase = PHASE[share.phase] || PHASE.off;
  // the code as large as the room allows, never so large that it needs scrolling to
  const code = sideways
    ? Math.round(Math.max(160, Math.min(h - top - bottom - 32, (w - pad.left - pad.right) * 0.42, 300)))
    : Math.round(Math.max(180, Math.min(w - pad.left - pad.right - 32, h * 0.36, 300)));

  const shareLink = () => {
    if (!linked || made) return;
    Shared.share({ url: share.link, message: `Follow the line calls: ${share.link}` }).catch(() => {});
  };
  const stop = () => {
    if (!made) stopSharing();
    onClose();
  };

  const card = (
    <View style={[s.codeCard, !linked && s.codeWaiting, { width: code + 24, height: code + 24 }]}>
      {linked ? (
        <QrCode text={share.link} size={code} label="A QR code for the link. Another phone's Camera opens it." />
      ) : problem ? (
        <QrIcon size={44} color={C.faint} />
      ) : (
        <ActivityIndicator color={C.dim} accessibilityLabel="Opening a link" />
      )}
    </View>
  );
  const words = (
    <View style={s.words}>
      <Tx style={T.title} accessibilityRole="header">Share the Calls</Tx>
      <Tx style={T.sub}>Scan with another phone to see the calls and keep the score.</Tx>
      {linked ? (
        <Tx style={[T.foot, T.num, s.link]} numberOfLines={2} accessibilityLabel={`The link: ${shortLink(share.link)}`}>{shownLink(share.link)}</Tx>
      ) : null}
      <View style={s.statusRow} accessible accessibilityLiveRegion="polite">
        {phase.words || share.error ? <View style={[s.statusDot, { backgroundColor: phase.colour }]} /> : null}
        <Tx style={[T.foot, s.statusWords, problem && { color: C.warn }]}>{problem ? share.error || 'The link couldn’t be opened.' : phase.words}</Tx>
      </View>
    </View>
  );
  const buttons = (
    <View style={s.buttons}>
      {problem ? (
        <Button title={share.phase === 'ended' ? 'Share Again' : 'Try Again'} kind="primary" onPress={() => { if (!made) { forgetShareProblem(); startSharing(); } }} />
      ) : (
        <Button title="Share Link" icon={<LinkIcon size={20} />} disabled={!linked} onPress={shareLink} />
      )}
      {problem ? null : <Button title="Stop Sharing" kind="stop" disabled={share.phase === 'starting'} onPress={stop} />}
    </View>
  );

  return (
    <View style={[StyleSheet.absoluteFill, s.root]} accessibilityViewIsModal onAccessibilityEscape={onClose}>
      <View style={[s.close, { top: top + 4, left: (inset.left || 0) + 12 }]}>
        <RoundButton glass label="Close" onPress={onClose}>
          <CloseIcon />
        </RoundButton>
      </View>
      {sideways ? (
        <View style={[s.side, { paddingLeft: pad.left + 56, paddingRight: pad.right, paddingTop: top + 12, paddingBottom: bottom + 8 }]}>
          {card}
          <View style={s.sideWords}>
            {words}
            {buttons}
          </View>
        </View>
      ) : (
        <View style={[s.up, { paddingLeft: pad.left, paddingRight: pad.right, paddingTop: top + 60, paddingBottom: bottom + 8 }]}>
          <View style={s.upTop}>
            {card}
            {words}
          </View>
          {buttons}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { backgroundColor: C.bg },
  close: { position: 'absolute', zIndex: 2 },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 28 },
  sideWords: { flex: 1, maxWidth: 420, gap: 20 },
  up: { flex: 1, justifyContent: 'space-between', gap: 20 },
  upTop: { alignItems: 'center', gap: 20, width: '100%', maxWidth: 520, alignSelf: 'center' },
  codeCard: { borderRadius: SIZE.radius, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  codeWaiting: { backgroundColor: C.card },
  words: { gap: 8, alignSelf: 'stretch' },
  link: { color: C.ink },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 18 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusWords: { flex: 1 },
  buttons: { gap: 10, width: '100%', maxWidth: 520, alignSelf: 'center' },
  badge: { position: 'absolute', right: -3, top: -3, width: 9, height: 9, borderRadius: 4.5, borderWidth: 1.5, borderColor: '#000' },
});
