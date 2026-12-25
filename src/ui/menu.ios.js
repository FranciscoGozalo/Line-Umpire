/* What is tapped to choose something, with iOS's own menu (modules/umpire/ios/MenuButton.swift): on iOS 26 it pours out of
   the glass. items: core/setup.js; onPick(id). menu.js is the same in a browser. */
import React from 'react';
import { requireNativeView } from 'expo';
import { previewMenu } from '../preview';

const Native = requireNativeView('Umpire');
const picked = (onPick) => (e) => onPick(e.nativeEvent.id);

// A glass capsule: words, with the ball of whoever serves before them, or the arrows of a choice after.
export function MenuCapsule({ title, items, onPick, label, ball, arrows, style, name }) {
  return <Native title={title} items={items} label={label} ball={!!ball} arrows={!!arrows} opens={previewMenu === name} onPick={picked(onPick)} style={[{ height: 50 }, style]} />;
}
