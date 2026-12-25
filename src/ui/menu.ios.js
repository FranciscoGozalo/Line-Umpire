/* What is tapped to choose something, with iOS's own menu (modules/umpire/ios/MenuButton.swift): on iOS 26 it pours out of
   the glass. items: core/setup.js; onPick(id). menu.js is the same in a browser. */
import React from 'react';
import { View } from 'react-native';
import { requireNativeView } from 'expo';
import { previewMenu } from '../preview';

const Native = requireNativeView('Umpire');
const picked = (onPick) => (e) => onPick(e.nativeEvent.id);

// A glass capsule: words, with the ball of whoever serves before them, or the arrows of a choice after.
export function MenuCapsule({ title, items, onPick, label, ball, arrows, style, name }) {
  return <Native glass title={title} items={items} label={label} ball={!!ball} arrows={!!arrows} opens={previewMenu === name} onPick={picked(onPick)} style={[{ height: 50 }, style]} />;
}
// Words of the page's own, with the menu over them.
export function MenuOver({ children, items, onPick, label, style, name }) {
  return (
    <View style={style}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{children}</View>
      <Native items={items} label={label} opens={previewMenu === name} onPick={picked(onPick)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
    </View>
  );
}
