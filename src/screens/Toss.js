/* The coin toss on iPhone: a silver coin with the players' initials is flicked up, comes down and settles on the side that won
   it. The coin is heard and felt, the umpire names whoever won, and they say whether they serve or receive, which is called
   too. (Apple Watch has a toss of its own.) */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DIP, END, LAND, NAMED, ONE, TWO, flick, lettersOf } from '../core/coin';
import { sideLabels } from '../core/match';
import { callToss, hushToss, sayToss } from '../umpire';
import { Coin } from '../ui/coin';
import { Ground } from '../ui/ground';
import { CloseIcon } from '../ui/icons';
import { Go, Round, Tx, useReduceMotion } from '../ui/kit';
import { Corner, useShape } from '../ui/page';
import { sizeFor } from '../ui/shape';
import { themed, useColours, useType } from '../ui/theme';

const NATIVE = Platform.OS !== 'web';
const { impactAsync, notificationAsync, ImpactFeedbackStyle: Hit, NotificationFeedbackType: Kind } = Haptics;
const feel = (play) => { if (Platform.OS === 'ios') play().catch(() => {}); };
// what is felt, and when: off the thumb, each time it meets the floor, and whoever won
const FELT = [[DIP, () => impactAsync(Hit.Light)], [LAND, () => impactAsync(Hit.Rigid)], [LAND + ONE, () => impactAsync(Hit.Light)], [LAND + ONE + TWO, () => impactAsync(Hit.Soft)]];
const CALLED_MS = 3900; // from the flick until whoever won has been named

export default function Toss({ setup, onChosen, onClose }) {
  const T = useType();
  const C = useColours();
  const s = useS();
  const sh = useShape();
  const still = useRef(false);
  still.current = useReduceMotion();
  const [won] = useState(() => (Math.random() < 0.5 ? 0 : 1));
  const [from] = useState(() => (Math.random() < 0.5 ? 0 : 1));
  const [frame, setFrame] = useState(() => flick(0, 0, 0));
  const [down, setDown] = useState(false);
  const come = useRef(new Animated.Value(0)).current;
  const call = useRef({ at: 0, said: false, chosen: false }).current;
  useEffect(() => {
    let asked = 0;
    let was = 0;
    let t = 0;
    let felt = 0;
    let named = false;
    const name = () => {
      named = true;
      setDown(true);
      feel(() => notificationAsync(Kind.Success));
      Animated.timing(come, { toValue: 1, duration: still.current ? 200 : 420, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
    };
    const step = (now) => {
      t += was ? Math.min(0.05, (now - was) / 1000) : 0;
      was = now;
      // with Reduce Motion, which is known a moment after the page opens, the coin is simply there
      if (still.current) {
        if (t < 0.25) { asked = requestAnimationFrame(step); return; }
        if (!call.at) Object.assign(call, { at: Date.now(), said: callToss(setup, won, false) });
        setFrame(flick(END, from, won));
        if (!named) name();
        return;
      }
      if (t < 0.1) { asked = requestAnimationFrame(step); return; }
      if (!call.at) Object.assign(call, { at: Date.now(), said: callToss(setup, won, true) });
      const at = t - 0.1;
      while (felt < FELT.length && at >= FELT[felt][0]) feel(FELT[felt++][1]);
      const o = flick(at, from, won);
      setFrame(o);
      if (!named && at >= NAMED) name();
      if (!o.still) asked = requestAnimationFrame(step);
    };
    asked = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(asked); if (!call.chosen) hushToss(); };
  }, []);
  const names = sideLabels(setup);
  const name = { You: 'You', Us: 'We', Them: 'They' }[names[won]] || names[won];
  const { w, h, pad, mid, side } = sh;
  // on an open Duo the coin is on one half and what is chosen on the other
  const half = side ? { left: mid + (sh.kind === 'open' ? 36 : 15), right: pad.r } : { left: pad.l, right: pad.r };
  const room = side ? w - half.left - half.right : w - pad.l - pad.r;
  const size = sizeFor(name, room, 46, 24);
  const r = side ? 66 : sh.kind === 'tall' ? 85 : 64;
  const x = side ? pad.l + (mid - pad.l * 1.5) / 2 : w / 2;
  const y = side ? h / 2 + r * 0.35 : (pad.t + mid) / 2;
  const rise = Math.max(r * 0.4, Math.min(r * 1.75, y - r * 1.35 - (side ? 8 : sh.inset.top)));
  const choose = (serve) => {
    call.chosen = true;
    // chosen before whoever won was named: the whole of it is told in one
    sayToss(setup, won, serve, call.said && Date.now() - call.at > CALLED_MS);
    onChosen(won, serve);
  };
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} accessibilityViewIsModal>
      <Ground w={w} h={h} />
      <Coin o={frame} from={from} letters={lettersOf(setup)} r={r} rise={rise} x={x} y={y} />
      <Animated.View accessibilityLiveRegion="polite" style={[s.at, half, side ? { top: 0, bottom: pad.b + 70, justifyContent: 'center' } : { top: mid + 10 }, { opacity: come, transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [still.current ? 0 : 12, 0] }) }] }]}>
        <Tx maxFontSizeMultiplier={1} numberOfLines={1} style={{ color: won ? C.ink : C.you, fontSize: size, lineHeight: Math.round(size * 1.22), fontWeight: '600', letterSpacing: -1.4, paddingRight: 3 }}>{name}</Tx>
        <Tx style={T.say}>won the toss.</Tx>
      </Animated.View>
      {down ? (
        <Animated.View style={[s.at, half, s.buttons, { bottom: pad.b, opacity: come }]}>
          <View style={s.one}><Go title="Serve" onPress={() => choose(true)} /></View>
          <View style={s.one}><Go title="Receive" onPress={() => choose(false)} /></View>
        </Animated.View>
      ) : null}
      <Corner shape={sh}><Round icon={CloseIcon} label="Close" onPress={onClose} /></Corner>
    </View>
  );
}

const useS = themed(() => StyleSheet.create({
  at: { position: 'absolute' },
  buttons: { flexDirection: 'row', gap: 10 },
  one: { flex: 1 },
}));
