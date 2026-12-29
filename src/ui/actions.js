/* A group of actions, as one piece of Liquid Glass, behaving as The Tennis Broker's does (its ActionGroup; Francisco, 28 December 2026:
   "The tennis broker and the tennis umpire should look like a suite of apps from the same family", and of the page's buttons as one
   glass group that shows their names when held, "Do all"): pictures alone in one capsule, and a tap uses the one tapped. Press and
   hold, or press and slide, and the capsule grows where it is, each picture with its name under it, while a lens follows the finger
   from one to the next; let go on one to use it, or away from the group and nothing happens. VoiceOver hears each as its own button,
   by name, and a double tap uses it.

   Every page's actions are one (page.js), and so are the app's places where they lie at the side (tabs.js). The grown group is drawn
   in the layer above everything (float.js), so it is never behind the tabs.

     items  [{ icon, label, short, onPress, lime, danger, disabled, selected, picture }]: short is the name under the picture when
            grown, where the label is long; lime is the step that starts something (New Match); picture is what else its picture takes
     axis   'row' or 'column'          grow  which way a column grows: 'left' (it is at the right-hand edge) or 'right'
     role   'toolbar', or 'tablist' for the app's places (their pictures filled) */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, View, useWindowDimensions } from 'react-native';
import { floatFrame, hideFloat, showFloat } from './float';
import { Glass, liquidGlass } from './glass';
import { Tx } from './kit';
import { GAP, PAD } from './shape';
import { useColours, useReduceMotion } from './theme';
import { tick } from './touch';

const HOLD_MS = 220; // a press this long grows the group
const SLOP = 8; // a finger sliding this far grows it at once
const GROWN = 58; // a grown item: its picture over its name
const EDGE = 6; // the grown group keeps this clear of the screen's edges
const REACH = 36; // letting go this far off the grown group still counts (its nearest item)
const ACTIVATE = [{ name: 'activate' }];
const native = Platform.OS !== 'web';
const noSelect = native ? null : { userSelect: 'none' }; // a mouse sliding along it doesn't select its names

export function Actions({ items: all, axis = 'row', grow = 'left', size = 44, role = 'toolbar', style }) {
  const C = useColours();
  const reduce = useReduceMotion();
  const { height: screenH, width: screenW } = useWindowDimensions();
  const items = all.filter(Boolean);
  const column = axis === 'column';
  const tabs = role === 'tablist';
  const across = size + PAD * 2;
  const [phase, setPhase] = useState('idle'); // idle, pressed (a finger down), open (grown), closing
  const [hot, setHot] = useState(-1); // the item under the finger
  const [, setNamed] = useState(0); // counts the grown names' measurements, so a row's widths follow them
  const [laidOut, setLaidOut] = useState(0); // counts the grown items' layouts, so the lens follows them
  // the gesture's own record (read in the touch handlers, which outlive a render)
  const at = useRef({ phase: 'idle', hot: -1, start: null, frame: null, timer: null, box: null, cells: [], names: [], mode: null }).current;
  const box = useRef(null);
  const key = useRef({}).current;
  // one more in it, or one fewer, and the capsule isn't where it was: what was measured before would give a tap to the one beside it
  if (at.count !== items.length) { at.count = items.length; at.frame = null; }
  const grownP = useRef(new Animated.Value(0)).current; // 0: the capsule; 1: grown
  const lens = useRef(new Animated.Value(0)).current; // the lens's place along the grown group
  const lensShown = useRef(false);
  const lit = C.dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(15, 21, 18, 0.09)';

  // Where the grown group goes, in the layer's terms: over the capsule, as far out as its names need, towards the page (a column at
  // the right-hand edge grows left; a row at the top, down and left).
  const place = (f) => {
    const layer = floatFrame() || { x: 0, y: 0, w: screenW, h: screenH };
    const fx = f.x - layer.x;
    const fy = f.y - layer.y;
    if (!column) {
      // a row grows left from its right-hand end, and never past the screen's other edge: the room it has is what its items share
      const right = Math.max(EDGE, layer.w - (fx + f.w) - 8);
      const room = Math.max(0, layer.w - right - EDGE);
      return { style: { right, top: Math.max(EDGE, fy - 7), maxWidth: room }, origin: 'top right', room };
    }
    const h = items.length * GROWN + (items.length - 1) * GAP + PAD * 2;
    // in the lower half (the app's places) it grows from its middle, as far as the screen allows; in the upper half, down
    const low = fy + f.h / 2 > layer.h / 2;
    const top = Math.max(EDGE, Math.min(layer.h - EDGE - h, low ? fy + f.h / 2 - h / 2 : fy - 8));
    const edge = grow === 'right' ? 'left' : 'right';
    const side = grow === 'right' ? { left: Math.max(EDGE, fx - 10) } : { right: Math.max(EDGE, layer.w - (fx + f.w) - 10) };
    const middle = Math.max(0, Math.min(100, ((fy + f.h / 2 - top) / h) * 100)); // the capsule's middle, in the grown group
    return { style: { ...side, top }, origin: low ? `${edge} ${middle.toFixed(1)}%` : `top ${edge}` };
  };

  // The item at a point on the capsule (the window's terms), or -1.
  const capsuleIndex = (x, y) => {
    const f = at.frame;
    if (!f || x < f.x - SLOP || x > f.x + f.w + SLOP || y < f.y - SLOP || y > f.y + f.h + SLOP) return -1;
    const along = column ? y - f.y - PAD : x - f.x - PAD;
    return Math.max(0, Math.min(items.length - 1, Math.floor(along / (size + GAP))));
  };
  // The item at a point on the grown group: past either end (a little), its nearest item; well off it, -1.
  const grownIndex = (x, y) => {
    const b = at.box;
    if (!b || at.cells.length < items.length || at.cells.some((c) => !c)) return capsuleIndex(x, y);
    if (x < b.x - REACH || x > b.x + b.w + REACH || y < b.y - REACH || y > b.y + b.h + REACH) return -1;
    const along = (column ? y - b.y : x - b.x) - PAD;
    for (let i = 0; i < items.length; i++) if (along < at.cells[i].at + at.cells[i].len + GAP / 2) return i;
    return items.length - 1;
  };

  const choose = (i) => {
    if (i === at.hot) return;
    at.hot = i;
    setHot(i);
    if (at.phase === 'open' && i >= 0) tick();
  };
  const use = (item) => { if (item && !item.disabled && item.onPress) item.onPress(); };

  const open = () => {
    if (at.phase !== 'pressed') return;
    clearTimeout(at.timer);
    at.phase = 'open';
    setPhase('open');
    tick();
    grownP.stopAnimation();
    if (reduce) grownP.setValue(1);
    else Animated.spring(grownP, { toValue: 1, useNativeDriver: native, speed: 18, bounciness: 7 }).start();
  };
  const close = () => {
    clearTimeout(at.timer);
    const wasOpen = at.phase === 'open';
    at.hot = -1;
    at.start = null;
    setHot(-1);
    if (!wasOpen) { at.phase = 'idle'; setPhase('idle'); return; }
    at.phase = 'closing';
    setPhase('closing');
    const done = () => {
      if (at.phase !== 'closing') return; // a new touch came first
      at.phase = 'idle';
      at.box = null;
      lensShown.current = false;
      setPhase('idle');
    };
    if (reduce) { grownP.setValue(0); done(); return; }
    Animated.timing(grownP, { toValue: 0, duration: 150, useNativeDriver: native }).start(done);
  };

  // Where the capsule sits, known before the first touch (a quick tap can end before a measurement asked for on touching comes back),
  // and measured again on each touch, in case it has moved.
  const measure = (then) => { if (box.current && box.current.measureInWindow) box.current.measureInWindow((x, y, w, h) => { at.frame = { x, y, w, h }; if (then) then(); }); };

  const responder = {
    onStartShouldSetResponder: () => true,
    onResponderTerminationRequest: () => at.phase !== 'open',
    onResponderGrant: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      clearTimeout(at.timer);
      grownP.stopAnimation();
      grownP.setValue(0);
      at.phase = 'pressed';
      at.hot = -1;
      at.box = null;
      lensShown.current = false;
      at.start = { x: pageX, y: pageY };
      setPhase('pressed');
      if (at.frame) choose(capsuleIndex(pageX, pageY));
      measure(() => { if (at.phase === 'pressed') choose(capsuleIndex(pageX, pageY)); });
      at.timer = setTimeout(open, HOLD_MS);
    },
    onResponderMove: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      if (at.phase === 'pressed') {
        const from = at.start;
        if (!from || Math.hypot(pageX - from.x, pageY - from.y) <= SLOP) return;
        open();
      }
      if (at.phase === 'open') choose(grownIndex(pageX, pageY));
    },
    onResponderRelease: (e) => {
      const { pageX, pageY } = e.nativeEvent;
      const i = at.phase === 'open' ? grownIndex(pageX, pageY) : at.phase === 'pressed' ? capsuleIndex(pageX, pageY) : -1;
      // tapped as its page came, or as the group changed, before it was known where the capsule sits: measured now, and the tap still counts
      if (at.phase === 'pressed' && !at.frame) measure(() => { const late = capsuleIndex(pageX, pageY); if (late >= 0) use(items[late]); });
      close();
      if (i >= 0) use(items[i]);
    },
    onResponderTerminate: close,
  };

  // The lens: to the item under the finger, gliding from one to the next once it is showing.
  useEffect(() => {
    const cell = hot >= 0 ? at.cells[hot] : null;
    if (phase !== 'open' || !cell) { if (phase !== 'open') lensShown.current = false; return; }
    if (!lensShown.current || reduce) { lens.setValue(cell.at); lensShown.current = true; return; }
    Animated.spring(lens, { toValue: cell.at, useNativeDriver: native, speed: 26, bounciness: 9 }).start();
  }, [hot, phase, laidOut, reduce, at, lens]);

  // The grown group, while it shows.
  const grown = phase === 'open' || phase === 'closing';
  const f = at.frame;
  const where = grown && f ? place(f) : null;
  const cellAt = (i) => (e) => {
    const { x, y, width: w, height: h } = e.nativeEvent.layout;
    const cell = { at: column ? y : x, len: column ? h : w };
    const was = at.cells[i];
    at.cells[i] = cell;
    if (!was || was.at !== cell.at || was.len !== cell.len) setLaidOut((n) => n + 1);
  };
  const boxAt = (e) => {
    const { x, y, width: w, height: h } = e.nativeEvent.layout;
    const layer = floatFrame() || { x: 0, y: 0 };
    at.box = { x: x + layer.x, y: y + layer.y, w, h };
  };
  const lensCell = hot >= 0 ? at.cells[hot] : null;
  /* A grown row's widths, within the room it has: every item as wide as the widest name when they fit so; else each as wide as its
     own name; and only when even that won't fit, an equal share each, its name shrinking a little to fit. The names' own widths are
     measured while they are free (never while squeezed), so the row can widen again. */
  const n = items.length;
  const needs = items.map((_, i) => Math.max(60, Math.ceil(at.names[i] || 0) + 20));
  const widest = Math.max(60, ...needs);
  const rowSpan = (w) => w + GAP * (n - 1) + PAD * 2;
  const room = !column && where && where.room ? where.room : null;
  const mode = column || !room || rowSpan(n * widest) <= room ? 'equal' : rowSpan(needs.reduce((a, b) => a + b, 0)) <= room ? 'own' : 'share';
  at.mode = mode;
  const share = mode === 'share' ? Math.max(44, Math.floor((room - PAD * 2 - GAP * (n - 1)) / n)) : null;
  const rowPad = share && share < 80 ? 4 : 10;
  const rowWidth = mode === 'equal' ? { minWidth: widest } : mode === 'own' ? { minWidth: 60 } : { width: share };
  const nameAt = (i) => (e) => {
    if (column || at.mode === 'share') return;
    const w = e.nativeEvent.layout.width;
    if (Math.abs((at.names[i] || 0) - w) > 0.5) { at.names[i] = w; setNamed((k) => k + 1); }
  };
  /* Where iPhone draws Liquid Glass nothing of glass stands under a fade (glass that arrives nearly unseen is left out for good:
     App.js): the grown group comes by its size alone, and what is in it fades. */
  const fade = grownP.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] });
  const grownNode = where ? (
    <Animated.View
      onLayout={boxAt}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ position: 'absolute', ...where.style, transformOrigin: where.origin, opacity: liquidGlass ? 1 : fade, transform: [{ scale: grownP.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) }] }}
    >
      <Glass interactive={false} style={{ borderRadius: column ? 30 : (GROWN + PAD * 2) / 2, padding: PAD }}>
        <Animated.View style={{ flexDirection: column ? 'column' : 'row', gap: GAP, opacity: liquidGlass ? fade : 1 }}>
          {phase === 'open' && lensCell ? (
            <Animated.View
              style={{ position: 'absolute', borderRadius: 26, backgroundColor: lit, borderWidth: 1, borderColor: C.line, ...(column ? { left: 0, right: 0, top: 0, height: lensCell.len, transform: [{ translateY: lens }] } : { top: 0, left: 0, height: GROWN, width: lensCell.len, transform: [{ translateX: lens }] }) }}
            />
          ) : null}
          {items.map((item, i) => {
            const on = phase === 'open' && hot === i;
            const color = item.danger ? C.danger : on ? C.you : C.ink;
            const Picture = item.icon;
            return (
              <View key={item.label} onLayout={cellAt(i)} style={{ height: GROWN, ...(column ? { minWidth: across + 12 } : rowWidth), paddingHorizontal: column ? 10 : rowPad, alignItems: 'center', justifyContent: 'center', gap: 3, opacity: item.disabled ? 0.4 : 1 }}>
                {item.lime ? <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><Picture size={20} color={C.onLime} {...item.picture} /></View> : <Picture size={24} color={color} {...(tabs ? { filled: true } : null)} {...item.picture} />}
                <Tx numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.15} onLayout={nameAt(i)} style={{ maxWidth: share ? Math.max(0, share - rowPad * 2) : 120, fontSize: 12, lineHeight: 15, fontWeight: on ? '700' : '600', color }}>{item.short || item.label}</Tx>
              </View>
            );
          })}
        </Animated.View>
      </Glass>
    </Animated.View>
  ) : null;

  // The layer shows the grown group while it is there (float.js).
  useEffect(() => { if (grownNode) showFloat(key, grownNode); else hideFloat(key); });
  useEffect(() => () => { clearTimeout(at.timer); hideFloat(key); }, [at, key]);

  const pressed = phase === 'pressed' ? hot : -1;
  return (
    <View ref={box} collapsable={false} style={[style, noSelect]} onLayout={() => measure()} {...responder}>
      <Glass accessibilityRole={role} style={{ borderRadius: across / 2, ...(column ? { width: across, paddingVertical: PAD } : { height: across, paddingHorizontal: PAD, justifyContent: 'center' }) }}>
        {/* while grown, the capsule's own pictures give way to it */}
        <Animated.View style={{ flexDirection: column ? 'column' : 'row', alignItems: 'center', gap: GAP, opacity: grownP.interpolate({ inputRange: [0, 0.1], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
          {items.map((item, i) => {
            const down = pressed === i;
            const color = item.lime ? C.onLime : item.danger ? C.danger : down || item.selected ? C.you : tabs ? C.soft : C.ink;
            const Picture = item.icon;
            return (
              <View
                key={item.label}
                accessible
                accessibilityRole={tabs ? 'tab' : 'button'}
                accessibilityLabel={item.label}
                accessibilityState={tabs ? { selected: !!item.selected, disabled: !!item.disabled } : { disabled: !!item.disabled }}
                accessibilityActions={ACTIVATE}
                onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'activate') use(item); }}
                style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: item.lime ? C.lime : item.selected || down ? lit : 'transparent', opacity: item.disabled ? 0.4 : item.lime && down ? 0.8 : 1 }}
              >
                <Picture size={24} color={color} {...(tabs ? { filled: true } : null)} {...item.picture} />
              </View>
            );
          })}
        </Animated.View>
      </Glass>
    </View>
  );
}
