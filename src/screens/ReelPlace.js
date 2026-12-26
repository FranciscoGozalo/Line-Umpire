/* Where a match was played, said on its reel's own page (Reel.js) for the sake of its weather: a place found by name in Apple Maps,
   or indoors. It is asked of nobody but whoever types it: Umpire never looks for where this iPhone is. */
import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';
import { places } from '../../modules/umpire';
import { degreesOf, placeKey } from '../core/conditions';
import { Row, Rows, Section, SIDE } from '../ui/kit';
import { useColours, useType } from '../ui/theme';
import { SOURCES } from '../weather';

export const placeSaid = ({ place }) => (!place ? 'Add' : place.indoors ? 'Indoors' : place.name);
const WAIT = 350; // after the last letter, before Apple is asked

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
  const weather = scene && scene.weather;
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
      {place && !place.indoors ? (
        <Section title="The weather then" footer={weather ? '\uF8FF Weather' : null}>
          <Rows>
            {weather ? <Row title={weather.title} detail={`Wind ${weather.wind} ${weather.unit}${weather.later ? `. ${weather.later.title}, ${degreesOf(weather.later.temp)} by the end` : ''}`} value={degreesOf(weather.temp)} />
              : state === 'looking' ? <Row title="Asking Apple Weather…" /> : <Row title="It couldn’t be found" value="Try Again" onPress={again} label="The weather couldn’t be found. Try again" />}
            {weather ? <Row title="Where It Comes From" opens onPress={() => Linking.openURL(SOURCES).catch(() => {})} label="Where Apple Weather comes from, on Apple’s website" /> : null}
          </Rows>
        </Section>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  parts: { gap: 30 },
  field: { minHeight: 60, justifyContent: 'center', paddingHorizontal: SIDE },
  input: { minHeight: 48, paddingVertical: 8 },
});
