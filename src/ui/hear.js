/* Something to hear, one look wherever it is (Francisco, 26 December 2026: "The play button is missing it's round wrapper as well as a
   stop button once started"): play in a round, and while it is heard stop, with a ring that fills as far as it has got. As The Tennis
   Broker's is, but for pause: nothing here is long enough to want one.
   HearDisc is the picture, for a row that is pressed whole; Hear is a button of its own, in a row whose press does something else. */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { PlayIcon, StopIcon } from './icons';
import { useColours } from './theme';
import { tick } from './touch';

const SIZE = 34;
const WIDE = 2.5;
const R = (SIZE - WIDE) / 2;
const ROUND = 2 * Math.PI * R;

// from none to all of it in so long, drawn as the screen is: how far something has got, so it moves with Reduce Motion too
function Ring({ ms }) {
  const C = useColours();
  const [far, setFar] = useState(0);
  useEffect(() => {
    const from = Date.now();
    let frame = requestAnimationFrame(function on() {
      const at = Math.min(1, (Date.now() - from) / ms);
      setFar(at);
      if (at < 1) frame = requestAnimationFrame(on);
    });
    return () => cancelAnimationFrame(frame);
  }, [ms]);
  return (
    <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
      <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={C.you} strokeWidth={WIDE} strokeLinecap="round" fill="none" strokeDasharray={`${ROUND} ${ROUND}`} strokeDashoffset={ROUND * (1 - far)} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} />
    </Svg>
  );
}

// of: what is being heard, { ms }, when it is this; else null
export function HearDisc({ of }) {
  const C = useColours();
  const Picture = of ? StopIcon : PlayIcon;
  return (
    <View style={[s.disc, { backgroundColor: C.fill }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {of && of.ms ? <Ring ms={of.ms} /> : null}
      <Picture size={20} color={C.you} />
    </View>
  );
}

export function Hear({ of, onPress, title }) {
  return (
    <Pressable onPress={() => { tick(); onPress(); }} hitSlop={8} accessibilityRole="button" accessibilityLabel={of ? `Stop ${title}` : `Hear ${title}`} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
      <HearDisc of={of} />
    </Pressable>
  );
}

const s = StyleSheet.create({ disc: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' } });
