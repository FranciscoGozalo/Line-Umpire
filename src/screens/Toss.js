/* The coin toss on iPhone: a silver coin with the players' initials is flicked up, comes down and settles on the side that won
   it. The coin is heard and felt, the umpire names whoever won, and they say whether they serve or receive, which is called
   too. (Apple Watch has a toss of its own.) */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { DIP, END, LAND, NAMED, ONE, TWO, flick, lettersOf, tossOn, tossRoom } from '../core/coin';
import { sideLabels } from '../core/match';
import { ready, recordToss } from '../names';
import { previewWon } from '../preview';
import { callToss, canName, hushToss, sayToss } from '../umpire';
import { Coin } from '../ui/coin';
import { liquidGlass } from '../ui/glass';
import { Ground, Wash } from '../ui/ground';
import { CloseIcon } from '../ui/icons';
import { Go, Round, Tx, useReduceMotion } from '../ui/kit';
import { Corner, useShape } from '../ui/page';
import { sizeFor } from '../ui/shape';
import { themed, useColours, useLarger, useType } from '../ui/theme';

const NATIVE = Platform.OS !== 'web';
const { impactAsync, notificationAsync, ImpactFeedbackStyle: Hit, NotificationFeedbackType: Kind } = Haptics;
const feel = (play) => { if (Platform.OS === 'ios') play().catch(() => {}); };
// what is felt, and when: off the thumb, each time it meets the floor, and whoever won
const FELT = [[DIP, () => impactAsync(Hit.Light)], [LAND, () => impactAsync(Hit.Rigid)], [LAND + ONE, () => impactAsync(Hit.Light)], [LAND + ONE + TWO, () => impactAsync(Hit.Soft)]];
const CALLED_MS = 4300; // from the flick until whoever won has been named
const SAID_MS = 2200; // and from the call alone
const PATIENCE = 6000; // for a name still being recorded, once the coin has settled

export default function Toss({ setup, onChosen, onClose }) {
  const T = useType();
  const C = useColours();
  const s = useS();
  const sh = useShape();
  const still = useRef(false);
  still.current = useReduceMotion();
  // shown for a picture or a film (tools/preview.mjs, won=1), whoever was asked for wins it, from the other face
  const [won] = useState(() => (previewWon != null ? previewWon : Math.random() < 0.5 ? 0 : 1));
  const [from] = useState(() => (previewWon != null ? 1 - previewWon : Math.random() < 0.5 ? 0 : 1));
  const [frame, setFrame] = useState(() => flick(0, 0, 0));
  const [down, setDown] = useState(false);
  const come = useRef(new Animated.Value(0)).current;
  const call = useRef({ free: 0, by: 0, chosen: false }).current; // free: when the coin will have been heard; by: when whoever won will have been named, once they are being
  useEffect(() => {
    let asked = 0;
    let was = 0;
    let t = 0;
    let felt = 0;
    let named = false;
    let gone = false;
    recordToss(setup, won);
    const say = (coin, ms) => { if (callToss(setup, won, coin)) call.by = Date.now() + ms; };
    // the coin as it goes up and whoever won in one, or the coin alone while their name is still to come
    const begin = (coin) => {
      call.free = Date.now() + (coin ? CALLED_MS - SAID_MS : 0);
      if (canName(setup, won)) say(coin, coin ? CALLED_MS : SAID_MS);
      else if (coin) callToss(setup, won, true, true);
    };
    const name = () => {
      named = true;
      const late = () => { if (!gone && !call.chosen && !call.by) say(false, SAID_MS); };
      if (!call.by) ready(() => canName(setup, won), PATIENCE).then(() => setTimeout(late, Math.max(0, call.free - Date.now())));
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
        if (!call.free) begin(false);
        setFrame(flick(END, from, won));
        if (!named) name();
        return;
      }
      if (t < 0.1) { asked = requestAnimationFrame(step); return; }
      if (!call.free) begin(true);
      const at = t - 0.1;
      while (felt < FELT.length && at >= FELT[felt][0]) feel(FELT[felt++][1]);
      const o = flick(at, from, won);
      setFrame(o);
      if (!named && at >= NAMED) name();
      if (!o.still) asked = requestAnimationFrame(step);
    };
    asked = requestAnimationFrame(step);
    return () => { gone = true; cancelAnimationFrame(asked); if (!call.chosen) hushToss(); };
  }, []);
  const names = sideLabels(setup);
  const name = { You: 'You', Us: 'We', Them: 'They' }[names[won]] || names[won];
  const { w, h, side } = sh;
  const size = sizeFor(name, tossRoom(sh), 46, 24);
  const line = Math.round(size * 1.22);
  // "won the toss." grows with Larger Text, and the coin lies clear of it all the same
  const { x, y, r, rise, said, go } = tossOn(sh, line + Math.ceil(T.say.lineHeight * Math.min(2, useLarger())));
  const choose = (serve) => {
    call.chosen = true;
    // however soon that is, whoever won is named to the end first
    if (call.by) setTimeout(() => sayToss(setup, won, serve, true), Math.max(0, call.by - Date.now()));
    else ready(() => canName(setup, won), PATIENCE / 2).then(() => sayToss(setup, won, serve, false));
    onChosen(won, serve);
  };
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} accessibilityViewIsModal>
      <Wash w={w} h={h} />
      <Ground w={w} h={h} />
      <Coin o={frame} from={from} letters={lettersOf(setup)} r={r} rise={rise} x={x} y={y} />
      <Animated.View accessibilityLiveRegion="polite" style={[s.at, said, { opacity: come, transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [still.current ? 0 : 12, 0] }) }] }]}>
        <Tx maxFontSizeMultiplier={1} numberOfLines={1} style={[{ color: won ? C.ink : C.you, fontSize: size, lineHeight: line, fontWeight: '600', letterSpacing: -1.4, paddingRight: 3 }, side ? null : s.middle]}>{name}</Tx>
        <Tx style={[T.say, side ? null : s.middle]}>won the toss.</Tx>
      </Animated.View>
      {down ? (
        <Animated.View style={[s.at, go, s.buttons, liquidGlass ? { transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [still.current ? 0 : 12, 0] }) }] } : { opacity: come }]}>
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
  middle: { textAlign: 'center' },
}));
