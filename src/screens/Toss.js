/* The coin toss on iPhone: a tennis ball turned over like a coin comes to rest, the side that won it is named, and they say
   whether they serve or receive. The umpire calls it. (Apple Watch has a toss of its own.) */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { sideLabels } from '../core/match';
import { sayToss } from '../umpire';
import { Ground } from '../ui/ground';
import { CloseIcon } from '../ui/icons';
import { Go, Round, Tx, useReduceMotion } from '../ui/kit';
import { Corner, useShape } from '../ui/page';
import { sizeFor } from '../ui/shape';
import { themed, useColours, useType } from '../ui/theme';

const NATIVE = Platform.OS !== 'web';
const TURNS = 7;

export default function Toss({ setup, onChosen, onClose }) {
  const T = useType();
  const C = useColours();
  const s = useS();
  const sh = useShape();
  const reduce = useReduceMotion();
  const [won] = useState(() => (Math.random() < 0.5 ? 0 : 1));
  const [down, setDown] = useState(false);
  const spin = useRef(new Animated.Value(0)).current;
  const come = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const land = () => {
      setDown(true);
      if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Animated.timing(come, { toValue: 1, duration: reduce ? 200 : 420, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
    };
    const turn = Animated.timing(spin, { toValue: 1, duration: reduce ? 250 : 1500, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE });
    turn.start(({ finished }) => { if (finished) land(); });
    return () => turn.stop();
  }, []);
  const names = sideLabels(setup);
  const name = { You: 'You', Us: 'We', Them: 'They' }[names[won]] || names[won];
  const { w, h, pad, mid, side } = sh;
  // on an open Duo the ball is on one half and what is chosen on the other
  const half = side ? { left: mid + (sh.kind === 'open' ? 36 : 15), right: pad.r } : { left: pad.l, right: pad.r };
  const room = side ? w - half.left - half.right : w - pad.l - pad.r;
  const size = sizeFor(name, room, 46, 24);
  const big = side ? 132 : sh.kind === 'tall' ? 170 : 128;
  const flip = reduce ? { opacity: spin } : {
    transform: [
      { translateY: spin.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, -big * 0.55, 0] }) },
      { perspective: 700 },
      { rotateX: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${360 * TURNS}deg`] }) },
    ],
  };
  const choose = (serve) => { sayToss(setup, won, serve); onChosen(won, serve); };
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} accessibilityViewIsModal>
      <Ground w={w} h={h} />
      <View style={[s.at, s.centre, side ? { left: pad.l, width: mid - pad.l * 1.5, top: 0, bottom: 0 } : { left: 0, right: 0, top: pad.t, height: mid - pad.t }]}>
        <Animated.View style={flip}><View style={[s.ball, { width: big, height: big, borderRadius: big / 2, borderColor: C.ring }]} /></Animated.View>
      </View>
      <Animated.View accessibilityLiveRegion="polite" style={[s.at, half, side ? { top: 0, bottom: pad.b + 70, justifyContent: 'center' } : { top: mid + 10 }, { opacity: come, transform: [{ translateY: come.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : 12, 0] }) }] }]}>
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

const useS = themed((C) => StyleSheet.create({
  at: { position: 'absolute' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  ball: { backgroundColor: C.lime, borderWidth: 5 },
  buttons: { flexDirection: 'row', gap: 10 },
  one: { flex: 1 },
}));
