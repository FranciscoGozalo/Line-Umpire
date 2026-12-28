/* A sheet: what is opened over a page and put away again (Settings, a player, a match's share), as The Tennis Broker opens its own
   (Francisco, 28 December 2026: "I'm looking for consistency between the 2 apps"). On iPhone it is iOS's own page sheet, which React
   Native's Modal presents: it comes up from the foot, is pulled down to put it away, and floats in the middle of a screen wide enough.
   Inside, the pages are laid out to the sheet's own size and its own safe areas (page.js Sized, measured where it lies), never the
   screen's: a sheet starts below the status, and in the middle of an open Duo it is nowhere near the system's column.

   In a browser, where the app is photographed and walked (tools/), a sheet is drawn as iOS draws one, near enough to lay its pages out
   by: from just under the status to the foot on a narrow screen, a card in the middle of a wide one, the whole of a low one.

     visible   whether it is open            onClose   it was pulled down, or (Android) Back was pressed
     still     shown for a photograph: nothing moves */
import React, { createContext, useContext } from 'react';
import { Modal, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColours } from './theme';

// What a page is told of the sheet it is in: { first: it is the sheet's first page, so its way back puts the sheet away }; null on a page.
const In = createContext(null);
export const useSheet = () => useContext(In);
export const InSheet = In.Provider;

const native = Platform.OS !== 'web';
// a sheet turns with the app, whichever way up it is held
const EVERY_WAY_UP = ['portrait', 'portrait-upside-down', 'landscape', 'landscape-left', 'landscape-right'];

// A browser's stand-in: where a sheet lies on a screen of this size, and the safe areas it then has of its own.
export function sheetOn(w, h, inset) {
  if (h < 500) return { box: { left: 0, top: 0, width: w, height: h }, inset, round: 0 }; // low: iOS gives it the whole screen
  if (w < 600) {
    const top = Math.max(inset.top, 20) + 10;
    return { box: { left: 0, top, width: w, height: h - top }, inset: { ...inset, top: 0 }, round: 38 };
  }
  const width = Math.min(w - 88, 620);
  const height = Math.min(h - 100, 780);
  return { box: { left: Math.round((w - width) / 2), top: Math.round((h - height) / 2), width, height }, inset: { top: 0, right: 0, bottom: 0, left: 0 }, round: 38, whole: true };
}

export function Sheet({ visible, onClose, still, children }) {
  const C = useColours();
  const { width, height } = useWindowDimensions();
  const outer = useSafeAreaInsets();
  if (native) {
    return (
      <Modal visible={visible} presentationStyle="pageSheet" animationType={still ? 'none' : 'slide'} allowSwipeDismissal onRequestClose={onClose} supportedOrientations={EVERY_WAY_UP}>
        {/* until iOS has told the sheet its own safe areas, a frame later: the screen's without its top, which a sheet starts below */}
        <SafeAreaProvider initialSafeAreaInsets={{ ...outer, top: 0 }} style={[s.fill, { backgroundColor: C.bg }]}>{children}</SafeAreaProvider>
      </Modal>
    );
  }
  const on = sheetOn(width, height, outer);
  const corners = on.whole ? { borderRadius: on.round } : { borderTopLeftRadius: on.round, borderTopRightRadius: on.round };
  // drawn over the page it is on, not in a browser's own dialog: that takes a touch away from whatever is held (it moves the focus)
  return visible ? (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: C.dark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(15, 21, 18, 0.28)' }]} accessibilityViewIsModal>
      <View style={[s.card, on.box, corners, { backgroundColor: C.bg }]}>
        <SafeAreaInsetsContext.Provider value={on.inset}>{children}</SafeAreaInsetsContext.Provider>
      </View>
    </View>
  ) : null;
}

const s = StyleSheet.create({ fill: { flex: 1 }, card: { position: 'absolute', overflow: 'hidden' } });
