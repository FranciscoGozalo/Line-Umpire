/* The app's four places, Home, Players, Trends and History, as The Tennis Broker has Today, Players, Board and History (Francisco, 28
   December 2026: "History and players should be separate buttons"; "The tennis broker and the tennis umpire should look like a suite of
   apps from the same family"; and the next day, "Trends should be itself own button like home, players, history": it stands where the
   Board does, how somebody is doing before what was played). They lie where The Tennis Broker's do, and behave as its do:

   - along the foot of an iPhone, a picture over each name, and along the top of an open Duo upright, by name: the sliding glass of iOS
     26's tab bars (The Tennis Broker's SlidingTabs). The place chosen sits on a lens; press anywhere on the bar and it swells a little
     while the lens follows the finger along it; let go on one to open it, or well off the bar and nothing changes;
   - at the foot of the system's column on an iPhone Duo, and at the end of an iPhone on its side, one under another: a group of
     pictures as a page's actions are (actions.js), which grows with their names when held.

   The pictures are The Tennis Broker's own for the same places: a house, two people, a clock, filled; Trends' is
   rising bars, as solid. VoiceOver hears each by name.

     at    which of them the page is            pick(id)  another is chosen */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { Actions } from './actions';
import { Glass } from './glass';
import { BarsIcon, ClockIcon, HouseIcon, PeopleIcon } from './icons';
import { oneLine, Tx } from './kit';
import { PAD, TOP_WIDE } from './shape';
import { useColours, useReduceMotion } from './theme';
import { tick } from './touch';

export const TABS = [['home', 'Home', HouseIcon], ['players', 'Players', PeopleIcon], ['trends', 'Trends', BarsIcon], ['matches', 'History', ClockIcon]];
export const isTab = (at) => TABS.some(([id]) => id === at);

/* How they lie on a screen (shape.js): 'side' wherever the page's own buttons stand one under another, 'top' on an open Duo upright,
   else 'foot'. */
export const tabsLie = (sh) => (sh.column || sh.kind === 'low' ? 'side' : sh.kind === 'tall' ? 'top' : 'foot');
export const FOOT_BAR = 66; // how tall the bar along the foot is, as The Tennis Broker's
export const TABS_LIFT = FOOT_BAR + 10; // and how far it lifts what else floats at a page's foot
const TOP_BAR = 50;
const REACH = 64; // letting go this far above or below the bar still counts
const ACTIVATE = [{ name: 'activate' }];
const native = Platform.OS !== 'web';
const noSelect = native ? null : { userSelect: 'none' };

// The bar along the foot (a picture over each name, the places sharing its width) or along the top (the names alone).
function Sliding({ at: chosen, pick, foot, height, pad, style }) {
  const C = useColours();
  const reduce = useReduceMotion();
  const [cells, setCells] = useState([]); // each place's own along the bar: { x, w }
  const [hot, setHot] = useState(-1); // the place under the finger while pressed
  const [pressed, setPressed] = useState(false);
  const at = useRef({ frame: null, pressed: false, hot: -1 }).current;
  const box = useRef(null);
  const lensX = useRef(new Animated.Value(0)).current;
  const swell = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  const chosenIndex = TABS.findIndex(([id]) => id === chosen);
  const lensIndex = pressed && hot >= 0 ? hot : chosenIndex;
  const lensCell = cells[lensIndex] || null;

  // At rest, the lens sits on the place chosen.
  useEffect(() => {
    if (pressed) return;
    const cell = cells[chosenIndex];
    if (!cell) return;
    if (!placed.current || reduce) { lensX.setValue(cell.x); placed.current = true; return; }
    Animated.spring(lensX, { toValue: cell.x, useNativeDriver: native, speed: 22, bounciness: 8 }).start();
  }, [chosenIndex, cells, pressed, reduce, lensX]);

  const cellAt = (i) => (e) => {
    const { x, width: w } = e.nativeEvent.layout;
    setCells((now) => {
      if (now[i] && now[i].x === x && now[i].w === w) return now;
      const next = [...now];
      next[i] = { x, w };
      return next;
    });
  };
  const measure = () => { if (box.current && box.current.measureInWindow) box.current.measureInWindow((x, y, w, h) => { at.frame = { x, y, w, h }; }); };

  // The place under a point (the window's terms): along the bar, the nearest; well above or below it, -1.
  const indexAt = (x, y) => {
    const f = at.frame;
    if (!f || y < f.y - REACH || y > f.y + f.h + REACH || !cells.length) return -1;
    const along = x - f.x - pad;
    for (let i = 0; i < TABS.length; i++) if (cells[i] && along < cells[i].x + cells[i].w) return i;
    return TABS.length - 1;
  };
  // The lens follows the finger, kept within the bar.
  const follow = (x, i) => {
    const f = at.frame;
    const cell = cells[i];
    if (!f || !cell) return;
    const last = cells[cells.length - 1];
    const end = last ? last.x + last.w : cell.x + cell.w;
    lensX.setValue(Math.max(0, Math.min(end - cell.w, x - f.x - pad - cell.w / 2)));
  };
  const choose = (i) => {
    if (i === at.hot) return;
    at.hot = i;
    setHot(i);
    if (at.pressed && i >= 0) tick();
  };
  const grow = (to) => {
    if (reduce) { swell.setValue(to); return; }
    Animated.spring(swell, { toValue: to, useNativeDriver: native, speed: 24, bounciness: to ? 8 : 4 }).start();
  };
  const finish = (i) => {
    at.pressed = false;
    at.hot = -1;
    setPressed(false);
    setHot(-1);
    grow(0);
    const target = cells[i >= 0 ? i : chosenIndex];
    if (target) {
      if (reduce) lensX.setValue(target.x);
      else Animated.spring(lensX, { toValue: target.x, useNativeDriver: native, speed: 22, bounciness: 8 }).start();
    }
    if (i >= 0 && i !== chosenIndex) pick(TABS[i][0]);
  };

  const responder = {
    onStartShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      at.pressed = true;
      setPressed(true);
      grow(1);
      const start = (x, y) => {
        const i = indexAt(x, y);
        choose(i);
        if (i >= 0) follow(x, i);
      };
      // measured as it is laid out (a measure now would catch it swelling); the first touch may come sooner
      if (at.frame) start(pageX, pageY);
      else if (box.current && box.current.measureInWindow) box.current.measureInWindow((x, y, w, h) => { at.frame = { x, y, w, h }; if (at.pressed) start(pageX, pageY); });
    },
    onResponderMove: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      const i = indexAt(pageX, pageY);
      choose(i);
      if (i >= 0) follow(pageX, i);
    },
    onResponderRelease: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      // let go before the bar was measured, as the app opens: once it is, or the tap would do nothing
      if (!at.frame && box.current && box.current.measureInWindow) box.current.measureInWindow((x, y, w, h) => { at.frame = { x, y, w, h }; finish(indexAt(pageX, pageY)); });
      else finish(indexAt(pageX, pageY));
    },
    onResponderTerminate: () => finish(-1),
  };
  const lit = C.dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(15, 21, 18, 0.09)';
  return (
    <Animated.View ref={box} collapsable={false} onLayout={measure} {...responder} style={[style, noSelect, { transform: [{ scale: swell.interpolate({ inputRange: [0, 1], outputRange: [1, foot ? 1.035 : 1.05] }) }] }]}>
      <Glass interactive={false} accessibilityRole="tablist" style={{ height, borderRadius: height / 2, padding: pad }}>
        <View style={s.cells}>
          {lensCell ? <Animated.View style={[s.lens, { width: lensCell.w, borderRadius: (height - pad * 2) / 2, backgroundColor: lit, borderWidth: pressed ? 1 : 0, borderColor: C.line, transform: [{ translateX: lensX }, { scale: swell.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }]} /> : null}
          {TABS.map(([id, name, Picture], i) => {
            const on = i === lensIndex;
            const color = on ? C.you : C.soft;
            return (
              <View
                key={id}
                onLayout={cellAt(i)}
                accessible
                accessibilityRole="tab"
                accessibilityLabel={name}
                accessibilityState={{ selected: i === chosenIndex }}
                accessibilityActions={ACTIVATE}
                onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'activate' && i !== chosenIndex) pick(id); }}
                style={foot ? s.tab : s.word}
              >
                {foot ? <Picture size={24} color={color} filled /> : null}
                <Tx {...oneLine(0.8)} maxFontSizeMultiplier={1.15} style={foot ? [s.name, { color }] : { color: on ? C.ink : C.soft, fontSize: 16, fontWeight: on ? '600' : '500', letterSpacing: -0.2 }}>{name}</Tx>
              </View>
            );
          })}
        </View>
      </Glass>
    </Animated.View>
  );
}

export function Tabs({ at, pick, shape: sh }) {
  const lie = tabsLie(sh);
  if (lie === 'side') {
    const items = TABS.map(([id, name, Picture]) => ({ icon: Picture, label: name, selected: id === at, onPress: () => { if (id !== at) pick(id); } }));
    const where = sh.column ? { [sh.column.side]: sh.column.in - 22 - PAD, bottom: sh.pad.b } : { right: Math.max(14, sh.inset.right - 45) - PAD, bottom: 12 };
    return <Actions role="tablist" axis="column" grow={sh.column && sh.column.side === 'left' ? 'right' : 'left'} items={items} style={[s.at, where]} />;
  }
  // along the top it is as wide as its four names and no wider: nothing of it lies over the page's own buttons beside it
  if (lie === 'top') return <Sliding at={at} pick={pick} height={TOP_BAR} pad={5} style={[s.at, { top: sh.pad.t - 3, left: (sh.w - TOP_WIDE) / 2, width: TOP_WIDE }]} />;
  return <Sliding at={at} pick={pick} foot height={FOOT_BAR} pad={6} style={[s.at, { left: 16, right: 16, bottom: sh.pad.b }]} />;
}

const s = StyleSheet.create({
  at: { position: 'absolute' },
  cells: { flex: 1, flexDirection: 'row', gap: 2 },
  lens: { position: 'absolute', left: 0, top: 0, bottom: 0, pointerEvents: 'none' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  name: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.1 },
  word: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
