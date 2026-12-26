/* Where a match was played, said on its reel's own page (Reel.js) for the sake of its weather: a place found by name in Apple Maps,
   or indoors. It is asked of nobody but whoever types it: Umpire never looks for where this iPhone is. */
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { places } from '../../modules/umpire';
import { airOf, placeKey } from '../core/conditions';
import { APPLE, SKIES } from '../core/skies';
import { Row, Rows, Section, SIDE, Tx } from '../ui/kit';
import { useColours, useType } from '../ui/theme';
import { SOURCES } from '../weather';

export const placeSaid = ({ place }) => (!place ? 'Add' : place.indoors ? 'Indoors' : place.name);
const WAIT = 350; // after the last letter, before Apple is asked

/* The weather it was played in, in one line, and Apple's mark with it, as Apple asks: a tap opens where it comes from. */
function Air({ icon, text }) {
  const T = useType();
  const C = useColours();
  const [x, y, w, h] = APPLE.box;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`The weather then: ${text}. From Apple Weather, on Apple’s website`} onPress={() => Linking.openURL(SOURCES).catch(() => {})} style={({ pressed }) => [s.air, { opacity: pressed ? 0.5 : 1 }]}>
      <Svg width={24} height={24} viewBox="0 0 24 24"><Path d={SKIES[icon]} fill="none" stroke={C.soft} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>
      <Tx style={[T.say, s.words]}>{text}</Tx>
      <View style={s.mark}><Svg width={(15 * w) / h} height={15} viewBox={`${x} ${y} ${w} ${h}`}><Path d={APPLE.path} fill={C.soft} /></Svg><Tx style={[T.say, s.apple]}>Weather</Tx></View>
    </Pressable>
  );
}

export function Place({ where }) {
  const T = useType();
  const C = useColours();
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState(null); // { words, list }; list null where Apple couldn't be reached
  const words = typed.trim();
  useEffect(() => {
    if (words.length < 3) { setFound(null); return undefined; }
    let open = true;
    const asked = setTimeout(() => places(words).then((list) => { if (open) setFound({ words, list }); }), WAIT);
    return () => { open = false; clearTimeout(asked); };
  }, [words]);
  const { place, scene, state, put, again } = where;
  const key = placeKey(place);
  const weather = airOf(scene);
  const list = (found && found.list) || [];
  const here = place && !place.indoors && !list.some((x) => placeKey(x) === key) ? [place] : [];
  const line = (x, i) => {
    const on = !!x.name && !!place && x.name === place.name && Math.abs(x.lat - place.lat) < 0.01 && Math.abs(x.lon - place.lon) < 0.01;
    return <Row key={`${x.name}${i}`} title={x.name} detail={x.line || null} ticked={on} onPress={() => { put(on ? null : x); setTyped(''); }} label={[x.name, x.line].filter(Boolean).join(', ')} />;
  };
  const none = found && found.words === words && !list.length ? (found.list ? 'Nothing found' : 'Apple Maps couldn’t be reached') : null;
  return (
    <View style={s.parts}>
      <Section title="Where it was played" footer="Found by name in Apple Maps and kept on this iPhone, to about a kilometre. Your next matches start with it.">
        <Rows>
          <View style={s.field}>
            <TextInput
              value={typed}
              onChangeText={setTyped}
              placeholder="Club, Park or Town"
              placeholderTextColor={C.soft}
              selectionColor={C.you}
              keyboardAppearance={C.dark ? 'dark' : 'light'}
              accessibilityLabel="Find where it was played, by name"
              autoCapitalize="words"
              autoComplete="off"
              autoCorrect={false}
              spellCheck={false}
              textContentType="none"
              returnKeyType="search"
              clearButtonMode="while-editing"
              maxFontSizeMultiplier={1.4}
              style={[T.body, s.input, { outlineStyle: 'none' }]}
            />
          </View>
          {words ? list.map(line) : null}
          {words && none ? <Row title={none} disabled /> : null}
          {here.map(line)}
          <Row title="Indoors" ticked={!!(place && place.indoors)} onPress={() => { put(place && place.indoors ? null : { indoors: true }); setTyped(''); }} />
        </Rows>
      </Section>
      {!place || place.indoors ? null : weather ? <Air {...weather} /> : (
        <Rows>{state === 'looking' ? <Row title="Finding the weather…" /> : <Row title="The weather couldn’t be found" value="Try Again" onPress={again} label="The weather couldn’t be found. Try again" />}</Rows>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  parts: { gap: 22 },
  air: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: SIDE },
  words: { flexShrink: 1 },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 3, marginLeft: 'auto' },
  apple: { fontWeight: '500' },
  field: { minHeight: 60, justifyContent: 'center', paddingHorizontal: SIDE },
  input: { minHeight: 48, paddingVertical: 8 },
});
