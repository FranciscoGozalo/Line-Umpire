/* A patch won in a match, on the match's page (Francisco, 1 January 2027: "Yes, build Achievements"). The first time the page is opened it is sewn on
   the bag in front of you, once it has been scrolled to; after that, and for any others the match won, it is a row, the way to the patch itself. */
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useAchievements, useBagColour, useSeen } from '../achievements';
import { keyOf, patchesOf } from '../core/achievements';
import { sewingOf } from '../core/bag';
import { previewed, previewScreen } from '../preview';
import { Bag } from './bag';
import { Eyes, whenSeen } from './drawn';
import { Rows, Section, Tx } from './kit';
import { PatchRow } from './patch';
import { whole } from './summary';
import { useReduceMotion, useType } from './theme';

export function MatchPatches({ id, go }) {
  const all = useAchievements();
  const { seen, see } = useSeen();
  const its = patchesOf(all, id);
  // as it was when the page was opened: it stays there once it has been sewn
  const [first] = useState(() => its.find((p) => !seen.has(keyOf(p.id, id))) || null);
  const fresh = its.includes(first) ? first : null;
  const rest = its.filter((p) => p !== fresh);
  if (!its.length) return null;
  const open = (p) => go('patch', keyOf(p.id, id));
  return (
    <>
      {fresh ? <Sewn patch={fresh} all={all} onDone={() => see(its.map((p) => keyOf(p.id, id)))} onPress={() => open(fresh)} /> : null}
      {rest.length ? <Section title={fresh ? 'Also in this match' : rest.length === 1 ? 'Patch' : 'Patches'}><Rows>{rest.map((p) => <PatchRow key={p.id} patch={p} onPress={() => open(p)} />)}</Rows></Section> : null}
    </>
  );
}

const PHOTOGRAPH = !!previewScreen && !(previewed && previewed.sew);
function Sewn({ patch, all, onDone, onPress }) {
  const T = useType();
  const { look } = useBagColour();
  const reduce = useReduceMotion();
  const eyes = useContext(Eyes);
  const view = useRef(null);
  const told = useRef(new Animated.Value(reduce || PHOTOGRAPH ? 1 : 0)).current;
  const [begun, setBegun] = useState(!!previewScreen);
  useEffect(() => (begun ? undefined : whenSeen(view, eyes, () => setBegun(true))), []);
  const content = useMemo(() => {
    const of = sewingOf(patch, [...all.won, ...all.fun], look);
    return begun ? of : { ...of, sew: null };
  }, [patch, all, look, begun]);
  const done = () => { onDone(); Animated.timing(told, { toValue: 1, duration: reduce ? 0 : 320, useNativeDriver: true }).start(); };
  return (
    <Section title="New Patch">
      <View ref={view} collapsable={false}>
        <Pressable accessibilityRole="button" accessibilityLabel={`New patch: ${patch.name}. ${patch.done}`} accessibilityHint="Opens the patch." onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
          <Bag content={content} still={PHOTOGRAPH} onSewn={done} />
          <Animated.View style={[s.told, { opacity: told }]}>
            <Tx style={[T.title, s.middle]}>{patch.name}</Tx>
            <Tx style={[T.say, s.middle]}>{whole(patch.done)}</Tx>
          </Animated.View>
        </Pressable>
      </View>
    </Section>
  );
}

const s = StyleSheet.create({ told: { marginTop: 18, paddingHorizontal: 12, gap: 4 }, middle: { textAlign: 'center' } });
