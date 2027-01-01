/* The patch that is given to everybody: Pride (Francisco, 1 January 2027: "i want a LGBTQIA+ one", and of its page, "inspirational be your true self on
   court; that kind of thing (should be uplifting)"). It waits undyed on its shelf as any other does, and its own page says what it is and how to
   have it: tapped three times it is sewn in front of you, whole and in one go (studio/gift.js), and is then on the bag, to be shared. Left while it
   was being sewn it is on the bag all the same, and with Reduce Motion it is there at once. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useAchievements, useGive } from '../achievements';
import { TAPS } from '../core/achievements';
import { giftOf } from '../core/bag';
import { previewed, previewScreen } from '../preview';
import { ShareIcon } from '../ui/icons';
import { Go, Tx } from '../ui/kit';
import { Page, useShape } from '../ui/page';
import { PatchGlow, PatchPicture } from '../ui/patch';
import { Studio } from '../ui/Studio';
import { useColours, useReduceMotion, useType } from '../ui/theme';
import { done, tick } from '../ui/touch';

const PHOTOGRAPH = !!previewScreen && !(previewed && previewed.sew);
const LONGEST = 9000; // from the last tap: sewn by then, whatever became of the page that sews it
const native = { useNativeDriver: Platform.OS !== 'web' };
const to = (value, toValue, duration, delay = 0) => Animated.timing(value, { toValue, duration, delay, easing: Easing.inOut(Easing.cubic), ...native });

export default function Gift({ go, back, patch }) {
  const T = useType();
  const C = useColours();
  const { h } = useShape();
  const reduce = useReduceMotion();
  const all = useAchievements();
  const give = useGive();
  const on = !!all.of[patch.id].at;
  const [was] = useState(on); // as it was when the page was opened
  const [taps, setTaps] = useState(0);
  const own = useRef({ taps: 0, over: on, wait: null }).current;
  const [whole] = useState(() => new Animated.Value(on ? 1 : 0)); // in its colours, in place of the undyed one
  const [told] = useState(() => new Animated.Value(on ? 1 : 0)); // what is said of it once it is on, and the way to share it
  const [asks] = useState(() => new Animated.Value(on ? 0 : 1));
  const [glow] = useState(() => new Animated.Value(on ? 0.2 : 0));
  const [size] = useState(() => new Animated.Value(1));

  const end = (seen = true) => {
    if (own.over) return;
    own.over = true;
    clearTimeout(own.wait);
    give(patch.id);
    if (!seen) return;
    done();
    AccessibilityInfo.announceForAccessibility('Sewn on your bag');
    to(whole, 1, reduce ? 300 : 1).start();
    to(told, 1, 380, reduce ? 0 : 260).start();
    if (reduce) { to(glow, 0.2, 300).start(); return; }
    Animated.sequence([to(size, 1.06, 480), to(size, 1, 620)]).start();
    Animated.sequence([to(glow, 0.46, 420), to(glow, 0.2, 1400, 200)]).start();
  };
  const tap = () => {
    if (own.taps >= TAPS || own.over) return;
    own.taps += 1;
    setTaps(own.taps);
    tick();
    if (!reduce) Animated.sequence([to(size, 0.96, 120), to(size, 1, 200)]).start();
    if (own.taps < TAPS) return;
    to(asks, 0, 220).start();
    if (reduce) { end(); return; }
    to(glow, 0.16, 5200).start();
    own.wait = setTimeout(end, LONGEST);
  };
  const last = useRef(end);
  last.current = end;
  useEffect(() => () => { clearTimeout(own.wait); if (own.taps >= TAPS) last.current(false); }, []);

  const wide = h < 430 ? 120 : h < 520 ? 150 : 220;
  const content = useMemo(() => giftOf(patch, taps), [patch, taps]);
  const left = TAPS - taps;
  return (
    <Page
      onBack={back}
      bar="Just for Fun"
      left={(
        <View style={s.top}>
          <Animated.View style={{ width: wide, height: wide, transform: [{ scale: size }] }}>
            <PatchGlow id={patch.id} size={wide} style={{ opacity: glow }} />
            <Animated.View style={[s.over, { opacity: whole.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}><PatchPicture id={patch.id} size={wide} won={false} /></Animated.View>
            <Animated.View style={[s.over, { opacity: whole }]}><PatchPicture id={patch.id} size={wide} /></Animated.View>
            {was || reduce || PHOTOGRAPH ? null : <View style={[s.over, { pointerEvents: 'none' }]}><Studio content={content} onSewn={() => end()} style={s.view} /></View>}
            <Pressable
              accessibilityRole={on ? 'image' : 'button'}
              accessibilityLabel={on ? `The ${patch.name} patch, sewn on your bag` : `The ${patch.name} patch`}
              accessibilityHint={on || !left ? undefined : `Tap ${left === TAPS ? 'three times' : left === 1 ? 'once more' : 'twice more'} to sew it on.`}
              disabled={on}
              onPress={tap}
              style={s.over}
            />
          </Animated.View>
          <View style={s.words}>
            <Tx style={[T.title, s.middle]} accessibilityRole="header">{patch.name}</Tx>
            <Tx style={[T.say, s.middle]}>{patch.what}</Tx>
            <View style={s.hint}>
              <Animated.View accessibilityElementsHidden={on || !left} importantForAccessibility={on || !left ? 'no-hide-descendants' : 'auto'} style={{ opacity: asks }}><Tx style={[T.head, s.middle, { color: C.you }]}>Tap the patch three times to sew it on</Tx></Animated.View>
              <Animated.View accessibilityElementsHidden={!on} importantForAccessibility={on ? 'auto' : 'no-hide-descendants'} style={[s.over, { opacity: told }]}><Tx style={[T.head, s.middle, { color: C.you }]}>Sewn on your bag</Tx></Animated.View>
            </View>
          </View>
        </View>
      )}
      right={(
        <View style={s.more}>
          {patch.more.map((x) => <Tx key={x} style={[T.soft, s.middle, { color: C.ink }]}>{x}</Tx>)}
          <Tx style={[T.soft, s.middle, s.strong, { color: C.ink }]}>{patch.last}</Tx>
          <Tx style={[T.foot, s.middle]}>{patch.small}</Tx>
        </View>
      )}
      near
      foot={on ? <Animated.View style={{ opacity: told, transform: [{ translateY: told.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}><Go title="Share Patch" icon={ShareIcon} onPress={() => go('sharepatch', patch.id)} /></Animated.View> : null}
    />
  );
}

const s = StyleSheet.create({
  top: { alignItems: 'center', gap: 14, paddingTop: 4, paddingBottom: 6 },
  words: { gap: 6, paddingHorizontal: 8, alignItems: 'center' },
  hint: { marginTop: 4, alignSelf: 'stretch' },
  middle: { textAlign: 'center' },
  strong: { fontWeight: '600' },
  more: { gap: 12, maxWidth: 340, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 10 },
  over: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  view: { flex: 1 },
});
