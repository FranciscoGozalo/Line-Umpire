/* Apple's own symbols (SF Symbols, through expo-symbols) on a build that has them: 0.3.0 and later. On 0.2.0, which
   JavaScript updates also reach, there is no such native view, nothing of the package is loaded, and SymbolView is
   null: icons.js then draws its own pictures, as it always has. */
import { requireOptionalNativeModule } from 'expo';

function symbolView() {
  if (!requireOptionalNativeModule('SymbolModule')) return null;
  try {
    return require('expo-symbols').SymbolView || null;
  } catch (e) {
    return null;
  }
}

export const SymbolView = symbolView();
