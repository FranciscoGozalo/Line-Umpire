/* The app's menus where there is no iOS to draw them (the browser preview): glass that pours out of what was tapped, as iOS
   26's own does (menu.ios.js, which is what an iPhone shows). The same parts, used the same way. */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import { previewMenu } from '../preview';
import { Glass } from './glass';
import { ArrowsIcon, TickIcon } from './icons';
import { Ball, oneLine, Tx } from './kit';
import { useShape } from './page';
import { themed, useColours } from './theme';

const WIDE = 250;
const EACH = 46;

function useMenu(items, onPick, name) {
  const from = useRef(null);
  const [at, setAt] = useState(null);
  const open = () => from.current.measureInWindow((x, y, w, h) => setAt({ x, y, w, h }));
  useEffect(() => { if (previewMenu && previewMenu === name) setTimeout(open, 60); }, []);
  const menu = at ? <Menu {...{ at, items }} shut={() => setAt(null)} pick={(item) => { if (!item.stays) setAt(null); onPick(item.id); }} /> : null;
  return [from, open, menu];
}

export function MenuCapsule({ title, items, onPick, label, ball, arrows, style, name }) {
  const C = useColours();
  const [from, open, menu] = useMenu(items, onPick, name);
  return (
    <View ref={from} style={[{ height: 50 }, style]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={open} style={StyleSheet.absoluteFill}>
        <Glass style={s.capsule}>
          {ball ? <Ball size={12} /> : null}
          <Tx {...oneLine(0.7)} maxFontSizeMultiplier={1.25} style={{ color: C.ink, fontSize: 16, fontWeight: '500', letterSpacing: -0.2, flexShrink: 1 }}>{title}</Tx>
          {arrows ? <ArrowsIcon size={13} color={C.soft} /> : null}
        </Glass>
      </Pressable>
      {menu}
    </View>
  );
}
export function MenuOver({ children, items, onPick, label, style, name }) {
  const [from, open, menu] = useMenu(items, onPick, name);
  return (
    <View ref={from} style={style}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={open} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>{children}</Pressable>
      {menu}
    </View>
  );
}

function Menu({ at, items, pick, shut }) {
  const C = useColours();
  const st = useS();
  const { w, h, inset } = useShape();
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(p, { toValue: 1, duration: 380, easing: Easing.bezier(0.24, 1.2, 0.42, 1), useNativeDriver: false }).start(); }, []);
  const tall = items.length * EACH + new Set(items.map((x) => x.section)).size * 15 + 3;
  const left = Math.max(10, Math.min(w - inset.right - WIDE - 6, at.w > 40 && at.h < 60 ? at.x + at.w / 2 - WIDE / 2 : at.x - 8));
  const top = Math.max(8, Math.min(h - inset.bottom - tall - 6, at.h < 60 ? at.y + at.h - tall : at.y - 8));
  const grow = { opacity: p.interpolate({ inputRange: [0, 0.4], outputRange: [0.2, 1], extrapolate: 'clamp' }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] };
  return (
    <Modal transparent visible animationType="none" onRequestClose={shut}>
      <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={shut} />
      <Animated.View style={[{ position: 'absolute', left, top, width: WIDE }, grow]}>
        <Glass interactive={false} style={st.menu} accessibilityRole="menu">
          {items.map((item, i) => (
            <React.Fragment key={item.id}>
              {i && items[i - 1].section !== item.section ? <View style={st.rule} /> : null}
              <Pressable accessibilityRole="menuitem" accessibilityState={{ checked: item.on }} accessibilityLabel={item.name} onPress={() => pick(item)} style={({ pressed }) => [st.item, pressed && { backgroundColor: C.fill }]}>
                <View style={st.tick}>{item.on ? <TickIcon size={17} color={C.ink} /> : null}</View>
                <Tx {...oneLine(0.8)} style={{ color: C.ink, fontSize: 17, letterSpacing: -0.2, flexShrink: 1 }}>{item.name}</Tx>
              </Pressable>
            </React.Fragment>
          ))}
        </Glass>
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({ capsule: { flex: 1, borderRadius: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 14 } });
const useS = themed((C) => StyleSheet.create({
  menu: { borderRadius: 30, padding: 9, backgroundColor: C.dark ? 'rgba(42, 51, 46, 0.92)' : 'rgba(255, 255, 255, 0.92)' },
  item: { height: EACH, borderRadius: 21, flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 10, paddingRight: 14 },
  tick: { width: 18, alignItems: 'center' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginVertical: 7, marginHorizontal: 14 },
}));
