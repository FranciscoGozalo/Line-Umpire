/* Shown over a camera step while the phone is upright: the court's width only fits a picture that is wider than it
   is tall, so the phone goes on its side, on the fence. One picture, one sentence, and the way back. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { DuoClose, PhoneTurn } from '../ui/icons';
import { Tx, useReduceMotion } from '../ui/kit';
import { BackButton, useShape } from '../ui/layout';
import { themed, useType } from '../ui/theme';

const WHY = {
  aim: 'Aiming needs the phone sideways on the fence, so the whole court fits in the picture.',
  mark: 'The court is marked with the phone sideways, as it sits on the fence.',
  checks: 'The court was marked with the phone sideways. Turn it back to carry on.',
  calling: 'Calls are paused. Turn the phone back on its side, as it was when the court was set up.',
};

// The same for an iPhone Duo that is open: calling is set up and run with it closed.
const WHY_FOLD = {
  aim: 'Line calling is set up and run with iPhone Duo closed, on its side on the fence. Open it afterwards to look back over the session.',
  mark: 'The court is marked with iPhone Duo closed, on its side on the fence.',
  checks: 'The court was marked with iPhone Duo closed. Close it again to carry on.',
  calling: 'Calls are paused. Close iPhone Duo and put it back on the fence to carry on.',
};

export default function Turn({ screen, onBack, fold }) {
  const T = useType();
  const s = useS();
  const { pad } = useShape();
  const reduce = useReduceMotion();
  const [turn, setTurn] = useState(1);
  const value = useRef(new Animated.Value(0)).current;

  // the phone in the picture turns onto its side, rests, and starts again; with Reduce Motion it is simply on its side
  useEffect(() => {
    if (reduce) { setTurn(1); return undefined; }
    const id = value.addListener(({ value: v }) => setTurn(v));
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(500),
      Animated.timing(value, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
      Animated.delay(1600),
      Animated.timing(value, { toValue: 0, duration: 1, useNativeDriver: false }),
    ]));
    loop.start();
    return () => { loop.stop(); value.removeListener(id); };
  }, [reduce, value]);

  return (
    <View style={[StyleSheet.absoluteFill, s.wrap, { paddingTop: pad.top, paddingBottom: pad.bottom, paddingLeft: pad.left, paddingRight: pad.right }]} accessibilityViewIsModal>
      <View style={s.bar}>
        <BackButton onPress={onBack} label={screen === 'calling' ? 'Stop Calling' : 'Back'} />
      </View>
      <View style={s.middle}>
        {fold ? <DuoClose close={turn} /> : <PhoneTurn turn={turn} />}
        <Tx style={[T.title, s.centre]} accessibilityRole="header">{fold ? 'Close iPhone Duo' : 'Turn the Phone on Its Side'}</Tx>
        <Tx style={[T.sub, s.centre, s.why]}>{fold ? WHY_FOLD[screen] : WHY[screen]}</Tx>
      </View>
      <View style={s.bar} />
    </View>
  );
}

const useS = themed((C) => StyleSheet.create({
  wrap: { backgroundColor: C.bg },
  bar: { height: 44, flexDirection: 'row', alignItems: 'center' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  centre: { textAlign: 'center' },
  why: { maxWidth: 360 },
}));
