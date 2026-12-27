/* A few words asked for, on iPhone: iOS's own alert with a field in it, as Photos asks for an album's name (prompt.js draws one like it
   where there is no iOS to). Used the same way:

     const [prompt, box] = usePrompt();
     prompt({ title, message, value, confirm, onConfirm(text) });
     ... and {box} over the screen (null here).
     tell({ title, message }): the same with nothing to type, and OK */
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useScheme } from './theme';

export function usePrompt() {
  const scheme = useScheme();
  const prompt = useCallback(({ title, message, value, confirm, onConfirm }) => {
    Alert.prompt(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: confirm, isPreferred: true, onPress: (text) => onConfirm(text || '') }], 'plain-text', value, 'default', { userInterfaceStyle: scheme });
  }, [scheme]);
  const tell = useCallback(({ title, message }) => Alert.alert(title, message, [{ text: 'OK' }], { userInterfaceStyle: scheme }), [scheme]);
  return [prompt, null, tell];
}
