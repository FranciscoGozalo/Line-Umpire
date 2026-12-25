/* Where a player is added, over a list of them: a first name typed, which also narrows the list to those it could be. Done
   on the keyboard adds them and leaves it open for the next. */
import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { cleanName } from '../core/match';
import { PlusIcon } from './icons';
import { Round, SIDE } from './kit';
import { useColours, useType } from './theme';

export const narrowed = (list, typed, nameOf = (x) => x) => { const t = cleanName(typed).toLowerCase(); return t ? list.filter((x) => nameOf(x).toLowerCase().includes(t)) : list; };
export const REMOVE = (name, played) => ({ title: `Remove ${name}?`, message: played ? 'They leave your players. Their matches stay.' : 'They leave your players.', confirm: 'Remove' });

// words: what the field says before anything is typed
export function AddPlayer({ typed, setTyped, onAdd, words = 'Add Player' }) {
  const C = useColours();
  const T = useType();
  const name = cleanName(typed);
  const add = () => { if (name) { onAdd(name); setTyped(''); } };
  return (
    <View style={s.field}>
      <TextInput
        value={typed}
        onChangeText={setTyped}
        placeholder={words}
        placeholderTextColor={C.soft}
        selectionColor={C.you}
        keyboardAppearance={C.dark ? 'dark' : 'light'}
        accessibilityLabel="Add a player by first name"
        autoCapitalize="words"
        autoComplete="off"
        autoCorrect={false}
        spellCheck={false}
        textContentType="none"
        returnKeyType="done"
        maxLength={20}
        maxFontSizeMultiplier={1.4}
        onSubmitEditing={add}
        submitBehavior={name ? 'submit' : 'blurAndSubmit'}
        style={[T.body, s.input, { outlineStyle: 'none' }]}
      />
      {name ? <Round icon={PlusIcon} label={`Add ${name}`} onPress={add} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingLeft: SIDE, paddingRight: 8 },
  input: { flex: 1, minHeight: 48, paddingVertical: 8 },
});
