/* Asking before something is deleted, on iPhone: iOS's own action sheet (ActionSheetIOS, which every build has), with
   a title, a sentence saying what happens, the red button that does it, and Cancel. ask.js draws one like it where
   there is no iOS to draw it (the browser preview); both are used the same way:

     const [ask, sheet] = useAsk();
     ask({ title, message, confirm, onConfirm, also: [{ words, onPress }], onCancel });
     ... and {sheet} over the screen (null here: iOS draws its own over everything). */
import { useCallback, useRef } from 'react';
import { ActionSheetIOS } from 'react-native';
import { useScheme } from './theme';

export function useAsk() {
  // in the light or dark of the screen it is asked from
  const scheme = useScheme();
  // one question at a time: a second touch while the sheet is coming up asks nothing more
  const up = useRef(false);
  const ask = useCallback(({ title, message, confirm, onConfirm, also = [], onCancel }) => {
    if (up.current) return;
    up.current = true;
    ActionSheetIOS.showActionSheetWithOptions(
      { title, message, options: [confirm, ...also.map((x) => x.words), 'Cancel'], destructiveButtonIndex: 0, cancelButtonIndex: also.length + 1, userInterfaceStyle: scheme },
      (i) => {
        up.current = false;
        const then = i === 0 ? onConfirm : i <= also.length ? also[i - 1].onPress : onCancel;
        if (then) then();
      },
    );
  }, [scheme]);
  return [ask, null];
}
