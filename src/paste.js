/* What is on the iPhone's clipboard, for a Paste button (a key, or a story written elsewhere), and something put there. React Native's own clipboard module
   ('Clipboard', in every build) is asked for directly and only when Paste is tapped: React Native's top-level
   Clipboard warns that it is moving out of React Native. iOS asks the person before it hands over what another app
   copied. */
import { TurboModuleRegistry } from 'react-native';

// Whether it was copied.
export function copy(text) {
  try {
    TurboModuleRegistry.get('Clipboard').setString(text);
    return true;
  } catch (e) {
    return false;
  }
}

export async function pasted() {
  try {
    const clipboard = TurboModuleRegistry.get('Clipboard');
    const text = clipboard ? await clipboard.getString() : '';
    return typeof text === 'string' ? text : '';
  } catch (e) {
    return '';
  }
}
