/* A page, laid out by shape.js: its words and figures on the ground, scrolling under what floats over them. One column on
   an iPhone; two halves where the sides of the screen can be apart, with nothing across an iPhone Duo's fold.

     title      large, at the head of the page         bar     a few words between the buttons at the top, soft
     onBack     the way back, top left                 actions the page's actions, one glass group (actions.js): [{ icon, label,
                                                               short, onPress, lime }], at the top, or in the Duo's column
     shut       its words, for a page that is closed rather than gone back from
     left right its two halves, one after the other in a column; only left, and it has the whole width
     near       its second half stands close under the first in a column, as one thing
     over       on an open Duo upright: left above the fold and right below it, instead of one long column
     foot       its main button: under the right half on an open Duo, under the left one where it is low, else at the foot
     footLeft   something at the foot of the left half (else at the foot)
     footRight  true: the foot under the right half where it is low, too
     within     which of the page's own parts is open, for one that opens in its place: it starts at its head, and the page is
                back where it was once it closes (null)
     tabs       { at, pick }: the page is one of the app's places (tabs.js), which are drawn with it; what floats at its foot
                stands over them, and its title under them where they lie along the top
   */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Actions } from './actions';
import { previewEdge, previewEnd } from '../preview';
import { Eyes } from './drawn';
import { useSample } from '../sample';
import { Fade, Ground } from './ground';
import { useSheet } from './sheet';
import { Chevron, CloseIcon } from './icons';
import { Round, Tx } from './kit';
import { SampleNote } from './sampled';
import { columnHolds, groupLong, PAD, shapeFor } from './shape';
import { Tabs, TABS_LIFT, tabsLie } from './tabs';
import { useType } from './theme';

/* The size everything is laid out to is the size the app's own view really has, measured as it is laid out: the window's
   size as React Native reports it can lag behind a turn. Until then that report is the first guess. */
const Size = createContext(null);
// sheet: it is a sheet's (sheet.js), whose size is nothing like the window's: nothing is drawn until it is known, and unless the sheet
// is as wide as a screen on its side, its pages are one column
export function Sized({ children, sheet }) {
  const [size, setSize] = useState(null);
  const measure = (e) => {
    const { width, height } = e.nativeEvent.layout;
    if (!(width > 0 && height > 0)) return;
    setSize((old) => (old && old.width === width && old.height === height ? old : { width, height, single: !!sheet && !(width > height && width >= 678) }));
  };
  return <View style={s.fill} onLayout={measure}><Size.Provider value={size}>{sheet && !size ? null : children}</Size.Provider></View>;
}
export function useShape() {
  const reported = useWindowDimensions();
  const { width, height, single } = useContext(Size) || reported;
  const { top, right, bottom, left } = useSafeAreaInsets();
  return useMemo(() => shapeFor(width, height, { top, right, bottom, left }, !!single), [width, height, top, right, bottom, left, single]);
}

/* The page's actions, as one group of glass (actions.js): in the Duo's column one under the other, and at the end of an iPhone on its
   side; else along the top from its right edge, on the title's line. Their pictures stand where each one's own button stood. */
// lined: at the end of the title's line, though there is a column (shape.js columnHolds)
function PageActions({ items, shape: sh, lined }) {
  if (lined) return <Actions items={items} style={[s.at, { right: sh.pad.r - 4 - PAD, top: sh.pad.t - PAD }]} />;
  if (sh.column) return <Actions items={items} axis="column" grow={sh.column.side === 'left' ? 'right' : 'left'} style={[s.at, { [sh.column.side]: sh.column.in - 22 - PAD, top: sh.column.top - PAD }]} />;
  // on its side an iPhone keeps room at its end, and the island is half way down it
  if (sh.kind === 'low') return <Actions items={items} axis="column" style={[s.at, { right: Math.max(14, sh.inset.right - 45) - PAD, top: 18 - PAD }]} />;
  return <Actions items={items} style={[s.at, { right: sh.pad.r - 4 - PAD, top: sh.pad.t - PAD }]} />;
}

// A small button of a page's own that is not one of its actions (the toss's Close): where the first of them would stand.
export function Corner({ children, shape: sh }) {
  const all = React.Children.toArray(children).filter(Boolean);
  return all.map((child, i) => {
    const at = sh.column ? { [sh.column.side]: sh.column.in - 22, top: sh.column.top + i * 54 }
      // on its side an iPhone keeps room at its end, and the island is half way down it
      : sh.kind === 'low' ? { right: Math.max(14, sh.inset.right - 45), top: 18 + i * 54 } : { right: sh.pad.r - 4 + (all.length - 1 - i) * 54, top: sh.pad.t };
    return <View key={child.key || i} style={[s.at, at]}>{child}</View>;
  });
}

const Hold = createContext(() => {});
export const useHold = () => useContext(Hold); // useHold()(true): the page stays still while a finger slides along something
const Reach = createContext(null);
export const useReach = () => useContext(Reach); // useReach()(what, how tall it will be): what has just opened comes clear of the page's foot (unfold.js)

// foot: its main button floats over its foot. lift: so do the app's tabs, by this much
function Pane({ box, pad, top, foot, back, children, still, within = null, lift = 0 }) {
  const sh = useShape();
  const list = useRef(null);
  const at = useRef(0); // how far down the page itself is
  const down = useRef(0); // and how far down it is with something open within it
  const seen = useRef(within);
  useEffect(() => {
    if (seen.current === within) return;
    const to = within ? 0 : at.current;
    seen.current = within;
    if (list.current) list.current.scrollTo({ y: to, animated: false });
  }, [within]);
  const [held, hold] = useState(false);
  const far = useRef(new Animated.Value(previewEdge ? 1 : 0)).current;
  const gone = useRef(false);
  // what waits to be seen before it draws itself in (drawn.js)
  const view = useRef(null);
  const [eyes] = useState(() => { const all = new Set(); return { all, view, watch: (look) => { all.add(look); return () => all.delete(look); } }; });
  const scrolled = (e) => {
    const { y } = e.nativeEvent.contentOffset;
    for (const look of [...eyes.all]) look();
    down.current = y;
    if (!within && !seen.current) at.current = y;
    const now = y > 10;
    if (now === gone.current) return;
    gone.current = now;
    Animated.timing(far, { toValue: now ? 1 : 0, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start();
  };
  const below = lift + (foot ? 56 : 0); // what floats over the page's foot
  const under = sh.pad.b + below;
  const head = back ? top - 6 : Math.max(sh.inset.top, 0) + 14;
  // what opens under a row just touched may open under the button that floats there: it is brought up to stand clear of it, as far as the row
  // it opened from stays in view
  const reach = useRef(null);
  reach.current = (what, tall, still) => {
    if (!what || !view.current || !list.current) return;
    view.current.measureInWindow((_, paneTop, __, paneTall) => what.measureInWindow((___, from) => {
      const by = Math.min(from + tall - (paneTop + paneTall - under - 22), from - paneTop - top - 74);
      if (by > 1 && list.current) list.current.scrollTo({ y: down.current + by, animated: !still });
    }));
  };
  const [reaches] = useState(() => (...of) => reach.current(...of));
  return (
    <View ref={view} style={[s.pane, box]}>
      {still ? <View style={[pad, { paddingTop: top }]}><Eyes.Provider value={eyes}>{children}</Eyes.Provider></View> : (
        <ScrollView
          ref={list}
          onScroll={scrolled}
          onContentSizeChange={previewEnd ? () => list.current && (previewEnd > 1 ? list.current.scrollTo({ y: previewEnd, animated: false }) : list.current.scrollToEnd({ animated: false })) : undefined}
          scrollEventThrottle={32}
          scrollEnabled={!held}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets
          contentInsetAdjustmentBehavior="never"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[pad, { paddingTop: top, paddingBottom: below ? under + 30 : sh.pad.b + 12 }]}
        >
          <Hold.Provider value={hold}><Reach.Provider value={reaches}><Eyes.Provider value={eyes}>{children}</Eyes.Provider></Reach.Provider></Hold.Provider>
        </ScrollView>
      )}
      <Animated.View style={[s.top, { opacity: far, pointerEvents: 'none' }]}><Fade screen={sh} box={{ left: box.left, top: box.top, width: box.width, height: Math.round(head + 10) }} solid={0.6} /></Animated.View>
      {below ? <View style={[s.bottom, { pointerEvents: 'none' }]}><Fade screen={sh} box={{ left: box.left, top: box.top + box.height - under - 44, width: box.width, height: under + 44 }} foot solid={0.52} /></View> : null}
    </View>
  );
}

/* What a page is of, without its ground and the buttons at its top: one of the steps of a journey is that alone (journey.js). */
// lined: the page's buttons are at the end of the title's line where the page is in two halves, so the right one starts under them
export function Body({ title, onBack, left, right, over, near, foot, footLeft, footRight, within, beside, lined, tabs }) {
  const sh = useShape();
  const T = useType();
  const { w, h, pad, mid, kind } = sh;
  const two = sh.side && !!right;
  const fold = kind === 'tall' && over && !!right;
  const lie = tabs ? tabsLie(sh) : null;
  const lift = lie === 'foot' ? TABS_LIFT : 0;
  const headed = !!onBack || lie === 'top'; // something stands along the top, and the title under it
  const top = pad.t + (headed ? 60 : 6);
  // beside: the buttons at the top are on the title's own line, so with Larger Text it grows a little and stops short of them
  const head = title ? <Tx key="title" maxFontSizeMultiplier={beside ? 1.15 : undefined} style={[T.title, s.title]} accessibilityRole="header">{title}</Tx> : null;
  const inside = { paddingLeft: pad.l, paddingRight: pad.r };
  if (two) {
    const gap = kind === 'open' ? 36 : 15;
    const at = [{ paddingLeft: pad.l, paddingRight: gap }, { paddingLeft: gap, paddingRight: pad.r }];
    const under = kind === 'low' && !footLeft && !footRight; // the foot is on the left
    const own = [footLeft || (under && foot), under ? null : foot];
    return (
      <>
        <Pane key="l" box={{ left: 0, top: 0, width: mid, height: h }} pad={at[0]} top={top} foot={!!own[0]} back={headed}>{head}{left}</Pane>
        <Pane key="r" box={{ left: mid, top: 0, width: w - mid, height: h }} pad={at[1]} top={pad.t + (lined ? 58 : 2)} foot={!!own[1]} within={within}>{right}</Pane>
        {own.map((x, i) => x && <View key={i} style={[s.at, { bottom: pad.b, left: i ? mid + gap : pad.l, width: i ? w - mid - gap - pad.r : mid - gap - pad.l }]}>{x}</View>)}
      </>
    );
  }
  const wide = Math.min(w - pad.l - pad.r, 380);
  return (
    <>
      {fold ? (
        <>
          <Pane key="l" box={{ left: 0, top: 0, width: w, height: mid }} pad={inside} top={top} back={headed} still>{head}{left}</Pane>
          <Pane key="r" box={{ left: 0, top: mid, width: w, height: h - mid }} pad={inside} top={18} foot={!!foot} lift={lift} within={within}>{right}</Pane>
        </>
      ) : <Pane key="l" box={{ left: 0, top: 0, width: w, height: h }} pad={inside} top={top} foot={!!(foot || footLeft)} lift={lift} back={headed} within={within}>{head}{left}{right ? <View style={near ? s.near : s.next}>{right}</View> : null}</Pane>}
      {foot || footLeft ? <View style={[s.at, { bottom: pad.b + lift, left: pad.l + (w - pad.l - pad.r - wide) / 2, width: wide }]}>{foot || footLeft}</View> : null}
    </>
  );
}

export function Page({ bar, actions, shut, ...of }) {
  const { onBack, right, tabs } = of;
  const sh = useShape();
  const T = useType();
  const sheet = useSheet();
  const { w, h, pad, mid } = sh;
  const two = sh.side && !!right;
  const items = (actions || []).filter(Boolean);
  // said on each of the app's places that they are a sample's, while they are
  const left = !!useSample() && tabs ? <View style={s.noted}><SampleNote />{of.left}</View> : of.left;
  // the first page of a sheet is put away, not gone back from (sheet.js)
  const away = shut || (sheet && sheet.first ? 'Close' : null);
  const lined = !!tabs && !!sh.column && !columnHolds(sh);
  // the words at the top stand clear of the buttons beside them
  const side = (sh.side || sh.column) && !lined ? null : 12 + groupLong(Math.max(1, items.length));
  return (
    <View style={s.fill}>
      <Ground w={w} h={h} />
      <Body {...of} left={left} beside={side != null && !onBack && items.length > 0 && !(tabs && tabsLie(sh) === 'top')} lined={lined && items.length > 0} />
      {onBack ? <View style={[s.at, { left: pad.l - 4, top: pad.t }]}><Round icon={away ? CloseIcon : Chevron} label={away || 'Back'} onPress={onBack} /></View> : null}
      {bar ? (
        <View style={[s.at, s.bar, side == null ? { left: pad.l + 52, top: pad.t, width: (two ? mid : w - pad.r) - pad.l - 60 } : { left: pad.l + side - 12, right: pad.r + side - 12, top: pad.t, alignItems: 'center' }]}>
          <Tx numberOfLines={1} maxFontSizeMultiplier={1.2} style={T.soft}>{bar}</Tx>
        </View>
      ) : null}
      {items.length ? <PageActions items={items} shape={sh} lined={lined} /> : null}
      {tabs ? <Tabs {...tabs} shape={sh} /> : null}
    </View>
  );
}

// How wide a page's own part is: the left half's, or the right's, or the whole.
export function usePaneWidth(two, right) {
  const { w, pad, mid, kind, side } = useShape();
  const gap = kind === 'open' ? 36 : 15;
  if (!side || !two) return w - pad.l - pad.r;
  return right ? w - mid - gap - pad.r : mid - gap - pad.l;
}

// Measured where it lies: children is given its width, once there is one.
export function Wide({ children, style }) {
  const [w, setW] = useState(0);
  return <View style={style} onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))}>{w > 0 ? children(w) : null}</View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  at: { position: 'absolute' },
  pane: { position: 'absolute', overflow: 'hidden' },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  title: { marginBottom: 14 },
  noted: { gap: 18 },
  next: { marginTop: 32 },
  near: { marginTop: 18 },
  bar: { height: 44, justifyContent: 'center' },
});
